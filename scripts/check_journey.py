#!/usr/bin/env python3
"""Bounded Journey evidence: saves, Home layouts, one real 3D hand, or offline boot.

Each scope keeps its own source identity, progress, failures and original PNGs.
Browser checks do not establish physical-device performance or visual approval.
"""

import argparse
import base64
from contextlib import contextmanager
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import time
import traceback
import unittest

from playwright.sync_api import expect, sync_playwright

from capture_world import settle_world, source_hashes, world_snapshot


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests"))
from test_journey_integration import (JourneyFixture, JourneyIntegrationTests,
                                      launch_browser, live_game, protected_save, saved_game)


PROFILES = {
    "small-phone": {"width": 320, "height": 568, "touch": True},
    "phone": {"width": 390, "height": 844, "touch": True},
    "landscape": {"width": 844, "height": 390, "touch": True},
    "tablet": {"width": 768, "height": 1024, "touch": True},
    "laptop": {"width": 1366, "height": 768, "touch": False},
}


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def utc_now():
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def capture_deadline(seconds):
    """Bound a CDP call without extending the existing whole-case alarm."""
    previous_handler = signal.getsignal(signal.SIGALRM)
    remaining, interval = signal.getitimer(signal.ITIMER_REAL)
    started = time.monotonic()
    whole_case_first = 0 < remaining <= seconds

    def expired(signum, frame):
        if whole_case_first and callable(previous_handler):
            previous_handler(signum, frame)
        raise TimeoutError(f"Chromium viewport capture exceeded its {seconds:g}s deadline")

    signal.signal(signal.SIGALRM, expired)
    signal.setitimer(signal.ITIMER_REAL, min(remaining, seconds) if remaining > 0 else seconds)
    try:
        yield
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)
        signal.signal(signal.SIGALRM, previous_handler)
        if remaining > 0:
            left = remaining - (time.monotonic() - started)
            if left > 0:
                signal.setitimer(signal.ITIMER_REAL, left, interval)


class Evidence:
    def __init__(self, args):
        self.args = args
        self.output = Path(args.output).resolve()
        self.output.mkdir(parents=True, exist_ok=True)
        self.started = time.monotonic()
        self.report = {
            "schema": 1, "scope": args.scope, "profile": args.profile,
            "browser": args.browser, "started_utc": utc_now(), "status": "running",
            "deadline_seconds": args.timeout, "device_scale_factor": 1,
            "source_commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
            "source_dirty": bool(subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT, text=True).strip()),
            "source_sha256": source_hashes(ROOT),
            "harness_sha256": {name: digest(ROOT / name) for name in (
                "scripts/check_journey.py", "tests/test_journey_integration.py",
                ".github/workflows/journey.yml") if (ROOT / name).is_file()},
            "checks": [], "images": [], "states": [], "fixtures": [], "tests": [],
            "limitations": ["Simulated browser sizes at DPR 1; no physical-device performance claim.",
                            "Original screenshots still require visual review.",
                            "Only the explicitly requested scope/profile is covered by this report."],
        }
        self.write()

    def write(self):
        self.report["elapsed_seconds"] = round(time.monotonic() - self.started, 3)
        (self.output / "report.json").write_text(json.dumps(self.report, indent=2) + "\n")

    def stage(self, name):
        self.report["stage"] = name
        self.write()
        print(name, flush=True)

    def check(self, name, passed, detail=None):
        item = {"name": name, "passed": bool(passed)}
        if detail is not None:
            item["detail"] = detail
        self.report["checks"].append(item)
        self.write()
        if not passed:
            raise AssertionError(name + (": " + str(detail) if detail is not None else ""))

    def state(self, name, page):
        self.report["states"].append({"name": name, "save": saved_game(page), "game": live_game(page)})
        self.write()

    def capture(self, name, page):
        self.stage("Capturing " + name)
        path = self.output / (name + ".png")
        # Match the accepted desktop harness's software-WebGL capture allowance;
        # the 360-second scene deadline still bounds the complete case.
        timeout = 90000 if self.args.scope == "scene" else 30000
        metadata = self.viewport_png(page, path, timeout=timeout)
        self.report["images"].append({"name": name, "file": path.name,
                                      "sha256": digest(path), "viewport": page.viewport_size,
                                      **metadata})
        self.write()
        return path

    def viewport_png(self, page, path, timeout):
        started = time.monotonic()
        if self.args.scope == "scene" and self.args.browser == "chromium":
            request = {"format": "png", "fromSurface": True, "captureBeyondViewport": False}
            with capture_deadline(timeout / 1000):
                cdp = page.context.new_cdp_session(page)
                png = base64.b64decode(cdp.send("Page.captureScreenshot", request)["data"])
                # Successful sessions detach inside the same deadline. A failed
                # session belongs to the page context and closes with that context;
                # a second cleanup call must not extend a timed-out capture.
                cdp.detach()
            path.write_bytes(png)
            metadata = {"kind": "Original visible viewport with actual table and game UI (Chromium CDP)",
                        "capture_method": "Page.captureScreenshot", "capture_request": request}
        else:
            png = page.screenshot(path=path, timeout=timeout)
            metadata = {"kind": "Original viewport screenshot with game UI",
                        "capture_method": "Playwright page.screenshot"}
        if png[:8] != b"\x89PNG\r\n\x1a\n":
            raise AssertionError("Viewport capture did not return an original PNG")
        metadata.update({"png_width": int.from_bytes(png[16:20], "big"),
                         "png_height": int.from_bytes(png[20:24], "big"),
                         "capture_timeout_ms": timeout,
                         "capture_elapsed_seconds": round(time.monotonic() - started, 3)})
        viewport = page.viewport_size
        self.check(path.name + " matches the full DPR 1 viewport", bool(viewport)
                   and metadata["png_width"] == viewport["width"]
                   and metadata["png_height"] == viewport["height"],
                   {"viewport": viewport, "png_width": metadata["png_width"], "png_height": metadata["png_height"]})
        return metadata

    def fixture_result(self, name, fixture):
        item = {"name": name, "page_errors": fixture.errors, "asset_errors": fixture.asset_errors,
                "console_errors": fixture.console_errors,
                "requested_files_sha256": {name: digest(fixture.root / name)
                    for name in sorted(fixture.requests) if (fixture.root / name).is_file()}}
        self.report["fixtures"].append(item)
        self.write()
        self.check(name + " has no page errors", not fixture.errors, fixture.errors)
        self.check(name + " has no local asset errors", not fixture.asset_errors, fixture.asset_errors)

    def failed_page(self, page):
        try:
            path = self.output / "failure.png"
            metadata = self.viewport_png(page, path, timeout=5000)
            self.report["images"].append({"name": "failure", "file": path.name,
                                          "sha256": digest(path), **metadata})
        except Exception as error:
            self.report["failure_capture_error"] = str(error)
        self.write()


