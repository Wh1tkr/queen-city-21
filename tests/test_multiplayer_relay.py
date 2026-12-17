import unittest
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from test_table import serve_checkout, wait_for_game


BLOCK_PEER = """
Object.defineProperty(window, 'Peer', {get() { throw Error('PeerJS is unavailable'); }});
Object.defineProperty(window, 'RTCPeerConnection', {value: undefined});
localStorage.setItem('qc21-share-rounds', 'off');
"""


def relay_room():
    channels = {}
    room = {}
    offers = {}

    def route(request):
        path = urlsplit(request.request.url).path
        if path == '/table/host':
            room['key'] = request.request.post_data_json['key']
            request.fulfill(json={'code': 'ABC234', 'owner': 'test-host'})
        elif path == '/table/join':
            offer = request.request.post_data_json
            assert offer['code'] == 'ABC234'
            channel = f'{len(channels)+1:032x}'
            token = 'table1.1999999999.' + channel + '.' + 'b' * 64
            channels['Bearer ' + token] = [{}, {}]
            offers[channel] = {'key': offer['key'], 'channel': channel, 'token': token}
            request.fulfill(json={'key': room['key'], 'token': token})
        elif path == '/table/poll':
            assert request.request.headers['authorization'] == 'Bearer test-host'
            for channel in request.request.post_data_json['ack']:
                offers.pop(channel, None)
            request.fulfill(json={'offers': list(offers.values())})
        elif path == '/table/close':
            room.clear()
            request.fulfill(json={})
        elif path == '/table/exchange':
            packets = channels[request.request.headers['authorization']]
            data = request.request.post_data_json
            side = data['side']
            if 'payload' in data:
                packets[side][data['seq']] = data['payload']
            rows = [{'seq': seq, 'payload': body}
                    for seq, body in sorted(packets[1 - side].items()) if seq > data['after']]
            request.fulfill(json={'packets': rows[:4]})
        else:
            serve_checkout(request)

    return route


def relay_players(browser, **context_options):
    # Each simulated person owns a separate browser profile, just like the
    # separate phones/laptops at a real shared table. Share only the relay.
    route = relay_room()
    pages = []
    for _ in range(2):
        context = browser.new_context(**context_options)
        context.add_init_script(BLOCK_PEER)
        context.route('**/*', route)
        pages.append(context.new_page())
    return pages


class SharedTableRelayTests(unittest.TestCase):
    def test_join_and_leave_with_direct_transport_blocked(self):
        with sync_playwright() as playwright:
            browser = playwright.webkit.launch()
            host, guest = relay_players(browser)
            for page in [host, guest]:
                page.goto('https://table.test')
                wait_for_game(page)
                page.locator('#hFriends').click()
            host.locator('#mpTab [data-tab="host"]').click()
            host.locator('#bHost').click()
            host.wait_for_function('__bj.NET.host')
            code = host.evaluate('__bj.NET.code')
            guest.locator('#oCode').fill(code)
            guest.locator('#bJoin').click()
            guest.wait_for_function('__bj.NET.client && __bj.NET.hc.viaRelay')
            self.assertEqual(guest.evaluate('__bj.NET.code'), code)
            self.assertEqual(host.evaluate('__bj.PLS.filter(p => p.kind === "net").length'), 1)
            host.locator('#bCloseT').click()
            guest.wait_for_function('!__bj.NET.on && __bj.P.stash === null')
            browser.close()

    def test_guest_buy_in_waits_for_the_host(self):
        with sync_playwright() as playwright:
            browser = playwright.webkit.launch()
            host, guest = relay_players(browser)
            for page in [host, guest]:
                page.goto('https://table.test')
                wait_for_game(page)
                page.locator('#hFriends').click()
            guest.evaluate('__bj.P.set.mpOwn = true')
            host.locator('#mpTab [data-tab="host"]').click()
            host.locator('#bHost').click()
            host.wait_for_function('__bj.NET.host')
            guest.locator('#oCode').fill(host.evaluate('__bj.NET.code'))
            guest.locator('#bJoin').click()
            guest.wait_for_function('__bj.NET.client && __bj.NET.buyAck')
            host.wait_for_function('__bj.PLS.filter(p => p.kind === "net").length === 1')
            guest_seat = '__bj.PLS.find(p => p.kind === "net")'
            start = guest.evaluate('__bj.P.bank')
            bought = guest.evaluate('__bj.P.buy ? __bj.P.buy.amt : 0')

            # The host's count says this guest already bought today's limit
            # (the two phones disagree about midnight, say): nothing is added.
            host.evaluate(f"""(() => {{
              const p = {guest_seat}, d = new Date();
              p.bought = 5000;
              p.boughtDay = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
            }})()""")
            guest.evaluate("document.querySelector('#bBuy').click()")
            guest.wait_for_function('!__bj.NET.buyP')
            self.assertIn('already sold you', guest.evaluate("document.querySelector('#toast').textContent"))
            self.assertEqual(guest.evaluate('__bj.P.bank'), start)
            self.assertEqual(guest.evaluate('__bj.P.buy.amt'), bought)
            self.assertEqual(host.evaluate(f'{guest_seat}.bank'), start)

            # Once the host agrees, both phones show the same chips.
            host.evaluate(f'{guest_seat}.bought = 0')
            guest.evaluate("document.querySelector('#bBuy').click()")
            guest.wait_for_function('!__bj.NET.buyP')
            added = guest.evaluate('__bj.P.bank') - start
            self.assertGreater(added, 0)
            self.assertEqual(host.evaluate(f'{guest_seat}.bank'), start + added)
            browser.close()


