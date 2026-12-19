import hashlib
import json
import re
import unittest
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from test_table import edit_saved_game, table_tap, wait_for_game

from test_multiplayer_relay import BLOCK_PEER, relay_room


def open_sheet(page, name):
    page.locator('#bMenu').click()
    page.locator(f'[data-open="{name}"]').click()


def close_sheet(page, name):
    page.locator(f'#{name} [data-close]').last.click()


def stage_hand(page, sequence):
    table_tap(page, '#rack [data-v="25"]')
    edit_saved_game(page, """({table}, sequence) => {
      const cards = table.shoe.match(/../g);
      sequence.forEach((card, offset) => {
        const to = table.pos + offset, from = cards.indexOf(card, to);
        if (from < 0) throw Error('Missing card ' + card);
        [cards[to], cards[from]] = [cards[from], cards[to]];
      });
      table.shoe = cards.join('');
    }""", sequence)
    page.reload()
    wait_for_game(page)
    page.locator('#hPlay').click()


class BuildTests(unittest.TestCase):
    def test_update_marker_matches_game_contents(self):
        # The marker is hashed with LF line endings, so a Windows checkout with CRLF still matches.
        source = (Path(__file__).resolve().parents[1] / 'index.html').read_bytes().replace(b'\r\n', b'\n')
        marker = re.search(rb"const BUILD='([^']+)'", source)
        start, end = marker.span(1)
        digest = hashlib.sha256(source[:start] + source[end:]).hexdigest()[:12]
        expected = 'Queen City 21 · ' + digest
        self.assertEqual(marker[1].decode(), expected, f"Set BUILD to {expected}")


class SharedRoundTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        cls.browser = playwright.webkit.launch()
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.route = relay_room()

    def phone(self, fast_timeout=False):
        ctx = self.browser.new_context(viewport={'width': 440, 'height': 956},
                                       is_mobile=True, has_touch=True, reduced_motion='reduce')
        self.addCleanup(ctx.close)
        ctx.add_init_script(BLOCK_PEER)
        if fast_timeout:
            ctx.add_init_script("""const originalTimeout = window.setTimeout;
                window.setTimeout = (fn, ms, ...args) =>
                    originalTimeout(fn, ms === 45000 ? 2500 : ms, ...args);""")
        ctx.route('**/*', self.route)
        page = ctx.new_page()
        page.goto('https://table.test')
        wait_for_game(page)
        page.locator('#hPlay').click()
        return page

    def host(self, page):
        open_sheet(page, 'm-play')
        page.locator('[data-own="1"]').click()
        page.locator('#mpTab [data-tab="host"]').click()
        page.locator('#bHost').click()
        page.wait_for_function('__bj.NET.host')
        close_sheet(page, 'm-play')
        return page.evaluate('__bj.NET.code')

    def join(self, page, code):
        open_sheet(page, 'm-play')
        page.locator('[data-own="1"]').click()
        page.locator('#oCode').fill(code)
        page.locator('#bJoin').click()
        page.wait_for_function('__bj.NET.client')

    def test_shared_payout_survives_reload_at_receipt(self):
        host = self.phone()
        stage_hand(host, ['TS', '9D', 'KH', '9C'])
        original_shoe = host.evaluate("localStorage.getItem('bj-cincy-table')")
        self.host(host)
        host.locator('#bDeal').click()
        host.locator('#acts [data-a="stand"]').click()
        receipt = host.locator('#roundResult')
        expect(receipt).to_be_visible(timeout=20000)
        expect(receipt.locator('strong')).to_have_text('You won $25')
        host.locator('#oTotals').dispatch_event('change')
        self.assertEqual(host.evaluate("JSON.parse(localStorage.getItem('bj-cincy')).bank"), 1025)
        # Shared hands never save the table. Hosting only marks the saved solo table as dealt from.
        saved = host.evaluate("JSON.parse(localStorage.getItem('bj-cincy-table'))")
        self.assertEqual(saved.pop('hosted'), 1)
        self.assertEqual(saved, json.loads(original_shoe))
        host.reload()
        wait_for_game(host)
        host.locator('#hPlay').click()
        self.assertEqual(host.evaluate('__bj.P.bank + __bj.bets.main'), 1025)
        self.assertEqual(host.evaluate("JSON.parse(localStorage.getItem('qc21-history-v1')).map(h=>h.net)"), [25])
        # A reload while hosting must not rewind the shoe to cards the table has already seen.
        self.assertEqual(host.evaluate('__bj.pos'), 1)
        host.locator('#oTotals').dispatch_event('change')
        fresh = host.evaluate("JSON.parse(localStorage.getItem('bj-cincy-table'))")
        self.assertNotIn('hosted', fresh)
        self.assertNotEqual(fresh['shoe'], saved['shoe'])

    def test_deal_locked_until_connection_succeeds_or_fails(self):
        for host_request in [True, False]:
            with self.subTest(host=host_request):
                page = self.phone()
                held = []
                endpoint = 'host' if host_request else 'join'
                page.route('**/table/' + endpoint, lambda route: held.append(route))
                table_tap(page, '#rack [data-v="25"]')
                open_sheet(page, 'm-play')
                if host_request:
                    page.locator('#mpTab [data-tab="host"]').click()
                    page.locator('#bHost').click()
                else:
                    page.locator('#oCode').fill('ABC234')
                    page.locator('#bJoin').click()
                close_sheet(page, 'm-play')
                expect(page.locator('#bDeal')).to_be_disabled()
                page.locator('#bDeal').dispatch_event('click')
                self.assertEqual(page.evaluate('[__bj.phase, __bj.P.bank]'), ['betting', 975])
                if host_request:
                    held[0].fulfill(json={'code': 'ABC234', 'owner': 'test-host'})
                    page.wait_for_function('__bj.NET.host')
                    self.assertEqual(page.evaluate('[__bj.P.stash, __bj.P.bank]'), [1000, 2500])
                else:
                    held[0].fulfill(status=404, json={'error': 'missing'})
                    expect(page.locator('#bDeal')).to_be_enabled()
                    self.assertEqual(page.evaluate('[__bj.P.bank, __bj.bets.main]'), [975, 25])

    def test_bot_bets_follow_new_limits_and_preserve_balances(self):
        page = self.phone()
        open_sheet(page, 'm-play')
        page.locator('#oBots').select_option('4')
        close_sheet(page, 'm-play')
        page.wait_for_function('__bj.PLS.slice(1).length===4 && __bj.PLS.slice(1).every(p=>p.bets.main)')
        balances = "__bj.PLS.slice(1).map(p=>p.bank+Object.values(p.bets).reduce((a,b)=>a+b,0))"
        original = page.evaluate(balances)
        open_sheet(page, 'm-look')
        page.locator('[data-maker-view="cinematic"]').click()
        page.locator('[data-studio-jump="studioRules"]').click()
        for table in ['high', 'floor', 'high']:
            page.locator('#oTable').select_option(table)
        close_sheet(page, 'm-look')
        self.assertEqual(page.evaluate(balances), original)
        table_tap(page, '#rack [data-v="25"]')
        table_tap(page, '#rack [data-v="25"]')
        page.locator('#bDeal').click()
        page.wait_for_function('__bj.PLS.slice(1).every(p=>p.hands.length)')
        self.assertTrue(all(v >= 50 for v in page.evaluate('__bj.PLS.slice(1).map(p=>p.hands[0].bet)')))

    def test_late_join_ready_purchase_and_automatic_stand(self):
        host, guest = self.phone(fast_timeout=True), self.phone()
        stage_hand(host, ['2S','4D','3H','6C','7D', '5S','TS','6H','6D','KH','9C','5H'])
        code = self.host(host)
        host.locator('#bDeal').click()
        host.locator('#acts [data-a="stand"]').click()
        host.wait_for_function("__bj.phase==='betting'")
        self.join(guest, code)
        self.assertEqual(host.evaluate('__bj.rc'), 4)
        self.assertEqual(guest.evaluate('[__bj.rc,__bj.pos]'), host.evaluate('[__bj.rc,__bj.pos]'))
        table_tap(guest, '#rack [data-v="1000"]')
        guest.locator('#bDeal').click()
        host.wait_for_function('__bj.NET.ready.size===1')
        guest.locator('#bMenu').click()
        expect(guest.locator('#bBuyMenu')).to_be_disabled()
        close_sheet(guest, 'm-menu')
        self.assertEqual(guest.evaluate('__bj.P.bank'), host.evaluate('[...__bj.NET.ready.values()][0].bank'))
        host.locator('#bDeal').click()
        guest.wait_for_function("__bj.phase==='player'")
        host.locator('#acts [data-a="stand"]').click()
        for page in (guest, host):
            page.wait_for_function("__bj.phase==='betting'")
        journal = "JSON.parse(localStorage.getItem('qc21-history-v1'))[0]"
        self.assertEqual(guest.evaluate(journal + '.decisions'), [])
        self.assertEqual(guest.evaluate('__bj.P.stats.dec'), 0)
        self.assertEqual(guest.evaluate(journal + '.hands[0].cards'), '5S6D')
        self.assertEqual(host.evaluate(journal + '.decisions[0].action'), 'stand')
        self.assertEqual(guest.evaluate('[__bj.rc,__bj.pos]'), host.evaluate('[__bj.rc,__bj.pos]'))

    def test_buy_before_ready_funds_a_guest_double(self):
        host, guest = self.phone(), self.phone()
        stage_hand(host, ['5S','TS','6H','6D','KH','9C','5H','TD'])
        self.join(guest, self.host(host))
        guest.locator('#bMenu').click()
        guest.locator('#bBuyMenu').click()
        guest.locator('[data-buy="1000"]').click()
        table_tap(guest, '#rack [data-v="1000"]')
        guest.locator('#bDeal').click()
        host.wait_for_function('__bj.NET.ready.size===1')
        self.assertEqual(host.evaluate('[...__bj.NET.ready.values()][0].bank'), 1000)
        host.locator('#bDeal').click()
        guest.locator('#acts [data-a="double"]').click()
        host.locator('#acts [data-a="stand"]').click()
        guest.wait_for_function("JSON.parse(localStorage.getItem('qc21-history-v1') || '[]').length === 1")
        entry = guest.evaluate("JSON.parse(localStorage.getItem('qc21-history-v1'))[0]")
        self.assertEqual([d['action'] for d in entry['decisions']], ['double'])
        self.assertEqual(entry['risk'], 2000)
        self.assertTrue(entry['hands'][0]['doubled'])


