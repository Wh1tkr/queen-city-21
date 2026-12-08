import functools
import http.server
import threading
import unittest
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from test_table import ORIGIN, ROOT, serve_checkout


def update_probe(url):
    parts = urlsplit(url)
    return parts.path in ("/", "/index.html") and parts.query.startswith("v=")


class QuietServer(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class OfflineAndLoadingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        cls.browser = playwright.webkit.launch()
        cls.addClassCleanup(cls.browser.close)

    def open(self, muted=False):
        context = self.browser.new_context(viewport={"width": 440, "height": 956}, is_mobile=True, has_touch=True)
        self.addCleanup(context.close)
        seen = []

        def record(route):
            seen.append((route.request.method, route.request.url))
            if update_probe(route.request.url):  # GitHub Pages sends an ETag with the page
                body = "" if route.request.method == "HEAD" else (ROOT / "index.html").read_text()
                route.fulfill(content_type="text/html", body=body, headers={"ETag": '"same"'})
                return
            serve_checkout(route)

        context.route("**/*", record)
        if muted:
            context.add_init_script("localStorage.setItem('bj-cincy', JSON.stringify({bank: 1000, set: {sound: false}}))")
        page = context.new_page()
        page.goto(ORIGIN)
        return page, seen

    def test_a_muted_launch_downloads_no_sounds_and_no_outside_fonts(self):
        page, seen = self.open(muted=True)
        page.locator("#hPlay").click()
        page.wait_for_timeout(2500)
        urls = [url for _, url in seen]
        self.assertFalse([u for u in urls if "/snd/" in u], "sounds were fetched while muted")
        self.assertFalse([u for u in urls if "fonts.googleapis" in u or "fonts.gstatic" in u])
        self.assertTrue(page.evaluate("document.fonts.check('600 16px Cinzel')"))
        # Turning sound on starts the download.
        page.evaluate("const t = document.querySelector('#oSound'); t.checked = true; t.dispatchEvent(new Event('change'))")
        page.wait_for_timeout(800)
        self.assertTrue([u for _, u in seen if "/snd/" in u])

    def test_first_launch_says_hand_sharing_is_on_once(self):
        page, _ = self.open()
        note = page.locator("#homeShare")
        self.assertTrue(note.is_visible())
        page.locator("#hPlay").click()
        page.reload()
        self.assertTrue(page.locator("#hPlay").is_visible())
        self.assertFalse(note.is_visible())

    def test_the_update_check_asks_for_headers_after_its_first_look(self):
        page, seen = self.open()
        # The first check runs 2.5 s after launch; wait until it has finished, however slow the browser.
        for _ in range(100):
            if any(update_probe(u) for _, u in seen) and not page.evaluate("__bj.UPD.busy"):
                break
            page.wait_for_timeout(100)
        page.evaluate("__bj.UPD.at = 0; __bj.checkUpdate(true)")
        page.wait_for_function("!__bj.UPD.busy")
        looks = [m for m, u in seen if update_probe(u)]
        self.assertEqual(looks, ["GET", "HEAD"])  # unchanged headers: no second download

    def test_the_game_opens_again_with_no_signal(self):
        handler = functools.partial(QuietServer, directory=str(ROOT))
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)
        base = f"http://127.0.0.1:{server.server_address[1]}/"
        context = self.browser.new_context()
        self.addCleanup(context.close)
        page = context.new_page()
        page.goto(base)
        # Automated browsers skip the helper on purpose, so register it here the way the game does.
        page.evaluate("navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready)")
        page.wait_for_function("navigator.serviceWorker.controller || caches.has('qc21-shell-v1')")
        page.reload()
        page.wait_for_function("!!navigator.serviceWorker.controller")
        page.wait_for_timeout(500)
        context.set_offline(True)
        page.reload()
        self.assertTrue(page.evaluate("!!window.__bj && document.querySelector('#diag').textContent.includes('Queen City 21')"))
        self.assertTrue(page.locator("#hPlay").is_visible())


if __name__ == "__main__":
    unittest.main()
