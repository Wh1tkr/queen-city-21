"""Club levels through real game controls and the atomic saved game.

Fixtures seed only saved Club points or the upcoming cards in the saved shoe.
No production Club, award, save or settlement function is called by the tests.
"""
import os
import unittest

from playwright.sync_api import expect, sync_playwright

from test_journey_integration import JourneyFixture, launch_browser, saved_game
from test_table import edit_saved_game


def club(xp, shown=None):
    return {"v": 1, "xp": xp, "ids": [], "seen": {}, "shown": shown or 1}


class ClubTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        engine = os.environ.get("QC21_SESSION_BROWSER", os.environ.get("QC21_JOURNEY_BROWSER", "webkit"))
        cls.browser = launch_browser(playwright, engine)
        cls.addClassCleanup(cls.browser.close)

    def fixture(self, **kwargs):
        fixture = JourneyFixture(self.browser, **kwargs)
        self.addCleanup(fixture.close)
        self.addCleanup(lambda: self.assertEqual((fixture.errors, fixture.asset_errors), ([], [])))
        return fixture

    def test_home_badge_fits_and_locked_items_stay_locked(self):
        fixture = self.fixture(profile={"set": {"look": {"deck": "four", "back": "koi", "chipStyle": "pearl"}}})
        page = fixture.page()
        fixture.ready(page)
        for w, h in [(320, 568), (390, 844), (844, 390), (768, 1024), (1366, 768)]:
            page.set_viewport_size({"width": w, "height": h})
            page.wait_for_timeout(200)
            for selector in ["#hClub", "#hSettings", "#hBalance summary"]:
                expect(page.locator(selector)).to_be_in_viewport(ratio=0.99)
        # A saved look that names locked Club content falls back to the defaults.
        look = page.evaluate("__bj.P.set.look")
        self.assertEqual((look["deck"], look["back"], look["chipStyle"]), ("classic", "red", "photo"))
        expect(page.locator("#hClubLv")).to_have_text("1")
        page.locator("#hClub").click()
        expect(page.locator("#m-club")).to_be_visible()
        expect(page.locator("#clubRoot .club-head b")).to_contain_text("Club level 1")
        expect(page.locator("#clubRoot .club-list li")).to_have_count(22)
        expect(page.locator("#clubRoot .club-list li.on")).to_have_count(0)
        page.locator('#clubRoot [data-club-kind="frame"][data-club-id="bronze"]').click(force=True)
        expect(page.locator("#toast")).to_contain_text("Club level 2")
        self.assertEqual(page.evaluate("__bj.P.set.frame"), "")
        page.locator("#m-club [data-close]").click()
        JourneyFixture.open_maker(page, "classic")
        page.locator('[data-studio-jump="studioCards"]').click()
        page.locator('#swDeck [data-v="four"]').click(force=True)
        expect(page.locator("#toast")).to_contain_text("Club level 5")
        self.assertEqual(page.evaluate("document.documentElement.dataset.deck"), "classic")
        self.assertEqual(page.evaluate("""() => [...document.querySelector('[data-studio=chipStyle]').options]
            .filter(o => o.disabled).map(o => o.value)"""), ["deco", "pearl"])

    def test_round_points_count_once_and_level_up_is_told_once(self):
        fixture = self.fixture()
        page = fixture.page()
        fixture.ready(page)
        edit_saved_game(page, "(saved, club) => { saved.profile.club = club }", club(95))
        page.reload()
        fixture.prepare_shoe(page)
        fixture.deal(page)
        fixture.stand(page)
        expect(page.locator("#toast")).to_contain_text("Club level 2")
        expect(page.locator("#toast")).to_contain_text("Bronze ring")
        saved = saved_game(page)
        points = saved["profile"]["club"]["xp"]
        self.assertIn(points, (105, 110))  # 10 a round, plus 5 when every decision matched the book
        self.assertEqual(saved["profile"]["club"]["ids"], [saved["history"][0]["id"]])
        self.assertEqual(saved["profile"]["club"]["shown"], 2)
        fixture.next_hand(page)
        page.reload()
        fixture.ready(page)
        self.assertEqual(saved_game(page)["profile"]["club"]["xp"], points)
        expect(page.locator("#hClubLv")).to_have_text("2")
        expect(page.locator("#hClub")).to_have_class(__import__("re").compile("club-has-new"))
        page.locator("#hClub").click()
        expect(page.locator("#hClub")).not_to_have_class(__import__("re").compile("club-has-new"))

    def test_unlocked_content_applies_everywhere(self):
        fixture = self.fixture()
        page = fixture.page()
        fixture.ready(page)
        edit_saved_game(page, "(saved, club) => { saved.profile.club = club }", club(10450, 20))
        page.reload()
        fixture.ready(page)
        expect(page.locator("#hClubLv")).to_have_text("20")
        page.locator("#hClub").click()
        page.locator('#clubRoot [data-club-kind="frame"][data-club-id="gold"]').click()
        page.locator('#clubRoot [data-club-kind="dealer"][data-club-id="tuxedo"]').click()
        self.assertEqual(page.evaluate("[__bj.P.set.frame, __bj.P.set.dealerLook]"), ["gold", "tuxedo"])
        expect(page.locator("#clubRoot .club-head .club-av")).to_have_attribute("data-frame", "gold")
        page.locator("#m-club [data-close]").click()
        JourneyFixture.open_maker(page, "classic")
        page.locator('[data-studio-jump="studioCards"]').click()
        page.locator('#swDeck [data-v="four"]').click()
        page.locator('#swBack [data-v="koi"]').click()
        page.locator('[data-studio-jump="studioChips"]').click()
        page.locator("[data-studio=chipStyle]").select_option("deco")
        look = page.evaluate("__bj.P.set.look")
        self.assertEqual((look["deck"], look["back"], look["chipStyle"]), ("four", "koi", "deco"))
        self.assertEqual(saved_game(page)["profile"]["set"]["look"]["deck"], "four")
        page.locator("#m-look [data-close]").first.click()
        fixture.prepare_shoe(page, ["TC", "9D", "KH", "9C"])
        fixture.deal(page)
        fill = page.evaluate("""() => {
            const card = [...document.querySelectorAll('#seats .card')].find(c => c.dataset.suit === '♣');
            return getComputedStyle(card.querySelector('.front svg')).fill;
        }""")
        self.assertEqual(fill, "rgb(28, 122, 62)")
        back = page.evaluate("document.querySelector('#dhand .card.down .back img')?.getAttribute('src')")
        self.assertEqual(back, "cards/back-koi.webp")
        fixture.stand(page)
        fixture.next_hand(page)
        page.locator("#bMenu").click()
        page.locator("#bTrain").click()
        expect(page.locator("#tBody .tdealer .club-dealer img").first).to_have_attribute("src", "img/club/dealer-tuxedo.webp")


if __name__ == "__main__":
    unittest.main()
