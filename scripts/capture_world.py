#!/usr/bin/env python3
"""Capture comparable real-WebGL world views from a local checkout.

This is an isolated software-renderer inspection utility, not physical-device
performance certification. It never connects to the public table service.
"""
import argparse
import base64
import hashlib
import json
import mimetypes
import time
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright


PROFILES = {
    "desktop": {"width": 1366, "height": 768, "mobile": False, "dpr": 1},
    "wide": {"width": 1920, "height": 1080, "mobile": False, "dpr": 1},
    "phone": {"width": 390, "height": 844, "mobile": True, "dpr": 2},
    "tablet": {"width": 1024, "height": 768, "mobile": True, "dpr": 2},
}


def source_hashes(root):
    paths = [root / "index.html", root / "vendor/three.module.min.js", root / "img/worlds/casino-preview.webp"]
    paths += sorted(root.glob("*.js")) + sorted(root.glob("*.css"))
    paths += sorted((root / "img/materials").glob("*.webp"))
    return {str(path.relative_to(root)):hashlib.sha256(path.read_bytes()).hexdigest()
            for path in paths if path.is_file()}


def local_route(root):
    """Serve a checkout without contacting production or the shared table API."""
    root = root.resolve()

    def route_local(route):
        parsed = urlsplit(route.request.url)
        if parsed.netloc != "table.test":
            route.abort()
            return
        path = (root / (unquote(parsed.path).lstrip("/") or "index.html")).resolve()
        if not path.is_relative_to(root) or not path.is_file():
            route.fulfill(status=404)
        else:
            route.fulfill(path=path, content_type=mimetypes.guess_type(path)[0] or "application/octet-stream")

    return route_local


def settle_world(page):
    page.wait_for_function("window.QC21Scene?.ready && document.documentElement.classList.contains('scene3d')", timeout=45000)
    page.wait_for_load_state("networkidle", timeout=45000)
    page.evaluate("""async () => {
        await document.fonts.ready;
        QC21Scene.redraw();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }""")
    assert page.locator("#tableScene").get_attribute("data-scene") == "ready", "3D fallback is not a visual pass"
    assert page.locator("#tableScene canvas").is_visible(), "The real WebGL canvas is not visible"


def capture_canvas(page, path):
    """Export actual WebGL pixels during paint, independent of page composition."""
    data = page.evaluate("""async () => {
        QC21Scene.redraw();
        return await new Promise(resolve => requestAnimationFrame(() => {
            const canvas=document.querySelector('#tableScene canvas');
            const start=performance.now(), data=canvas.toDataURL('image/png');
            resolve({data,readback_ms:+(performance.now()-start).toFixed(3),width:canvas.width,height:canvas.height});
        }));
    }""")
    png = base64.b64decode(data.pop("data").split(",",1)[1])
    path.write_bytes(png)
    data["kind"] = "WebGL canvas during render; page UI is excluded"
    return png, data


def world_snapshot(page):
    snapshot = page.evaluate("""() => {
        const canvas = document.querySelector('#tableScene canvas');
        const gl = canvas.getContext('webgl2');
        const debug = gl.getExtension('WEBGL_debug_renderer_info');
        const errors = [];
        for (let i=0; i<16; i++) {
            const error = gl.getError();
            if (error === gl.NO_ERROR) break;
            errors.push(error);
        }
        return {
            stats: QC21Scene.stats,
            canvas: {width:canvas.width,height:canvas.height,cssWidth:canvas.clientWidth,cssHeight:canvas.clientHeight},
            graphics: {version:gl.getParameter(gl.VERSION), renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER), errors},
            scene:document.querySelector('#tableScene').dataset.scene,
            world:document.documentElement.dataset.world,
            rotated:document.documentElement.classList.contains('rot'),
            phase:__bj.phase, bank:__bj.P.bank,
            anchors:{shoe:QC21Scene.anchor('shoe'),discard:QC21Scene.anchor('discard')}
        };
    }""")
    assert not snapshot["graphics"]["errors"], "WebGL errors: " + str(snapshot["graphics"]["errors"])
    return snapshot


def table_luminance(page, png, bounds=None):
    """Read screenshot pixels without changing the game's renderer or sources."""
    bounds = bounds or page.locator("#tableScene").bounding_box()
    assert bounds, "The rendered table has no visible bounds"
    return page.evaluate("""async ({data,bounds,viewport}) => {
        const img = new Image();
        img.src = data;
        await img.decode();
        const sx=img.width/viewport.width, sy=img.height/viewport.height;
        const x=Math.max(0,Math.floor((bounds.x+bounds.width*.3)*sx));
        const y=Math.max(0,Math.floor((bounds.y+bounds.height*.4)*sy));
        const width=Math.min(img.width-x,Math.floor(bounds.width*.4*sx));
        const height=Math.min(img.height-y,Math.floor(bounds.height*.2*sy));
        const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(img,x,y,width,height,0,0,width,height);
        const pixels=ctx.getImageData(0,0,width,height).data;
        let sum=0,lit=0;
        for(let i=0;i<pixels.length;i+=4){
            const l=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];
            sum+=l;if(l>8)lit++;
        }
        return {mean:+(sum/(width*height)).toFixed(3),fraction_above_8:+(lit/(width*height)).toFixed(4),region:{x,y,width,height}};
    }""", {"data":"data:image/png;base64,"+base64.b64encode(png).decode(),"bounds":bounds,"viewport":page.viewport_size})


