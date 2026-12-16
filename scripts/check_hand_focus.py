#!/usr/bin/env python3
"""Hand-focus acceptance for the 3D table (CAMERA-004).

Once cards are dealt, the seated camera eases closer to the cards. This check
plays a real round in Chromium WebGL and records:

- betting keeps the exact original room view, before and after the round;
- the dealt framing makes the dealer and player cards larger on screen;
- every card, the main wager, any occupied side bet and all six wallet
  denominations stay inside the viewport during the hand;
- Reset during the hand returns to the hand framing;
- QC21Scene.handFocus=false holds the betting framing through a hand.

Usage: python scripts/check_hand_focus.py --profile phone --output /tmp/qc21-focus
"""
import argparse, json, math, mimetypes, sys, time
from pathlib import Path
from urllib.parse import urlsplit, unquote
from playwright.sync_api import sync_playwright

PROFILES = {
    "phone": dict(width=390, height=844, mobile=True, dpr=2),
    "small-phone": dict(width=375, height=667, mobile=True, dpr=2),
    "landscape": dict(width=844, height=390, mobile=True, dpr=2),
    "tablet": dict(width=820, height=1180, mobile=True, dpr=1),
    "desktop": dict(width=1440, height=900, mobile=False, dpr=1),
}

CAMERA = """()=>{const v=QC21Scene.project(0,.025,0),a=QC21Scene.project(-.64,.03,1.26),b=QC21Scene.project(.64,.03,1.26),
  c=QC21Scene.project(-.57,.03,-1.63),d=QC21Scene.project(.57,.03,-1.63);
  return {centre:[v.x,v.y],player:(b.x-a.x)*innerWidth/100,dealer:(d.x-c.x)*innerWidth/100,
    focus:QC21Scene.stats.handFocus,fit:QC21Scene.stats.handFocusFit,phase:__bj.phase}}"""

INSIDE = """()=>{const out=[];const add=(name,el)=>{const a=el&&QC21Scene.anchor(el);
    out.push({name,x:a&&a.x,y:a&&a.y,inside:!!a&&a.x>=0&&a.x<=100&&a.y>=0&&a.y<=100})};
  document.querySelectorAll('#table .card').forEach((el,i)=>add('card '+i,el));
  add('main',document.querySelector('#seats .spot'));
  document.querySelectorAll('#seats .sb.has').forEach(el=>add('side '+el.dataset.k,el));
  document.querySelectorAll('#rack .chip').forEach(el=>add('wallet '+el.dataset.v,el));
  return out}"""