def stand_all(*pages):
    """Stand every hand, on whichever phone has the turn, until the round is over everywhere."""
    for _ in range(200):
        if all(p.evaluate("__bj.phase==='betting'") for p in pages):
            return
        for p in pages:
            if p.evaluate("__bj.phase==='player'&&!__bj.busy"):
                p.locator('#acts [data-a="stand"]').click()
        pages[0].wait_for_timeout(150)
    raise AssertionError('round did not finish')


class SharedTableSafetyTests(unittest.TestCase):
    """Cards, chips and table text at a shared table: what a guest's phone may know and what the dealer trusts."""
    setUpClass = classmethod(SharedRoundTests.setUpClass.__func__)
    setUp = SharedRoundTests.setUp
    phone = SharedRoundTests.phone
    host = SharedRoundTests.host
    join = SharedRoundTests.join

    def test_guest_learns_each_card_only_when_it_is_dealt(self):
        host, guest = self.phone(), self.phone()
        stage_hand(host, ['TS', '9D', 'KH', '7C', '8C', '2H'])
        code = self.host(host)
        self.join(guest, code)
        table_tap(guest, '#rack [data-v="25"]')
        guest.locator('#bDeal').click()
        host.wait_for_function('__bj.NET.ready.size===1')
        host.locator('#bDeal').click()
        guest.wait_for_function("__bj.dealer.cards.length===2&&__bj.hands.length&&__bj.hands[0].cards.length===2")
        self.assertEqual(guest.evaluate('__bj.shoeLen'), 0)
        self.assertTrue(guest.evaluate('__bj.dealer.cards[1].unknown===true'))
        stand_all(host, guest)
        journal = "JSON.parse(localStorage.getItem('qc21-history-v1'))[0].dealer"
        self.assertEqual(guest.evaluate(journal), host.evaluate(journal))
        self.assertEqual(guest.evaluate('[__bj.rc,__bj.pos,__bj.tensSeen]'), host.evaluate('[__bj.rc,__bj.pos,__bj.tensSeen]'))

    def test_shared_win_is_saved_before_the_chips_finish_flying(self):
        host = self.phone()
        stage_hand(host, ['TS', '9D', 'KH', '9C'])
        self.host(host)
        host.locator('#bDeal').click()
        host.locator('#acts [data-a="stand"]').click()
        host.wait_for_function("""document.querySelector('.wager-settlement.credit') &&
            JSON.parse(localStorage.getItem('bj-cincy')).bank===1025""")

    def test_dealer_keeps_its_own_count_of_a_guests_chips(self):
        host, guest = self.phone(), self.phone()
        code = self.host(host)
        self.join(guest, code)
        guest.evaluate("__bj.NET.hc.send({t:'ready',bets:{main:25,ll:0,tri:0,bu:0},bank:999999})")
        host.wait_for_function('__bj.NET.ready.size===1')
        funds = host.evaluate('__bj.PLS.find(p=>p.kind==="net").funds')
        self.assertEqual(host.evaluate('[...__bj.NET.ready.values()][0].bank'), funds - 25)
        guest.evaluate("__bj.NET.hc.send({t:'bets',bets:{main:100000,ll:0,tri:0,bu:0},bank:999999})")
        guest.wait_for_timeout(1500)
        self.assertEqual(host.evaluate('[...__bj.NET.ready.values()][0].bets.main'), 25)

    def test_table_rules_from_a_host_are_checked_before_use(self):
        page = self.phone()
        clean = page.evaluate("""__bj.sanTb({name:'<img src=x onerror=alert(1)>',decks:8,h17:true,das:true,bjp:1.5,
            min:15,max:1000,smax:100,edge:'<b>x</b>',bu:'about 5.5%'})""")
        self.assertNotIn('<', clean['name'])
        self.assertEqual(clean['edge'], '')
        self.assertEqual(clean['bu'], 'about 5.5%')
        self.assertIsNone(page.evaluate("__bj.sanTb({name:'x',decks:7,min:15,max:1000,smax:100})"))
