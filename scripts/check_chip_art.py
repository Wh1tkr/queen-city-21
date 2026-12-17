#!/usr/bin/env python3
"""Inspect the real chip surfaces and exercise their wager controls.

This uses an isolated checkout and saved-shoe fixtures. It never reads a user's
save, connects to the public game service, or changes production game rules.
Images still require visual review; a successful script is not a quality score.
"""
import argparse
import base64
import hashlib
import json
import re
import signal
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import TimeoutError as PlaywrightTimeoutError, sync_playwright

from capture_world import (PROFILES, local_route, require_lit_table, settle_world,
                           source_hashes, table_luminance, world_snapshot)
from check_table_2d import GEOMETRY, VISIBLE_IMAGE_SETTLE, geometry_violations


STYLES = ("photo", "ceramic", "gilded", "neon", "obsidian")
DENOMINATIONS = (1, 5, 25, 100, 500, 1000)
EDGES = ("classic", "wide", "fine", "solid")
GAME = """() => ({bank:__bj.P.bank,bets:{...__bj.bets},phase:__bj.phase,pos:__bj.pos,
    hands:__bj.hands.map(h=>({cards:h.cards.map(c=>c.r+c.s),bet:h.bet,done:h.done})),
    dealer:__bj.dealer.cards.map(c=>c.r+c.s),
    history:JSON.parse(localStorage.getItem('qc21-history-v1')||'[]')})"""
SURFACES = r"""async () => {
    const paths={wallet:'#rack .chip',wagers:'#seats .cx:not(.cchange)',
        dealer:'#tray .tray-lanes>i',previewDealer:'#studioDemo .studio-tray-lanes>span',bankroll:'.bank-stack i',
        preview:'#studioDemo .studio-chip',samples:'#studioChipColors .studio-chip'};
    const surfaces={},images=new Map();
    for(const [name,selector] of Object.entries(paths))surfaces[name]=[...document.querySelectorAll(selector)].map(el=>{
        const r=el.getBoundingClientRect(),pseudo=name==='wagers'?'::after':['dealer','previewDealer'].includes(name)?'::before':null;
        const background=getComputedStyle(el,pseudo).backgroundImage;
        const urls=[...background.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(m=>m[1])
            .filter(url=>url.startsWith('blob:'+location.origin+'/'));
        urls.forEach(url=>images.set(url,null));
        return {classes:el.className,denomination:el.dataset.v||el.className.match(/(?:^|\s)c(\d+)(?:\s|$)/)?.[1],
            width:r.width,height:r.height,aria:el.getAttribute('aria-label'),disabled:el.disabled||false,
            sharedArt:urls.length>0,artURLs:urls,backgroundLength:background.length,
            backgroundPrefix:background.slice(0,70),count:el.dataset.count??null,stackRow:el.dataset.n??null};
    });
    for(const url of images.keys()){
        const image=new Image();image.src=url;
        try{await image.decode();images.set(url,{loaded:image.naturalWidth>0&&image.naturalHeight>0,
            width:image.naturalWidth,height:image.naturalHeight});}
        catch(error){images.set(url,{loaded:false,error:String(error)});}
    }
    for(const items of Object.values(surfaces))for(const item of items){
        item.artImages=item.artURLs.map(url=>images.get(url));
        item.decodedArt=item.artImages.length>0&&item.artImages.every(image=>image.loaded);
        delete item.artURLs;
    }
    return {surfaces,collection:__bj.P.set.look.chipStyle,edge:__bj.P.set.look.chipEdge,
        colors:{...__bj.P.set.look.chipColors},
        documentWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth};
}"""


