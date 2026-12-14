#!/usr/bin/env python3
"""Capture every Original 2D preset from an isolated checkout.

This records actual full-page browser output and geometry, not a simulated
render or a 3D fallback. Baseline observations are not candidate acceptance.
"""
import argparse
import hashlib
import json
import re
import signal
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

from capture_world import local_route, source_hashes


PROFILES = {
    "desktop": {"width": 1440, "height": 900, "mobile": False, "dpr": 1},
    "phone": {"width": 390, "height": 844, "mobile": True, "dpr": 2},
    "small-phone": {"width": 320, "height": 568, "mobile": True, "dpr": 2},
    "short-phone": {"width": 390, "height": 667, "mobile": True, "dpr": 2},
    "landscape": {"width": 844, "height": 390, "mobile": True, "dpr": 2},
    "tablet": {"width": 1024, "height": 768, "mobile": True, "dpr": 2},
    "wide": {"width": 1920, "height": 1080, "mobile": False, "dpr": 1},
}

GEOMETRY = """() => {
    const visible=el => !!el && el.getClientRects().length>0 &&
        getComputedStyle(el).visibility!=='hidden' && getComputedStyle(el).display!=='none';
    const rect=el => {
        const r=el.getBoundingClientRect();
        return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};
    };
    const identify=el => el.id ? '#'+el.id :
        el.matches('[data-a]') ? '[data-a="'+el.dataset.a+'"]' :
        el.matches('[data-k]') ? '[data-k="'+el.dataset.k+'"]' :
        el.matches('[data-v]') ? '[data-v="'+el.dataset.v+'"]' : el.className;
    const controls=[...document.querySelectorAll(
        '#bMenu,#tableGlance,#bDeal,#rack .chip,#seats .spot,#seats .sb,#acts button,'+
        '#bClear,#bUndo,#bX2,#bInsY,#bInsN,#nextHand')].filter(visible).map(el=>{
        const r=rect(el),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        return {selector:identify(el),text:(el.innerText||el.getAttribute('aria-label')||'').trim(),...r,
            inside:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,
            reachable:hit===el||el.contains(hit),disabled:el.disabled,
            touch44:r.width>=43.9&&r.height>=43.9};
    });
    const labels=[...document.querySelectorAll(
        '#seats .lab,#seats .amt,.otag b,.otag .ob,#tableLimits,#dealerPolicy,#bank,#betv,'+
        '#tgtTxt,#tableGlance b,#tableGlance small,#shoeTxt,#discTxt')].filter(visible).map(el=>{
        const lines=[],walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
        for(let node;(node=walker.nextNode());){
            if(!node.textContent.trim())continue;
            const range=document.createRange();range.selectNodeContents(node);
            for(const r of range.getClientRects())lines.push({x:r.x,y:r.y,right:r.right,bottom:r.bottom});
        }
        return {selector:identify(el),text:el.textContent.trim(),...rect(el),
            scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,lines,
            textInsideViewport:lines.every(r=>r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1)};
    });
    const parts={};
    for(const selector of ['#app','#table','.dz','#dhand','#srow','#seats','#rack','footer','#tableNav','#oL','#oR']){
        const el=document.querySelector(selector);if(visible(el))parts[selector]=rect(el);
    }
    return {viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},
        document:{width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight},
        classes:document.documentElement.className,controls,labels,parts,
        cards:[...document.querySelectorAll('#dhand .card,#seats .card,.opp .card')].filter(visible)
            .map(el=>({label:el.getAttribute('aria-label'),...rect(el)}))};
}"""

STATE = """() => ({bank:__bj.P.bank,bets:{...__bj.bets},phase:__bj.phase,pos:__bj.pos,
    hands:__bj.hands.map(h=>({cards:h.cards.map(c=>c.r+c.s),bet:h.bet,done:h.done})),
    dealer:__bj.dealer.cards.map(c=>c.r+c.s),history:localStorage.getItem('qc21-history-v1'),
    table:__bj.P.set.table,mode:__bj.P.set.tableView,theme:__bj.P.set.look.theme})"""


def checkout_info(root):
    return {
        "commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip(),
        "build": re.search(r"const BUILD='([^']+)'", (root / "index.html").read_text())[1],
        "source_sha256": source_hashes(root),
    }


