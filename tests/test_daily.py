"""Play production table controls. The only source of replay input is the settled ledger."""
import os
import unittest

from playwright.sync_api import expect, sync_playwright
from test_table import ORIGIN, edit_saved_game, serve_checkout, wait_for_game


# Shorten presentation delays only. Do not replace any game, save or shuffle functions.
FAST = """
if (!localStorage.getItem('bj-cincy')) localStorage.setItem('bj-cincy',JSON.stringify({
  bank:2345.5,set:{table:'high',tableView:'classic',side:true,ezBust:true,coach:false,sound:false,speed:100}
}));
localStorage.setItem('qc21-share-rounds','off');
const timeout=window.setTimeout.bind(window);
window.setTimeout=(f,n,...args)=>timeout(f,n===3600||n===2100?5:n,...args);
Object.defineProperty(navigator,'share',{value:async ({text})=>window.shared=text});
"""

PLAY = """
async ({seed,random})=>{
 const g=__bj, $=s=>document.querySelector(s), pick=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)%n;
 const pause=()=>new Promise(resolve=>setTimeout(resolve,8));
 const before=g.P.train.dly.cur, day=before.day, rounds=before.rounds.slice(), checks=[];
 const deadline=performance.now()+180000;
 while(performance.now()<deadline){
  if(!g.busy&&g.phase==='betting'){
   if(!g.P.train.dly.cur) return {checks,rounds,day};
   if(!g.bets.main){
    const amounts=random?[10,11,15,20,25,26,30,35]:[25];
    let bet=Math.min(Math.floor(g.P.bank),amounts[pick(amounts.length)]);
    for(const d of [25,5,1])while(bet>=d){$('#rack [data-v="'+d+'"]').click();bet-=d}
   }
   $('#bDeal').click();
  }else if(!g.busy&&g.phase==='insurance'){
   const yes=$('#bInsY');
   (random&&!yes.disabled&&(yes.textContent.includes('even money')||pick(2))?yes:$('#bInsN')).click();
  }else if(!g.busy&&g.phase==='player'){
   const opts=[...document.querySelectorAll('#acts [data-a][aria-disabled="false"]')];
   const action=random?opts[pick(opts.length)]:$('#acts [data-a="stand"]');
   action.click();
  }
  if(g.SNAP?.stage==='settled'&&g.SH.hands>rounds.length){
   const saved=QC21Save.load(), entry=saved.history[0];
   rounds.push(entry.daily);
   const logged=g.P.train.dly.cur?.rounds||g.P.train.dly.queue.find(q=>q.day===day)?.rounds;
   if(JSON.stringify(logged)!==JSON.stringify(rounds))throw Error('uncommitted actions');
   const replay=QC21Daily.replay(day,rounds);
   if(!replay.ok||g.P.bank!==replay.chips||g.pos!==replay.pos||saved.table.round.bank!==g.P.bank)
    throw Error(JSON.stringify({day,rounds,actual:[g.P.bank,g.pos],expected:[replay.chips,replay.pos],error:replay.error}));
   checks.push([g.P.bank,g.pos]);
  }
  await pause();
 }
 throw Error('challenge timeout '+g.phase+' '+rounds.length)
}
"""


class DailyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = getattr(pw, os.getenv("QC21_SESSION_BROWSER", "webkit")).launch()
        cls.addClassCleanup(cls.browser.close)

    def game(self, day="2026-01-31", width=390, height=844):
        context = self.browser.new_context(viewport=dict(width=width, height=height),
                                           service_workers="block", reduced_motion="reduce",
                                           timezone_id="America/New_York")
        self.addCleanup(context.close)
        context.route("**/*", serve_checkout)
        context.add_init_script(FAST)
        page = context.new_page()
        page.clock.set_fixed_time(day + "T16:00:00Z")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        self.addCleanup(lambda: self.assertEqual(errors, []))
        page.goto(ORIGIN)
        wait_for_game(page)
        return page

    def start(self, page):
        page.locator("#hDaily").click()
        expect(page.locator("#dailyStart")).to_be_visible()
        page.locator("#dailyStart").click()
        expect(page.locator("#tableGlance b")).to_have_text("Daily · hand 1 of 20")
        expect(page.locator("#seats .sb").first).to_be_hidden()
        self.assertEqual(page.evaluate("[__bj.P.bank,__bj.P.stash,__bj.shoeLen]"), [1000, 2345.5, 312])

    def test_random_challenges_match_every_settlement(self):
        actions = set()
        for seed, day in enumerate(["2026-11-03", "2026-01-31", "2026-03-21", "2026-03-31"], 1):
            with self.subTest(day=day):
                page = self.game(day)
                self.start(page)
                result = page.evaluate(PLAY, dict(seed=seed, random=True))
                self.assertEqual(result["day"], day)
                self.assertEqual(len(result["checks"]), 20)
                for r in result["rounds"]:
                    actions.update(r["actions"])
                saved = page.evaluate("QC21Save.load()")
                p = saved["profile"]
                self.assertEqual([p["bank"], p["stash"], saved["table"]["decks"]], [2345.5, None, 6])
                self.assertEqual(p["train"]["dly"]["days"][day]["chips"], result["checks"][-1][0])
                self.assertTrue(all(x["table"] == "Daily Challenge" for x in saved["history"]))
                self.assertEqual([p["stats"][k] for k in ("net", "best", "worst")], [0, 0, 0])
                self.assertEqual(p["stats"]["hands"], 20)
                self.assertGreater(p["stats"]["dec"], 0)
                self.assertTrue(p["set"]["side"] and p["set"]["ezBust"])
                expect(page.locator("#dailyRank")).to_contain_text("back online")
                page.locator("#dailyShare").click()
                self.assertRegex(page.evaluate("shared"), r"^Queen City 21 Daily · [A-Z][a-z]+ \d+\n\$[\d,.]+ \([+-]\$[\d,.]+\)\n\d+/\d+ by the book · 🔥1\n[🟨🟩🟥⬜]{20}\nhttps://wh1tkr.github.io/queen-city-21/$")
                page.context.close()
        self.assertEqual(actions, {"insurance", "even-money", "decline", "hit", "stand", "double", "split"})

    def test_resume_after_split_and_pause(self):
        page = self.game()
        self.start(page)
        page.locator('#rack [data-v="25"]').click()
        page.locator("#bDeal").click()
        page.locator('#acts [data-a="split"]').click()
        page.wait_for_function("__bj.phase==='player'&&!__bj.busy&&__bj.hands.length===2")
        state = "[__bj.pos,__bj.P.bank,__bj.P.stash,__bj.hands.map(h=>h.cards),__bj.SNAP.ledger.daily]"
        before = page.evaluate(state)
        self.assertEqual(before[1:3], [950, 2345.5])
        page.reload()
        wait_for_game(page)
        page.locator("#hDaily").click()
        page.wait_for_function("__bj.phase==='player'&&!__bj.busy")
        self.assertEqual(page.evaluate(state), before)
        for _ in range(2):
            page.locator('#acts [data-a="stand"]').click()
        page.wait_for_function("__bj.phase==='betting'&&!__bj.busy")
        balance = page.evaluate("[__bj.P.bank,__bj.pos]")
        page.reload()
        wait_for_game(page)
        self.assertEqual(page.evaluate("[__bj.P.bank,__bj.pos]"), balance)
        page.locator("#hPlay").click()
        page.locator("#bMenu").click()
        expect(page.locator("#bBuyMenu")).to_be_disabled()
        page.locator("#bHome").click()
        self.assertEqual(page.evaluate("[__bj.P.bank,__bj.P.stash]"), [2345.5, None])
        page.reload()
        wait_for_game(page)
        page.locator("#hDaily").click()
        self.assertEqual(page.evaluate("[__bj.P.bank,__bj.pos]"), balance)
        self.assertEqual(page.evaluate("__bj.P.train.dly.cur.rounds"), [dict(bet=25, actions=["split","stand","stand"])])

    def test_session_takeover_keeps_the_challenge_stake(self):
        first = self.game()
        self.start(first)
        first.locator('#rack [data-v="25"]').click()
        first.locator("#bDeal").click()
        first.wait_for_function("__bj.phase==='player'&&!__bj.busy")
        first.clock.set_fixed_time("2026-02-01T16:00:00Z")
        second = first.context.new_page()
        second.goto(ORIGIN)
        second.locator("#sessionContinue").click()
        wait_for_game(second)
        second.locator("#hDaily").click()
        second.wait_for_function("__bj.phase==='player'&&!__bj.busy")
        self.assertEqual(second.evaluate("[__bj.P.bank,__bj.P.stash,__bj.pos]"), [975,2345.5,5])
        second.locator('#acts [data-a="stand"]').click()
        second.wait_for_function("__bj.phase==='betting'&&!__bj.busy")
        self.assertEqual(second.evaluate("[__bj.P.bank,__bj.P.stash,__bj.P.train.dly.cur.day]"),
                         [1025,2345.5,"2026-01-31"])
        self.assertEqual(second.evaluate("QC21Save.load().history.length"), 1)

    def test_shared_and_bots_refused(self):
        page = self.game()
        for change, message in [("__bj.NET.on=true", "solo play"), ("__bj.NET.on=false;__bj.P.set.bots=1;__bj.seatBots()", "computer players")]:
            page.evaluate(change)
            page.locator("#hDaily").click()
            expect(page.locator("#toast")).to_contain_text(message)
            self.assertIsNone(page.evaluate("__bj.P.train.dly.cur"))
            self.assertEqual(page.evaluate("__bj.P.bank"), 2345.5)

    def test_old_unfinished_challenge_expires(self):
        page = self.game("2026-03-14")
        self.start(page)
        page.locator("#bMenu").click()
        page.locator("#bHome").click()
        self.assertEqual(page.evaluate("[__bj.P.bank,__bj.P.stash,__bj.P.train.dly.cur.day]"), [2345.5, None, "2026-03-14"])
        # A challenge from yesterday can still be finished and ranked.
        page.clock.set_fixed_time("2026-03-15T16:00:00Z")
        page.locator("#hDaily").click()
        expect(page.locator("#tableGlance b")).to_have_text("Daily · hand 1 of 20")
        page.locator("#bMenu").click()
        page.locator("#bHome").click()
        # Two days later it is too old to rank, so it is dropped and today's challenge is offered.
        page.clock.set_fixed_time("2026-03-17T16:00:00Z")
        page.locator("#hDaily").click()
        expect(page.locator("#toast")).to_contain_text("from Mar 14 expired")
        expect(page.locator("#dailyStart")).to_be_visible()
        self.assertIsNone(page.evaluate("__bj.P.train.dly.cur"))
        self.assertEqual(page.evaluate("[__bj.P.bank,__bj.P.stash]"), [2345.5, None])
        page.locator("#dailyStart").click()
        self.assertEqual(page.evaluate("__bj.P.train.dly.cur.day"), "2026-03-17")
        # An old challenge still open in a saved game is dropped on load and the real bankroll comes back.
        page.clock.set_fixed_time("2026-03-20T16:00:00Z")
        page.reload()
        wait_for_game(page)
        self.assertIsNone(page.evaluate("__bj.P.train.dly.cur"))
        self.assertEqual(page.evaluate("[__bj.P.bank,__bj.P.stash]"), [2345.5, None])

    def test_legacy_and_damaged_saves(self):
        page = self.game()
        edit_saved_game(page, """s=>{s.profile.train.dly={n:8,last:'2026-01-29',best:7,streak:4,flawless:1,
            days:{'2026-01-29':{net:20,ok:8,dec:12,hands:20},broken:null},friends:[null,{},'ABCDEF','ABCDEF'],
            cur:{day:'2026-01-31',rounds:[null]},queue:[false,[]],id:{}}}""")
        page.reload()
        wait_for_game(page)
        repaired = page.evaluate("__bj.P.train.dly")
        self.assertEqual([repaired[k] for k in ("n","last","best","streak","flawless")], [8,"2026-01-29",7,4,1])
        self.assertEqual(repaired["days"]["2026-01-29"]["ok"], 8)
        self.assertEqual(repaired["friends"], ["ABCDEF"])
        self.assertIsNone(repaired["cur"])
        page.reload()
        wait_for_game(page)
        self.assertEqual(page.evaluate("__bj.P.train.dly"), repaired)

    def test_broke_midnight_streak_reconnect_and_friends(self):
        page = self.game("2026-03-14", 320, 568)
        edit_saved_game(page, """s=>{s.profile.set.dailyName=false;
            s.profile.train.dly={n:4,last:'2026-03-12',streak:4,best:4}}""")
        page.reload()
        wait_for_game(page)
        self.start(page)
        for i in range(2):
            if i:
                page.clock.set_fixed_time("2026-03-15T05:00:00Z")
            page.locator('#rack [data-v="500"]').click()
            page.locator("#bDeal").click()
            page.locator('#acts [data-a="stand"]').click()
            page.wait_for_function("__bj.phase==='betting'&&!__bj.busy")
        expect(page.locator("#dailyRank")).to_contain_text("back online")
        expect(page.locator("#dailyBody")).to_contain_text("Your free miss kept your 5-day streak.")
        self.assertTrue(page.evaluate("dailyBody.scrollWidth<=dailyBody.clientWidth"))
        self.assertEqual(page.evaluate("[__bj.P.bank,__bj.P.stash,__bj.P.train.dly.queue.length]"), [2345.5,None,1])
        self.assertEqual(page.evaluate("__bj.P.train.dly.days['2026-03-14'].chips"), 0)
        sent = []

        def service(route):
            req = route.request
            headers = {"Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"content-type, authorization",
                       "Access-Control-Allow-Methods":"GET, POST, OPTIONS"}
            if req.method == "OPTIONS":
                return route.fulfill(status=204, headers=headers)
            if req.url.endswith("/session"):
                return route.fulfill(json=dict(token="test", expiresAt=2**51), headers=headers)
            if req.url.endswith("/score"):
                sent.append(req.post_data_json)
                return route.fulfill(json=dict(rank=2, of=2, chips=0, code="K7M2Q9"), headers=headers)
            entry = dict(rank=1, name="<img src=x>", chips=1500)
            route.fulfill(json=dict(day="2026-03-14",code="K7M2Q9",of=2,top=[entry],me=dict(rank=2,chips=0),
                                    friends=[dict(code="ABCDEF",**entry)] if "ABCDEF" in req.url else []), headers=headers)

        page.route("https://*.workers.dev/**", service)
        page.evaluate("dispatchEvent(new Event('online'))")
        expect(page.locator("#dailyRank")).to_have_text("#2 of 2")
        self.assertEqual(len(sent), 1)
        self.assertEqual(sent[0]["name"], "Player")
        self.assertEqual(sent[0]["day"], "2026-03-14")
        self.assertEqual(page.evaluate("QC21Save.load().profile.train.dly.queue"), [])
        expect(page.locator("#dailyCode")).to_have_text("K7M2Q9")
        self.assertEqual(page.evaluate("QC21Save.load().profile.train.dly.code"), "K7M2Q9")
        page.locator("#dailyFriend").fill("k7m2q9")
        page.locator("#dailyAdd button").click()
        expect(page.locator("#toast")).to_contain_text("six-character code")
        page.locator("#dailyFriend").fill("abcdef")
        page.locator("#dailyAdd button").click()
        expect(page.locator("#dailyFriends")).to_contain_text("<img src=x>")
        expect(page.locator("#dailyBody img")).to_have_count(0)
        page.locator("#dailyShare").click()
        self.assertIn("$0 (-$1,000) · #2 of 2", page.evaluate("shared"))

    def test_layout_and_privacy(self):
        page = self.game()
        for w,h in [(320,568),(390,844),(768,1024),(1280,800)]:
            page.set_viewport_size(dict(width=w,height=h))
            expect(page.locator("#hDaily")).to_be_in_viewport(ratio=.99)
            page.locator("#hDaily").click()
            self.assertTrue(page.evaluate("""()=>document.documentElement.scrollWidth<=innerWidth &&
                dailyBody.scrollWidth<=dailyBody.clientWidth && [...dailyBody.querySelectorAll('button')].every(b=>b.offsetHeight>=44)"""))
            page.keyboard.press("Escape")
            expect(page.locator("#hDaily")).to_be_focused()
        page.locator("#hSettings").click()
        expect(page.locator("#oDailyName")).to_be_checked()
        page.locator("#oDailyName").uncheck()
        page.reload()
        wait_for_game(page)
        self.assertFalse(page.evaluate("__bj.P.set.dailyName"))
