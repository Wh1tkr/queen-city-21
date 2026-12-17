"""Two phones open and share a table through a running copy of worker/ (the game's table service).

Start the service first (cd worker && npx wrangler dev), then:
    QC21_SERVICE=http://127.0.0.1:8787 python -m unittest tests.test_table_service -v
Skipped when QC21_SERVICE is not set, so the regular suite never calls a hosted service.
"""
import os
import unittest
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from test_table import ROOT, wait_for_game

SERVICE = os.environ.get("QC21_SERVICE", "").rstrip("/")
BLOCK_PEER = """
Object.defineProperty(window, 'Peer', {get() { throw Error('PeerJS is unavailable'); }});
Object.defineProperty(window, 'RTCPeerConnection', {value: undefined});
localStorage.setItem('qc21-share-rounds', 'off');
"""


def route(request):
    url = urlsplit(request.request.url)
    if url.netloc == "service.test":
        # Hand the call to the running service from outside the browser, as a phone's request would arrive.
        response = request.fetch(url=SERVICE + url.path, timeout=40000)
        return request.fulfill(response=response)
    if url.netloc != "table.test":
        return request.abort()
    path = ROOT / (url.path.lstrip("/") or "index.html")
    if path.name == "index.html":
        html = path.read_text().replace("https://queen-city-21.queen-city-21-worker.workers.dev", "https://service.test", 1)
        return request.fulfill(body=html, content_type="text/html")
    if path.is_file():
        return request.fulfill(path=path)
    return request.fulfill(status=404)


@unittest.skipUnless(SERVICE, "set QC21_SERVICE to a running table service")
class TableServiceTests(unittest.TestCase):
    def test_host_join_play_and_close(self):
        with sync_playwright() as playwright:
            channel = os.environ.get("QC21_BROWSER")
            browser = playwright.chromium.launch(channel=channel) if channel else playwright.webkit.launch()
            host_ctx, guest_ctx = browser.new_context(), browser.new_context()
            for ctx in (host_ctx, guest_ctx):
                ctx.add_init_script(BLOCK_PEER)
                ctx.route("**/*", route)
            host, guest = host_ctx.new_page(), guest_ctx.new_page()
            for page in (host, guest):
                page.goto("https://table.test/")
                wait_for_game(page)
                page.locator("#hFriends").click()
            host.locator('#mpTab [data-tab="host"]').click()
            host.locator("#bHost").click()
            host.wait_for_function("__bj.NET.host && __bj.NET.code", timeout=15000)
            code = host.evaluate("__bj.NET.code")
            self.assertRegex(code, r"^[A-Z2-9]{6}$")
            guest.locator("#oCode").fill(code)
            guest.locator("#bJoin").click()
            guest.wait_for_function("__bj.NET.client && __bj.NET.hc && __bj.NET.hc.viaRelay", timeout=20000)
            host.wait_for_function('__bj.PLS.filter(p => p.kind === "net").length === 1', timeout=20000)
            # Messages keep flowing: the host hears the guest's pings for well past one long poll.
            host.wait_for_timeout(25000)
            self.assertFalse(host.evaluate('__bj.PLS.find(p => p.kind === "net").away'))
            self.assertTrue(guest.evaluate("__bj.NET.client && !__bj.NET.lost"))
            host.locator("#bCloseT").click()
            guest.wait_for_function("!__bj.NET.on", timeout=20000)
            browser.close()