def require_lit_table(luminance):
    # Candidate01's broken reflection probe yielded mean2.26 and fraction.034;
    # the unchanged baseline was mean40.19 and fraction.997. Keep a wide margin.
    assert luminance["mean"] >= 4 and luminance["fraction_above_8"] >= .1, \
        f"The actual rendered table is nearly black: {luminance}"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--executable", required=True)
    parser.add_argument("--label", required=True)
    parser.add_argument("--profiles", default=",".join(PROFILES))
    parser.add_argument("--world", default="casino")
    parser.add_argument("--orbit", action="store_true")
    parser.add_argument("--thumbnail", type=Path, help="Write the actual desktop Maker canvas as WebP")
    args = parser.parse_args()
    root = args.root.resolve()
    args.output.mkdir(parents=True, exist_ok=True)
    metadata = {
        "label": args.label,
        "world": args.world,
        "renderer_sha256": hashlib.sha256((root / "table-scene.js").read_bytes()).hexdigest(),
        "source_sha256": source_hashes(root),
        "scope": "Real WebGL via software ANGLE/SwiftShader; isolated local checkout. No physical-device FPS claim.",
        "profiles": {},
    }

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.executable, args=[
            "--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"
        ])
        metadata["browser"] = browser.version
        for name in args.profiles.split(","):
            profile = PROFILES[name]
            context = browser.new_context(viewport={"width":profile["width"],"height":profile["height"]},
                                          is_mobile=profile["mobile"], has_touch=profile["mobile"],
                                          device_scale_factor=profile["dpr"], reduced_motion="reduce",
                                          service_workers="block")
            context.route("**/*", local_route(root))
            context.add_init_script("""localStorage.setItem('qc21-share-rounds','off');
                if (!localStorage.getItem('bj-cincy')) localStorage.setItem('bj-cincy',JSON.stringify({bank:1000,set:{
                    tableView:'cinematic',rot:false,sound:false,coach:false,speed:3,keep:true,
                    look:{world:""" + json.dumps(args.world) + """}
                }}));""")
            errors, warnings, failed = [], [], []
            page = context.new_page()
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda msg: warnings.append({"type":msg.type,"text":msg.text}) if msg.type in ["warning","error"] else None)
            page.on("response", lambda response: failed.append({"url":response.url,"status":response.status}) if response.status >= 400 else None)
            started = time.monotonic()
            page.goto("http://table.test", wait_until="domcontentloaded", timeout=45000)
            page.wait_for_function("window.__bj && window.QC21Session?.state === 'active'")
            page.locator("#hPlay").click()
            settle_world(page)
            shot = args.output / f"{args.label}-{name}-seated.png"
            png = page.screenshot(path=shot)
            current = world_snapshot(page)
            current["luminance"] = table_luminance(page, png)
            current.update({"profile":profile,"initial_scene_seconds":round(time.monotonic()-started,3),"seated_screenshot":str(shot)})
            current.update({"page_errors":errors,"console":warnings,"failed_local_responses":failed})
            metadata["profiles"][name] = current
            (args.output / f"{args.label}-metadata.json").write_text(json.dumps(metadata, indent=2)+"\n")
            if args.world == "casino":
                require_lit_table(current["luminance"])
            print(json.dumps({"profile":name,"stage":"seated","stats":current["stats"],"errors":errors,"console":warnings,"shot":str(shot)}),flush=True)
            if args.orbit and name == "desktop":
                page.evaluate("QC21Scene.setExplore(true); QC21Scene.orbitBy(32,-18); QC21Scene.zoomBy(1.18)")
                settle_world(page)
                shot = args.output / f"{args.label}-{name}-orbit.png"
                page.screenshot(path=shot)
                current["orbit_screenshot"] = str(shot)
                current["orbit"] = world_snapshot(page)
                page.evaluate("QC21Scene.resetView(); QC21Scene.setExplore(false)")
                page.locator("#bMenu").click()
                page.locator('[data-open="m-look"]').click()
                page.locator('[data-maker-view="cinematic"]').click()
                settle_world(page)
                shot = args.output / f"{args.label}-{name}-maker.png"
                page.screenshot(path=shot)
                current["maker_screenshot"] = str(shot)
                current["maker"] = world_snapshot(page)
                if args.thumbnail:
                    data = page.evaluate("""async () => {
                        QC21Scene.redraw();
                        return await new Promise(resolve => requestAnimationFrame(() => {
                            resolve(document.querySelector('#tableScene canvas').toDataURL('image/webp',.88));
                        }));
                    }""")
                    assert data.startswith("data:image/webp;base64,"), "Canvas did not produce WebP"
                    args.thumbnail.parent.mkdir(parents=True, exist_ok=True)
                    args.thumbnail.write_bytes(base64.b64decode(data.split(",",1)[1]))
                    current["thumbnail"] = str(args.thumbnail)
            current.update({"page_errors":errors,"console":warnings,"failed_local_responses":failed})
            metadata["profiles"][name] = current
            (args.output / f"{args.label}-metadata.json").write_text(json.dumps(metadata, indent=2)+"\n")
            print(json.dumps({"profile":name,"stats":current["stats"],"seconds":current["initial_scene_seconds"],"errors":errors,"failed":failed,"shot":current["seated_screenshot"]}),flush=True)
            context.close()
            assert not errors and not failed and not warnings, f"Errors in {name}: {errors}; {failed}; {warnings}"
        browser.close()
    metadata["source_unchanged"] = source_hashes(root) == metadata["source_sha256"]
    (args.output / f"{args.label}-metadata.json").write_text(json.dumps(metadata, indent=2)+"\n")
    assert metadata["source_unchanged"], "Source files changed during capture; repeat from a stable checkout"


if __name__ == "__main__":
    main()
