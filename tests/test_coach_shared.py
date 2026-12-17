import unittest

from playwright.sync_api import sync_playwright

from test_multiplayer_relay import BLOCK_PEER, relay_players
from test_table import serve_checkout, wait_for_game


# Play every decision wrong on purpose (by the basic-strategy chart), so the
# coach would speak up on each one if it were allowed to.
WRONG_PLAY = """async () => {
  const t0 = Date.now(), seen = {player: 0, hint: [], toast: []};
  while (Date.now() - t0 < 60000) {
    const ph = __bj.phase;
    if (ph === 'insurance' && !__bj.busy) document.querySelector('#bInsN').click();
    else if (ph === 'ez' && !__bj.busy) document.querySelector('#ezNo').click();
    else if (ph === 'player' && !__bj.busy) {
      seen.player++;
      seen.hint.push(!document.querySelector('#bHint').hidden);
      document.dispatchEvent(new KeyboardEvent('keydown', {key: '?', bubbles: true}));
      document.querySelector('#bHint').click();
      seen.toast.push(document.querySelector('#toast').dataset.kind || '');
      const h = __bj.hands.find(x => !x.done) || __bj.hands[0];
      const best = __bj.bestPlay(h.cards, __bj.cv(__bj.dealer.cards[0]), {dbl: false, split: false, das: true, h17: false});
      document.querySelector(`#acts [data-a="${best === 'stand' ? 'hit' : 'stand'}"]`).click();
      await new Promise(r => setTimeout(r, 150));
      seen.toast.push(document.querySelector('#toast').dataset.kind || '');
    }
    else if (ph === 'betting' && !__bj.busy && seen.player) return seen;
    await new Promise(r => setTimeout(r, 50));
  }
  return seen;
}"""


def bet(page):
    page.evaluate("document.querySelector('#rack [data-v=\"25\"]').click()")
    page.wait_for_function('__bj.bets.main === 25')


class SharedTableCoachTests(unittest.TestCase):
    def test_no_coach_hints_at_a_shared_table(self):
        with sync_playwright() as playwright:
            browser = playwright.webkit.launch()
            host, guest = relay_players(browser)
            for page in [host, guest]:
                page.goto('https://table.test')
                wait_for_game(page)
                page.locator('#hFriends').click()
                page.evaluate('__bj.P.set.speed = 4; __bj.P.set.coach = true; __bj.P.set.sig = false')
            host.locator('#mpTab [data-tab="host"]').click()
            host.locator('#bHost').click()
            host.wait_for_function('__bj.NET.host')
            guest.locator('#oCode').fill(host.evaluate('__bj.NET.code'))
            guest.locator('#bJoin').click()
            guest.wait_for_function('__bj.NET.client && __bj.NET.sitOk')
            host.wait_for_function('__bj.PLS.filter(p => p.kind === "net").length === 1')
            for page in [host, guest]:
                page.evaluate("document.querySelector('#m-play').classList.remove('open')")
                bet(page)
            for page in [guest, host]:
                page.locator('#bDeal').click()
            host.wait_for_function("__bj.phase !== 'betting'", timeout=40000)
            turns = 0
            for page in [host, guest]:
                seen = page.evaluate(WRONG_PLAY)
                turns += seen['player']
                if seen['player']:
                    self.assertEqual(seen['hint'], [False] * len(seen['hint']))
                    self.assertNotIn('coach', seen['toast'])
                self.assertTrue(page.evaluate("document.querySelector('#bHint2').hidden"))
                page.evaluate("__bj.openM('m-set')")
                self.assertTrue(page.evaluate("document.querySelector('#oCoach').disabled"))
                self.assertTrue(page.locator('#coachNote').is_visible())
                self.assertIn('coach is off', page.locator('#coachNote').text_content())
            self.assertGreater(turns, 0)
            browser.close()

    def test_no_training_room_during_a_shared_hand(self):
        with sync_playwright() as playwright:
            browser = playwright.webkit.launch()
            host, guest = relay_players(browser)
            for page in [host, guest]:
                page.goto('https://table.test')
                wait_for_game(page)
                page.locator('#hFriends').click()
                page.evaluate('__bj.P.set.speed = 4')
            host.locator('#mpTab [data-tab="host"]').click()
            host.locator('#bHost').click()
            host.wait_for_function('__bj.NET.host')
            guest.locator('#oCode').fill(host.evaluate('__bj.NET.code'))
            guest.locator('#bJoin').click()
            guest.wait_for_function('__bj.NET.client && __bj.NET.sitOk')
            host.wait_for_function('__bj.PLS.filter(p => p.kind === "net").length === 1')
            for page in [host, guest]:
                page.evaluate("document.querySelector('#m-play').classList.remove('open')")
                bet(page)
            # Once dealt in, the guest can't open the Training room.
            guest.locator('#bDeal').click()
            guest.wait_for_function('__bj.NET.readyMe')
            guest.evaluate("document.querySelector('#bTrain').click()")
            self.assertTrue(guest.evaluate("document.querySelector('#train').hidden"))
            # And a Training room left open (opened just before) closes when the hand starts.
            guest.evaluate("document.querySelector('#app').hidden = true; document.querySelector('#train').hidden = false")
            host.locator('#bDeal').click()
            guest.wait_for_function("__bj.phase !== 'betting'", timeout=40000)
            guest.wait_for_function("document.querySelector('#train').hidden && !document.querySelector('#app').hidden")
            seen = guest.evaluate(WRONG_PLAY)
            self.assertTrue(guest.evaluate("document.querySelector('#train').hidden"))
            browser.close()

    def test_solo_table_keeps_the_coach(self):
        with sync_playwright() as playwright:
            browser = playwright.webkit.launch()
            page = browser.new_page()
            page.add_init_script(BLOCK_PEER)
            page.route('**/*', serve_checkout)
            page.goto('https://table.test')
            wait_for_game(page)
            page.evaluate('__bj.P.set.speed = 4; __bj.P.set.coach = true; __bj.P.set.sig = false')
            page.locator('#hPlay').click()
            for _ in range(3):
                bet(page)
                page.locator('#bDeal').click()
                seen = page.evaluate(WRONG_PLAY)
                if seen['player']:
                    break
            page.evaluate("__bj.openM('m-set')")
            self.assertTrue(page.locator('#oCoach').is_enabled())
            self.assertTrue(page.locator('#coachNote').is_hidden())
            self.assertTrue(seen['player'])
            self.assertTrue(seen['hint'][0])
            self.assertIn('coach', seen['toast'])
            self.assertFalse(page.evaluate("document.querySelector('#bHint2').hidden"))
            browser.close()


if __name__ == '__main__':
    unittest.main()