class Capture:
    def __init__(self, args):
        self.args, self.root = args, args.root.resolve()
        self.profile = PROFILES[args.profile]
        self.started = time.monotonic()
        self.output = args.output.resolve()
        self.output.mkdir(parents=True, exist_ok=True)
        self.report = {
            "label": args.label, "profile": args.profile, "viewport": self.profile,
            "scope": "Isolated Original 2D checkout; real full-page browser captures. No production writes or physical-device claim.",
            "mode": "baseline observation", "checkout": checkout_info(self.root),
            "steps": [], "images": [], "page_errors": [], "console": [],
            "failed_local_responses": [], "blocked_external_requests": [], "passed": False,
        }
        self.save()

    def save(self):
        self.report["elapsed_seconds"] = round(time.monotonic() - self.started, 3)
        target = self.output / (self.args.label + "-" + self.args.profile + ".json")
        temporary = target.with_suffix(".tmp")
        temporary.write_text(json.dumps(self.report, indent=2) + "\n")
        temporary.replace(target)

    def step(self, name, operation):
        row = {"name": name, "status": "started", "seconds": round(time.monotonic() - self.started, 3)}
        self.report["steps"].append(row)
        self.report["current_step"] = name
        self.save()  # The artifact identifies the blocking operation if the process is killed.
        try:
            result = operation()
        except Exception as error:
            row.update(status="failed", error=str(error))
            self.save()
            raise
        row["status"] = "passed"
        self.save()
        return result

    def tap(self, selector):
        locator = self.page.locator(selector).first
        return self.step("tap " + selector, locator.tap if self.profile["mobile"] else locator.click)

    def classic(self):
        state = self.step("require Original 2D", lambda: self.page.evaluate("""() => ({
            mode:__bj.P.set.tableView,cinematic:document.documentElement.classList.contains('cinematic'),
            scene3d:document.documentElement.classList.contains('scene3d'),
            canvases:document.querySelectorAll('#tableScene canvas').length
        })"""))
        assert state == {"mode": "classic", "cinematic": False, "scene3d": False, "canvases": 0}, state

    def maker(self):
        self.tap("#bMenu")
        self.tap('[data-open="m-look"]')
        self.tap('[data-maker-view="classic"]')
        self.tap('[data-studio-jump="studioThemes"]')

    def preset(self, key):
        self.maker()
        self.tap('[data-studio-preset="' + key + '"]')
        self.tap("#studioDone")
        self.step("wait for preset " + key, lambda: self.page.wait_for_function(
            "key => __bj.P.set.look.theme===key && !document.querySelector('#m-look').classList.contains('open')", arg=key))
        self.classic()

    def capture(self, name):
        self.classic()
        self.step("settle " + name, lambda: self.page.evaluate("""async () => {
            await document.fonts.ready;
            await Promise.all([...document.images].filter(img=>!img.complete).map(img=>img.decode().catch(()=>{})));
            await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
        }"""))
        row = {"name": name, "state": self.step("state " + name, lambda: self.page.evaluate(STATE))}
        row["geometry"] = self.step("geometry " + name, lambda: self.page.evaluate(GEOMETRY))
        self.report["images"].append(row)
        filename = self.args.label + "-" + self.args.profile + "-" + name + ".png"
        png = self.step("full-page screenshot " + name, lambda: self.page.screenshot(
            path=self.output / filename, full_page=True, animations="disabled", timeout=15000))
        row.update(screenshot=filename, sha256=hashlib.sha256(png).hexdigest(),
                   capture_kind="unmodified full page, all game UI included")
        self.save()
        print(json.dumps({"profile": self.args.profile, "image": filename, "phase": row["state"]["phase"]}), flush=True)
        return row

    def prepare_hand(self):
        from test_table import edit_saved_game
        self.tap('#seats [data-k="main"]')
        self.tap('#rack [data-v="25"]')
        self.step("require one actual $25 wager", lambda: self.page.wait_for_function(
            "__bj.bets.main===25 && __bj.P.bank===975"))
        self.step("stage deterministic saved shoe", lambda: edit_saved_game(self.page, """({table}) => {
            const cards=table.shoe.match(/../g);
            ['8S','9D','8H','7C','2S','3D','4H','5C'].forEach((card,offset)=>{
                const to=table.pos+offset,from=cards.indexOf(card,to);
                if(from<0)throw Error('Fixture card missing: '+card);
                [cards[to],cards[from]]=[cards[from],cards[to]];
            });table.shoe=cards.join('');
        }"""))
        self.step("reload staged hand", lambda: self.page.reload(wait_until="domcontentloaded", timeout=20000))
        self.step("wait for restored game", lambda: self.page.wait_for_function(
            "!!window.__bj && window.QC21Session?.state==='active'"))
        self.tap("#hPlay")
        self.tap("#bDeal")
        self.step("wait for real active hand", lambda: self.page.wait_for_function(
            "__bj.phase==='player' && !__bj.busy && __bj.hands[0].cards.length===2"))

    def run(self, browser):
        p = self.profile
        context = self.step("create isolated context", lambda: browser.new_context(
            viewport={"width": p["width"], "height": p["height"]}, is_mobile=p["mobile"],
            has_touch=p["mobile"], device_scale_factor=p["dpr"], reduced_motion="reduce", service_workers="block"))
        context.set_default_timeout(12000)
        context.set_default_navigation_timeout(20000)
        context.route("**/*", local_route(self.root))
        context.add_init_script("""localStorage.setItem('qc21-share-rounds','off');
            if(!localStorage.getItem('bj-cincy'))localStorage.setItem('bj-cincy',JSON.stringify({bank:1000,set:{
                tableView:'classic',table:'floor',rot:false,sound:false,ambience:false,coach:false,speed:3,keep:true
            }}));""")
        try:
            self.page = self.step("create page", context.new_page)
            self.page.on("pageerror", lambda error: self.report["page_errors"].append(str(error)))
            self.page.on("console", lambda message: self.report["console"].append(
                {"type": message.type, "text": message.text}) if message.type in ("warning", "error") else None)
            self.page.on("response", lambda response: self.report["failed_local_responses"].append(
                {"url": response.url, "status": response.status}) if response.url.startswith("http://table.test") and response.status >= 400 else None)
            self.page.on("request", lambda request: self.report["blocked_external_requests"].append(
                request.url) if not request.url.startswith("http://table.test") else None)
            self.step("open checkout", lambda: self.page.goto("http://table.test", wait_until="domcontentloaded"))
            self.step("wait for game ownership", lambda: self.page.wait_for_function(
                "!!window.__bj && window.QC21Session?.state==='active'"))
            self.tap("#hPlay")
            self.maker()
            presets = self.step("inventory visible 2D design presets", lambda: self.page.locator(
                "[data-studio-preset]:visible").evaluate_all(
                    "els=>els.map(el=>({key:el.dataset.studioPreset,name:el.querySelector('b').textContent}))"))
            assert len(presets) == 12, "The reviewed inventory has 12 Original 2D designs: " + str(presets)
            self.report["design_presets"] = presets
            self.tap('[data-studio-jump="studioRules"]')
            self.report["game_table_presets"] = self.step("inventory game-table presets", lambda: self.page.evaluate("""() => ({
                options:[...document.querySelector('#oTable').options].map(o=>({key:o.value,name:o.textContent})),
                rules:__bj.TABLES
            })"""))
            self.tap("#studioDone")
            for preset in presets:
                self.preset(preset["key"])
                self.capture(preset["key"] + "-betting")
            self.prepare_hand()
            hand = self.step("record dealt hand", lambda: self.page.evaluate(STATE))
            for preset in presets:
                self.preset(preset["key"])
                row = self.capture(preset["key"] + "-active")
                for key in ("bank", "bets", "phase", "pos", "hands", "dealer", "history", "table", "mode"):
                    assert row["state"][key] == hand[key], f"Changing design altered {key}"
            assert not self.report["page_errors"], self.report["page_errors"]
            assert not self.report["console"], self.report["console"]
            assert not self.report["failed_local_responses"], self.report["failed_local_responses"]
            self.report["checkout"]["source_unchanged"] = source_hashes(self.root) == self.report["checkout"]["source_sha256"]
            assert self.report["checkout"]["source_unchanged"], "Runtime changed during capture"
            self.report["passed"] = True
            self.save()
        finally:
            self.step("close context", context.close)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--label", default="baseline")
    parser.add_argument("--profile", choices=PROFILES, required=True)
    parser.add_argument("--browser", choices=("chromium", "webkit"), default="chromium")
    parser.add_argument("--timeout", type=int, default=240, help="Whole-process deadline, including browser shutdown")
    args = parser.parse_args()
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tests"))
    capture = Capture(args)

    def deadline(signum, frame):
        raise TimeoutError("The 2D capture exceeded its whole-process deadline")

    signal.signal(signal.SIGALRM, deadline)
    signal.alarm(args.timeout)
    try:
        with sync_playwright() as playwright:
            engine = getattr(playwright, args.browser)
            browser = capture.step("launch " + args.browser, lambda: engine.launch(timeout=20000))
            capture.report["browser"] = {"engine": args.browser, "version": browser.version}
            try:
                capture.run(browser)
            finally:
                capture.step("close browser", browser.close)
    except Exception as error:
        capture.report["failure"] = str(error)
        capture.report["passed"] = False
        capture.save()
        raise
    finally:
        signal.alarm(0)


if __name__ == "__main__":
    main()
