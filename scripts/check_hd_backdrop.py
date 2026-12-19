#!/usr/bin/env python3
"""Check the sharp front backdrops in the panorama worlds.

For each world and screen size this renders the real WebGL table twice from a
local checkout: once with the sharp front image blocked (the soft panorama
alone) and once with it. The upper part of the frame, where the backdrop is,
must keep the same picture when both are blurred (the sharp layer lines up
with the panorama and keeps its colours) and must gain fine detail.

The top 30% of the frame also holds foreground (trees, rail), so the detail
gain is modest even where the backdrop itself is clearly sharper; compare the
saved PNGs by eye as well.

Software rendering (SwiftShader) normally gets a reduced pixel budget, which
would hide the difference, so the copy served here lifts that budget. This is
an image check, not a device speed measurement.
"""
import argparse
import json
import shutil
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter, ImageStat

sys.path.insert(0, str(Path(__file__).resolve().parent))
from capture_world import capture_canvas, local_route, settle_world  # noqa: E402

from playwright.sync_api import sync_playwright  # noqa: E402

PROFILES = {"phone": (390, 844, True, 3), "desktop": (1440, 900, False, 2)}


def detail(image):
    """Mean strength of fine detail (a 1-3 pixel band, ignoring single-pixel stair steps)."""
    grey = image.convert("L")
    return ImageStat.Stat(ImageChops.difference(grey.filter(ImageFilter.GaussianBlur(1)),
                                                grey.filter(ImageFilter.GaussianBlur(3)))).mean[0]


def low(image, size=(48, 24)):
    return image.convert("RGB").filter(ImageFilter.GaussianBlur(image.width / 160)).resize(size, Image.BILINEAR)


def mean_difference(a, b):
    return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3


def render(browser, root, world, profile, sharp, path):
    width, height, mobile, dpr = PROFILES[profile]
    context = browser.new_context(viewport={"width": width, "height": height}, is_mobile=mobile,
                                  has_touch=mobile, device_scale_factor=dpr,
                                  reduced_motion="reduce", service_workers="block")
    context.route("**/*", local_route(root))
    if not sharp:
        context.route("**/*-front.webp", lambda route: route.fulfill(status=404))
    context.add_init_script("""localStorage.setItem('qc21-share-rounds','off');
        localStorage.setItem('bj-cincy',JSON.stringify({bank:1000,set:{tableView:'cinematic',rot:false,
        sound:false,coach:false,speed:3,keep:true,look:{world:%s}}}));""" % json.dumps(world))
    errors = []
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto("http://table.test", wait_until="domcontentloaded", timeout=90000)
    page.wait_for_function("window.__bj && window.QC21Session?.state === 'active'", timeout=90000)
    page.locator("#hPlay").click()
    settle_world(page)
    page.wait_for_function(f"document.querySelector('#tableScene').dataset.panorama === {json.dumps(world)}",
                           timeout=60000)
    if sharp:
        page.wait_for_function("document.querySelector('#tableScene').dataset.backdrop === 'sharp'", timeout=60000)
    else:
        page.wait_for_timeout(1500)
        assert page.locator("#tableScene").get_attribute("data-backdrop") is None, "Blocked image still applied"
    capture_canvas(page, path)
    context.close()
    assert not errors, errors
    return Image.open(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--executable", default=None)
    parser.add_argument("--output", type=Path, default=Path(tempfile.gettempdir()) / "qc21-hd-backdrop")
    parser.add_argument("--worlds", nargs="+", default=["grove", "abyss", "volcanic"])
    parser.add_argument("--profiles", nargs="+", default=list(PROFILES))
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    # Serve a copy whose software-renderer budget matches a real desktop GPU.
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp) / "site"
        shutil.copytree(args.root.resolve(), root, ignore=shutil.ignore_patterns(".git", "ios", "worker", "tests", "docs"))
        scene = root / "table-scene.js"
        text = scene.read_text()
        assert text.count("softwareGL?1000000:") == 1, "Render budget line changed; update this check"
        scene.write_text(text.replace("softwareGL?1000000:", "softwareGL?8400000:"))
        report, failed = [], False
        with sync_playwright() as playwright:
            options = {"args": ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]}
            if args.executable:
                options["executable_path"] = args.executable
            browser = playwright.chromium.launch(**options)
            for world in args.worlds:
                for profile in args.profiles:
                    soft = render(browser, root, world, profile, False, args.output / f"{world}-{profile}-soft.png")
                    sharp = render(browser, root, world, profile, True, args.output / f"{world}-{profile}-sharp.png")
                    box = (0, 0, soft.width, int(soft.height * .3))
                    a, b = soft.convert("RGB").crop(box), sharp.convert("RGB").crop(box)
                    shift = mean_difference(low(a), low(b))
                    gain = detail(b) / max(detail(a), 1e-6)
                    # Measured on the first build: difference 0.8-1.0 (a mirrored or shifted layer is
                    # tens), detail gain 1.07-1.21 over the soft panorama alone.
                    ok = shift < 3 and gain > 1.03
                    failed |= not ok
                    row = {"world": world, "profile": profile, "low_frequency_difference": round(shift, 2),
                           "detail_gain": round(gain, 2), "passed": ok}
                    report.append(row)
                    print(json.dumps(row), flush=True)
            browser.close()
    (args.output / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