PLAY_OUT = """async () => {
  const t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    const ph = __bj.phase;
    if (ph === 'insurance' && !__bj.busy) document.querySelector('#bInsN').click();
    else if (ph === 'ez' && !__bj.busy) document.querySelector('#ezNo').click();
    else if (ph === 'player' && !__bj.busy) document.querySelector('#acts [data-a="stand"]').click();
    else if (ph === 'betting' && !__bj.busy) return true;
    await new Promise(r => setTimeout(r, 100));
  }
  return false;
}"""


# Use the same phone profile as the shared payout tests. Keep the original
# desktop profile for card style, buy-in, join and coach coverage.
PHONE_PLAYERS = dict(viewport={"width": 390, "height": 844}, is_mobile=True,
                     has_touch=True, reduced_motion="reduce")


class SitOutTests(unittest.TestCase):
    player_options = PHONE_PLAYERS

    def open_table(self, playwright):
        browser = playwright.webkit.launch()
        # Keep the real 3D renderer and relay. Two supersampled desktop canvases
        # can starve WebKit's software-rendered frames past a whole turn.
        host, guest = relay_players(browser, **self.player_options)
        for page in [host, guest]:
            page.goto('https://table.test')
            wait_for_game(page)
            page.locator('#hFriends').click()
            page.evaluate('__bj.P.set.speed = 4')
        host.locator('#mpTab [data-tab="host"]').click()
        host.locator('#bHost').click()
        host.wait_for_function('__bj.NET.host')
        guest.locator('#oCode').fill(host.evaluate('__bj.NET.code'))
        guest.locator('#bJoin').click()
        guest.wait_for_function('__bj.NET.client && __bj.NET.sitOk')
        host.wait_for_function('__bj.PLS.filter(p => p.kind === "net").length === 1')
        for page in [host, guest]:
            page.evaluate("document.querySelector('#m-play').classList.remove('open')")
        return browser, host, guest

    @staticmethod
    def bet(page):
        page.evaluate("document.querySelector('#rack [data-v=\"25\"]').click()")
        page.wait_for_function('__bj.bets.main === 25')

    def test_sit_out_keeps_seat_and_table_deals_without_waiting(self):
        with sync_playwright() as playwright:
            browser, host, guest = self.open_table(playwright)
            guest_seat = '__bj.PLS.find(p => p.kind === "net")'

            # A staged bet goes back to the stack when the guest sits out.
            start = guest.evaluate('__bj.P.bank')
            self.bet(guest)
            guest.locator('#bSit').click()
            host.wait_for_function(f'{guest_seat}.sitOut === true')
            self.assertEqual(guest.evaluate('__bj.P.bank'), start)
            self.assertEqual(guest.evaluate("document.querySelector('#bDeal').textContent"), 'Deal me in')
            self.assertTrue(guest.evaluate("document.querySelector('#rack .chip').disabled"))

            # The host deals at once, without the 30-second wait for the guest.
            self.bet(host)
            first_round = host.evaluate('__bj.NET.rn + 1')
            host.locator('#bDeal').click()
            host.wait_for_function(f"__bj.NET.rn === {first_round} && __bj.phase !== 'betting'",
                                   polling=50, timeout=5000)
            self.assertTrue(host.evaluate(PLAY_OUT))
            rn = host.evaluate('__bj.NET.rn')
            guest.wait_for_function(f'__bj.NET.rn === {rn} && __bj.NET.meIn === false && __bj.phase === "betting" && !__bj.busy', timeout=30000)
            self.assertEqual(guest.evaluate('__bj.P.bank'), start)
            self.assertEqual(host.evaluate(f'{guest_seat}.bank'), start)
            self.assertTrue(host.evaluate(f'!{guest_seat}.gone && !{guest_seat}.away'))

            # The host sits out; the guest comes back in and is dealt alone.
            host.locator('#bSit').click()
            guest.wait_for_function('__bj.PLS.find(p => p.id === "host").sitOut === true')
            guest.locator('#bDeal').click()
            host.wait_for_function(f'{guest_seat}.sitOut === false')
            rn = host.evaluate('__bj.NET.rn')
            host_bank = host.evaluate('__bj.P.bank')
            self.bet(guest)
            guest.locator('#bDeal').click()
            host.wait_for_function(f'__bj.NET.rn === {rn + 1}', polling=50, timeout=5000)
            guest.wait_for_function(f'__bj.NET.rn === {rn + 1}', polling=50, timeout=10000)
            self.assertTrue(guest.evaluate(PLAY_OUT))
            host.wait_for_function('__bj.phase === "betting" && !__bj.busy', timeout=30000)
            self.assertEqual(host.evaluate('__bj.P.bank'), host_bank)
            self.assertTrue(guest.evaluate('__bj.NET.meIn'))

            # With everyone sitting out, nobody is dealt in.
            guest.locator('#bSit').click()
            host.wait_for_function(f'{guest_seat}.sitOut === true')
            host.wait_for_timeout(2000)
            self.assertEqual(host.evaluate('__bj.NET.rn'), rn + 1)
            self.assertEqual(host.evaluate('__bj.phase'), 'betting')

            # The host comes back in and deals again.
            host.locator('#bDeal').click()
            self.bet(host)
            host.locator('#bDeal').click()
            host.wait_for_function(f'__bj.NET.rn === {rn + 2}', polling=50, timeout=5000)
            self.assertTrue(host.evaluate(PLAY_OUT))
            browser.close()

    def test_sit_out_during_a_hand_starts_with_the_next_one(self):
        with sync_playwright() as playwright:
            browser, host, guest = self.open_table(playwright)
            guest_seat = '__bj.PLS.find(p => p.kind === "net")'
            self.bet(host)
            host.locator('#bDeal').click()
            self.bet(guest)
            guest.locator('#bDeal').click()
            host.wait_for_function("__bj.phase !== 'betting'", timeout=10000)
            rn = host.evaluate('__bj.NET.rn')
            guest.wait_for_function(f"__bj.NET.rn === {rn} && __bj.NET.meIn && __bj.phase !== 'betting'", timeout=10000)
            self.assertEqual(guest.evaluate("document.querySelector('#bSit').textContent"), 'Sit out next hand')
            guest.locator('#bSit').click()
            host.wait_for_function(f'{guest_seat}.sitOut === true')
            self.assertEqual(guest.evaluate('__bj.ME.rb.main'), 25)
            # still in this hand: the guest plays it out
            for page in [guest, host]:
                page.evaluate(f'() => {{ window.__done = null; ({PLAY_OUT})().then(v => window.__done = v); }}')
            for page in [guest, host]:
                page.wait_for_function('window.__done !== null', timeout=60000)
                self.assertTrue(page.evaluate('window.__done'))
            self.assertTrue(guest.evaluate('__bj.NET.meIn'))
            guest.wait_for_function('__bj.phase === "betting" && !__bj.busy', timeout=30000)
            self.assertEqual(guest.evaluate("document.querySelector('#bDeal').textContent"), 'Deal me in')
            host.wait_for_function('__bj.phase === "betting" && !__bj.busy', timeout=30000)
            rn = host.evaluate('__bj.NET.rn')
            self.bet(host)
            host.locator('#bDeal').click()
            host.wait_for_function(f'__bj.NET.rn === {rn + 1}', polling=50, timeout=5000)
            self.assertTrue(host.evaluate(PLAY_OUT))
            browser.close()


