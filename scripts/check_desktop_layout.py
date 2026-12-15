#!/usr/bin/env python3
"""Check hosted-table layout and native controls in an isolated checkout.

The relay and clipboard are local test doubles. Cards, wagers, the scene and
all UI actions use the shipped game. A cinematic case must render real WebGL;
fallback is a failure, and software rendering is not a device-speed result.
"""
import argparse
import hashlib
import json
import signal
import sys
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from capture_world import settle_world, source_hashes, world_snapshot


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests"))
from test_multiplayer_relay import BLOCK_PEER, relay_room
from test_table import edit_saved_game, table_tap, wait_for_game


PROFILES = {
    "phone": (390, 844, True),
    "small-phone": (320, 568, True),
    "landscape": (844, 390, True),
    "tablet": (1024, 768, True),
    "tablet-portrait": (768, 1024, True),
    "laptop": (1366, 768, False),
}

NO_WEBGL = """const getContext=HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext=function(kind,...args){
  return /webgl/i.test(kind)?null:getContext.call(this,kind,...args)};"""


class RotatingRelay:
    """Use the existing encrypted relay fixture, with one forgotten-room reply."""
    def __init__(self):
        self.route = relay_room()
        self.code = "ABC234"
        self.expire = False

    def __call__(self, route):
        path = urlsplit(route.request.url).path
        if path == "/table/poll" and self.expire:
            self.expire = False
            self.code = "WWWWWW"
            route.fulfill(status=404, json={"error": "missing"})
            return
        if path == "/table/host":
            fixture = self

            class Reply:
                def __getattr__(self, key):
                    return getattr(route, key)

                def fulfill(self, **kwargs):
                    kwargs["json"] = {**kwargs["json"], "code": fixture.code}
                    return route.fulfill(**kwargs)

            self.route(Reply())
            return
        self.route(route)

STATE = """() => ({bank:__bj.P.bank,bets:{...__bj.bets},phase:__bj.phase,pos:__bj.pos,
  hands:__bj.hands.map(h=>({cards:h.cards.map(c=>c.r+c.s),bet:h.bet,done:h.done})),
  dealer:__bj.dealer.cards.map(c=>c.r+c.s),history:localStorage.getItem('qc21-history-v1')})"""

