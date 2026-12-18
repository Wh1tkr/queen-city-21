"""Journey integration through real game controls and the atomic saved game.

The default suite deliberately uses Original 2D. The focused evidence script
adds responsive Journey captures and one actual WebGL reward application.
Fixtures change only legacy input or the upcoming cards in the saved shoe;
no production progress, award, save, or settlement function is invoked by tests.
"""

from copy import deepcopy
import json
import os
from pathlib import Path
import unittest
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from test_cinematic_table import NO_WEBGL
from test_table import edit_saved_game, table_tap


ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://table.test"
WIN = ["TS", "9D", "KH", "9C"]


def launch_browser(playwright, engine="webkit"):
    if engine == "chromium":
        return playwright.chromium.launch(
            executable_path=os.environ.get("QC21_CHROMIUM_EXECUTABLE"),
            args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                  "--enable-unsafe-swiftshader"],
        )
    return playwright.webkit.launch()


def saved_game(page):
    return page.evaluate("JSON.parse(localStorage.getItem('qc21-save-v1'))")


def live_game(page):
    """Read game-owned state; DOM/canvas objects are deliberately not serialized."""
    return page.evaluate("""() => {
        const g = window.__bj;
        if (!g) return null;
        return JSON.parse(JSON.stringify({phase:g.phase,busy:g.busy,bank:g.P.bank,
            bets:g.bets,pos:g.pos,rc:g.rc,tensSeen:g.tensSeen,stats:g.P.stats,
            train:g.P.train,round:g.SNAP,shoe:g.SH,
            hands:g.hands.map(h=>({cards:h.cards,bet:h.bet,result:h.result,
                doubled:h.doubled,split:h.split,splitA:h.splitA,done:h.done})),
            dealer:{cards:g.dealer.cards,hidden:g.dealer.hidden}}));
    }""")


def protected_save(saved, allow_journey=False):
    """Everything other than intended preferences and the envelope revision."""
    result = deepcopy(saved)
    result.pop("revision", None)
    for key in ("look", "casinoLooks", "studioLooks", "name", "xmas"):
        result["profile"].get("set", {}).pop(key, None)
    if allow_journey:
        result["profile"].pop("journey", None)
    return result