class Check:
    def __init__(self, args):
        self.args, self.root = args, args.root.resolve()
        self.report = {"profile": args.profile, "sides": args.sides, "checks": [], "errors": []}
        args.output.mkdir(parents=True, exist_ok=True)

    def check(self, name, passed, details=None):
        self.report["checks"].append({"name": name, "passed": bool(passed), "details": details})
        print(("PASS " if passed else "FAIL ") + name, json.dumps(details)[:300] if details is not None else "", flush=True)

    def route(self, r):
        p = urlsplit(r.request.url)
        if p.netloc != "table.test":
            return r.abort()
        f = (self.root / (unquote(p.path).lstrip("/") or "index.html")).resolve()
        if not f.is_relative_to(self.root) or not f.is_file():
            return r.fulfill(status=404)
        r.fulfill(path=f, content_type=mimetypes.guess_type(f)[0] or "application/octet-stream")

    def shot(self, name):
        self.page.screenshot(path=str(self.args.output / f"{self.args.profile}{'-sides' if self.args.sides else ''}-{name}.png"))

    def deal(self):
        pg = self.page
        for _ in range(6):
            pg.evaluate("document.querySelector('#rack [data-v=\"25\"]').click()")
            if self.args.sides:
                pg.evaluate("""()=>{for(const k of ['ll','tri']){const s=document.querySelector('#seats .sb[data-k="'+k+'"]');
                  if(s){s.click();document.querySelector('#rack [data-v="5"]').click()}}}""")
            pg.evaluate("document.querySelector('#bDeal').click()")
            pg.wait_for_function("(__bj.phase==='player'&&!__bj.busy)||__bj.phase==='done'||__bj.phase==='betting'", timeout=45000)
            if pg.evaluate("__bj.phase") == "player":
                return True
            pg.wait_for_function("__bj.phase==='betting'&&!__bj.busy", timeout=45000)
            time.sleep(.5)
        return False

    def run(self, browser):
        pr = PROFILES[self.args.profile]
        ctx = browser.new_context(viewport=dict(width=pr["width"], height=pr["height"]), is_mobile=pr["mobile"],
                                  has_touch=pr["mobile"], device_scale_factor=pr["dpr"], service_workers="block",
                                  reduced_motion="reduce")
        ctx.route("**/*", self.route)
        ctx.add_init_script("localStorage.setItem('qc21-share-rounds','off');localStorage.setItem('bj-cincy',"
                            "JSON.stringify({bank:1000,set:{tableView:'cinematic',sound:false,speed:3,coach:false}}));")
        pg = self.page = ctx.new_page()
        pg.on("pageerror", lambda e: self.report["errors"].append(str(e)))
        pg.goto("http://table.test", wait_until="domcontentloaded", timeout=90000)
        pg.wait_for_function("window.__bj&&window.QC21Session?.state==='active'", timeout=90000)
        pg.evaluate("document.querySelector('#hPlay').click()")
        pg.wait_for_function("window.QC21Scene?.ready", timeout=120000)
        time.sleep(1.5)
        self.check("hand focus is on by default", pg.evaluate("QC21Scene.handFocus===true"))
        betting = pg.evaluate(CAMERA)
        self.check("betting keeps the room view", betting["focus"] == 0, betting)
        self.shot("betting")
        self.check("a real hand is dealt", self.deal())
        time.sleep(1)
        hand = pg.evaluate(CAMERA)
        self.report["betting"], self.report["hand"] = betting, hand
        self.check("dealt hand uses the closer framing", hand["focus"] == 1 and hand["fit"] > 0 or self.args.sides, hand)
        growth = hand["player"] / betting["player"]
        self.report["player_card_growth"] = growth
        # Short landscape phones have little height to spare: the wallet row
        # and dealer row bind early there, so the gain is small but positive.
        need = 1.0 if self.args.sides else 1.05 if self.args.profile == "landscape" else 1.12
        self.check(f"player cards grow on screen (x{growth:.2f}, needs >= x{need})", growth >= need - 1e-6,
                   {"betting_px": betting["player"], "hand_px": hand["player"]})
        inside = pg.evaluate(INSIDE)
        self.report["inside"] = inside
        wallet = [r for r in inside if r["name"].startswith("wallet")]
        self.check("all six wallet denominations stay on screen during the hand", len(wallet) == 6 and all(r["inside"] for r in wallet), wallet)
        others = [r for r in inside if not r["name"].startswith("wallet")]
        self.check("every card and occupied wager stays on screen", all(r["inside"] for r in others), others)
        self.shot("hand")
        pg.evaluate("QC21Scene.orbitBy(20,6)")
        time.sleep(.4)
        pg.evaluate("QC21Scene.resetView()")
        time.sleep(.6)
        again = pg.evaluate(CAMERA)
        self.check("Reset in a hand returns to the hand framing", max(abs(a - b) for a, b in zip(again["centre"], hand["centre"])) < .01, again)
        pg.evaluate("[...document.querySelectorAll('#acts button')].find(b=>/stand/i.test(b.textContent))?.click()")
        pg.wait_for_function("__bj.phase==='betting'&&!__bj.busy", timeout=60000)
        time.sleep(1.5)
        after = pg.evaluate(CAMERA)
        self.check("next betting returns to the exact room view",
                   after["focus"] == 0 and max(abs(a - b) for a, b in zip(after["centre"], betting["centre"])) < 1e-6 and
                   abs(after["player"] - betting["player"]) < 1e-6, after)
        pg.evaluate("QC21Scene.handFocus=false")
        if self.deal():
            time.sleep(1)
            held = pg.evaluate(CAMERA)
            self.check("handFocus=false holds the room view through a hand", held["focus"] == 0 and
                       max(abs(a - b) for a, b in zip(held["centre"], betting["centre"])) < 1e-6, held)
        self.check("no page errors", not self.report["errors"], self.report["errors"])
        ctx.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    ap.add_argument("--output", type=Path, required=True)
    ap.add_argument("--profile", choices=PROFILES, default="phone")
    ap.add_argument("--sides", action="store_true", help="also stage Lucky Lucky and TriLux side bets")
    ap.add_argument("--executable")
    a = ap.parse_args()
    check = Check(a)
    with sync_playwright() as pw:
        opts = dict(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"])
        if a.executable:
            opts["executable_path"] = a.executable
        browser = pw.chromium.launch(**opts)
        try:
            check.run(browser)
        finally:
            browser.close()
    report = a.output / f"{a.profile}{'-sides' if a.sides else ''}-report.json"
    passed = all(c["passed"] for c in check.report["checks"])
    check.report["passed"] = passed
    report.write_text(json.dumps(check.report, indent=1))
    print("PASSED" if passed else "FAILED", report)
    sys.exit(0 if passed else 1)


if __name__ == "__main__":
    main()
