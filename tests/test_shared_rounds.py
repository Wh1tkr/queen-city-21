import hashlib
import re
import unittest
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from test_multiplayer_relay import BLOCK_PEER, relay_room


def open_sheet(page, name):
    page.locator('#bMenu').click()
    page.locator(f'[data-open="{name}"]').click()


def close_sheet(page, name):
    page.locator(f'#{name} [data-close]').last.click()


def stage_hand(page, sequence):
    page.locator('#rack [data-v="25"]').click()
    page.evaluate("""sequence => {
      const table = JSON.parse(localStorage.getItem('bj-cincy-table'));
      const cards = table.shoe.match(/../g);
      sequence.forEach((card, offset) => {
        const to = table.pos + offset, from = cards.indexOf(card, to);
        if (from < 0) throw Error('Missing card ' + card);
        [cards[to], cards[from]] = [cards[from], cards[to]];
      });
      table.shoe = cards.join('');
      localStorage.setItem('bj-cincy-table', JSON.stringify(table));
    }""", sequence)
    page.reload()
    page.locator('#hPlay').click()


class BuildTests(unittest.TestCase):
    def test_update_marker_matches_game_contents(self):
        source = (Path(__file__).resolve().parents[1] / 'index.html').read_bytes()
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
        page.locator('#hPlay').click()
        return page

    def host(self, page):
        open_sheet(page, 'm-play')
        page.locator('[data-own="1"]').click()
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
        expect(host.locator('#roundResult strong')).to_have_text('You won $25')
        host.locator('#oTotals').dispatch_event('change')
        self.assertEqual(host.evaluate("JSON.parse(localStorage.getItem('bj-cincy')).bank"), 1025)
        self.assertEqual(host.evaluate("localStorage.getItem('bj-cincy-table')"), original_shoe)
        host.reload()
        host.locator('#hPlay').click()
        self.assertEqual(host.evaluate('__bj.P.bank + __bj.bets.main'), 1025)
        self.assertEqual(host.evaluate("JSON.parse(localStorage.getItem('qc21-history-v1')).map(h=>h.net)"), [25])

    def test_deal_locked_until_connection_succeeds_or_fails(self):
        for host_request in [True, False]:
            with self.subTest(host=host_request):
                page = self.phone()
                held = []
                endpoint = 'host' if host_request else 'join'
                page.route('**/table/' + endpoint, lambda route: held.append(route))
                page.locator('#rack [data-v="25"]').click()
                open_sheet(page, 'm-play')
                if host_request:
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
        open_sheet(page, 'm-set')
        for table in ['high', 'floor', 'high']:
            page.locator('#oTable').select_option(table)
        close_sheet(page, 'm-set')
        self.assertEqual(page.evaluate(balances), original)
        page.locator('#rack [data-v="25"]').click()
        page.locator('#rack [data-v="25"]').click()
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
        guest.locator('#rack [data-v="1000"]').click()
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
        guest.locator('#rack [data-v="1000"]').click()
        guest.locator('#bDeal').click()
        host.wait_for_function('__bj.NET.ready.size===1')
        self.assertEqual(host.evaluate('[...__bj.NET.ready.values()][0].bank'), 1000)
        host.locator('#bDeal').click()
        guest.locator('#acts [data-a="double"]').click()
        host.locator('#acts [data-a="stand"]').click()
        guest.wait_for_function("localStorage.getItem('qc21-history-v1') !== null")
        entry = guest.evaluate("JSON.parse(localStorage.getItem('qc21-history-v1'))[0]")
        self.assertEqual([d['action'] for d in entry['decisions']], ['double'])
        self.assertEqual(entry['risk'], 2000)
        self.assertTrue(entry['hands'][0]['doubled'])
