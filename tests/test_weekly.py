"""Weekly challenge: a goal that counts real rounds and finished Daily Challenges, and pays Club points once."""
import os
import unittest

from playwright.sync_api import expect, sync_playwright
from test_daily import FAST, PLAY
from test_table import ORIGIN, edit_saved_game, serve_checkout, wait_for_game


class WeeklyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = getattr(pw, os.getenv("QC21_SESSION_BROWSER", "webkit")).launch()
        cls.addClassCleanup(cls.browser.close)

    def game(self, day):
        context = self.browser.new_context(viewport=dict(width=390, height=844), service_workers="block",
                                           reduced_motion="reduce", timezone_id="America/New_York")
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

    def seed(self, page, weekly=None, days=None):
        edit_saved_game(page, """(saved, arg) => {
            const t = saved.profile.train;
            if (arg.weekly) t.wkly = arg.weekly;
            if (arg.days) Object.assign(t.dly.days, arg.days);
        }""", dict(weekly=weekly, days=days))
        page.reload()
        wait_for_game(page)

    def test_round_goal_pays_club_points_once(self):
        # Week of Dec 14 2026: "Play 50 rounds".
        page = self.game("2026-12-17")
        self.assertEqual(page.evaluate("__bj.P.train.wkly.week"), "2026-12-14")
        expect(page.locator("#hWeeklySub")).to_contain_text("Play 50 rounds · 0 of 50")
        self.seed(page, weekly=dict(week="2026-12-14", n=49, run=0, done=False, won=0, ids=[]))
        expect(page.locator("#hWeeklySub")).to_contain_text("49 of 50")
        xp = page.evaluate("__bj.P.club.xp")
        page.locator("#hPlay").click()
        page.locator('#rack [data-v="25"]').click()
        page.locator('#rack [data-v="25"]').click()
        page.locator("#bDeal").click()
        # Python-side polling: page-side waits can stall while the table animates in a busy runner.
        for _ in range(600):
            state = page.evaluate("[__bj.phase, __bj.busy, __bj.P.train.wkly.done]")
            if state[2]:
                break
            if not state[1] and state[0] == "insurance":
                page.locator("#bInsN").click()
            elif not state[1] and state[0] == "ez":
                page.locator("#ezNo").click()
            elif not state[1] and state[0] == "player":
                page.locator('#acts [data-a="stand"]').click()
            page.wait_for_timeout(100)
        self.assertTrue(page.evaluate("__bj.P.train.wkly.done"), state)
        expect(page.locator("#toast")).to_contain_text("Weekly goal done: Play 50 rounds.")
        saved = page.evaluate("QC21Save.load().profile")
        self.assertEqual([saved["train"]["wkly"][k] for k in ("n", "done", "won")], [50, True, 1])
        # Round 10 points (+5 if by the book) plus the 250-point goal.
        self.assertGreaterEqual(saved["club"]["xp"] - xp, 260)
        self.assertEqual(saved["club"]["seen"]["weekly"], 1)
        page.reload()
        wait_for_game(page)
        self.assertEqual(page.evaluate("[__bj.P.train.wkly.won, __bj.P.club.seen.weekly]"), [1, 1])
        expect(page.locator("#hWeeklySub")).to_contain_text("Goal done: Play 50 rounds")
        self.assertIn("weekly1", page.evaluate("Object.keys(__bj.P.train.badges)"))

    def test_daily_goal_sheet_and_new_week(self):
        # Week of Dec 21 2026: "Finish 4 Daily Challenges".
        page = self.game("2026-12-24")
        row = lambda chips: dict(chips=chips, net=chips - 1000, ok=5, dec=5, hands=20, won=8, lost=10, push=2,
                                 results=["win"] * 20, streak=1)
        self.seed(page, days={"2026-12-20": row(5000), "2026-12-21": row(1300), "2026-12-22": row(900), "2026-12-23": row(1100)})
        expect(page.locator("#hWeeklySub")).to_contain_text("Finish 4 Daily Challenges · 3 of 4 · 4 days left")
        page.locator("#hWeekly").click()
        body = page.locator("#weeklyBody")
        expect(body).to_contain_text("Week of Dec 21")
        # Sunday Dec 20 belongs to last week: +300 -100 +100 only.
        expect(body.locator(".dailyTotal")).to_contain_text("+$300")
        expect(body.locator(".dailyTotal")).to_contain_text("3 of 7 days played")
        expect(page.locator("#weeklyRank")).to_contain_text("back online")
        page.locator("#weeklyToDaily").click()
        expect(page.locator("#dailyStart")).to_be_visible()
        page.locator("#dailyStart").click()
        page.evaluate(PLAY, dict(seed=1, random=False))
        expect(page.locator("#toast")).to_contain_text("Weekly goal done: Finish 4 Daily Challenges.")
        self.assertEqual(page.evaluate("[__bj.P.train.wkly.done,__bj.P.train.wkly.won]"), [True, 1])
        # Next Monday: a new goal from zero, and a line about last week.
        page.clock.set_fixed_time("2026-12-28T16:00:00Z")
        page.reload()
        wait_for_game(page)
        expect(page.locator("#hWeeklySub")).to_contain_text("Win 3 doubled hands · 0 of 3 · 7 days left")
        page.locator("#hWeekly").click()
        expect(page.locator("#weeklyBody")).to_contain_text("Last week: Finish 4 Daily Challenges · done")
        expect(page.locator("#weeklyBody .dailyTotal")).to_contain_text("No score yet")


if __name__ == "__main__":
    unittest.main()
