#!/usr/bin/env python3
"""Bounded native-touch diagnostic; this is not camera/WebGL acceptance."""
import argparse
import asyncio
import hashlib
import json
import mimetypes
import subprocess
import time
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.async_api import async_playwright

from capture_world import source_hashes


TRACE = r"""() => {
  const state=window.__touchProbe={events:[],handlers:[]};
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel','touchstart','touchmove','touchend','touchcancel','mousedown','mouseup','click','scroll']){
    for(const capture of [true,false])addEventListener(type,e=>state.events.push({type,
      phase:capture?'capture':'bubble',trusted:e.isTrusted,defaultPrevented:e.defaultPrevented,
      cancelable:e.cancelable,time:e.timeStamp,processed:performance.now(),pointerType:e.pointerType||null,
      x:e.clientX??null,y:e.clientY??null,id:e.pointerId??null,
      touches:[...(e.changedTouches||[])].map(t=>({id:t.identifier,x:t.clientX,y:t.clientY})),
      target:{tag:e.target?.tagName,id:e.target?.id,button:e.target?.closest?.('button')?.id||null}}),capture);
  }
  return {maxTouchPoints:navigator.maxTouchPoints,viewport:{width:innerWidth,height:innerHeight},devicePixelRatio};
}"""
FIXTURE = """<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;touch-action:none}button{position:absolute;left:40px;top:40px;width:310px;height:80px;touch-action:none}
#surface{position:absolute;left:10px;top:180px;width:370px;height:450px;touch-action:none;background:#b6c8c0}</style>
<button id="target">Native target</button><div id="surface">Camera gesture surface</div>"""
VARIANTS = (
    "playwright_tap", "persistent_dispatch_50ms", "persistent_dispatch_concurrent",
    "persistent_dispatch_50ms_explicit_emulation", "mixed_swipe_then_playwright_tap",
    "persistent_swipe_then_dispatch_50ms", "synthesize_tap_50ms",
    "persistent_swipe_8_steps_then_dispatch_50ms", "persistent_swipe_8_steps_dwell_then_dispatch_50ms",
    "native_scroll_no_fling_then_dispatch_50ms",
)


