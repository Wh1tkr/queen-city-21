import functools
import hashlib
import http.server
import re
import threading
import time
import unittest
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from test_table import ORIGIN, ROOT, serve_checkout, wait_for_game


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

    def test_hand_sharing_is_in_settings_and_on_by_default(self):
        page, _ = self.open()
        note = page.locator("#homeShare")
        self.assertFalse(note.is_visible())
        page.locator("#hPlay").click()
        page.locator("#bMenu").click()
        page.locator('[data-open="m-set"]').click()
        self.assertTrue(page.locator("#oShareHands").is_visible())
        self.assertTrue(page.locator("#oShareHands").is_checked())
        page.reload()
        self.assertTrue(page.locator("#hPlay").is_visible())
        self.assertFalse(note.is_visible())

    def test_the_update_check_downloads_the_page_only_when_it_changed(self):
        # A real web server, like GitHub Pages, sends Last-Modified with the page and answers HEAD.
        probes, changed = [], []

        class Recording(QuietServer):
            def do_GET(self):
                if update_probe("http://x" + self.path):
                    probes.append("GET")
                    if changed:
                        page = b"const BUILD='newer'"
                        self.send_response(200)
                        self.send_header("Content-Length", str(len(page)))
                        self.end_headers()
                        self.wfile.write(page)
                        return
                super().do_GET()

            def do_HEAD(self):
                if update_probe("http://x" + self.path):
                    probes.append("HEAD")
                    if changed:
                        self.send_response(200)
                        self.send_header("Last-Modified", "Fri, 01 Jan 2100 00:00:00 GMT")
                        self.end_headers()
                        return
                super().do_HEAD()

        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Recording, directory=str(ROOT)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)
        context = self.browser.new_context()
        self.addCleanup(context.close)
        page = context.new_page()
        page.goto(f"http://127.0.0.1:{server.server_address[1]}/")
        # The first check runs 2.5 s after launch; wait until it has finished, however slow the browser.
        for _ in range(100):
            if probes and not page.evaluate("__bj.UPD.busy"):
                break
            page.wait_for_timeout(100)
        self.assertTrue(page.evaluate("__bj.UPD.tag"), "the page's validator was not read")
        page.evaluate("__bj.UPD.at = 0; __bj.checkUpdate(true)")
        page.wait_for_function("!__bj.UPD.busy")
        self.assertEqual(probes, ["HEAD", "HEAD"])  # unchanged page: never downloaded a second time
        changed.append(True)
        found = page.evaluate("(async () => {__bj.UPD.at = 0; await __bj.checkUpdate(true); return __bj.UPD.ready})()")
        self.assertEqual(found, "newer")
        self.assertEqual(probes, ["HEAD", "HEAD", "HEAD", "GET"])

    def helped_page(self, handler=QuietServer):
        """A page opened from a real web server with the offline helper in charge."""
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(handler, directory=str(ROOT)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)
        context = self.browser.new_context()
        self.addCleanup(context.close)
        page = context.new_page()
        page.goto(f"http://127.0.0.1:{server.server_address[1]}/")
        # Automated browsers skip the helper on purpose, so register it here the way the game does.
        page.evaluate("navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready)")
        page.wait_for_function("!!navigator.serviceWorker.controller")
        return context, page

    def saved(self, page):
        return page.evaluate("""async () => {
            const keys = await Promise.all((await caches.keys()).map(async name => (await (await caches.open(name)).keys()).map(r => r.url)));
            return keys.flat().map(url => url.slice(location.origin.length + 1));
        }""")

    def fetched(self, page, paths):
        return page.evaluate("""paths => Promise.all(paths.map(async path => {
            try { const r = await fetch(path); return r.ok && (await r.arrayBuffer()).byteLength > 100; } catch (e) { return false; }
        }))""", paths)

    def test_the_game_opens_again_with_no_signal(self):
        context, page = self.helped_page()
        page.reload()
        page.wait_for_function("!!navigator.serviceWorker.controller")
        page.wait_for_timeout(500)
        context.set_offline(True)
        page.reload()
        wait_for_game(page)
        self.assertTrue(page.evaluate("!!window.__bj && document.querySelector('#diag').textContent.includes('Queen City 21')"))
        self.assertTrue(page.locator("#hPlay").is_visible())
        # Session ownership is required at boot; the table stylesheets, the room builders and
        # the on-demand 3D modules must be available after losing the connection, under the
        # versioned addresses the page uses and under their plain names.
        plain = ["chip-art.js", "session-guard.js", "journey.js", "daily.js", "club.js", "journey-ui.js", "journey-ui.css",
                 "casino-room.js", "skyship-deck.js", "haunted-manor.js", "table-scene.js", "table-scene.css", "table-2d.css",
                 "vendor/three.module.min.js", "vendor/qc21-post.js", "vendor/qc21-trees.js"]
        versioned = page.evaluate("""() => [
            ...[...document.querySelectorAll('script[src], link[rel="stylesheet"][href]')].map(el => el.getAttribute('src') || el.getAttribute('href')),
            ...Object.values(JSON.parse(document.querySelector('script[type=importmap]').textContent).imports)]""")
        self.assertEqual({p.split("?")[0].removeprefix("./") for p in versioned if "?v=" in p}, set(plain))
        assets = plain + versioned + ["fonts/inter-latin.woff2", "fonts/cinzel-latin.woff2", "img/terrace-tall.webp"]
        self.assertEqual([p for p, ok in zip(assets, self.fetched(page, assets)) if not ok], [])

    def test_only_what_is_used_is_saved_and_it_stays_for_no_signal(self):
        context, page = self.helped_page()
        first = self.saved(page)
        self.assertFalse([p for p in first if p.startswith(("img/worlds/", "img/materials/", "snd/"))], "a world was downloaded before anyone chose it")
        # What the first visit loaded before the helper took charge is handed over.
        page.evaluate("navigator.serviceWorker.controller.postMessage({type: 'keep', urls: ['img/worlds/casino-back-bar-v1.webp', 'img/worlds/casino-bartender-v1.mp4', 'https://example.com/x.png']})")
        manor = ["img/worlds/manor-garden.webp", "img/worlds/manor-ghost-lady.webp", "snd/manor-storm-v1.mp3",
                 "img/materials/dark_wood_diff_1k.webp", "img/materials/table/velour_velvet_grey_512.webp"]
        self.assertTrue(all(self.fetched(page, manor)))
        for _ in range(50):
            now = self.saved(page)
            if set(manor + ["img/worlds/casino-back-bar-v1.webp"]) <= set(now):
                break
            page.wait_for_timeout(100)
        self.assertLessEqual(set(manor + ["img/worlds/casino-back-bar-v1.webp"]), set(now))
        self.assertFalse([p for p in now if p.endswith(".mp4") or "example.com" in p])
        context.set_offline(True)
        self.assertTrue(all(self.fetched(page, manor)))
        self.assertEqual(self.fetched(page, ["img/worlds/grove-hd.webp"]), [False])

    def test_the_saved_copy_opens_first_and_a_new_version_replaces_it_whole(self):
        page_now = (ROOT / "index.html").read_bytes()
        style = (ROOT / "table-2d.css").read_bytes()
        build = re.search(rb"const BUILD='([^']+)'", page_now)[1]
        new_style = style + b"\n/* newer */\n"
        old_v, new_v = (hashlib.sha256(s).hexdigest()[:16].encode() for s in (style, new_style))
        self.assertEqual(page_now.count(old_v), 1)
        new_page = page_now.replace(build, b"Queen City 21 \xc2\xb7 newer").replace(old_v, new_v)
        site = {"page": page_now, "style": style, "delay": 0}

        class Releasing(QuietServer):
            def do_GET(self):
                path = urlsplit(self.path).path
                body = {"/": site["page"], "/table-2d.css": site["style"]}.get(path)
                if body is None:
                    return super().do_GET()
                if path == "/":
                    time.sleep(site["delay"])
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8" if path == "/" else "text/css")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

        running = "document.querySelector('#diag').textContent"
        refresh = """() => new Promise(done => {const line = new MessageChannel(); line.port1.onmessage = done;
            navigator.serviceWorker.controller.postMessage({type: 'refresh'}, [line.port2])}).then(() => true)"""
        _, page = self.helped_page(Releasing)
        # A server that takes 20 s to answer does not keep the player waiting.
        site["delay"] = 20
        started = time.monotonic()
        page.reload(wait_until="commit")
        wait_for_game(page)
        self.assertLess(time.monotonic() - started, 15)
        site["delay"] = 0
        page.evaluate(refresh)
        self.assertNotIn("newer", page.evaluate(running))
        # Half a release: the page is new but the server still hands out the old stylesheet. Keep the old version.
        site["page"] = new_page
        page.evaluate(refresh)
        page.reload()
        wait_for_game(page)
        self.assertNotIn("newer", page.evaluate(running))
        # The release is complete: the next look saves all of it, and the page after that is the new one.
        site["style"] = new_style
        page.goto(page.url.split("?")[0] + "?u=1")  # the updater's second try and invitations ask the network first
        wait_for_game(page)
        self.assertIn("newer", page.evaluate(running))
        page.goto(page.url.split("?")[0])
        page.evaluate(refresh)
        page.reload()
        wait_for_game(page)
        self.assertIn("newer", page.evaluate(running))
        self.assertIn("table-2d.css?v=" + new_v.decode(), self.saved(page))
        self.assertIn("newer", page.evaluate("fetch(document.querySelector('link[href^=\"table-2d.css\"]').href).then(r => r.text())"))


if __name__ == "__main__":
    unittest.main()
