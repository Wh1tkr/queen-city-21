import unittest

from playwright.sync_api import expect, sync_playwright

from test_table import ORIGIN, edit_saved_game, serve_checkout, table_settled, table_tap


class PortraitViewportTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        cls.browser = playwright.webkit.launch()
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        context = self.browser.new_context(
            viewport={"width": 440, "height": 956}, is_mobile=True, has_touch=True
        )
        self.addCleanup(context.close)
        context.route("**/*", serve_checkout)
        # Model Safari's small toolbar viewport and nonzero iPhone safe insets.
        # The independent visual viewport can expand, shrink, or pan.
        context.add_init_script("""
            window.__ins = [62, 0, 34, 0];
            window.testView = {height: 894, top: 0};
            Object.defineProperty(window, 'innerHeight', {get: () => 894});
            Object.defineProperty(screen, 'availHeight', {get: () => 894});
            Object.defineProperty(visualViewport, 'height', {get: () => testView.height});
            Object.defineProperty(visualViewport, 'offsetTop', {get: () => testView.top});
        """)
        self.page = context.new_page()
        self.page.goto(ORIGIN)
        self.page.locator("#hPlay").tap()

    def set_view(self, height, top=0, event="resize"):
        self.page.evaluate("""([height, top, event]) => {
            Object.assign(testView, {height, top});
            visualViewport.dispatchEvent(new Event(event));
        }""", [height, top, event])

    def assert_fits(self, bottom, buttons):
        geometry = self.page.evaluate("""(selector) => {
            const app = document.querySelector('#app').getBoundingClientRect();
            const controls = [...document.querySelectorAll(selector)].map(el => {
                const rect = el.getBoundingClientRect();
                const hit = document.elementFromPoint(rect.x + rect.width/2, rect.y + rect.height/2);
                return {bottom: rect.bottom, top: rect.top, reachable: el.contains(hit)};
            });
            return {bottom: app.bottom, controls};
        }""", buttons)
        self.assertAlmostEqual(geometry["bottom"], bottom, delta=1)
        self.assertTrue(geometry["controls"])
        for control in geometry["controls"]:
            self.assertTrue(control["reachable"], control)
            self.assertGreater(control["top"], 62)
            self.assertLessEqual(control["bottom"], bottom - 34)

    def test_toolbar_height_changes(self):
        self.assert_fits(894, "#bDeal")
        self.set_view(956)
        self.assert_fits(956, "#bDeal")
        self.set_view(812)
        self.assert_fits(812, "#bDeal")

        # Exercise the larger two-row action group through a real dealt hand.
        table_tap(self.page, '#rack [data-v="25"]')
        edit_saved_game(self.page, """({table}) => {
            const cards = table.shoe.match(/../g);
            ['8S', '9D', '8H', '7C'].forEach((card, i) => {
                const pos = table.pos + i, from = cards.indexOf(card, pos);
                [cards[pos], cards[from]] = [cards[from], cards[pos]];
            });
            table.shoe = cards.join('');
        }""")
        self.page.reload()
        self.page.locator("#hPlay").tap()
        table_settled(self.page)
        self.page.locator("#bDeal").tap()
        expect(self.page.locator('#acts [data-a="hit"]')).to_be_visible()
        self.set_view(956)
        self.assert_fits(956, "#acts button")
        self.set_view(762)
        self.assert_fits(762, "#acts button")
        self.page.locator('#acts [data-a="stand"]').tap()

    def test_standalone_status_bar_mismatch_and_keyboard(self):
        self.page.evaluate("Object.defineProperty(navigator, 'standalone', {get: () => true})")
        self.set_view(894)
        self.assert_fits(956, "#bDeal")
        self.set_view(612)
        self.assert_fits(612, "#bDeal")
        self.set_view(894)
        self.assert_fits(956, "#bDeal")

    def test_home_screen_with_both_viewports_short_after_a_round(self):
        self.page.evaluate("""() => {
            Object.defineProperty(navigator, 'standalone', {get: () => true});
            document.querySelector('#sa').style.height = '894px';
            const season = document.querySelector('#oXmas');
            season.checked = true;
            season.dispatchEvent(new Event('change'));
        }""")
        self.set_view(894)
        self.assert_fits(956, "#bDeal")
        table_tap(self.page, '#rack [data-v="25"]')
        self.page.locator('#bDeal').tap()
        # A natural may settle immediately. Take each offered decision until bets reopen.
        for _ in range(3):
            choice = self.page.locator('#bInsN:visible, [data-a="stand"]:visible, #bDeal:visible').first
            choice.wait_for(state="visible")
            if choice.get_attribute("id") == "bDeal":
                break
            choice.tap()
        self.page.wait_for_function("__bj.phase === 'betting' && !__bj.busy", timeout=20000)
        expect(self.page.locator('#roundResult')).to_be_hidden()
        self.assert_fits(956, "#bDeal")
        self.set_view(612)
        self.assert_fits(612, "#bDeal")

    def test_browser_resize_uses_the_real_window(self):
        page = self.browser.new_page(
            viewport={"width": 440, "height": 956}, is_mobile=True, has_touch=True
        )
        self.addCleanup(page.close)
        page.route("**/*", serve_checkout)
        page.add_init_script("window.__ins = [62, 0, 34, 0]")
        page.goto(ORIGIN)
        page.locator("#hPlay").tap()
        self.page = page
        for height in [894, 956, 762, 956]:
            page.set_viewport_size({"width": 440, "height": height})
            page.wait_for_function("h => document.querySelector('#app').offsetHeight === h", arg=height)
            self.assert_fits(height, "#bDeal")

    def test_dealer_tray_and_sprigs_clear_shoe_labels(self):
        for width, height in [(320, 568), (440, 956)]:
            page = self.browser.new_page(
                viewport={"width": width, "height": height}, is_mobile=True, has_touch=True
            )
            self.addCleanup(page.close)
            page.route("**/*", serve_checkout)
            insets = [20, 0, 0, 0] if width == 320 else [62, 0, 34, 0]
            page.add_init_script(f"window.__ins = {insets}")
            page.goto(ORIGIN)
            page.locator("#hPlay").tap()
            table_tap(page, '#rack [data-v="25"]')
            edit_saved_game(page, """({table}) => {
                table.discN = table.pos = 133;
                const cards = table.shoe.match(/../g);
                ['5H', '6D', 'JS', '2C'].forEach((card, offset) => {
                    const pos = table.pos + offset, from = cards.indexOf(card, pos);
                    [cards[pos], cards[from]] = [cards[from], cards[pos]];
                });
                table.shoe = cards.join('');
            }""")
            page.reload()
            page.locator("#hPlay").tap()
            table_settled(page)
            expect(page.locator("#discTxt")).to_contain_text("133")
            for phase in ['betting', 'player']:
                if phase == 'player':
                    page.locator("#bDeal").tap()
                    # Full-motion dealing paints every card through the software renderer on CI
                    # runners: four cards measured 5.7 s in cloud Chromium against 5 s by default.
                    expect(page.locator('#acts [data-a="stand"]')).to_be_visible(timeout=20000)
                for holiday in [False, True]:
                    with self.subTest(width=width, phase=phase, holiday=holiday):
                        conflicts = page.evaluate("""holiday => {
                            document.documentElement.classList.toggle('xmas', holiday);
                            const tray = document.querySelector('#tray');
                            const pieces = [tray.querySelector('.tray-photo').getBoundingClientRect()];
                            for (const pseudo of ['::before', '::after']) {
                                const style = getComputedStyle(tray, pseudo);
                                if (style.content === 'none' || style.display === 'none') continue;
                                // Measure each absolutely positioned decorative sprite in its
                                // actual containing block, including any scaling on the table.
                                const probe = document.createElement('i');
                                for (const key of ['position', 'top', 'right', 'bottom', 'left', 'width', 'height'])
                                    probe.style[key] = style[key];
                                tray.append(probe);
                                pieces.push(probe.getBoundingClientRect());
                                probe.remove();
                            }
                            const conflicts = [];
                            for (const id of ['discTxt', 'shoeTxt']) {
                                const label = document.getElementById(id);
                                const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
                                for (let node; (node = walker.nextNode());) {
                                    const range = document.createRange();
                                    range.selectNodeContents(node);
                                    for (const line of range.getClientRects()) {
                                        if (pieces.some(piece => line.left < piece.right &&
                                            line.right > piece.left && line.top < piece.bottom &&
                                            line.bottom > piece.top)) conflicts.push(label.textContent);
                                    }
                                }
                            }
                            return conflicts;
                        }""", holiday)
                        self.assertEqual(conflicts, [])

    def test_panned_visual_viewport_tracks_both_edges(self):
        self.set_view(815, top=79)
        self.assert_fits(894, "#bDeal")
        self.set_view(815, top=106, event="scroll")
        self.assert_fits(921, "#bDeal")
        nav = self.page.locator("#bMenu").bounding_box()
        self.assertGreaterEqual(nav["y"], 106)


if __name__ == "__main__":
    unittest.main()
