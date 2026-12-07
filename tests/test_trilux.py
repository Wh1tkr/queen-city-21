"""TriLux settlement through the phone table, saved journal and upload."""
import unittest

from playwright.sync_api import expect, sync_playwright

from test_table import serve_checkout


class TriLuxTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        cls.browser = playwright.webkit.launch()
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        context = self.browser.new_context(viewport={"width": 440, "height": 956},
                                           is_mobile=True, has_touch=True, reduced_motion="reduce")
        self.addCleanup(context.close)
        context.route("**/*", serve_checkout)
        # Capture the serialized payload locally after the actual outbox flush.
        context.add_init_script("""
            if (!localStorage.getItem('qc21-share-rounds')) localStorage.setItem('qc21-share-rounds', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
            const originalFetch = window.fetch.bind(window);
            window.sentRounds = [];
            window.fetch = (url, init) => {
                const path = new URL(url, location.href).pathname;
                if (init?.method === 'POST' && path.endsWith('/session'))
                    return Promise.resolve(Response.json({token: 'test-token'}));
                if (init?.method === 'POST' && path.endsWith('/rounds')) {
                    sentRounds.push(...JSON.parse(init.body).rounds);
                    return Promise.resolve(Response.json({accepted: true}));
                }
                return originalFetch(url, init);
            };
        """)
        self.page = context.new_page()
        self.page.goto("https://table.test")
        self.page.locator("#hPlay").tap()

    def deal(self, sequence, other_bets=False):
        page = self.page
        page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
        page.locator('#seats [data-k="main"]').tap()
        page.locator('#rack [data-v="25"]').tap()
        for bet in (("tri", "ll", "bu") if other_bets else ("tri",)):
            page.locator(f'#seats [data-k="{bet}"]').tap()
            page.locator('#rack [data-v="5"]').tap()
        page.evaluate("""sequence => {
            const profile = JSON.parse(localStorage.getItem('bj-cincy'));
            Object.assign(profile.set, {speed: 3, sound: false});
            localStorage.setItem('bj-cincy', JSON.stringify(profile));
            const table = JSON.parse(localStorage.getItem('bj-cincy-table'));
            const cards = table.shoe.match(/../g);
            sequence.forEach((card, offset) => {
                const pos = table.pos + offset, source = cards.indexOf(card, pos);
                if (source < 0) throw Error('Fixture card unavailable: ' + card);
                [cards[pos], cards[source]] = [cards[source], cards[pos]];
            });
            table.shoe = cards.join('');
            localStorage.setItem('bj-cincy-table', JSON.stringify(table));
        }""", sequence)
        page.reload()
        page.locator("#hPlay").tap()
        page.locator("#bDeal").tap()

    def settled(self):
        page = self.page
        page.wait_for_function("sentRounds.length === 1 && __bj.phase === 'betting' && !__bj.busy")
        return page.evaluate("""() => ({
            entry: JSON.parse(localStorage.getItem('qc21-history-v1'))[0],
            stats: JSON.parse(localStorage.getItem('bj-cincy')).stats,
            event: sentRounds[0]
        })""")

    def test_straight_flush_pays_once_even_when_dealer_has_blackjack(self):
        self.deal(["JH", "QH", "KH", "AS"], other_bets=True)
        result = self.settled()
        entry, event = result["entry"], result["event"]
        self.assertEqual((entry["tri"], entry["trilux"], entry["net"], entry["risk"]), (5, 125, 90, 40))
        self.assertEqual((result["stats"]["sideBets"], result["stats"]["sideNet"]), (3, 115))
        self.assertEqual([event[k] for k in ("version", "triluxStake", "triluxNet", "ezBustStake",
                                             "ezBustNet", "luckyNet", "busterNet", "mainNet", "risk", "net")],
                         [2, 500, 12500, 0, 0, -500, -500, -2500, 4000, 9000])
        expect(self.page.locator("#bank")).to_have_text("$1,090")
        expect(self.page.locator("#roundResult")).to_contain_text("TriLux")
        self.page.locator("#bRebet").tap()
        self.assertEqual(self.page.evaluate("__bj.bets"), {"main": 25, "tri": 5, "ll": 5, "bu": 5})

    def test_other_payouts_and_ace_boundaries(self):
        for cards, odds, player_natural in [
            (["7H", "7H", "7H", "KC"], 15, False),  # suited trips also form a flush
            (["AH", "2D", "3H", "QC", "9C"], 10, False),
            (["QH", "KS", "AC", "8D"], 10, True),
            (["2H", "8H", "KH", "JC"], 5, False),
            (["KH", "2D", "AC", "TC"], -1, True),  # K-A-2 cannot wrap
        ]:
            with self.subTest(cards=cards):
                self.deal(cards)
                if not player_natural:
                    self.page.locator('#acts [data-a="stand"]').tap()
                result = self.settled()
                self.assertEqual(result["entry"]["trilux"], odds * 5)
                self.assertEqual(result["event"]["triluxNet"], odds * 500)
