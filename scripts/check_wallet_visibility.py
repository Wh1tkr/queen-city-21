#!/usr/bin/env python3
"""Keep all six wallet selectors visible through a real isolated 3D hand.

Two equal-value inventories distinguish an empty $500 pocket from a held $500
chip. The pinned old renderer must reproduce only the empty-pocket disappearance.
"""
import argparse
import base64
import hashlib
import json
import signal
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

from capture_world import local_route, source_hashes, world_snapshot
from check_chip_art import ChipCheck, DENOMINATIONS


FIXTURES = {
    "zero-500": [0, 1, 4, 3, 1, 16, 0, 6],
    "held-500": [0, 1, 4, 3, 1, 11, 1, 6],
}
VALUES = (1, 50, 100, 500, 2500, 10000, 50000, 100000)
SHOE = ["8S", "9D", "8H", "7C", "5S"]
WALLET = """() => {
    const host=document.querySelector('#tableScene').getBoundingClientRect();
    return {phase:__bj.phase,bank:__bj.P.bank,bag:[...__bj.ME.chips],
        controls:[...document.querySelectorAll('#rack .chip')].map(el=>{
            const p=QC21Scene.anchor(el),r=el.getBoundingClientRect();
            const x=p?host.x+p.x/100*host.width:null,y=p?host.y+p.y/100*host.height:null;
            const hit=p?QC21Scene.pick(x,y):null;
            return {value:+el.dataset.v,count:+el.dataset.count,row:+el.dataset.n,
                disabled:el.disabled,present:!!p,anchor:p,x,y,
                picked:hit?.dataset?.v||null,pickMatches:hit===el,
                bounds:{x:r.x,y:r.y,width:r.width,height:r.height},
                inViewport:!!p&&x>=0&&x<innerWidth&&y>=0&&y<innerHeight};
        })};
}"""