def geometry(page):
    return page.evaluate("""() => {
        const modal = document.querySelector('#m-journey');
        const rect = el => {const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom}};
        const visible = el => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
        const text = [...modal.querySelectorAll('h2,h3,h4,p,button')].filter(visible).map(el=>({
            text:el.textContent.trim(),rect:rect(el),client:el.clientWidth,scroll:el.scrollWidth
        }));
        return {viewport:{width:innerWidth,height:innerHeight},modal:rect(modal),
            sheet:rect(modal.querySelector('.journey-sheet')),
            documentWidth:document.documentElement.scrollWidth,
            focusInside:!!document.activeElement?.closest('#m-journey'),text};
    }""")


def check_layout(evidence, page, name):
    data = geometry(page)
    width, height = data["viewport"]["width"], data["viewport"]["height"]
    evidence.check(name + " has no horizontal document overflow", data["documentWidth"] <= width + 1, data)
    for part in ("modal", "sheet"):
        bounds = data[part]
        evidence.check(name + " " + part + " fits viewport", bounds["x"] >= -1 and bounds["y"] >= -1
                       and bounds["right"] <= width + 1 and bounds["bottom"] <= height + 1, bounds)
    clipped = [item for item in data["text"] if item["rect"]["x"] < -1
               or item["rect"]["right"] > width + 1
               or item["client"] > 0 and item["scroll"] > item["client"] + 1]
    evidence.check(name + " text wraps without horizontal clipping", not clipped, clipped)
    evidence.check(name + " keeps keyboard focus in dialog", data["focusInside"])
    return data


def check_control(evidence, page, selector, name):
    control = page.locator(selector)
    control.scroll_into_view_if_needed()
    data = control.evaluate("""el => {
        const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        const hit=document.elementFromPoint(x,y);
        return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom,
            reachable:!!hit && (el===hit || el.contains(hit)),viewport:{width:innerWidth,height:innerHeight}};
    }""")
    evidence.check(name + " has a reachable 44px control", data["width"] >= 44 and data["height"] >= 44
                   and data["x"] >= -1 and data["y"] >= -1
                   and data["right"] <= data["viewport"]["width"] + 1
                   and data["bottom"] <= data["viewport"]["height"] + 1 and data["reachable"], data)


