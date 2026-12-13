#!/usr/bin/env python3
"""Check world changes against real WebGL and a deterministic live hand.

Uses the existing gameplay test helpers and saves render evidence separately.
The browser uses software rendering; this is not a physical-device FPS test.
"""
import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from capture_world import PROFILES, local_route, settle_world, source_hashes, world_snapshot


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--executable", required=True)
    parser.add_argument("--label", required=True)
    parser.add_argument("--profiles", default="desktop,phone")
    args = parser.parse_args()
    root = args.root.resolve()
    args.output.mkdir(parents=True, exist_ok=True)
    sys.path.insert(0, str(root / "tests"))
    from test_cinematic_table import CinematicTableTests
    from test_table import wait_for_game

    result = {
        "label": args.label,
        "renderer_sha256": hashlib.sha256((root / "table-scene.js").read_bytes()).hexdigest(),
        "source_sha256": source_hashes(root),
        "scope": "Local real WebGL via ANGLE/SwiftShader, fresh profiles, anonymous sharing off; no physical-device performance claim.",
        "profiles": {},
    }

    def save_result():
        (args.output / f"{args.label}-smoke.json").write_text(json.dumps(result, indent=2)+"\n")

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.executable, args=[
            "--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"
        ])
        result["browser"] = browser.version
        for profile_name in args.profiles.split(","):
            profile = PROFILES[profile_name]
            context = browser.new_context(viewport={"width":profile["width"],"height":profile["height"]},
                                          is_mobile=profile["mobile"], has_touch=profile["mobile"],
                                          device_scale_factor=profile["dpr"], reduced_motion="reduce",
                                          service_workers="block")
            context.route("**/*", local_route(root))
            context.add_init_script("""localStorage.setItem('qc21-share-rounds','off');
                if (!localStorage.getItem('bj-cincy')) localStorage.setItem('bj-cincy',JSON.stringify({bank:1000,set:{
                    tableView:'cinematic',rot:false,sound:false,coach:false,speed:3,keep:true,look:{world:'casino'}
                }}));""")
            page = context.new_page()
            page.set_default_timeout(45000)
            current = {"profile":profile,"observations":[],"page_errors":[],"console":[],"failed_local_responses":[]}
            result["profiles"][profile_name] = current
            page.on("pageerror", lambda error: current["page_errors"].append(str(error)))
            page.on("console", lambda msg: current["console"].append({"type":msg.type,"text":msg.text}) if msg.type in ["warning","error"] else None)
            page.on("response", lambda response: current["failed_local_responses"].append({"url":response.url,"status":response.status}) if response.status >= 400 else None)
            case = CinematicTableTests(methodName="runTest")

            def observe(label, screenshot=False):
                settle_world(page)
                row = {"label":label, **world_snapshot(page)}
                if screenshot:
                    path = args.output / f"{args.label}-{profile_name}-{label}.png"
                    page.screenshot(path=path)
                    row["screenshot"] = str(path)
                current["observations"].append(row)
                save_result()
                print(json.dumps({"profile":profile_name,"label":label,"stats":row["stats"],"webgl_errors":row["graphics"]["errors"]}), flush=True)
                return row

            def state():
                saved = case.game_state(page)
                for field in ("table", "history", "stats"):
                    saved[field] = json.loads(saved[field]) if saved[field] else None
                return saved

            try:
                page.goto("http://table.test", wait_until="domcontentloaded")
                wait_for_game(page)
                page.locator("#hPlay").click()
                observe("fresh")
                # Player 8+8, dealer 9+7. Split draws 5 and 6; dealer then draws 5.
                print(json.dumps({"profile":profile_name,"step":"stage deterministic hand"}), flush=True)
                case.stage_hand(page, ["8S", "9D", "8H", "7C", "5S", "6H", "5C"])
                print(json.dumps({"profile":profile_name,"step":"fixture reloaded"}), flush=True)
                settle_world(page)
                page.locator("#bDeal").click()
                print(json.dumps({"profile":profile_name,"step":"deal clicked"}), flush=True)
                page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
                case.assert_active_eights(page)
                before = state()
                observe("active-hand", screenshot=True)

                if profile_name == "desktop":
                    for label, yaw in (("orbit-left", -90), ("orbit-right", 90), ("orbit-rear", 180)):
                        page.evaluate("yaw => {QC21Scene.setExplore(true); QC21Scene.resetView(); QC21Scene.orbitBy(yaw,-18); QC21Scene.zoomBy(1.18)}", yaw)
                        observe(label, screenshot=True)
                        assert state() == before, f"Orbit changed gameplay: {label}"
                    page.evaluate("QC21Scene.resetView(); QC21Scene.setExplore(false)")

                case.studio(page)
                casino_textures = []
                worlds = ("casino", "grove", "casino", "grove", "casino", "abyss", "casino", "volcanic", "casino", "orbital", "casino", "christmas", "casino") if profile_name == "desktop" else ("casino", "grove", "casino")
                for index, world in enumerate(worlds):
                    page.locator(f'[data-studio-world="{world}"]').click()
                    row = observe(f"world-{index:02d}-{world}")
                    assert row["world"] == world
                    assert state() == before, f"World {world} changed gameplay"
                    if world == "casino":
                        casino_textures.append(row["stats"]["textures"])
                current["casino_return_texture_counts"] = casino_textures
                assert len(set(casino_textures)) == 1, f"Casino texture count changed across world rebuilds: {casino_textures}"

                remount_counts = []
                for index in range(2):
                    case.maker_view(page, "classic")
                    expect(page.locator("#tableScene canvas")).to_have_count(0)
                    expect(page.locator("html")).not_to_have_class(re.compile(r"\bscene3d\b"))
                    assert state() == before, "Original 2D changed gameplay"
                    case.maker_view(page, "cinematic")
                    row = observe(f"remount-{index+1}")
                    expect(page.locator("#tableScene canvas")).to_have_count(1)
                    remount_counts.append(row["stats"]["textures"])
                    assert state() == before, "3D remount changed gameplay"
                current["remount_texture_counts"] = remount_counts
                assert len(set(remount_counts)) == 1, f"Remount texture counts changed: {remount_counts}"
                page.locator("#studioDone").click()
                observe("returned-to-hand")
                case.assert_active_eights(page)
                assert state() == before

                if profile_name == "phone":
                    page.set_viewport_size({"width":844,"height":390})
                    observe("landscape", screenshot=True)
                    assert state() == before
                    page.set_viewport_size({"width":390,"height":844})
                    page.locator("#bMenu").click()
                    page.locator('[data-open="m-set"]').click()
                    page.locator("#oRot").check()
                    page.locator("#m-set [data-close]").click()
                    row = observe("sideways", screenshot=True)
                    assert row["rotated"]
                    assert state() == before
                    page.locator("#bMenu").click()
                    page.locator('[data-open="m-set"]').click()
                    page.locator("#oRot").uncheck()
                    page.locator("#m-set [data-close]").click()
                    observe("portrait-restored")
                    assert state() == before

                page.reload()
                wait_for_game(page)
                page.locator("#hPlay").click()
                observe("reload-restored")
                case.assert_active_eights(page)
                assert state() == before, "Reload changed the active hand"
                page.locator('#acts [data-a="split"]').click()
                page.wait_for_function("__bj.hands.length === 2 && __bj.phase === 'player' && !__bj.busy")
                page.locator('#acts [data-a="stand"]').click()
                page.wait_for_function("__bj.phase === 'player' && !__bj.busy && __bj.hands[0].done && __bj.hands[1].cards.length === 2")
                page.locator('#acts [data-a="stand"]').click()
                expect(page.locator("#nextHand")).to_be_visible()
                assert page.evaluate("__bj.P.bank") == 950, "Deterministic split settlement changed"
                current["settled_bank"] = page.evaluate("__bj.P.bank")
                current["settlement"] = state()
                observe("settled-hand", screenshot=True)
                page.locator("#nextHand").click()
                page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
                assert page.evaluate("__bj.P.bank") == 950, "Clearing settled cards changed the bankroll"
                observe("cleared-hand")
                page.wait_for_timeout(500)
                resting = page.evaluate("QC21Scene.stats.frames")
                page.wait_for_timeout(500)
                assert page.evaluate("QC21Scene.stats.frames") == resting, "Renderer did not stop at rest"
                current["idle_frames"] = resting
                assert not current["page_errors"] and not current["failed_local_responses"], "Page or asset errors"
                assert not current["console"], "Console warnings/errors need review"
                current["passed"] = True
                save_result()
            except Exception as error:
                current["passed"] = False
                current["failure"] = str(error)
                save_result()
                page.screenshot(path=args.output / f"{args.label}-{profile_name}-failure.png")
                raise
            finally:
                context.close()
        browser.close()
    result["source_unchanged"] = source_hashes(root) == result["source_sha256"]
    save_result()
    assert result["source_unchanged"], "Source files changed during smoke run; repeat from a stable checkout"


if __name__ == "__main__":
    main()
