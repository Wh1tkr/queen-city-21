import base64
import struct
import unittest

from playwright.sync_api import expect, sync_playwright

from test_table import serve_checkout, table_tap


# Observe the native audio element and the canvas that supplied the published
# PNG. Playback, canvas drawing, and navigator.mediaSession all run normally.
PROBE = """
const drawn = new Map();
const fillText = CanvasRenderingContext2D.prototype.fillText;
CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
    fillText.call(this, text, ...args);
    if (!drawn.has(this.canvas)) drawn.set(this.canvas, []);
    drawn.get(this.canvas).push({text: String(text).replace(/\uFE0E/g, ''), x: args[0], y: args[1]});
};
const play = HTMLMediaElement.prototype.play;
window.audioProbe = {draws: src => {
    for (const [canvas, labels] of drawn) if (canvas.toDataURL() === src) return labels;
    return [];
}};
HTMLMediaElement.prototype.play = function (...args) {
    if (this.src.endsWith('/snd/table-ambience.mp3')) audioProbe.track = this;
    return play.apply(this, args);
};
"""


class NowPlayingTests(unittest.TestCase):
    def artwork(self):
        art = self.page.evaluate("""() => {
            const {src, type, sizes} = navigator.mediaSession.metadata.artwork[0];
            return {src, type, sizes, labels: audioProbe.draws(src)};
        }""")
        self.assertEqual(art["type"], "image/png")
        self.assertTrue(art["src"].startswith("data:image/png;base64,"))
        png = base64.b64decode(art["src"].split(",", 1)[1], validate=True)
        self.assertEqual(png[:8], b"\x89PNG\r\n\x1a\n")
        width, height = struct.unpack(">II", png[16:24])
        self.assertGreaterEqual(width, 128)
        self.assertEqual(art["sizes"], f"{width}x{height}")
        return png, art["labels"]

    def test_real_ambience_publishes_hand_and_releases_session_on_mute(self):
        with sync_playwright() as playwright:
            browser = playwright.webkit.launch()
            context = browser.new_context(viewport={"width": 440, "height": 956},
                                          is_mobile=True, has_touch=True)
            context.route("**/*", serve_checkout)
            context.add_init_script(PROBE)
            self.page = page = context.new_page()
            page.goto("https://table.test")
            if not page.evaluate("!!navigator.mediaSession && typeof MediaMetadata === 'function' "
                                 "&& !!new Audio().canPlayType('audio/mpeg')"):
                self.skipTest("This WebKit build needs Media Session and MP3 playback support")
            page.locator("#hPlay").tap()
            self.assertIsNone(page.evaluate("navigator.mediaSession.metadata"))
            page.locator("#tableGlance").tap()
            page.locator("#glanceSettings").tap()
            page.locator("#oTotals").uncheck()
            page.locator("#oAmbience").check()
            page.locator("#m-set [data-close]").tap()
            for spot, chip in [("main", 25), ("ll", 5), ("bu", 5)]:
                table_tap(page, f'#seats [data-k="{spot}"]')
                for _ in range(2):
                    table_tap(page, f'#rack [data-v="{chip}"]')
            page.evaluate("""() => {
                const table = JSON.parse(localStorage.getItem('bj-cincy-table'));
                const cards = table.shoe.match(/../g);
                for (const [i, card] of ['8S', '2H', '8S', 'KD'].entries()) {
                    const next = table.pos + i, source = cards.indexOf(card, next);
                    [cards[next], cards[source]] = [cards[source], cards[next]];
                }
                table.shoe = cards.join('');
                localStorage.setItem('bj-cincy-table', JSON.stringify(table));
            }""")
            page.reload()
            page.locator("#hPlay").tap()
            page.wait_for_function("audioProbe.track?.currentTime > 0.1 && !audioProbe.track.paused "
                                   "&& navigator.mediaSession.playbackState === 'playing'")
            page.locator("#bDeal").tap()
            page.wait_for_function("navigator.mediaSession.metadata?.title === 'Your turn · 8♠ 8♠'",
                                   timeout=12000)
            artist = page.evaluate("navigator.mediaSession.metadata.artist")
            self.assertEqual(artist, "Dealer 2♥ · $50 main · $10 Buster")
            pair_art, pair_labels = self.artwork()
            for glyph in ["8", "♠"]:
                positions = [label["x"] for label in pair_labels if label["text"] == glyph]
                self.assertEqual(len(set(positions)), 2, f"Expected {glyph} on each card")
            # Lucky Lucky has resolved; the compact header includes the live
            # $50 main wager and $10 Buster wager while details describe the hand.
            expect(page.locator("#tableGlance small")).to_have_text("Bet $60")

            page.locator("#tableGlance").tap()
            expect(page.locator("#glanceDetail")).to_have_text("$50 wager · Dealer 2")
            page.locator("#glanceSettings").tap()
            page.locator("#oTotals").check()
            page.wait_for_function("navigator.mediaSession.metadata?.title === 'Your turn · 16'")
            total_art, total_labels = self.artwork()
            self.assertEqual([label["text"] for label in total_labels], ["16"])
            self.assertNotEqual(total_art, pair_art)
            self.assertEqual(page.evaluate("navigator.mediaSession.metadata.artist"), artist)
            page.locator("#oSound").uncheck()
            page.wait_for_function("audioProbe.track.paused && navigator.mediaSession.metadata === null "
                                   "&& navigator.mediaSession.playbackState === 'none'")
            browser.close()