def check_reward_patch(evidence, page, before, name):
    after = saved_game(page)
    expected = page.evaluate("QC21Journey.reward('copper-lounge').look")
    actual = after["profile"]["set"]["look"]
    evidence.check(name + " keeps canonical game and progress", protected_save(after) == protected_save(before))
    evidence.check(name + " applies the whole earned design", all(actual.get(key) == value
                   for key, value in expected.items()), {"expected_patch": expected, "actual_look": actual})
    evidence.check(name + " retains the selected world", actual["world"] == before["profile"]["set"]["look"]["world"])
    evidence.check(name + " preserves the table name", after["profile"]["set"].get("name")
                   == before["profile"]["set"].get("name"))
    evidence.check(name + " preserves the decoration preference", after["profile"]["set"].get("xmas")
                   == before["profile"]["set"].get("xmas"))
    mode = after["profile"]["set"]["tableView"]
    other = "cinematic" if mode == "classic" else "classic"
    evidence.check(name + " preserves the other view's design", after["profile"]["set"]["casinoLooks"][other]
                   == before["profile"]["set"]["casinoLooks"][other])
    return after


def ui_case(evidence, browser, profile_name):
    profile = PROFILES[profile_name]
    fixture = JourneyFixture(browser, viewport={key: profile[key] for key in ("width", "height")},
                             touch=profile["touch"], profile={"train": {"done": {"0": 1}}})
    page = None
    try:
        evidence.stage(profile_name + ": opening Journey on Home")
        page = fixture.page()
        fixture.ready(page)
        before = saved_game(page)
        if profile_name in ("phone", "laptop"):
            check_control(evidence, page, "#hJourney", profile_name + " Home Journey entry")
            home = page.locator("#hJourney").evaluate("""el => {
                const rect = r => ({x:r.x,right:r.right,width:r.width});
                const text = [], walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
                while (walker.nextNode()) {
                    const node = walker.currentNode;
                    if (!node.textContent.trim()) continue;
                    const range = document.createRange();range.selectNodeContents(node);
                    for (const r of range.getClientRects()) text.push({text:node.textContent.trim(),...rect(r)});
                }
                return {card:rect(el.getBoundingClientRect()),viewportWidth:innerWidth,text};
            }""")
            evidence.check(profile_name + " Home Journey card fits horizontally",
                           home["card"]["x"] >= -1 and home["card"]["right"] <= home["viewportWidth"] + 1, home["card"])
            clipped = [item for item in home["text"] if item["x"] < max(0, home["card"]["x"]) - 1
                       or item["right"] > min(home["viewportWidth"], home["card"]["right"]) + 1]
            evidence.check(profile_name + " Home Journey text fits inside the card", not clipped, home)
            evidence.capture(profile_name + "-home-journey", page)
        fixture.open_journey(page)
        expect(page.locator("#m-journey")).to_have_attribute("role", "dialog")
        expect(page.locator("#m-journey")).to_have_attribute("aria-labelledby", "journeyTitle")
        expect(page.locator('#m-journey [data-journey-total]')).to_have_text("100")
        expect(page.locator('[data-journey-tab="goals"]')).to_have_attribute("aria-selected", "true")
        expect(page.locator('[data-journey-goal]')).to_have_count(10)
        progress = page.locator('progress[data-journey-progress]').evaluate_all("""items => items.map(el=>({
            id:el.dataset.journeyProgress,value:el.value,max:el.max,
            label:el.getAttribute('aria-label') || [...(el.getAttribute('aria-labelledby')||'').split(' ')]
                .map(id=>document.getElementById(id)?.textContent||'').join(' ').trim()}))""")
        evidence.check(profile_name + " has ten named bounded progress bars", len(progress) == 10
                       and all(item["label"] and 0 <= item["value"] <= item["max"] for item in progress), progress)
        expect(page.locator('[data-journey-goal="lesson1"]')).to_have_attribute("data-complete", "true")
        expect(page.locator('[data-journey-goal="round1"]')).to_have_attribute("data-complete", "false")
        check_layout(evidence, page, profile_name + " goals")
        for tab in ("goals", "rewards", "badges"):
            check_control(evidence, page, f'[data-journey-tab="{tab}"]', profile_name + " " + tab)
        check_control(evidence, page, '#m-journey [data-close]', profile_name + " close")
        evidence.capture(profile_name + "-goals", page)
        page.locator('[data-journey-goal]').last.scroll_into_view_if_needed()
        check_layout(evidence, page, profile_name + " final goal")
        evidence.capture(profile_name + "-goals-end", page)
        page.locator('[data-journey-tab="goals"]').focus()
        page.keyboard.press("ArrowRight")
        expect(page.locator('[data-journey-tab="rewards"]')).to_have_attribute("aria-selected", "true")
        expect(page.locator('[data-journey-reward]')).to_have_count(4)
        expect(page.locator('[data-journey-reward="copper-lounge"]')).to_have_attribute("data-earned", "true")
        expect(page.locator('[data-journey-open="copper-lounge"]')).to_be_enabled()
        for reward in ("midnight-sapphire", "ivory-atelier", "violet-crown"):
            expect(page.locator(f'[data-journey-open="{reward}"]')).to_be_disabled()
        check_layout(evidence, page, profile_name + " rewards")
        evidence.capture(profile_name + "-rewards", page)
        if profile_name in ("phone", "laptop"):
            page.locator('[data-journey-reward]').last.scroll_into_view_if_needed()
            check_layout(evidence, page, profile_name + " final reward")
            evidence.capture(profile_name + "-rewards-end", page)
        page.locator('[data-journey-tab="badges"]').click()
        check_layout(evidence, page, profile_name + " badges")
        if profile_name == "phone":
            evidence.capture(profile_name + "-badges", page)
        page.keyboard.press("Tab")
        evidence.check(profile_name + " Tab stays within Journey", page.evaluate(
            "!!document.activeElement.closest('#m-journey')"))
        page.keyboard.press("Escape")
        expect(page.locator("#m-journey")).not_to_be_visible()
        expect(page.locator("#hJourney")).to_be_focused()
        evidence.check(profile_name + " browsing preserves game and earned progress",
                       protected_save(saved_game(page)) == protected_save(before))
        evidence.check(profile_name + " remains Original 2D", page.evaluate(
            "__bj.P.set.tableView === 'classic' && !document.documentElement.classList.contains('scene3d')"))
        if profile_name == "phone":
            fixture.open_journey(page)
            page.locator('[data-journey-tab="rewards"]').click()
            page.locator('[data-journey-open="copper-lounge"]').click()
            expect(page.locator("#casinoMakerEditor")).to_be_visible()
            before_apply = saved_game(page)
            page.locator('[data-journey-apply="copper-lounge"]').click()
            check_reward_patch(evidence, page, before_apply, "Original 2D earned reward")
            evidence.capture("phone-earned-maker-2d", page)
            page.locator("#studioDone").click()
        evidence.state(profile_name + " finished", page)
    except Exception:
        if page:
            evidence.failed_page(page)
        raise
    finally:
        try:
            evidence.fixture_result(profile_name, fixture)
        finally:
            fixture.close()


