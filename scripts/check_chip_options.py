#!/usr/bin/env python3
"""Compare visible Maker option changes in one mounted browser scene.

The option labels and saved values are prerequisites, not the visual oracle.
Unmodified compositor pixels in actual chip/equipment regions must change and
return. A second unchanged frame measures noise. No repaint hook is used during
the option sequence, and no production appearance or render state is injected.
"""
import argparse
import base64
import hashlib
import io
import json
import math
import signal
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright

from check_chip_art import ChipCheck, SURFACES
from check_table_2d import GEOMETRY, geometry_violations
from capture_world import world_snapshot


REGIONS = """({view,maker}) => {
    const box = el => {
        if(!el)throw Error('Missing visible region');
        const r=el.getBoundingClientRect();
        if(r.width<=0||r.height<=0)throw Error('Empty visible region');
        return {x:r.x,y:r.y,width:r.width,height:r.height};
    };
    const union = boxes => {
        if(!boxes.length)throw Error('No region members');
        const x=Math.min(...boxes.map(r=>r.x)),y=Math.min(...boxes.map(r=>r.y));
        return {x,y,width:Math.max(...boxes.map(r=>r.x+r.width))-x,
            height:Math.max(...boxes.map(r=>r.y+r.height))-y};
    };
    const many = selector => union([...document.querySelectorAll(selector)].map(box));
    let regions,paintedSupport;
    if(view==='classic'){
        regions=maker?{
            chips:many('#studioDemo .studio-demo-chips .studio-chip'),
            shoe:box(document.querySelector('#studioDemo .studio-shoe')),
            discard:box(document.querySelector('#studioDemo .studio-discard')),
            tray:box(document.querySelector('#studioDemo .studio-tray'))
        }:{
            chips:many('#rack .chip'),
            wager:many('#seats .cx:not(.cchange)'),
            shoe:box(document.querySelector('#shoe')),
            discard:box(document.querySelector('#discard')),
            tray:box(document.querySelector('#tray'))
        };
        if(maker){
            const el=document.querySelector('#studioDemo .studio-discard'),s=getComputedStyle(el);
            const matrix=value=>new DOMMatrixReadOnly(value==='none'?undefined:value);
            const m=matrix(s.transform),parents=[];
            for(let p=el.parentElement;p;p=p.parentElement){
                const t=matrix(getComputedStyle(p).transform);
                parents.push(t.is2D&&Math.abs(t.a-1)<1e-8&&Math.abs(t.d-1)<1e-8&&
                    Math.abs(t.b)<1e-8&&Math.abs(t.c)<1e-8);
            }
            paintedSupport={width:parseFloat(s.width),height:parseFloat(s.height),
                matrix:[m.a,m.b,m.c,m.d,m.e,m.f],origin:s.transformOrigin.split(' ').slice(0,2).map(parseFloat),
                backgroundImage:s.backgroundImage,backgroundSize:s.backgroundSize,
                backgroundPosition:s.backgroundPosition,backgroundRepeat:s.backgroundRepeat,
                insets:['paddingTop','paddingRight','paddingBottom','paddingLeft',
                    'borderTopWidth','borderRightWidth','borderBottomWidth','borderLeftWidth'].map(k=>parseFloat(s[k])),
                twoDimensional:m.is2D,ancestorLinearIdentity:parents.every(Boolean)};
        }
    }else{
        const host=box(document.querySelector('#tableScene'));
        const projected = points => {
            const p=points.map(([x,y,z])=>QC21Scene.project(x,y,z));
            if(p.some(v=>!v||!Number.isFinite(v.x)||!Number.isFinite(v.y)))
                throw Error('Missing live projection');
            return union(p.map(v=>({x:host.x+v.x*host.width/100,
                y:host.y+v.y*host.height/100,width:0,height:0})));
        };
        const corners = (xs,ys,zs) => xs.flatMap(x=>ys.flatMap(y=>zs.map(z=>[x,y,z])));
        const gear = (xs,ys,zs,scale,angle,offset) => projected(corners(xs,ys,zs).map(([x,y,z])=>[
            offset[0]+scale*(x*Math.cos(angle)+z*Math.sin(angle)),scale*y,
            offset[1]+scale*(-x*Math.sin(angle)+z*Math.cos(angle))]));
        // These bounding volumes address the existing visible furniture.
        // Projection uses the actual current camera, rather than screen fractions.
        regions={
            shoe:gear([-.60,.60],[.05,1.01],[-1.08,1.08],.84,-.37,[2.68,-4.20]),
            discard:gear([-.66,.66],[.04,1.07],[-.87,.87],.81,.32,[-2.68,-4.20]),
            tray:projected(corners([-1.634,1.634],[.0688,.1548],[-3.64355]))
        };
        if(maker){
            const samples=[];
            for(let i=0;i<6;i++){
                const x=(i-2.5)*1.37,z=3.83-.064*(i-2.5)**2;
                samples.push(...corners([x-.565,x+.565],[.061,.15818],[z-.565,z+.565]));
            }
            regions.chips=projected(samples);
        }else{
            regions.chips=many('#rack .chip');
            const wagers=[...document.querySelectorAll('#seats .cx:not(.cchange)')].map(el=>{
                const p=QC21Scene.anchor(el);
                if(!p)throw Error('Existing wager has no rendered anchor');
                return {x:host.x+p.x*host.width/100-24,y:host.y+p.y*host.height/100-24,width:48,height:48};
            });
            regions.wager=union(wagers);
        }
    }
    return {regions,paintedSupport,clip:maker?box(document.querySelector('#studioDemo')):union(Object.values(regions)),
        viewport:{width:innerWidth,height:innerHeight}};
}"""