LAYOUT = r"""() => {
  const visible=el=>!!el&&el.getClientRects().length>0&&
    getComputedStyle(el).visibility==='visible'&&getComputedStyle(el).display!=='none'&&
    getComputedStyle(el).opacity!=='0';
  const rect=el=>{const r=el.getBoundingClientRect();return {
    x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom}};
  const inside=r=>r.x>=-.5&&r.y>=-.5&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5;
  const measure=el=>{
    const r=rect(el),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    const runs=[],walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    for(let node;(node=walker.nextNode());){
      if(!node.textContent.trim()||!visible(node.parentElement))continue;
      const range=document.createRange();range.selectNodeContents(node);
      for(const t of range.getClientRects())if(t.width&&t.height)runs.push({
        text:node.textContent.trim(),x:t.x,y:t.y,right:t.right,bottom:t.bottom});
    }
    return {id:el.id||el.dataset.a,visible:visible(el),disabled:!!el.disabled,inside:inside(r),
      hit:hit===el||el.contains(hit),text:el.innerText,...r,runs};
  };
  const head=['#bMenu','#tableCodeButton','#tableGlance'].map(s=>measure(document.querySelector(s)));
  const actions=[...document.querySelectorAll('#bDeal,#bClear,#bUndo,#bX2,#acts button,#nextHand')]
    .filter(visible).map(measure);
  const host=document.querySelector('#tableScene'),scene=!!window.QC21Scene?.ready,
    rotated=document.documentElement.classList.contains('rot'),box=rect(host);
  const screen=p=>{let x=p.x/100,y=p.y/100;if(rotated)[x,y]=[1-y,x];
    return {x:box.x+x*box.width,y:box.y+y*box.height}};
  const physical=[...document.querySelectorAll('#rack .chip,#seats .spot,#seats .sb')]
    .filter(el=>!!el.getClientRects().length).map(el=>{
      if(!scene)return {...measure(el),id:el.dataset.v||el.dataset.k};
      const anchor=QC21Scene.anchor(el);if(!anchor)return {id:el.dataset.v||el.dataset.k,anchor:null};
      const p=screen(anchor),hit=document.elementFromPoint(p.x,p.y);
      const blocker=hit?.closest('button,a,select,input,textarea,.modal,.sinfo,footer,#rack,.bets,#sceneExploreControls,[role=button]');
      return {id:el.dataset.v||el.dataset.k,anchor,disabled:!!el.disabled,
        inside:p.x>=0&&p.y>=0&&p.x<innerWidth&&p.y<innerHeight,pick:QC21Scene.pick(p.x,p.y)===el,
        blocker:blocker?.id||blocker?.className||null,...p};
    });
  const cards=[...document.querySelectorAll('#dhand .card,#seats .card')].map(el=>{
    if(!scene)return {label:el.getAttribute('aria-label'),...rect(el),inside:inside(rect(el))};
    const anchor=QC21Scene.anchor(el),p=anchor?screen(anchor):null;
    return {label:el.getAttribute('aria-label'),anchor,...p,
      inside:!!p&&p.x>=0&&p.y>=0&&p.x<innerWidth&&p.y<innerHeight};
  });
  return {head,actions,physical,cards,scene,sceneState:host.dataset.scene,rotated,
    nav:rect(document.querySelector('#tableNav')),code:measure(document.querySelector('#tcode')),
    codeInEquipment:document.querySelector('.equipment-captions').contains(document.querySelector('#tcode')),
    codeInHeader:document.querySelector('#tableNav').contains(document.querySelector('#tableCodeButton')),
    viewport:{width:innerWidth,height:innerHeight},documentWidth:document.documentElement.scrollWidth,
    phase:__bj.phase,codeText:__bj.NET.code,
    flashing:document.querySelectorAll('#acts button').length&&[...document.querySelectorAll('#acts button')]
      .some(el=>el.getAnimations().some(a=>a.effect.getTiming().iterations===Infinity))};
}"""


def overlap(a, b):
    return min(a["right"], b["right"]) - max(a["x"], b["x"]) > .5 and \
        min(a["bottom"], b["bottom"]) - max(a["y"], b["y"]) > .5


