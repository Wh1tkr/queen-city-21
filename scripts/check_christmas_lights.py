#!/usr/bin/env python3
"""Require real WebGL and save full-page evidence for the Christmas light fix.

Uses isolated test profiles and the same browser for the pinned baseline and
candidate. Software WebGL is not a physical Windows/mobile performance test.
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from capture_world import PROFILES, local_route, settle_world, source_hashes, world_snapshot


def checkout_info(root):
    return {
        "root": str(root),
        "commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip(),
        "build": re.search(r"const BUILD='([^']+)'", (root / "index.html").read_text())[1],
        "source_sha256": source_hashes(root),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--baseline-root", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--executable", help="Defaults to Playwright's installed Chromium")
    args = parser.parse_args()
    root, baseline = args.root.resolve(), args.baseline_root.resolve()
    args.output.mkdir(parents=True, exist_ok=True)
    sys.path.insert(0, str(root / "tests"))
    from test_cinematic_table import CinematicTableTests, NO_WEBGL
    from test_table import table_tap, wait_for_game

    report = {
        "scope": "Isolated local checkouts; real software WebGL via ANGLE/SwiftShader. No physical-device performance claim.",
        "baseline": checkout_info(baseline), "candidate": checkout_info(root),
        "flags": ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        "runs": [],
    }

    def save():
        (args.output / "christmas-lights.json").write_text(json.dumps(report, indent=2) + "\n")

    def run(browser, label, checkout, profile_name, fallback=False):
        profile = PROFILES[profile_name]
        context = browser.new_context(
            viewport={"width": profile["width"], "height": profile["height"]},
            is_mobile=profile["mobile"], has_touch=profile["mobile"],
            device_scale_factor=profile["dpr"], reduced_motion="reduce", service_workers="block",
        )
        context.route("**/*", local_route(checkout))
        if fallback:
            context.add_init_script(NO_WEBGL)
        context.add_init_script("""localStorage.setItem('qc21-share-rounds','off');
            if (!localStorage.getItem('bj-cincy')) localStorage.setItem('bj-cincy',JSON.stringify({bank:1000,set:{
                tableView:'cinematic',rot:false,sound:false,coach:false,speed:3,keep:true,xmas:true,
                look:{world:'christmas'}
            }}));""")
        page = context.new_page()
        page.set_default_timeout(45000)
        current = {"label": label, "profile": profile_name, "viewport": profile, "intentional_webgl_fallback": fallback,
                   "observations": [], "page_errors": [], "console": [], "failed_local_responses": []}
        report["runs"].append(current)
        page.on("pageerror", lambda e: current["page_errors"].append(str(e)))
        page.on("console", lambda m: current["console"].append({"type": m.type, "text": m.text})
                if m.type in ("warning", "error") else None)
        page.on("response", lambda r: current["failed_local_responses"].append({"url": r.url, "status": r.status})
                if r.status >= 400 else None)
        case = CinematicTableTests(methodName="runTest")

        def game_state():
            state = case.game_state(page)
            for field in ("table", "history", "stats"):
                state[field] = json.loads(state[field]) if state[field] else None
            return state

        def observe(stage, overlay, real=True, screenshot=True):
            if real:
                settle_world(page)  # Fallback is a hard failure here, never a skip.
                row = {"stage": stage, **world_snapshot(page)}
            else:
                row = {"stage": stage, "scene": page.locator("#tableScene").get_attribute("data-scene")}
            row["holiday"] = page.locator("#app > .holiday-lights").evaluate("""el => ({
                visible:!!(el.offsetWidth || el.offsetHeight || el.getClientRects().length),
                display:getComputedStyle(el).display, box:el.getBoundingClientRect().toJSON(),
                xmas:__bj.P.set.xmas, world:__bj.P.set.look.world,
                scene3d:document.documentElement.classList.contains('scene3d')
            })""")
            current["observations"].append(row)
            save()
            assert row["holiday"]["visible"] == overlay, f"{stage}: unexpected flat light-strand visibility: {row}"
            if screenshot:
                path = args.output / f"{label}-{profile_name}-{stage}-fullpage.png"
                row["fullpage_screenshot"] = path.name
                page.screenshot(path=path, full_page=True, timeout=45000)
            save()
            print(json.dumps({"run": label, "profile": profile_name, "stage": stage,
                              "scene": row["scene"], "overlay_visible": overlay}), flush=True)
            return row

        def decorations(enabled, mode="cinematic"):
            case.studio(page, mode)
            page.locator('[data-studio-jump="studioLights"]').click()
            expect(page.locator("#optXmas")).to_be_visible()
            page.locator("#oXmas").set_checked(enabled)
            page.locator("#studioDone").click()
            assert page.evaluate("__bj.P.set.xmas") is enabled

        def assert_preserved(before, stage):
            assert game_state() == before, f"{stage} changed the wager, shoe, bankroll or game history"

        try:
            page.goto("http://table.test", wait_until="domcontentloaded")
            wait_for_game(page)
            page.locator("#hPlay").click()
            if fallback:
                page.wait_for_function("document.querySelector('#tableScene').dataset.scene === 'fallback'")
                assert not page.evaluate("document.documentElement.classList.contains('scene3d')")
                observe("fallback-on", True, real=False)
                decorations(False)
                observe("fallback-off", False, real=False)
                decorations(True)
                observe("fallback-on-restored", True, real=False)
            else:
                observe("fresh-lodge-on", label == "baseline")
                if label == "candidate":
                    # A real chip target places the wager; no saved hand or money is rewritten.
                    table_tap(page, '#rack [data-v="25"]', touch=profile["mobile"])
                    assert page.evaluate("__bj.P.bank === 975 && __bj.bets.main === 25 && __bj.phase === 'betting'")
                    before = game_state()
                    current["preserved_wager"] = before
                    lit = observe("lodge-on-wager", False)
                    decorations(False)
                    dark = observe("lodge-off-wager", False)
                    assert_preserved(before, "Turning Lodge decorations off")
                    decorations(True)
                    restored = observe("lodge-on-restored-wager", False)
                    assert_preserved(before, "Restoring Lodge decorations")
                    current["physical_lights_draw_calls"] = [row["stats"]["calls"] for row in (lit, dark, restored)]
                    if profile_name == "desktop":
                        # The tree is in the wider desktop view. Narrow framing can
                        # cull it, so only this view must show the bulb draw-call delta.
                        # Full-page images still need human review on every size.
                        assert lit["stats"]["calls"] > dark["stats"]["calls"], "The physical Lodge bulbs did not leave the rendered scene"
                        assert restored["stats"]["calls"] == lit["stats"]["calls"], "The physical Lodge bulbs did not return"
                        home = page.evaluate("['shoe','discard'].map(name => QC21Scene.anchor(name))")
                        case.explore(page)
                        page.mouse.move(profile["width"] * .48, profile["height"] * .4)
                        page.mouse.down()
                        page.mouse.move(profile["width"] * .64, profile["height"] * .4, steps=5)
                        page.mouse.up()
                        observe("lodge-camera-drag", False)
                        moved = page.evaluate("['shoe','discard'].map(name => QC21Scene.anchor(name))")
                        assert sum(abs(a[k] - b[k]) for a, b in zip(home, moved) for k in ("x", "y")) > 1
                        page.locator("#sceneResetView").click()
                        settle_world(page)
                        reset = page.evaluate("['shoe','discard'].map(name => QC21Scene.anchor(name))")
                        assert all(abs(a[k] - b[k]) < .1 for a, b in zip(home, reset) for k in ("x", "y"))
                        page.locator("#sceneBackToPlay").click()
                        observe("lodge-camera-reset", False)
                        assert_preserved(before, "Camera drag/reset")
                        for world in ("casino", "orbital", "grove", "abyss", "volcanic", "christmas"):
                            case.studio(page)
                            page.locator(f'[data-studio-world="{world}"]').click()
                            page.locator("#studioDone").click()
                            row = observe("world-" + world, False)
                            assert row["world"] == world
                            assert_preserved(before, "World " + world)
                        case.studio(page, "classic")
                        page.locator('[data-studio-jump="studioThemes"]').click()
                        page.locator('[data-studio-preset="christmas"]').click()
                        page.locator("#studioDone").click()
                        expect(page.locator("#tableScene canvas")).to_have_count(0)
                        assert not page.evaluate("document.documentElement.classList.contains('scene3d')")
                        observe("original-2d-christmas-on", True, real=False)
                        decorations(False, "classic")
                        observe("original-2d-christmas-off", False, real=False)
                        decorations(True, "classic")
                        observe("original-2d-christmas-restored", True, real=False)
                        assert_preserved(before, "Original 2D and its Christmas toggle")
                        case.studio(page)
                        page.locator("#studioDone").click()
                        row = observe("returned-to-3d-lodge", False)
                        assert row["world"] == "christmas"
                        assert_preserved(before, "Returning to 3D Lodge")
            expected_fallback = [m for m in current["console"] if fallback and "Error creating WebGL context" in m["text"]]
            current["expected_fallback_console"] = expected_fallback
            unexpected = [m for m in current["console"] if m not in expected_fallback]
            assert not current["page_errors"] and not current["failed_local_responses"] and not unexpected, current
            current["passed"] = True
        except Exception as error:
            current["failure"] = str(error)
            raise
        finally:
            save()
            context.close()

    save()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.executable or playwright.chromium.executable_path,
                                             args=report["flags"])
        report["browser"] = browser.version
        try:
            for profile in ("desktop", "phone", "tablet"):
                run(browser, "baseline", baseline, profile)
                run(browser, "candidate", root, profile)
            run(browser, "candidate-fallback", root, "desktop", fallback=True)
        finally:
            browser.close()
    for label, checkout in (("baseline", baseline), ("candidate", root)):
        report[label]["source_unchanged"] = source_hashes(checkout) == report[label]["source_sha256"]
        assert report[label]["source_unchanged"], f"{label} runtime source changed during capture"
    report["passed"] = True
    save()


if __name__ == "__main__":
    main()
