#!/usr/bin/env python3
"""Check world changes against real WebGL and a deterministic live hand.

Uses the existing gameplay test helpers and saves render evidence separately.
The browser uses software rendering; this is not a physical-device FPS test.
"""
import argparse
import base64
import hashlib
import json
import re
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from capture_world import (PROFILES, capture_canvas, local_route, require_lit_table, settle_world,
                           source_hashes, table_luminance, world_snapshot)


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
                current["observations"].append(row)
                save_result()
                if screenshot:
                    path = args.output / f"{args.label}-{profile_name}-{label}.png"
                    png, row["capture"] = capture_canvas(page, path)
                    row["screenshot"] = str(path)
                    viewport = page.viewport_size
                    row["luminance"] = table_luminance(page, png, {"x":0,"y":0,**viewport})
                save_result()
                if screenshot and row["world"] == "casino":
                    require_lit_table(row["luminance"])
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
                observe("fresh", screenshot=True)
                # Player 8+8, dealer 9+7. Split draws 5 and 6; dealer then draws 5.
                print(json.dumps({"profile":profile_name,"step":"stage deterministic hand"}), flush=True)
                case.stage_hand(page, ["8S", "9D", "8H", "7C", "5S", "6H", "5C"])
                print(json.dumps({"profile":profile_name,"step":"fixture reloaded"}), flush=True)
                assert page.evaluate("__bj.bets.main === 25 && __bj.P.bank === 975"), "The real $25 chip target did not place the intended wager"
                current["physical_chip_wager"] = {"chip":25,"main_bet":25,"bank_after":975}
                settle_world(page)
                page.locator("#bDeal").click()
                print(json.dumps({"profile":profile_name,"step":"deal clicked"}), flush=True)
                page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
                case.assert_active_eights(page)
                before = state()
                observe("active-hand", screenshot=True)

                if profile_name == "desktop":
                    # Operate the visible UI before programmatic comparison views.
                    home_pose = page.evaluate("['shoe','discard'].map(name => QC21Scene.anchor(name))")
                    case.explore(page)
                    page.mouse.move(profile["width"]*.48,profile["height"]*.4)
                    page.mouse.down()
                    page.mouse.move(profile["width"]*.64,profile["height"]*.4,steps=5)
                    page.mouse.up()
                    observe("ui-camera-drag")
                    drag_pose = page.evaluate("['shoe','discard'].map(name => QC21Scene.anchor(name))")
                    assert sum(abs(a[k]-b[k]) for a,b in zip(home_pose,drag_pose) for k in ("x","y")) > 1, "Visible camera drag did not move the view"
                    page.locator("#sceneZoomIn").click()
                    observe("ui-camera-zoom")
                    zoom_pose = page.evaluate("['shoe','discard'].map(name => QC21Scene.anchor(name))")
                    assert sum(abs(a[k]-b[k]) for a,b in zip(drag_pose,zoom_pose) for k in ("x","y")) > .1, "Visible zoom control did not move the view"
                    page.locator("#sceneResetView").click()
                    observe("ui-camera-reset")
                    reset_pose = page.evaluate("['shoe','discard'].map(name => QC21Scene.anchor(name))")
                    assert all(abs(a[k]-b[k]) < .1 for a,b in zip(home_pose,reset_pose) for k in ("x","y")), "Visible reset control did not return to the seat"
                    page.locator("#sceneBackToPlay").click()
                    expect(page.locator("#sceneExploreControls")).to_be_hidden()
                    assert state() == before, "Camera UI changed the active hand"
                    current["camera_ui"] = {"home":home_pose,"drag":drag_pose,"zoom":zoom_pose,"reset":reset_pose}
                    for label, yaw in (("orbit-left", -90), ("orbit-right", 90), ("orbit-rear", 180)):
                        page.evaluate("yaw => {QC21Scene.setExplore(true); QC21Scene.resetView(); QC21Scene.orbitBy(yaw,-18); QC21Scene.zoomBy(1.18)}", yaw)
                        observe(label, screenshot=True)
                        assert state() == before, f"Orbit changed gameplay: {label}"
                    page.evaluate("QC21Scene.resetView(); QC21Scene.setExplore(false)")

                case.studio(page)
                cold = observe("casino-before-allocation-warmup")
                current["casino_cold_texture_count"] = cold["stats"]["textures"]
                current["allocation_warmup"] = {
                    "reason": "A visible rebuild uploads the room's procedural floor before its scanned maps finish; Volcanic first uploads the shared stone rail texture. Compare equal warmed allocation states.",
                    "worlds": [],
                }
                for world in ("volcanic", "casino"):
                    page.locator(f'[data-studio-world="{world}"]').click()
                    row = observe(f"allocation-warmup-{world}")
                    assert row["world"] == world
                    assert state() == before, f"Allocation warmup {world} changed gameplay"
                    current["allocation_warmup"]["worlds"].append({"world":world,"textures":row["stats"]["textures"]})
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
                observe("returned-to-hand", screenshot=True)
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
                    row = observe("portrait-restored")
                    assert row["rotated"] is False, "Portrait layout did not leave Sideways mode"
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
                cleared = observe("cleared-hand", screenshot=True)
                page.wait_for_timeout(500)
                resting = page.evaluate("QC21Scene.stats.frames")
                page.wait_for_timeout(500)
                assert page.evaluate("QC21Scene.stats.frames") == resting, "Renderer did not stop at rest"
                current["idle_frames"] = resting
                if profile_name == "desktop":
                    stable_state = state()
                    supported = page.evaluate("""() => {
                        const canvas=document.querySelector('#tableScene canvas');
                        const extension=canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
                        if(!extension)return false;
                        window.__worldContextCheck={lost:false,restored:false,restore:()=>extension.restoreContext()};
                        canvas.addEventListener('webglcontextlost',()=>{__worldContextCheck.lost=true},{once:true});
                        canvas.addEventListener('webglcontextrestored',()=>{__worldContextCheck.restored=true},{once:true});
                        extension.loseContext();
                        return true;
                    }""")
                    current["context_restore"] = {"supported":supported}
                    save_result()
                    if supported:
                        page.wait_for_function("window.__worldContextCheck.lost")
                        current["context_restore"]["lost_state"] = page.evaluate("({ready:QC21Scene.ready,scene:document.querySelector('#tableScene').dataset.scene,bank:__bj.P.bank})")
                        assert state() == stable_state, "Context loss changed gameplay"
                        page.evaluate("__worldContextCheck.restore()")
                        page.wait_for_function("window.__worldContextCheck.restored")
                        restored = observe("context-restored", screenshot=True)
                        assert state() == stable_state, "Context restore changed gameplay"
                        current["context_restore"]["before_luminance"] = cleared["luminance"]
                        current["context_restore"]["after_luminance"] = restored["luminance"]
                        data = ["data:image/png;base64,"+base64.b64encode(Path(row["screenshot"]).read_bytes()).decode()
                                for row in (cleared,restored)]
                        current["context_restore"]["screenshot_delta"] = page.evaluate("""async data => {
                            const images=await Promise.all(data.map(async src=>{const img=new Image();img.src=src;await img.decode();return img}));
                            const canvas=document.createElement('canvas');canvas.width=images[0].width;canvas.height=images[0].height;
                            const ctx=canvas.getContext('2d',{willReadFrequently:true});
                            const pixels=images.map(img=>{ctx.drawImage(img,0,0);return ctx.getImageData(0,0,canvas.width,canvas.height).data});
                            let sum=0,changed=0;
                            for(let i=0;i<pixels[0].length;i+=4){
                                let delta=0;for(let c=0;c<3;c++)delta+=Math.abs(pixels[0][i+c]-pixels[1][i+c]);
                                sum+=delta;if(delta/3>8)changed++;
                            }
                            const count=canvas.width*canvas.height;
                            return {mean_abs_error:+(sum/(count*3)).toFixed(3),fraction_changing_above_8:+(changed/count).toFixed(4)};
                        }""", data)
                        save_result()
                        assert current["context_restore"]["screenshot_delta"]["mean_abs_error"] <= 2, \
                            "Context restore visibly changed the unchanged scene: " + str(current["context_restore"]["screenshot_delta"])
                        # A restored frame can look correct while old disposal
                        # listeners still hold handles from the lost context.
                        case.studio(page)
                        for world in ("grove", "casino"):
                            page.locator(f'[data-studio-world="{world}"]').click()
                            row = observe(f"post-context-{world}")
                            assert row["world"] == world
                            assert state() == stable_state, "Post-context world change altered gameplay"
                        restored_look = page.evaluate("__bj.P.set.look")
                        page.evaluate("window.__worldDisposedContext=document.querySelector('#tableScene canvas').getContext('webgl2')")
                        case.maker_view(page, "classic")
                        expect(page.locator("#tableScene canvas")).to_have_count(0)
                        destroyed_errors = page.evaluate("""() => {
                            const gl=__worldDisposedContext,errors=[];
                            for(let i=0;i<16;i++){const error=gl.getError();if(error===gl.NO_ERROR)break;errors.push(error)}
                            return errors;
                        }""")
                        current["context_restore"]["destroy_errors"] = destroyed_errors
                        save_result()
                        assert not destroyed_errors, "Restored resources raised GL errors on destroy: " + str(destroyed_errors)
                        assert state() == stable_state, "Post-context Original 2D changed gameplay"
                        case.maker_view(page, "cinematic")
                        observe("post-context-remount")
                        expect(page.locator("#tableScene canvas")).to_have_count(1)
                        assert state() == stable_state, "Post-context remount changed gameplay"
                        assert page.evaluate("__bj.P.set.look") == restored_look, "Post-context remount changed the selected look"
                        current["context_restore"]["post_restore_cleanup_passed"] = True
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
