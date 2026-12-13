"""Casino Maker coverage: one editor, independent modes and durable local designs."""
import unittest

from playwright.sync_api import expect, sync_playwright
from test_table import ORIGIN, serve_checkout, table_tap


class TableStudioTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        cls.browser = playwright.webkit.launch()
        cls.addClassCleanup(cls.browser.close)

    def open(self, width=440, height=956, profile=None, mode="cinematic"):
        context = self.browser.new_context(
            viewport={"width": width, "height": height},
            is_mobile=True, has_touch=True, reduced_motion="reduce"
        )
        self.addCleanup(context.close)
        context.route("**/*", serve_checkout)
        if profile:
            context.add_init_script(
                "if (!localStorage.getItem('bj-cincy')) localStorage.setItem('bj-cincy', JSON.stringify(" + profile + "))"
            )
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(ORIGIN)
        expect(page.locator("#hStudio")).to_be_visible()
        page.locator("#hStudio").click()
        expect(page.locator("#m-look")).to_be_visible()
        expect(page.locator("#casinoMakerChoose")).to_be_visible()
        expect(page.locator("#casinoMakerEditor")).to_be_hidden()
        self.choose_mode(page, mode)
        self.addCleanup(lambda: self.assertEqual(errors, []))
        return page

    def choose_mode(self, page, mode):
        if page.locator("#casinoMakerEditor").is_visible():
            page.locator("#casinoMakerBack").click()
        page.locator(f'[data-maker-view="{mode}"]').click()
        expect(page.locator("#casinoMakerEditor")).to_be_visible()
        self.assertEqual(page.evaluate("__bj.P.set.tableView"), mode)

    def look(self, page):
        return page.evaluate("__bj.P.set.look")

    def test_home_studio_presets_apply_to_game_and_preview(self):
        page = self.open()
        expect(page.locator("[data-studio-preset]:visible")).to_have_count(11)
        page.locator('[data-studio-preset="aurora"]').click()
        expect(page.locator('[data-studio-preset="aurora"]')).to_have_attribute("aria-pressed", "true")
        expect(page.locator("#studioActive")).to_have_text("Grand Casino · Neon Mirage")
        for selector in ("html", "#studioDemo"):
            expect(page.locator(selector)).to_have_attribute("data-studio-felt", "hex")
            expect(page.locator(selector)).to_have_attribute("data-studio-chips", "neon")
            expect(page.locator(selector)).to_have_attribute("data-deck", "modern")
        expect(page.locator("#studioDemo .studio-chip")).to_have_count(6)
        page.locator("#studioDone").click()
        expect(page.locator("#hStudioCurrent")).to_contain_text("Grand Casino")
        page.locator("#hPlay").click()
        table_tap(page, '#rack [data-v="25"]')
        self.assertEqual(page.evaluate("__bj.bets.main"), 25)
        page.reload()
        expect(page.locator("html")).to_have_attribute("data-studio-chips", "neon")
        self.assertEqual(self.look(page)["theme"], "aurora")

    def test_named_design_restores_independent_colors_and_card_back(self):
        page = self.open()
        page.locator('[data-studio-preset="royal"]').click()
        page.locator('[data-studio-jump="studioSurface"]').click()
        page.locator('[data-studio="railMaterial"]').select_option("carbon")
        page.locator('[data-studio="rail"]').fill("#263d55")
        page.locator('[data-studio-jump="studioChips"]').click()
        page.locator('[data-studio-den="25"]').fill("#1287c2")
        page.locator('[data-studio-jump="studioCards"]').click()
        page.locator('#swDeck [data-v="worn"]').click()
        page.locator('#swBack [data-v="blue"]').click()
        page.locator('[data-studio="cardEdge"]').select_option("gold")
        page.locator('[data-studio-jump="studioDetails"]').click()
        page.locator("#oName").fill("My signature")
        page.locator('[data-studio-jump="studioLibrary"]').click()
        page.locator("#studioSaveName").fill("My table")
        page.locator("#studioSave").click()
        expect(page.locator("#studioStatus")).to_have_text("Saved My table")
        expected = self.look(page)
        page.locator("#bClassic").click()
        self.assertEqual(self.look(page)["theme"], "classic")
        page.reload()
        page.locator("#hStudio").click()
        self.choose_mode(page, "cinematic")
        page.locator('[data-studio-jump="studioLibrary"]').click()
        page.get_by_role("button", name="Use My table", exact=True).click()
        self.assertEqual(self.look(page), expected)
        self.assertEqual(page.evaluate("__bj.P.set.name"), "My signature")
        expect(page.locator("#studioPrintName")).to_have_text("MY SIGNATURE")
        page.get_by_role("button", name="Delete My table", exact=True).click()
        expect(page.locator("#studioSaved .studio-saved-item")).to_have_count(0)
        self.assertEqual(page.evaluate("__bj.P.set.studioLooks"), [])

    def test_legacy_designs_remain_available_in_both_modes(self):
        page = self.open(mode="classic", profile="""{"bank":1000,"set":{
            "tableView":"classic","look":{"felt":"#12456a","back":"green"},
            "studioLooks":[{"name":"Legacy lounge","title":"Old room",
                "look":{"felt":"#635a11","deck":"worn","back":"blue"}}]
        }}""")
        for mode in ("classic", "cinematic"):
            if mode == "cinematic":
                self.choose_mode(page, mode)
            page.locator('[data-studio-jump="studioLibrary"]').click()
            page.get_by_role("button", name="Use Legacy lounge", exact=True).click()
            self.assertEqual(page.evaluate("__bj.P.set.tableView"), mode)
            self.assertEqual(self.look(page)["felt"], "#635a11")
            self.assertEqual(self.look(page)["back"], "blue")
            self.assertEqual(page.evaluate("__bj.P.set.name"), "Old room")
        page.reload()
        page.locator("#hStudio").click()
        self.choose_mode(page, "classic")
        page.locator('[data-studio-jump="studioLibrary"]').click()
        expect(page.get_by_role("button", name="Use Legacy lounge", exact=True)).to_be_visible()
        self.assertEqual(len(page.evaluate("__bj.P.set.studioLooks")), 1)

    def test_saved_names_are_independent_between_2d_and_3d(self):
        page = self.open(mode="classic")
        for mode, back in (("classic", "blue"), ("cinematic", "green")):
            if mode == "cinematic":
                self.choose_mode(page, mode)
            page.locator('[data-studio-jump="studioCards"]').click()
            page.locator(f'#swBack [data-v="{back}"]').click()
            page.locator('[data-studio-jump="studioLibrary"]').click()
            page.locator("#studioSaveName").fill("Favorite")
            page.locator("#studioSave").click()
            expect(page.locator("#studioStatus")).to_have_text("Saved Favorite")
        page.reload()
        page.locator("#hStudio").click()
        for mode, back in (("classic", "blue"), ("cinematic", "green")):
            self.choose_mode(page, mode)
            page.locator('[data-studio-jump="studioLibrary"]').click()
            use = page.get_by_role("button", name="Use Favorite", exact=True)
            expect(use).to_have_count(1)
            use.click()
            self.assertEqual(self.look(page)["back"], back)
            self.assertEqual(page.evaluate("__bj.P.set.tableView"), mode)

    def test_old_profile_and_bad_appearance_values_are_safe(self):
        page = self.open(profile="""{"bank":1000,"set":{"look":{
            "felt":"#FFFFFF","rail":"#222222","trim":"#000000",
            "deck":"classic","back":"blue","intensity":999,"texture":"not-a-texture",
            "chipColors":{"25":"invalid"}
        }}}""")
        look = self.look(page)
        self.assertEqual(look["felt"], "#ffffff")
        self.assertEqual(look["texture"], "baize")
        self.assertEqual(look["intensity"], 100)
        self.assertEqual(look["back"], "blue")
        self.assertEqual(look["chipColors"]["25"], "#1f7a3a")
        self.assertNotEqual(page.evaluate("document.documentElement.style.getPropertyValue('--studio-felt-safe')"), "#ffffff")
        self.assertNotEqual(page.evaluate("getComputedStyle(document.querySelector('#app'), '::after').backgroundImage"), "none")

    def test_surprise_and_reset_preserve_game_state(self):
        page = self.open()
        before = page.evaluate("({bank:__bj.P.bank, bets:{...__bj.bets}, pos:__bj.pos, stats:JSON.stringify(__bj.P.stats)})")
        page.locator("#bSurprise").click()
        self.assertNotEqual(self.look(page)["theme"], "classic")
        page.locator("#bClassic").click()
        self.assertEqual(self.look(page)["theme"], "classic")
        after = page.evaluate("({bank:__bj.P.bank, bets:{...__bj.bets}, pos:__bj.pos, stats:JSON.stringify(__bj.P.stats)})")
        self.assertEqual(before, after)

    def test_portrait_and_landscape_keep_preview_and_done_on_screen(self):
        for width, height in [(320, 568), (440, 956), (956, 440)]:
            with self.subTest(width=width, height=height):
                page = self.open(width, height)
                for selector in ("#studioDemo", "#studioDone"):
                    box = page.locator(selector).bounding_box()
                    self.assertIsNotNone(box)
                    self.assertGreater(box["width"], 0)
                    self.assertGreater(box["height"], 0)
                    self.assertGreaterEqual(box["x"], -1)
                    self.assertGreaterEqual(box["y"], -1)
                    self.assertLessEqual(box["x"] + box["width"], width + 1)
                    self.assertLessEqual(box["y"] + box["height"], height + 1)
                page.locator('[data-studio-jump="studioLibrary"]').click()
                expect(page.locator("#studioSave")).to_be_in_viewport()
                page.locator("#studioDone").click()
                expect(page.locator("#hStudio")).to_be_visible()
