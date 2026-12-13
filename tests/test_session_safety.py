"""Real-browser persistence tests, deliberately independent of WebGL rendering.

Use Original 2D so software graphics cannot hide save/ownership regressions.
These checks exercise real controls, reloads, tabs, and production game state;
they do not establish visual quality or GPU performance.
"""
import json
import os
import time
import unittest

from playwright.sync_api import expect, sync_playwright

from test_table import edit_saved_game, serve_checkout
from test_cinematic_table import NO_WEBGL


LOCK_OBSERVER = """
(() => {
    'use strict';
    const locks = navigator.locks;
    if (!locks?.request) return;
    const original = locks.request, events = window.__qc21LockEvents = [];
    let sequence = 0;
    const record = (id, event, detail = {}) => {
        const entry = {id, event, at:Math.round(performance.now()), ...detail};
        events.push(entry); if (events.length > 20) events.shift();
        console.info('QC21_LOCK_EVENT '+JSON.stringify(entry));
    };
    const failure = error => ({name:error?.name, message:error?.message || String(error)});
    locks.request = function(name, options, callback) {
        const index = typeof options === 'function' ? 1 : 2;
        const args = [...arguments], invoke = args[index];
        if (name !== 'queen-city-21-game' || typeof invoke !== 'function') return original.apply(this,args);
        const id = ++sequence, signal = index === 2 ? options?.signal : null;
        let granted = false;
        record(id,'request',{mode:options?.mode,ifAvailable:options?.ifAvailable,signalAborted:signal?.aborted});
        signal?.addEventListener('abort',()=>record(id,'abort',{granted,reason:failure(signal.reason)}),{once:true});
        args[index] = function(lock) {
            granted = !!lock; record(id,'callback',{granted});
            return invoke.apply(this,arguments);
        };
        let promise;
        try { promise = original.apply(this,args); }
        catch (error) { record(id,'threw',{granted,error:failure(error)}); throw error; }
        promise.then(()=>record(id,'resolved',{granted}),error=>record(id,'rejected',{granted,error:failure(error)}));
        return promise;
    };
})();
"""


class SessionSafetyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        executable = os.environ.get("QC21_CHROMIUM_EXECUTABLE")
        engine = os.environ.get("QC21_SESSION_BROWSER", "chromium" if executable else "webkit")
        cls.browser = playwright.chromium.launch(executable_path=executable, args=[
            "--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"
        ]) if engine == "chromium" else playwright.webkit.launch()
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.context = self.browser.new_context(viewport={"width": 1366, "height": 768},
                                                reduced_motion="reduce", service_workers="block")
        self.addCleanup(self.context.close)
        self.context.set_default_timeout(30000)
        self.context.set_default_navigation_timeout(30000)
        self.context.route("**/*", serve_checkout)
        self.context.add_init_script(NO_WEBGL)
        self.context.add_init_script(LOCK_OBSERVER)
        self.context.add_init_script("""
            if (!localStorage.getItem('bj-cincy')) {
                localStorage.setItem('bj-cincy', JSON.stringify({bank:1000,set:{
                    tableView:'classic',sound:false,coach:false,speed:3
                }}));
            }
            localStorage.setItem('qc21-share-rounds', 'off');
        """)
        self.errors = []
        self.events = []
        self.started = time.monotonic()
        self.addCleanup(lambda: self.assertEqual(self.errors, []))

    def page(self, fallback=False, init=None):
        page = self.context.new_page()
        if init:
            page.add_init_script(init)
        if fallback:
            page.add_init_script("Object.defineProperty(navigator, 'locks', {value:undefined});")
        number = len(self.context.pages)
        def record(kind, value):
            self.events.append({"tab": number, "at": round(time.monotonic()-self.started, 3),
                                "kind": kind, "value": value})
            del self.events[:-40]
        def page_error(error):
            self.errors.append(str(error))
            record("pageerror", str(error))
        page.on("pageerror", page_error)
        page.on("framenavigated", lambda frame: record("navigation", frame.url)
                if frame == page.main_frame else None)
        page.on("console", lambda message: record("console", {"type": message.type, "text": message.text[:700]})
                if not message.text.startswith("QC21_SESSION_STATE ") else None)
        page.goto("https://table.test")
        return page

    def ready(self, page):
        page.wait_for_function("window.QC21Session?.state === 'active' && !!window.__bj")

    def play(self, page):
        page.bring_to_front()
        self.ready(page)
        if page.locator("#home").is_visible():
            page.locator("#hPlay").click()

    def takeover(self, first, second):
        try:
            second.bring_to_front()
            expect(second.locator("#sessionContinue")).to_be_visible()
            second.locator("#sessionContinue").click()
            self.ready(second)
            # Losing ownership reloads the old tab to stop its in-flight animations.
            # Wait for the replacement document before checking its banner.
            first.wait_for_function("window.QC21Session?.state === 'passive'", polling=100)
            expect(first.locator("#sessionContinue")).to_be_visible()
        except Exception as error:
            self.takeover_diagnostics(first, second, error)
            raise

    def takeover_diagnostics(self, first, second, error):
        """Report failure state without unbounded evaluate calls or changing the test outcome."""
        report = {"error": str(error), "events": list(self.events), "page_errors": list(self.errors), "tabs": []}
        prefix = "QC21_SESSION_STATE "
        for number, page in enumerate((first, second), 1):
            captured = []
            problem = None
            def capture(message):
                if message.text.startswith(prefix):
                    try:
                        captured.append(json.loads(message.text[len(prefix):]))
                    except ValueError:
                        pass
            page.on("console", capture)
            try:
                # wait_for_function bounds even an unresponsive document. The console
                # result avoids an additional, potentially unbounded handle/evaluate call.
                page.wait_for_function("""() => {
                    const key = '__qc21FailureDiagnostic';
                    if (window[key]) return window[key].done;
                    const pending = window[key] = {done:false};
                    const read = (store, name) => {try{return store.getItem(name)}catch(e){return {error:String(e)}}};
                    const parse = value => {try{return JSON.parse(value)}catch(e){return {error:String(e),raw:String(value).slice(0,1200)}}};
                    const game = window.__bj, gate = document.querySelector('#sessionGate');
                    const saved = parse(read(localStorage, 'qc21-save-v1'));
                    const data = {
                        url:location.href, readyState:document.readyState,
                        guard:window.QC21Session?.state, hasGame:!!game,
                        visibility:document.visibilityState, focus:document.hasFocus(),
                        gate:gate?{text:gate.innerText.slice(0,1200),disabled:gate.querySelector('button')?.disabled}:null,
                        body:document.body?.innerText.slice(0,700),
                        game:game?{phase:game.phase,busy:game.busy,bank:game.P.bank,pos:game.pos,stage:game.SNAP?.stage}:null,
                        owner:parse(read(localStorage,'qc21-game-owner-v1')),
                        request:parse(read(localStorage,'qc21-game-takeover-v1')),
                        reply:parse(read(localStorage,'qc21-game-takeover-reply-v1')),
                        tab:read(sessionStorage,'qc21-game-tab-v1'), passive:read(sessionStorage,'qc21-game-passive-v1'),
                        lockEvents:window.__qc21LockEvents || [],
                        save:saved&&{v:saved.v,revision:saved.revision,bank:saved.profile?.bank,
                            pos:saved.table?.pos,bets:saved.table?.bets,round:saved.table?.round,
                            history:saved.history,error:saved.error,raw:saved.raw}
                    };
                    const finish = locks => {
                        if (pending.done) return;
                        pending.done = true; data.locks = locks;
                        console.info('QC21_SESSION_STATE '+JSON.stringify(data));
                    };
                    if (!navigator.locks?.query) finish(null);
                    else {
                        const timer = setTimeout(()=>finish({error:'lock query exceeded 300ms'}),300);
                        navigator.locks.query().then(value=>{clearTimeout(timer);finish(value)},
                            error=>{clearTimeout(timer);finish({error:String(error)})});
                    }
                    return pending.done;
                }""", polling=100, timeout=1500)
            except Exception as diagnostic_error:
                problem = str(diagnostic_error)
            finally:
                page.remove_listener("console", capture)
            report["tabs"].append({"tab": number, "state": captured[-1] if captured else None,
                                   "diagnostic_error": problem or (None if captured else "no snapshot")})
        print("QC21 takeover failure: " + json.dumps(report, separators=(",", ":")), flush=True)

    def assert_one_finished_round(self, page, bank=1025):
        page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
        self.assertEqual(page.evaluate("__bj.P.bank"), bank)
        self.assertEqual(page.evaluate("__bj.P.stats.hands"), 1)
        self.assertEqual(page.evaluate("__bj.P.train.sess.hands"), 1)
        saved = page.evaluate("""() => JSON.parse(localStorage.getItem('qc21-save-v1') || 'null') || ({
            profile:JSON.parse(localStorage.getItem('bj-cincy')),
            table:JSON.parse(localStorage.getItem('bj-cincy-table')),
            history:JSON.parse(localStorage.getItem('qc21-history-v1'))
        })""")
        self.assertEqual(saved["profile"]["bank"], bank)
        self.assertIsNone(saved["table"]["round"])
        self.assertEqual(len(saved["history"]), 1)
        self.assertEqual(saved["history"][0]["net"], bank-1000)
        page.reload()
        self.ready(page)
        self.assertEqual(page.evaluate("__bj.P.bank"), bank)
        self.assertEqual(page.evaluate("__bj.P.stats.hands"), 1)
        self.assertEqual(page.evaluate("JSON.parse(localStorage.getItem('qc21-history-v1')).length"), 1)

    def staged(self, page, sequence):
        self.play(page)
        page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
        page.locator('#rack [data-v="25"]').click()
        edit_saved_game(page, """({table}, sequence) => {
            const cards = table.shoe.match(/../g);
            sequence.forEach((card, i) => {
                const to = table.pos+i, from = cards.indexOf(card, to);
                if (from < 0) throw Error('Missing fixture card');
                [cards[to], cards[from]] = [cards[from], cards[to]];
            });
            table.shoe=cards.join('');
        }""", sequence)
        page.reload()
        self.play(page)

    def win(self, page):
        self.staged(page, ["TS", "9D", "KH", "9C"])
        page.locator("#bDeal").click()
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        page.locator('#acts [data-a="stand"]').click()
        page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")

    def test_stale_tab_cannot_replace_two_completed_wins(self):
        first = self.page()
        self.win(first)
        second = self.page()
        expect(second.locator("#sessionContinue")).to_be_visible()
        self.assertFalse(second.evaluate("!!window.__bj"))
        self.win(first)
        self.assertEqual(first.evaluate("__bj.P.bank"), 1050)
        self.takeover(first, second)
        self.assertEqual(second.evaluate("__bj.P.bank"), 1050)
        self.assertEqual(second.evaluate("__bj.P.stats.hands"), 2)
        second.locator("#hPlay").click()
        second.locator("#bMenu").click()
        second.locator('[data-open="m-set"]').click()
        second.locator("#oCoach").check()
        second.reload()
        self.ready(second)
        self.assertEqual(second.evaluate("__bj.P.bank"), 1050)
        self.assertEqual(second.evaluate("__bj.P.stats.hands"), 2)
        self.assertEqual(second.evaluate("JSON.parse(localStorage.getItem('qc21-history-v1')).length"), 2)
        # An already-open older build may know only the legacy keys. Its write
        # must not override the new authoritative checkpoint after migration.
        second.evaluate("""() => {
            const stale=JSON.parse(localStorage.getItem('bj-cincy'));
            stale.bank=1025;stale.stats.hands=1;
            localStorage.setItem('bj-cincy',JSON.stringify(stale));
        }""")
        second.reload()
        self.ready(second)
        self.assertEqual(second.evaluate("__bj.P.bank"), 1050)
        self.assertEqual(second.evaluate("__bj.P.stats.hands"), 2)
        self.assertEqual(second.evaluate("JSON.parse(localStorage.getItem('qc21-save-v1')).history.length"), 2)

    def test_takeover_preserves_staged_chips_and_normal_reload(self):
        first = self.page()
        self.play(first)
        first.locator('#rack [data-v="25"]').click()
        second = self.page()
        self.takeover(first, second)
        self.play(second)
        self.assertEqual(second.evaluate("({bank:__bj.P.bank,bet:__bj.bets.main})"),
                         {"bank": 975, "bet": 25})
        second.reload()
        self.ready(second)
        expect(second.locator("#sessionContinue")).to_have_count(0)
        self.assertEqual(second.evaluate("({bank:__bj.P.bank,bet:__bj.bets.main})"),
                         {"bank": 975, "bet": 25})

    def test_storage_fallback_also_requires_explicit_takeover(self):
        first = self.page(fallback=True)
        self.play(first)
        first.locator('#rack [data-v="25"]').click()
        second = self.page(fallback=True)
        expect(second.locator("#sessionContinue")).to_be_visible()
        second.reload()
        expect(second.locator("#sessionContinue")).to_be_visible()
        self.assertTrue(first.evaluate("QC21Session.canWrite()"))
        self.takeover(first, second)
        self.play(second)
        self.assertEqual(second.evaluate("({bank:__bj.P.bank,bet:__bj.bets.main})"),
                         {"bank": 975, "bet": 25})

    def test_takeover_during_initial_deal_resumes_the_same_hand_once(self):
        first = self.page()
        self.staged(first, ["TS", "9D", "KH", "9C"])
        # Deliberately use the supported slower speed to transfer while the
        # initial animation is running, rather than relying on a timing race.
        first.evaluate("__bj.P.set.speed=.7")
        second = self.page()
        first.bring_to_front()
        first.locator("#bDeal").click()
        first.wait_for_function("__bj.phase === 'dealing' && __bj.SNAP?.stage === 'deal'")
        self.takeover(first, second)
        self.play(second)
        second.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        self.assertEqual(second.evaluate("__bj.hands[0].cards.map(c=>c.r+c.s)"), ["10S", "KH"])
        self.assertEqual(second.evaluate("__bj.dealer.cards.map(c=>c.r+c.s)"), ["9D", "9C"])
        self.assertEqual(second.evaluate("__bj.pos"), 5)
        second.locator('#acts [data-a="stand"]').click()
        self.assert_one_finished_round(second)

    def test_timed_out_takeover_finishes_after_delayed_owner_response(self):
        first = self.page(init="""
            window.__holdTakeover = false;
            window.__heldTakeovers = [];
            addEventListener('storage', event => {
                if (event.key === 'qc21-game-takeover-v1' && window.__holdTakeover) {
                    event.stopImmediatePropagation();
                    __heldTakeovers.push({key:event.key,oldValue:event.oldValue,newValue:event.newValue,
                        storageArea:event.storageArea,url:event.url});
                }
            }, true);
            window.__releaseTakeover = () => {
                __holdTakeover = false;
                for (const event of __heldTakeovers.splice(0)) dispatchEvent(new StorageEvent('storage',event));
            };
        """)
        self.staged(first, ["TS", "9D", "KH", "9C"])
        first.evaluate("__bj.P.set.speed=.7; __holdTakeover=true")
        second = self.page()
        first.bring_to_front()
        first.locator("#bDeal").click()
        first.wait_for_function("__bj.phase === 'dealing' && __bj.SNAP?.stage === 'deal'")
        second.bring_to_front()
        second.locator("#sessionContinue").click()
        try:
            second.wait_for_function("""QC21Session.state === 'passive' &&
                document.querySelector('#sessionGate').textContent.includes('Waiting for your other tab to finish saving')""", polling=100)
            self.assertFalse(second.evaluate("QC21Session.canWrite()"))
            self.assertFalse(second.evaluate("!!window.__bj"))
            self.assertTrue(first.evaluate("QC21Session.canWrite()"))
            self.assertEqual(first.evaluate("__heldTakeovers.length"), 1)
            request = second.evaluate("localStorage.getItem('qc21-game-takeover-v1')")
            # The original Continue must finish after the safe response arrives;
            # do not click again or retry the browser assertion.
            first.evaluate("setTimeout(__releaseTakeover,0)")
            self.ready(second)
            first.wait_for_function("window.QC21Session?.state === 'passive'", polling=100)
        except Exception as error:
            self.takeover_diagnostics(first, second, error)
            raise
        self.assertEqual(second.evaluate("localStorage.getItem('qc21-game-takeover-v1')"), request)
        self.play(second)
        second.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        self.assertEqual(second.evaluate("__bj.hands[0].cards.map(c=>c.r+c.s)"), ["10S", "KH"])
        self.assertEqual(second.evaluate("__bj.dealer.cards.map(c=>c.r+c.s)"), ["9D", "9C"])
        self.assertEqual(second.evaluate("__bj.pos"), 5)
        self.assertEqual(second.evaluate("__bj.P.bank"), 975)
        second.locator('#acts [data-a="stand"]').click()
        self.assert_one_finished_round(second)

    def test_takeover_after_hit_keeps_cards_and_completed_decision(self):
        first = self.page()
        self.staged(first, ["9S", "6D", "2H", "TC", "9C", "2S"])
        first.locator("#bDeal").click()
        first.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        first.locator('#acts [data-a="hit"]').click()
        first.wait_for_function("__bj.phase === 'player' && !__bj.busy && __bj.hands[0].cards.length === 3")
        second = self.page()
        self.takeover(first, second)
        self.play(second)
        second.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        self.assertEqual(second.evaluate("__bj.hands[0].cards.map(c=>c.r+c.s)"), ["9S", "2H", "9C"])
        self.assertEqual(second.evaluate("__bj.pos"), 6)
        second.locator('#acts [data-a="stand"]').click()
        self.assert_one_finished_round(second)

    def test_takeover_during_dealer_reveal_settles_once(self):
        first = self.page()
        self.staged(first, ["TS", "9D", "KH", "9C"])
        first.locator("#bDeal").click()
        first.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        second = self.page()
        first.bring_to_front()
        first.evaluate("__bj.P.set.speed=.7")
        first.locator('#acts [data-a="stand"]').click()
        first.wait_for_function("__bj.phase === 'dealer' && __bj.SNAP?.stage === 'dealer'")
        self.takeover(first, second)
        self.play(second)
        self.assert_one_finished_round(second)

    def test_takeover_during_payout_does_not_credit_again(self):
        first = self.page()
        self.staged(first, ["TS", "9D", "KH", "9C"])
        first.locator("#bDeal").click()
        first.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        second = self.page()
        first.bring_to_front()
        first.evaluate("__bj.P.set.speed=.7")
        first.locator('#acts [data-a="stand"]').click()
        first.wait_for_function("__bj.phase === 'done' && __bj.SNAP?.stage === 'settled'")
        self.assertEqual(first.evaluate("__bj.P.bank"), 1025)
        self.takeover(first, second)
        self.play(second)
        self.assert_one_finished_round(second)

    def test_takeover_preserves_split_hands_and_doubled_stake(self):
        first = self.page()
        self.staged(first, ["8S", "6D", "8H", "TC", "3S", "TD", "2C", "5D"])
        first.locator("#bDeal").click()
        first.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        first.locator('#acts [data-a="split"]').click()
        first.wait_for_function("__bj.phase === 'player' && !__bj.busy && __bj.hands.length === 2")
        first.locator('#acts [data-a="double"]').click()
        first.wait_for_function("__bj.phase === 'player' && !__bj.busy && __bj.hands[1].cards.length === 2")
        second = self.page()
        self.takeover(first, second)
        self.play(second)
        second.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        self.assertEqual(second.evaluate("__bj.P.bank"), 925)
        self.assertEqual(second.evaluate("__bj.hands.map(h=>({bet:h.bet,doubled:h.doubled,cards:h.cards.map(c=>c.r+c.s)}))"), [
            {"bet":50,"doubled":True,"cards":["8S","3S","10D"]},
            {"bet":25,"doubled":False,"cards":["8H","2C"]}
        ])
        second.locator('#acts [data-a="stand"]').click()
        self.assert_one_finished_round(second, bank=975)

    def test_save_write_failure_keeps_the_last_complete_checkpoint(self):
        page = self.page()
        self.play(page)
        page.locator('#rack [data-v="25"]').click()
        before = page.evaluate("localStorage.getItem('qc21-save-v1')")
        self.assertIsNotNone(before)
        page.evaluate("""() => {
            const original = Storage.prototype.setItem;
            window.restoreStorageWrites = () => { Storage.prototype.setItem=original; };
            Storage.prototype.setItem = function(key,value) {
                if (this===localStorage && key==='qc21-save-v1') {
                    throw new DOMException('Storage is full', 'QuotaExceededError');
                }
                return original.call(this,key,value);
            };
        }""")
        page.locator('#rack [data-v="25"]').click()
        page.wait_for_function("QC21Session.state === 'blocked'")
        self.assertEqual(page.evaluate("localStorage.getItem('qc21-save-v1')"), before)
        self.assertFalse(page.evaluate("QC21Session.canWrite()"))
        page.evaluate("restoreStorageWrites()")
        page.reload()
        self.play(page)
        self.assertEqual(page.evaluate("({bank:__bj.P.bank,bet:__bj.bets.main})"),
                         {"bank":975,"bet":25})

    def test_owner_storage_failure_does_not_start_a_writable_game(self):
        page = self.page(init="""
            const original = Storage.prototype.setItem;
            Storage.prototype.setItem = function(key,value) {
                if (this===localStorage && key==='qc21-game-owner-v1') {
                    throw new DOMException('Storage is full', 'QuotaExceededError');
                }
                return original.call(this,key,value);
            };
        """)
        page.wait_for_function("QC21Session.state === 'blocked'")
        self.assertFalse(page.evaluate("QC21Session.canWrite()"))
        self.assertFalse(page.evaluate("!!window.__bj"))
        expect(page.locator("#sessionGate")).to_be_visible()

    def test_corrupt_canonical_save_is_preserved_for_recovery(self):
        page = self.page()
        self.play(page)
        page.locator('#rack [data-v="25"]').click()
        legacy = page.evaluate("localStorage.getItem('bj-cincy')")
        page.evaluate("localStorage.setItem('qc21-save-v1','{interrupted')")
        page.reload()
        page.wait_for_function("QC21Session.state === 'blocked'")
        self.assertFalse(page.evaluate("QC21Session.canWrite()"))
        self.assertEqual(page.evaluate("localStorage.getItem('qc21-save-v1')"), "{interrupted")
        self.assertEqual(page.evaluate("localStorage.getItem('bj-cincy')"), legacy)

    def test_repeated_hit_does_not_make_a_second_decision(self):
        page = self.page()
        self.staged(page, ["3S", "6D", "4H", "TC", "2S", "3D"])
        page.locator("#bDeal").click()
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        page.keyboard.down("h")
        page.wait_for_function("__bj.hands[0].cards.length === 3 && !__bj.busy")
        # A second keydown before keyup is an actual keyboard auto-repeat.
        page.keyboard.down("h")
        page.wait_for_timeout(350)
        self.assertEqual(page.evaluate("__bj.hands[0].cards.length"), 3)
        page.keyboard.up("h")
        page.keyboard.press("h")
        page.wait_for_function("__bj.hands[0].cards.length === 4 && !__bj.busy")


if __name__ == "__main__":
    unittest.main()
