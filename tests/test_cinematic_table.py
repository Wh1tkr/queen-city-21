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

    def open(self, width=440, height=956, no_webgl=True, profile=None, insets=None, start=True):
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
        if start:
            page.locator("#hPlay").click()
        self.addCleanup(lambda: self.assertEqual(errors, []))
        return page

    def require_scene(self, page):
        page.wait_for_function("['ready', 'fallback'].includes(document.querySelector('#tableScene').dataset.scene)")
        if page.locator("#tableScene").get_attribute("data-scene") == "fallback":
            self.skipTest("Camera controls require WebGL")

    def studio(self, page, mode="cinematic"):
        page.locator("#bMenu").click()
        page.locator('[data-open="m-look"]').click()
        expect(page.locator("#casinoMakerChoose")).to_be_visible()
        expect(page.locator("#casinoMakerEditor")).to_be_hidden()
        self.maker_view(page, mode)

    def maker_view(self, page, mode):
        if page.locator("#casinoMakerEditor").is_visible():
            page.locator("#casinoMakerBack").click()
        page.locator(f'[data-maker-view="{mode}"]').click()
        expect(page.locator("#casinoMakerEditor")).to_be_visible()
        expect(page.locator("#m-look")).to_have_attribute("data-maker-mode", mode)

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

    def test_casino_maker_is_the_only_appearance_editor_and_starts_with_mode_choice(self):
        page = self.open(start=False)
        expect(page.locator("#hStudio")).to_contain_text("Casino Maker")
        expect(page.locator("#hTableView, #mTableView, #oTableView, #sceneView, #sceneWorldPick")).to_have_count(0)
        original = page.evaluate("__bj.P.set.tableView")
        page.locator("#hStudio").tap()
        expect(page.locator("#casinoMakerChoose")).to_be_visible()
        expect(page.locator("#casinoMakerEditor")).to_be_hidden()
        self.assertEqual(page.evaluate("__bj.P.set.tableView"), original)
        self.maker_view(page, "classic")
        expect(page.locator("#studioWorlds")).to_be_hidden()
        for selector in ("#oTable", "#studioChipColors", "#swDeck", "#swBack", "#oXmas"):
            self.assertEqual(page.locator(selector).evaluate("el => el.closest('#m-look')?.id"), "m-look")
        page.locator("#studioDone").tap()
        page.reload()
        self.assertEqual(page.evaluate("__bj.P.set.tableView"), "classic")
        page.locator("#hPlay").tap()
        self.studio(page)
        expect(page.locator("#studioWorlds")).to_be_visible()
        page.locator('[data-studio-world="grove"]').tap()
        self.assertEqual(page.evaluate("__bj.P.set.tableView"), "cinematic")
        page.locator("#studioDone").tap()
        page.locator("#bMenu").tap()
        page.locator('[data-open="m-set"]').tap()
        expect(page.locator("#m-set #oTable, #m-set #oXmas, #m-set [data-studio]")).to_have_count(0)
        page.reload()
        self.assertEqual(page.evaluate("__bj.P.set.tableView"), "cinematic")
        self.assertEqual(page.evaluate("__bj.P.set.look.world"), "grove")

    def test_menu_switch_restores_visible_cards_and_resumes_same_hand_in_either_view(self):
        page = self.open(no_webgl=False)
        self.stage_hand(page, ["8S", "9D", "8H", "7C"])
        self.require_scene(page)
        page.locator("#bDeal").tap()
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        faces = page.locator("#dhand .card .in, #seats .card .in")
        expect(faces).to_have_count(4)
        expect(faces.first).to_have_css("opacity", "0")
        before = self.game_state(page)
        self.studio(page, "classic")
        page.locator("#studioDone").tap()
        expect(page.locator("#m-look")).to_be_hidden()
        expect(page.locator("#tableScene canvas")).to_have_count(0)
        expect(page.locator("#bExplore3D")).to_be_hidden()
        for face in faces.all():
            expect(face).to_have_css("opacity", "1")
        self.assert_active_eights(page)
        self.assertEqual(self.game_state(page), before)
        page.reload()
        self.assertEqual(page.evaluate("__bj.P.set.tableView"), "classic")
        page.locator("#hPlay").tap()
        self.assert_active_eights(page)
        self.studio(page, "cinematic")
        page.locator("#studioDone").tap()
        expect(page.locator("#tableScene")).to_have_attribute("data-scene", "ready", timeout=30000)
        expect(page.locator("#tableScene canvas")).to_have_count(1)
        expect(faces.first).to_have_css("opacity", "0")
        self.assert_active_eights(page)
        after = self.game_state(page)
        for snapshot in (before, after):
            snapshot["table"] = json.loads(snapshot["table"])
        self.assertEqual(after, before)

    def test_maker_modes_remember_their_own_appearance_during_an_active_hand(self):
        page = self.open()
        self.stage_hand(page, ["8S", "9D", "8H", "7C", "5S", "6H"])
        page.locator("#bDeal").click()
        expect(page.locator('#acts [data-a="stand"]')).to_be_visible()
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        page.locator('#acts [data-a="split"]').click()
        page.wait_for_function("__bj.hands.length === 2 && __bj.phase === 'player' && !__bj.busy")
        before = self.game_state(page)
        self.studio(page)
        page.locator('[data-studio-jump="studioRules"]').click()
        for selector in ("#oTable", "#oSide", "#oEz"):
            expect(page.locator(selector)).to_be_disabled()
        rules = page.evaluate("JSON.stringify({table:__bj.P.set.table, side:__bj.P.set.side, ez:__bj.P.set.ezBust})")
        # A stale change event must not bypass the between-hands restriction.
        page.evaluate("""() => {
            for (const id of ['oTable', 'oSide', 'oEz']) {
                const input = document.getElementById(id);
                if (id === 'oTable') input.value = 'high';
                else input.checked = !input.checked;
                input.dispatchEvent(new Event('change', {bubbles: true}));
            }
        }""")
        self.assertEqual(page.evaluate("JSON.stringify({table:__bj.P.set.table, side:__bj.P.set.side, ez:__bj.P.set.ezBust})"), rules)
        self.assertEqual(self.game_state(page), before)
        page.locator('[data-studio-jump="studioThemes"]').click()
        page.locator('[data-studio-preset="noir"]').click()
        appearance = page.evaluate("JSON.stringify(__bj.P.set.look)")
        self.maker_view(page, "classic")
        page.locator('[data-studio-preset="royal"]').click()
        classic_appearance = page.evaluate("JSON.stringify(__bj.P.set.look)")
        self.assertNotEqual(classic_appearance, appearance)
        expect(page.locator("html")).not_to_have_class(re.compile(r"\bcinematic\b"))
        self.maker_view(page, "cinematic")
        expect(page.locator("html")).to_have_class(re.compile(r"\bcinematic\b"))
        self.assertEqual(self.game_state(page), before)
        self.assertEqual(page.evaluate("JSON.stringify(__bj.P.set.look)"), appearance)
        self.maker_view(page, "classic")
        page.locator("#studioDone").click()
        page.reload()
        page.locator("#hPlay").click()
        expect(page.locator("html")).not_to_have_class(re.compile(r"\bcinematic\b"))
        self.assertEqual(page.evaluate("JSON.stringify(__bj.P.set.look)"), classic_appearance)
        self.assertEqual(page.evaluate("__bj.P.bank"), before["bank"])
        self.assertEqual(page.evaluate("__bj.phase"), "player")
        self.assertEqual(page.evaluate("__bj.hands.length"), 2)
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

    def test_real_scene_keeps_betting_controls_reachable_and_stops_rendering_at_rest(self):
        page = self.open(no_webgl=False)
        self.require_scene(page)
        expect(page.locator("#tableScene canvas")).to_have_count(1)
        self.assertTrue(page.evaluate("QC21Scene.ready"))
        self.assertGreater(page.evaluate("QC21Scene.stats.triangles"), 0)
        self.assert_reachable(page, "#bExplore3D, #bDeal, #rack button, #seats .spot, #seats .sb", 440, 956)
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
        self.maker_view(page, "classic")
        expect(page.locator("#tableScene canvas")).to_have_count(0)
        self.maker_view(page, "cinematic")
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
            self.studio(page, "classic")
            page.locator('[data-studio-preset="christmas"]').click()
            expect(page.locator("#m-look #optXmas")).to_be_visible()
            page.locator("#studioDone").click()
            expect(lights).to_be_visible()
            self.studio(page, "classic")
            page.locator('[data-studio-preset="classic"]').click()
            page.locator("#studioDone").click()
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

    def test_studio_play_resumes_insurance_and_keeps_keyboard_controls_live(self):
        page = self.open(no_webgl=False)
        self.stage_hand(page, ["8S", "AD", "8H", "7C"])
        self.require_scene(page)
        page.locator("#bDeal").click()
        page.wait_for_function("__bj.phase === 'insurance' && !__bj.busy")
        expect(page.locator("#bInsN")).to_be_visible()
        page.reload()
        pending = self.game_state(page)
        self.assertEqual(pending["phase"], "others")
        page.locator("#hStudio").click()
        self.maker_view(page, "cinematic")
        expect(page.locator("#studioExploreWorld")).to_be_visible()
        # Force two mount requests in the same task so the first import cannot
        # finish before its renderer has been discarded.
        page.evaluate("""() => {
            for (const mode of ['classic', 'cinematic', 'classic', 'cinematic']) {
                document.querySelector('#casinoMakerBack').click();
                document.querySelector('[data-maker-view="' + mode + '"]').click();
            }
        }""")
        expect(page.locator("#studioDemo #tableScene canvas")).to_have_count(1)
        expect(page.locator("#tableScene")).to_have_attribute("data-scene", "ready")
        page.locator("#studioExploreWorld").click()
        expect(page.locator("#sceneExploreControls")).to_be_visible()
        page.wait_for_function("__bj.phase === 'insurance' && !__bj.busy")
        expect(page.locator("#bInsN")).to_be_visible()
        active = self.game_state(page)
        self.assertEqual(active["phase"], "insurance")
        self.assertEqual(active["bank"], pending["bank"])
        self.assertEqual(active["pos"], pending["pos"])
        self.assert_reachable(page, "#bInsN, #bInsY", 440, 956)
        page.keyboard.press("n")
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        expect(page.locator('#acts [data-a="stand"]')).to_be_visible()
        self.assertEqual(page.evaluate("__bj.P.bank"), active["bank"])

    def test_camera_drag_does_not_stand_when_hand_signals_are_enabled(self):
        page = self.open(no_webgl=False, profile={
            "set": {"sound": False, "coach": False, "sig": True, "speed": 3}
        })
        self.stage_hand(page, ["8S", "9D", "4H", "7C", "6S", "2D"])
        self.require_scene(page)
        page.locator("#bDeal").click()
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        before = self.game_state(page)
        expect(page.locator("#acts")).to_be_hidden()
        page.locator("#bExplore3D").click()
        self.assert_reachable(page, "#acts button", 440, 956)
        start = page.evaluate("QC21Scene.anchor('shoe')")
        # This exact horizontal gesture normally stands the hand.
        page.mouse.move(155, 415)
        page.mouse.down()
        page.mouse.move(235, 415, steps=5)
        page.mouse.up()
        page.wait_for_function("x => Math.abs(QC21Scene.anchor('shoe').x - x) > 0.2", arg=start["x"])
        self.assertEqual(self.game_state(page), before)
        page.locator("#sceneBackToPlay").click()
        expect(page.locator("#acts")).to_be_hidden()
        page.touchscreen.tap(180, 415)
        page.wait_for_function("__bj.hands[0].cards.length === 3 && !__bj.busy")
        self.assertEqual(page.evaluate("__bj.pos"), before["pos"] + 1)
        self.assertEqual(page.evaluate("__bj.P.bank"), before["bank"])

    def test_panorama_runs_once_around_the_table_without_mirroring(self):
        page = self.open(no_webgl=False)
        self.stage_hand(page, ["8S", "9D", "8H", "7C"])
        self.require_scene(page)
        page.locator("#bDeal").click()
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        before = self.game_state(page)

        # A compass with a yellow rear sector split across the image edges.
        # Check pixels on the GPU-rendered globe rather than its configuration.
        compass = """<svg xmlns="http://www.w3.org/2000/svg" width="512" height="256">
            <rect width="512" height="256" fill="yellow"/>
            <rect x="64" width="128" height="256" fill="red"/>
            <rect x="192" width="128" height="256" fill="lime"/>
            <rect x="320" width="128" height="256" fill="blue"/>
        </svg>"""
        page.route("**/img/worlds/grove.png", lambda route: route.fulfill(
            content_type="image/svg+xml", body=compass))
        self.studio(page)
        page.locator('[data-studio-world="grove"]').click()
        page.locator("#studioDone").click()
        expect(page.locator("#tableScene")).to_have_attribute("data-panorama", "grove", timeout=30000)
        samples = page.evaluate("""async () => {
            const scene = QC21Scene, canvas = document.querySelector('#tableScene canvas');
            const ctx = document.createElement('canvas').getContext('2d');
            const cards = [...document.querySelectorAll('#dhand .card, #seats .card')];
            const samples = [];
            scene.resetView();
            for (const step of [0, 90, 80, 10, 10, 80, 90]) {
                scene.orbitBy(step, 0);
                await new Promise(requestAnimationFrame);
                // Read a small patch above the table before the frame is presented.
                ctx.drawImage(canvas, canvas.width/2-6, canvas.height*.12, 12, 12, 0, 0, 1, 1);
                const rgb = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
                samples.push({rgb, cards: cards.map(card => scene.anchor(card))});
            }
            return samples;
        }""")
        colors = [tuple(int(channel > 128) for channel in sample["rgb"]) for sample in samples]
        self.assertEqual(colors, [(0, 1, 0), (1, 0, 0), (1, 1, 0), (1, 1, 0),
                                  (1, 1, 0), (0, 0, 1), (0, 1, 0)])
        self.assertEqual(len(samples[0]["cards"]), 4)
        for start, end in zip(samples[0]["cards"], samples[-1]["cards"]):
            self.assertEqual(start["world"], end["world"])
            self.assertAlmostEqual(start["x"], end["x"], places=4)
            self.assertAlmostEqual(start["y"], end["y"], places=4)
        self.assertEqual(self.game_state(page), before)
        self.assert_active_eights(page)

    def test_live_camera_keeps_cards_on_the_table_and_split_play_available(self):
        page = self.open(no_webgl=False, profile={"set": {"sound": False, "coach": False, "speed": 3}},
                         insets=[62, 0, 34, 0])
        # Two split 8s each hit to 19, then the dealer draws to 18.
        self.stage_hand(page, ["8S", "9D", "8H", "7C", "5S", "6H", "4D", "7S", "2C"])
        self.require_scene(page)
        page.locator("#bDeal").click()
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        self.assert_active_eights(page)
        before = self.game_state(page)
        page.wait_for_function("""() => [...document.querySelectorAll('#dhand .card, #seats .card')]
            .every(el => QC21Scene.anchor(el))""")

        def pieces():
            return page.evaluate("""() => [...document.querySelectorAll('#dhand .card, #seats .card')]
                .map(el => QC21Scene.anchor(el))""")

        def orbit():
            page.mouse.move(166, 430)
            page.mouse.down()
            page.mouse.move(220, 446, steps=5)
            page.mouse.up()

        home = page.evaluate("QC21Scene.anchor('shoe')")
        changed = """a => { const p = QC21Scene.anchor('shoe');
            return Math.hypot(a.x - p.x, a.y - p.y) > 0.2 }"""
        original = pieces()
        self.assertEqual(len(original), 4)
        self.assertEqual(len({tuple(p["world"]) for p in original}), 4)
        # The first drag works during play without opening any camera mode.
        orbit()
        page.wait_for_function(changed, arg=home)
        rotated = page.evaluate("QC21Scene.anchor('shoe')")
        moved = pieces()
        self.assertEqual(len(moved), len(original))
        for a, b in zip(original, moved):
            for x, y in zip(a["world"], b["world"]):
                self.assertAlmostEqual(x, y, places=4)
        self.assertTrue(any(abs(a["x"] - b["x"]) > 0.2 for a, b in zip(original, moved)))
        self.assertEqual(self.game_state(page), before)
        self.assert_reachable(page, "#acts button", 440, 956)

        # Playwright's mobile WebKit rejects mouse.wheel. Dispatch at the
        # actual hit target there and exercise native wheel input elsewhere.
        if page.context.browser.browser_type.name == "webkit":
            page.evaluate("""document.elementFromPoint(220, 446).dispatchEvent(new WheelEvent(
                'wheel', {deltaY: -120, clientX: 220, clientY: 446, bubbles: true, cancelable: true}))""")
        else:
            page.mouse.wheel(0, -120)
        page.wait_for_function(changed, arg=rotated)
        page.locator("#bExplore3D").click()
        expect(page.locator("#sceneExploreControls")).to_be_visible()
        self.assert_reachable(page, "#acts button, #sceneZoomIn, #sceneZoomOut, #sceneResetView", 440, 956)
        page.locator("#sceneResetView").click()
        page.wait_for_function("""a => { const p = QC21Scene.anchor('shoe');
            return Math.hypot(a.x - p.x, a.y - p.y) < 0.1 }""", arg=home)
        page.locator("#sceneZoomIn").click()
        page.wait_for_function("x => QC21Scene.anchor('shoe').x > x + 0.1", arg=home["x"])
        page.locator("#sceneZoomOut").click()
        page.wait_for_function("x => Math.abs(QC21Scene.anchor('shoe').x - x) < 0.1", arg=home["x"])
        expect(page.locator("#sceneExploreControls select")).to_have_count(0)
        self.studio(page)
        page.locator('[data-studio-world="grove"]').click()
        page.locator("#studioDone").click()
        page.locator("#bExplore3D").click()
        self.assertEqual(page.evaluate("__bj.P.set.look.world"), "grove")
        self.assertEqual(self.game_state(page), before)
        self.assert_active_eights(page)

        # Keep the control strip open and make a real decision by keyboard,
        # then play both hands by touch without resetting the camera.
        page.locator("#sceneZoomIn").click()
        orbit()
        page.wait_for_function(changed, arg=home)
        self.assertEqual(self.game_state(page), before)
        page.keyboard.press("p")
        page.wait_for_function("__bj.hands.length === 2 && __bj.phase === 'player' && !__bj.busy")
        self.assertEqual(page.evaluate("__bj.P.bank"), before["bank"] - 25)
        for i in range(2):
            self.assert_reachable(page, "#acts button", 440, 956)
            page.locator('#acts [data-a="hit"]').tap()
            page.wait_for_function("i => __bj.hands[i].cards.length === 3 && !__bj.busy", arg=i)
            self.assertTrue(page.evaluate("QC21Scene.ready"))
            self.assertTrue(page.evaluate(changed, home))
            page.locator('#acts [data-a="stand"]').tap()
            if i == 0:
                page.wait_for_function("__bj.hands[1].cards.length === 2 && !__bj.busy")
        page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
        self.assertEqual(page.evaluate("__bj.P.bank"), 1050)
        self.assertEqual(page.evaluate("__bj.pos"), before["pos"] + 5)
        self.assert_reachable(page, "#bDeal, #rack button, #seats .spot, #seats .sb", 440, 956)


if __name__ == "__main__":
    unittest.main()