class WalletCheck(ChipCheck):
    def __init__(self, args, fixture):
        super().__init__(args)
        self.fixture = fixture
        self.canvas = None
        self.report.update(
            scenario="Grove phone wallet visibility", fixture=fixture,
            negative_control=args.negative_control,
            mode="expected zero-$500 disappearance on published renderer" if args.negative_control else "candidate acceptance",
            harness_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            helper_sha256={name: hashlib.sha256((Path(__file__).parent / name).read_bytes()).hexdigest()
                           for name in ("check_chip_art.py", "capture_world.py")},
            fixture_helper_sha256=hashlib.sha256((Path(__file__).resolve().parents[1] / "tests/test_table.py").read_bytes()).hexdigest(),
            world_asset_sha256={name: hashlib.sha256((self.root / name).read_bytes()).hexdigest()
                                for name in ("img/worlds/grove.png", "img/worlds/grove-preview.webp")},
            wallet_states=[], scope="One isolated Grove phone round per inventory; actual software WebGL; no production save or physical-device performance claim.")
        self.save()

    def settle(self):
        # Observe normal application paints after Deal/Stand/Next. A forced
        # redraw here could conceal a missing phase-to-render update.
        self.page.wait_for_function("""window.QC21Scene?.ready &&
            document.documentElement.classList.contains('scene3d') &&
            document.querySelector('#tableScene').dataset.scene==='ready'""", timeout=45000)
        self.check("actual WebGL is visible without fallback", self.page.locator("#tableScene canvas").is_visible())
        self.page.wait_for_load_state("networkidle", timeout=45000)
        self.page.evaluate("""async () => {
            await document.fonts.ready;
            await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
        }""")
        canvas = self.page.locator("#tableScene canvas")
        if self.canvas is None:
            self.canvas = canvas.element_handle()
        self.check("same WebGL canvas remains mounted through the hand", self.canvas.evaluate(
            "el=>el.isConnected&&el===document.querySelector('#tableScene canvas')"))

    def full_state(self):
        return self.page.evaluate("""() => {
            const s=JSON.parse(localStorage.getItem('qc21-save-v1'));
            return {bank:__bj.P.bank,bets:{...__bj.bets},phase:__bj.phase,pos:__bj.pos,
                wallet:[...__bj.ME.chips],hands:__bj.hands.map(h=>({cards:h.cards,bet:h.bet,done:h.done})),
                dealer:__bj.dealer.cards,profile:s.profile,table:s.table,history:s.history};
        }""")

    def inventory(self, phase):
        self.settle()
        row = self.page.evaluate(WALLET)
        row["label"] = phase
        self.report["wallet_states"].append(row)
        self.check("observed phase is the expected game state", row["phase"] == phase, row["phase"])
        self.check("all six denomination DOM controls retain their order",
                   [c["value"] for c in row["controls"]] == list(DENOMINATIONS))
        self.check("DOM inventory and capped stack art match actual wallet pockets",
                   all(c["count"] == row["bag"][i + 2] and c["row"] == min(4, max(0, c["count"] - 1))
                       for i, c in enumerate(row["controls"])), row)
        self.check("wallet value equals the bankroll in exact cents",
                   sum(n * v for n, v in zip(row["bag"], VALUES)) == round(row["bank"] * 100), row)
        missing = [c["value"] for c in row["controls"] if not c["present"]]
        expected = [500] if self.args.negative_control and self.fixture == "zero-500" and phase != "betting" else []
        row.update(candidate_visibility_passed=not missing, expected_missing=expected, observed_missing=missing)
        self.check("only the pinned zero-$500 case reproduces the missing selector" if expected else
                   "all six denomination selectors stay mounted and visible", missing == expected, row)
        self.check("every mounted selector remains inside the phone viewport",
                   all(c["inViewport"] for c in row["controls"] if c["present"]), row)
        if phase != "betting":
            self.check("wallet controls remain disabled and unpickable during the hand",
                       all(c["disabled"] and c["picked"] is None for c in row["controls"]), row)
        self.save()
        return row

    def viewport_png(self):
        cdp = self.page.context.new_cdp_session(self.page)
        try:
            return base64.b64decode(cdp.send("Page.captureScreenshot", {
                "format": "png", "fromSurface": True, "captureBeyondViewport": False})["data"])
        finally:
            cdp.detach()

    def capture(self, name):
        self.settle()
        self.page.wait_for_function("!document.querySelector('#toast.show')", timeout=9000)
        renderer = world_snapshot(self.page)
        self.check("capture is a ready, error-free actual WebGL frame",
                   renderer["scene"] == "ready" and not renderer["graphics"]["errors"], renderer["graphics"])
        png = self.viewport_png()
        filename = name + ".png"
        (self.output / filename).write_bytes(png)
        self.report["images"].append({"name": name, "file": filename,
            "sha256": hashlib.sha256(png).hexdigest(), "capture_kind": "Unmodified full visible viewport (Chromium CDP)",
            "renderer": renderer, "wallet": self.page.evaluate(WALLET), "state": self.full_state()})
        self.save()
        print(json.dumps({"fixture": self.fixture, "image": filename}), flush=True)

    def exercise(self):
        from test_table import edit_saved_game
        bag = FIXTURES[self.fixture]
        self.check("synthetic fixture totals exactly $7,644.50", sum(n * v for n, v in zip(bag, VALUES)) == 764450)
        self.step("prepare isolated saved wallet and shoe", lambda: edit_saved_game(self.page, """({profile,table},arg) => {
            if(table.round||Object.values(table.bets||{}).some(Boolean))throw Error('Fixture is not a fresh betting table');
            profile.bank=7644.50;table.wallet=arg.bag.slice();
            const cards=table.shoe.match(/../g);
            arg.shoe.forEach((card,offset)=>{
                const to=table.pos+offset,from=cards.indexOf(card,to);
                if(from<0)throw Error('Fixture card missing');
                [cards[to],cards[from]]=[cards[from],cards[to]];
            });table.shoe=cards.join('');
        }""", {"bag": bag, "shoe": SHOE}))
        self.step("restore the isolated fixture", lambda: self.page.reload(wait_until="commit", timeout=150000))
        self.ready()
        self.tap("#hPlay")
        self.canvas = None
        initial = self.inventory("betting")
        start = self.full_state()
        self.check("saved wallet fixture restores without normalization",
                   initial["bag"] == bag and start["bank"] == 7644.5 and not any(start["bets"].values()), initial)
        self.check("fixture uses Grove and held results", self.page.evaluate(
            "__bj.P.set.look.world==='grove'&&__bj.P.set.keep===true"))
        self.wager(100)
        self.wager(100)
        staged = self.inventory("betting")
        expected_bag = list(bag)
        expected_bag[5] -= 2
        self.check("two native $100 wagers produce the reported $200/$7,444.50 state",
                   self.game()["bets"] == {"main": 200, "ll": 0, "tri": 0, "bu": 0} and
                   staged["bank"] == 7444.5 and staged["bag"] == expected_bag, staged)
        self.capture("before-deal")
        self.tap("#bDeal")
        self.turn()
        active = self.inventory("player")
        dealt = self.game()
        self.check("dealing preserves held inventory and the exact $200 stake",
                   active["bag"] == expected_bag and active["bank"] == 7444.5 and
                   len(dealt["hands"]) == 1 and dealt["hands"][0]["bet"] == 200 and
                   dealt["hands"][0]["cards"] == ["8S", "8H"] and dealt["dealer"] == ["9D", "7C"] and
                   dealt["pos"] == start["pos"] + 4, dealt)
        self.capture("during-hand")
        chip = next(c for c in active["controls"] if c["value"] == 500)
        if chip["present"]:
            before = self.full_state()
            self.page.touchscreen.tap(chip["x"], chip["y"])
            self.page.wait_for_timeout(250)
            self.check("native tap on the disabled $500 selector preserves the complete game and save",
                       self.full_state() == before)
        else:
            self.check("only the reproduced old empty selector lacks a physical tap target",
                       self.args.negative_control and self.fixture == "zero-500")
        self.tap('#acts [data-a="stand"]')
        self.page.wait_for_function("__bj.phase==='done'&&!document.querySelector('#nextHand').hidden", timeout=30000)
        done = self.inventory("done")
        result = self.full_state()
        self.check("one deterministic loss settles exactly $200 with no extra wallet change",
                   done["bank"] == 7444.5 and done["bag"] == expected_bag and
                   result["pos"] == start["pos"] + 5 and len(result["history"]) == len(start["history"]) + 1 and
                   result["history"][0]["net"] == -200, {"bank": done["bank"], "pos": result["pos"], "history": result["history"]})
        self.next_hand()
        returned = self.inventory("betting")
        final = self.full_state()
        self.check("reopening betting neither pays again nor changes wallet inventory",
                   returned["bank"] == 7444.5 and returned["bag"] == expected_bag and
                   final["pos"] == result["pos"] and final["history"] == result["history"] and
                   not any(final["bets"].values()))
        self.check("$500 becomes available to the normal betting picker again",
                   next(c for c in returned["controls"] if c["value"] == 500)["pickMatches"])
        self.capture("after-round")

    def run(self, browser):
        context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True,
            has_touch=True, device_scale_factor=2, reduced_motion="reduce", service_workers="block")
        context.set_default_timeout(15000)
        serve = local_route(self.root)
        context.route("**/*", lambda route: route.continue_() if route.request.url.startswith("blob:http://table.test/") else serve(route))
        context.add_init_script("""localStorage.setItem('qc21-share-rounds','off');
            if(!localStorage.getItem('bj-cincy'))localStorage.setItem('bj-cincy',JSON.stringify({bank:7644.50,set:{
                tableView:'cinematic',table:'floor',sound:false,ambience:false,coach:false,speed:3,keep:true,rot:false,
                look:{world:'grove',chipStyle:'photo',lighting:'off',motion:false,reaction:false}}}));""")
        self.page = context.new_page()
        self.page.on("pageerror", lambda e: self.report["page_errors"].append(str(e)))
        self.page.on("console", lambda m: self.report["console"].append({"type": m.type, "text": m.text}) if m.type in ("warning", "error") else None)
        self.page.on("response", lambda r: self.report["failed_local_responses"].append({"url": r.url, "status": r.status}) if r.url.startswith("http://table.test") and r.status >= 400 else None)
        self.page.on("requestfailed", lambda r: self.report["failed_requests"].append({"url": r.url, "error": r.failure}))
        try:
            self.step("open isolated Grove phone", lambda: self.page.goto("http://table.test", wait_until="commit", timeout=150000))
            self.ready()
            self.tap("#hPlay")
            self.exercise()
            for key in ("page_errors", "console", "failed_local_responses", "failed_requests"):
                self.check("no " + key.replace("_", " "), not self.report[key], self.report[key])
            self.report["source_unchanged"] = source_hashes(self.root) == self.report["source_sha256"]
            self.check("runtime remains the tested source", self.report["source_unchanged"])
            self.check("Grove assets remain the tested source", all(
                hashlib.sha256((self.root / name).read_bytes()).hexdigest() == digest
                for name, digest in self.report["world_asset_sha256"].items()))
            self.report["passed"] = True
            self.save()
        except Exception as error:
            self.report.update(passed=False, failure=str(error))
            self.save()
            for name, read in (("failure_state", self.full_state),
                               ("failure_wallet", lambda: self.page.evaluate(WALLET)),
                               ("failure_document", lambda: self.page.evaluate("({url:location.href,readyState:document.readyState})"))):
                try:
                    self.report[name] = read()
                except Exception as diagnostic_error:
                    self.report.setdefault("diagnostic_errors", []).append({"name": name, "error": str(diagnostic_error)})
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
    parser.add_argument("--negative-control", action="store_true")
    parser.add_argument("--timeout", type=int, default=600)
    args = parser.parse_args()
    args.view, args.profile, args.browser, args.scope, args.styles, args.baseline = "cinematic", "phone", "chromium", "wallet", "photo", False
    args.label = "negative-control" if args.negative_control else "candidate"
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tests"))
    reports = []
    def deadline(signum, frame):
        raise TimeoutError("Wallet visibility check exceeded its whole-process deadline")
    signal.signal(signal.SIGALRM, deadline)
    signal.alarm(args.timeout)
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
            try:
                for fixture in FIXTURES:
                    args.output = output / fixture
                    check = WalletCheck(args, fixture)
                    check.report["browser"] = {"engine": "chromium", "version": browser.version}
                    try:
                        check.run(browser)
                    except Exception:
                        reports.append(check.report)
                        raise
                    reports.append(check.report)
            finally:
                browser.close()
    finally:
        signal.alarm(0)
        summary = {"negative_control": args.negative_control, "passed": len(reports) == 2 and all(r["passed"] for r in reports),
            "fixtures": [{"fixture": r["fixture"], "passed": r["passed"], "report": r["fixture"] + "/report.json",
                "checks": len(r["checks"]), "images": len(r["images"])} for r in reports]}
        (output / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")


if __name__ == "__main__":
    main()
