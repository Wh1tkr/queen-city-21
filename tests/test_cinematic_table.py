"""Playable 3D/fallback table coverage; appearance must never change the shoe or money."""
import json
import re
import unittest

from playwright.sync_api import expect, sync_playwright

from test_table import ORIGIN, serve_checkout


NO_WEBGL = """
const originalContext = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function(kind, ...args) {
    if (/webgl/i.test(kind)) return null;
    return originalContext.call(this, kind, ...args);
};
"""


class CinematicTableTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        cls.browser = playwright.webkit.launch()
        cls.addClassCleanup(cls.browser.close)

    def open(self, width=440, height=956, no_webgl=True, profile=None, insets=None):
        context = self.browser.new_context(
            viewport={"width": width, "height": height}, is_mobile=True,
            has_touch=True, reduced_motion="reduce"
        )
        self.addCleanup(context.close)
        context.route("**/*", serve_checkout)
        if no_webgl:
            context.add_init_script(NO_WEBGL)
        if insets:
            context.add_init_script("window.__ins = " + json.dumps(insets))
        saved = {"bank": 1000, "set": {"sound": False}}
        if profile:
            saved.update(profile)
        context.add_init_script(
            "if (!localStorage.getItem('bj-cincy')) localStorage.setItem('bj-cincy', JSON.stringify(" + json.dumps(saved) + "));"
            "localStorage.setItem('qc21-share-rounds', 'off');"
        )
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(ORIGIN)
        page.locator("#hPlay").click()
        self.addCleanup(lambda: self.assertEqual(errors, []))
        return page

    def studio(self, page):
        page.locator("#bMenu").click()
        page.locator('[data-open="m-look"]').click()
        expect(page.locator("#sceneView")).to_be_visible()

    def game_state(self, page):
        return page.evaluate("""() => ({
            bank: __bj.P.bank, bets: {...__bj.bets}, phase: __bj.phase,
            pos: __bj.pos, stats: JSON.stringify(__bj.P.stats),
            table: localStorage.getItem('bj-cincy-table'),
            history: localStorage.getItem('qc21-history-v1')
        })""")

    def stage_hand(self, page, sequence):
        page.locator('#rack [data-v="25"]').click()
        page.evaluate("""sequence => {
            const table = JSON.parse(localStorage.getItem('bj-cincy-table'));
            const cards = table.shoe.match(/../g);
            sequence.forEach((card, offset) => {
                const to = table.pos + offset, from = cards.indexOf(card, to);
                [cards[to], cards[from]] = [cards[from], cards[to]];
            });
            table.shoe = cards.join('');
            localStorage.setItem('bj-cincy-table', JSON.stringify(table));
        }""", sequence)
        page.reload()
        page.locator("#hPlay").click()

    def assert_reachable(self, page, selector, width, height):
        geometry = page.locator(selector).evaluate_all("""els => els.map(el => {
            const r = el.getBoundingClientRect();
            const hit = document.elementFromPoint(r.x+r.width/2, r.y+r.height/2);
            return {text: el.getAttribute('aria-label') || el.textContent,
                x:r.x, y:r.y, right:r.right, bottom:r.bottom,
                width:r.width, height:r.height, reachable:el.contains(hit)};
        })""")
        self.assertTrue(geometry)
        for box in geometry:
            self.assertTrue(box["reachable"], box)
            self.assertGreater(box["width"], 0, box)
            self.assertGreater(box["height"], 0, box)
            self.assertGreaterEqual(box["x"], -1, box)
            self.assertGreaterEqual(box["y"], -1, box)
            self.assertLessEqual(box["right"], width + 1, box)
            self.assertLessEqual(box["bottom"], height + 1, box)

    def test_no_webgl_still_deals_and_settles_without_losing_money(self):
        page = self.open()
        expect(page.locator("html")).to_have_class(re.compile(r"\bcinematic\b"))
        expect(page.locator("#tableScene")).to_have_attribute("data-scene", "fallback")
        expect(page.locator("html")).not_to_have_class(re.compile(r"\bscene3d\b"))
        self.stage_hand(page, ["TS", "9D", "KH", "9C"])
        page.locator("#bDeal").click()
        page.locator('#acts [data-a="stand"]').click()
        expect(page.locator("#roundResult strong")).to_have_text("You won $25")
        page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
        self.assertEqual(page.evaluate("__bj.P.bank"), 1025)
        page.reload()
        page.locator("#hPlay").click()
        self.assertEqual(page.evaluate("__bj.P.bank"), 1025)
        self.assertEqual(page.evaluate("__bj.P.stats.hands"), 1)

    def test_camera_choice_preserves_active_hand_and_custom_design(self):
        page = self.open()
        self.stage_hand(page, ["8S", "9D", "8H", "7C"])
        page.locator("#bDeal").click()
        expect(page.locator('#acts [data-a="stand"]')).to_be_visible()
        before = self.game_state(page)
        self.studio(page)
        page.locator('[data-studio-preset="noir"]').click()
        appearance = page.evaluate("JSON.stringify(__bj.P.set.look)")
        page.locator("#sceneView").select_option("classic")
        expect(page.locator("html")).not_to_have_class(re.compile(r"\bcinematic\b"))
        page.locator("#sceneView").select_option("cinematic")
        expect(page.locator("html")).to_have_class(re.compile(r"\bcinematic\b"))
        self.assertEqual(self.game_state(page), before)
        self.assertEqual(page.evaluate("JSON.stringify(__bj.P.set.look)"), appearance)
        page.locator("#sceneView").select_option("classic")
        page.locator("#studioDone").click()
        page.reload()
        page.locator("#hPlay").click()
        expect(page.locator("html")).not_to_have_class(re.compile(r"\bcinematic\b"))
        self.assertEqual(page.evaluate("JSON.stringify(__bj.P.set.look)"), appearance)
        self.assertEqual(page.evaluate("__bj.P.bank"), before["bank"])
        self.assertEqual(page.evaluate("__bj.phase"), "player")
        page.locator('#acts [data-a="stand"]').click()

    def test_small_phones_and_landscape_keep_real_game_controls_reachable(self):
        for width, height in [(320, 568), (390, 844), (440, 956), (956, 440)]:
            with self.subTest(width=width, height=height):
                insets = [20, 0, 0, 0] if width == 320 else [62, 0, 34, 0] if width <= 440 else [0, 0, 0, 0]
                page = self.open(width, height, insets=insets)
                self.assert_reachable(page, "#bDeal, #rack button, #seats .spot, #seats .sb", width, height)
                self.stage_hand(page, ["8S", "9D", "8H", "7C", "5S", "6H"])
                page.locator("#bDeal").click()
                expect(page.locator('#acts [data-a="stand"]')).to_be_visible()
                self.assert_reachable(page, "#acts button", width, height)
                for selector in ["#dhand", "#seats .cards"]:
                    box = page.locator(selector).first.bounding_box()
                    self.assertGreater(box["height"], 30)
                    self.assertGreaterEqual(box["y"], 0)
                    self.assertLessEqual(box["y"] + box["height"], height)
                dealer = page.locator("#dhand").bounding_box()
                player = page.locator("#seats .cards").first.bounding_box()
                self.assertLessEqual(dealer["y"] + dealer["height"] + 6, player["y"],
                                     "Dealer and player cards overlap with the phone safe areas")
                table_bottom = page.locator("#table").bounding_box()
                table_bottom = table_bottom["y"] + table_bottom["height"]
                amount = page.locator("#seats .amt").first.bounding_box()
                self.assertLessEqual(amount["y"] + amount["height"], table_bottom + 1,
                                     "The wager amount is clipped by the controls")
                # Turn emphasis must not turn the action buttons into flashing animations.
                flashing = page.locator("#acts button").evaluate_all("""els => els.flatMap(el =>
                    el.getAnimations().filter(a => a.effect.getTiming().iterations === Infinity)
                ).length""")
                self.assertEqual(flashing, 0)
                page.locator('#acts [data-a="split"]').click()
                page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
                self.assert_reachable(page, "#acts button", width, height)
                dealer = page.locator("#dhand").bounding_box()
                for hand in page.locator("#seats .cards").all():
                    box = hand.bounding_box()
                    self.assertLessEqual(dealer["y"] + dealer["height"] + 6, box["y"],
                                         "A split hand overlaps the dealer")

    def test_real_scene_is_noninteractive_and_stops_rendering_at_rest(self):
        page = self.open(no_webgl=False)
        page.wait_for_function("['ready', 'fallback'].includes(document.querySelector('#tableScene').dataset.scene)")
        if page.locator("#tableScene").get_attribute("data-scene") == "fallback":
            self.skipTest("This browser has no usable WebGL context; fallback is covered separately")
        expect(page.locator("#tableScene canvas")).to_have_count(1)
        self.assertTrue(page.evaluate("QC21Scene.ready"))
        self.assertGreater(page.evaluate("QC21Scene.stats.triangles"), 0)
        self.assertEqual(page.locator("#tableScene canvas").evaluate("e => getComputedStyle(e).pointerEvents"), "none")
        expect(page.locator("#tableScene")).to_have_attribute("aria-hidden", "true")
        page.locator('#rack [data-v="25"]').click()
        # After initialization and visibility observers settle, reduced-motion play
        # must not keep a permanent rendering loop alive while nothing changes.
        page.wait_for_timeout(350)
        frames = page.evaluate("QC21Scene.stats.frames")
        page.wait_for_timeout(350)
        self.assertEqual(page.evaluate("QC21Scene.stats.frames"), frames)
        before = self.game_state(page)
        self.studio(page)
        expect(page.locator("#studioDemo > #tableScene canvas")).to_have_count(1)
        expect(page.locator("#studioPreview .studio-preview-head")).to_contain_text("Live 3D table")
        page.locator("#sceneView").select_option("classic")
        expect(page.locator("#tableScene canvas")).to_have_count(0)
        page.locator("#sceneView").select_option("cinematic")
        expect(page.locator("#tableScene")).to_have_attribute("data-scene", "ready")
        expect(page.locator("#tableScene canvas")).to_have_count(1)
        page.locator("#studioDone").click()
        expect(page.locator("#app > #tableScene canvas")).to_have_count(1)
        self.assertEqual(self.game_state(page), before)

    def test_christmas_lights_follow_the_world_in_any_month(self):
        page = self.open(profile={"set": {"sound": False, "xmas": True}})
        lights = page.locator("#app > .holiday-lights")
        for date in ("2026-07-15T12:00:00Z", "2026-12-15T12:00:00Z"):
            page.clock.set_fixed_time(date)
            page.reload()
            page.locator("#hPlay").click()
            expect(lights).to_be_hidden()
            for world in ("christmas", "casino"):
                self.studio(page)
                page.locator(f'.studio-world[data-studio-world="{world}"]').click()
                page.locator("#studioDone").click()
                self.assertEqual(page.evaluate("document.documentElement.classList.contains('xmas')"),
                                 world == "christmas")
                if world == "christmas":
                    expect(lights).to_be_visible()
                else:
                    expect(lights).to_be_hidden()

    def test_worlds_preserve_active_hand_and_survive_reload(self):
        page = self.open()
        self.stage_hand(page, ["8S", "9D", "8H", "7C"])
        page.locator("#bDeal").click()
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        before = self.game_state(page)
        self.studio(page)
        for world in ("casino", "grove", "abyss", "volcanic", "orbital"):
            button = page.locator(f'.studio-world[data-studio-world="{world}"]')
            button.click()
            expect(button).to_have_attribute("aria-pressed", "true")
            self.assertEqual(page.evaluate("__bj.P.set.look.world"), world)
            self.assertEqual(self.game_state(page), before)
        page.locator("#studioDone").click()
        page.reload()
        page.locator("#hPlay").click()
        self.assertEqual(page.evaluate("__bj.P.set.look.world"), "orbital")
        after = self.game_state(page)
        # The restore path fills missing defaults, which reorders keys.
        for snapshot in (before, after):
            snapshot["table"] = json.loads(snapshot["table"])
        self.assertEqual(after, before)
        self.assert_active_eights(page)

    def assert_active_eights(self, page):
        labels = page.locator('#dhand [role=img], #seats .cards [role=img]').evaluate_all(
            "cards => cards.map(c => c.getAttribute('aria-label'))")
        self.assertEqual(labels, ["9 of diamonds", "Face-down card", "8 of spades", "8 of hearts"])
        expect(page.locator('#acts [data-a="split"]')).to_be_enabled()

    def test_lobby_exploration_defers_insurance_until_return_to_play(self):
        page = self.open(no_webgl=False)
        self.stage_hand(page, ["8S", "AD", "8H", "7C"])
        page.wait_for_function("['ready', 'fallback'].includes(document.querySelector('#tableScene').dataset.scene)")
        if page.locator("#tableScene").get_attribute("data-scene") == "fallback":
            self.skipTest("Camera controls require WebGL")
        page.locator("#bDeal").click()
        expect(page.locator("#bInsN")).to_be_visible()
        page.reload()
        pending = self.game_state(page)
        self.assertEqual(pending["phase"], "others")
        page.locator("#hStudio").click()
        expect(page.locator("#studioExploreWorld")).to_be_visible()
        # Force two mount requests in the same task so the first import cannot
        # finish before its renderer has been discarded.
        page.locator("#sceneView").evaluate("""select => {
            for (const mode of ['classic', 'cinematic', 'classic', 'cinematic']) {
                select.value = mode;
                select.dispatchEvent(new Event('change', {bubbles: true}));
            }
        }""")
        expect(page.locator("#studioDemo #tableScene canvas")).to_have_count(1)
        expect(page.locator("#tableScene")).to_have_attribute("data-scene", "ready")
        page.locator("#studioExploreWorld").click()
        expect(page.locator("#sceneExploreControls")).to_be_visible()
        self.assertEqual(self.game_state(page), pending)
        page.locator("#sceneBackToPlay").click()
        expect(page.locator("#bInsN")).to_be_visible()
        active = self.game_state(page)
        self.assertEqual(active["phase"], "insurance")
        self.assertEqual(active["bank"], pending["bank"])
        self.assertEqual(active["pos"], pending["pos"])
        page.locator("#bExplore3D").click()
        for key in ("y", "n", "i"):
            page.keyboard.press(key)
            self.assertEqual(self.game_state(page), active)
        page.locator("#sceneBackToPlay").click()
        page.locator("#bInsN").click()
        expect(page.locator('#acts [data-a="stand"]')).to_be_visible()

    def test_exploring_an_active_hand_restores_the_camera_and_preserves_money(self):
        page = self.open(no_webgl=False)
        self.stage_hand(page, ["8S", "9D", "8H", "7C"])
        page.wait_for_function("['ready', 'fallback'].includes(document.querySelector('#tableScene').dataset.scene)")
        if page.locator("#tableScene").get_attribute("data-scene") == "fallback":
            self.skipTest("Camera controls require WebGL")
        page.locator("#bDeal").click()
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        before = self.game_state(page)
        self.assert_active_eights(page)
        anchor = "QC21Scene.anchor('shoe')"
        start = page.evaluate(anchor)
        page.locator("#bExplore3D").click()
        expect(page.locator("#sceneExploreControls")).to_be_visible()
        for key in ("h", "s", "d", "p"):
            page.keyboard.press(key)
            self.assertEqual(self.game_state(page), before)
        page.locator("#sceneWorldPick").select_option("grove")
        page.wait_for_timeout(350)
        home = page.evaluate(anchor)
        page.locator("#sceneZoomIn").click()
        page.wait_for_function("x => QC21Scene.anchor('shoe').x > x + 0.1", arg=home["x"])
        page.locator("#sceneZoomOut").click()
        page.wait_for_function("x => Math.abs(QC21Scene.anchor('shoe').x - x) < 0.1", arg=home["x"])
        page.mouse.move(160, 430)
        page.mouse.down()
        page.mouse.move(310, 495, steps=8)
        page.mouse.up()
        changed = "a => { const p = QC21Scene.anchor('shoe'); return Math.hypot(a.x-p.x, a.y-p.y) > 0.1 }"
        page.wait_for_function(changed, arg=home)
        page.wait_for_timeout(350)
        rotated = page.evaluate(anchor)
        def wheel(delta):
            # Playwright rejects mouse.wheel on mobile WebKit. Deliver the same
            # wheel event to the scene there and exercise native input elsewhere.
            if page.context.browser.browser_type.name == "webkit":
                page.locator("#tableScene canvas").dispatch_event(
                    "wheel", {"deltaY": delta, "bubbles": True, "cancelable": True})
            else:
                page.mouse.wheel(0, delta)

        wheel(-240)
        page.wait_for_function(changed, arg=rotated)
        page.locator("#sceneResetView").click()
        restored = "a => { const p = QC21Scene.anchor('shoe'); return Math.hypot(a.x-p.x, a.y-p.y) < 0.1 }"
        page.wait_for_function(restored, arg=home)
        page.mouse.move(220, 485)
        wheel(240)
        page.wait_for_function(changed, arg=home)
        page.locator("#sceneBackToPlay").click()
        page.wait_for_function(restored, arg=start)
        self.assertEqual(self.game_state(page), before)
        self.assert_active_eights(page)
        self.assertEqual(page.evaluate("__bj.P.set.look.world"), "grove")
        page.locator('#acts [data-a="split"]').click()
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        expect(page.locator("#seats .cards")).to_have_count(2)


if __name__ == "__main__":
    unittest.main()