class OptionCheck(ChipCheck):
    def __init__(self, args):
        super().__init__(args)
        self.frames = {}
        self.scene_handle = None
        self.report.update(
            scenario="mounted equipment negative control" if args.negative_control else "mounted Maker options",
            mode="expected visible-change failure on pinned old renderer" if args.negative_control else "candidate acceptance",
            harness_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            helper_sha256={name: hashlib.sha256((Path(__file__).parent / name).read_bytes()).hexdigest()
                           for name in ("check_chip_art.py", "capture_world.py", "check_table_2d.py")},
            comparisons=[], noise={}, negative_control=args.negative_control,
            scope="One isolated scene; native controls; real visible-region pixel comparisons; no physical-device performance claim.")
        self.save()

    def settle(self):
        # Observe the application's paint. Calling QC21Scene.redraw here could
        # conceal a broken native option-to-repaint connection.
        if self.args.view == "cinematic":
            self.page.wait_for_function("""window.QC21Scene?.ready &&
                document.documentElement.classList.contains('scene3d') &&
                document.querySelector('#tableScene').dataset.scene==='ready'""", timeout=45000)
            self.check("actual WebGL canvas is visible", self.page.locator("#tableScene canvas").is_visible())
        else:
            self.check("Original 2D has no WebGL substitution", self.page.evaluate(
                "__bj.P.set.tableView==='classic' && !document.querySelector('#tableScene canvas')"))
        self.page.wait_for_load_state("networkidle", timeout=45000)
        self.page.evaluate("""async () => {
            await document.fonts.ready;
            await Promise.all([...document.images].filter(i=>!i.complete).map(i=>i.decode()));
            await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
        }""")

    def state(self):
        return self.page.evaluate("""() => {
            const s=JSON.parse(localStorage.getItem('qc21-save-v1'));
            if(!s?.profile||!s.table)throw Error('Missing committed isolated save');
            const profile=JSON.parse(JSON.stringify(s.profile)),look=profile.set.look;
            const other=profile.set.casinoLooks?.[__bj.P.set.tableView==='classic'?'cinematic':'classic'];
            delete profile.set.look;delete profile.set.casinoLooks;
            return {profile,other,table:s.table,history:s.history,live:{
                bank:__bj.P.bank,bets:{...__bj.bets},phase:__bj.phase,pos:__bj.pos,
                wallet:[...__bj.ME.chips],hands:__bj.hands.map(h=>({bet:h.bet,cards:h.cards})),
                dealer:__bj.dealer.cards}};
        }""")

    @staticmethod
    def digest(value):
        return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":")).encode()).hexdigest()

    @staticmethod
    def state_diff(before, after, path=()):
        if isinstance(before, dict) and isinstance(after, dict):
            changes = []
            for key in sorted(before.keys() | after.keys()):
                current = path + (key,)
                if key not in before:
                    changes.append({"path": ".".join(current), "kind": "added", "after": after[key]})
                elif key not in after:
                    changes.append({"path": ".".join(current), "kind": "removed", "before": before[key]})
                else:
                    changes.extend(OptionCheck.state_diff(before[key], after[key], current))
            return changes
        if type(before) is not type(after) or before != after:
            return [{"path": ".".join(path), "kind": "changed", "before": before, "after": after}]
        return []

    def preserve_state(self, name, option=None):
        current = self.state()
        changes = self.state_diff(self.stable_state, current)
        if changes:
            self.report.setdefault("state_failures", []).append({
                "check": name, "option": option, "differences": changes,
                "before": self.stable_state, "after": current})
        self.check(name, not changes, {"option": option, "differences": changes})

    def select(self, key, value):
        before = self.page.evaluate("window.QC21Scene?.stats?.frames||0")
        previous = self.page.locator('[data-studio="' + key + '"]').input_value()
        super().select(key, value)
        self.page.wait_for_function("""([key,value]) => {
            const s=JSON.parse(localStorage.getItem('qc21-save-v1'));
            return s?.profile.set.look[key]===value &&
                s.profile.set.casinoLooks[__bj.P.set.tableView].look[key]===value;
        }""", arg=[key, value])
        if self.args.view == "cinematic" and previous != value:
            self.page.wait_for_function("before => QC21Scene.stats.frames>before", arg=before, timeout=45000)
        self.preserve_state("option changes preserve money, shoe, rules and history", key)

    def screenshot(self, filename, clip=None):
        cdp = self.page.context.new_cdp_session(self.page)
        try:
            request = {"format": "png", "fromSurface": True, "captureBeyondViewport": False}
            if clip:
                request["clip"] = {**clip, "scale": 1}
            png = base64.b64decode(cdp.send("Page.captureScreenshot", request)["data"])
            (self.output / filename).write_bytes(png)
            return png, "Unmodified visible compositor region (Chromium CDP)"
        finally:
            cdp.detach()

    def frame(self, name, maker=True):
        self.settle()
        self.page.wait_for_function("!document.querySelector('#toast.show')", timeout=9000)
        if self.args.view == "cinematic":
            current = self.page.locator("#tableScene canvas")
            if self.scene_handle is None:
                self.scene_handle = current.element_handle()
            self.check("same WebGL canvas remains mounted", self.scene_handle.evaluate(
                "el=>el===document.querySelector('#tableScene canvas') && el.isConnected"))
        geometry = self.page.evaluate(REGIONS, {"view": self.args.view, "maker": maker})
        r, viewport = geometry["clip"], geometry["viewport"]
        clip = {"x": math.floor(r["x"]), "y": math.floor(r["y"]),
                "width": math.ceil(r["x"] + r["width"]) - math.floor(r["x"]),
                "height": math.ceil(r["y"] + r["height"]) - math.floor(r["y"])}
        self.check("observed render region is fully visible",
                   clip["x"] >= 0 and clip["y"] >= 0 and
                   clip["x"] + clip["width"] <= viewport["width"] and
                   clip["y"] + clip["height"] <= viewport["height"], clip)
        row = {"name": name, "clip": clip, "regions": geometry["regions"],
               "look": self.page.evaluate("__bj.P.set.look"),
               "state_sha256": self.digest(self.state()), "atlas_sha256": self.atlas_hash()}
        if geometry.get("paintedSupport"):
            row["painted_support"] = geometry["paintedSupport"]
        if self.args.view == "cinematic":
            row["renderer"] = world_snapshot(self.page)
        if not maker:
            row["surface_inventory"] = self.page.evaluate(SURFACES)
            if self.args.view == "classic":
                row["geometry"] = self.page.evaluate(GEOMETRY)
                self.report["geometry_violations"].extend(geometry_violations(row, self.profile["mobile"]))
        png, kind = self.step("capture " + name, lambda: self.screenshot(name + ".png", clip))
        pixels = Image.open(io.BytesIO(png)).convert("RGB")
        self.check("captured view contains visible detail", max(ImageStat.Stat(pixels).stddev) > 3)
        row.update(file=name + ".png", sha256=hashlib.sha256(png).hexdigest(), capture_kind=kind,
                   pixel_size={"width": pixels.width, "height": pixels.height})
        self.frames[name] = (row, pixels)
        self.report["images"].append(row)
        self.save()
        print(json.dumps({"view": self.args.view, "profile": self.args.profile, "image": row["file"]}), flush=True)
        return name

    def discard_support(self, row, pixels, bounds, size):
        """Map a fixed source-alpha frame to the untouched compositor pixels."""
        support, region, clip = row["painted_support"], row["regions"]["discard"], row["clip"]
        self.check("discard frame mask uses the observed source and supported CSS geometry",
                   support["backgroundImage"] == 'url("http://table.test/img/discard.webp")' and
                   support["backgroundSize"] == "contain" and support["backgroundPosition"] == "50% 50%" and
                   support["backgroundRepeat"] == "no-repeat" and not any(support["insets"]) and
                   support["twoDimensional"] and support["ancestorLinearIdentity"], support)
        width, height = support["width"], support["height"]
        a, b, c, d, e, f = support["matrix"]
        ox, oy = support["origin"]
        points = [(a * (x - ox) + c * (y - oy) + ox + e,
                   b * (x - ox) + d * (y - oy) + oy + f)
                  for x in (0, width) for y in (0, height)]
        left, top = min(x for x, y in points), min(y for x, y in points)
        self.check("source frame geometry aligns with the observed element bounds",
                   abs(max(x for x, y in points) - left - region["width"]) < .1 and
                   abs(max(y for x, y in points) - top - region["height"]) < .1)
        tx = region["x"] - left + ox + e - a * ox - c * oy
        ty = region["y"] - top + oy + f - b * ox - d * oy
        path = self.root / "img/discard.webp"
        source = path.read_bytes()
        source_hash = hashlib.sha256(source).hexdigest()
        previous = self.report.setdefault("painted_support_asset_sha256", source_hash)
        self.check("painted frame source remains unchanged", previous == source_hash)
        alpha = Image.open(io.BytesIO(source)).getchannel("A")
        # Define the frame from the original asset, before any screenshot or
        # option difference. Majority coverage excludes unpainted felt pixels.
        frame = alpha.point(lambda value: 255 if value >= 64 else 0)
        scale = min(width / alpha.width, height / alpha.height)
        bx, by = (width - alpha.width * scale) / 2, (height - alpha.height * scale) / 2
        sx, sy = pixels.width / clip["width"], pixels.height / clip["height"]
        gx, gy = clip["x"] + bounds[0] / sx - tx, clip["y"] + bounds[1] / sy - ty
        det, samples = a * d - b * c, 8
        coefficients = (d / (det * scale * sx * samples), -c / (det * scale * sy * samples),
                        ((d * gx - c * gy) / det - bx) / scale,
                        -b / (det * scale * sx * samples), a / (det * scale * sy * samples),
                        ((-b * gx + a * gy) / det - by) / scale)
        coverage = frame.transform((size[0] * samples, size[1] * samples), Image.Transform.AFFINE,
                                   coefficients, resample=Image.Resampling.NEAREST).resize(size, Image.Resampling.BOX)
        mask = coverage.point(lambda value: 255 if value >= 128 else 0)
        count = mask.histogram()[255]
        self.check("source frame has nonempty painted pixel support", 0 < count < size[0] * size[1], count)
        filename = "discard-source-frame-support.png"
        mask.save(self.output / filename)
        metadata = {"asset": "img/discard.webp", "asset_sha256": source_hash,
                    "source_alpha_minimum": 64, "samples_per_axis": samples, "majority_coverage_minimum": 128,
                    "supported_pixels": count, "total_region_pixels": size[0] * size[1],
                    "file": filename, "sha256": hashlib.sha256((self.output / filename).read_bytes()).hexdigest()}
        self.report["painted_support_mask"] = metadata
        return mask, metadata

    def difference(self, first, second, region):
        a, ap = self.frames[first]
        b, bp = self.frames[second]
        ar, br = a["regions"][region], b["regions"][region]
        self.check("comparison uses stable observed bounds",
                   all(abs(ar[k] - br[k]) < .75 for k in ("x", "y", "width", "height")),
                   {"region": region, "first": ar, "second": br})
        def crop(row, pixels):
            r, c = row["regions"][region], row["clip"]
            sx, sy = pixels.width / c["width"], pixels.height / c["height"]
            bounds = (round((r["x"] - c["x"]) * sx), round((r["y"] - c["y"]) * sy),
                      round((r["x"] + r["width"] - c["x"]) * sx),
                      round((r["y"] + r["height"] - c["y"]) * sy))
            return pixels.crop(bounds), bounds
        (ac, ab), (bc, bb) = crop(a, ap), crop(b, bp)
        self.check("comparison regions have matching pixel dimensions", ac.size == bc.size and min(ac.size) > 0,
                   {"region": region, "first": ac.size, "second": bc.size})
        diff = ImageChops.difference(ac, bc)
        channels = diff.split()
        maximum = ImageChops.lighter(ImageChops.lighter(channels[0], channels[1]), channels[2])
        histogram = maximum.histogram()
        result = {"first": first, "second": second, "region": region,
                  "mean_absolute_rgb": round(sum(ImageStat.Stat(diff).mean) / 3, 6),
                  "fraction_changed_at_least_8": round(sum(histogram[8:]) / (ac.width * ac.height), 6)}
        if self.args.view == "classic" and region == "discard":
            mask, metadata = self.discard_support(a, ap, ab, ac.size)
            other_mask, _ = self.discard_support(b, bp, bb, bc.size)
            self.check("noise, option and restoration comparisons retain identical painted support",
                       mask.tobytes() == other_mask.tobytes())
            result["unmasked"] = {k: result[k] for k in ("mean_absolute_rgb", "fraction_changed_at_least_8")}
            result["painted_support"] = metadata
            result["mean_absolute_rgb"] = round(sum(ImageStat.Stat(diff, mask).mean) / 3, 6)
            result["fraction_changed_at_least_8"] = round(
                sum(maximum.histogram(mask)[8:]) / metadata["supported_pixels"], 6)
        return result

    def changed(self, first, second, region, expected=True):
        result = self.difference(first, second, region)
        noise = self.report["noise"][region]
        result["threshold"] = {"mean_absolute_rgb": max(.5, noise["mean_absolute_rgb"] * 5 + .1),
                               "fraction_changed_at_least_8": max(.01, noise["fraction_changed_at_least_8"] * 5 + .002)}
        result["candidate_gate_passed"] = all(result[k] >= result["threshold"][k] for k in result["threshold"])
        self.report["comparisons"].append(result)
        self.check("visible region responds to the native option" if expected else
                   "pinned old renderer fails the equipment visible-change gate",
                   result["candidate_gate_passed"] == expected, result)

    def unchanged(self, first, second, region):
        result = self.difference(first, second, region)
        noise = self.report["noise"][region]
        result["tolerance"] = {"mean_absolute_rgb": max(.25, noise["mean_absolute_rgb"] * 2 + .05),
                               "fraction_changed_at_least_8": max(.002, noise["fraction_changed_at_least_8"] * 2 + .001)}
        result["restoration_passed"] = all(result[k] <= result["tolerance"][k] for k in result["tolerance"])
        self.report["comparisons"].append(result)
        self.check("restored or unaffected visible region stays within measured noise", result["restoration_passed"], result)

    def designs(self):
        # The inherited isolated boot and native-input helpers are reused; none
        # of the denomination, gameplay or full collection matrices run here.
        negative = self.args.negative_control
        self.wager(25)
        if not negative:
            self.page.mouse.move(0, 0)
            before_table = self.frame("table-before", maker=False)
        before_open = self.state()
        self.maker()
        after_open = self.state()
        initialization = self.state_diff(before_open, after_open)
        # Existing studioProfiles() creates the empty appearance library on its
        # first UI visit. Keep that exact initialization observable, then retain
        # the complete field throughout every later option/state comparison.
        permitted = not initialization or initialization == [{
            "path": "profile.set.studioLooks", "kind": "added", "after": []}]
        self.report["maker_initialization"] = {
            "differences": initialization, "permitted": permitted,
            "before": before_open, "after": after_open}
        self.check("opening Maker preserves state apart from its existing empty-library initialization",
                   permitted, initialization)
        self.stable_state = after_open
        self.report["pre_maker_state_sha256"] = self.digest(before_open)
        self.report["preserved_state_sha256"] = self.digest(self.stable_state)
        self.select("chipStyle", "neon")
        self.select("chipEdge", "wide")
        self.select("equipment", "classic")
        self.check("noise control uses a static scene", self.page.evaluate(
            "!__bj.P.set.look.motion && !__bj.P.set.look.reaction && __bj.P.set.look.lighting==='off'"))
        original = self.frame("maker-original")
        repeated = self.frame("maker-original-repeat")
        original_look = self.frames[original][0]["look"]
        for region in ("chips", "shoe", "discard"):
            self.report["noise"][region] = self.difference(original, repeated, region)
            noise = self.report["noise"][region]
            self.check("unchanged scene is stable enough for an option comparison",
                       noise["mean_absolute_rgb"] <= .5 and noise["fraction_changed_at_least_8"] <= .01, noise)
        if not negative:
            for key, alternative, restored in (("chipStyle", "gilded", "neon"), ("chipEdge", "solid", "wide")):
                self.select(key, alternative)
                alternate = self.frame(key + "-" + alternative)
                self.changed(repeated, alternate, "chips")
                self.check("changed chip pixels accompany different actual artwork bytes",
                           self.frames[alternate][0]["atlas_sha256"] != self.frames[repeated][0]["atlas_sha256"])
                self.select(key, restored)
                again = self.frame(key + "-restored")
                self.unchanged(repeated, again, "chips")
                self.check("returning to the option restores actual artwork bytes",
                           self.frames[again][0]["atlas_sha256"] == self.frames[repeated][0]["atlas_sha256"])
        finishes = ("chrome", "brass", "smoke") if self.args.profile == "desktop" and not negative else ("chrome",)
        equipment_frames = [repeated]
        for finish in finishes:
            self.select("equipment", finish)
            current = self.frame("equipment-" + finish)
            for previous in equipment_frames:
                for region in ("shoe", "discard"):
                    self.changed(previous, current, region, expected=not negative)
            self.unchanged(repeated, current, "chips")
            self.check("equipment finish preserves chip artwork bytes",
                       self.frames[current][0]["atlas_sha256"] == self.frames[repeated][0]["atlas_sha256"])
            equipment_frames.append(current)
        self.select("equipment", "classic")
        returned = self.frame("equipment-original-restored")
        for region in ("chips", "shoe", "discard"):
            self.unchanged(repeated, returned, region)
        self.check("all three saved options return to the observed starting look",
                   self.page.evaluate("__bj.P.set.look") == original_look)
        self.close_maker()
        self.preserve_state("closing Maker preserves the committed game")
        if not negative:
            self.page.mouse.move(0, 0)
            after_table = self.frame("table-after", maker=False)
            for region in ("chips", "wager"):
                # Both table captures have fixed camera/geometry. The starting
                # fixture was gilded/classic; native Maker changes leave neon/wide.
                self.report["noise"].setdefault(region, self.report["noise"]["chips"])
                self.changed(before_table, after_table, region)
            surfaces = self.frames[after_table][0]["surface_inventory"]["surfaces"]
            self.check("wallet, existing wager and dealer retain decoded shared artwork",
                       len(surfaces["wallet"]) == 6 and bool(surfaces["wagers"]) and len(surfaces["dealer"]) == 6 and
                       all(v["decodedArt"] for k in ("wallet", "wagers", "dealer") for v in surfaces[k]))
        self.check("no requests failed", not self.report["failed_requests"], self.report["failed_requests"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--view", choices=("classic", "cinematic"), required=True)
    parser.add_argument("--profile", choices=("phone", "desktop"), required=True)
    parser.add_argument("--negative-control", action="store_true")
    parser.add_argument("--executable")
    parser.add_argument("--timeout", type=int, default=600)
    args = parser.parse_args()
    if args.negative_control and (args.view != "cinematic" or args.profile != "desktop"):
        parser.error("The pinned equipment negative control is one real-3D desktop case.")
    args.browser, args.scope, args.styles, args.baseline = "chromium", "spot", "neon,gilded", False
    args.label = "negative-control" if args.negative_control else "candidate"
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tests"))
    check = OptionCheck(args)
    def deadline(signum, frame):
        raise TimeoutError("Mounted option check exceeded its whole-process deadline")
    signal.signal(signal.SIGALRM, deadline)
    signal.alarm(args.timeout)
    try:
        with sync_playwright() as playwright:
            options = {"timeout": 20000, "args": [
                "--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]}
            if args.executable:
                options["executable_path"] = args.executable
            browser = playwright.chromium.launch(**options)
            check.report["browser"] = {"engine": "chromium", "version": browser.version}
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
