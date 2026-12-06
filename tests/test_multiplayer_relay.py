import unittest
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from test_table import serve_checkout


# Deliver signaling offers to a second page, but never open a WebRTC data channel.
SIGNAL_ONLY = """
class Signals {
    constructor() { this.handlers = new Map(); }
    on(name, fn) { this.handlers.set(name, [...this.handlers.get(name) || [], fn]); }
    emit(name, arg) { for (const fn of this.handlers.get(name) || []) fn(arg); }
}
class Connection extends Signals {
    constructor(peer, metadata) { super(); this.peer = peer; this.metadata = metadata; }
    close() {}
}
window.Peer = class extends Signals {
    constructor(id) {
        super();
        this.id = typeof id === 'string' ? id : crypto.randomUUID();
        this.bus = new BroadcastChannel('test-signaling');
        this.bus.onmessage = ({data}) => {
            if (data.to === this.id) this.emit('connection', new Connection(data.from, data.metadata));
        };
        setTimeout(() => { this.open = true; this.emit('open', this.id); }, 0);
    }
    connect(to, {metadata}) {
        this.bus.postMessage({from: this.id, to, metadata});
        const c = new Connection(to, metadata);
        c.peerConnection = {remoteDescription: {type: 'answer'}};
        return c;
    }
    destroy() { this.destroyed = true; this.bus.close(); }
};
localStorage.setItem('qc21-share-rounds', 'off');
"""


class SharedTableRelayTests(unittest.TestCase):
    def test_join_and_leave_with_direct_transport_blocked(self):
        with sync_playwright() as playwright:
            browser = playwright.webkit.launch()
            context = browser.new_context()
            context.add_init_script(SIGNAL_ONLY)
            token = 'table1.1999999999.' + 'a' * 32 + '.' + 'b' * 64
            packets = [{}, {}]

            def route(request):
                path = urlsplit(request.request.url).path
                if path == '/table/open':
                    request.fulfill(json={'token': token})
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
