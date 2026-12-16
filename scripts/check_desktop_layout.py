#!/usr/bin/env python3
"""Check hosted-table layout and native controls in an isolated checkout.

The relay and clipboard are local test doubles. Cards, wagers, the scene and
all UI actions use the shipped game. A cinematic case must render real WebGL;
fallback is a failure, and software rendering is not a device-speed result.
Only the explicit old-source startup negative control expects no mounted scene.
"""
import argparse
import hashlib
import json
import math
import signal
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from capture_world import settle_world, source_hashes, world_snapshot


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests"))
from test_multiplayer_relay import BLOCK_PEER, relay_room
from test_table import edit_saved_game, table_tap, wait_for_game
from test_cinematic_table import CinematicTableTests


PROFILES = {
    "phone": (390, 844, True),
    "small-phone": (320, 568, True),
    "landscape": (844, 390, True),
    "tablet": (1024, 768, True),
    "tablet-portrait": (768, 1024, True),
    "laptop": (1366, 768, False),
}
SPLIT_SHOE = ['8S', '9D', '8H', '7C', '8D', '8C', '2S', '3H', '4D', '5C', 'TS']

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
  const clipped=(el,r=rect(el))=>{
    const clips=[];
    for(let p=el.parentElement;p;p=p.parentElement){
      const css=getComputedStyle(p),b=rect(p),x=/hidden|clip|auto|scroll/.test(css.overflowX),
        y=/hidden|clip|auto|scroll/.test(css.overflowY);
      if((x&&(r.x<b.x-1||r.right>b.right+1))||(y&&(r.y<b.y-1||r.bottom>b.bottom+1)))
        clips.push({ancestor:p.id||p.className,x,y,...b});
    }
    return clips;
  };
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
  const host=document.querySelector('#tableScene'),canvas=host.querySelector('canvas'),scene=!!window.QC21Scene?.ready,
    rotated=document.documentElement.classList.contains('rot'),box=rect(host);
  const screen=p=>{let x=p.x/100,y=p.y/100;if(rotated)[x,y]=[1-y,x];
    return {x:box.x+x*box.width,y:box.y+y*box.height}};
  const physical=[...document.querySelectorAll('#rack .chip,#seats .spot,#seats .sb')]
    .filter(el=>scene||!!el.getClientRects().length).map(el=>{
      if(!scene)return {...measure(el),id:el.dataset.v||el.dataset.k};
      const meta={id:el.dataset.v||el.dataset.k,side:el.matches('.sb'),occupied:el.classList.contains('has'),
        disabled:!!el.disabled,seat:[...document.querySelectorAll('#seats>.seat')].indexOf(el.closest('.seat'))};
      const anchor=QC21Scene.anchor(el);if(!anchor)return {...meta,anchor:null};
      const p=screen(anchor),hit=document.elementFromPoint(p.x,p.y);
      const blocker=hit?.closest('button,a,select,input,textarea,.modal,.sinfo,footer,#rack,.bets,#sceneExploreControls,[role=button]');
      return {...meta,anchor,
        inside:p.x>=0&&p.y>=0&&p.x<innerWidth&&p.y<innerHeight,pick:QC21Scene.pick(p.x,p.y)===el,
        blocker:blocker?.id||blocker?.className||null,...p};
    });
  const cards=[...document.querySelectorAll('#dhand .card,#seats .card')].map(el=>{
    if(!scene){
      const face=el.querySelector(el.classList.contains('down')?'.face.back':'.face.front')||el,
        r=rect(face),seat=el.closest('.seat');
      return {label:el.getAttribute('aria-label'),...r,inside:inside(r),clipped:clipped(face),
        group:seat?[...document.querySelectorAll('#seats>.seat')].indexOf(seat):'dealer'};
    }
    const anchor=QC21Scene.anchor(el),p=anchor?screen(anchor):null;
    return {label:el.getAttribute('aria-label'),anchor,...p,
      inside:!!p&&p.x>=0&&p.y>=0&&p.x<innerWidth&&p.y<innerHeight};
  });
  const wagers=[],sideLabels=[];
  if(!scene)for(const el of [...document.querySelectorAll('#seats .spot,#seats .sb')].filter(visible)){
    const id=wagers.length+':'+el.dataset.k;
    wagers.push({...measure(el),id,side:el.matches('.sb'),occupied:el.classList.contains('has'),clipped:clipped(el)});
    if(el.matches('.sb'))for(const label of [...el.querySelectorAll('.lab,.sa')].filter(visible))
      for(const run of measure(label).runs)sideLabels.push({...run,owner:id,inside:inside(run),clipped:clipped(label,run)});
  }
  return {head,actions,physical,cards,wagers,sideLabels,scene,sceneState:host.dataset.scene,rotated,
    nav:rect(document.querySelector('#tableNav')),code:measure(document.querySelector('#tcode')),
    legacyCodeHidden:document.querySelector('#tcode').hidden,
    legacyCodeSuppressed:document.documentElement.matches(':not(.cinematic).compact2d:not(.land):not([data-g=bet])'),
    rootClasses:document.documentElement.className,gameLayout:document.documentElement.dataset.g,
    codeInEquipment:document.querySelector('.equipment-captions').contains(document.querySelector('#tcode')),
    codeInHeader:document.querySelector('#tableNav').contains(document.querySelector('#tableCodeButton')),
    viewport:{width:innerWidth,height:innerHeight},documentWidth:document.documentElement.scrollWidth,
    devicePixelRatio:window.devicePixelRatio,
    canvas:canvas?{width:canvas.width,height:canvas.height,cssWidth:canvas.clientWidth,cssHeight:canvas.clientHeight}:null,
    phase:__bj.phase,handCount:__bj.hands.length,codeText:__bj.NET.code,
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
        self.device_scale_factor = args.device_scale_factor if args.device_scale_factor is not None else 2 if self.mobile else 1
        self.report = {"task": "DESKTOP-001", "profile": args.profile, "view": args.view,
                       "scope": args.scope,
                       "requested_device_scale_factor": self.device_scale_factor,
                       "device_scale_override": args.device_scale_factor,
                       "legacy_code_rule": "Unchanged table-2d.css:1027 on bacefd9507e224e95e6f488815980bea0f115146 hides the equipment code only in compact portrait active play; Menu → Players retains code/invite access.",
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
        # Home keeps the allocated scene from rendering until Take a seat.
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
        # Preserve the existing compact-active 2D behavior, rather than demand
        # a new layout: table-2d.css:1027 already hides this decorative code.
        # The crowded classic case separately proves Menu → Players access.
        expected_legacy = hosted and not cinematic and not row["legacyCodeSuppressed"]
        self.check(name + ": correct code presentation", code["visible"] == (hosted and cinematic) and
                   row["code"]["visible"] == expected_legacy and row["legacyCodeHidden"] != hosted and row["codeInEquipment"] and
                   row["codeInHeader"], {"header": code, "original": row["code"],
                   "legacy_compact_suppression": row["legacyCodeSuppressed"], "expected_legacy_visible": expected_legacy})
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
            else:
                self.check(name + ": DOM card faces stay within clipping ancestors", all(
                    not card["clipped"] for card in row["cards"]), row["cards"])
        if row["scene"] and row["handCount"] > 1:
            main = [r for r in row["physical"] if r["id"] == "main"]
            sides = [r for r in row["physical"] if r["side"]]
            self.check(name + ": all split Main anchors stay visible and pickable", len(main) == row["handCount"] and
                       all(r.get("anchor") and r["inside"] and r["pick"] and not r["blocker"] for r in main), main)
            # The public anchor API reports positions, not radii. Mirror pairs
            # can prove row placement; equal printed ring sizes require image
            # review and the production tableLayout calculation.
            self.check(name + ": split Main positions mirror across the row", all(
                abs(a["anchor"]["world"][0] + b["anchor"]["world"][0]) < .0001 and
                abs(a["anchor"]["world"][2] - b["anchor"]["world"][2]) < .0001
                for a, b in zip(main, reversed(main))), main)
            self.check(name + ": split side anchors match occupied wagers", len(sides) == 3 and all(
                bool(r.get("anchor")) == r["occupied"] and (not r["occupied"] or
                r["inside"] and r["pick"] and not r["blocker"]) for r in sides), sides)
        if not row["scene"] and row["handCount"] > 1:
            wagers, labels = row["wagers"], row["sideLabels"]
            self.check(name + ": split wager circles stay visible and separate", bool(wagers) and
                       all(w["inside"] and not w["clipped"] for w in wagers) and
                       all(not overlap(a, b) for i, a in enumerate(wagers) for b in wagers[i + 1:]), wagers)
            self.check(name + ": split side-bet labels stay visible and clear of other circles", all(
                label["inside"] and not label["clipped"] and
                all(w["id"] == label["owner"] or not overlap(w, label) for w in wagers)
                for label in labels) and all(not overlap(a, b)
                for i, a in enumerate(labels) for b in labels[i + 1:] if a["owner"] != b["owner"]), labels)
            self.check(name + ": cards from separate split hands do not overlap", all(
                not overlap(a, b) for i, a in enumerate(row["cards"]) for b in row["cards"][i + 1:]
                if a["group"] != b["group"]), row["cards"])
        return row

    def capture(self, name):
        self.page.wait_for_function("!document.querySelector('#toast.show')", timeout=10000)
        path = self.output / (name + ".png")
        image = self.page.screenshot(path=path, timeout=90000)
        surface = self.page.evaluate("""() => {
          const canvas=document.querySelector('#tableScene canvas');
          return {devicePixelRatio:window.devicePixelRatio,viewport:{width:innerWidth,height:innerHeight},
            canvas:canvas?{width:canvas.width,height:canvas.height,cssWidth:canvas.clientWidth,cssHeight:canvas.clientHeight}:null};
        }""")
        self.report["captures"].append({"name": name, "file": path.name, "sha256": hashlib.sha256(image).hexdigest(),
                                        "render_surface": surface})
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
                                      is_mobile=mobile, has_touch=mobile, device_scale_factor=self.device_scale_factor,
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
        self.report["actual_device_scale_factor"] = page.evaluate("window.devicePixelRatio")
        page.set_default_timeout(30000)
        page.on("pageerror", lambda error: self.report["page_errors"].append(str(error)))
        page.on("response", lambda response: self.report["asset_errors"].append({"url": response.url, "status": response.status})
                     if response.status >= 400 and urlsplit(response.url).netloc == "table.test" else None)
        return context, page

    def open_page(self, prepare_shoe=False):
        self.page.goto("https://table.test", wait_until="domcontentloaded", timeout=45000)
        wait_for_game(self.page)
        if prepare_shoe:
            # Home permits canvas allocation but suppresses the first render.
            # Seed here to avoid reloading a live software-rendered game; all
            # wagers still use the actual game's native controls afterward.
            def home_snapshot():
                row = self.page.evaluate("""() => ({
                  athome:document.documentElement.classList.contains('athome'),
                  canvasCount:document.querySelectorAll('#tableScene canvas').length,
                  sceneState:document.querySelector('#tableScene').dataset.scene,
                  documentReadyState:document.readyState,sceneApiLoaded:!!window.QC21Scene,
                  ready:!!window.QC21Scene?.ready,frames:window.QC21Scene?.stats?.frames||0
                })""")
                row["homeVisible"] = self.page.locator("#home").is_visible()
                row["takeSeatVisible"] = self.page.locator("#hPlay").is_visible()
                return row

            def before_render(row):
                return row["athome"] and row["homeVisible"] and row["takeSeatVisible"] and \
                    not row["ready"] and row["frames"] == 0 and \
                    (self.args.view == "classic" or row["sceneApiLoaded"])

            home = home_snapshot()
            self.check("shoe fixture starts on Home before the first scene render", before_render(home), home)
            edit_saved_game(self.page, """({table},sequence)=>{
              const cards=table.shoe.match(/../g);
              sequence.forEach((card,offset)=>{const to=table.pos+offset,from=cards.indexOf(card,to);
                if(from<0)throw Error('Missing fixture card '+card);
                [cards[to],cards[from]]=[cards[from],cards[to]]});table.shoe=cards.join('');
            }""", SPLIT_SHOE)
            # Like the initial navigation, finish deferred scene-script loading
            # before using inline/session readiness to enter the actual table.
            self.page.reload(wait_until="domcontentloaded", timeout=45000)
            wait_for_game(self.page)
            home = home_snapshot()
            self.check("Home reload preserves the fixture and untouched bankroll", self.page.evaluate("""sequence=>{
              const table=JSON.parse(localStorage.getItem('qc21-save-v1')).table;
              return table.shoe.slice(table.pos*2,(table.pos+sequence.length)*2)===sequence.join('')&&
                __bj.P.bank===1000&&Object.values(__bj.bets).every(value=>value===0);
            }""", SPLIT_SHOE) and before_render(home), home)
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

    def occupied_maker_preview(self):
        before = self.state()
        # Reuse the established native Maker navigation helper; no test-suite
        # browser setup or alternative scene is created by this helper.
        CinematicTableTests().studio(self.page)
        self.page.locator("#studioDemo > #tableScene canvas").wait_for(state="visible")
        self.settle()
        self.check("occupied splits enter the actual Maker 3D preview", self.page.evaluate("""() =>
          document.documentElement.classList.contains('scene-preview')&&
          document.querySelector('#studioPreview .studio-preview-head').textContent.includes('Live 3D table')
        """))
        self.check("Maker preview preserves the occupied split hand", self.state() == before)
        self.capture("occupied-splits-maker-preview")
        self.tap("#studioDone")
        self.page.locator("#app > #tableScene canvas").wait_for(state="visible")
        self.layout("occupied-splits-after-maker")
        self.check("returning from Maker preserves the complete hand", self.state() == before)

    def terminal(self, require_scene=True):
        if self.args.view == "cinematic" and require_scene:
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

    def run_startup(self, browser):
        reference = self.args.startup_reference
        served_index = subprocess.check_output(["git", "show", reference + ":index.html"], cwd=ROOT) \
            if reference else (ROOT / "index.html").read_bytes()
        served_hashes = {**self.report["source_sha256"], "index.html": hashlib.sha256(served_index).hexdigest()}
        self.report["startup"] = {"reference_commit": reference, "expect_blocked": self.args.expect_startup_blocked,
                                  "served_index_sha256": served_hashes["index.html"], "served_source_sha256": served_hashes}
        original_route, held = relay_room(), []

        def route_startup(route):
            url = urlsplit(route.request.url)
            if url.netloc == "table.test" and url.path == "/table-scene.js":
                held.append(route)
            elif url.netloc == "table.test" and url.path in ("", "/", "/index.html"):
                route.fulfill(body=served_index, content_type="text/html")
            else:
                original_route(route)

        def snapshot():
            return self.page.evaluate("""() => ({documentReadyState:document.readyState,
              sceneApiLoaded:!!window.QC21Scene,sceneState:document.querySelector('#tableScene').dataset.scene||null,
              ready:!!window.QC21Scene?.ready,frames:window.QC21Scene?.stats?.frames||0,
              canvasCount:document.querySelectorAll('#tableScene canvas').length,
              scene3d:document.documentElement.classList.contains('scene3d'),
              athome:document.documentElement.classList.contains('athome'),session:window.QC21Session?.state,
              sceneApplyQueues:window.__desktopSceneApplyQueues||[],sessionDelivery:window.__desktopSessionDelivery||null})""")

        self.route = route_startup
        context, self.page = self.context(browser, "cinematic")
        # Observe the native queue without changing its callback or ordering.
        # The fixture must actually exercise interactive startup, rather than
        # infer when initialization ran from a later document-state snapshot.
        self.page.add_init_script("""(() => {
          const nativeQueue=window.queueMicrotask;window.__desktopSceneApplyQueues=[];
          window.__desktopSessionDelivery=null;
          const locks=navigator.locks;
          if(locks?.request){
            const nativeRequest=locks.request;
            locks.request=function(name,options,callback){
              if(name!=='queen-city-21-game'||typeof callback!=='function')
                return nativeRequest.apply(locks,arguments);
              return nativeRequest.call(locks,name,options,async lock=>{
                if(lock){
                  const grantedAt=document.readyState;
                  if(document.readyState==='loading')await new Promise(resolve=>{
                    const ready=()=>{
                      if(document.readyState==='loading')return;
                      document.removeEventListener('readystatechange',ready);resolve();
                    };
                    document.addEventListener('readystatechange',ready);ready();
                  });
                  window.__desktopSessionDelivery={lockName:lock.name,grantedAt,
                    documentReadyState:document.readyState,sceneApiLoaded:!!window.QC21Scene};
                }
                return callback(lock);
              });
            };
          }
          window.queueMicrotask=function(callback){
            if(callback.name==='sceneApply')window.__desktopSceneApplyQueues.push({
              documentReadyState:document.readyState,sceneApiLoaded:!!window.QC21Scene});
            return nativeQueue.call(window,callback);
          };
        })();""")
        try:
            self.page.goto("https://table.test", wait_until="commit", timeout=45000)
            self.page.wait_for_function("""document.readyState==='interactive'&&!!window.__bj&&
                window.QC21Session?.state==='active'&&!window.QC21Scene""", timeout=45000)
            before = snapshot()
            delivery = before["sessionDelivery"]
            self.report["startup"]["held"] = before
            self.check("held renderer exercises inline startup before the deferred API", len(held) == 1 and
                       before["athome"] and not before["sceneApiLoaded"] and before["canvasCount"] == 0 and
                       delivery is not None and delivery["lockName"] == "queen-city-21-game" and
                       delivery["documentReadyState"] == "interactive" and not delivery["sceneApiLoaded"] and
                       any(q["documentReadyState"] == "interactive" and not q["sceneApiLoaded"]
                           for q in before["sceneApplyQueues"]), before)
            # Release the original file unchanged: only delivery order differs.
            held.pop().fulfill(path=ROOT / "table-scene.js")
            self.page.wait_for_load_state("domcontentloaded", timeout=45000)
            wait_for_game(self.page)
            self.check("released renderer exports its actual API", self.page.evaluate("!!window.QC21Scene"))
            before_game = self.state()
            self.tap("#hPlay")
            if self.args.expect_startup_blocked:
                # The old source is a negative control. Observe its completed
                # load and settled paints directly, without waiting out a
                # synthetic 45-second scene-readiness failure.
                self.page.wait_for_load_state("networkidle", timeout=45000)
                self.page.evaluate("""async()=>{await document.fonts.ready;
                  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));}""")
                after = snapshot()
                self.report["startup"]["released"] = after
                self.check("old source reproduces the missed renderer startup", after["sceneApiLoaded"] and
                           not after["ready"] and not after["scene3d"] and after["frames"] == 0 and
                           after["canvasCount"] == 0 and after["sceneState"] is None and not after["athome"], after)
                self.report["layouts"].append({"name": "startup-old-blocked", **self.page.evaluate(LAYOUT)})
                self.capture("startup-old-blocked")
            else:
                self.layout("startup-candidate-ready", hosted=False)
                self.report["startup"]["released"] = snapshot()
                self.capture("startup-candidate-ready")
            self.check("startup ordering preserves the untouched game", self.state() == before_game)
            self.terminal(require_scene=not self.args.expect_startup_blocked)
        except Exception as error:
            self.failure(error)
            raise
        finally:
            self.save()
            context.close()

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
        occupied_sides = self.args.scope in ("split-sides", "fallback-sides")
        self.route = relay_room()
        context, self.page = self.context(browser, self.args.view)
        try:
            self.open_page(prepare_shoe=True)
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
            if occupied_sides:
                for key in ("ll", "bu", "tri"):
                    self.tap(f'#seats [data-k="{key}"]')
                    self.tap('#rack [data-v="5"]')
                    self.page.wait_for_function("key=>__bj.bets[key]===5", arg=key)
                self.check("occupied split fixture stages all three side wagers natively", self.page.evaluate(
                    "__bj.P.bank===960&&__bj.bets.main===25&&['ll','bu','tri'].every(k=>__bj.bets[k]===5)"))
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
            crowded = self.layout("four-split-first-hand")
            if self.args.view != "classic":
                sides = [w for w in crowded["physical"] if w["side"] and w.get("anchor")] \
                    if crowded["scene"] else [w for w in crowded["wagers"] if w["side"]]
                self.check("split layout retains occupied side wagers and removes empty circles", len(sides) ==
                           (3 if occupied_sides else 0) and all(w["occupied"] for w in sides), sides)
            if self.args.view == "classic" and crowded["legacyCodeSuppressed"]:
                before = self.state()
                self.sheet()
                self.page.evaluate("window.__copiedInvite=null")
                self.tap("#bInvite")
                self.check("crowded classic layout retains code and invite access in Players", self.page.evaluate(
                    "window.__copiedInvite==='https://wh1tkr.github.io/queen-city-21/?join=ABC234&room=4'"))
                self.close_sheet()
                self.check("crowded classic table details preserve the full hand", self.state() == before)
            self.capture("four-split-first-hand")
            self.check("three splits add exactly three matching wagers", self.page.evaluate(
                "bank=>__bj.P.bank===bank", 885 if occupied_sides else 900))
            if occupied_sides and self.args.view == "cinematic":
                self.occupied_maker_preview()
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
            if occupied_sides:
                self.check("occupied side wagers settle once with the exact published payouts", self.page.evaluate("""() => {
                  const row=JSON.parse(localStorage.getItem('qc21-history-v1'))[0];
                  return row.ll===5&&row.tri===5&&row.bu===5&&row.lucky===-5&&row.trilux===-5&&
                    row.buster===10&&row.initial===40&&row.risk===115;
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
    parser.add_argument("--scope", choices=("round", "guest", "split-sides", "fallback-sides", "startup"), default="round")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--executable")
    parser.add_argument("--device-scale-factor", type=float,
                        help="Browser pixel density; defaults to 2 for touch profiles and 1 for laptop")
    parser.add_argument("--startup-reference", help="Exact old commit whose index is served only for the startup negative control")
    parser.add_argument("--expect-startup-blocked", action="store_true")
    parser.add_argument("--timeout", type=int, default=480)
    args = parser.parse_args()
    if args.device_scale_factor is not None and (not math.isfinite(args.device_scale_factor) or args.device_scale_factor <= 0):
        parser.error("--device-scale-factor must be a finite positive number")
    if args.scope == "fallback-sides" and args.view != "fallback":
        parser.error("--scope fallback-sides requires --view fallback")
    if args.scope == "split-sides" and args.view == "classic":
        parser.error("--scope split-sides requires --view cinematic or fallback")
    if args.scope == "startup" and args.view != "cinematic":
        parser.error("--scope startup requires --view cinematic")
    if args.startup_reference or args.expect_startup_blocked:
        if args.scope != "startup" or not args.startup_reference or not args.expect_startup_blocked:
            parser.error("the old startup reference and --expect-startup-blocked must be used together with --scope startup")
        if len(args.startup_reference) != 40 or any(c not in "0123456789abcdef" for c in args.startup_reference):
            parser.error("--startup-reference must be an exact lowercase 40-character commit SHA")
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
                if args.scope == "startup":
                    check.run_startup(browser)
                elif args.scope == "guest":
                    check.run_guest(browser)
                else:
                    check.run(browser)
            finally:
                browser.close()
    finally:
        signal.alarm(0)
        check.save()


if __name__ == "__main__":
    main()