class ReadyTests(unittest.TestCase):
    player_options = PHONE_PLAYERS
    open_table = SitOutTests.open_table
    bet = staticmethod(SitOutTests.bet)

    def test_guest_can_take_back_ready_and_sees_who_is_ready(self):
        with sync_playwright() as playwright:
            browser, host, guest = self.open_table(playwright)
            guest_seat = '__bj.PLS.find(p => p.kind === "net")'
            guest.wait_for_function('__bj.NET.unreadyOk')
            start = guest.evaluate('__bj.P.bank')

            # Ready, then take it back before the host deals.
            self.bet(guest)
            guest.locator('#bDeal').click()
            host.wait_for_function(f'__bj.NET.ready.has({guest_seat}.id)')
            self.assertEqual(guest.evaluate("document.querySelector('#bDeal').textContent"), 'Cancel Ready')
            self.assertIn('to deal', guest.evaluate("document.querySelector('#tgtTxt').textContent"))
            self.assertIn('Sit out', host.evaluate("document.querySelector('#tgtTxt').textContent"))
            guest.locator('#bDeal').click()
            host.wait_for_function(f'!__bj.NET.ready.has({guest_seat}.id)')
            self.assertFalse(guest.evaluate('__bj.NET.readyMe'))
            # Cancel unlocks the wager in place, without a transient refund.
            guest_state = guest.evaluate('[__bj.P.bank, __bj.bets.main]')
            self.assertEqual(guest_state, [start - 25, 25])
            self.assertEqual(host.evaluate(f'[{guest_seat}.bank, {guest_seat}.bets.main, {guest_seat}.funds]'),
                             [*guest_state, start])

            # The guest can change the bet again, and the host's Deal shows up as a Ready mark on the guest's phone.
            guest.evaluate("document.querySelector('#rack [data-v=\"25\"]').click()")
            guest.wait_for_function('__bj.bets.main === 50')
            self.bet(host)
            host.locator('#bDeal').click()
            guest.wait_for_function('__bj.PLS.find(p => p.id === "host").el.querySelector(".onote").textContent === "Ready"')
            rn = host.evaluate('__bj.NET.rn')
            guest.locator('#bDeal').click()
            host.wait_for_function(f'__bj.NET.rn === {rn + 1}', polling=50, timeout=5000)
            guest.wait_for_function(f'__bj.NET.rn === {rn + 1}', polling=50, timeout=10000)
            self.assertEqual(guest.evaluate('__bj.ME.rb.main'), 50)
            browser.close()


