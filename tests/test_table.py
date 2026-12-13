from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit
import unittest

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "http://table.test"


def serve_checkout(route):
    url = urlsplit(route.request.url)
    if url.netloc != "table.test":
        route.abort()
        return
    path = ROOT / (url.path.lstrip("/") or "index.html")
    if path.is_file():
        route.fulfill(path=path)
    else:
        route.fulfill(status=404)


class TableTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        cls.browser = playwright.webkit.launch()
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        context = self.browser.new_context(viewport={"width": 440, "height": 956},
                                           is_mobile=True, has_touch=True)
        self.addCleanup(context.close)
        context.route("**/*", serve_checkout)
        self.page = context.new_page()
        self.page.goto(ORIGIN)
        self.page.locator("#hPlay").click()

    def saved(self, key):
        return self.page.evaluate("key => JSON.parse(localStorage.getItem(key))", key)

    def deal(self, sequence):
        self.page.locator('#rack [data-v="25"]').click()
        table = self.saved("bj-cincy-table")
        pos = table["pos"]
        encoded = table["shoe"]
        cards = [encoded[i:i + 2] for i in range(0, len(encoded), 2)]
        self.assertEqual(pos, 1, "The first card is burned")
        self.assertEqual(Counter(cards), {
            rank + suit: 8 for rank in "A23456789TJQK" for suit in "SHDC"
        })

        # Swap only the upcoming cards of the game's own shuffled shoe.
        for offset, card in enumerate(sequence, start=pos):
            source = cards.index(card, offset)
            cards[offset], cards[source] = cards[source], cards[offset]
        table["shoe"] = "".join(cards)
        self.page.evaluate(
            "table => localStorage.setItem('bj-cincy-table', JSON.stringify(table))", table
        )
        self.page.reload()
        self.page.locator("#hPlay").click()
        self.page.locator("#bDeal").click()
        return table["shoe"]

    def test_stats_split_solo_and_history_filters_blackjacks(self):
        self.deal(["AS", "9D", "KH", "AC"])
        self.page.wait_for_function("__bj.phase === 'betting' && !__bj.busy", timeout=30000)
        stats = self.saved("bj-cincy")["stats"]
        self.assertEqual(stats["by"]["solo"]["hands"], 1)
        self.assertEqual(stats["by"]["solo"]["bj"], 1)
        self.assertEqual(stats["by"]["shared"], {})
        journal = self.saved("qc21-history-v1")
        self.assertEqual(journal[0]["mode"], "solo")
        self.page.evaluate("__bj.openM('m-stats')")
        self.page.select_option("#statView", "shared")
        expect(self.page.locator("#statGrid div").first).to_contain_text("0")
        self.page.select_option("#statView", "solo")
        expect(self.page.locator("#statGrid div").nth(5)).to_contain_text("1")
        self.page.evaluate("document.querySelector('#m-stats').classList.remove('open')")
        self.page.locator("#journalLast").click()
        for option, rows in [("My blackjacks", 1), ("Dealer blackjacks", 0), ("Any blackjack", 1), ("Solo rounds", 1), ("Shared-table rounds", 0)]:
            self.page.select_option("#journalFilter", option)
            expect(self.page.locator("#journalRows details")).to_have_count(rows)

    def test_daily_shoe_is_the_same_everywhere_and_records_a_streak(self):
        self.page.evaluate("__bj.startDaily()")
        first = self.saved("bj-cincy-table")["shoe"]
        other = self.browser.new_context()
        self.addCleanup(other.close)
        other.route("**/*", serve_checkout)
        page = other.new_page()
        page.goto(ORIGIN)
        page.locator("#hPlay").click()
        page.evaluate("__bj.startDaily()")
        self.assertEqual(page.evaluate("JSON.parse(localStorage.getItem('bj-cincy-table')).shoe"), first)
        # The last of the 20 hands ends the daily shoe and starts a streak.
        self.page.evaluate("__bj.SH.hands = 19")
        self.page.locator('#rack [data-v="25"]').click()
        self.page.locator("#bDeal").click()
        self.page.evaluate("""() => new Promise(done => { const t = setInterval(() => {
            const ph = __bj.phase;
            if (ph === 'insurance' && !__bj.busy) document.querySelector('#bInsN').click();
            else if (ph === 'player' && !__bj.busy) document.querySelector('#acts [data-a="stand"]').click();
            else if (ph === 'betting' && !__bj.busy) { clearInterval(t); done(); }
        }, 100); })""")
        train = self.saved("bj-cincy")["train"]
        self.assertEqual(train["dly"]["n"], 1)
        self.assertEqual(train["dly"]["streak"], 1)
        self.assertIn("daily1", train["badges"])
        expect(self.page.locator("#shoeBody h2")).to_have_text("Daily shoe complete")

    def test_settled_round_survives_reload_exactly_once(self):
        shoe = self.deal(["TS", "9D", "KH", "9C"])
        glance = self.page.locator("#tableGlance")
        expect(glance).to_be_visible()
        expect(glance.locator("b")).to_have_text("Your turn")
        expect(glance.locator(".glanceBadge")).to_have_text("20")
        expect(glance.locator("small")).to_have_text("20 · Dealer 9")
        glance.tap()
        expect(self.page.locator("#glanceDetail")).to_have_text("20 · Dealer 9")
        expect(self.page.locator("#glanceShoe")).to_have_text("411 of 416 cards left")
        expect(self.page.locator("#glanceCount")).to_be_hidden()
        self.page.locator("#glanceSettings").tap()
        self.page.locator("#oTotals").uncheck()
        self.page.locator("#m-set [data-close]").tap()
        expect(glance.locator("small")).to_have_text("$25 wager · Dealer 9")
        expect(glance.locator(".glanceBadge use")).to_have_attribute("href", "#sS")
        self.page.locator('#acts [data-a="stand"]').click()
        expect(self.page.locator("#roundResult strong")).to_have_text("You won $25")
        expect(glance.locator("b")).to_have_text("Round complete")

        # A settings change saves during the result banner, before the cards clear.
        self.page.locator("#oTotals").dispatch_event("change")
        self.assertEqual(self.page.evaluate("__bj.phase"), "done")
        stats = self.saved("bj-cincy")["stats"]
        self.assertEqual((stats["hands"], stats["won"], stats["net"]), (1, 1, 25))
        journal = self.saved("qc21-history-v1")
        self.assertEqual(len(journal), 1)
        entry = journal[0]
        self.assertEqual((entry["net"], entry["risk"], entry["dealer"]), (25, 25, "9D9C"))
        self.assertEqual(len(entry["hands"]), 1)
        hand = entry["hands"][0]
        self.assertEqual((hand["cards"], hand["bet"], hand["result"]), ("TSKH", 25, "win"))

        self.page.reload()
        self.page.locator("#hPlay").click()
        self.page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
        expect(self.page.locator("#bank")).to_have_text("$1,025")
        expect(self.page.locator("#roundResult strong")).to_have_text("You won $25")
        expect(glance.locator("b")).to_have_text("Bets open")
        expect(self.page.locator("#bDeal")).to_have_text("Deal $25 again")
        expect(self.page.locator("#journalLast")).to_have_text("Hand history")
        self.assertEqual(self.saved("bj-cincy")["stats"], stats)
        self.assertEqual(self.saved("qc21-history-v1"), journal)
        restored = self.saved("bj-cincy-table")
        self.assertEqual(restored["shoe"], shoe)
        self.assertEqual(restored["pos"], 5)
        self.page.locator("#journalLast").click()
        expect(self.page.locator("#journalRows summary")).to_have_count(1)
        expect(self.page.locator("#journalRows summary strong")).to_have_text("+$25")
        self.page.locator("#m-journal [data-close]").tap()
        self.page.locator('#seats [data-k="ll"]').tap()
        expect(self.page.locator("#roundResult")).to_be_visible()
        self.page.locator('#rack [data-v="5"]').tap()
        expect(self.page.locator("#roundResult")).to_be_hidden()
        expect(self.page.locator("#seats .amt")).to_have_text("Lucky Lucky · $5")
        self.page.locator("#bUndo").tap()
        self.page.reload()
        self.page.locator("#hPlay").tap()
        expect(self.page.locator("#roundResult")).to_be_hidden()

    def enable_ez(self):
        self.page.evaluate("""() => {
            const opt = document.querySelector('#oEz');
            opt.checked = true;
            opt.dispatchEvent(new Event('change'));
            __bj.P.set.speed = 4;
        }""")

    def test_ez_bust_wins_and_restores_after_acceptance(self):
        self.enable_ez()
        self.deal(["TS", "6D", "9H", "QC", "TH"])
        self.page.locator("#ezAmount").fill("5")
        self.page.locator("#ezYes").tap()
        expect(self.page.locator('#acts [data-a="stand"]')).to_be_visible()
        self.page.reload()
        self.page.locator("#hPlay").tap()
        self.page.locator('#acts [data-a="stand"]').tap()
        self.page.wait_for_function("__bj.phase === 'betting'")
        entry = self.saved("qc21-history-v1")[0]
        self.assertEqual((entry["ezStake"], entry["ezNet"], entry["risk"], entry["net"]), (5, 5, 30, 30))
        self.assertEqual(self.saved("bj-cincy")["stats"]["sideNet"], 5)

    def test_ez_bust_rejects_oversize_and_loses_on_standing_dealer(self):
        self.enable_ez()
        self.deal(["TS", "6D", "9H", "QC", "5H"])
        amount = self.page.locator("#ezAmount")
        amount.fill("26")
        self.page.locator("#ezYes").tap()
        expect(self.page.locator("#toast")).to_contain_text("$25")
        expect(amount).to_be_visible()
        amount.fill("5")
        self.page.locator("#ezYes").tap()
        self.page.locator('#acts [data-a="stand"]').tap()
        self.page.wait_for_function("__bj.phase === 'betting'")
        entry = self.saved("qc21-history-v1")[0]
        self.assertEqual((entry["ezStake"], entry["ezNet"], entry["risk"], entry["net"]), (5, -5, 30, -30))

    def test_ez_bust_returns_stake_with_natural_even_when_buster_wins(self):
        self.enable_ez()
        self.page.locator('#seats [data-k="bu"]').tap()
        self.page.locator('#rack [data-v="5"]').tap()
        self.page.locator('#seats [data-k="main"]').tap()
        self.deal(["AS", "6D", "KH", "QC", "TH"])
        self.page.locator("#ezAmount").fill("3")
        self.page.locator("#ezYes").tap()
        self.page.wait_for_function("__bj.phase === 'betting'")
        entry = self.saved("qc21-history-v1")[0]
        self.assertEqual((entry["ezStake"], entry["ezNet"], entry["buster"], entry["risk"], entry["net"]),
                         (3, 0, 10, 33, 47.5))

    def test_repeat_can_be_edited_or_dealt_immediately(self):
        self.deal(["TS", "9D", "KH", "9C"])
        self.page.locator('#acts [data-a="stand"]').click()
        self.page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
        receipt = self.page.locator("#roundResult")
        expect(receipt).to_be_visible()
        self.page.locator("#tableGlance").tap()
        expect(self.page.locator("#acc")).to_have_text("Session strategy · 1 by the book out of 1 decision")
        self.page.locator("#m-glance [data-close]").tap()
        expect(self.page.locator("#bClear")).to_be_hidden()
        self.page.locator("#bRebet").tap()
        expect(receipt).to_be_hidden()
        expect(self.page.locator("#bDeal")).to_have_text("Deal $25")
        expect(self.page.locator("#bUndo")).to_be_enabled()
        self.assertEqual(self.page.evaluate("__bj.pos"), 5)
        self.page.locator("#bClear").tap()
        expect(receipt).to_be_hidden()
        expect(self.page.locator("#bDeal")).to_have_text("Deal $25 again")
        self.page.locator("#bDeal").tap()
        self.page.wait_for_function("__bj.pos > 5")
        expect(receipt).to_be_hidden()
        self.assertEqual(self.saved("bj-cincy-table")["last"]["main"], 25)

    def test_only_valid_wagers_enable_deal_and_ready(self):
        deal = self.page.locator("#bDeal")
        expect(deal).to_be_disabled()
        self.page.locator('#seats [data-k="ll"]').tap()
        expect(self.page.locator("#seats .amt")).to_have_text("Tap chips for Lucky Lucky")
        self.page.locator('#rack [data-v="5"]').tap()
        expect(deal).to_be_disabled()
        expect(self.page.locator("#tgtTxt")).to_contain_text("Add a main bet")
        self.page.locator('#seats [data-k="main"]').tap()
        self.page.locator('#rack [data-v="5"]').tap()
        expect(deal).to_be_disabled()
        expect(self.page.locator("#tgtTxt")).to_contain_text("Add $10")
        self.page.evaluate("Object.assign(__bj.NET, {on:true, client:true})")
        self.page.locator('#rack [data-v="25"]').tap()
        expect(deal).to_have_text("Ready $35")
        deal.tap()
        expect(deal).to_have_text("Waiting…")
        expect(self.page.locator("#bUndo")).to_be_hidden()
        self.assertEqual(self.page.evaluate("__bj.pos"), 1)
        self.assertEqual(self.page.evaluate("__bj.NET.readyMe"), True)

    def test_main_only_repeat_and_buy_in_match_the_available_bankroll(self):
        self.page.locator('#rack [data-v="25"]').tap()
        self.page.locator("#bClear").tap()
        for bank in (25, 5):
            self.page.evaluate("""amount => {
                const player = JSON.parse(localStorage.getItem('bj-cincy'));
                const table = JSON.parse(localStorage.getItem('bj-cincy-table'));
                player.bank = amount;
                table.last = {main: 25, ll: 5, bu: 0};
                localStorage.setItem('bj-cincy', JSON.stringify(player));
                localStorage.setItem('bj-cincy-table', JSON.stringify(table));
            }""", bank)
            self.page.reload()
            self.page.locator("#hPlay").tap()
            if bank == 25:
                expect(self.page.locator("#bDeal")).to_have_text("Deal $25 main only")
                self.page.locator("#bRebet").tap()
                self.assertEqual(self.page.evaluate("__bj.bets"), {"main":25,"ll":0,"bu":0,"tri":0})
                self.page.locator("#bClear").tap()
            else:
                expect(self.page.locator("#bDeal")).to_be_hidden()
                expect(self.page.locator("#bRebet")).to_be_hidden()
                expect(self.page.locator("#bBuy")).to_be_visible()
                expect(self.page.locator('#rack [data-v="1"]')).to_be_disabled()

    def test_natural_announces_player_and_pays_three_to_two(self):
        self.deal(["AS", "9D", "KH", "8C"])
        expect(self.page.locator("#bj-call")).to_be_visible()
        expect(self.page.locator("#bj-call strong")).to_have_text("You")
        expect(self.page.locator("#bj-call small")).to_have_text("Pays 3 to 2 · +$37.50")
        expect(self.page.locator("#bj-live")).to_contain_text("Blackjack")
        expect(self.page.locator("#roundResult strong")).to_have_text("You won $37.50", timeout=12000)
        expect(self.page.locator("#bank")).to_have_text("$1,037.50")
        entry, = self.saved("qc21-history-v1")
        self.assertEqual((entry["main"], entry["net"], entry["hands"][0]["result"]), (37.5, 37.5, "bj"))

    def test_insurance_cost_uses_only_exposed_cards(self):
        self.deal(["TS", "AD", "KH", "QC"])
        self.page.locator("#bInsY").click()
        expect(self.page.locator("#roundResult strong")).to_have_text("Broke even · $0", timeout=12000)

        # The player can see two tens and one ace. Burn and hole are both unknown.
        p_ten = (8 * 16 - 2) / (8 * 52 - 3)
        expected_cost = 12.50 * (1 - 3 * p_ten)
        report = self.saved("bj-cincy-table")["SH"]
        self.assertEqual((report["dec"], report["ok"]), (1, 0))
        self.assertAlmostEqual(report["cost"], expected_cost)
        entry, = self.saved("qc21-history-v1")
        self.assertEqual((entry["main"], entry["insurance"], entry["net"]), (-25, 25, 0))

    def touch_drag(self, source, destination, cancel=False):
        def touch_event(locator, event):
            box = locator.bounding_box()
            locator.dispatch_event(event, {
                "pointerId": 7, "pointerType": "touch", "isPrimary": True,
                "clientX": box["x"] + box["width"] / 2,
                "clientY": box["y"] + box["height"] / 2,
            })

        touch_event(source, "pointerdown")
        touch_event(destination, "pointermove")
        expect(self.page.locator(".chip.drag")).to_be_visible()
        touch_event(destination, "pointercancel" if cancel else "pointerup")

    def test_canceled_chip_drag_preserves_wager_and_refund_survives_reload(self):
        main = self.page.locator('#seats [data-k="main"]')
        rack_chip = self.page.locator('#rack [data-v="25"]')
        rack_chip.tap()
        expect(self.page.locator("#tableGlance b")).to_have_text("Bet $25")
        self.page.locator('#rack [data-v="5"]').tap()
        self.touch_drag(main, rack_chip, cancel=True)
        expect(self.page.locator("#betv")).to_have_text("$30")
        expect(self.page.locator("#bank")).to_have_text("$970")

        self.touch_drag(main, rack_chip)
        expect(self.page.locator("#betv")).to_have_text("$25")
        self.page.reload()
        self.page.locator("#hPlay").tap()
        expect(self.page.locator("#betv")).to_have_text("$25")
        expect(self.page.locator("#bank")).to_have_text("$975")
        self.page.locator("#bUndo").tap()
        expect(self.page.locator("#betv")).to_have_text("$0")
        expect(self.page.locator("#bank")).to_have_text("$1,000")

    def test_card_style_is_saved_and_brings_its_back(self):
        self.page.evaluate("__bj.openM('m-look')")
        self.page.locator('#m-look .st-tabs [data-pane="cards"]').click()
        self.page.locator('#swDeck [data-v="modern"]').click()
        expect(self.page.locator('#swDeck [data-v="modern"]')).to_have_attribute('aria-pressed', 'true')
        look = self.saved("bj-cincy")["set"]["look"]
        self.assertEqual((look["deck"], look["back"]), ("modern", "modern"))
        # The back can still be changed on its own.
        self.page.locator('#swBack [data-v="blue"]').click()
        self.page.reload()
        self.assertEqual(self.page.evaluate("document.documentElement.dataset.deck"), "modern")
        self.assertEqual(self.saved("bj-cincy")["set"]["look"]["back"], "blue")
        self.page.locator("#hPlay").click()
        self.page.locator('#rack [data-v="25"]').click()
        self.page.locator("#bDeal").click()
        self.page.wait_for_function("document.querySelectorAll('#table .card').length >= 3")
        self.assertTrue(self.page.evaluate(
            "getComputedStyle(document.querySelector('#table .card .front .md')).display !== 'none'"))
        self.assertEqual(self.page.evaluate(
            "getComputedStyle(document.querySelector('#table .card .front .cl')).display"), 'none')

    def test_customize_screen_opens_from_lobby_and_restyles_the_table(self):
        page = self.page
        page.reload()
        # The standard table leaves every customization variable unset.
        self.assertEqual(page.evaluate("document.documentElement.style.getPropertyValue('--lt')"), '')
        page.locator('#hLook').click()
        expect(page.locator('#m-look')).to_have_class('modal open')
        expect(page.locator('#stLooks [data-look="queen"]')).to_have_attribute('aria-pressed', 'true')
        page.locator('#stLooks [data-look="modern"]').click()
        expect(page.locator('#stLooks [data-look="modern"]')).to_have_attribute('aria-pressed', 'true')
        look = self.saved("bj-cincy")["set"]["look"]
        self.assertEqual((look["deck"], look["suits"], look["light"], look["chipfin"]), ("modern", "four", "neon", "vivid"))
        root = page.evaluate("""() => {const d = document.documentElement, s = getComputedStyle(d);
            return {deck: d.dataset.deck, suits: d.dataset.suits, chip: d.dataset.chipfin, lt: s.getPropertyValue('--lt'),
                    weave: s.getPropertyValue('--weave').trim(), clubs: s.getPropertyValue('--suit-C').trim()}}""")
        self.assertEqual((root["deck"], root["suits"], root["chip"], root["weave"]), ("modern", "four", "vivid", "none"))
        self.assertTrue(root["lt"] and root["clubs"])
        # Moving a lighting slider turns the preset into the player's own.
        page.locator('#m-look .st-tabs [data-pane="light"]').click()
        page.locator('#lBright').fill('30')
        expect(page.locator('#segLight [data-v="custom"]')).to_have_attribute('aria-pressed', 'true')
        self.assertEqual(self.saved("bj-cincy")["set"]["look"]["bright"], 30)
        page.locator('#m-look .st-done').click()
        expect(page.locator('#m-look')).not_to_have_class('modal open')
        expect(page.locator('#home')).to_be_visible()
        page.reload()
        self.assertEqual(page.evaluate("document.documentElement.dataset.suits"), "four")
        page.locator('#hPlay').click()
        page.locator('#rack [data-v="25"]').click()
        page.locator('#bDeal').click()
        page.wait_for_function("document.querySelectorAll('#table .card').length >= 3")
        fill = page.evaluate("""() => [...document.querySelectorAll('#table .card .front svg')].map(s => getComputedStyle(s).fill)""")
        self.assertTrue(fill)
        # Reset brings back the house table and clears every variable again.
        page.evaluate("__bj.openM('m-look')")
        page.locator('#bClassic').click()
        self.assertEqual(page.evaluate("""() => {const d = document.documentElement;
            return [d.style.getPropertyValue('--lt'), d.dataset.suits || '', d.dataset.chipfin || '', d.dataset.deck]}"""), ['', '', '', 'classic'])

    def test_customize_waits_while_it_is_your_turn(self):
        self.deal(["5S", "9H", "6D", "7C"])
        self.page.wait_for_function("__bj.phase === 'player'")
        self.page.evaluate("__bj.openM('m-look')")
        expect(self.page.locator('#m-look')).not_to_have_class('modal open')
