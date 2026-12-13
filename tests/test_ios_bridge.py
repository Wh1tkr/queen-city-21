import unittest

from playwright.sync_api import expect, sync_playwright

from test_table import serve_checkout, table_tap


# Only the host's WKScriptMessageHandler is simulated. The page builds its own
# hand, handles the player's input and decides what to send through that handler.
BRIDGE = """
window.tableMessages = [];
window.ambienceRequests = [];
window.webkit ??= {};
window.webkit.messageHandlers ??= {};
window.webkit.messageHandlers.queenCityTable = {
    postMessage(message) {
        tableMessages.push(structuredClone(message));
    }
};
window.webkit.messageHandlers.queenCityAmbience = {
    postMessage(playing) { ambienceRequests.push(playing); }
};
"""

# The native ambience command must avoid starting a browser media session.
MEDIA_PROBE = """
window.browserAmbience = [];
const play = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function (...args) {
    if (this.src.endsWith('/snd/table-ambience.mp3')) browserAmbience.push(this.src);
    return play.apply(this, args);
};
"""


class LiveActivityBridgeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        cls.browser = playwright.webkit.launch()
        cls.addClassCleanup(cls.browser.close)

    def page(self, native=True, probe=None):
        context = self.browser.new_context(viewport={"width": 440, "height": 956},
                                           is_mobile=True, has_touch=True, reduced_motion="reduce")
        self.addCleanup(context.close)
        context.route("**/*", serve_checkout)
        if native:
            context.add_init_script(BRIDGE)
        if probe:
            context.add_init_script(probe)
        page = context.new_page()
        page.goto("https://table.test")
        return page

    def set_shoe(self, page, sequence):
        # Place the fixture in the dealt positions without changing the inventory.
        page.evaluate("""sequence => {
            const saved = JSON.parse(localStorage.getItem('bj-cincy-table'));
            const cards = saved.shoe.match(/../g);
            for (const [index, card] of sequence.entries()) {
                const next = saved.pos + index, source = cards.indexOf(card, next);
                if (source < 0) throw Error('Missing fixture card ' + card);
                [cards[next], cards[source]] = [cards[source], cards[next]];
            }
            saved.shoe = cards.join('');
            localStorage.setItem('bj-cincy-table', JSON.stringify(saved));
        }""", sequence)
        page.reload()

    def latest(self, page, active, title=None):
        page.wait_for_function("""({active, title}) => {
            const state = tableMessages.at(-1);
            return state?.active === active && (!title || state.title.startsWith(title));
        }""", arg={"active": active, "title": title}, timeout=10000)
        return page.evaluate("tableMessages.at(-1)")

    def test_private_hand_updates_with_audio_off_and_ends_outside_table(self):
        page = self.page()
        page.locator("#hPlay").tap()
        self.latest(page, True, "Bets open")
        page.locator("#tableGlance").tap()
        page.locator("#glanceSettings").tap()
        page.locator("#oTotals").uncheck()
        page.locator("#oSound").uncheck()
        expect(page.locator("#oAmbience")).not_to_be_checked()
        page.locator("#oSpeed").select_option("3")
        page.locator("#m-set [data-close]").tap()
        table_tap(page, '#rack [data-v="25"]')
        self.latest(page, True, "Bet $25")
        self.set_shoe(page, ["8S", "2H", "8S", "KD", "3C", "8C"])

        page.locator("#hPlay").tap()
        self.latest(page, True, "Bet $25")
        page.locator("#bDeal").tap()
        first = self.latest(page, True, "Your turn")
        self.assertIn("8♠ 8♠", first["title"])
        self.assertEqual(first["badge"], "8♠ 8♠")
        self.assertIn("Dealer 2♥", first["detail"])
        self.assertEqual(first["tone"], "play")

        # Opening the table details requests another render of the same state.
        count = page.evaluate("tableMessages.length")
        page.locator("#tableGlance").tap()
        page.locator("#m-glance [data-close]").tap()
        self.assertEqual(page.evaluate("tableMessages.length"), count)

        page.locator('#acts [data-a="hit"]').tap()
        page.wait_for_function("tableMessages.at(-1)?.title.includes('3♣')")
        second = self.latest(page, True, "Your turn")
        self.assertIn("8♠ 8♠ 3♣", second["title"])
        self.assertEqual(second["badge"], "3♣")
        self.assertIn("Dealer 2♥", second["detail"])

        messages = page.evaluate("tableMessages.slice()")
        for state in messages:
            if not state["active"]:
                continue
            self.assertEqual(set(state), {"active", "title", "detail", "badge", "tone"})
            text = " ".join(state[field] for field in ("title", "detail", "badge"))
            self.assertNotIn("K♦", text)
            # The hole would give the dealer 12. The player's totals of 16 and
            # 19 are also private while the totals setting is off.
            self.assertNotRegex(text, r"\b(?:12|16|19)\b")
        self.assertTrue(any(state.get("title") == "Dealing" for state in messages))

        page.locator("#tableGlance").tap()
        page.locator("#glanceSettings").tap()
        page.locator("#oTotals").check()
        visible = self.latest(page, True, "Your turn · 19")
        self.assertEqual(visible["badge"], "19")
        self.assertIn("Dealer 2♥", visible["detail"])
        self.assertNotIn("K♦", str(visible))
        page.locator("#m-set [data-close]").tap()
        page.locator('#acts [data-a="stand"]').tap()
        result = self.latest(page, True, "Lost $25")
        self.assertEqual(result["tone"], "loss")
        expect(page.locator("#bDeal")).to_be_visible()
        page.locator("#bMenu").tap()
        page.locator("#bTrain").tap()
        self.latest(page, False)
        page.locator("#tBack").tap()
        self.latest(page, True, "Lost $25")
        page.locator("#bMenu").tap()
        page.locator("#bHome").tap()
        self.latest(page, False)
        messages = page.evaluate("tableMessages")
        self.assertTrue(all(a != b for a, b in zip(messages, messages[1:])))

    def test_native_ambience_uses_its_own_channel_without_claiming_now_playing(self):
        page = self.page(probe=MEDIA_PROBE)
        self.latest(page, False)
        page.locator("#hPlay").tap()
        self.latest(page, True, "Bets open")
        page.locator("#tableGlance").tap()
        page.locator("#glanceSettings").tap()
        expect(page.locator("#oSound")).to_be_checked()
        page.locator("#oAmbience").check()
        page.wait_for_function("ambienceRequests.at(-1) === true")
        page.locator("#m-set [data-close]").tap()
        table_tap(page, '#rack [data-v="25"]')
        self.latest(page, True, "Bet $25")
        self.assertEqual(page.evaluate("browserAmbience"), [])
        self.assertIsNone(page.evaluate("navigator.mediaSession?.metadata ?? null"))
        self.assertNotEqual(page.evaluate("navigator.mediaSession?.playbackState"), "playing")
        page.locator("#bMenu").tap()
        page.locator("#bHome").tap()
        page.wait_for_function("ambienceRequests.at(-1) === false")
        self.latest(page, False)
        requests = page.evaluate("ambienceRequests")
        self.assertTrue(all(type(state) is bool for state in requests))
        self.assertEqual(requests.count(True), 1)

    def test_table_still_plays_without_a_native_handler(self):
        page = self.page(native=False)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        self.assertFalse(page.evaluate("!!window.webkit?.messageHandlers?.queenCityTable"))
        page.locator("#hPlay").tap()
        table_tap(page, '#rack [data-v="25"]')
        self.set_shoe(page, ["TS", "9D", "KH", "8C"])
        page.locator("#hPlay").tap()
        page.locator("#bDeal").tap()
        page.locator('#acts [data-a="stand"]').tap()
        expect(page.locator("#roundResult strong")).to_have_text("You won $25", timeout=12000)
        self.assertEqual(errors, [])