class CardStyleTests(unittest.TestCase):
    player_options = {}
    open_table = SitOutTests.open_table
    bet = staticmethod(SitOutTests.bet)

    def test_each_player_keeps_their_own_card_style_at_a_shared_table(self):
        with sync_playwright() as playwright:
            browser, host, guest = self.open_table(playwright)
            for page, deck in [(host, 'worn'), (guest, 'gold')]:
                page.evaluate("__bj.openM('m-look')")
                page.locator('[data-maker-view="cinematic"]').click()
                page.locator('[data-studio-jump="studioCards"]').click()
                page.locator(f'#swDeck [data-v="{deck}"]').click()
                page.evaluate("document.querySelector('#m-look').classList.remove('open')")
            for page in [host, guest]:
                self.bet(page)
                page.locator('#bDeal').click()
            host.wait_for_function("document.querySelectorAll('#table .card').length >= 4", timeout=30000)
            guest.wait_for_function("document.querySelectorAll('#table .card').length >= 4", timeout=30000)
            stock = "getComputedStyle(document.querySelector('#table .card .front')).backgroundImage"
            self.assertEqual(host.evaluate('document.documentElement.dataset.deck'), 'worn')
            self.assertEqual(guest.evaluate('document.documentElement.dataset.deck'), 'gold')
            self.assertIn('worn-face', host.evaluate(stock))
            self.assertIn('linen-stock', guest.evaluate(stock))
            self.assertIn('worn-back', host.evaluate("document.querySelector('#table .card .back img').src"))
            self.assertIn('gold-back', guest.evaluate("document.querySelector('#table .card .back img').src"))
            browser.close()