def fallback_case(evidence, browser):
    fixture = JourneyFixture(browser, view="cinematic", no_webgl=True,
                             viewport={"width": 390, "height": 844}, touch=True,
                             profile={"train": {"done": {"0": 1}}})
    page = None
    try:
        evidence.stage("Applying earned design in explicit no-WebGL fallback")
        page = fixture.page()
        fixture.ready(page)
        fixture.open_journey(page)
        page.locator('[data-journey-tab="rewards"]').click()
        page.locator('[data-journey-open="copper-lounge"]').click()
        expect(page.locator("#casinoMakerEditor")).to_be_visible()
        expect(page.locator("#tableScene")).to_have_attribute("data-scene", "fallback", timeout=45000)
        before = saved_game(page)
        page.locator('[data-journey-apply="copper-lounge"]').click()
        check_reward_patch(evidence, page, before, "Fallback earned reward")
        page.locator("#studioDone").click()
        fixture.play(page)
        expect(page.locator("#tableScene")).to_have_attribute("data-scene", "fallback")
        evidence.check("Fallback stays playable without a WebGL canvas", page.locator("#tableScene canvas").count() == 0)
        evidence.capture("phone-earned-fallback", page)
        evidence.state("fallback finished", page)
    except Exception:
        if page:
            evidence.failed_page(page)
        raise
    finally:
        try:
            evidence.fixture_result("fallback", fixture)
        finally:
            fixture.close()


def run_ui(evidence, browser):
    profiles = list(PROFILES) if evidence.args.profile == "all" else [evidence.args.profile]
    for profile in profiles:
        ui_case(evidence, browser, profile)
    if evidence.args.profile in ("all", "phone"):
        fallback_case(evidence, browser)


