from collections import Counter
from datetime import date
import time
import unittest
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from test_table import serve_checkout


ORIGIN = "https://table.test"
FIELDS = set("""
    version id player deal day table mode decks h17 das bjRatio opening dealer dealerStopped
    mainStake luckyStake busterStake insuranceStake mainNet luckyNet busterNet insuranceNet
    net risk hands decisions
""".split())
HAND_FIELDS = {"cards", "stake", "net", "result", "doubled"}
DECISION_FIELDS = {"cards", "up", "hand", "action", "best", "options"}


class RoundCollectionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        cls.browser = playwright.webkit.launch()
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.attempts = []
        self.deliveries = []
        self.sessions = []
        self.request_details = []
        self.unavailable = False
        context = self.browser.new_context(viewport={"width": 440, "height": 956},
                                           is_mobile=True, has_touch=True, reduced_motion="reduce")
        self.addCleanup(context.close)
        # Sharing is off until a player turns it on; these tests play as a player who did.
        context.add_init_script("if (!localStorage.getItem('qc21-share-rounds')) localStorage.setItem('qc21-share-rounds', '%s')" % ("a" * 32))
        context.route("**/*", self.route)
        self.page = context.new_page()
        self.page.goto(ORIGIN)
        expect(self.page.locator("#home .holiday-lights")).to_have_count(0)
        expect(self.page.locator("#home").get_by_text("Share anonymous hand data")).to_have_count(0)
        expect(self.page.locator("#oShareHands")).to_be_checked()
        self.page.locator("#hPlay").tap()

    def route(self, route):
        req = route.request
        url = urlsplit(req.url)
        endpoint = url.path.rstrip("/").rsplit("/", 1)[-1]
        if url.netloc == "table.test" or endpoint not in {"session", "rounds"}:
            return serve_checkout(route)

        # All submissions terminate here, including preflights. No test sends
        # sample games to a hosted collector.
        headers = {
            "Access-Control-Allow-Origin": ORIGIN,
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, Authorization",
        }
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers=headers)
        self.request_details.append((url.query, req.headers.get("referer"), req.headers.get("cookie")))
        if endpoint == "session":
            self.sessions.append((req.method, req.post_data))
            return route.fulfill(headers=headers, json={"token": "local-test-token", "expiresIn": 900})

        attempt = (req.method, req.headers.get("authorization"), req.post_data_json)
        self.attempts.append(attempt)
        if self.unavailable:
            return route.fulfill(status=503, headers=headers, json={"accepted": False})
        self.deliveries.extend(attempt[2]["rounds"])
        return route.fulfill(headers=headers, json={"accepted": True})

    def wait_until(self, predicate, description):
        deadline = time.monotonic() + 12
        while not predicate() and time.monotonic() < deadline:
            self.page.wait_for_timeout(25)
        self.assertTrue(predicate(), description)

    def saved(self, key):
        return self.page.evaluate("key => JSON.parse(localStorage.getItem(key))", key)

    def deal(self, sequence, *, side=False, bots=0):
        page = self.page
        page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
        page.locator('#seats [data-k="main"]').first.tap()
        page.locator('#rack [data-v="25"]').tap()
        if side:
            for kind in ("ll", "bu"):
                page.locator(f'#seats [data-k="{kind}"]').first.tap()
                page.locator('#rack [data-v="5"]').tap()
        # Rig only the upcoming cards, using the same persisted shoe and game
        # path that a returning player uses. Private labels make leakage visible.
        page.evaluate("""({sequence, bots}) => {
            const profile = JSON.parse(localStorage.getItem('bj-cincy'));
            Object.assign(profile.set, {speed: 3, sound: false, bots,
                pname: 'Private player name', name: 'Private table title'});
            localStorage.setItem('bj-cincy', JSON.stringify(profile));
            const table = JSON.parse(localStorage.getItem('bj-cincy-table'));
            const cards = table.shoe.match(/../g);
            sequence.forEach((card, i) => {
                const next = table.pos + i, source = cards.indexOf(card, next);
                if (source < 0) throw Error('Missing fixture card ' + card);
                [cards[next], cards[source]] = [cards[source], cards[next]];
            });
            table.shoe = cards.join('');
            localStorage.setItem('bj-cincy-table', JSON.stringify(table));
        }""", {"sequence": sequence, "bots": bots})
        page.reload()
        page.locator("#hPlay").tap()
        page.locator("#bDeal").tap()

    def assert_contract(self, event):
        self.assertEqual(set(event), FIELDS)
        self.assertEqual(event["version"], 1)
        for field in ("id", "player", "deal"):
            self.assertRegex(event[field], "^[0-9a-f]{32}$")
        self.assertEqual(date.fromisoformat(event["day"]).isoformat(), event["day"])
        self.assertEqual((event["table"], event["mode"], event["decks"], event["h17"],
                          event["das"], event["bjRatio"]), ("floor", "solo", 8, True, True, 1.5))
        for hand in event["hands"]:
            self.assertEqual(set(hand), HAND_FIELDS)
        for decision in event["decisions"]:
            self.assertEqual(set(decision), DECISION_FIELDS)
        for text in ("Private player name", "Private table title"):
            self.assertNotIn(text, str(event))
        components = [event[field] for field in ("mainNet", "luckyNet", "busterNet", "insuranceNet")]
        stakes = [h["stake"] for h in event["hands"]]
        extras = [event[field] for field in ("luckyStake", "busterStake", "insuranceStake")]
        for value in components + stakes + extras + [event["mainStake"], event["risk"], event["net"]]:
            self.assertIs(type(value), int)
        self.assertEqual(event["risk"], sum(stakes + extras))
        self.assertEqual(event["net"], sum(components))
        self.assertEqual(event["mainNet"], sum(h["net"] for h in event["hands"]))
        self.assertTrue(self.sessions)
        self.assertTrue(all(not any(detail) for detail in self.request_details),
                        "The collector must not receive referrers, cookies or query parameters")
        self.assertTrue(all(method == "POST" and not body for method, body in self.sessions))
        for method, bearer, payload in self.attempts:
            self.assertEqual((method, bearer, set(payload)), ("POST", "Bearer local-test-token", {"rounds"}))

    def test_split_double_and_side_bets_send_only_the_local_player(self):
        # Bot sits before the local player. Its natural (AS KH) must not be
        # submitted as an additional human round or mixed into the player's hand.
        self.deal(["AS", "8S", "6D", "KH", "8H", "TC", "3C", "KC", "QH", "4S"], side=True, bots=1)
        self.page.wait_for_function("__bj.phase === 'player' && !__bj.busy", timeout=12000)
        self.assertEqual(self.attempts, [], "A live round must stay on the device")
        for action in ("split", "double", "stand"):
            self.page.locator(f'#acts [data-a="{action}"]').tap()
        expect(self.page.locator("#roundResult strong")).to_have_text("You won $15", timeout=12000)
        self.wait_until(lambda: bool(self.deliveries), "Expected one settled player event")
        event, = self.deliveries
        self.assert_contract(event)
        self.assertEqual((event["opening"], event["dealer"], event["dealerStopped"]), ("8S8H", "6DTC4S", False))
        self.assertEqual([event[k] for k in ("mainStake", "luckyStake", "busterStake", "insuranceStake")],
                         [2500, 500, 500, 0])
        self.assertEqual([event[k] for k in ("mainNet", "luckyNet", "busterNet", "insuranceNet", "net", "risk")],
                         [2500, -500, -500, 0, 1500, 8500])
        self.assertEqual(event["hands"], [
            {"cards": "8S3CKC", "stake": 5000, "net": 5000, "result": "win", "doubled": True},
            {"cards": "8HQH", "stake": 2500, "net": -2500, "result": "lose", "doubled": False},
        ])
        self.assertEqual([(d["hand"], d["cards"], d["up"], d["action"], d["best"]) for d in event["decisions"]],
                         [(1, "8S8H", "6D", "split", "split"), (1, "8S3C", "6D", "double", "double"),
                          (2, "8HQH", "6D", "stand", "stand")])
        for decision in event["decisions"]:
            self.assertIn(decision["action"], decision["options"])
        self.assertNotIn("AS", str(event))
        self.assertNotIn("KH", str(event))

    def test_side_bet_wins_settle_after_the_main_hand_busts(self):
        self.deal(["TS", "2D", "7H", "QC", "KH", "KC"], side=True)
        self.page.locator('#acts [data-a="hit"]').tap()
        expect(self.page.locator("#roundResult strong")).to_have_text("You lost $5", timeout=12000)
        self.wait_until(lambda: bool(self.deliveries), "Expected both side-bet payouts")
        event, = self.deliveries
        self.assert_contract(event)
        self.assertEqual((event["opening"], event["dealer"], event["dealerStopped"]), ("TS7H", "2DQCKC", False))
        self.assertEqual([event[k] for k in ("mainNet", "luckyNet", "busterNet", "net", "risk")],
                         [-2500, 1000, 1000, -500, 3500])
        hand, = event["hands"]
        self.assertEqual((hand["cards"], hand["result"]), ("TS7HKH", "bust"))

    def test_offsetting_insurance_retries_with_the_same_id_after_reload(self):
        self.unavailable = True
        self.deal(["TS", "AD", "8H", "KC"])
        self.page.context.set_offline(True)
        self.page.locator("#bInsY").tap()
        expect(self.page.locator("#roundResult strong")).to_have_text("Broke even · $0", timeout=12000)
        self.assertFalse(self.page.evaluate("navigator.onLine"))
        self.assertEqual(self.attempts, [])
        self.page.context.set_offline(False)
        self.wait_until(lambda: bool(self.attempts), "Expected the unavailable collector to be tried")
        failed, = self.attempts[0][2]["rounds"]

        self.unavailable = False
        self.page.reload()
        self.page.locator("#hPlay").tap()
        self.wait_until(lambda: bool(self.deliveries), "Expected durable retry after reloading the game")
        event, = self.deliveries
        self.assertEqual(event, failed)
        self.assert_contract(event)
        self.assertEqual([event[k] for k in ("mainStake", "insuranceStake", "mainNet", "insuranceNet", "net", "risk")],
                         [2500, 1250, -2500, 2500, 0, 3750])
        decision, = event["decisions"]
        self.assertEqual((decision["action"], decision["best"], decision["hand"]), ("insurance", "decline", 1))

        # A second settled hand must flush only itself, even following reload.
        self.deal(["AS", "9H", "KC", "8C"])
        expect(self.page.locator("#roundResult strong")).to_have_text("You won $37.50", timeout=12000)
        self.wait_until(lambda: len(self.deliveries) >= 2, "Expected the new natural to upload")
        natural = self.deliveries[-1]
        self.assertEqual((natural["mainNet"], natural["net"]), (3750, 3750))
        self.assertEqual(natural["player"], event["player"])
        self.assertEqual(Counter(e["id"] for e in self.deliveries), {event["id"]: 1, natural["id"]: 1})
        self.assertNotEqual(natural["id"], event["id"])

    def test_opt_out_discards_queued_and_unshared_hands(self):
        page = self.page
        self.unavailable = True
        self.deal(["TS", "9D", "KH", "8C"])
        page.locator('#acts [data-a="stand"]').tap()
        self.wait_until(lambda: bool(self.attempts), "Expected a queued hand before opt-out")
        old_id = self.attempts[0][2]["rounds"][0]["id"]
        page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
        page.locator("#bMenu").tap()
        page.locator('[data-open="m-set"]').tap()
        page.locator("#oShareHands").uncheck()
        page.locator("#m-set [data-close]").tap()
        page.locator("#bMenu").tap()
        page.locator("#bHome").tap()
        expect(page.locator("#oShareHands")).not_to_be_checked()
        self.unavailable = False
        page.reload()
        expect(page.locator("#oShareHands")).not_to_be_checked()
        page.locator("#hPlay").tap()
        self.deal(["KS", "9D", "QH", "8C"])
        page.locator('#acts [data-a="stand"]').tap()
        page.wait_for_function("__bj.phase === 'betting' && !__bj.busy")
        self.assertEqual(self.deliveries, [])

        page.locator("#bMenu").tap()
        page.locator('[data-open="m-set"]').tap()
        page.locator("#oShareHands").check()
        page.locator("#m-set [data-close]").tap()
        self.deal(["JS", "9D", "QH", "8C"])
        page.locator('#acts [data-a="stand"]').tap()
        self.wait_until(lambda: bool(self.deliveries), "Expected a newly shared hand after opting in")
        event, = self.deliveries
        self.assertEqual(event["opening"], "JSQH")
        self.assertNotEqual(event["id"], old_id)
        self.assertEqual(len(self.saved("qc21-history-v1")), 3)