class JourneyFixture:
    def __init__(self, browser, *, profile=None, history=None, view="classic",
                 viewport=None, touch=False, no_webgl=True, root=ROOT):
        self.root = Path(root)
        self.errors = []
        self.asset_errors = []
        self.console_errors = []
        self.requests = set()
        self.context = browser.new_context(
            viewport=viewport or {"width": 1366, "height": 768},
            device_scale_factor=1, has_touch=touch, is_mobile=touch,
            reduced_motion="reduce", service_workers="block", locale="en-US",
        )
        self.context.set_default_timeout(30000)
        self.context.set_default_navigation_timeout(30000)
        self.context.route("**/*", self.serve)
        if no_webgl:
            self.context.add_init_script(NO_WEBGL)
        initial = {"bank": 1000, "set": {"tableView": view, "sound": False,
                   "ambience": False, "coach": False, "speed": 3, "keep": True}}
        if profile:
            initial.update({key: value for key, value in profile.items() if key != "set"})
            initial["set"].update(profile.get("set", {}))
        self.context.add_init_script("""(() => {
            if (location.hostname !== 'table.test') return;
            if (!localStorage.getItem('qc21-journey-test-seeded')) {
                localStorage.setItem('bj-cincy', JSON.stringify(PROFILE));
                localStorage.setItem('qc21-history-v1', JSON.stringify(HISTORY));
                localStorage.setItem('qc21-journey-test-seeded', '1');
            }
            localStorage.setItem('qc21-share-rounds', 'off');
        })();""".replace("PROFILE", json.dumps(initial)).replace("HISTORY", json.dumps(history or [])))

    def serve(self, route):
        url = urlsplit(route.request.url)
        if url.netloc != "table.test":
            route.abort()
            return
        relative = url.path.lstrip("/") or "index.html"
        self.requests.add(relative)
        path = self.root / relative
        if path.is_file():
            route.fulfill(path=path)
        else:
            self.asset_errors.append({"url": route.request.url, "status": 404})
            route.fulfill(status=404)

    def page(self):
        page = self.context.new_page()
        page.on("pageerror", lambda error: self.errors.append(str(error)))
        page.on("console", lambda message: self.console_errors.append(message.text)
                if message.type == "error" else None)
        page.on("requestfailed", lambda request: self.asset_errors.append(
            {"url": request.url, "failure": request.failure})
            if urlsplit(request.url).netloc == "table.test" else None)
        page.goto(ORIGIN)
        return page

    @staticmethod
    def ready(page):
        page.wait_for_function("window.QC21Session?.state === 'active' && !!window.__bj && !!window.QC21Journey")

    def play(self, page):
        page.bring_to_front()
        self.ready(page)
        if page.locator("#home").is_visible():
            page.locator("#hPlay").click()

    def prepare_shoe(self, page, sequence=WIN):
        """Set the game's existing shoe on Home, before first expensive 3D paint."""
        self.ready(page)
        edit_saved_game(page, """({table}, sequence) => {
            if (!table?.shoe || table.round) throw Error('Expected an idle saved shoe');
            const cards = table.shoe.match(/../g);
            sequence.forEach((card, i) => {
                const to = table.pos+i, from = cards.indexOf(card, to);
                if (from < 0) throw Error('Missing fixture card');
                [cards[to], cards[from]] = [cards[from], cards[to]];
            });
            table.shoe = cards.join('');
        }""", sequence)
        page.reload()
        self.ready(page)

    def deal(self, page):
        self.play(page)
        table_tap(page, '#rack [data-v="25"]')
        page.locator("#bDeal").click()
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")

    @staticmethod
    def stand(page):
        page.locator('#acts [data-a="stand"]').click()
        page.wait_for_function("__bj.phase === 'done' && __bj.SNAP?.stage === 'settled'")
        expect(page.locator("#nextHand")).to_be_visible()

    @staticmethod
    def next_hand(page):
        page.locator("#nextHand").click()
        page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")

    @staticmethod
    def open_journey(page):
        if page.locator("#home").is_visible():
            page.locator("#hJourney").click()
        else:
            page.locator("#bMenu").click()
            page.locator("#bJourney").click()
        expect(page.locator("#m-journey")).to_be_visible()

    @staticmethod
    def close_journey(page):
        page.locator("#m-journey [data-close]").click()
        expect(page.locator("#m-journey")).not_to_be_visible()

    @staticmethod
    def open_maker(page, view="classic"):
        if page.locator("#home").is_visible():
            page.locator("#hStudio").click()
        else:
            page.locator("#bMenu").click()
            page.locator('#m-menu [data-open="m-look"]').click()
        expect(page.locator("#m-look")).to_be_visible()
        if page.locator("#casinoMakerEditor").is_visible():
            page.locator("#casinoMakerBack").click()
        page.locator(f'[data-maker-view="{view}"]').click()
        expect(page.locator("#casinoMakerEditor")).to_be_visible()

    @staticmethod
    def save_design(page, name="Journey test design"):
        page.locator('[data-studio-jump="studioLibrary"]').click()
        page.locator("#studioSaveName").fill(name)
        page.locator("#studioSave").click()
        expect(page.locator("#studioStatus")).to_have_text("Saved " + name)

    @staticmethod
    def complete_lesson(page, number=0):
        if page.locator("#home").is_visible():
            page.locator("#hTrain").click()
        else:
            page.locator("#bMenu").click()
            page.locator("#bTrain").click()
        page.locator('#tTabs [data-tab="learn"]').click()
        page.locator(f'#tBody .lcard[data-l="{number}"]').click()
        steps = page.evaluate("n => __bj.lessons()[n].steps.map(s => s.q ? String(s.q.a) : null)", number)
        for answer in steps:
            if answer is not None:
                # Matching the data value avoids translated punctuation in visible text.
                page.locator('#tBody [data-o=' + json.dumps(answer) + ']').click()
            page.locator("#tNext").click()
        page.wait_for_function("n => __bj.P.train.done[n] === 1", arg=number)
        page.locator("#tBack").click()

    def close(self):
        self.context.close()


class JourneyIntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        engine = os.environ.get("QC21_JOURNEY_BROWSER", "webkit")
        cls.browser = launch_browser(playwright, engine)
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.fixtures = []
        self.records = []

    def fixture(self, **kwargs):
        fixture = JourneyFixture(self.browser, **kwargs)
        self.fixtures.append(fixture)
        self.addCleanup(fixture.close)
        return fixture

    def checkpoint(self, name, page):
        self.records.append({"name": name, "save": saved_game(page), "game": live_game(page)})

    def tearDown(self):
        output = os.environ.get("QC21_JOURNEY_OUTPUT")
        data = {"test": self.id(), "checkpoints": self.records,
                "page_errors": [error for fixture in self.fixtures for error in fixture.errors],
                "asset_errors": [error for fixture in self.fixtures for error in fixture.asset_errors]}
        if output:
            path = Path(output)
            path.mkdir(parents=True, exist_ok=True)
            (path / (self._testMethodName + ".json")).write_text(json.dumps(data, indent=2) + "\n")
        self.assertEqual(data["page_errors"], [])
        self.assertEqual(data["asset_errors"], [])

    def assert_points(self, page, points):
        JourneyFixture.open_journey(page)
        expect(page.locator('#m-journey [data-journey-total]')).to_have_text(f"{points:,}")
        JourneyFixture.close_journey(page)

    def assert_one_round(self, page):
        saved = saved_game(page)
        journey = saved["profile"]["journey"]
        self.assertEqual(page.evaluate("__bj.P.bank"), 1025)
        if saved["table"]["round"]:
            self.assertEqual(saved["profile"]["bank"], 1000)
            self.assertEqual(saved["table"]["round"]["bank"], 1025)
        else:
            self.assertEqual(saved["profile"]["bank"], 1025)
        self.assertEqual(len(saved["history"]), 1)
        self.assertEqual(saved["history"][0]["net"], 25)
        self.assertEqual(journey["roundIds"], [saved["history"][0]["id"]])
        self.assertIn("round1", journey["earned"])
        self.assertNotIn("round25", journey["earned"])
        self.assertEqual(saved["profile"]["stats"]["hands"], 1)
        return journey

    def test_native_lesson_unlocks_once_and_replay_preserves_award(self):
        fixture = self.fixture()
        page = fixture.page()
        fixture.ready(page)
        before = saved_game(page)
        fixture.complete_lesson(page)
        first = saved_game(page)
        self.assertEqual(first["profile"]["bank"], before["profile"]["bank"])
        self.assertEqual(first["table"], before["table"])
        self.assertEqual(first["history"], before["history"])
        self.assertEqual(first["profile"]["journey"]["progress"]["lessons"], 1)
        self.assert_points(page, 100)
        fixture.open_journey(page)
        page.locator('[data-journey-tab="rewards"]').click()
        expect(page.locator('[data-journey-open="copper-lounge"]')).to_be_enabled()
        expect(page.locator('[data-journey-open="midnight-sapphire"]')).to_be_disabled()
        fixture.close_journey(page)
        fixture.complete_lesson(page)
        self.assertEqual(saved_game(page)["profile"]["journey"], first["profile"]["journey"])
        page.reload()
        fixture.ready(page)
        self.assertEqual(saved_game(page)["profile"]["journey"], first["profile"]["journey"])
        self.checkpoint("lesson-replayed-and-reloaded", page)
        fixture.open_journey(page)
        page.locator('[data-journey-tab="goals"]').click()
        page.locator('[data-journey-action="workout"][data-journey-goal-id="workout1"]').click()
        expect(page.locator("#train")).to_be_visible()
        page.wait_for_function("__bj.QZ.title === 'Daily workout' && __bj.QZ.i === 0 && !!__bj.QZ.q")
        answer = page.evaluate("String(__bj.QZ.q.a)")
        page.locator('#tBody [data-qo=' + json.dumps(answer) + ']').click()
        page.locator("#qNext").click()
        page.wait_for_function("__bj.QZ.i === 1 && !!__bj.QZ.q")
        read_workout = """() => ({title:__bj.QZ.title,index:__bj.QZ.i,correct:__bj.QZ.ok,
            count:__bj.QZ.items.length,answers:__bj.QZ.times.length,
            question:{kind:__bj.QZ.q.kind,say:__bj.QZ.q.say,answer:__bj.QZ.q.a}})"""
        paused = page.evaluate(read_workout)
        page.locator("#tBack").click()
        fixture.open_journey(page)
        page.locator('[data-journey-tab="goals"]').click()
        page.locator('[data-journey-action="workout"][data-journey-goal-id="workout1"]').click()
        expect(page.locator("#train")).to_be_visible()
        self.assertEqual(page.evaluate(read_workout), paused)
        self.assertEqual(saved_game(page)["profile"]["journey"]["progress"]["workouts"], 0)
        self.assertNotIn("workout1", saved_game(page)["profile"]["journey"]["earned"])
        self.checkpoint("Journey-shortcut-resumed-one-answer-workout", page)

    def test_native_round_next_and_reload_do_not_repeat_progress(self):
        fixture = self.fixture()
        page = fixture.page()
        fixture.prepare_shoe(page)
        fixture.deal(page)
        self.assertEqual(saved_game(page)["profile"]["journey"]["roundIds"], [])
        fixture.stand(page)
        awarded = self.assert_one_round(page)
        self.checkpoint("settled-native-round", page)
        fixture.next_hand(page)
        self.assertEqual(self.assert_one_round(page), awarded)
        page.reload()
        fixture.ready(page)
        self.assertEqual(self.assert_one_round(page), awarded)
        self.assert_points(page, 50)
        self.checkpoint("next-and-reload", page)

    def test_reloading_held_settlement_keeps_one_history_and_award(self):
        fixture = self.fixture()
        page = fixture.page()
        fixture.prepare_shoe(page)
        fixture.deal(page)
        fixture.stand(page)
        awarded = self.assert_one_round(page)
        page.reload()
        fixture.play(page)
        page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
        self.assertEqual(self.assert_one_round(page), awarded)
        self.assertIsNone(saved_game(page)["table"]["round"])
        self.checkpoint("held-settlement-reloaded", page)

    def test_active_hand_native_design_and_earned_apply_preserve_game(self):
        fixture = self.fixture()
        page = fixture.page()
        fixture.prepare_shoe(page)
        fixture.deal(page)
        original_save, original_live = saved_game(page), live_game(page)
        fixture.open_maker(page)
        fixture.save_design(page)
        designed = saved_game(page)
        self.assertEqual(protected_save(designed, True), protected_save(original_save, True))
        self.assertEqual(live_game(page), original_live)
        self.assertEqual(designed["profile"]["journey"]["progress"]["savedDesigns"], 1)
        self.assertIn("design1", designed["profile"]["journey"]["earned"])
        page.locator("#studioDone").click()
        self.assert_points(page, 100)
        fixture.open_journey(page)
        page.locator('[data-journey-tab="rewards"]').click()
        page.locator('[data-journey-open="copper-lounge"]').click()
        expect(page.locator("#casinoMakerEditor")).to_be_visible()
        before_apply = saved_game(page)
        page.locator('[data-journey-apply="copper-lounge"]').click()
        expect(page.locator("#casinoMakerEditor")).to_be_visible()
        after_apply = saved_game(page)
        self.assertEqual(protected_save(after_apply), protected_save(before_apply))
        self.assertEqual(live_game(page), original_live)
        self.assertNotEqual(after_apply["profile"]["set"]["look"], before_apply["profile"]["set"]["look"])
        earned = after_apply["profile"]["journey"]
        look = after_apply["profile"]["set"]["look"]
        page.locator("#studioDone").click()
        page.reload()
        fixture.play(page)
        page.wait_for_function("__bj.phase === 'player' && !__bj.busy")
        self.assertEqual(live_game(page), original_live)
        self.assertEqual(saved_game(page)["profile"]["journey"], earned)
        self.assertEqual(saved_game(page)["profile"]["set"]["look"], look)
        fixture.stand(page)
        self.assert_one_round(page)
        self.assert_points(page, 150)
        self.checkpoint("earned-design-kept-active-hand", page)

    def test_legacy_migration_uses_completed_facts_not_started_hand_count(self):
        completed = {"id": "legacy-finished-1", "net": 25, "dealer": "8S8H",
                     "hands": [{"bet": 25, "cards": "TSQH", "result": "win"}]}
        history = [completed, deepcopy(completed), {"id": "legacy-started-2", "net": 25},
                   {"id": "legacy-invalid-3", "net": 25, "dealer": "8S8H",
                    "hands": [{"bet": 25, "cards": "TSQH"}]}]
        fixture = self.fixture(profile={"bank": 775, "stats": {"hands": 999},
                                        "train": {"done": {"0": 1, "1": 1, "2": 1}}},
                               history=history)
        page = fixture.page()
        fixture.ready(page)
        migrated = saved_game(page)
        journey = migrated["profile"]["journey"]
        self.assertEqual(journey["roundIds"], ["legacy-finished-1"])
        self.assertEqual(journey["progress"]["lessons"], 3)
        self.assertEqual(set(journey["earned"]), {"round1", "lesson1", "lessons3"})
        self.assertEqual(migrated["profile"]["bank"], 775)
        self.assertEqual(migrated["profile"]["stats"]["hands"], 999)
        self.assertEqual(migrated["history"], history)
        self.assert_points(page, 300)
        page.reload()
        fixture.ready(page)
        self.assertEqual(saved_game(page)["profile"]["journey"], journey)
        self.checkpoint("legacy-migration-stable", page)
        flash_ids = page.evaluate("__bj.cards().slice(0,5).map(card => card.id)")
        complete_history = [{**deepcopy(completed), "id": f"legacy-round-{i}"} for i in range(25)]
        advanced = self.fixture(profile={
            "bank": 775, "stats": {"hands": 999},
            "train": {"done": {"0": 1, "1": 1, "2": 1},
                      "sd": {"n": 50, "ok": 50, "streak": 0, "best": 0},
                      "fc": {card_id: [3, 0] for card_id in flash_ids},
                      "wk": {"days": 1, "best": 1, "n": 1, "last": "2026-01-01"}},
            "set": {"studioLooks": [{"name": "Existing design", "view": "classic",
                                      "look": {"felt": "#365446", "world": "casino"}}]},
        }, history=complete_history)
        second = advanced.page()
        advanced.ready(second)
        advanced_save = saved_game(second)
        state = advanced_save["profile"]["journey"]
        self.assertEqual(len(state["roundIds"]), 25)
        self.assertEqual(state["progress"], {"lessons": 3, "strategyCorrect": 50,
                         "flashcardsLearned": 5, "workouts": 1, "savedDesigns": 1})
        self.assertEqual(len(state["earned"]), 9)
        self.assertNotIn("worlds3", state["earned"])
        self.assert_points(second, 1100)
        advanced.open_maker(second, "cinematic")
        second.locator('[data-studio-jump="studioWorlds"]').click()
        second.locator('[data-studio-world="orbital"]').click()
        second.locator('[data-studio-world="grove"]').click()
        second.locator("#studioDone").click()
        finished = saved_game(second)
        self.assertEqual(set(finished["profile"]["journey"]["worlds"]), {"casino", "orbital", "grove"})
        self.assertEqual(len(finished["profile"]["journey"]["earned"]), 10)
        self.assertEqual(finished["profile"]["bank"], 775)
        self.assertEqual(finished["profile"]["stats"], advanced_save["profile"]["stats"])
        self.assertEqual(finished["table"], advanced_save["table"])
        self.assertEqual(finished["history"], complete_history)
        self.assert_points(second, 1200)
        advanced.open_journey(second)
        second.locator('[data-journey-tab="rewards"]').click()
        for reward in ("copper-lounge", "midnight-sapphire", "ivory-atelier", "violet-crown"):
            expect(second.locator(f'[data-journey-open="{reward}"]')).to_be_enabled()
        advanced.close_journey(second)
        second.reload()
        advanced.ready(second)
        self.assertEqual(saved_game(second)["profile"]["journey"], finished["profile"]["journey"])
        self.checkpoint("all-native-facts-and-worlds-earned-ten-goals", second)

    def test_stale_tab_takeover_reads_latest_journey_and_accounting(self):
        fixture = self.fixture()
        first = fixture.page()
        fixture.prepare_shoe(first)
        second = fixture.page()
        expect(second.locator("#sessionContinue")).to_be_visible()
        first.bring_to_front()
        fixture.complete_lesson(first)
        fixture.deal(first)
        fixture.stand(first)
        latest = saved_game(first)
        awarded = self.assert_one_round(first)
        second.bring_to_front()
        second.locator("#sessionContinue").click()
        fixture.ready(second)
        first.wait_for_function("window.QC21Session?.state === 'passive'")
        self.assertFalse(first.evaluate("QC21Session.canWrite()"))
        fixture.play(second)
        second.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
        self.assertEqual(self.assert_one_round(second), awarded)
        self.assertEqual(saved_game(second)["history"], latest["history"])
        self.assert_points(second, 150)
        second.reload()
        fixture.ready(second)
        self.assertEqual(self.assert_one_round(second), awarded)
        self.checkpoint("latest-owner-reloaded", second)

    def test_failed_settlement_write_retries_progress_with_same_safe_round(self):
        fixture = self.fixture()
        page = fixture.page()
        fixture.prepare_shoe(page)
        fixture.deal(page)
        page.evaluate("""() => {
            const original = Storage.prototype.setItem;
            window.restoreJourneyWrites = () => { Storage.prototype.setItem = original; };
            Storage.prototype.setItem = function(key, value) {
                if (this === localStorage && key === 'qc21-save-v1' &&
                    JSON.parse(value).table?.round?.stage === 'settled') {
                    window.journeyFailedWrite = {before:this.getItem(key),attempted:value};
                    throw new DOMException('Storage is full', 'QuotaExceededError');
                }
                return original.call(this, key, value);
            };
        }""")
        page.locator('#acts [data-a="stand"]').click()
        page.wait_for_function("QC21Session.state === 'blocked' && !!window.journeyFailedWrite")
        failed = page.evaluate("journeyFailedWrite")
        self.assertEqual(page.evaluate("localStorage.getItem('qc21-save-v1')"), failed["before"])
        self.assertFalse(page.evaluate("QC21Session.canWrite()"))
        previous, attempted = json.loads(failed["before"]), json.loads(failed["attempted"])
        self.assertEqual(previous["history"], [])
        self.assertEqual(previous["profile"]["journey"]["roundIds"], [])
        self.assertEqual(len(attempted["history"]), 1)
        self.assertEqual(attempted["profile"]["journey"]["roundIds"], [attempted["history"][0]["id"]])
        for field, key in [("profile", "bj-cincy"), ("table", "bj-cincy-table"),
                           ("history", "qc21-history-v1")]:
            self.assertEqual(page.evaluate("key => JSON.parse(localStorage.getItem(key))", key), previous[field])
        self.checkpoint("failed-write-retained-previous-checkpoint", page)
        expect(page.locator("#sessionContinue")).to_have_text("Retry saving")
        page.evaluate("restoreJourneyWrites()")
        page.locator("#sessionContinue").click()
        fixture.ready(page)
        fixture.play(page)
        page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
        self.assertEqual(self.assert_one_round(page), attempted["profile"]["journey"])
        self.assertEqual(saved_game(page)["history"], attempted["history"])
        page.reload()
        fixture.ready(page)
        self.assertEqual(self.assert_one_round(page), attempted["profile"]["journey"])
        self.checkpoint("native-retry-saved-progress-and-round-once", page)


if __name__ == "__main__":
    unittest.main(verbosity=2)
