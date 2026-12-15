#!/usr/bin/env python3
"""Record comparable, isolated real-WebGL worlds and their lifecycle.

Baseline images are observations, never visual acceptance. The seated image
includes the actual UI; orbit/Maker images are explicitly native canvas exports.
"""
import argparse
import base64
import hashlib
import io
import json
import signal
import sys
import time
from pathlib import Path
from urllib.parse import unquote, urlsplit

from PIL import Image, ImageChops, ImageOps, ImageStat
from playwright.sync_api import sync_playwright

from capture_world import (capture_canvas, local_route, require_lit_table,
                           source_hashes, table_luminance, world_snapshot)
from check_chip_art import ChipCheck, DENOMINATIONS


WORLDS = ("casino", "grove", "abyss", "volcanic", "orbital", "christmas")
LAYOUT = """() => {
    const host=document.querySelector('#tableScene').getBoundingClientRect();
    const box=r=>({x:r.x,y:r.y,width:r.width,height:r.height});
    const inside=r=>r.x>=-.5&&r.y>=-.5&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5;
    const controls=[...document.querySelectorAll('#rack .chip,#seats [data-k]')].map(el=>{
        const a=QC21Scene.anchor(el),r=el.getBoundingClientRect();
        const x=a?host.x+a.x/100*host.width:null,y=a?host.y+a.y/100*host.height:null;
        return {value:el.dataset.v||el.dataset.k,kind:el.matches('.chip')?'wallet':'wager',
            anchor:a,bounds:box(r),disabled:el.disabled,actualCount:el.dataset.count??null,
            pointInside:!!a&&x>=0&&y>=0&&x<innerWidth&&y<innerHeight,
            pickMatches:!!a&&QC21Scene.pick(x,y)===el};
    });
    const ui=['#bMenu','#bDeal','#bClear','#bank'].map(selector=>{
        const el=document.querySelector(selector),r=el.getBoundingClientRect(),s=getComputedStyle(el);
        const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        return {selector,bounds:box(r),text:el.innerText,disabled:!!el.disabled,
            visible:r.width>0&&r.height>0&&s.visibility==='visible'&&s.display!=='none',
            inside:inside(r),hitMatches:hit===el||el.contains(hit)};
    });
    return {viewport:{width:innerWidth,height:innerHeight},phase:__bj.phase,bank:__bj.P.bank,documentWidth:document.documentElement.scrollWidth,
        host:box(host),controls,ui};
}"""


def hashes(root, paths):
    return {str(path.relative_to(root)): hashlib.sha256(path.read_bytes()).hexdigest()
            for path in sorted(set(paths)) if path.is_file()}


def world_assets(root):
    return hashes(root, list((root / "img/worlds").rglob("*")) + list((root / "img/materials").rglob("*")))


