"""The 3D table gets ready behind the home screen, so sitting down does not stop the page."""
import unittest

from playwright.sync_api import sync_playwright

from test_table import ORIGIN, serve_checkout

# Counts the shader programs the page builds, the work that used to freeze the first frame.
COUNT_PROGRAMS = """
window.__programs = 0;
const link = WebGL2RenderingContext.prototype.linkProgram;
WebGL2RenderingContext.prototype.linkProgram = function (program) { window.__programs++; return link.call(this, program); };
"""


class LoadSpeedTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        cls.browser = playwright.webkit.launch()
        cls.addClassCleanup(cls.browser.close)

    def open(self):
        context = self.browser.new_context(viewport={"width": 390, "height": 720}, reduced_motion="reduce")
        self.addCleanup(context.close)
        self.requests = []

        def serve(route):
            self.requests.append(route.request.url.split("?")[0])
            serve_checkout(route)

        context.route("**/*", serve)
        context.add_init_script(COUNT_PROGRAMS)
        page = context.new_page()
        self.errors = []
        page.on("pageerror", lambda error: self.errors.append(str(error)))
        page.goto(ORIGIN)
        if not page.evaluate("!!document.createElement('canvas').getContext('webgl2')"):
            self.skipTest("This browser has no WebGL 2")
        page.wait_for_function("window.QC21Scene?.prepared", timeout=90000)
        return page

    def test_the_table_is_ready_before_the_player_sits_down(self):
        page = self.open()
        self.assertTrue(page.locator("#hPlay").is_visible())
        # Let late pictures and their reflections settle too.
        page.wait_for_function("""() => {
            const now = window.__programs, steady = window.__last === now;
            window.__last = now; return now > 40 && steady;
        }""", polling=2500, timeout=90000)
        before = page.evaluate("window.__programs")
        page.locator("#hPlay").click()
        page.wait_for_function("QC21Scene.ready", timeout=60000)
        self.assertEqual(page.evaluate("window.__programs"), before, "sitting down still had to build shaders")
        # A real picture, not a cleared canvas.
        shades = page.evaluate("""() => new Promise(done => {
            QC21Scene.redraw();
            requestAnimationFrame(() => {
                const c = document.createElement('canvas'), x = c.getContext('2d');
                c.width = 24; c.height = 40;
                x.drawImage(document.querySelector('#tableScene canvas'), 0, 0, 24, 40);
                const p = x.getImageData(0, 0, 24, 40).data, seen = new Set();
                for (let i = 0; i < p.length; i += 4) seen.add([p[i] >> 4, p[i + 1] >> 4, p[i + 2] >> 4].join());
                done(seen.size);
            });
        })""")
        self.assertGreater(shades, 12)
        # Settings shows the waiting times this device really had.
        line = page.locator("#diag").text_content()
        for words in ("opened in", "3D ready at", "last seat"):
            self.assertIn(words, line)
        self.assertEqual(self.errors, [])

    def test_the_home_picture_comes_before_voices_and_card_art(self):
        page = self.open()
        page.wait_for_timeout(1000)
        first = {}
        for index, url in enumerate(self.requests):
            first.setdefault(url.rsplit("/", 1)[-1], index)
        for later in ("jessica-v1.mp3", "chip-inlays.webp"):
            self.assertIn(later, first)
            self.assertLess(first["terrace-tall.webp"], first[later])
            self.assertLess(first["table-scene.js"], first[later])
        self.assertNotIn("terrace-wide.webp", first)
        self.assertEqual(self.errors, [])


if __name__ == "__main__":
    unittest.main()
