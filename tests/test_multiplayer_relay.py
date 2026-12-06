import unittest
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from test_table import serve_checkout


BLOCK_PEER = """
Object.defineProperty(window, 'Peer', {get() { throw Error('PeerJS is unavailable'); }});
Object.defineProperty(window, 'RTCPeerConnection', {value: undefined});
localStorage.setItem('qc21-share-rounds', 'off');
"""


class SharedTableRelayTests(unittest.TestCase):
    def test_join_and_leave_with_direct_transport_blocked(self):
        with sync_playwright() as playwright:
            browser = playwright.webkit.launch()
            context = browser.new_context()
            context.add_init_script(BLOCK_PEER)
            token = 'table1.1999999999.' + 'a' * 32 + '.' + 'b' * 64
            packets = [{}, {}]
            room = {}
            offers = {}

            def route(request):
                path = urlsplit(request.request.url).path
                if path == '/table/host':
                    room['key'] = request.request.post_data_json['key']
                    request.fulfill(json={'code': 'ABC234', 'owner': 'test-host'})
                elif path == '/table/join':
                    offer = request.request.post_data_json
                    self.assertEqual(offer['code'], 'ABC234')
                    channel = 'a' * 32
                    offers[channel] = {'key': offer['key'], 'channel': channel, 'token': token}
                    request.fulfill(json={'key': room['key'], 'token': token})
                elif path == '/table/poll':
                    self.assertEqual(request.request.headers['authorization'], 'Bearer test-host')
                    for channel in request.request.post_data_json['ack']:
                        offers.pop(channel, None)
                    request.fulfill(json={'offers': list(offers.values())})
                elif path == '/table/close':
                    room.clear()
                    request.fulfill(json={})
                elif path == '/table/exchange':
                    self.assertEqual(request.request.headers['authorization'], 'Bearer ' + token)
                    data = request.request.post_data_json
                    side = data['side']
                    if 'payload' in data:
                        packets[side][data['seq']] = data['payload']
                    rows = [{'seq': seq, 'payload': body}
                            for seq, body in sorted(packets[1 - side].items()) if seq > data['after']]
                    request.fulfill(json={'packets': rows[:4]})
                else:
                    serve_checkout(request)

            context.route('**/*', route)
            host, guest = context.new_page(), context.new_page()
            for page in [host, guest]:
                page.goto('https://table.test')
                page.locator('#hFriends').click()
            host.locator('#bHost').click()
            host.wait_for_function('__bj.NET.host')
            code = host.evaluate('__bj.NET.code')
            guest.locator('#oCode').fill(code)
            guest.locator('#bJoin').click()
            guest.wait_for_function('__bj.NET.client && __bj.NET.hc.viaRelay')
            self.assertEqual(guest.evaluate('__bj.NET.code'), code)
            self.assertEqual(host.evaluate('__bj.PLS.filter(p => p.kind === "net").length'), 1)
            self.assertTrue(all(packets))
            host.locator('#bCloseT').click()
            guest.wait_for_function('!__bj.NET.on && __bj.P.stash === null')
            browser.close()