class WorldCheck(ChipCheck):
    def __init__(self, args):
        super().__init__(args)
        self.canvas = None
        self.served = set()
        self.served_initial = {}
        self.report.pop("styles", None)
        self.report.pop("denominations", None)
        self.report.update(
            world=args.world, scenario=args.scope,
            mode="published baseline observation" if args.baseline else "candidate technical checks; visual review pending",
            visual_acceptance=False,
            harness_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            helper_sha256={name: hashlib.sha256((Path(__file__).parent / name).read_bytes()).hexdigest()
                           for name in ("check_chip_art.py", "capture_world.py", "check_table_2d.py")},
            fixture_helper_sha256=hashlib.sha256((Path(__file__).resolve().parents[1] / "tests/test_table.py").read_bytes()).hexdigest(),
            world_asset_sha256=world_assets(self.root), observations=[], state_observations=[],
            source_scope="Root runtime, bundled Three, all world/material assets, and every locally requested file.",
            scope="One isolated software-WebGL world/profile. Native preset and $25 wager. No production save, external service, or physical-device performance claim.")
        self.save()

    def step(self, name, operation):
        start = time.monotonic()
        try:
            return super().step(name, operation)
        finally:
            self.report["steps"][-1]["duration_seconds"] = round(time.monotonic() - start, 3)
            self.save()

    def settle(self):
        # Do not force a redraw: native world/phase changes must paint themselves.
        self.step("observe normal ready WebGL paint", lambda: self.page.wait_for_function("""() =>
            window.QC21Scene?.ready && document.documentElement.classList.contains('scene3d') &&
            document.querySelector('#tableScene')?.dataset.scene==='ready'
        """, timeout=45000))
        self.check("actual WebGL canvas is visible without fallback", self.page.locator("#tableScene canvas").is_visible())
        self.step("wait for local resources and fonts", lambda: self.page.wait_for_load_state("networkidle", timeout=45000))
        self.step("observe two normal paints", lambda: self.page.evaluate("""async () => {
            await document.fonts.ready;
            await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
        }"""))
        if self.canvas is None:
            self.canvas = self.page.locator("#tableScene canvas").element_handle()
        self.check("same canvas remains mounted between explicit view changes", self.canvas.evaluate(
            "el=>el.isConnected&&el===document.querySelector('#tableScene canvas')"))
        self.check("only one real WebGL canvas is mounted", self.page.locator("#tableScene canvas").count() == 1)

    def observe(self, label):
        self.settle()
        row = {"label": label, **world_snapshot(self.page)}
        self.report["observations"].append(row)
        self.check("rendered world matches the saved appearance", row["world"] == self.page.evaluate("__bj.P.set.look.world"), row["world"])
        self.check("actual WebGL draws nonempty geometry", row["stats"]["calls"] > 0 and row["stats"]["triangles"] > 0, row["stats"])
        self.save()
        return row

    def state(self):
        return self.page.evaluate("""() => {
            const save=JSON.parse(localStorage.getItem('qc21-save-v1'));
            if(!save?.profile||!save.table)throw Error('Missing committed isolated save');
            const profile=JSON.parse(JSON.stringify(save.profile)),appearance={};
            for(const key of ['look','casinoLooks','tableView','name','xmas']){
                appearance[key]=profile.set[key];delete profile.set[key];
            }
            return {game:{profile,table:save.table,history:save.history,live:{
                bank:__bj.P.bank,bets:{...__bj.bets},phase:__bj.phase,pos:__bj.pos,wallet:[...__bj.ME.chips],
                hands:__bj.hands.map(h=>({cards:h.cards,bet:h.bet,done:h.done})),dealer:__bj.dealer.cards}},appearance};
        }""")

    def preserve(self, label, expected, appearance=False):
        current = self.state()
        self.report["state_observations"].append({"label": label, "state": current})
        self.check(label + " preserves complete game/save state", current["game"] == expected["game"],
                   None if current["game"] == expected["game"] else {"before": expected, "after": current})
        if appearance:
            self.check(label + " preserves the selected appearance", current["appearance"] == expected["appearance"])
        return current

    def maker(self):
        self.tap("#bMenu")
        self.tap('[data-open="m-look"]')
        self.tap('[data-maker-view="cinematic"]')
        self.settle()
        self.check("actual Maker world controls are open", self.page.evaluate("""() =>
            document.querySelector('#m-look').classList.contains('open') &&
            document.querySelector('#m-look').dataset.makerStep==='edit' &&
            !document.querySelector('#studioWorlds').hidden
        """))

    def choose_world(self, world):
        previous = self.page.evaluate("({world:__bj.P.set.look.world,frames:QC21Scene.stats.frames})")
        self.tap('[data-studio-world="' + world + '"]')
        self.page.wait_for_function("world=>__bj.P.set.look.world===world && document.documentElement.dataset.world===world", arg=world)
        if world != previous["world"]:
            self.step("require native world repaint", lambda: self.page.wait_for_function(
                "before=>QC21Scene.stats.frames>before", arg=previous["frames"], timeout=45000))
        self.check("native world button reflects its selection", self.page.locator(
            '[data-studio-world="' + world + '"]').get_attribute("aria-pressed") == "true")
        return self.observe("selected-" + world)

    def viewport_png(self):
        cdp = self.page.context.new_cdp_session(self.page)
        try:
            return base64.b64decode(cdp.send("Page.captureScreenshot", {
                "format": "png", "fromSurface": True, "captureBeyondViewport": False})["data"])
        finally:
            cdp.detach()

    def capture(self, name, canvas=False):
        render = self.observe(name)
        self.step("wait for the native toast", lambda: self.page.wait_for_function("!document.querySelector('#toast.show')", timeout=9000))
        path = self.output / (name + ".png")
        if canvas:
            # This requests a readback frame only AFTER normal-paint assertions.
            # It cannot establish UI layout or a native option-to-paint response.
            png, metadata = self.step("read actual canvas " + name, lambda: capture_canvas(self.page, path))
        else:
            png = self.step("capture full visible viewport " + name, self.viewport_png)
            path.write_bytes(png)
            metadata = {"kind": "Unmodified full visible viewport including gameplay UI (Chromium CDP)"}
        pixels = Image.open(io.BytesIO(png)).convert("RGB")
        self.check("captured pixels contain visible detail", max(ImageStat.Stat(pixels).stddev) > 3)
        row = {"name": name, "file": path.name, "sha256": hashlib.sha256(png).hexdigest(),
               "capture": metadata, "pixel_size": {"width": pixels.width, "height": pixels.height},
               "renderer": render, "state": self.state()}
        if name == "seated" and self.args.world == "casino":
            row["table_luminance"] = table_luminance(self.page, png)
            self.step("retain the existing black-table regression gate", lambda: require_lit_table(row["table_luminance"]))
        self.report["images"].append(row)
        self.save()
        print(json.dumps({"world": self.args.world, "profile": self.args.profile, "image": path.name}), flush=True)
        return row, pixels

    def layout(self):
        current = self.page.evaluate(LAYOUT)
        violations = []
        if current["documentWidth"] > current["viewport"]["width"] + 1:
            violations.append("horizontal document overflow")
        wallet = [c for c in current["controls"] if c["kind"] == "wallet"]
        if [int(c["value"]) for c in wallet] != list(DENOMINATIONS):
            violations.append("wallet denomination order")
        for control in wallet:
            if not control["pointInside"]:
                violations.append("missing/clipped wallet " + control["value"])
            if control["pickMatches"] == control["disabled"]:
                violations.append("wallet input guard " + control["value"])
            expected_disabled = current["phase"] != "betting" or int(control["value"]) > current["bank"]
            if control["disabled"] != expected_disabled:
                violations.append("wallet affordability guard " + control["value"])
        for control in current["ui"]:
            if not control["visible"] or not control["inside"]:
                violations.append("hidden/clipped " + control["selector"])
            if control["selector"] != "#bank" and not control["hitMatches"]:
                violations.append("covered " + control["selector"])
        current["violations"] = violations
        self.report["seated_layout"] = current
        self.save()
        if not self.args.baseline:
            self.check("seated controls remain visible and reachable", not violations, current)

    def setup(self):
        self.ready()
        self.tap("#hPlay")
        self.observe("initial-seated")
        if self.args.scope == "lifecycle":
            from test_table import edit_saved_game
            self.step("prepare an isolated eight-pair shoe", lambda: edit_saved_game(self.page, """({table})=>{
                const cards=table.shoe.match(/../g);
                ['8S','9D','8H','7C','5S','6H','5C'].forEach((card,offset)=>{
                    const to=table.pos+offset,from=cards.indexOf(card,to);
                    if(from<0)throw Error('Fixture card missing');
                    [cards[to],cards[from]]=[cards[from],cards[to]];
                });table.shoe=cards.join('');
            }"""))
            self.step("restore prepared shoe", lambda: self.page.reload(wait_until="commit", timeout=150000))
            self.ready()
            self.tap("#hPlay")
            self.canvas = None
            self.observe("fixture-restored")
        self.maker()
        self.choose_world(self.args.world)
        self.close_maker()
        self.wager(25)
        state = self.state()
        self.report["staged_state"] = state
        self.check("native wager stages exactly $25 from the $1000 fixture", state["game"]["live"]["bank"] == 975 and
                   state["game"]["live"]["bets"]["main"] == 25, state["game"]["live"])
        return state

    def render_case(self, staged):
        self.capture("seated")
        self.layout()
        home = self.page.evaluate("['shoe','discard'].map(name=>QC21Scene.anchor(name))")
        self.tap("#bMenu")
        self.tap("#bExplore3D")
        self.check("native camera toolbar opens", self.page.locator("#sceneExploreControls").is_visible())
        def orbit_keys():
            for key in ("ArrowRight", "ArrowRight", "ArrowRight", "ArrowDown", "ArrowDown", "-"):
                self.page.keyboard.press(key)
        self.step("native camera keyboard orbit and zoom", orbit_keys)
        self.capture("orbit", canvas=True)
        moved = self.page.evaluate("['shoe','discard'].map(name=>QC21Scene.anchor(name))")
        self.check("native camera input changes the view", sum(abs(a[k] - b[k]) for a, b in zip(home, moved) for k in ("x", "y")) > 1)
        self.preserve("camera orbit", staged, appearance=True)
        self.tap("#sceneResetView")
        self.observe("camera-reset")
        reset = self.page.evaluate("['shoe','discard'].map(name=>QC21Scene.anchor(name))")
        self.check("native Reset returns to the seated view", all(abs(a[k] - b[k]) < .1 for a, b in zip(home, reset) for k in ("x", "y")))
        self.report["camera"] = {"home": home, "orbit": moved, "reset": reset}
        self.tap("#sceneBackToPlay")
        self.preserve("camera controls closed", staged, appearance=True)
        if not self.args.baseline and self.args.profile == "desktop":
            self.maker()
            self.check("Maker previews the actual selected world", self.page.evaluate("__bj.P.set.look.world") == self.args.world)
            source, pixels = self.capture("maker", canvas=True)
            thumbnail = ImageOps.fit(pixels, (640, 400), method=Image.Resampling.LANCZOS, centering=(.5, .5))
            path = self.output / (self.args.world + "-preview.webp")
            thumbnail.save(path, "WEBP", quality=88)
            crop_width = min(pixels.width, pixels.height * 1.6)
            crop_height = crop_width / 1.6
            self.report["thumbnail"] = {"file": path.name, "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                "width": 640, "height": 400, "source_image": source["file"], "source_sha256": source["sha256"],
                "source_crop": {"x": (pixels.width - crop_width) / 2, "y": (pixels.height - crop_height) / 2,
                                "width": crop_width, "height": crop_height},
                "method": "Centered aspect-preserving crop/resample of the actual Maker canvas; no invented pixels or design edits", "quality": 88}
            self.close_maker()
            self.preserve("Maker returned to the existing wager", staged, appearance=True)
        self.layout()
        self.preserve("completed world capture", staged, appearance=True)

    def change_view(self, view):
        self.tap("#casinoMakerBack")
        self.tap('[data-maker-view="' + view + '"]')
        if view == "classic":
            self.page.wait_for_function("!document.querySelector('#tableScene canvas') && !document.documentElement.classList.contains('scene3d')")
            self.check("Original 2D releases the WebGL canvas", self.page.locator("#tableScene canvas").count() == 0)
        else:
            self.canvas = None
            self.observe("3D-remount")

    def lifecycle_case(self, staged):
        self.tap("#bDeal")
        self.step("wait for the actual active hand", lambda: self.page.wait_for_function("__bj.phase==='player' && !__bj.busy", timeout=45000))
        self.observe("active-hand")
        stable = self.state()
        self.check("prepared hand is two eights with the original wager", [c["r"] for c in stable["game"]["live"]["hands"][0]["cards"]] == ["8", "8"] and
                   stable["game"]["live"]["hands"][0]["bet"] == 25)
        self.maker()
        # Preserve the existing smoke's explicit stone/floor allocation warmup.
        for world in ("volcanic", "casino"):
            self.choose_world(world)
            self.preserve("allocation warmup " + world, stable)
        counts = []
        for world in ("casino", "grove", "casino", "abyss", "casino", "orbital", "casino", "christmas", "casino"):
            row = self.choose_world(world)
            self.preserve("world switch " + world, stable)
            if world == "casino":
                counts.append(row["stats"]["textures"])
        self.report["warmed_casino_texture_counts"] = counts
        self.check("repeated Casino returns do not leak textures", len(set(counts)) == 1, counts)
        remounts = []
        for _ in range(2):
            look = self.state()["appearance"]
            self.change_view("classic")
            self.preserve("Original 2D", stable)
            self.change_view("cinematic")
            self.preserve("3D remount", stable)
            self.check("view remount restores the selected appearance", self.state()["appearance"] == look)
            remounts.append(self.page.evaluate("QC21Scene.stats.textures"))
        self.report["remount_texture_counts"] = remounts
        self.check("repeated 3D remounts have stable texture counts", len(set(remounts)) == 1, remounts)
        self.close_maker()
        before, before_pixels = self.capture("before-context-loss", canvas=True)
        recovery_state = self.state()
        supported = self.page.evaluate("""() => {
            const canvas=document.querySelector('#tableScene canvas'),gl=canvas.getContext('webgl2');
            const extension=gl.getExtension('WEBGL_lose_context');if(!extension)return false;
            window.__worldContextCheck={lost:false,restored:false,restore:()=>extension.restoreContext()};
            canvas.addEventListener('webglcontextlost',()=>{__worldContextCheck.lost=true},{once:true});
            canvas.addEventListener('webglcontextrestored',()=>{__worldContextCheck.restored=true},{once:true});
            extension.loseContext();return true;
        }""")
        self.report["context_restore"] = {"supported": supported}
        self.check("browser supports the requested context recovery gate", supported)
        self.step("observe WebGL context loss", lambda: self.page.wait_for_function("__worldContextCheck.lost", timeout=45000))
        self.preserve("context loss", recovery_state, appearance=True)
        self.page.evaluate("__worldContextCheck.restore()")
        self.step("observe WebGL context restoration", lambda: self.page.wait_for_function("__worldContextCheck.restored", timeout=45000))
        after, after_pixels = self.capture("after-context-restore", canvas=True)
        self.preserve("context restoration", recovery_state, appearance=True)
        self.check("restored canvas has unchanged dimensions", before_pixels.size == after_pixels.size)
        delta = sum(ImageStat.Stat(ImageChops.difference(before_pixels, after_pixels)).mean) / 3
        self.report["context_restore"].update(mean_absolute_rgb=delta, before=before["sha256"], after=after["sha256"])
        self.check("context restoration preserves actual rendered pixels", delta <= 2, delta)
        self.maker()
        for world in ("grove", "casino"):
            self.choose_world(world)
            self.preserve("post-recovery world switch " + world, stable)
        look = self.state()["appearance"]
        self.page.evaluate("window.__worldDisposedContext=document.querySelector('#tableScene canvas').getContext('webgl2')")
        self.change_view("classic")
        errors = self.page.evaluate("""() => {
            const gl=__worldDisposedContext,errors=[];
            for(let i=0;i<16;i++){const e=gl.getError();if(e===gl.NO_ERROR)break;errors.push(e)}return errors;
        }""")
        self.report["context_restore"]["destroy_errors"] = errors
        self.check("restored resource destruction has no WebGL errors", not errors, errors)
        self.preserve("post-recovery 2D", stable)
        self.change_view("cinematic")
        self.preserve("post-recovery remount", stable)
        self.check("post-recovery remount preserves appearance", self.state()["appearance"] == look)
        self.close_maker()
        self.tap('#acts [data-a="split"]')
        self.page.wait_for_function("__bj.hands.length===2 && __bj.phase==='player' && !__bj.busy", timeout=45000)
        self.tap('#acts [data-a="stand"]')
        self.page.wait_for_function("__bj.phase==='player' && !__bj.busy && __bj.hands[0].done && __bj.hands[1].cards.length===2", timeout=45000)
        self.tap('#acts [data-a="stand"]')
        self.page.wait_for_function("__bj.phase==='done'&&!document.querySelector('#nextHand').hidden", timeout=45000)
        self.check("preserved split hand settles to exactly $950", self.page.evaluate("__bj.P.bank") == 950)
        self.tap("#nextHand")
        self.page.wait_for_function("__bj.phase==='betting' && !__bj.busy", timeout=45000)
        self.check("Next hand never pays the result twice", self.page.evaluate("__bj.P.bank") == 950)
        self.observe("completed-lifecycle")
        self.page.wait_for_timeout(500)
        frames = self.page.evaluate("QC21Scene.stats.frames")
        self.page.wait_for_timeout(500)
        self.check("renderer stops at rest", frames == self.page.evaluate("QC21Scene.stats.frames"))

    def run(self, browser):
        profile = self.profile
        context = browser.new_context(viewport={k: profile[k] for k in ("width", "height")},
            is_mobile=profile["mobile"], has_touch=profile["mobile"], device_scale_factor=profile["dpr"],
            reduced_motion="reduce", service_workers="block")
        context.set_default_timeout(15000)
        serve = local_route(self.root)
        def route_local(route):
            url = route.request.url
            if url.startswith("blob:http://table.test/"):
                self.report["routed_local_blobs"] += 1
                return route.continue_()
            parsed = urlsplit(url)
            if parsed.netloc == "table.test":
                path = (self.root / (unquote(parsed.path).lstrip("/") or "index.html")).resolve()
                if path.is_relative_to(self.root) and path.is_file():
                    self.served.add(path)
                    self.served_initial.setdefault(str(path.relative_to(self.root)), hashlib.sha256(path.read_bytes()).hexdigest())
            return serve(route)
        context.route("**/*", route_local)
        seed = {"bank": 1000, "set": {"tableView": "cinematic", "table": "floor", "sound": False,
            "ambience": False, "coach": False, "speed": 3, "keep": True, "rot": False, "xmas": True,
            "studioLooks": [], "look": {"world": self.args.world, "motion": False, "reaction": False}}}
        context.add_init_script("localStorage.setItem('qc21-share-rounds','off');if(!localStorage.getItem('bj-cincy'))localStorage.setItem('bj-cincy',JSON.stringify(" + json.dumps(seed) + "));")
        self.page = context.new_page()
        self.page.on("pageerror", lambda e: self.report["page_errors"].append(str(e)))
        self.page.on("console", lambda m: self.report["console"].append({"type": m.type, "text": m.text}) if m.type in ("warning", "error") else None)
        self.page.on("response", lambda r: self.report["failed_local_responses"].append({"url": r.url, "status": r.status}) if r.url.startswith("http://table.test") and r.status >= 400 else None)
        self.page.on("requestfailed", lambda r: self.report["failed_requests"].append({"url": r.url, "error": r.failure}))
        try:
            self.step("open isolated " + self.args.world, lambda: self.page.goto("http://table.test", wait_until="commit", timeout=150000))
            staged = self.setup()
            if self.args.scope == "lifecycle":
                self.lifecycle_case(staged)
            else:
                self.render_case(staged)
            for key in ("page_errors", "console", "failed_local_responses", "failed_requests"):
                self.check("no " + key.replace("_", " "), not self.report[key], self.report[key])
            self.report["source_unchanged"] = source_hashes(self.root) == self.report["source_sha256"] and world_assets(self.root) == self.report["world_asset_sha256"]
            self.check("runtime and world assets remain unchanged", self.report["source_unchanged"])
            self.report["served_asset_sha256"] = hashes(self.root, self.served)
            self.check("every requested local file retains its served source", self.report["served_asset_sha256"] == self.served_initial)
            self.report["passed"] = True
            self.save()
        except Exception as error:
            self.report.update(passed=False, failure=str(error), served_asset_sha256=hashes(self.root, self.served))
            self.save()
            for name, read in (("failure_state", self.state), ("failure_document", lambda: self.page.evaluate("""() => ({
                url:location.href,readyState:document.readyState,gameAvailable:!!window.__bj,
                scene:document.querySelector('#tableScene')?.dataset.scene,classes:document.documentElement.className,
                scripts:[...document.scripts].map(s=>({src:s.src,type:s.type}))})"""))):
                try:
                    self.report[name] = read()
                except Exception as diagnostic_error:
                    self.report.setdefault("diagnostic_errors", []).append({"name": name, "error": str(diagnostic_error)})
                self.save()
            # The already persisted failing step is authoritative. A compositor
            # capture may consume the remaining outer deadline and is not a pass.
            try:
                png = self.viewport_png()
                (self.output / "failure.png").write_bytes(png)
                self.report["failure_image_sha256"] = hashlib.sha256(png).hexdigest()
            except Exception as capture_error:
                self.report["failure_capture_error"] = str(capture_error)
            self.save()
            raise
        finally:
            context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--world", choices=WORLDS, default="casino")
    parser.add_argument("--profile", choices=("desktop", "phone", "tablet"), default="desktop")
    parser.add_argument("--scope", choices=("render", "lifecycle"), default="render")
    parser.add_argument("--baseline", action="store_true")
    parser.add_argument("--executable")
    parser.add_argument("--timeout", type=int, default=600)
    args = parser.parse_args()
    args.view, args.browser, args.styles = "cinematic", "chromium", "photo"
    args.label = "baseline" if args.baseline else "candidate"
    if args.scope == "lifecycle" and (args.world != "casino" or args.profile != "desktop" or args.baseline):
        parser.error("The lifecycle gate is a separate candidate Casino desktop case")
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tests"))
    check = WorldCheck(args)
    def deadline(signum, frame):
        raise TimeoutError("World check exceeded its whole-process deadline")
    signal.signal(signal.SIGALRM, deadline)
    signal.alarm(args.timeout)
    try:
        with sync_playwright() as playwright:
            launch = {"args": ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]}
            if args.executable:
                launch["executable_path"] = args.executable
            browser = playwright.chromium.launch(**launch)
            check.report["browser"] = {"engine": "chromium", "version": browser.version}
            try:
                check.run(browser)
            finally:
                browser.close()
    finally:
        signal.alarm(0)
        check.save()


if __name__ == "__main__":
    main()
