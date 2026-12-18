"""Training room regressions on the local game, using Original 2D."""

import os
import re
import unittest

from playwright.sync_api import expect, sync_playwright

from test_table import edit_saved_game, serve_checkout, wait_for_game


class TrainingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        playwright = sync_playwright().start()
        cls.addClassCleanup(playwright.stop)
        executable = os.environ.get("QC21_CHROMIUM_EXECUTABLE")
        engine = os.environ.get("QC21_SESSION_BROWSER", "chromium" if executable else "webkit")
        cls.browser = (playwright.chromium.launch(executable_path=executable)
                       if engine == "chromium" else playwright.webkit.launch())
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.page = page = self.browser.new_page(
            viewport={"width": 390, "height": 844}, has_touch=True,
            service_workers="block", reduced_motion="reduce")
        self.addCleanup(page.close)
        page.route("**/*", serve_checkout)
        page.add_init_script("""
            if (!localStorage.getItem('bj-cincy')) localStorage.setItem('bj-cincy',
                JSON.stringify({bank:1000,set:{tableView:'classic',sound:false,coach:false,speed:3}}));
            localStorage.setItem('qc21-share-rounds','off');
        """)
        self.errors = []
        page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.addCleanup(lambda: self.assertEqual(self.errors, []))
        page.goto("https://table.test")
        wait_for_game(page)

    def tab(self, name):
        self.page.locator(f'#tTabs [data-tab="{name}"]').click()

    def answer(self):
        self.page.evaluate("""() => [...document.querySelectorAll('[data-qo]')]
            .find(b => b.dataset.qo === __bj.QZ.q.a).click()""")

    def test_workout_resume_keeps_the_graded_answer(self):
        page = self.page
        page.locator("#hTrain").click()
        page.locator("#wkGo").click()
        self.answer()
        page.locator("#qNext").click()
        self.answer()
        self.tab("drill")
        page.locator('[data-sm="all"]').click()
        self.tab("plan")
        page.locator("#wkGo").click()
        expect(page.locator("[data-qo]").first).to_be_disabled()
        expect(page.locator("#qNext")).to_be_enabled()
        scores = page.evaluate("""() => {
            const q=__bj.QZ, scores=[];
            for(let i=1;i<20;i++){
                if(!q.ans) [...document.querySelectorAll('[data-qo]')].find(b=>b.dataset.qo===q.q.a).click();
                scores.push([q.ok,q.times.length,q.items.length]);
                document.querySelector('#qNext').click();
            }
            return scores;
        }""")
        self.assertEqual(scores, [[n, n, 20] for n in range(2, 21)])
        expect(page.locator("#tBody")).to_contain_text("20 of 20 right (100%)")
        expect(page.locator("#tBody")).not_to_contain_text("seconds")

    def test_workout_fills_six_unique_flashcards_and_never_reasks(self):
        page = self.page
        # Force the top-up path. Only one card is due and it has the lowest box.
        page.evaluate("""() => __bj.cards().forEach((c,i) => {
            __bj.P.train.fc[c.id]=[i?4:0,i?Date.now()+86400000:0,c.a];
        })""")
        page.locator("#hTrain").click()
        page.locator("#wkGo").click()
        questions = page.evaluate("""() => {
            const q=__bj.QZ, questions=[];
            for(let i=0;i<20;i++){
                const c=q.q;
                questions.push([c.kind,c.id||c.key||(c.kind==='cv'?c.p[0].r:c.say)]);
                const buttons=[...document.querySelectorAll('[data-qo]')];
                buttons.find(b=>!b.disabled && (c.kind==='fc'?b.dataset.qo!==c.a:b.dataset.qo===c.a)).click();
                document.querySelector('#qNext').click();
            }
            return questions;
        }""")
        self.assertEqual(len(set(map(tuple, questions))), 20)
        ids = [key for kind, key in questions if kind == "fc"]
        self.assertEqual(len(set(ids)), 6)
        self.assertEqual(page.evaluate("__bj.QZ.items.length"), 20)
        expect(page.locator("#tBody")).to_contain_text("14 of 20 right")

    def test_true_counts_are_possible(self):
        for table in ("floor", "high"):
            samples = self.page.evaluate("""table => {
                __bj.setTable(table);
                return Array.from({length:500},()=>__bj.tcItem().say);
            }""", table)
            for question in samples:
                rc, played, decks = map(float, re.findall(r"[+−-]?\d+(?:\.\d+)?", question.replace("−", "-")))
                self.assertLess(played, decks)
                self.assertLessEqual(abs(rc), min(10 * played, 52 * played), question)

    def test_enter_and_space_activate_the_focused_tab(self):
        page = self.page
        page.locator("#hTrain").click()
        page.locator("#wkGo").click()
        self.answer()
        for key in ("Enter", "Space"):
            page.locator('#tTabs [data-tab="chart"]').press(key)
            expect(page.locator("#fillGo")).to_be_visible()
            self.assertEqual(page.evaluate("[__bj.QZ.i,__bj.QZ.times.length]"), [0, 1])
            self.tab("plan")
            page.locator("#wkGo").click()

    def test_home_training_leaves_a_saved_hand_waiting(self):
        page = self.page
        page.locator("#hPlay").click()
        page.locator('#rack [data-v="25"]').click()
        edit_saved_game(page, """saved => {
            const t=saved.table, shoe=t.shoe.match(/../g);
            ['TS','6H','7C','9D'].forEach((c,i)=>{
                const k=t.pos+i,j=shoe.indexOf(c,k);
                [shoe[k],shoe[j]]=[shoe[j],shoe[k]];
            });
            t.shoe=shoe.join('');
        }""")
        page.reload()
        wait_for_game(page)
        page.locator("#hPlay").click()
        page.locator("#bDeal").click()
        page.wait_for_function("__bj.phase==='player' && !__bj.busy")
        page.reload()
        wait_for_game(page)
        expect(page.locator("#hPlay")).to_contain_text("Finish your hand")
        before = page.evaluate("JSON.stringify(__bj.SNAP)")
        page.locator("#hTrain").click()
        expect(page.locator("#home")).to_be_visible()
        expect(page.locator("#train")).to_be_hidden()
        self.assertEqual(page.evaluate("JSON.stringify(__bj.SNAP)"), before)
        # Journey goals open the same room, so they need the same guard.
        page.locator("#hJourney").click()
        page.locator('[data-journey-tab="goals"]').click()
        page.locator('[data-journey-action="lessons"]').first.click()
        expect(page.locator("#home")).to_be_visible()
        expect(page.locator("#train")).to_be_hidden()
        page.locator("#m-journey [data-close]").first.click()
        page.locator("#hPlay").click()
        page.wait_for_function("__bj.phase==='player' && !__bj.busy")

    def test_phone_cards_feedback_and_fill_targets(self):
        page = self.page
        page.locator("#hTrain").click()
        page.locator("#tBody > .startLesson").click()
        page.locator("#tNext").click()
        expect(page.locator("#tFb")).to_have_attribute("aria-live", "polite")
        expect(page.locator("#tP .card").first).to_have_attribute("aria-label", "King of spades")
        page.locator('[data-o="17"]').click()
        expect(page.locator("#tFb")).to_contain_text("Right")
        self.tab("chart")
        page.locator("#fillGo").click()
        cells = page.locator("[data-fc]")
        expect(cells).to_have_count(10)
        for width, height, label in cells.evaluate_all("""bs=>bs.map(b=>{
            const r=b.getBoundingClientRect();return [r.width,r.height,b.getAttribute('aria-label')];
        })"""):
            self.assertGreaterEqual(width, 44)
            self.assertGreaterEqual(height, 44)
            self.assertTrue(label.startswith("Against "))
        cells.first.click()
        expect(cells.first).not_to_have_attribute("aria-label", "Against 2, blank")
        self.tab("drill")
        page.locator('[data-sm="all"]').click()
        for w, h in [(390, 844), (320, 568), (768, 1024), (1366, 768)]:
            page.set_viewport_size({"width": w, "height": h})
            page.wait_for_function("w => innerWidth===w", arg=w)
            sizes = page.evaluate("""() => {
                const cards=[...document.querySelectorAll('#tBody .card')].map(c=>c.getBoundingClientRect());
                const b=document.querySelector('#tBody .opts').getBoundingClientRect();
                return [cards[0].width/parseFloat(getComputedStyle(document.documentElement)
                    .getPropertyValue('--cwb')),cards.every(r=>r.bottom<=b.top||r.left>=b.right||r.right<=b.left)];
            }""")
            if w == 390:
                self.assertGreaterEqual(sizes[0], 1.24)
            self.assertTrue(sizes[1], (w, h))

    def test_ramp_and_doubling_match_the_table(self):
        for table, threshold, double_ace in [("floor", 2, True), ("high", 1, False)]:
            data = self.page.evaluate("""table=>{
                __bj.setTable(table);
                const L=__bj.lessons(), C=__bj.cards(), card=id=>C.find(c=>c.id===id);
                const bets={};
                for(let i=0;i<300;i++){
                    const b=__bj.betItem();bets[+b.say.split(' ')[2].slice(0,-1).replace('−','-')]=+b.a;
                }
                return [bets,card('ramp').a,card('ramp').why,card('neg').why,L[4].steps[4].say,
                    __bj.memRules().find(s=>s.g==='count').items[3].why,__bj.betItem().why(true),
                    __bj.chartCode('H11',11),L[1].steps[1].say];
            }""", table)
            self.assertEqual(data[0], {str(i): 2 ** min(3, max(0, i-threshold+1)) for i in range(-2, 7)})
            self.assertEqual(data[1], f"{data[0]['3']} units")
            self.assertIn(f"1 unit below +{threshold}", data[2])
            for source in data[3:7]:
                self.assertIn(data[2], source)
            self.assertEqual(data[7], "D" if double_ace else "H")
            self.assertIn("anything" if double_ace else "everything except an Ace", data[8])

    def test_legacy_progress_migrates_once_and_follows_rules(self):
        page = self.page
        old = {"cells": {"H11-11": [4, 3, 2], "P4-5": [1], "bad": None, "H17-DAS": None},
               "fc": {"d11": [3, 12345], "h8": [4], "aa88": None, "d10": ["bad", 0]},
               "sd": {"n": 50}, "cv": {"b2": 12}, "wk": None, "pace": "unknown"}
        edit_saved_game(page, "(saved,t)=>{saved.profile.train=t}", old)
        page.reload()
        wait_for_game(page)
        migrated = page.evaluate("__bj.P.train")
        self.assertEqual(migrated["cells"], {"H17-DAS": {"H11-11": [4, 3, 2], "P4-5": [1, 0, 0]}})
        self.assertEqual(migrated["fc"], {"d11": [3, 12345, "every dealer card"], "h8": [4, 0, "Always hit"]})
        self.assertEqual(migrated["pace"], "speed")
        page.reload()
        wait_for_game(page)
        for key in ("cells", "fc", "pace"):
            self.assertEqual(page.evaluate("k=>__bj.P.train[k]", key), migrated[key])
        page.locator("#hTrain").click()
        expect(page.locator(".ladder li").nth(3)).to_contain_text("Mastered")
        for table, squares, learned in [("floor", 1, 2), ("high", 0, 1), ("floor", 1, 2)]:
            page.evaluate("table=>__bj.setTable(table)", table)
            self.tab("plan")
            expect(page.locator(".ladder li").nth(2)).to_contain_text(f"{squares} of 280")
            self.tab("flash")
            expect(page.locator('[data-fg="hard"]')).to_contain_text(f"{learned} of")
        page.evaluate("__bj.setTable('high')")
        self.tab("flash")
        page.locator('[data-fg="hard"]').click()
        page.evaluate("""() => {
            while(__bj.QZ.q?.id!=='d11' && __bj.QZ.i<10 && __bj.QZ.q){
                [...document.querySelectorAll('[data-qo]')].find(b=>b.dataset.qo===__bj.QZ.q.a).click();
                document.querySelector('#qNext').click();
            }
        }""")
        self.assertEqual(page.evaluate("__bj.QZ.q.id"), "d11")
        self.answer()
        self.assertEqual(page.evaluate("__bj.P.train.fc.d11[0]"), 1)
        self.assertEqual(page.evaluate("__bj.P.train.fc.d11[2]"), "2 through 10")

    def test_plan_pace_and_live_quiz_feedback(self):
        page = self.page
        page.locator("#hTrain").click()
        expect(page.locator("#tBody > :first-child")).to_contain_text("Start Lesson 1")
        expect(page.locator(".ladder ~ .wkc #wkGo")).to_be_visible()
        page.evaluate("__bj.P.train.done={0:1,1:1,2:1}")
        self.tab("plan")
        expect(page.locator(".wkc + .ladder")).to_be_visible()
        page.locator('.ladder [data-fg="dev"]').click()
        expect(page.locator(".prog")).to_contain_text("Count plays")
        expect(page.locator('[data-pace="learn"]')).to_have_attribute("aria-pressed", "true")
        feedback = page.locator("#tBody .fb").element_handle()
        self.assertEqual(feedback.get_attribute("aria-live"), "polite")
        self.answer()
        self.assertTrue(feedback.evaluate("f=>f.isConnected && f.textContent.includes('Right')"))
        expect(page.locator(".fb .tm")).to_have_count(0)
        page.wait_for_timeout(600)  # Longer than the correct-answer delay at speed 3.
        self.assertEqual(page.evaluate("__bj.QZ.i"), 0)
        page.locator("#qNext").click()
        page.locator('[data-pace="speed"]').click()
        self.answer()
        # Speed shows the timer, but flashcards still wait so the explanation can be read.
        expect(page.locator(".fb .tm")).to_have_count(1)
        page.wait_for_timeout(1800)
        self.assertEqual(page.evaluate("__bj.QZ.i"), 1)
        page.reload()
        wait_for_game(page)
        self.assertEqual(page.evaluate("__bj.P.train.pace"), "speed")
        page.locator("#hTrain").click()
        page.locator('.ladder [data-go="6"]').click()
        expect(page.locator(".prog")).to_contain_text("Count plays")

    def open_step(self, pic=None, say=None):
        """Open the lesson step that shows a picture (or starts with given words)."""
        page = self.page
        where = page.evaluate("""([pic, say]) => {
            const L=__bj.lessons();
            for(let i=0;i<L.length;i++)for(let j=0;j<L[i].steps.length;j++){
                const st=L[i].steps[j];
                if((pic&&st.pic===pic)||(say&&st.say.startsWith(say)))return [i,j];
            }
            return null}""", [pic, say])
        self.assertIsNotNone(where)
        if page.locator("#hTrain").is_visible():
            page.locator("#hTrain").click()
        self.tab("lessons")
        page.locator(f'.lcard[data-l="{where[0]}"]').click()
        page.evaluate("s => { __bj.TR.step = s + 1; }", where[1])
        page.locator("#tPrev").click()

    def test_lessons_show_covers_and_true_pictures(self):
        page = self.page
        page.locator("#hTrain").click()
        self.tab("lessons")
        covers = page.locator(".lcard.cov img")
        expect(covers).to_have_count(6)
        page.locator('.lcard[data-l="0"]').click()
        expect(page.locator(".lhero")).to_have_attribute("src", "img/train/lesson1.webp")
        page.wait_for_function("document.querySelector('.lhero').naturalWidth > 0")

        # Every picture draws real game cards and none is left empty.
        for pic, cards in (("soft", 3), ("double", 3), ("split", 6), ("hilo", 13)):
            self.open_step(pic=pic)
            expect(page.locator(".tpic")).to_have_count(1)
            self.assertEqual(page.locator(".tpic [data-pc] .card").count(), cards, pic)

        # The bust chart follows the table's soft 17 rule.
        for table, expected in (("floor", ["36%", "38%", "40%", "42%", "44%", "26%", "24%", "23%", "23%", "20%"]),
                              ("high", ["35%", "37%", "39%", "42%", "42%", "26%", "24%", "23%", "23%", "17%"])):
            page.evaluate("k => __bj.setTable(k)", table)
            self.open_step(pic="bust")
            bars = page.locator(".bust > div").all_inner_texts()
            self.assertEqual([b.split("%")[0] + "%" for b in bars], expected)
            label = page.locator(".bust").get_attribute("aria-label")
            self.assertIn("Ace " + expected[-1], label)

    def test_count_steps_reveal_the_running_total(self):
        page = self.page
        self.open_step(say="Try another.")
        line = page.locator(".rcline")
        expect(line).to_be_hidden()
        page.locator('#tBody [data-o="+3"]').click()
        expect(line).to_be_visible()
        self.assertEqual([t.split()[-1] for t in line.locator("span").all_inner_texts()],
                         ["+1", "+2", "+3", "+2", "+3"])

    def test_strategy_miss_shows_the_whole_chart_row(self):
        page = self.page
        page.locator("#hTrain").click()
        self.tab("drill")
        page.locator('[data-sm="all"]').click()
        page.evaluate("""() => [...document.querySelectorAll('[data-qo]')]
            .find(b => b.dataset.qo !== __bj.QZ.q.a).click()""")
        row = page.locator(".crow")
        expect(row).to_have_count(1)
        expect(row.locator("span:not(.h)")).to_have_count(10)
        expect(row.locator(".up")).to_have_count(1)

if __name__ == "__main__":
    unittest.main()