def scene_difference(before_path, after_path, bounds):
    from PIL import Image, ImageChops, ImageStat
    before, after = Image.open(before_path).convert("RGB"), Image.open(after_path).convert("RGB")
    box = (int(bounds["x"] + bounds["width"] * .3), int(bounds["y"] + bounds["height"] * .4),
           int(bounds["x"] + bounds["width"] * .7), int(bounds["y"] + bounds["height"] * .6))
    difference = ImageChops.difference(before.crop(box), after.crop(box))
    means = ImageStat.Stat(difference).mean
    return {"original_before_sha256": digest(before_path), "original_after_sha256": digest(after_path),
            "sample_box_css_pixels": box, "mean_absolute_rgb_difference": means,
            "mean_difference": sum(means) / len(means)}


def run_scene(evidence, browser):
    # The saved shoe is set while Original 2D is active. Only then does a native
    # view choice mount WebGL; this avoids an active software-3D fixture reload.
    fixture = JourneyFixture(browser, no_webgl=False, profile={"train": {"done": {"0": 1}}})
    page = None
    primary_error = None
    try:
        evidence.stage("Preparing one deterministic hand before the first WebGL view")
        page = fixture.page()
        fixture.ready(page)
        # The app's first update probe starts 2.5 seconds after boot. Finish it
        # before the fixture reload so that navigation does not abort that fetch.
        evidence.stage("Waiting for the native update probe before saved-shoe reload")
        page.wait_for_function("__bj.UPD.at > 0 && !__bj.UPD.busy", timeout=30000)
        evidence.report["pre_reload_update_probe"] = page.evaluate("({...__bj.UPD})")
        evidence.write()
        fixture.prepare_shoe(page)
        fixture.open_maker(page, "cinematic")
        page.locator("#studioDone").click()
        fixture.play(page)
        settle_world(page)
        fixture.deal(page)
        settle_world(page)
        evidence.report["graphics_before"] = world_snapshot(page)
        evidence.write()
        before_save, before_game = saved_game(page), live_game(page)
        before_path = evidence.capture("scene-active-before", page)
        bounds = page.locator("#tableScene").bounding_box()
        fixture.open_journey(page)
        page.locator('[data-journey-tab="rewards"]').click()
        page.locator('[data-journey-open="copper-lounge"]').click()
        expect(page.locator("#casinoMakerEditor")).to_be_visible()
        frames = page.evaluate("QC21Scene.stats.frames")
        page.locator('[data-journey-apply="copper-lounge"]').click()
        page.wait_for_function("before => QC21Scene.stats.frames > before", arg=frames, timeout=45000)
        check_reward_patch(evidence, page, before_save, "Actual 3D earned reward")
        evidence.check("Applying the reward preserves live hand, wagers and training", live_game(page) == before_game)
        evidence.capture("scene-earned-maker", page)
        page.locator("#studioDone").click()
        settle_world(page)
        evidence.report["graphics_after"] = world_snapshot(page)
        after_path = evidence.capture("scene-active-after", page)
        difference = scene_difference(before_path, after_path, bounds)
        evidence.check("Actual table pixels change with the earned design", difference["mean_difference"] > 1, difference)
        evidence.check("Returning from Maker preserves canonical state", protected_save(saved_game(page)) == protected_save(before_save))
        evidence.check("Returning from Maker preserves the live hand", live_game(page) == before_game)
        evidence.state("earned reward during active actual 3D hand", page)
        fixture.stand(page)
        held = saved_game(page)
        evidence.check("Actual 3D round pays once", page.evaluate("__bj.P.bank") == 1025
                       and len(held["history"]) == 1 and held["history"][0]["net"] == 25)
        evidence.check("Actual 3D round earns exactly one progress receipt",
                       held["profile"]["journey"]["roundIds"] == [held["history"][0]["id"]])
        awarded = held["profile"]["journey"]
        fixture.next_hand(page)
        final = saved_game(page)
        evidence.check("Next hand retains one history, payout and Journey award", final["profile"]["bank"] == 1025
                       and final["history"] == held["history"] and final["profile"]["journey"] == awarded)
        evidence.state("actual 3D round settled once", page)
        graphics_errors = [message for message in fixture.console_errors
                           if any(word in message.lower() for word in ("webgl", "context lost", "gl_invalid"))]
        evidence.check("Actual 3D has no graphics console errors", not graphics_errors, graphics_errors)
    except Exception as error:
        primary_error = error
        evidence.report["primary_error"] = {"message": str(error), "traceback": traceback.format_exc()}
        evidence.write()
        if page:
            evidence.failed_page(page)
        raise
    finally:
        try:
            evidence.fixture_result("actual-3d", fixture)
        except Exception as error:
            if primary_error is None:
                raise
            evidence.report.setdefault("finalization_errors", []).append({"stage": "fixture checks", "message": str(error)})
            evidence.write()
        finally:
            try:
                fixture.close()
            except Exception as error:
                if primary_error is None:
                    raise
                evidence.report.setdefault("finalization_errors", []).append({"stage": "context close", "message": str(error)})
                evidence.write()


