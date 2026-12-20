import unittest

from playwright.sync_api import sync_playwright

from test_table import ORIGIN, ROOT, serve_checkout, wait_for_game


# The game constructs its ordinary gain, compressor, sources and envelopes.
# Only its output device is replaced so CI can inspect the actual PCM.
OFFLINE_DEVICE = """
window.AudioContext = function () {
    const device = new OfflineAudioContext(1, 44100 * 4, 44100);
    // Offline rendering closes each take. Simulate a foreground, unlocked speaker.
    Object.defineProperty(device, 'state', {get: () => 'running'});
    return device;
};
"""

PROBE = """
window.dealerProbe = {ready:()=>!!dealerAudio,talking:()=>!!speaking,peaks:()=>{
    const pcm=dealerAudio.getChannelData(0),rate=dealerAudio.sampleRate/1000;
    return Object.fromEntries(Object.entries(dealerCues).map(([name,[start,length]])=>
        [name,pcm.subarray(start*rate,(start+length)*rate).reduce((v,x)=>Math.max(v,Math.abs(x)),0)]));
}};
window.renderCue = async (cue, variation, muted) => {
    silenceEffects();
    ac = null;
    P.set.sound = true;
    audioWake();
    if (muted) {
        snd('shuffle');  // Muting must also silence a cue already scheduled.
        const toggle = document.querySelector('#oSound');
        toggle.checked = false;
        toggle.dispatchEvent(new Event('change'));
    }
    const random = Math.random;
    let seed = 797009 * variation + 41;
    let first = true;
    Math.random = () => {
        if (first) { first = false; return (variation + 0.5) / 8; }
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
    try {
        if (cue === 'blackjackChime') blackjackChime();
        else if (cue === 'evenMoneyChime') blackjackChime(false);
        else snd(cue);
    } finally {
        Math.random = random;
    }
    const samples = (await ac.startRendering()).getChannelData(0);
    let peak = 0;
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    return peak;
};
"""

CUES = ("deal", "flip", "peek", "collect", "chip", "chips", "pay", "bj", "take",
        "push", "shuffle", "good", "bad", "blackjackChime", "evenMoneyChime")


class SoundTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        cls.browser = playwright.webkit.launch()
        cls.addClassCleanup(cls.browser.close)

    def open_table(self, missing=False):
        page = self.browser.new_page()
        self.addCleanup(page.close)
        page.route("**/*", serve_checkout)
        if missing:
            page.route("**/snd/*.mp3", lambda r: r.abort())
        html = (ROOT / "index.html").read_text()
        marker = "window.__bj="
        self.assertIn(marker, html)
        page.route(ORIGIN + "/", lambda r: r.fulfill(
            content_type="text/html", body=html.replace(marker, PROBE + marker, 1)))
        page.add_init_script(OFFLINE_DEVICE)
        page.goto(ORIGIN)
        wait_for_game(page)
        return page

    def check_cues(self, page, variations, muted=False):
        for cue in CUES:
            for variation in range(variations):
                with self.subTest(cue=cue, variation=variation, muted=muted):
                    peak = page.evaluate("args => renderCue(...args)", [cue, variation, muted])
                    if muted:
                        self.assertEqual(peak, 0)
                    else:
                        self.assertGreater(peak, 0.001, "No meaningful audio output")
                        self.assertLess(peak, 10 ** (-1 / 20), "Less than 1 dB of peak headroom")

    def test_recordings_decode_and_cues_have_headroom(self):
        page = self.open_table()
        files = {p.stem for p in (ROOT / "snd").glob("*.mp3") if p.stem not in {'jessica-reactions-v1', 'roger-reactions-v1', 'jessica-jokes-v1', 'roger-jokes-v1', 'floor-v1', 'skyship-wind-v1', 'manor-storm-v1', 'manor-thunder-v1', "table-ambience", "dealer-v1", "dealer-v2", "jessica-v1", "roger-v1"}}
        self.assertEqual(len(files), 36)
        page.wait_for_function("Object.keys(__bj.BUF).length >= 36")
        decoded = page.evaluate("""() => Object.keys(__bj.BUF).filter(key =>
            __bj.BUF[key].getChannelData(0).some(sample => Math.abs(sample) > 0.001))""")
        self.assertEqual(set(decoded), files)
        self.check_cues(page, variations=8)

    def test_missing_recordings_fall_back_and_mute_silences_every_cue(self):
        page = self.open_table(missing=True)
        self.assertEqual(page.evaluate("Object.keys(__bj.BUF)"), [])
        self.check_cues(page, variations=1)
        self.check_cues(page, variations=1, muted=True)

    def test_spoken_dealer_decodes_and_obeys_both_switches(self):
        page = self.open_table()
        page.locator("#hPlay").click()
        page.wait_for_function("window.dealerProbe?.ready()")
        peaks = page.evaluate("dealerProbe.peaks()")
        self.assertEqual(len(peaks), 95)
        for name, peak in peaks.items():
            self.assertGreater(peak, .01, name)
            self.assertLess(peak, .99, name)
        page.locator("#bMenu").click()
        page.locator('[data-open="m-set"]').click()
        choice = page.locator('#oDealerName')
        self.assertEqual(choice.input_value(), 'jessica')
        choice.select_option('roger')
        page.wait_for_function("dealerProbe.ready() && dealerProbe.talking()")
        second = page.evaluate('dealerProbe.peaks()')
        self.assertEqual(second.keys(), peaks.keys())
        self.assertNotEqual(second, peaks)
        for name, peak in second.items():
            self.assertGreater(peak, .01, name)
            self.assertLess(peak, .99, name)
        page.locator('#bSndTest').click()
        page.wait_for_function("dealerProbe.talking()")
        # One Dealer voice menu replaces the separate on/off switch.
        choice.select_option('off')
        self.assertFalse(page.evaluate('dealerProbe.talking()'))
        self.assertTrue(page.locator('#oSound').is_checked())
        self.assertFalse(page.evaluate('__bj.P.set.dealerVoice'))
        self.assertEqual(page.evaluate('__bj.P.set.dealerName'), 'roger')
        choice.select_option('roger')
        page.wait_for_function("dealerProbe.talking()")
        page.locator('#oSound').uncheck()
        self.assertFalse(page.evaluate('dealerProbe.talking()'))
        self.assertTrue(page.locator('#soundMore').is_hidden())

        page.reload()
        wait_for_game(page)
        self.assertEqual(page.evaluate('__bj.P.set.dealerName'), 'roger')