class Check:
    def __init__(self, args):
        self.args = args
        self.output = args.output.resolve()
        self.output.mkdir(parents=True, exist_ok=True)
        self.mobile = PROFILES[args.profile][2]
        self.report = {"task": "DESKTOP-001", "profile": args.profile, "view": args.view,
                       "scope": args.scope,
                       "source_sha256": source_hashes(ROOT), "checks": [], "layouts": [],
                       "captures": [], "page_errors": [], "asset_errors": [], "passed": False}

    def save(self):
        (self.output / "report.json").write_text(json.dumps(self.report, indent=2) + "\n")

    def check(self, name, passed, details=None):
        row = {"name": name, "passed": bool(passed)}
        if details is not None:
            row["details"] = details
        self.report["checks"].append(row)
        self.save()
        print(json.dumps(row), flush=True)
        assert passed, name + (": " + str(details) if details is not None else "")

    def tap(self, selector):
        # Existing helper resolves physical controls through actual scene anchors.
        # The scene is intentionally unmounted while the Home screen is open.
        if selector == "#hPlay":
            target = self.page.locator(selector)
            target.tap() if self.mobile else target.click()
            return
        table_tap(self.page, selector, touch=self.mobile)

    def settle(self):
        if self.args.view == "cinematic":
            if self.page.evaluate("__bj.NET.on"):
                # Joined guests continuously poll the encrypted relay. Waiting
                # for global network silence would never finish; the initial
                # solo scene already waited for its assets before joining.
                self.page.wait_for_function("window.QC21Scene?.ready&&document.documentElement.classList.contains('scene3d')&&document.querySelector('#tableScene').dataset.scene==='ready'", timeout=45000)
                assert self.page.locator("#tableScene canvas").is_visible(), "A shared-table WebGL canvas must remain visible"
            else:
                settle_world(self.page)
        elif self.args.view == "fallback":
            self.page.wait_for_function("document.querySelector('#tableScene').dataset.scene==='fallback'")
            self.check("fallback remains playable without a mounted 3D scene", not self.page.evaluate(
                "document.documentElement.classList.contains('scene3d')"))
        self.page.evaluate("""async()=>{
          await document.fonts.ready;
          await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
        }""")

    def state(self):
        return self.page.evaluate(STATE)

    def layout(self, name, hosted=True):
        self.settle()
        row = {"name": name, **self.page.evaluate(LAYOUT)}
        self.report["layouts"].append(row)
        self.save()
        shown = [r for r in row["head"] if r["visible"]]
        code = next(r for r in row["head"] if r["id"] == "tableCodeButton")
        cinematic = self.args.view != "classic"
        self.check(name + ": correct code presentation", code["visible"] == (hosted and cinematic) and
                   row["code"]["visible"] == (hosted and not cinematic) and row["codeInEquipment"] and
                   row["codeInHeader"], {"header": code, "original": row["code"]})
        self.check(name + ": header controls fit and receive input", all(r["inside"] and r["hit"] for r in shown)
                   and row["documentWidth"] <= row["viewport"]["width"] + 1, shown)
        self.check(name + ": header controls do not overlap", all(not overlap(a, b)
                   for i, a in enumerate(shown) for b in shown[i + 1:]), shown)
        if self.mobile:
            self.check(name + ": header has usable touch targets", all(r["width"] >= 43.9 and r["height"] >= 43.9
                       for r in shown), shown)
        if hosted and cinematic:
            code_runs = [run for run in code["runs"] if row["codeText"] in run["text"]]
            self.check(name + ": full table code is readable in the header", row["codeText"] in code["text"] and
                       bool(code_runs) and
                       all(run["x"] >= code["x"] - .5 and run["right"] <= code["right"] + .5 and
                           run["y"] >= code["y"] - .5 and run["bottom"] <= code["bottom"] + .5
                           for run in code_runs), code)
        self.check(name + ": visible play actions fit and receive input", all(r["inside"] and (r["disabled"] or r["hit"])
                   for r in row["actions"]), row["actions"])
        self.check(name + ": turn buttons do not flash", not row["flashing"])
        if row["phase"] == "betting":
            physical = row["physical"]
            self.check(name + ": betting targets are inside the view", bool(physical) and all(r["inside"] for r in physical), physical)
            if self.args.view == "cinematic":
                self.check(name + ": enabled betting targets are actually pickable", all(
                    r.get("pick") and not r["blocker"] for r in physical if not r["disabled"]), physical)
        if row["cards"]:
            self.check(name + ": every card has a visible position", all(r["inside"] for r in row["cards"]), row["cards"])
            if self.args.view == "cinematic":
                self.check(name + ": header stays above card positions", all(
                    not (h["x"] <= card["x"] <= h["right"] and h["y"] <= card["y"] <= h["bottom"])
                    for h in shown for card in row["cards"]), row["cards"])
        return row

    def capture(self, name):
        self.page.wait_for_function("!document.querySelector('#toast.show')", timeout=10000)
        path = self.output / (name + ".png")
        image = self.page.screenshot(path=path, timeout=90000)
        self.report["captures"].append({"name": name, "file": path.name, "sha256": hashlib.sha256(image).hexdigest()})
        self.save()

    def sheet(self):
        if self.args.view != "classic":
            self.tap("#tableCodeButton")
        else:
            self.tap("#bMenu")
            self.tap('[data-open="m-play"]')
        self.check("table code opens the actual Players sheet", self.page.locator("#m-play").is_visible())
        self.check("Players sheet retains the complete code", self.page.evaluate("__bj.NET.code")
                   in self.page.locator("#mpBox .code").inner_text())

    def close_sheet(self):
        self.tap('#m-play [data-close]')

    def context(self, browser, view):
        width, height, mobile = PROFILES[self.args.profile]
        context = browser.new_context(viewport={"width": width, "height": height},
                                      is_mobile=mobile, has_touch=mobile, device_scale_factor=2 if mobile else 1,
                                      reduced_motion="reduce", service_workers="block")
        context.route("**/*", self.route)
        context.add_init_script(BLOCK_PEER)
        if view == "fallback":
            context.add_init_script(NO_WEBGL)
        seed = {"bank": 1000, "set": {"tableView": "cinematic" if view == "fallback" else view, "table": "floor", "rot": False,
                "sound": False, "ambience": False, "coach": False, "speed": 4, "keep": True,
                "mpOwn": True, "look": {"world": "casino"}}}
        context.add_init_script("""if(!localStorage.getItem('bj-cincy'))localStorage.setItem('bj-cincy',JSON.stringify(""" +
                                json.dumps(seed) + """));
          Object.defineProperty(navigator,'share',{configurable:true,value:undefined});
          Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__copiedInvite=text}}});
        """)
        page = context.new_page()
        page.set_default_timeout(30000)
        page.on("pageerror", lambda error: self.report["page_errors"].append(str(error)))
        page.on("response", lambda response: self.report["asset_errors"].append({"url": response.url, "status": response.status})
                     if response.status >= 400 and urlsplit(response.url).netloc == "table.test" else None)
        return context, page

    def open_page(self):
        self.page.goto("https://table.test", wait_until="domcontentloaded", timeout=45000)
        wait_for_game(self.page)
        self.tap("#hPlay")

    def host(self):
        self.tap("#bMenu")
        self.tap('[data-open="m-play"]')
        self.tap('#mpTab [data-tab="host"]')
        self.tap("#bHost")
        self.page.wait_for_function("__bj.NET.host&&__bj.NET.code==='ABC234'")
        self.close_sheet()

    def explore(self):
        if self.args.view != "cinematic":
            return
        before = self.state()
        self.tap("#bMenu")
        self.tap("#bExplore3D")
        self.check("table code hides while camera controls are open", not self.page.locator("#tableCodeButton").is_visible())
        self.tap("#sceneResetView")
        self.tap("#sceneBackToPlay")
        self.layout("camera-controls-closed")
        self.check("Reset and Done preserve the staged wager", self.state() == before)

    def terminal(self):
        if self.args.view == "cinematic":
            self.report["graphics"] = world_snapshot(self.page)
        self.check("no page errors", not self.report["page_errors"], self.report["page_errors"])
        self.check("all local assets load", not self.report["asset_errors"], self.report["asset_errors"])
        self.check("runtime files remain the tested source", source_hashes(ROOT) == self.report["source_sha256"])
        self.report["passed"] = True

    def failure(self, error):
        self.report["failure"] = str(error)
        try:
            self.report["failure_layout"] = self.page.evaluate(LAYOUT)
            self.capture("failure")
        except Exception as diagnostic:
            self.report["diagnostic_failure"] = str(diagnostic)

    def run_guest(self, browser):
        self.route = RotatingRelay()
        host_context, host = self.context(browser, "classic")
        guest_context, guest = self.context(browser, self.args.view)
        try:
            self.page = host
            self.open_page()
            self.host()
            self.page = guest
            self.open_page()
            self.layout("guest-before-join", hosted=False)
            self.tap("#bMenu")
            self.tap('[data-open="m-play"]')
            self.page.locator("#oCode").fill("ABC234")
            self.tap("#bJoin")
            self.page.wait_for_function("__bj.NET.client&&__bj.NET.code==='ABC234'")
            self.page.locator("#m-play").wait_for(state="hidden")
            self.layout("guest-joined")
            self.capture("guest-joined")
            before = self.state()
            self.sheet()
            self.check("guest retains existing host-only invitation permissions", self.page.locator("#bInvite").count() == 0)
            self.close_sheet()
            self.check("guest table details preserve their game", self.state() == before)
            self.page.set_viewport_size({"width": 320, "height": 568})
            self.route.expire = True
            host.wait_for_function("__bj.NET.code==='WWWWWW'", timeout=15000)
            self.page.wait_for_function("__bj.NET.code==='WWWWWW'", timeout=15000)
            self.layout("guest-code-updated")
            self.check("host and guest receive the server's replacement code", host.locator("#tcode").inner_text().endswith("WWWWWW"))
            self.capture("guest-wide-code-small-phone")
            self.sheet()
            self.tap("#bLeaveT")
            self.page.wait_for_function("!__bj.NET.on")
            self.close_sheet()
            self.layout("guest-left", hosted=False)
            self.check("leaving the table removes the guest code and keeps the host open", host.evaluate("__bj.NET.host&&__bj.NET.code==='WWWWWW'"))
            self.terminal()
        except Exception as error:
            self.failure(error)
            raise
        finally:
            self.save()
            guest_context.close()
            host_context.close()

    def run(self, browser):
        width, height, mobile = PROFILES[self.args.profile]
        self.route = relay_room()
        context, self.page = self.context(browser, self.args.view)
        try:
            self.open_page()
            self.layout("solo", hosted=False)
            # Native side-target/denomination input before the hosted hand.
            for key in ("main", "ll", "bu", "tri"):
                self.tap(f'#seats [data-k="{key}"]')
                self.tap('#rack [data-v="5"]')
                self.page.wait_for_function("key=>__bj.bets[key]===5", arg=key)
            self.check("all four betting areas accept native input exactly once", self.page.evaluate(
                "__bj.P.bank===980&&Object.values(__bj.bets).every(value=>value===5)"))
            self.tap("#bClear")
            self.check("clearing the four wagers refunds exactly $20", self.page.evaluate(
                "__bj.P.bank===1000&&Object.values(__bj.bets).every(value=>value===0)"))
            self.tap('#seats [data-k="main"]')
            self.tap('#rack [data-v="25"]')
            edit_saved_game(self.page, """({table},sequence)=>{
              const cards=table.shoe.match(/../g);
              sequence.forEach((card,offset)=>{const to=table.pos+offset,from=cards.indexOf(card,to);
                if(from<0)throw Error('Missing fixture card '+card);
                [cards[to],cards[from]]=[cards[from],cards[to]]});table.shoe=cards.join('');
            }""", ['8S', '9D', '8H', '7C', '8D', '8C', '2S', '3H', '4D', '5C', 'TS'])
            self.page.reload(wait_until="commit", timeout=150000)
            wait_for_game(self.page)
            self.tap("#hPlay")
            self.settle()
            self.host()
            self.layout("hosted-betting")
            self.capture("hosted-betting")
            before = self.state()
            self.sheet()
            self.tap("#bInvite")
            self.check("native invite action keeps the correct table link", self.page.evaluate(
                "window.__copiedInvite==='https://wh1tkr.github.io/queen-city-21/?join=ABC234&room=4'"))
            self.close_sheet()
            self.check("viewing and copying the code preserves the wager", self.state() == before)
            self.explore()
            if not mobile and self.args.view == "cinematic":
                self.page.locator("#tableCodeButton").focus()
                self.page.keyboard.press("Enter")
                self.check("table code supports keyboard activation", self.page.locator("#m-play").is_visible())
                self.page.keyboard.press("Escape")
                self.check("Escape closes the Players sheet", not self.page.locator("#m-play").is_visible())
            self.tap("#bDeal")
            self.page.wait_for_function("__bj.phase==='player'&&!__bj.busy")
            self.layout("active-hand")
            before = self.state()
            self.sheet()
            self.check("host invitation remains available during play", self.page.locator("#bInvite").is_enabled())
            self.close_sheet()
            self.check("opening table details preserves the active hand", self.state() == before)
            for count in range(2, 5):
                self.tap('#acts [data-a="split"]')
                self.page.wait_for_function("n=>__bj.phase==='player'&&!__bj.busy&&__bj.hands.length===n&&__bj.hands[0].cards.length===2", arg=count)
            self.layout("four-split-first-hand")
            self.capture("four-split-first-hand")
            self.check("three splits add exactly three matching wagers", self.page.evaluate("__bj.P.bank===900"))
            if self.args.profile in ("phone", "landscape"):
                before = self.state()
                other = {"width": 844, "height": 390} if self.args.profile == "phone" else {"width": 568, "height": 320}
                label = "rotated-active-hand" if self.args.profile == "phone" else "small-landscape-active-hand"
                for name, size in [(label, other), ("original-size-restored", {"width": width, "height": height})]:
                    self.page.set_viewport_size(size)
                    self.layout(name)
                    self.check(name + ": orientation preserves the complete hand", self.state() == before)
                    if name == label:
                        self.capture(name)
            for index in range(3):
                self.tap('#acts [data-a="stand"]')
                self.page.wait_for_function("i=>__bj.phase==='player'&&!__bj.busy&&__bj.hands[i].done&&__bj.hands[i+1].cards.length===2", arg=index)
            self.layout("four-split-last-hand")
            self.capture("four-split-last-hand")
            self.tap('#acts [data-a="stand"]')
            # Shared tables clear the settled round automatically, even with
            # Keep cards enabled. Next is deliberately a solo-table control.
            self.page.wait_for_function("__bj.phase==='betting'&&!__bj.busy", timeout=45000)
            self.check("four hosted hands settle exactly once", self.page.evaluate("""() => {
              const journal=JSON.parse(localStorage.getItem('qc21-history-v1')),row=journal[0];
              return __bj.P.bank===1100&&journal.length===1&&row.mode==='shared'&&row.net===100&&
                row.dealer==='9D7CTS'&&row.hands.map(h=>h.cards).join(',')==='8S2S,8C3H,8D4D,8H5C'&&
                row.hands.every(h=>h.bet===25&&h.result==='win');
            }"""))
            self.layout("hosted-round-cleared")
            self.sheet()
            self.tap("#bCloseT")
            self.page.wait_for_function("!__bj.NET.on")
            self.close_sheet()
            self.layout("closed-table", hosted=False)
            self.check("closing the shared table preserves its settled payout", self.page.evaluate("""__bj.P.bank===1100&&
              JSON.parse(localStorage.getItem('qc21-history-v1')).length===1"""))
            self.terminal()
        except Exception as error:
            self.failure(error)
            raise
        finally:
            self.save()
            context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile", choices=PROFILES, default="phone")
    parser.add_argument("--view", choices=("cinematic", "classic", "fallback"), default="cinematic")
    parser.add_argument("--scope", choices=("round", "guest"), default="round")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--executable")
    parser.add_argument("--timeout", type=int, default=480)
    args = parser.parse_args()
    check = Check(args)

    def deadline(signum, frame):
        raise TimeoutError("Hosted layout check reached its whole-process deadline")

    signal.signal(signal.SIGALRM, deadline)
    signal.alarm(args.timeout)
    try:
        with sync_playwright() as playwright:
            options = {"args": ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]}
            if args.executable:
                options["executable_path"] = args.executable
            browser = playwright.chromium.launch(**options)
            check.report["browser"] = {"engine": "chromium", "version": browser.version}
            try:
                check.run_guest(browser) if args.scope == "guest" else check.run(browser)
            finally:
                browser.close()
    finally:
        signal.alarm(0)
        check.save()


if __name__ == "__main__":
    main()