class ChipCheck:
    def __init__(self, args):
        self.args, self.root = args, args.root.resolve()
        self.output = args.output.resolve()
        self.output.mkdir(parents=True, exist_ok=True)
        self.profile = PROFILES[args.profile]
        self.cdp_captures = args.view == "cinematic" and args.browser == "chromium"
        self.started = time.monotonic()
        self.report = {
            "label": args.label, "view": args.view, "profile": args.profile,
            "viewport": self.profile, "scenario": args.scope,
            "mode": "baseline observation" if args.baseline else "candidate acceptance",
            "scope": "Fresh isolated browser; local checkout; no production data or physical-device performance claim.",
            "commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=self.root, text=True).strip(),
            "build": re.search(r"const BUILD='([^']+)'", (self.root / "index.html").read_text())[1],
            "source_sha256": source_hashes(self.root),
            "harness_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            "styles": args.styles.split(","), "denominations": DENOMINATIONS,
            "steps": [], "checks": [], "images": [], "page_errors": [],
            "console": [], "failed_local_responses": [], "failed_requests": [], "routed_local_blobs": 0,
            "navigation_events": [],
            "geometry_violations": [], "passed": False,
        }
        self.save()

    def save(self):
        self.report["elapsed_seconds"] = round(time.monotonic() - self.started, 3)
        target = self.output / "report.json"
        temporary = target.with_suffix(".tmp")
        temporary.write_text(json.dumps(self.report, indent=2) + "\n")
        temporary.replace(target)

    def step(self, name, operation):
        row = {"name": name, "status": "started", "seconds": round(time.monotonic() - self.started, 3)}
        self.report["steps"].append(row)
        self.report["current_step"] = name
        self.save()
        try:
            result = operation()
        except Exception as error:
            row.update(status="failed", error=str(error))
            self.save()
            raise
        row["status"] = "passed"
        self.save()
        return result

    def check(self, name, passed, details=None):
        self.report["checks"].append({"name": name, "passed": bool(passed), "details": details})
        self.save()
        assert passed, name + ": " + str(details)

    def game(self):
        return self.page.evaluate(GAME)

    def tap(self, selector):
        from test_table import table_tap
        if self.args.view == "cinematic":
            return self.step("activate " + selector, lambda: self.cinematic_tap(selector))
        # The scene is deliberately lazy while Home is open. Waiting for 3D
        # before pressing Take a seat would prevent that first real UI action.
        if selector == "#hPlay":
            target = self.page.locator(selector)
            return self.step("activate " + selector, target.tap if self.profile["mobile"] else target.click)
        return self.step("activate " + selector, lambda: table_tap(self.page, selector, self.profile["mobile"]))

    def native_touch_tap(self, x, y):
        # Specialized input checks may use their persistent browser session;
        # every existing harness retains the identical Playwright touch call.
        return self.page.touchscreen.tap(x, y)

    def cinematic_tap(self, selector):
        target = self.page.locator(selector).first
        physical = target.evaluate("""el => document.documentElement.classList.contains('scene3d') &&
            el.matches('#rack .chip, #seats .spot, #seats .sb')""")
        if physical:
            # The live renderer observes wager mutations. Picking uses its current
            # geometry after the two animation frames below. Do not enqueue an
            # extra full scene render for every touch on a software GPU.
            self.page.wait_for_function("QC21Scene.ready && document.querySelector('#tableScene').dataset.scene==='ready'", timeout=45000)
        else:
            target.wait_for(state="visible", timeout=30000)
            # Native scrolling changes only the view, not styles or visibility.
            target.evaluate("el=>el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})")
        before = target.evaluate("""async (el,physical) => {
            const first=el.getBoundingClientRect();
            await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
            const r=el.getBoundingClientRect(),s=getComputedStyle(el),host=document.querySelector('#tableScene');
            const h=host.getBoundingClientRect(),anchor=physical?QC21Scene.anchor(el):null;
            let x=r.left+r.width/2,y=r.top+r.height/2;
            if(physical&&anchor){let ax=anchor.x/100,ay=anchor.y/100;
                if(document.documentElement.classList.contains('rot'))[ax,ay]=[1-ay,ax];
                x=h.left+ax*h.width;y=h.top+ay*h.height;}
            const hit=document.elementFromPoint(x,y),picked=physical?QC21Scene.pick(x,y):null;
            const identify=node=>node?{tag:node.tagName,id:node.id,classes:node.className,
                value:node.dataset?.v,key:node.dataset?.k}:null;
            const blocker=hit?.closest('button,a,select,input,textarea,.modal,.sinfo,footer,#rack,.bets,#sceneExploreControls,[role=button]');
            return {physical,x,y,anchor,ready:!!window.QC21Scene?.ready,scene:host.dataset.scene,
                rootClasses:document.documentElement.className,rect:{x:r.x,y:r.y,width:r.width,height:r.height},
                host:{x:h.x,y:h.y,width:h.width,height:h.height},disabled:!!el.disabled||el.getAttribute('aria-disabled')==='true',
                blockedAncestor:!!el.closest('[inert],[hidden],fieldset[disabled]'),
                visible:r.width>0&&r.height>0&&s.display!=='none'&&s.visibility==='visible'&&(+s.opacity>0||physical),
                stable:['x','y','width','height'].every(key=>Math.abs(first[key]-r[key])<.75),
                inside:x>=0&&y>=0&&x<innerWidth&&y<innerHeight,
                hit:identify(hit),picked:identify(picked),pickMatches:picked===el,
                hitMatches:hit===el||el.contains(hit),sceneBlocker:identify(blocker)};
        }""", physical)
        action = {"selector": selector, "before": before}
        self.report.setdefault("input_actions", []).append(action)
        self.save()
        valid = before["visible"] and not before["disabled"] and not before["blockedAncestor"] and before["inside"]
        valid = valid and (before["ready"] and before["pickMatches"] and not before["sceneBlocker"] if physical
                           else before["stable"] and before["hitMatches"])
        self.check("actual target is ready and receives the native input", valid, before)
        self.page.evaluate("window.__chipPointerEvents=[]")
        try:
            if self.profile["mobile"]:
                self.native_touch_tap(before["x"], before["y"])
            else:
                self.page.mouse.click(before["x"], before["y"])
            # Wait for actual delivery before inspecting the wager. Never retry a bet.
            self.page.wait_for_function(
                "window.__chipPointerEvents.some(e=>e.type==='pointerup' && e.trusted) && "
                "window.__chipPointerEvents.some(e=>e.type==='click')", polling=50, timeout=15000)
        finally:
            action["events"] = self.page.evaluate("window.__chipPointerEvents||[]")
            action["after"] = self.page.evaluate("""() => ({bank:__bj.P.bank,bets:{...__bj.bets},
                ready:!!window.QC21Scene?.ready,scene:document.querySelector('#tableScene').dataset.scene,
                drag:typeof DRG==='undefined'?null:{on:DRG.on,moved:DRG.moved,skip:DRG.skip,lpf:DRG.lpf,
                    pointer:DRG.pointer,from:DRG.from,value:DRG.d},
                flipped:[...document.querySelectorAll('#rack .chip.flip')].map(el=>el.dataset.v)})""")
            self.save()

    def ready(self):
        self.step("wait for active isolated game", lambda: self.page.wait_for_function(
            "window.__bj && window.QC21Session?.state==='active'", timeout=30000))

    def settle(self):
        if self.args.view == "cinematic":
            self.step("require actual WebGL", lambda: settle_world(self.page))
        else:
            state = self.page.evaluate("""() => ({mode:__bj.P.set.tableView,
                cinematic:document.documentElement.classList.contains('cinematic'),
                canvas:document.querySelectorAll('#tableScene canvas').length})""")
            self.check("Original 2D remains a distinct view", state == {
                "mode": "classic", "cinematic": False, "canvas": 0}, state)
        images = self.step("finish fonts, visible images and two paints",
                           lambda: self.page.evaluate(VISIBLE_IMAGE_SETTLE))
        self.check("all rendered images load and decode", images["ok"], images)

    def maker(self):
        self.tap("#bMenu")
        self.tap('[data-open="m-look"]')
        self.tap('[data-maker-view="' + self.args.view + '"]')
        self.settle()
        self.tap('[data-studio-jump="studioChips"]')
        self.step("wait for the actual Chips section", lambda: self.page.wait_for_function("""() =>
            document.querySelector('#m-look').classList.contains('open') &&
            document.querySelector('#m-look').dataset.makerStep==='edit' &&
            !document.querySelector('#studioChips').hidden &&
            document.querySelector('[data-studio-jump="studioChips"]').getAttribute('aria-pressed')==='true'
        """, timeout=30000))
        self.settle()

    def close_maker(self):
        self.tap("#studioDone")
        self.page.wait_for_function("!document.querySelector('#m-look').classList.contains('open')")
        self.settle()

    def select(self, key, value):
        target = self.page.locator('[data-studio="' + key + '"]')
        self.report.setdefault("select_controls", []).append(self.control_state(key))
        self.save()
        self.step("wait for visible " + key, lambda: target.wait_for(state="visible", timeout=30000))
        self.step("scroll to " + key, lambda: target.scroll_into_view_if_needed(timeout=30000))
        if self.args.view == "cinematic":
            option = target.evaluate("""(el,value) => [...el.options].findIndex(option=>option.value===value && !option.disabled)""", value)
            self.check("requested native select option is available", option >= 0, {"key": key, "value": value, "index": option})
            self.tap('[data-studio="' + key + '"]')
            self.check("native select receives real pointer focus", target.evaluate("el=>document.activeElement===el && !el.disabled"), key)
            def keyboard_selection():
                self.page.keyboard.press("Home")
                for _ in range(option):
                    self.page.keyboard.press("ArrowDown")
                self.page.keyboard.press("Enter")
            self.step("keyboard select " + key + " " + value, keyboard_selection)
        else:
            self.step("select " + key + " " + value, lambda: target.select_option(value, timeout=30000))
        self.page.wait_for_function("""([key,value]) =>
            document.querySelector('[data-studio="'+key+'"]').value===value && __bj.P.set.look[key]===value
        """, arg=[key, value])

    def control_state(self, key):
        return self.page.locator('[data-studio="' + key + '"]').evaluate("""el => {
            const r=el.getBoundingClientRect(),s=getComputedStyle(el),maker=document.querySelector('#m-look');
            const blocked=el.closest('[inert],[hidden],fieldset[disabled],[aria-disabled="true"]');
            return {key:el.dataset.studio,value:el.value,disabled:el.disabled,
                display:s.display,visibility:s.visibility,opacity:s.opacity,
                rect:{x:r.x,y:r.y,width:r.width,height:r.height},
                visible:el.checkVisibility?el.checkVisibility({checkVisibilityCSS:true,checkOpacity:true}):r.width>0&&r.height>0,
                blockedAncestor:blocked?{tag:blocked.tagName,id:blocked.id,hidden:blocked.hidden,inert:blocked.inert}:null,
                sectionHidden:document.querySelector('#studioChips').hidden,
                makerOpen:maker.classList.contains('open'),makerStep:maker.dataset.makerStep,
                scene:document.querySelector('#tableScene')?.dataset.scene};
        }""")

    def screenshot(self, filename):
        path = self.output / filename
        if not self.cdp_captures:
            try:
                return self.page.screenshot(path=path, full_page=True, animations="allow", timeout=20000), "Unmodified full page with actual table and UI"
            except PlaywrightTimeoutError as error:
                if self.args.browser != "chromium":
                    raise
                self.report.setdefault("capture_fallbacks", []).append({"file": filename, "reason": str(error),
                    "method": "Chromium Page.captureScreenshot of the unchanged viewport"})
                self.cdp_captures = True
                self.save()
        cdp = self.page.context.new_cdp_session(self.page)
        try:
            data = cdp.send("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False, "fromSurface": True, "optimizeForSpeed": True})
            png = base64.b64decode(data["data"])
            path.write_bytes(png)
            return png, "Unmodified visible viewport with actual table and UI (Chromium CDP)"
        finally:
            cdp.detach()

    def atlas_hash(self):
        details = self.page.evaluate(r"""() => {
            const root=document.documentElement,preview=document.querySelector('#studioDemo');
            const css=getComputedStyle(root).getPropertyValue('--qc-chip-sheet').trim();
            const url=css.match(/^url\(["']?([^"')]+)["']?\)$/)?.[1]||'';
            return {computed:css.length,inline:root.style.getPropertyValue('--qc-chip-sheet').length,
                previewComputed:getComputedStyle(preview).getPropertyValue('--qc-chip-sheet').length,
                previewInline:preview.style.getPropertyValue('--qc-chip-sheet').length,
                previewMatches:getComputedStyle(preview).getPropertyValue('--qc-chip-sheet').trim()===css,
                installed:root.dataset.chipArt,face:getComputedStyle(root).getPropertyValue('--qc-face-25').length,
                url,localBlob:url.startsWith('blob:'+location.origin+'/')};
        }""")
        if self.args.baseline and not details["url"]:
            return None
        url = details.pop("url")
        if not self.args.baseline:
            self.check("shared chip atlas uses a local blob image", details["localBlob"], details)
            self.check("table and Maker receive matching atlas", details["previewMatches"], details)
        data = self.page.evaluate("""async url => {
            const image=new Image();image.src=url;await image.decode();
            const response=await fetch(url);if(!response.ok)throw Error('Atlas fetch failed');
            const bytes=new Uint8Array(await response.arrayBuffer());let binary='';
            for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
            return {width:image.naturalWidth,height:image.naturalHeight,
                type:response.headers.get('content-type'),bytes:bytes.length,data:btoa(binary)};
        }""", url)
        digest = hashlib.sha256(base64.b64decode(data.pop("data"))).hexdigest()
        self.check("actual atlas image decodes at full sprite resolution",
                   data["width"] == 1152 and data["height"] == 1344 and data["bytes"] > 0, data)
        self.report.setdefault("atlas_assets", {})[digest] = data
        return digest

    def capture(self, name, maker=False, dragging=False):
        self.settle()
        if not dragging:
            self.step("wait for native toast before " + name, lambda: self.page.wait_for_function(
                "!document.querySelector('#toast.show')", timeout=9000))
        row = {"name": name, "game": self.game(), "surface_inventory": self.page.evaluate(SURFACES),
               "atlas_sha256": self.atlas_hash()}
        if self.args.view == "cinematic":
            row["renderer"] = world_snapshot(self.page)
        elif not maker and not dragging:
            row["geometry"] = self.page.evaluate(GEOMETRY)
            row["geometry_violations"] = geometry_violations(row, self.profile["mobile"])
            self.report["geometry_violations"].extend({"image": name, **v} for v in row["geometry_violations"])
        self.report["images"].append(row)
        self.save()
        filename = name + ".png"
        # Capture the live compositor. Fast-forwarding CSS animations can fire
        # game transition callbacks while Playwright is waiting for a frame.
        png, capture_kind = self.step("capture " + name, lambda: self.screenshot(filename))
        row.update(file=filename, sha256=hashlib.sha256(png).hexdigest(),
                   capture_kind=capture_kind)
        if self.args.view == "cinematic" and not maker:
            row["luminance"] = table_luminance(self.page, png)
            require_lit_table(row["luminance"])
        self.save()
        print(json.dumps({"view": self.args.view, "profile": self.args.profile, "image": filename}), flush=True)
        return row

    def wager(self, denomination, key="main"):
        before = self.game()
        self.tap('#seats [data-k="' + key + '"]')
        self.check("wager target selected", self.page.locator(
            '#seats [data-k="' + key + '"]').first.get_attribute("aria-pressed") == "true", key)
        self.tap('#rack [data-v="' + str(denomination) + '"]')
        after = self.game()
        expected = {k: v + (denomination if k == key else 0) for k, v in before["bets"].items()}
        self.check("one actual chip activation spends its exact value",
                   after["bank"] == before["bank"] - denomination and after["bets"] == expected,
                   {"value": denomination, "before": before["bank"], "after": after["bank"], "bets": after["bets"]})
        inventory = self.page.evaluate("""() => ({bag:__bj.ME.chips,controls:[...document.querySelectorAll('#rack .chip')]
            .map(el=>({value:+el.dataset.v,count:+el.dataset.count,row:+el.dataset.n}))})""")
        self.check("displayed chip counts follow actual inventory, not capped stack art",
                   all(c["count"] == inventory["bag"][i + 2] and c["row"] == min(4, max(0, c["count"] - 1))
                       for i, c in enumerate(inventory["controls"])), inventory)

    def clear(self):
        before = self.game()
        self.tap("#bClear")
        after = self.game()
        self.check("Clear refunds all staged chips exactly once",
                   after["bank"] == before["bank"] + sum(before["bets"].values()) and not any(after["bets"].values()), after)

    def designs(self):
        hashes = []
        for style in self.report["styles"]:
            before = self.game()
            self.maker()
            self.select("chipStyle", style)
            self.select("chipEdge", "classic")
            self.check("six denomination samples are present", self.page.locator(
                "#studioChipColors .studio-chip").count() == 6)
            self.capture(style + "-maker", maker=True)
            self.close_maker()
            self.check("changing collection preserves game", self.game() == before, style)
            hashes.append(self.atlas_hash())
            for denomination in DENOMINATIONS:
                self.wager(denomination)
                self.clear()
            for denomination in (25, 25, 5, 1):
                self.wager(denomination)
            for side in ("ll", "bu", "tri"):
                self.wager(5, side)
            row = self.capture(style + "-table")
            inventory = row["surface_inventory"]["surfaces"]
            self.check("all six wallet denominations exist", [int(v["denomination"]) for v in inventory["wallet"]] == list(DENOMINATIONS))
            self.check("dealer tray and actual wagers are present", len(inventory["dealer"]) == 6 and bool(inventory["wagers"]))
            if not self.args.baseline:
                self.check("Maker dealer tray has six denominations", len(inventory["previewDealer"]) == 6)
                for surface in ("wallet", "wagers", "dealer", "previewDealer", "bankroll", "preview", "samples"):
                    self.check("shared artwork reaches " + surface,
                               bool(inventory[surface]) and all(v["sharedArt"] and v["decodedArt"] for v in inventory[surface]),
                               [{k: v for k, v in item.items() if k != "backgroundPrefix"} for item in inventory[surface]])
            self.clear()
        if not self.args.baseline:
            self.check("collections produce distinct art", len(set(hashes)) == len(hashes), hashes)

    def custom(self):
        before = self.game()
        self.maker()
        self.select("chipStyle", "photo")
        self.step("set custom $25 chip color", lambda: self.page.locator('[data-studio-den="25"]').fill("#1287c2"))
        self.page.wait_for_function("__bj.P.set.look.chipColors[25]==='#1287c2' && __bj.P.set.look.chipStyle==='ceramic'")
        self.step("set light $100 chip color", lambda: self.page.locator('[data-studio-den="100"]').fill("#f2e8d5"))
        self.select("equipment", "chrome")
        hashes = []
        for edge in EDGES:
            self.select("chipEdge", edge)
            hashes.append(self.atlas_hash())
            self.capture("custom-" + edge + "-maker", maker=True)
        if not self.args.baseline:
            self.check("all four edge patterns produce distinct art", len(set(hashes)) == len(EDGES), hashes)
        self.close_maker()
        self.check("custom materials preserve game", self.game() == before)
        expected = self.page.evaluate("__bj.P.set.look")
        self.step("reload custom chips", lambda: self.page.reload(wait_until="domcontentloaded"))
        self.ready()
        self.tap("#hPlay")
        self.settle()
        self.check("custom chips survive reload", self.page.evaluate("__bj.P.set.look") == expected)
        self.check("reload preserves unchanged bankroll, wagers and shoe", self.game() == before)
        self.wager(25)
        self.wager(100)
        self.capture("custom-restored-table")
        self.clear()

    def stage_shoe(self, sequence):
        from test_table import edit_saved_game
        self.step("stage deterministic saved shoe", lambda: edit_saved_game(self.page, """({table},sequence)=>{
            const cards=table.shoe.match(/../g);
            sequence.forEach((card,offset)=>{
                const to=table.pos+offset,from=cards.indexOf(card,to);
                if(from<0)throw Error('Fixture card missing: '+card);
                [cards[to],cards[from]]=[cards[from],cards[to]];
            });table.shoe=cards.join('');
        }""", sequence))
        self.step("restore prepared shoe", lambda: self.page.reload(wait_until="commit", timeout=150000))
        self.ready()
        self.tap("#hPlay")
        self.settle()

    def turn(self, predicate="true"):
        self.step("wait for player decision", lambda: self.page.wait_for_function(
            "__bj.phase==='player'&&!__bj.busy&&(" + predicate + ")", timeout=30000))

    def settled(self, image):
        self.step("wait for held settled hand", lambda: self.page.wait_for_function(
            "__bj.phase==='done'&&!document.querySelector('#nextHand').hidden", timeout=30000))
        self.capture(image)

    def next_hand(self):
        self.tap("#nextHand")
        self.page.wait_for_function("__bj.phase==='betting'&&!__bj.busy", timeout=20000)

    def drag(self, cancel=False):
        """Use real input; Chromium's touch events are trusted browser input."""
        def point(selector):
            return self.page.locator(selector).first.evaluate("""el=>{
                if(document.documentElement.classList.contains('scene3d')){
                    const p=QC21Scene.anchor(el),r=document.querySelector('#tableScene').getBoundingClientRect();
                    return {x:r.left+p.x*r.width/100,y:r.top+p.y*r.height/100};
                }const r=el.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};
            }""")
        start = point('#seats [data-k="main"]')
        end = point('#rack [data-v="5"]')
        if self.profile["mobile"] and self.args.browser == "chromium":
            cdp = self.page.context.new_cdp_session(self.page)
            cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{**start, "id": 1}]})
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{**end, "id": 1}]})
            self.page.wait_for_function("document.querySelectorAll('.chip.drag').length===1")
            self.capture("drag-cancel" if cancel else "drag-refund", dragging=True)
            cdp.send("Input.dispatchTouchEvent", {"type": "touchCancel" if cancel else "touchEnd", "touchPoints": []})
            cdp.detach()
        elif not cancel:
            self.page.mouse.move(**start)
            self.page.mouse.down()
            self.page.mouse.move(**end, steps=8)
            self.page.wait_for_function("document.querySelectorAll('.chip.drag').length===1")
            self.capture("drag-refund", dragging=True)
            self.page.mouse.up()
        else:
            # WebKit has no trusted touch-cancel primitive in Playwright. Keep
            # this independent pointer-cancel regression explicitly labeled.
            self.report["cancel_input"] = "Synthetic touch pointercancel; refund uses real mouse input"
            source = self.page.locator('#seats [data-k="main"]').first
            pointer = {"pointerId": 27, "pointerType": "touch", "isPrimary": True, "button": 0}
            source.dispatch_event("pointerdown", {**pointer, "clientX": start["x"], "clientY": start["y"]})
            source.dispatch_event("pointermove", {**pointer, "clientX": end["x"], "clientY": end["y"]})
            self.page.wait_for_function("document.querySelectorAll('.chip.drag').length===1")
            source.dispatch_event("pointercancel", {**pointer, "clientX": end["x"], "clientY": end["y"]})
        self.page.wait_for_function("!document.querySelector('.chip.drag')")
        self.page.wait_for_timeout(100)  # Existing 60 ms click-suppression interval.

    def drag_gameplay(self):
        start = self.game()
        self.wager(25)
        self.wager(5)
        self.tap("#bUndo")
        self.check("Undo refunds exactly the most recent chip", self.game()["bank"] == start["bank"] - 25 and self.game()["bets"]["main"] == 25)
        self.wager(5)
        before_cancel = self.game()
        self.step("cancel dragged wager", lambda: self.drag(cancel=True))
        self.check("canceled drag preserves every wager and bankroll", self.game() == before_cancel)
        self.step("refund a dragged wager", self.drag)
        self.check("dragging last chip back refunds exactly $5", self.game()["bank"] == start["bank"] - 25 and self.game()["bets"]["main"] == 25)
        self.stage_shoe(['8S', '9D', '8H', '7C', '3S', 'TH', '2C', '9H', 'TS'])
        self.check("staged wager and refund survive reload", self.game()["bank"] == start["bank"] - 25 and self.game()["bets"]["main"] == 25)
        return start

    def split_gameplay(self, start=None):
        if start is None:
            start = self.game()
            self.wager(25)
            self.stage_shoe(['8S', '9D', '8H', '7C', '3S', 'TH', '2C', '9H', 'TS'])
            self.check("staged split wager survives reload", self.game()["bank"] == start["bank"] - 25 and self.game()["bets"]["main"] == 25)
        self.tap("#bDeal")
        self.turn()
        self.capture("active-wager")
        self.tap('#acts [data-a="split"]')
        self.turn("__bj.hands.length===2 && __bj.hands[0].cards.length===2")
        self.check("split adds exactly one matching stake", self.game()["bank"] == start["bank"] - 50)
        self.capture("split-wagers")
        self.tap('#acts [data-a="double"]')
        self.turn("__bj.hands[0].done && __bj.hands[1].cards.length===2")
        self.check("first double adds exactly $25", self.game()["bank"] == start["bank"] - 75)
        self.capture("double-wagers")
        self.tap('#acts [data-a="double"]')
        self.settled("split-double-payout")
        result = self.game()
        self.check("both doubled hands pay once against dealer bust",
                   result["bank"] == start["bank"] + 100 and len(result["history"]) == len(start["history"]) + 1,
                   {"bank": result["bank"], "history_count": len(result["history"]), "hands": result["hands"]})
        self.next_hand()
        self.check("clearing paid chips does not repeat payment", self.game()["bank"] == result["bank"])
        self.step("reload settled payout", lambda: self.page.reload(wait_until="commit", timeout=75000))
        self.ready()
        self.tap("#hPlay")
        self.settle()
        self.check("settled payout survives reload exactly once",
                   self.game()["bank"] == result["bank"] and self.game()["history"] == result["history"])

    def side_gameplay(self):
        before_side = self.game()
        self.wager(25)
        for side in ("ll", "bu", "tri"):
            self.wager(5, side)
        self.stage_shoe(['7S', '7S', '7S', '9C', 'TS'])
        self.tap("#bDeal")
        self.turn()
        self.check("Lucky Lucky and TriLux opening payouts remain exact",
                   self.game()["bank"] == before_side["bank"] + 1045, self.game()["bank"])
        self.capture("opening-side-payouts")
        self.tap('#acts [data-a="stand"]')
        self.settled("all-side-settled")
        self.check("main and Buster settle without duplicate chip credit",
                   self.game()["bank"] == before_side["bank"] + 1110 and len(self.game()["history"]) == len(before_side["history"]) + 1,
                   {"bank": self.game()["bank"], "history_count": len(self.game()["history"])})
        self.next_hand()

        before_bots = self.game()
        self.tap("#bMenu")
        self.tap('[data-open="m-play"]')
        self.step("seat two computer players", lambda: self.page.locator("#oBots").select_option("2"))
        self.tap('#m-play [data-close]')
        self.page.wait_for_function("__bj.PLS.length===3 && __bj.PLS.filter(p=>p.kind==='bot').every(p=>p.bets.main>0)")
        self.capture("opponent-bankroll-stacks")
        self.check("seating opponents preserves player's money", self.game()["bank"] == before_bots["bank"] and self.game()["bets"] == before_bots["bets"])

    def gameplay(self):
        self.split_gameplay(self.drag_gameplay())
        self.side_gameplay()

    def specimens(self):
        if self.args.baseline:
            return
        data = self.step("render runtime artwork specimen", lambda: self.page.evaluate("""() => {
            if(!window.QCChipArt?.faceCanvas)throw Error('Shared chip-art API is missing');
            const styles=['photo','ceramic','gilded','neon','obsidian'],values=[1,5,25,100,500,1000];
            const colors=['#ece8de','#c62828','#1f7a3a','#191919','#5b2a86','#dfa225'];
            const c=document.createElement('canvas');c.width=1100;c.height=1000;
            const ctx=c.getContext('2d');ctx.fillStyle='#172521';ctx.fillRect(0,0,c.width,c.height);
            const cells=[];
            styles.forEach((style,row)=>{
                ctx.fillStyle='#f5ead6';ctx.font='18px sans-serif';ctx.fillText(style,22,row*200+25);
                values.forEach((value,col)=>{
                    const face=QCChipArt.faceCanvas(value,{style,color:colors[col],edge:'classic',lighting:true});
                    ctx.drawImage(face,45+col*175,34+row*200,150,150);
                    cells.push({style,value,width:face.width,height:face.height,data:face.toDataURL('image/png')});
                });
            });return {data:c.toDataURL('image/png'),cells};
        }"""))
        png = base64.b64decode(data.pop("data").split(",", 1)[1])
        (self.output / "artwork-specimen.png").write_bytes(png)
        for cell in data["cells"]:
            cell["sha256"] = hashlib.sha256(base64.b64decode(cell.pop("data").split(",", 1)[1])).hexdigest()
        self.check("30 denomination/collection faces are distinct", len({c["sha256"] for c in data["cells"]}) == 30)
        self.report["specimen"] = {"file": "artwork-specimen.png", "sha256": hashlib.sha256(png).hexdigest(),
                                   "kind": "Runtime art specimen; separate from live table images", **data}
        self.save()

    def run(self, browser):
        p = self.profile
        context = browser.new_context(viewport={"width": p["width"], "height": p["height"]},
                                      is_mobile=p["mobile"], has_touch=p["mobile"], device_scale_factor=p["dpr"],
                                      reduced_motion="reduce", service_workers="block")
        context.set_default_timeout(15000)
        context.set_default_navigation_timeout(30000)
        serve_checkout = local_route(self.root)
        def route_local(route):
            # WebKit routes object URLs through its request interception hook.
            # These bytes belong to this isolated page, not an external server.
            if route.request.url.startswith("blob:http://table.test/"):
                self.report["routed_local_blobs"] += 1
                route.continue_()
            else:
                serve_checkout(route)
        context.route("**/*", route_local)
        context.add_init_script("""localStorage.setItem('qc21-share-rounds','off');
            if(!localStorage.getItem('bj-cincy'))localStorage.setItem('bj-cincy',JSON.stringify({bank:10000,set:{
                tableView:""" + json.dumps(self.args.view) + """,table:'floor',rot:false,sound:false,ambience:false,
                coach:false,speed:3,keep:true,look:{world:'casino',chipStyle:'gilded'}
            }}));""")
        if self.args.view == "cinematic":
            context.add_init_script("""window.__chipPointerEvents=[];
                const chipIdentify=node=>node?{tag:node.tagName,id:node.id,classes:node.className,
                    value:node.dataset?.v,key:node.dataset?.k}:null;
                for(const type of ['pointerdown','pointerup','pointercancel','click','lostpointercapture']){
                    window.addEventListener(type,e=>{
                        if(!window.__bj)return;
                        const h=document.querySelector('#tableScene')?.getBoundingClientRect();
                        window.__chipPointerEvents.push({type,processing:performance.now(),timestamp:e.timeStamp,
                            pointer:e.pointerId,pointerType:e.pointerType,isPrimary:e.isPrimary,trusted:e.isTrusted,
                            x:e.clientX,y:e.clientY,target:chipIdentify(e.target),hit:chipIdentify(document.elementFromPoint(e.clientX,e.clientY)),
                            picked:chipIdentify(window.QC21Scene?.pick?.(e.clientX,e.clientY)),
                            ready:!!window.QC21Scene?.ready,scene:document.querySelector('#tableScene')?.dataset.scene,
                            host:h?{x:h.x,y:h.y,width:h.width,height:h.height}:null,
                            rootClasses:document.documentElement.className,
                            drag:typeof DRG==='undefined'?null:{on:DRG.on,moved:DRG.moved,skip:DRG.skip,lpf:DRG.lpf,
                                pointer:DRG.pointer,from:DRG.from,value:DRG.d},
                            flipped:[...document.querySelectorAll('#rack .chip.flip')].map(el=>({value:el.dataset.v,
                                animations:el.getAnimations().map(a=>({time:a.currentTime,state:a.playState}))})),
                            bank:__bj.P.bank,bets:{...__bj.bets}});
                        if(window.__chipPointerEvents.length>100)window.__chipPointerEvents.shift();
                    },true);
                }
            """)
        self.page = context.new_page()
        def navigation_event(kind, url=None, **details):
            self.report["navigation_events"].append({"kind": kind, "url": url,
                "seconds": round(time.monotonic() - self.started, 3), **details})
            self.report["navigation_events"] = self.report["navigation_events"][-100:]
        self.page.on("framenavigated", lambda frame: navigation_event("commit", frame.url)
                     if frame == self.page.main_frame else None)
        self.page.on("domcontentloaded", lambda: navigation_event("domcontentloaded", self.page.url))
        self.page.on("load", lambda: navigation_event("load", self.page.url))
        self.page.on("request", lambda request: navigation_event("request", request.url, resource=request.resource_type)
                     if request.resource_type in ("document", "script") else None)
        self.page.on("response", lambda response: navigation_event("response", response.url,
                     status=response.status, resource=response.request.resource_type)
                     if response.request.resource_type in ("document", "script") else None)
        self.page.on("pageerror", lambda e: self.report["page_errors"].append(str(e)))
        self.page.on("console", lambda m: self.report["console"].append({"type": m.type, "text": m.text}) if m.type in ("warning", "error") else None)
        self.page.on("response", lambda r: self.report["failed_local_responses"].append(
            {"url": r.url, "status": r.status}) if r.url.startswith("http://table.test") and r.status >= 400 else None)
        self.page.on("requestfailed", lambda r: self.report["failed_requests"].append({"url": r.url, "error": r.failure}))
        try:
            self.step("open isolated checkout", lambda: self.page.goto("http://table.test", wait_until="domcontentloaded"))
            self.ready()
            self.tap("#hPlay")
            self.settle()
            if self.args.profile == "desktop" and self.args.view == "classic":
                self.specimens()
            if self.args.scope in ("all", "designs", "spot"):
                self.designs()
            if self.args.scope in ("all", "designs", "custom"):
                self.custom()
            if self.args.scope in ("all", "play"):
                self.gameplay()
            elif self.args.scope == "drag":
                self.drag_gameplay()
            elif self.args.scope == "round":
                self.split_gameplay()
            elif self.args.scope == "sides":
                self.side_gameplay()
            self.check("no page or JavaScript errors", not self.report["page_errors"], self.report["page_errors"])
            self.check("no console warnings or errors", not self.report["console"], self.report["console"])
            self.check("all local assets loaded", not self.report["failed_local_responses"], self.report["failed_local_responses"])
            self.report["source_unchanged"] = source_hashes(self.root) == self.report["source_sha256"]
            self.check("runtime remains the tested source", self.report["source_unchanged"])
            if not self.args.baseline:
                self.check("actual 2D layout has no measured violations", not self.report["geometry_violations"],
                           {"count": len(self.report["geometry_violations"]), "kinds": sorted({v["kind"] for v in self.report["geometry_violations"]})})
            self.report["passed"] = True
            self.save()
        except Exception as failure:
            self.report["failure"] = str(failure)
            self.save()
            def diagnose(name, read):
                try:
                    self.report[name] = read()
                except Exception as error:
                    self.report.setdefault("failure_diagnostic_errors", []).append({"name": name, "error": str(error)})
                self.save()
            diagnose("failure_document", lambda: self.page.evaluate("""() => ({
                url:location.href,readyState:document.readyState,title:document.title,
                session:window.QC21Session?.state,hasGame:!!window.__bj,
                scene:document.querySelector('#tableScene')?.dataset.scene,
                scripts:[...document.scripts].map(s=>({src:s.src,type:s.type,defer:s.defer,async:s.async})),
                resources:performance.getEntriesByType('resource').slice(-20).map(r=>({
                    name:r.name,duration:r.duration,responseEnd:r.responseEnd,transferSize:r.transferSize}))
            })"""))
            diagnose("failure_state", self.game)
            diagnose("failure_controls", lambda: [self.control_state(key) for key in ("chipStyle", "chipEdge")
                     if self.page.locator('[data-studio="' + key + '"]').count()])
            diagnose("failure_pointer_events", lambda: self.page.evaluate("window.__chipPointerEvents||[]"))
            try:
                if self.args.browser == "chromium":
                    self.cdp_captures = True
                    png, self.report["failure_capture_kind"] = self.screenshot("failure.png")
                else:
                    png = self.page.screenshot(path=self.output / "failure.png", full_page=True, timeout=5000)
                self.report["failure_image_sha256"] = hashlib.sha256(png).hexdigest()
            except Exception as error:
                self.report["failure_capture_error"] = str(error)
            self.save()
            raise
        finally:
            context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--label", default="candidate")
    parser.add_argument("--profile", choices=("desktop", "phone", "tablet"), required=True)
    parser.add_argument("--view", choices=("classic", "cinematic"), required=True)
    parser.add_argument("--browser", choices=("chromium", "webkit"), default="chromium")
    parser.add_argument("--executable", help="Optional separately installed executable for the selected browser")
    parser.add_argument("--styles", default=",".join(STYLES))
    parser.add_argument("--scope", choices=("all", "designs", "play", "spot", "custom", "drag", "round", "sides"), default="all")
    parser.add_argument("--baseline", action="store_true", help="Record old-art observations without candidate shared-art assertions")
    parser.add_argument("--timeout", type=int, default=600)
    args = parser.parse_args()
    if not args.styles or any(style not in STYLES for style in args.styles.split(",")):
        parser.error("--styles must contain known comma-separated chip collection keys")
    if args.browser != "chromium" and args.view == "cinematic":
        parser.error("This actual-WebGL acceptance uses Chromium/SwiftShader; use classic for the WebKit compatibility check")
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tests"))
    check = ChipCheck(args)

    def deadline(signum, frame):
        raise TimeoutError("Chip acceptance exceeded its whole-process deadline")

    signal.signal(signal.SIGALRM, deadline)
    signal.alarm(args.timeout)
    try:
        with sync_playwright() as playwright:
            engine = getattr(playwright, args.browser)
            options = {"timeout": 20000}
            if args.executable:
                options["executable_path"] = args.executable
            if args.browser == "chromium":
                options["args"] = ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
            browser = check.step("launch " + args.browser, lambda: engine.launch(**options))
            check.report["browser"] = {"engine": args.browser, "version": browser.version}
            try:
                check.run(browser)
            finally:
                browser.close()
    except Exception as error:
        check.report.update(passed=False, failure=str(error))
        check.save()
        raise
    finally:
        signal.alarm(0)


if __name__ == "__main__":
    main()
