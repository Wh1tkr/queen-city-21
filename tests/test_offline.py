import functools
import http.server
import threading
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
        page.wait_for_function("!!navigator.serviceWorker.controller")
        page.reload()
        page.wait_for_function("!!navigator.serviceWorker.controller")
        page.wait_for_timeout(500)
        context.set_offline(True)
        page.reload()
        wait_for_game(page)
        self.assertTrue(page.evaluate("!!window.__bj && document.querySelector('#diag').textContent.includes('Queen City 21')"))
        self.assertTrue(page.locator("#hPlay").is_visible())
        # Session ownership is required at boot; both table stylesheets and
        # the on-demand 3D scene must be available after losing the connection.
        assets = page.evaluate("""async () => Promise.all(
            ['chip-art.js', 'session-guard.js', 'journey.js', 'daily.js', 'club.js', 'journey-ui.js', 'journey-ui.css', 'casino-room.js', 'skyship-deck.js', 'haunted-manor.js', 'table-scene.js', 'table-scene.css', 'table-2d.css', 'vendor/three.module.min.js', 'vendor/qc21-post.js', 'vendor/qc21-trees.js',
             ...[...document.querySelectorAll('script[src], link[rel="stylesheet"][href]')]
                 .map(el => el.getAttribute('src') || el.getAttribute('href'))
                 .filter(path => /(?:(?:chip-art|session-guard|journey|daily|club|journey-ui|casino-room|skyship-deck|haunted-manor)\\.js|table-scene\\.(?:js|css)|(?:table-2d|journey-ui)\\.css)(\\?|$)/.test(path)),
             ...['casino', 'orbital', 'grove', 'abyss', 'volcanic', 'christmas', 'skyship']
                 .flatMap(world => ['img/worlds/' + world + '.png',
                                    'img/worlds/' + world + '-preview.webp']),
             ...['stone_wall_diff_1k.jpg', 'stone_wall_nor_gl_1k.jpg', 'stone_wall_rough_1k.jpg',
                 'wooden_floor_01_diff_1k.jpg', 'wooden_floor_01_nor_gl_1k.jpg', 'wooden_floor_01_rough_1k.jpg',
                 'dark_wood_diff_1k.jpg', 'dark_wood_nor_gl_1k.jpg', 'dark_wood_rough_1k.jpg',
                 'marble_01_diff_1k.jpg', 'marble_01_nor_gl_1k.jpg', 'marble_01_rough_1k.jpg',
                 'brown_mud_leaves_01_diff_1k.webp', 'brown_mud_leaves_01_nor_gl_1k.webp', 'brown_mud_leaves_01_rough_1k.webp', 'rock_ground_diff_1k.webp', 'rock_ground_nor_gl_1k.webp', 'rock_ground_rough_1k.webp', 'bark_brown_02_diff_1k.webp', 'bark_brown_02_nor_gl_1k.webp', 'bark_brown_02_rough_1k.webp', 'wood_planks_diff_1k.webp', 'wood_planks_nor_gl_1k.webp', 'wood_planks_rough_1k.webp']
                 .map(file => 'img/materials/' + file),
             ...['grove', 'abyss', 'volcanic', 'skyship'].flatMap(world => ['img/worlds/' + world + '-hd.webp', 'img/worlds/' + world + '-front.webp']),
             ...['manor-preview', 'manor-garden', 'manor-eyes', 'manor-portrait-lady', 'manor-portrait-gentleman', 'manor-portrait-child',
                 'manor-ghost-lady', 'manor-ghost-child', 'manor-ghost-butler', 'manor-ghost-wraith', 'manor-ghost-face'].map(name => 'img/worlds/' + name + '.webp'),
             'snd/manor-storm-v1.mp3', 'snd/manor-thunder-v1.mp3',
             ...['caban_grey_1k.webp', 'caban_nor_gl_1k.webp', 'leather_white_grey_1k.webp', 'leather_white_nor_gl_1k.webp', 'leather_white_rough_512.webp', 'rough_linen_grey_512.webp', 'rough_linen_nor_gl_1k.webp', 'scuba_suede_grey_512.webp', 'scuba_suede_nor_gl_1k.webp', 'velour_velvet_grey_512.webp', 'velour_velvet_nor_gl_1k.webp', 'wood_table_001_nor_gl_1k.webp', 'wood_table_001_rough_512.webp', 'wood_table_001_tint_1k.webp']
                 .map(file => 'img/materials/table/' + file),
             'img/worlds/casino-back-bar-v1.webp'].map(async path => {
                const response = await fetch(path);
                return {path, ok: response.ok, bytes: (await response.arrayBuffer()).byteLength};
            })
        )""")
        for asset in assets:
            self.assertTrue(asset["ok"], asset)
            self.assertGreater(asset["bytes"], 100, asset)


if __name__ == "__main__":
    unittest.main()