class Probe:
    def __init__(self, args):
        self.args, self.root, self.output = args, args.root.resolve(), args.output.resolve()
        self.output.mkdir(parents=True, exist_ok=True)
        self.started = time.monotonic()
        self.report = {"feature": "CAMERA-001 native-touch probe", "camera_acceptance": False,
            "source_commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=self.root, text=True).strip(),
            "harness_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            "helper_sha256": hashlib.sha256(Path(__file__).with_name("capture_world.py").read_bytes()).hexdigest(),
            "source_sha256": source_hashes(self.root),
            "fixture_sha256": hashlib.sha256(FIXTURE.encode()).hexdigest(),
            "scope": "Ten fresh-context native input comparisons and one real isolated 2D Home activation. No production data, forced DOM clicks, retries or WebGL acceptance.",
            "variants": [], "complete": False}
        self.save()

    def save(self):
        self.report["elapsed_seconds"] = round(time.monotonic()-self.started, 3)
        (self.output / "report.json").write_text(json.dumps(self.report, indent=2)+"\n")

    async def context(self, browser):
        context = await browser.new_context(viewport={"width":390,"height":844}, is_mobile=True,
            has_touch=True, device_scale_factor=2, reduced_motion="reduce", service_workers="block")
        context.set_default_timeout(5000)
        return context

    async def activate(self, page, session, driver, point):
        start = {"type":"touchStart", "touchPoints":[point], "modifiers":0}
        end = {"type":"touchEnd", "touchPoints":[], "modifiers":0}
        if driver == "playwright_tap":
            await page.touchscreen.tap(**point)
        elif driver == "persistent_dispatch_concurrent":
            await asyncio.gather(session.send("Input.dispatchTouchEvent", start), session.send("Input.dispatchTouchEvent", end))
        elif driver == "synthesize_tap_50ms":
            await session.send("Input.synthesizeTapGesture", {**point,"duration":50,"tapCount":1,"gestureSourceType":"touch"})
        else:
            await session.send("Input.dispatchTouchEvent", start)
            await page.wait_for_timeout(50)
            await session.send("Input.dispatchTouchEvent", end)

    async def swipe(self, session):
        for kind, points in (("touchStart",[{"x":195,"y":250,"id":1}]),
                             ("touchMove",[{"x":195,"y":550,"id":1}]), ("touchEnd",[])):
            await session.send("Input.dispatchTouchEvent", {"type":kind,"touchPoints":points,"modifiers":0})

    async def paced_swipe(self, page, session, dwell=False):
        await session.send("Input.dispatchTouchEvent", {"type":"touchStart","touchPoints":[{"x":195,"y":250,"id":1}],"modifiers":0})
        for step in range(1, 9):
            await page.wait_for_timeout(30)
            await session.send("Input.dispatchTouchEvent", {"type":"touchMove",
                "touchPoints":[{"x":195,"y":250+300*step/8,"id":1}],"modifiers":0})
        if dwell:
            await page.wait_for_timeout(120)
            await session.send("Input.dispatchTouchEvent", {"type":"touchMove","touchPoints":[{"x":195,"y":550,"id":1}],"modifiers":0})
        await session.send("Input.dispatchTouchEvent", {"type":"touchEnd","touchPoints":[],"modifiers":0})

    async def viewport(self, page):
        return await page.evaluate("""() => ({scroll:{x:scrollX,y:scrollY,documentTop:document.scrollingElement.scrollTop,
          documentLeft:document.scrollingElement.scrollLeft},viewport:{width:innerWidth,height:innerHeight},
          visualViewport:visualViewport?{pageLeft:visualViewport.pageLeft,pageTop:visualViewport.pageTop,
            offsetLeft:visualViewport.offsetLeft,offsetTop:visualViewport.offsetTop,width:visualViewport.width,
            height:visualViewport.height,scale:visualViewport.scale}:null})""")

    async def target(self, page, selector):
        result = await page.locator(selector).evaluate("""el => {
          const r=el.getBoundingClientRect(),s=getComputedStyle(el),x=r.x+r.width/2,y=r.y+r.height/2;
          const hit=document.elementFromPoint(x,y);
          return {point:{x,y},visible:r.width>0&&r.height>0&&s.visibility==='visible'&&s.display!=='none',
            disabled:!!el.disabled,hitMatches:hit===el||el.contains(hit),bounds:{x:r.x,y:r.y,width:r.width,height:r.height}};
        }""")
        assert result["visible"] and not result["disabled"] and result["hitMatches"], result
        return result

    async def variant(self, browser, name):
        context = await self.context(browser)
        page = await context.new_page()
        row = {"name":name,"complete":False,"errors":[]}
        self.report["variants"].append(row)
        page.on("pageerror", lambda e: row["errors"].append(str(e)))
        try:
            await page.set_content(FIXTURE)
            row["environment"] = await page.evaluate(TRACE)
            row["view_before"] = await self.viewport(page)
            await page.evaluate("""() => {
              document.querySelector('#target').addEventListener('click',e=>__touchProbe.handlers.push({trusted:e.isTrusted,type:e.type,time:e.timeStamp}));
              document.querySelector('#surface').addEventListener('pointerdown',e=>e.currentTarget.setPointerCapture(e.pointerId));
            }""")
            session = await context.new_cdp_session(page)
            if name.endswith("explicit_emulation"):
                await session.send("Emulation.setTouchEmulationEnabled", {"enabled":True})
                row["explicit_emulation"] = {"enabled":True}
            driver = name
            if "swipe" in name or name == "native_scroll_no_fling_then_dispatch_50ms":
                if name == "native_scroll_no_fling_then_dispatch_50ms":
                    row["scroll_gesture"] = {"x":195,"y":250,"yDistance":300,"speed":800,"preventFling":True,"gestureSourceType":"touch"}
                    await session.send("Input.synthesizeScrollGesture", row["scroll_gesture"])
                elif "8_steps" in name:
                    await self.paced_swipe(page, session, dwell="dwell" in name)
                else:
                    await self.swipe(session)
                if name.startswith("mixed_"):
                    await session.detach()
                    session = None
                    driver = "playwright_tap"
                else:
                    driver = "persistent_dispatch_50ms"
                # Match the approximate observed post-swipe/Menu interval. This
                # is fixed across every swipe variant, not a retry or wait-to-pass.
                await page.wait_for_timeout(650)
                row["view_after_swipe"] = await self.viewport(page)
            row["target"] = await self.target(page, "#target")
            await self.activate(page, session, driver, row["target"]["point"])
            await page.wait_for_timeout(350)
            row["trace"] = await page.evaluate("__touchProbe")
            row["view_after_tap"] = await self.viewport(page)
            row["trusted_single_click"] = len(row["trace"]["handlers"]) == 1 and row["trace"]["handlers"][0]["trusted"]
            row["complete"] = True
        except Exception as error:
            row["failure"] = str(error)
        finally:
            self.save()
            await context.close()

    async def home(self, browser, driver):
        context = await self.context(browser)
        served = {}
        row = self.report["home"] = {"driver":driver,"errors":[],"request_failures":[],"complete":False}
        async def local(route):
            url = route.request.url
            if url.startswith("blob:http://table.test/"):
                await route.continue_();return
            parsed = urlsplit(url)
            if parsed.netloc != "table.test":
                await route.abort();return
            path = (self.root / (unquote(parsed.path).lstrip("/") or "index.html")).resolve()
            if not path.is_relative_to(self.root) or not path.is_file():
                await route.fulfill(status=404);return
            served[str(path.relative_to(self.root))] = hashlib.sha256(path.read_bytes()).hexdigest()
            await route.fulfill(path=path, content_type=mimetypes.guess_type(path)[0] or "application/octet-stream")
        await context.route("**/*", local)
        seed = {"bank":1000,"set":{"tableView":"classic","sound":False,"ambience":False,"coach":False,"speed":3,"studioLooks":[]}}
        await context.add_init_script("localStorage.setItem('qc21-share-rounds','off');localStorage.setItem('bj-cincy',JSON.stringify("+json.dumps(seed)+"));")
        page = await context.new_page()
        page.on("pageerror", lambda e: row["errors"].append(str(e)))
        page.on("requestfailed", lambda r: row["request_failures"].append({"url":r.url,"error":r.failure}))
        try:
            await page.goto("http://table.test", wait_until="commit", timeout=15000)
            await page.wait_for_function("window.__bj&&window.QC21Session?.state==='active'", timeout=10000)
            await page.evaluate("async()=>{await document.fonts.ready;await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))}")
            row["environment"] = await page.evaluate(TRACE)
            row["view_before"] = await self.viewport(page)
            await page.evaluate("""() => {
              const b=document.querySelector('#hPlay'),original=b.onclick;
              if(typeof original!=='function')throw Error('Missing native Home handler');
              b.onclick=function(...args){__touchProbe.handlers.push({trusted:args[0]?.isTrusted,type:args[0]?.type,time:args[0]?.timeStamp});return Reflect.apply(original,this,args)};
            }""")
            session = await context.new_cdp_session(page)
            if driver.endswith("explicit_emulation"):
                await session.send("Emulation.setTouchEmulationEnabled", {"enabled":True})
            row["target"] = await self.target(page, "#hPlay")
            await self.activate(page, session, driver, row["target"]["point"])
            await page.wait_for_timeout(750)
            row["trace"] = await page.evaluate("__touchProbe")
            row["view_after_tap"] = await self.viewport(page)
            row["after"] = await page.evaluate("({homeHidden:document.querySelector('#home').hidden,bank:__bj.P.bank,bets:{...__bj.bets},phase:__bj.phase,view:__bj.P.set.tableView,canvasCount:document.querySelectorAll('#tableScene canvas').length})")
            row["trusted_single_click"] = len(row["trace"]["handlers"]) == 1 and row["trace"]["handlers"][0]["trusted"]
            row["complete"] = True
        except Exception as error:
            row["failure"] = str(error)
        finally:
            row["served_sha256"] = served
            self.save()
            await context.close()

    async def run(self):
        async with async_playwright() as playwright:
            browser = await playwright.chromium.launch(args=["--no-sandbox"])
            self.report["browser"] = browser.version
            try:
                for name in VARIANTS:
                    await self.variant(browser, name)
                results = {row["name"]:row.get("trusted_single_click",False) for row in self.report["variants"]}
                self.report["observed_working_post_swipe_variants"] = [name for name,worked in results.items()
                    if worked and ("swipe" in name or "scroll_no_fling" in name)]
                priority = ("persistent_dispatch_50ms","persistent_dispatch_concurrent",
                            "persistent_dispatch_50ms_explicit_emulation","playwright_tap")
                driver = next((name for name in priority if results[name]), None)
                self.report["selected_observed_driver"] = driver
                self.report["selection_scope"] = "Fixture click success; the unchanged camera harness still requires actual post-swipe/WebGL validation."
                if driver:
                    await self.home(browser, driver)
                self.report["source_unchanged"] = source_hashes(self.root) == self.report["source_sha256"]
                self.report["complete"] = all(row["complete"] for row in self.report["variants"]) and bool(driver) and self.report["home"]["complete"]
                self.report["diagnostic_valid"] = bool(self.report["complete"] and results["playwright_tap"] and self.report["source_unchanged"] and
                    not any(row["errors"] for row in self.report["variants"]) and not self.report["home"]["errors"] and not self.report["home"]["request_failures"] and
                    self.report["home"]["trusted_single_click"] and self.report["home"]["after"]["homeHidden"] and
                    self.report["home"]["after"]["bank"] == 1000 and not any(self.report["home"]["after"]["bets"].values()))
            finally:
                self.save()
                await browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    probe = Probe(args)
    try:
        asyncio.run(asyncio.wait_for(probe.run(), timeout=175))
    except Exception as error:
        probe.report["failure"] = str(error)
        raise
    finally:
        probe.save()
    assert probe.report["diagnostic_valid"], "Native-touch diagnostic or real Home confirmation failed"


if __name__ == "__main__":
    main()