def run_browser_suite(evidence):
    if evidence.args.scope == "offline":
        suite = unittest.defaultTestLoader.loadTestsFromName(
            "test_offline.OfflineAndLoadingTests.test_the_game_opens_again_with_no_signal")
    else:
        os.environ["QC21_JOURNEY_BROWSER"] = evidence.args.browser
        os.environ["QC21_JOURNEY_OUTPUT"] = str(evidence.output / "cases")
        suite = unittest.defaultTestLoader.loadTestsFromTestCase(JourneyIntegrationTests)
    if evidence.args.test:
        suite = unittest.TestSuite(test for test in suite if test._testMethodName == evidence.args.test)
        if suite.countTestCases() != 1:
            raise ValueError("--test must name one JourneyIntegrationTests method")
    expected = suite.countTestCases()

    class Result(unittest.TextTestResult):
        def startTest(self, test):
            evidence.stage("Running " + test.id())
            super().startTest(test)

        def addSuccess(self, test):
            evidence.report["tests"].append({"id": test.id(), "status": "passed"})
            evidence.write()
            super().addSuccess(test)

        def addFailure(self, test, error):
            evidence.report["tests"].append({"id": test.id(), "status": "failed", "error": self._exc_info_to_string(error, test)})
            evidence.write()
            super().addFailure(test, error)

        def addError(self, test, error):
            evidence.report["tests"].append({"id": test.id(), "status": "error", "error": self._exc_info_to_string(error, test)})
            evidence.write()
            super().addError(test, error)

        def addSkip(self, test, reason):
            evidence.report["tests"].append({"id": test.id(), "status": "skipped", "reason": reason})
            evidence.write()
            super().addSkip(test, reason)

    result = unittest.TextTestRunner(stream=sys.stdout, verbosity=2, resultclass=Result).run(suite)
    evidence.check("All requested real-browser cases ran without skips",
                   result.testsRun == expected and expected > 0 and not result.skipped,
                   {"expected": expected, "ran": result.testsRun, "skips": result.skipped})
    evidence.check("Real-browser " + evidence.args.scope + " passed", result.wasSuccessful())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scope", choices=("integration", "ui", "scene", "offline"), required=True)
    parser.add_argument("--browser", choices=("chromium", "webkit"), default="chromium")
    parser.add_argument("--profile", choices=("all", *PROFILES), default="all")
    parser.add_argument("--test", default="", help="One integration test method; empty runs the seven-case gate")
    parser.add_argument("--timeout", type=int, default=360)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    if args.test and args.scope != "integration":
        parser.error("--test is only supported for the integration scope")
    if args.scope == "offline" and args.browser != "webkit":
        parser.error("the existing offline check uses WebKit; specify --browser webkit")
    evidence = Evidence(args)

    def deadline(signum, frame):
        raise TimeoutError("Journey check reached its whole-process deadline")

    signal.signal(signal.SIGALRM, deadline)
    signal.alarm(args.timeout)
    try:
        if args.scope in ("integration", "offline"):
            run_browser_suite(evidence)
        else:
            with sync_playwright() as playwright:
                browser = launch_browser(playwright, args.browser)
                try:
                    (run_ui if args.scope == "ui" else run_scene)(evidence, browser)
                finally:
                    browser.close()
        evidence.check("Runtime files remain the tested source", source_hashes(ROOT) == evidence.report["source_sha256"])
        evidence.report["status"] = "passed"
    except BaseException as error:
        evidence.report["status"] = "failed"
        evidence.report["error"] = str(error)
        evidence.report["traceback"] = traceback.format_exc()
        print(evidence.report["traceback"], file=sys.stderr)
    finally:
        signal.alarm(0)
        evidence.report["finished_utc"] = utc_now()
        evidence.write()
    return 0 if evidence.report["status"] == "passed" else 1


if __name__ == "__main__":
    raise SystemExit(main())
