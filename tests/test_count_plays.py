import unittest

from playwright.sync_api import sync_playwright

from test_table import ORIGIN, serve_checkout, wait_for_game

# The Illustrious 18 as the Wizard of Odds lists them: (hand, dealer up, index, play at or above, play below).
I18 = [
    (["T", "6"], 10, 0, "stand", "hit"),
    (["T", "6"], 9, 5, "stand", "hit"),
    (["T", "5"], 10, 4, "stand", "hit"),
    (["T", "3"], 2, -1, "stand", "hit"),
    (["T", "3"], 3, -2, "stand", "hit"),
    (["T", "2"], 2, 3, "stand", "hit"),
    (["T", "2"], 3, 2, "stand", "hit"),
    (["T", "2"], 4, 0, "stand", "hit"),
    (["T", "2"], 5, -2, "stand", "hit"),
    (["T", "2"], 6, -1, "stand", "hit"),
    (["6", "4"], 11, 4, "double", "hit"),
    (["6", "4"], 10, 4, "double", "hit"),
    (["5", "4"], 2, 1, "double", "hit"),
    (["5", "4"], 7, 3, "double", "hit"),
    (["7", "4"], 11, 1, "double", "hit"),
    (["T", "K"], 5, 5, "split", "stand"),
    (["T", "K"], 6, 4, "split", "stand"),
]


class CountPlayTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.webkit.launch()
        context = cls.browser.new_context()
        context.route("**/*", serve_checkout)
        cls.page = context.new_page()
        cls.page.goto(ORIGIN)
        wait_for_game(cls.page)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()

    def play(self, hand, up, tc):
        return self.page.evaluate(
            """([hand, up, tc]) => __bj.bestPlay(hand.map(r => ({r: r === 'T' ? '10' : r, s: 'S'})), up,
                   {dbl: true, split: true, das: true, h17: false, tc})""", [hand, up, tc])

    def test_every_illustrious_18_play_turns_at_its_index(self):
        for hand, up, index, above, below in I18:
            with self.subTest(hand=hand, up=up):
                self.assertEqual(self.play(hand, up, index), above)
                self.assertEqual(self.play(hand, up, index - 1), below)

    def test_the_count_drill_teaches_every_play(self):
        names = self.page.evaluate("__bj.setTable('high'); [...new Set(__bj.cards().filter(c => c.g === 'dev').map(c => c.id))]")
        self.assertEqual(len(names), 18)  # 17 plays plus insurance on an S17 table


if __name__ == "__main__":
    unittest.main()
