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

    def open(self, width=440, height=956, profile=None, mode="cinematic", mobile=True):
        context = self.browser.new_context(
            viewport={"width": width, "height": height},
            is_mobile=mobile, has_touch=True, reduced_motion="reduce"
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
        if mode == "cinematic":
            page.wait_for_function("['ready', 'fallback'].includes(document.querySelector('#tableScene').dataset.scene)")

    def look(self, page):
        return page.evaluate("__bj.P.set.look")

    def test_home_studio_presets_apply_to_game_and_preview(self):
        page = self.open()
        page.locator('[data-studio-jump="studioThemes"]').click()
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
        page.locator('[data-studio-jump="studioThemes"]').click()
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

    def test_maker_sections_preview_and_done_are_reachable_at_every_layout(self):
        for width, height in [(320, 568), (440, 956), (560, 1000), (596, 1000),
                              (844, 390), (1440, 900), (1920, 1080)]:
            with self.subTest(width=width, height=height):
                page = self.open(width, height, mobile=width < 1000)
                for selector in ("#studioDemo", "#studioDone"):
                    box = page.locator(selector).bounding_box()
                    self.assertIsNotNone(box)
                    self.assertGreater(box["width"], 0)
                    self.assertGreater(box["height"], 0)
                    self.assertGreaterEqual(box["x"], -1)
                    self.assertGreaterEqual(box["y"], -1)
                    self.assertLessEqual(box["x"] + box["width"], width + 1)
                    self.assertLessEqual(box["y"] + box["height"], height + 1)
                preview = page.locator("#studioDemo").bounding_box()
                self.assertGreaterEqual(preview["height"], min(200, height * .30))
                self.assertGreaterEqual(preview["width"], min(320, width * .65))
                for mode, count in (("cinematic", 9), ("classic", 8)):
                    if mode == "classic":
                        self.choose_mode(page, mode)
                    buttons = page.locator('.studio-nav button:visible')
                    expect(buttons).to_have_count(count)
                    for button in buttons.all():
                        metrics = button.evaluate("""el => {
                            const r=el.getBoundingClientRect(), n=el.closest('nav').getBoundingClientRect();
                            const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
                            return {inside:r.x>=n.x-1 && r.right<=n.right+1 && r.y>=0 && r.bottom<=innerHeight,
                                reachable:hit===el || el.contains(hit), height:r.height};
                        }""")
                        self.assertTrue(metrics["inside"], button.text_content())
                        self.assertTrue(metrics["reachable"], button.text_content())
                        self.assertGreaterEqual(metrics["height"], 36)
                    for button in page.locator('.studio-preview-head button:visible').all():
                        visible = button.evaluate("""el => {
                            const r=el.getBoundingClientRect(), n=document.querySelector('.studio-nav').getBoundingClientRect();
                            const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
                            return r.y>=n.bottom-1 && r.bottom<=innerHeight && (hit===el || el.contains(hit));
                        }""")
                        self.assertTrue(visible, button.text_content())
                    expect(page.locator('.studio-section:visible')).to_have_count(1)
                page.locator('[data-studio-jump="studioLibrary"]').click()
                expect(page.locator("#studioSave")).to_be_in_viewport()
                page.locator("#studioDone").click()
                expect(page.locator("#hStudio")).to_be_visible()
                page.context.close()

    def test_each_maker_section_opens_its_options_without_changing_the_game(self):
        page = self.open()
        state = "({bank:__bj.P.bank,bets:{...__bj.bets},pos:__bj.pos,stats:JSON.stringify(__bj.P.stats)})"
        before = page.evaluate(state)
        for button in page.locator('.studio-nav button:visible').all():
            section_id = button.get_attribute('data-studio-jump')
            button.click()
            expect(button).to_have_attribute('aria-pressed', 'true')
            visible = page.locator('.studio-section:visible')
            expect(visible).to_have_count(1)
            expect(visible).to_have_attribute('id', section_id)
            expect(visible.locator(':scope > h3')).to_be_in_viewport()
            expect(page.locator('#studioDone')).to_be_in_viewport()
            if section_id == 'studioWorlds':
                images = page.locator('#studioWorlds .world-art').evaluate_all("""els => Promise.all(els.map(el => {
                    const url=getComputedStyle(el).backgroundImage.match(/url\\(["']?([^"')]+)["']?\\)/)?.[1];
                    return new Promise(resolve => {
                        if(!url)return resolve(false);
                        const image=new Image();image.onload=()=>resolve(image.naturalWidth>0 && image.naturalHeight>0);
                        image.onerror=()=>resolve(false);image.src=url;
                    });
                }))""")
                self.assertEqual(images, [True] * 6, "Every world thumbnail must load")
            if section_id == 'studioCards':
                page.locator('#swBack [data-v="blue"]').click()
                expect(visible).to_have_count(1)
                expect(visible).to_have_attribute('id', 'studioCards')
                normal = page.locator('#studioDemo').bounding_box()
                page.locator('#makerExpand').click()
                expect(page.locator('#makerExpand')).to_have_attribute('aria-expanded', 'true')
                expect(page.locator('#studioControls')).to_be_hidden()
                self.assertGreater(page.locator('#studioDemo').bounding_box()['height'], normal['height'])
                page.keyboard.press('Escape')
                expect(page.locator('#makerExpand')).to_have_attribute('aria-expanded', 'false')
                expect(visible).to_have_count(1)
                expect(visible).to_have_attribute('id', 'studioCards')
                self.assertEqual(self.look(page)['back'], 'blue')
        self.assertEqual(page.evaluate(state), before)
