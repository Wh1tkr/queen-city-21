"""Playable 3D/fallback table coverage; appearance must never change the shoe or money."""
import json
import math
import re
import unittest

from playwright.sync_api import expect, sync_playwright

from test_table import ORIGIN, edit_saved_game, serve_checkout, table_tap, wait_for_game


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

    def open(self, width=440, height=956, no_webgl=True, profile=None, insets=None, start=True,
             motion="reduce", mobile=True):
        context = self.browser.new_context(
            viewport={"width": width, "height": height}, is_mobile=mobile,
            has_touch=mobile, reduced_motion=motion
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
        wait_for_game(page)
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

    def explore(self, page):
        page.locator("#bMenu").click()
        page.locator("#bExplore3D").click()
        expect(page.locator("#m-menu")).to_be_hidden()
        expect(page.locator("#sceneExploreControls")).to_be_visible()

    def game_state(self, page):
        return page.evaluate("""() => ({
            bank: __bj.P.bank, bets: {...__bj.bets}, phase: __bj.phase,
            pos: __bj.pos, stats: JSON.stringify(__bj.P.stats),
            table: localStorage.getItem('bj-cincy-table'),
            history: localStorage.getItem('qc21-history-v1')
        })""")

    def stage_hand(self, page, sequence):
        table_tap(page, '#rack [data-v="25"]')
        edit_saved_game(page, """({table}, sequence) => {
            const cards = table.shoe.match(/../g);
            sequence.forEach((card, offset) => {
                const to = table.pos + offset, from = cards.indexOf(card, to);
                [cards[to], cards[from]] = [cards[from], cards[to]];
            });
            table.shoe = cards.join('');
        }""", sequence)
        page.reload()
        page.locator("#hPlay").click()

    def record_dealer_motion(self, page):
        # Sample the actual WebGL models, keyed by the real game-card element.
        # These observations deliberately do not reproduce the renderer's math.
        page.evaluate("""() => {
            const ids = new WeakMap(); let next = 0;
            window.__dealerMotion = []; window.__recordDealerMotion = true;
            const sample = () => {
                const cards = [...document.querySelectorAll('#dhand .card')].map(el => {
                    if (!ids.has(el)) ids.set(el, ++next);
                    return {id: ids.get(el), down: el.classList.contains('down'),
                        label: el.getAttribute('aria-label'),
                        world: QC21Scene.anchor(el)?.world || null,
                        moving: el.getAnimations().some(a => a.playState === 'running')};
                });
                __dealerMotion.push({phase: __bj.phase, cards,
                    ready: QC21Scene.ready && document.documentElement.classList.contains('scene3d')});
                if (__recordDealerMotion) {
                    QC21Scene.redraw();
                    requestAnimationFrame(sample);
                }
            };
            QC21Scene.redraw();
            requestAnimationFrame(sample);
        }""")

    def dealer_poses(self, page):
        return page.evaluate("""() => [...document.querySelectorAll('#dhand .card')]
            .map(el => QC21Scene.anchor(el)?.world || null)""")

    def test_dealer_chip_flight_uses_tray_and_felt(self):
        page = self.open(width=390, height=844, no_webgl=False, motion="no-preference",
                         profile={"set": {"sound": False, "coach": False, "speed": .7, "keep": False}})
        self.stage_hand(page, ["TS", "9D", "KH", "9C"])
        self.require_scene(page)
        page.locator("#bDeal").click()
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        page.evaluate("""() => {
            // Software WebGL can render fewer than two frames during a
            // normal payout. Give the real flight time to cross the table.
            const speed = __bj.P.set.speed;
            __bj.P.set.speed = .10;
            const watch = new MutationObserver(() => {
                if ([...document.querySelectorAll('.chip.ghost')].some(el => el.dealerFlight?.paying)) {
                    __bj.P.set.speed = speed;
                    watch.disconnect();
                }
            });
            watch.observe(document.querySelector('#root'), {childList:true});
            window.payoutFrames = [];
            function sample() {
                const chip = [...document.querySelectorAll('.chip.ghost')].find(el => el.dealerFlight?.paying);
                const p = chip && QC21Scene.anchor(chip);
                if (p) payoutFrames.push(p.world);
                if (__bj.phase !== 'betting') requestAnimationFrame(sample);
            }
            sample();
        }""")
        page.locator('#acts [data-a="stand"]').click()
        page.wait_for_function("__bj.phase === 'betting' && !__bj.busy", timeout=60000)
        frames = page.evaluate("payoutFrames")
        self.assertTrue(any(z < -2 for x, y, z in frames), frames)
        self.assertTrue(any(z > 0 for x, y, z in frames), frames)
        self.assertTrue(all(y > 0 for x, y, z in frames), frames)
        self.assertEqual(page.evaluate("__bj.P.bank"), 1025)
        self.assertEqual(page.locator(".chip.ghost").count(), 0)

    def test_dealer_peek_reveals_in_place_and_never_redeals_the_hole_card(self):
        page = self.open(no_webgl=False, motion="no-preference", profile={
            "set": {"sound": False, "coach": False, "speed": 0.7, "keep": True}
        })
        # First hand needs a blackjack peek, reveal and dealer hit. The second
        # hand proves collected models do not reappear with the following deal.
        self.stage_hand(page, ["8S", "TD", "8H", "3C", "5S",
                               "9S", "7D", "9H", "8C", "2S"])
        self.require_scene(page)
        self.record_dealer_motion(page)
        page.locator("#bDeal").click()
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        before = self.dealer_poses(page)
        self.assertEqual(len(before), 2)
        opening = page.evaluate("__dealerMotion")
        peek = [row for row in opening if row["phase"] == "peek" and
                len(row["cards"]) == 2 and row["cards"][1]["world"]]
        self.assertTrue(peek, "No real rendered blackjack-check frames were observed")
        for row in peek:
            hole = row["cards"][1]
            self.assertTrue(hole["down"])
            self.assertEqual(hole["label"], "Face-down card")
            # Peeking may lift a corner, but the dealt card must stay in its
            # own table slot instead of making a second flight from the shoe.
            for axis in (0, 2):
                self.assertAlmostEqual(hole["world"][axis], before[1][axis], places=3)
        self.assertGreater(before[1][0] - before[0][0], 1.2,
                           "The initial dealer cards overlap instead of occupying adjacent slots")

        first_alone = [row["cards"][0]["world"] for row in opening
                       if row["phase"] == "dealing" and len(row["cards"]) == 1
                       and row["cards"][0]["world"] and not row["cards"][0]["moving"]]
        self.assertTrue(first_alone, "The first dealer card never settled before the hole card")
        for axis in range(3):
            self.assertAlmostEqual(first_alone[-1][axis], before[0][axis], places=3,
                                   msg="Adding the hole card moved the already-dealt upcard")
        page.evaluate("window.__originalDealerCards = [...document.querySelectorAll('#dhand .card')]")
        page.locator('#acts [data-a="stand"]').click()
        page.wait_for_function("__bj.phase === 'done' && !document.querySelector('#roundResult').hidden")
        after = self.dealer_poses(page)
        self.assertEqual(len(after), 3)
        self.assertEqual(page.locator("#dhand .down").count(), 0)
        self.assertEqual(page.evaluate("__bj.dealer.cards.length"), 3)
        for old, new in zip(before, after):
            self.assertAlmostEqual(old[1], new[1], places=4,
                                   msg="Revealing the hole card changed the settled card height")
            self.assertAlmostEqual(old[2], new[2], places=4)
        self.assertTrue(page.evaluate("__originalDealerCards.every(el => el.isConnected && QC21Scene.anchor(el))"))
        played = page.evaluate("__dealerMotion")
        self.assertTrue(all(row["ready"] for row in played))
        for row in played:
            for card in row["cards"]:
                if card["world"]:
                    self.assertGreater(card["world"][1], 0.02,
                                       "A rendered dealer card sank into the felt")

        # Let the real collection finish, then deal another hand through the UI.
        page.keyboard.press("Enter")
        page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
        page.wait_for_function("__originalDealerCards.every(el => !el.isConnected && !QC21Scene.anchor(el))")
        expect(page.locator("#dhand .card")).to_have_count(0)
        page.locator("#bDeal").click()
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        expect(page.locator("#dhand .card")).to_have_count(2)
        self.assertTrue(page.evaluate("""[...document.querySelectorAll('#dhand .card')]
            .every(el => !__originalDealerCards.includes(el) && QC21Scene.anchor(el))"""))
        page.evaluate("__recordDealerMotion = false")
        self.assertTrue(page.evaluate("QC21Scene.ready"))

        # Splitting also animates an existing card. That card must slide across
        # the felt while the new replacement card alone comes from the shoe.
        page.evaluate("""() => {
            window.__splitCard = document.querySelectorAll('#seats .cards .card')[1];
            window.__splitMotion = []; window.__recordSplitMotion = true;
            const sample = () => {
                const p = QC21Scene.anchor(__splitCard);
                if (p) __splitMotion.push(p.world);
                if (__recordSplitMotion) {
                    QC21Scene.redraw();
                    requestAnimationFrame(sample);
                }
            };
            QC21Scene.redraw();
            requestAnimationFrame(sample);
        }""")
        page.locator('#acts [data-a="split"]').click()
        page.wait_for_function("__bj.hands.length === 2 && __bj.phase === 'player' && !__bj.busy")
        page.evaluate("__recordSplitMotion = false")
        slide = page.evaluate("__splitMotion")
        self.assertGreater(len(slide), 1)
        for point in slide:
            self.assertAlmostEqual(point[2], 1.26, places=3,
                                   msg="The moved split card flew back from the shoe")
            self.assertLess(point[1], 0.15, "A split card should stay on the felt")
        self.assertTrue(page.evaluate("__splitCard.isConnected && !!QC21Scene.anchor(__splitCard)"))

    def test_reduced_motion_dealer_reveal_keeps_the_same_card_heights(self):
        page = self.open(no_webgl=False, profile={
            "set": {"sound": False, "coach": False, "speed": 3, "keep": True}
        })
        self.stage_hand(page, ["8S", "TD", "8H", "7C"])
        self.require_scene(page)
        page.locator("#bDeal").click()
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        before = self.dealer_poses(page)
        self.assertEqual(len(before), 2)
        page.locator('#acts [data-a="stand"]').click()
        page.wait_for_function("__bj.phase === 'done' && !document.querySelector('#roundResult').hidden")
        after = self.dealer_poses(page)
        self.assertEqual(len(after), 2)
        for old, new in zip(before, after):
            for axis in range(3):
                self.assertAlmostEqual(old[axis], new[axis], places=4,
                                       msg="Reduce Motion should reveal the existing cards in place")
        expect(page.locator("#dhand .down")).to_have_count(0)
        self.assertTrue(page.evaluate("QC21Scene.ready"))

    def assert_reachable(self, page, selector, width, height):
        geometry = page.locator(selector).evaluate_all("""els => els.map(el => {
            const r = el.getBoundingClientRect();
            const physical = document.documentElement.classList.contains('scene3d') &&
                el.matches('#rack .chip, #seats .spot, #seats .sb');
            let reachable;
            if (physical) {
                const point = QC21Scene.anchor(el), host = document.querySelector('#tableScene').getBoundingClientRect();
                if (!point) return {text:el.getAttribute('aria-label'), reachable:false};
                let x=point.x/100,y=point.y/100;
                if (document.documentElement.classList.contains('rot')) [x,y]=[1-y,x];
                reachable = QC21Scene.pick(host.x+x*host.width, host.y+y*host.height) === el;
            } else {
                const hit = document.elementFromPoint(r.x+r.width/2, r.y+r.height/2);
                reachable = el.contains(hit);
            }
            return {text: el.getAttribute('aria-label') || el.textContent,
                x:r.x, y:r.y, right:r.right, bottom:r.bottom,
                width:r.width, height:r.height, reachable};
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

    def test_round_result_dismisses_without_reappearing_or_changing_the_settlement(self):
        for keep, mode, webgl in ((False, "cinematic", False),
                                   (True, "classic", False), (True, "cinematic", True)):
            with self.subTest(keep=keep, mode=mode, webgl=webgl):
                page = self.open(no_webgl=not webgl, profile={"bank": 1000, "set": {
                    "sound": False, "coach": False, "speed": 4, "keep": keep, "tableView": mode
                }})
                self.stage_hand(page, ["9S", "TS", "9H", "KC"])
                if webgl:
                    self.require_scene(page)
                page.locator("#bDeal").click()
                page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
                page.locator('#acts [data-a="stand"]').click()
                result = page.locator("#roundResult")
                expect(result.locator("strong")).to_have_text("You lost $25", timeout=12000)
                expect(result).to_be_visible()
                journal = page.evaluate("localStorage.getItem('qc21-history-v1')")
                stats = page.evaluate("JSON.stringify(__bj.P.stats)")
                self.assertEqual(page.evaluate("__bj.P.bank"), 975)
                # The result is temporary even when the player keeps the cards.
                expect(result).to_be_hidden(timeout=5500)
                if keep:
                    self.assertEqual(page.evaluate("__bj.phase"), "done")
                    expect(page.locator("#nextHand")).to_be_visible()
                    if webgl:
                        self.explore(page)
                        held = self.game_state(page)
                        page.mouse.move(230, 250)
                        page.mouse.down()
                        page.mouse.move(280, 270, steps=5)
                        page.mouse.up()
                        self.assertEqual(self.game_state(page), held)
                        expect(page.locator("#sceneExploreControls")).to_be_visible()
                    self.assert_reachable(page, "#nextHand", 440, 956)
                    page.locator("#nextHand").click()
                page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
                if webgl:
                    expect(page.locator("#sceneExploreControls")).to_be_visible()
                    page.locator("#sceneBackToPlay").click()
                expect(result).to_be_hidden()
                expect(page.locator("#bDeal")).to_have_text("Deal $25 again")
                self.assertEqual(page.evaluate("__bj.pos"), 5)
                # Restoring the table retains history and chips, never its old overlay.
                page.reload()
                page.locator("#hPlay").click()
                expect(result).to_be_hidden()
                self.assertEqual(page.evaluate("__bj.P.bank"), 975)
                self.assertEqual(page.evaluate("localStorage.getItem('qc21-history-v1')"), journal)
                self.assertEqual(page.evaluate("JSON.stringify(__bj.P.stats)"), stats)
                self.assertEqual(page.evaluate("__bj.pos"), 5)
                table_tap(page, '#rack [data-v="25"]')
                expect(result).to_be_hidden()
                self.assertEqual(page.evaluate("__bj.P.bank"), 950)
                page.reload()
                page.locator("#hPlay").click()
                expect(result).to_be_hidden()
                self.assertEqual(page.evaluate("__bj.bets.main"), 25)
                self.assertEqual(page.evaluate("__bj.P.bank"), 950)
                page.locator("#bDeal").click()
                expect(result).to_be_hidden()
                page.context.close()

    def test_casino_maker_is_the_only_appearance_editor_and_starts_with_mode_choice(self):
        page = self.open(start=False)
        expect(page.locator("#hStudio")).to_have_attribute("aria-label", "Tables & Worlds: change your table and world")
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
        wait_for_game(page)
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
        wait_for_game(page)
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
        wait_for_game(page)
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
        self.assert_reachable(page, "#bMenu, #bDeal, #rack button, #seats .spot, #seats .sb", 440, 956)
        expect(page.locator("#tableScene")).to_have_attribute("aria-hidden", "true")
        table_tap(page, '#rack [data-v="25"]')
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

    def test_printed_bets_and_wallet_chips_use_the_actual_table_hit_targets(self):
        page = self.open(no_webgl=False, profile={"bank": 2500, "set": {"sound": False}})
        self.require_scene(page)
        header = page.locator("#tableNav button:visible").evaluate_all("els => els.map(el => el.id)")
        self.assertEqual(set(header), {"tableGlance", "bMenu"})
        self.assert_reachable(page, "#rack .chip, #seats .spot, #seats .sb", 440, 956)
        table_tap(page, '#rack [data-v="25"]')
        for key in ("ll", "bu", "tri"):
            table_tap(page, f'#seats [data-k="{key}"]')
            table_tap(page, '#rack [data-v="5"]')
            page.wait_for_function("key => __bj.bets[key] === 5", arg=key)
        self.assertEqual(page.evaluate("({...__bj.bets})"), {"main": 25, "ll": 5, "bu": 5, "tri": 5})
        self.assertEqual(page.evaluate("__bj.P.bank"), 2460)
        money = "JSON.stringify({bank:__bj.P.bank, bets:__bj.bets, pos:__bj.pos, phase:__bj.phase})"
        before = page.evaluate(money)
        page.evaluate("QC21Scene.orbitBy(12, 0)")
        table_tap(page, '#seats [data-k="main"]')
        table_tap(page, '#rack [data-v="25"]')
        page.wait_for_function("__bj.bets.main === 50")
        page.locator("#bUndo").click()
        self.assertEqual(page.evaluate(money), before)
        self.explore(page)
        page.locator("#sceneResetView").click()
        page.locator("#sceneBackToPlay").click()
        self.assertEqual(page.evaluate(money), before)

    def test_wallet_inventory_stays_visible_but_cannot_bet_during_a_hand(self):
        page = self.open(no_webgl=False, profile={"set": {"sound": False, "coach": False}})
        self.stage_hand(page, ["8S", "9D", "8H", "7C"])
        self.require_scene(page)
        page.locator("#bClear").tap()
        table_tap(page, '#seats [data-k="main"]', touch=True)
        table_tap(page, '#rack [data-v="25"]', touch=True)
        page.wait_for_function("__bj.bets.main === 25 && __bj.P.bank === 975")
        page.locator("#bDeal").tap()
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        page.wait_for_function("""[...document.querySelectorAll('#rack .chip')]
            .every(el => QC21Scene.anchor(el))""")
        wallets = page.evaluate("""() => {
            const r = document.querySelector('#tableScene').getBoundingClientRect();
            return [...document.querySelectorAll('#rack .chip')].map(el => {
                const p = QC21Scene.anchor(el);
                return {value:+el.dataset.v,count:+el.dataset.count, disabled:el.disabled, present:!!p,
                    x:p ? r.x+p.x/100*r.width : null, y:p ? r.y+p.y/100*r.height : null,
                    hit:p ? !!QC21Scene.pick(r.x+p.x/100*r.width, r.y+p.y/100*r.height) : false};
            });
        }""")
        self.assertTrue(any(wallet["count"] > 0 for wallet in wallets))
        self.assertEqual(next(wallet["count"] for wallet in wallets if wallet["value"] == 500), 0)
        before = self.game_state(page)
        for wallet in wallets:
            self.assertTrue(wallet["disabled"])
            self.assertTrue(wallet["present"])
            self.assertFalse(wallet["hit"])
            if wallet["present"]:
                page.touchscreen.tap(wallet["x"], wallet["y"])
        self.assertEqual(self.game_state(page), before)

    def test_desktop_uses_native_layout_with_compact_status_and_menu(self):
        page = self.open(1920, 1080, no_webgl=False, mobile=False)
        self.require_scene(page)
        self.assertFalse(page.evaluate("document.documentElement.classList.contains('land')"))
        self.assertEqual(page.locator("#root").evaluate("el => getComputedStyle(el).transform"), "none")
        self.assertLess(page.locator("#tableGlance").bounding_box()["width"], 190)
        self.assertLess(page.locator("#bDeal").bounding_box()["width"], 300)
        self.assert_reachable(page, "#bMenu, #tableGlance, #bDeal, #rack .chip, #seats .spot, #seats .sb", 1920, 1080)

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
            page.locator('[data-studio-jump="studioLights"]').click()
            expect(page.locator("#m-look #optXmas")).to_be_visible()
            page.locator("#studioDone").click()
            expect(lights).to_be_visible()
            self.studio(page, "classic")
            page.locator('[data-studio-preset="classic"]').click()
            page.locator("#studioDone").click()
            expect(lights).to_be_hidden()

    def test_real_christmas_world_keeps_flat_lights_out_of_the_scene(self):
        page = self.open(1440, 900, no_webgl=False, mobile=False,
                         profile={"set": {"sound": False, "xmas": True}})
        self.require_scene(page)
        lights = page.locator("#app > .holiday-lights")
        for enabled in (True, False, True):
            with self.subTest(decorations=enabled):
                self.studio(page)
                page.locator('[data-studio-world="christmas"]').click()
                page.locator('[data-studio-jump="studioLights"]').click()
                page.locator("#oXmas").set_checked(enabled)
                page.locator("#studioDone").click()
                expect(page.locator("#tableScene")).to_have_attribute("data-scene", "ready")
                expect(page.locator("html")).to_have_class(re.compile(r"\bscene3d\b"))
                self.assertEqual(page.evaluate("__bj.P.set.look.world"), "christmas")
                self.assertEqual(page.evaluate("document.documentElement.classList.contains('xmas')"),
                                 enabled)
                expect(lights).to_be_hidden()

        # Original 2D keeps its strand; returning to the saved Lodge removes it.
        self.studio(page, "classic")
        page.locator('[data-studio-preset="christmas"]').click()
        page.locator("#studioDone").click()
        expect(page.locator("html")).not_to_have_class(re.compile(r"\bscene3d\b"))
        expect(lights).to_be_visible()
        self.studio(page, "cinematic")
        page.locator("#studioDone").click()
        expect(page.locator("#tableScene")).to_have_attribute("data-scene", "ready", timeout=30000)
        expect(page.locator("html")).to_have_class(re.compile(r"\bscene3d\b"))
        expect(page.locator("html")).to_have_class(re.compile(r"\bxmas\b"))
        self.assertEqual(page.evaluate("__bj.P.set.look.world"), "christmas")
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
        wait_for_game(page)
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
        self.explore(page)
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

    def test_rotated_maker_gestures_match_landscape_and_preserve_the_live_camera(self):
        preview_poses = []
        for width, height, rotated in ((956, 440, False), (440, 956, True)):
            with self.subTest(rotated=rotated):
                page = self.open(width, height, no_webgl=False, profile={"set": {
                    "sound": False, "coach": False, "speed": 3, "rot": rotated
                }})
                self.stage_hand(page, ["8S", "9D", "8H", "7C"])
                self.require_scene(page)
                page.locator("#bDeal").click()
                page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
                self.assertEqual(page.evaluate("document.documentElement.classList.contains('rot')"), rotated)
                page.evaluate("QC21Scene.orbitBy(17, 5); QC21Scene.zoomBy(.9)")
                live_camera = page.evaluate("QC21Scene.anchor('shoe')")
                before = self.game_state(page)
                self.studio(page)
                self.require_scene(page)

                def pose():
                    # Derive angles from projected axes at the preview target.
                    # Ratios cancel the lens adjustment that fits the table.
                    return page.evaluate("""() => {
                        const {anchor, project} = QC21Scene;
                        const o = project(0, -.2, -.5);
                        const x = project(.001, -.2, -.5), y = project(0, -.199, -.5);
                        const z = project(0, -.2, -.499);
                        const yaw = Math.atan2(o.x-z.x, x.x-o.x);
                        const pitch = Math.atan2(Math.hypot(x.y-o.y, z.y-o.y), o.y-y.y);
                        return [anchor('shoe'), anchor('discard'), {x:yaw,y:pitch}];
                    }""")

                page.evaluate("""() => {
                    window.previewEvents = [];
                    for (const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])
                        window.addEventListener(type, e => previewEvents.push(
                            [type,e.target.id,e.clientX,e.clientY,e.pointerId]), true);
                }""")

                def preview_drag(start, end):
                    box = page.locator('#studioDemo #tableScene').bounding_box()
                    def point(uv):
                        u, v = uv
                        if rotated:
                            u, v = 1 - v, u
                        return box['x'] + u * box['width'], box['y'] + v * box['height']
                    # Pace real mouse input across frames on software WebGL.
                    x, y = point(start)
                    ex, ey = point(end)
                    page.mouse.move(x, y)
                    page.mouse.down()
                    for step in range(1, 6):
                        page.mouse.move(x + (ex-x)*step/5, y + (ey-y)*step/5)
                        page.evaluate("() => new Promise(requestAnimationFrame)")
                    page.mouse.up()
                    page.evaluate("async () => { QC21Scene.redraw(); await new Promise(requestAnimationFrame); }")

                initial = pose()
                preview_drag((.50, .50), (.68, .50))
                horizontal = pose()
                preview_drag((.50, .50), (.50, .65))
                vertical = pose()
                preview_drag((.50, .75), (.50, .25))
                reverse = pose()
                # A 15% vertical drag should pitch by .15 radians without yaw.
                self.assertAlmostEqual(horizontal[2]['x'] - initial[2]['x'], -.18 * math.pi, delta=.03)
                self.assertAlmostEqual(vertical[2]['y'] - horizontal[2]['y'], .15, delta=.02,
                                       msg=page.evaluate("previewEvents"))
                self.assertAlmostEqual(vertical[2]['x'], horizontal[2]['x'], delta=.01)
                self.assertAlmostEqual(reverse[2]['y'], .35, delta=.02)
                for previous, current in ((initial, horizontal), (vertical, reverse)):
                    self.assertGreater(sum(abs(a[k] - b[k]) for a, b in zip(previous[:2], current[:2])
                                           for k in ('x', 'y')), 1)
                preview_poses.append((initial, horizontal, vertical, reverse))
                self.assertEqual(self.game_state(page), before)
                page.locator('#studioDone').click()
                self.require_scene(page)
                restored = page.evaluate("QC21Scene.anchor('shoe')")
                for coordinate in ('x', 'y'):
                    self.assertAlmostEqual(restored[coordinate], live_camera[coordinate], delta=.1)
                self.assertEqual(self.game_state(page), before)
                self.assert_active_eights(page)
                page.context.close()
        # The same gestures in local preview coordinates must produce the same
        # projected view, even when the whole phone interface is rotated 90°.
        for normal, sideways in zip(*preview_poses):
            for a, b in zip(normal, sideways):
                for coordinate in ('x', 'y'):
                    self.assertAlmostEqual(a[coordinate], b[coordinate], delta=.2)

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
        # Grove first asks for its 2x panorama; a failed load must fall back
        # to the original image, which here is the compass.
        page.route("**/img/worlds/grove-hd.webp", lambda route: route.fulfill(status=404))
        self.studio(page)
        page.locator('[data-studio-world="grove"]').click()
        page.locator("#studioDone").click()
        expect(page.locator("#tableScene")).to_have_attribute("data-panorama", "grove", timeout=30000)
        samples = page.evaluate("""async () => {
            // Read the actual globe draw before foreground trees or furniture
            // cover the compass and before WebKit discards the back buffer.
            const {Mesh} = await import('/vendor/three.module.min.js');
            const scene = QC21Scene, original = Mesh.prototype.onAfterRender;
            const cards = [...document.querySelectorAll('#dhand .card, #seats .card')];
            const samples = [];
            let rgb;
            Mesh.prototype.onAfterRender = function(renderer, ...args) {
                original.call(this, renderer, ...args);
                if (this.renderOrder !== -30 || this.geometry.type !== 'SphereGeometry'
                    || renderer.getRenderTarget()) return;
                const gl = renderer.getContext(), pixel = new Uint8Array(4);
                gl.readPixels(gl.drawingBufferWidth >> 1, gl.drawingBufferHeight >> 1,
                              1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
                rgb = Array.from(pixel.slice(0, 3));
            };
            // Ambient occlusion renders the globe into an offscreen target
            // first; read the plain on-screen draw instead. WebKit on Linux
            // CI reports a GPU name that turns ambient occlusion on.
            scene.ao = false;
            try {
                scene.resetView();
                for (const step of [0, 90, 80, 10, 10, 80, 90]) {
                    rgb = null;
                    const drawn = scene.stats.frames, limit = performance.now() + 30000;
                    scene.orbitBy(step, 0);
                    // While a late picture is being prepared the table draws a
                    // moment later; read the frame that shows this step.
                    do await new Promise(requestAnimationFrame);
                    while (scene.stats.frames === drawn && performance.now() < limit);
                    if (!rgb) throw Error('No panorama draw for orbit step ' + step);
                    samples.push({rgb, cards: cards.map(card => scene.anchor(card))});
                }
            } finally {
                Mesh.prototype.onAfterRender = original;
                scene.ao = null;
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
        self.explore(page)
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
        page.locator("#sceneBackToPlay").click()
        self.studio(page)
        page.locator('[data-studio-world="grove"]').click()
        page.locator("#studioDone").click()
        self.explore(page)
        self.assertEqual(page.evaluate("__bj.P.set.look.world"), "grove")
        self.assertEqual(self.game_state(page), before)
        self.assert_active_eights(page)
        # Each world can have its own seated composition. Reset must return
        # to the current world's home view without changing the active hand.
        grove_home = page.evaluate("QC21Scene.anchor('shoe')")
        # A dealt hand uses the closer hand framing (CAMERA-004). Record the
        # world's betting seat, which Reset must restore once betting reopens.
        page.evaluate("QC21Scene.handFocus = false")
        page.wait_for_function("""a => { const p = QC21Scene.anchor('shoe');
            return QC21Scene.stats.handFocus === 0 && Math.hypot(a.x - p.x, a.y - p.y) > 0.1 }""", arg=grove_home)
        grove_seat = page.evaluate("QC21Scene.anchor('shoe')")
        page.evaluate("QC21Scene.handFocus = true")
        page.wait_for_function("""a => { const p = QC21Scene.anchor('shoe');
            return QC21Scene.stats.handFocus === 1 && Math.hypot(a.x - p.x, a.y - p.y) < 0.1 }""", arg=grove_home)

        # Keep the control strip open and make a real decision by keyboard,
        # then play both hands by touch without resetting the camera.
        page.locator("#sceneZoomIn").click()
        orbit()
        page.wait_for_function(changed, arg=grove_home)
        self.assertEqual(self.game_state(page), before)
        page.keyboard.press("p")
        page.wait_for_function("__bj.hands.length === 2 && __bj.phase === 'player' && !__bj.busy")
        self.assertEqual(page.evaluate("__bj.P.bank"), before["bank"] - 25)
        for i in range(2):
            self.assert_reachable(page, "#acts button", 440, 956)
            page.locator('#acts [data-a="hit"]').tap()
            page.wait_for_function("i => __bj.hands[i].cards.length === 3 && !__bj.busy", arg=i)
            self.assertTrue(page.evaluate("QC21Scene.ready"))
            self.assertTrue(page.evaluate(changed, grove_home))
            page.locator('#acts [data-a="stand"]').tap()
            if i == 0:
                page.wait_for_function("__bj.hands[1].cards.length === 2 && !__bj.busy")
        page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
        self.assertEqual(page.evaluate("__bj.P.bank"), 1050)
        self.assertEqual(page.evaluate("__bj.pos"), before["pos"] + 5)
        self.assertTrue(page.evaluate(changed, grove_home))
        # Physical chips move with the table. Return through the actual camera
        # control before requiring every betting target to fit on this phone.
        self.assert_reachable(page, "#sceneResetView", 440, 956)
        frames_before_reset = page.evaluate("QC21Scene.stats.frames")
        page.locator("#sceneResetView").click()
        page.wait_for_function("""a => { const p = QC21Scene.anchor('shoe');
            return Math.hypot(a.x - p.x, a.y - p.y) < 0.1 }""", arg=grove_seat)
        # Camera anchors update synchronously; the native hit targets follow
        # during the next rendered frame. Check their actual alignment too.
        page.wait_for_function("""frames => {
            if (!QC21Scene.ready || QC21Scene.stats.frames <= frames) return false;
            const host = document.querySelector('#tableScene').getBoundingClientRect();
            const rotated = document.documentElement.classList.contains('rot');
            const controls = [...document.querySelectorAll('#rack button, #seats .spot, #seats .sb')];
            return controls.length > 0 && controls.every(el => {
                const point = QC21Scene.anchor(el);
                if (!point) return false;
                let x = point.x / 100, y = point.y / 100;
                if (rotated) [x, y] = [1 - y, x];
                const r = el.getBoundingClientRect();
                return Math.abs(r.x + r.width / 2 - (host.x + x * host.width)) < 1 &&
                    Math.abs(r.y + r.height / 2 - (host.y + y * host.height)) < 1;
            });
        }""", arg=frames_before_reset)
        self.assert_reachable(page, "#bDeal, #rack button, #seats .spot, #seats .sb", 440, 956)


if __name__ == "__main__":
    unittest.main()
