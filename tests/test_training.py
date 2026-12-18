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

    def practice_page(self, name):
        self.tab("practice")
        self.page.locator(f'[data-page="{name}"]').click()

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
        self.practice_page("drill")
        page.locator('[data-sm="all"]').click()
        self.tab("learn")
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
            self.tab("learn")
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
        self.practice_page("drill")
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
                return [bets,card('ramp').a,card('ramp').why,card('neg').why,L[4].steps[4].q.why,
                    __bj.memRules().find(s=>s.g==='count').items[3].why,__bj.betItem().why(true),
                    __bj.chartCode('H11',11),L[1].steps[1].q.why];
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
            self.tab("learn")
            expect(page.locator(".ladder li").nth(2)).to_contain_text(f"{squares} of 280")
            self.practice_page("flash")
            expect(page.locator('[data-fg="hard"]')).to_contain_text(f"{learned} of")
        page.evaluate("__bj.setTable('high')")
        self.practice_page("flash")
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
        self.tab("learn")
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
        self.tab("learn")
        page.locator(f'.lcard[data-l="{where[0]}"]').click()
        page.evaluate("s => { __bj.TR.step = s + 1; }", where[1])
        page.locator("#tPrev").click()

    def test_lessons_show_covers_and_true_pictures(self):
        page = self.page
        page.locator("#hTrain").click()
        self.tab("learn")
        covers = page.locator(".lcard.cov img")
        expect(covers).to_have_count(6)
        page.locator('.lcard[data-l="0"]').click()
        expect(page.locator(".lhero")).to_have_attribute("src", "img/train/lesson1.webp")
        page.wait_for_function("document.querySelector('.lhero').naturalWidth > 0")

        # Every picture draws real game cards and none is left empty.
        for pic, cards in (("soft", 3), ("double", 3), ("split", 6), ("hilo", 13)):
            self.open_step(pic=pic)
            if pic != "hilo":
                expect(page.locator(".tpic")).to_have_count(0)
                page.locator("#tBody [data-o]").first.click()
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
        self.practice_page("drill")
        page.locator('[data-sm="all"]').click()
        page.evaluate("""() => [...document.querySelectorAll('[data-qo]')]
            .find(b => b.dataset.qo !== __bj.QZ.q.a).click()""")
        row = page.locator(".crow")
        expect(row).to_have_count(1)
        expect(row.locator("span:not(.h)")).to_have_count(10)
        expect(row.locator(".up")).to_have_count(1)

    def start_practice(self, cards, test=False):
        self.page.evaluate("([cards,test])=>__bj.practice.fixed(cards.split(' '),test)", [cards, test])
        self.page.locator("#psNext").click()

    def play_session(self, test):
        return self.page.evaluate(r"""test => {
            const {practice:p,TR}=__bj, $=q=>document.querySelector(q), click=q=>$(q).click();
            const s=TR.ps,checks=[],before=p.live(),book=JSON.stringify(__bj.P.train.cells);
            let seen=0,leaks=0,shuffles=0;
            for(let n=1;n<=(test?60:16);n++){
                if(s.state==='over'&&s.at>=s.cut){
                    click('#psNext');
                    if(s.state!=='ready'||s.run!==0||!$('#tBody').innerText.includes('shuffled'))throw Error('Cut card');
                    shuffles++;seen=0;
                }
                click('#psNext');
                const inspect=()=>{
                    if(test&&($('#psFeedback').textContent||/plays right|counts right|book says|Not quite|Right\./.test($('#tBody').innerText)))leaks++;
                };
                inspect();
                while(s.state==='play'){
                    const a=p.grade(s,'stand').basic;
                    click('[data-play="'+a+'"]');
                    if(!test)click('#psNext');
                    inspect();
                }
                if(!s.open||$('.ps .down'))throw Error('Missing reveal');
                for(const el of document.querySelectorAll('.ps .card')){
                    const r=el.dataset.rank;
                    seen+=['2','3','4','5','6'].includes(r)?1:['7','8','9'].includes(r)?0:-1;
                }
                if(s.run!==seen)throw Error('Recount at hand '+n);
                if($('#psForm')){
                    const tc=Math.round(seen*52/(s.deck.length-s.at))||0;
                    if(p.trueCount(s)!==tc)throw Error('True count at hand '+n);
                    checks.push(n);
                    $('#psRun').value=String(seen);$('#psTC').value=String(tc);
                    if(test)$('#psBet').value=String(p.betRamp().units(tc));
                    click('#psForm [type=submit]');
                    if(s.state==='check')throw Error('Check did not submit');
                    if(!test&&!$('#psFeedback').textContent.includes('Right.'))throw Error('Count feedback');
                    if(s.state!=='end')inspect();
                }
            }
            return [checks,before===p.live(),leaks,s.counts,s.correct,s.sized,book===JSON.stringify(__bj.P.train.cells),s.state,shuffles];
        }""", test)

    def test_coaching_waits_before_dealing_and_protects_the_hole(self):
        page = self.page
        page.locator("#hTrain").click()
        self.tab("practice")
        page.locator('[data-shoe="coach"]').click()
        self.start_practice("5S 6D 6H KH 10C 9D")
        hole = page.locator("#psDealer .down")
        expect(hole).to_have_attribute("aria-label", "Face-down card")
        self.assertFalse(hole.evaluate("e=>!!e.querySelector('.front,svg')||!!e.dataset.rank||!!e.dataset.suit"))
        feedback = page.locator("#psFeedback").element_handle()
        self.assertEqual(feedback.get_attribute("aria-live"), "polite")
        page.keyboard.press("h")
        self.assertTrue(feedback.evaluate("e=>e.isConnected&&e.textContent.includes('Not quite. The book says double')"))
        self.assertEqual(page.evaluate("__bj.TR.ps.at"), 4)
        page.keyboard.press("Enter")
        expect(page.locator("#psH0 .card")).to_have_count(3)
        self.start_practice("5S 6D 6H KH 10C 9D")
        page.keyboard.press("d")
        expect(page.locator("#psFeedback")).to_contain_text("Right. The book says double")
        page.keyboard.press("Enter")
        self.assertEqual(page.evaluate("__bj.TR.ps.h[0].net"), 30)
        self.assertEqual(page.evaluate("__bj.P.train.cells['H17-DAS']['H11-6']"), [2, 1, 1])
        # 16 vs 10 at a rounded true count of zero. The unseen 2 must not be counted.
        self.start_practice("10D QS 6H 2C 9S")
        self.assertEqual(page.evaluate("__bj.TR.ps.run"), -1)
        page.keyboard.press("s")
        expect(page.locator("#psFeedback")).to_contain_text("Right. The book says hit")
        expect(page.locator("#psFeedback")).to_contain_text("stand also counts")
        self.assertTrue(page.evaluate("!__bj.P.train.cells['H17-DAS']['H16-10']"))

    def test_practice_fixed_shoes_and_rules(self):
        page = self.page
        page.locator("#hTrain").click()
        actual = page.evaluate("""() => {
            const p=__bj.practice, $=q=>document.querySelector(q);
            function play(table,cards,...moves){
                __bj.setTable(table);
                p.fixed(cards.split(' '));$('#psNext').click();
                const s=__bj.TR.ps;
                for(const move of moves){
                    const b=$('[data-play="'+move+'"]');
                    if(!b||b.disabled)throw Error(move+' unavailable');
                    b.click();$('#psNext').click();
                }
                if(!s.open)throw Error('Incomplete '+cards);
                return [s.d.length,s.h.map(h=>h.net),s.h.map(h=>h.cards.length)];
            }
            return [
                play('floor','AS 9D KH 7S'),
                play('floor','10S AD 9H KS'),
                play('floor','AS 10D QH AC'),
                play('floor','10S 9D 9H KS','stand'),
                play('floor','5S 6D 6H 10S KH 9S','double'),
                play('floor','AS 6D AH 10S KH AC 9S','split'),
                play('floor','8S 6D 8H 10S 8C 8D 3H 2S 4S 5S 9S','split','split','split',
                     'stand','stand','stand','stand'),
                play('floor','KS 6D 9H AS 3S','stand'),
                play('high','KS 6D 9H AS 3S','stand'),
                play('floor','10S 9C 5H 7D QS','hit'),
                play('floor','10S 6D QH 10H 9C 9S 9D','split','stand','stand')
            ];
        }""")
        self.assertEqual(actual, [
            [2, [22.5], [2]], [2, [-15], [2]], [2, [0], [2]], [2, [0], [2]],
            [3, [30], [3]], [3, [15, 15], [2, 2]], [3, [15] * 4, [2] * 4],
            [3, [-15], [2]], [2, [50], [2]], [2, [-15], [3]], [3, [15, 15], [2, 2]],
        ])
        page.evaluate("""() => {
            Object.assign(__bj.P.set.custom,{bj65:true,das:false,min:25});
            __bj.TABLES.custom=__bj.customTable();__bj.setTable('custom');
        }""")
        self.start_practice("AS 6D KH 10C")
        self.assertEqual(page.evaluate("__bj.TR.ps.h[0].net"), 30)
        self.start_practice("8S AD 8H 6C 3H")
        expect(page.locator("#tBody")).to_contain_text("Insurance is skipped")
        page.keyboard.press("p")
        page.keyboard.press("Enter")
        expect(page.locator('[data-play="double"]')).to_be_disabled()

    def test_coached_shoe_recounts_visible_cards_without_live_changes(self):
        page = self.page
        page.locator("#hTrain").click()
        page.locator('[data-shoe="coach"]').click()
        results = self.play_session(False)
        self.assertEqual(results[:6], [[5, 10, 15], True, 0, 6, 6, 0])
        self.assertEqual(results[7], "over")

    def test_high_count_shoes(self):
        good, checks = self.page.evaluate("""() => {
            const p=__bj.practice;
            let good=0,checks=0;
            for(const table of ['floor','high','custom']){
                __bj.setTable(table);
                for(let j=0;j<40;j++){
                    const s=p.make(false,true);
                    if(s.start!==s.rules.decks*52-s.deck.length)throw Error('Wrong starting count');
                    let seen=s.start;
                    while(s.at<s.cut){
                        p.deal(s);
                        while(s.state==='play')p.act(s,p.grade(s,'stand').basic);
                        for(const c of [...s.d,...s.h.flatMap(h=>h.cards)]){
                            const v=__bj.cv(c);
                            seen+=v<=6?1:v>=10?-1:0;
                        }
                        if(s.run!==seen)throw Error('Starting count plus visible cards');
                        if(s.state==='check'){
                            const tc=Math.round(seen*52/(s.deck.length-s.at));
                            if(tc!==p.trueCount(s))throw Error('Wrong decks left');
                            checks++;if(tc>=2)good++;
                            p.check(s,seen,tc);
                        }
                    }
                }
            }
            return [good,checks];
        }""")
        self.assertGreater(checks, 600)
        self.assertGreater(good / checks, .6)

    def test_full_shoe_scoring_badge_and_later_failure(self):
        page = self.page
        self.assertEqual(page.evaluate("""() => [[950,900],[949,900],[950,899]].map(([right,correct])=>
            __bj.practice.score({right,plays:1000,correct,counts:1000}).pass)"""), [True, False, False])
        # Grade the bet against the shoe, even when the player's true count is wrong.
        self.assertEqual(page.evaluate("""() => {
            const p=__bj.practice,s=p.make(true,true);
            p.check(s,0,10,1);
            return [s.high,s.correct,s.counts,s.sized];
        }"""), [False, 1, 2, 1])
        page.evaluate("__bj.setTable('high')")
        page.locator("#hTrain").click()
        page.locator('[data-shoe="exam"]').click()
        expect(page.locator("#tBody")).not_to_contain_text("High-count")
        results = self.play_session(True)
        self.assertEqual(results[:8], [list(range(5, 61, 5)), True, 0, 24, 24, 12, True, "end"])
        self.assertGreaterEqual(results[8], 1)
        expect(page.locator("#tBody")).to_contain_text("Passed")
        date = page.evaluate("__bj.P.train.testPassed")
        self.assertRegex(date, r"^\d{4}-\d\d-\d\d$")
        self.tab("learn")
        expect(page.locator("#tBody .ready")).to_contain_text("Ready · " + date)
        missed, saved = page.evaluate("""() => {
            const $=q=>document.querySelector(q);
            __bj.setTable('floor');
            __bj.practice.fixed(Array(60).fill(['10S','9C','5H','8D']).flat(),true);
            for(let n=1;n<=60;n++){
                $('#psNext').click();$('[data-play="stand"]').click();
                if(n%5===0){
                    $('#psRun').value='99';$('#psTC').value='99';$('#psBet').value='1';
                    $('#psForm [type=submit]').click();
                }
                if(n<60&&(/book says|plays right|missed plays|not quite/i.test($('#tBody').innerText)
                    ||$('#tBody').querySelector('.psMiss,.wrong,.right')))throw Error('Early feedback');
            }
            return [$('.psMiss').innerText,__bj.P.train.testPassed];
        }""")
        self.assertIn("10 + 5 against 9", missed)
        self.assertIn("stand. Correct play: hit", missed)
        self.assertEqual(saved, date)
        page.reload()
        wait_for_game(page)
        self.assertEqual(page.evaluate("__bj.P.train.testPassed"), date)

    def test_guided_hand_at_all_tables(self):
        page = self.page
        page.locator("#hTrain").click()
        self.tab("learn")
        for table in ("floor", "high", "custom"):
            lines, h17, watched = page.evaluate("""table => {
            __bj.setTable(table);
            const $=q=>document.querySelector(q),next=()=>$('#watchNext').click();
            $('#watchGo').click();
            const lines=[],cards=sel=>[...document.querySelectorAll(sel+' .card')].filter(c=>c.dataset.rank).map(c=>({r:c.dataset.rank}));
            for(let j=0;j<11;j++){
                const d=cards('#tD'),p=cards('#tP');
                if(j===3){
                    const a=__bj.bestPlay(p,__bj.cv(d[0]),{...__bj.TABLES[table],dbl:true});
                    $('[data-watch="'+a+'"]').click();
                    if(!$('#tFb').textContent.startsWith('Right'))throw Error('Book choice');
                }
                if(j===7&&__bj.bestPlay(p,9,{dbl:true})!=='hit')throw Error('Wrong stiff play');
                lines.push([$('.bubble').innerText,__bj.hv(d),__bj.hv(p),d.length]);next();
            }
            return [lines,__bj.TABLES[table].h17,__bj.P.train.watched];
        }""", table)
            self.assertTrue(watched)
            self.assertEqual(lines[4][1], {"t": 17, "soft": True})
            self.assertEqual(lines[6][1], {"t": 17, "soft": not h17})
            self.assertEqual(lines[6][3], 3 if h17 else 2)
            self.assertEqual(lines[6][2]["t"], 19)
            self.assertIn("You collect $100", lines[6][0])
            self.assertEqual(lines[8][2]["t"], 23)
            self.assertIn("lose $50 right away", lines[8][0])
            self.assertEqual(lines[10][1]["t"], 26)
            self.assertIn("still lose $50", lines[10][0])
            expect(page.locator("#watchGo")).to_contain_text("Done")

    def test_all_lesson_checks_and_workout_resume(self):
        page = self.page
        page.locator("#hTrain").click()
        page.locator("#wkGo").click()
        self.answer()
        self.tab("learn")
        for i in range(6):
            a, b, c = page.evaluate("""i => {
            const $=q=>document.querySelector(q),click=q=>$(q).click(),t=__bj.P.train;
            click('.lcard[data-l="'+i+'"]');
            for(const st of __bj.lessons()[i].steps){
                if(st.q)click('[data-o="'+st.q.a+'"]');
                click('#tNext');
            }
            const check=miss=>{
                const keys=[];
                for(let j=0;j<3;j++){
                    const q=__bj.QZ.q;keys.push(q.key);
                    [...document.querySelectorAll('[data-qo]')].find(b=>!b.disabled&&
                        (b.dataset.qo===q.a)!==(miss&&j===1)).click();
                    click('#qNext');
                }
                return [keys,__bj.QZ.ok,t.done[i],t.mastered[i]||0];
            };
            const a=check(true);click('#qQuit');click('[data-check="'+i+'"]');
            const b=check(false);click('#qAgain');
            const c=check(true);click('#qQuit');
            if(__bj.TR.page!=='lessons'||!$('#tLessons'))throw Error('Lesson check did not return to Lessons');
            return [a,b,c];
        }""", i)
            self.assertEqual(a[1:], [2, 1, 0])
            self.assertEqual(b[1:], [3, 1, 1])
            self.assertEqual(c[1:], [2, 1, 1])
            self.assertEqual(len(set(a[0] + b[0])), 6)
            expect(page.locator(f'[data-l="{i}"]')).to_contain_text("Mastered")
        self.tab("learn")
        page.locator("#wkGo").click()
        self.assertEqual(page.evaluate("[__bj.QZ.title,__bj.QZ.ok,__bj.QZ.i]"), ["Daily workout", 1, 0])
        expect(page.locator("#qNext")).to_be_enabled()

    def test_lessons_wait_for_next_even_at_speed(self):
        page = self.page
        page.locator("#hTrain").click()
        page.evaluate("__bj.P.train.pace='speed'")
        self.tab("learn")
        page.locator('[data-l="1"]').click()
        page.locator('[data-o="double"]').click()
        page.wait_for_timeout(1500)  # Longer than any automatic advance at speed 3.
        self.assertEqual(page.evaluate("__bj.TR.step"), 0)
        expect(page.locator("#tFb")).to_contain_text("exactly one more card")
        self.tab("learn")
        page.locator("#watchGo").click()
        for _ in range(3):
            page.locator("#watchNext").click()
        page.locator('[data-watch="stand"]').click()
        page.wait_for_timeout(1500)
        self.assertEqual(page.evaluate("__bj.TR.step"), 3)

    def test_training_save_repairs_invalid_new_fields(self):
        page = self.page
        for train in ({}, {"watched": "yes", "mastered": [1], "testPassed": "2026-02-30"},
                      {"watched": True, "mastered": {"1": 1, "2": 0, "3": "1", "6": 1}, "testPassed": {}}):
            edit_saved_game(page, "(saved,t)=>{saved.profile.train=t}", train)
            for _ in range(2):
                page.reload()
                wait_for_game(page)
                expected = train.get("watched") is True
                self.assertEqual(page.evaluate("""() => {
                    const t=__bj.P.train;return [t.watched,t.mastered,t.testPassed]
                }"""), [expected, {"1": 1} if expected else {}, ""])

    def test_four_tabs_legacy_routes_and_keyboard(self):
        page = self.page
        page.locator("#hTrain").click()
        expect(page.locator('#tTabs[role=tablist][aria-label] [role=tab][aria-controls=tBody]')).to_have_count(4)
        self.assertEqual(page.locator("#tTabs button").all_text_contents(), ["Learn", "Practice", "Chart", "Counting"])
        for name, tab, sub, selector in [
                ("plan", "learn", None, ".ladder"), ("lessons", "learn", "lessons", "#watchGo"),
                ("rules", "chart", "rules", ".mrs"), ("flash", "practice", "flash", "[data-fg=hard]"),
                ("drill", "practice", "drill", "[data-sm=all]"), ("chart", "chart", None, "#fillGo"),
                ("count", "count", None, "[data-cd=de]"), ("counting", "count", None, "[data-cd=rc]"),
                ("practice", "practice", None, ".practiceList"), ("unknown", "learn", None, ".ladder"),
                ("constructor", "learn", None, ".ladder"), (None, "learn", None, ".ladder")]:
            page.evaluate("name=>__bj.trainTab(name)", name)
            self.assertEqual(page.evaluate("[__bj.TR.tab,__bj.TR.page]"), [tab, sub])
            expect(page.locator(selector)).to_be_visible()
            expect(page.locator("#tTabs [aria-selected=true]")).to_have_attribute("data-tab", tab)
            expect(page.locator("#tBody[role=tabpanel]")).to_have_attribute("aria-labelledby", "tab-" + tab)
            expect(page.locator('#tTabs [aria-selected=false][tabindex="-1"]')).to_have_count(3)
        page.evaluate("()=>{__bj.TR.tab='flash';__bj.renderTrain()}")
        expect(page.locator("#tBody [data-fg]")).to_have_count(7)
        self.tab("practice")
        expect(page.locator(".practiceList [data-shoe=coach]")).to_have_count(1)
        page.locator("#tab-practice").focus()
        for key, tab in [("ArrowRight", "chart"), ("End", "count"), ("ArrowRight", "learn"),
                         ("ArrowLeft", "count"), ("Home", "learn")]:
            page.keyboard.press(key)
            expect(page.locator("#tTabs [aria-selected=true]")).to_be_focused()
            self.assertEqual(page.evaluate("document.activeElement.dataset.tab"), tab)

    def test_plan_practice_rules_and_lesson_back_destinations(self):
        page = self.page
        page.locator("#hTrain").click()
        page.evaluate("""() => {
            const $=q=>document.querySelector(q),click=q=>$(q).click(),{TR,QZ}=__bj;
            const check=(tab,sub,sel)=>{
                if(TR.tab!==tab||TR.page!==sub||!$(sel))throw Error([TR.tab,TR.page,sel]);
            };
            click('[data-go="0"]');check('learn','lessons','#watchGo');
            if($('#tLessons').getBoundingClientRect().top>=innerHeight)throw Error('Lessons below fold');
            click('.lcard[data-l="1"]');click('#tPrev');check('learn','lessons','#tLessons');
            click('#watchGo');click('#watchBack');check('learn','lessons','#watchGo');
            click('#watchGo');
            while($('#watchNext')){if($('#watchNext').disabled)click('[data-watch=stand]');click('#watchNext')}
            check('learn','lessons','#watchGo');
            __bj.P.train.done[0]=1;__bj.renderTrain();click('[data-check="0"]');click('#qQuit');
            check('learn','lessons','#tLessons');
            for(const [i,view,title] of [[1,'quiz','Flashcards'],[2,'quiz','Strategy drill'],
                [3,'cvd'],[4,'dk'],[5,'quiz','True count and bet'],[6,'quiz','Count plays']]){
                click('[data-go="'+i+'"]');
                if(TR.view!==view||title&&title!==QZ.title)throw Error('Plan step '+i);
                click(view==='quiz'?'#qQuit':'#vBack');check('learn',null,'.ladder');
            }
            click('#tab-practice');click('[data-page=flash]');click('[data-fg=dev]');click('#qQuit');
            check('practice','flash','[data-fg=dev]');click('[data-page=practice]');
            click('[data-page=drill]');click('[data-sm=all]');click('#qQuit');
            check('practice','drill','[data-sm=all]');click('#tab-practice');check('practice',null,'.practiceList');
            click('#tab-chart');click('#hideC');click('.mrs [data-fg]');click('#qQuit');
            check('chart','rules','.mrs');
            if($('#tRules').getBoundingClientRect().top>=innerHeight)throw Error('Rules below fold');
            click('#fillGo');click('#vBack');check('chart',null,'#fillGo');
        }""")
        expect(page.locator("#tBody [data-sm=weak]")).to_be_visible()
        self.tab("learn")
        page.locator('[data-go="7"]').click()
        expect(page.locator("#train")).to_be_hidden()
        self.assertTrue(page.evaluate("__bj.P.set.quiz"))

    def test_training_goals_and_missed_decisions(self):
        page = self.page
        for action, tab, sub, selector in [
                ("lessons", "learn", "lessons", "#watchGo"), ("flashcards", "practice", "flash", "[data-fg=hard]"),
                ("strategy", "practice", "drill", "[data-qo=stand]"), ("workout", "practice", None, "#qQuit")]:
            page.evaluate("action=>__bj.journeyGoal(action)", action)
            self.assertEqual(page.evaluate("[__bj.TR.tab,__bj.TR.page]"), [tab, sub])
            expect(page.locator(selector)).to_be_visible()
            page.locator("#tBack").click()
        page.evaluate("""()=>{
            __bj.P.train.cells['H17-DAS']={'H16-10':[1,0,0]};
            document.querySelector('#drillMisses').click()
        }""")
        self.assertEqual(page.evaluate("[__bj.QZ.title,__bj.QZ.q.key]"), ["Weak squares", "H16-10"])
        page.locator("#qQuit").click()
        expect(page.locator("#tBody [data-sm]")).to_have_count(5)

    def test_deck_estimation_boundaries_streak_and_pace(self):
        page = self.page
        page.locator("#hTrain").click()
        self.tab("count")
        page.locator("[data-cd=de]").click()
        expect(page.locator(".discardTray")).to_have_attribute("role", "img")
        expect(page.locator(".discardTray text")).to_have_count(0)
        self.assertEqual(page.evaluate("""() => {
            const step=n=>{for(let i=0;i<20;i++)document.querySelector('[data-de="'+n+'"]').click();
                return __bj.TR.de.guess};
            const limits=[step(-0.5),step(0.5)];__bj.trainTab('count');
            document.querySelector('[data-cd=de]').click();return limits;
        }"""), [0.5, 7.5])
        self.assertEqual(page.evaluate("""() => {
            const {TR,P,renderTrain}=__bj,$=q=>document.querySelector(q),answers=[];
            for(const offset of [-26,26,27,-27]){
                const d=TR.de;
                if(d.guess!==4||d.seen<26||d.seen>390||!Number.isInteger(d.seen))throw Error('Question range');
                d.seen=208+offset;renderTrain();
                const f=$('#tBody .fb'),tray=$('.discardTray').getAttribute('aria-label');
                if(!tray.includes('half-deck mark')||tray.includes('left'))throw Error(tray);
                $('#deCheck').click();
                if(!f.isConnected||f.getAttribute('aria-live')!=='polite'||!f.textContent.includes(d.seen+' cards discarded')
                    ||!f.textContent.includes(((416-d.seen)/52).toFixed(1)+' decks left'))throw Error(f.textContent);
                answers.push([d.ok,P.train.de.streak,P.train.de.best]);$('#deNext').click();
            }
            return answers;
        }"""), [[True, 1, 1], [True, 2, 2], [False, 0, 2], [False, 0, 2]])
        self.assertEqual(page.evaluate("__bj.P.train.de"), {"n": 4, "ok": 2, "streak": 0, "best": 2})
        page.locator('[data-pace="speed"]').click()
        page.evaluate("()=>{__bj.TR.de.seen=208;document.querySelector('#deCheck').click()}")
        page.wait_for_function("!!document.querySelector('#deCheck')")
        page.evaluate("()=>{__bj.TR.de.seen=30;document.querySelector('#deCheck').click()}")
        page.wait_for_timeout(650)
        expect(page.locator("#deNext")).to_be_visible()
        page.locator("#deNext").click()
        page.evaluate("""()=>{
            __bj.TR.de.seen=208;document.querySelector('#deCheck').click();
            document.querySelector('#vBack').click()
        }""")
        self.assertEqual(page.evaluate("__bj.TR.advance"), 0)
        expect(page.locator("[data-cd=de]")).to_contain_text("Best streak 2")

    def test_deck_estimation_save_repair(self):
        page = self.page
        empty = {"n": 0, "ok": 0, "streak": 0, "best": 0}
        for train, expected in [({}, empty), ({"de": []}, empty), ({"de": None}, empty),
                                ({"de": {"n": 9, "ok": -2, "streak": "3", "best": 4}},
                                 dict(empty, n=9, best=4))]:
            edit_saved_game(page, "(saved,t)=>{saved.profile.train=t}", train)
            for _ in range(2):
                page.reload()
                wait_for_game(page)
                self.assertEqual(page.evaluate("__bj.P.train.de"), expected)

    def test_flashcard_pictures_and_answer_records(self):
        page = self.page
        page.locator("#hTrain").click()
        ids = ("aa88 no510 p23 p7 p6 p4 p9 h8 h17 stiff h12 d11 d10 d9 s17 a23 a45 a6 a7d a7h a8 "
               "ins edge six5 side mimic first cvl cvm cvh deck0 tc tcx pt be ramp neg dv16 dv169 dv132 "
               "dv133 dv125 dv126 dv10a dv97 dvt5 dvt6 dv15 dv123 dv122 dv124 dv1010 dv92 dvins").split()
        self.assertEqual(page.evaluate("__bj.cards().map(c=>c.id)"), ids)
        page.evaluate("__bj.setTable('high')")
        self.assertEqual(page.evaluate("__bj.cards().map(c=>c.id)"), ids[:-1] + ["dv11a", "dvins"])
        self.practice_page("flash")
        page.locator("[data-fg=dev]").click()
        pictures = page.evaluate("""() => {
            const {P,QZ,cards,flashItem,renderTrain}=__bj,$=q=>document.querySelector(q),out={};
            const ranks=id=>[...document.querySelectorAll(id+' .card')].map(c=>c.dataset.rank);
            for(const c of cards()){
                QZ.q=flashItem(c);QZ.ans=null;renderTrain();
                if($('.bubble').textContent!==c.q||QZ.q.a!==c.a)throw Error(c.id);
                if($('#tBody .card')){
                    if($('.tstage').getBoundingClientRect().bottom>$('.bubble').getBoundingClientRect().top)throw Error('Order');
                    out[c.id]=[...ranks('#tP'),...ranks('#tD')].join(' ');
                    const html=$('.tstage').innerHTML;renderTrain();
                    if(html!==$('.tstage').innerHTML)throw Error('Picture changed');
                }
                const before=Date.now();
                [...document.querySelectorAll('[data-qo]')].find(b=>b.dataset.qo===c.a).click();
                const rec=P.train.fc[c.id];
                if(rec.length!==3||rec[0]!==1||rec[1]<before+600000||rec[1]>Date.now()+600000||rec[2]!==c.a)
                    throw Error('Answer binding '+c.id);
            }
            return out;
        }""")
        self.assertEqual(pictures, {
            "a7h": "A 7 9", "dv16": "10 6 10", "dv169": "10 6 9", "dv132": "10 3 2", "dv133": "10 3 3",
            "dv125": "10 2 5", "dv126": "10 2 6", "dv10a": "6 4 A", "dv97": "5 4 7", "dvt5": "10 10 5",
            "dvt6": "10 10 6", "dv15": "10 5 10", "dv123": "10 2 3", "dv122": "10 2 2", "dv124": "10 2 4",
            "dv1010": "6 4 10", "dv92": "5 4 2", "dv11a": "6 5 A"})
        page.evaluate("__bj.P.train.fc.a7h[1]=0")
        self.tab("practice")
        page.locator("#wkGo").click()
        self.assertEqual(page.evaluate("__bj.QZ.q.id"), "a7h")
        original = page.locator(".tstage").inner_html()
        self.tab("learn")
        page.locator("#wkGo").click()
        self.assertEqual(page.locator(".tstage").inner_html(), original)
        expect(page.locator(".fcPic .card")).to_have_count(3)

    def test_laptop_chart_hides_current_answers_and_follows_split(self):
        page = self.page
        page.set_viewport_size({"width": 1280, "height": 800})
        page.locator("#hTrain").click()
        self.practice_page("drill")
        page.locator("[data-sm=all]").click()
        chart = page.locator("#sideChart")
        expect(chart).to_be_visible()
        expect(chart.locator("tr[data-row]")).to_have_count(28)
        expect(chart).to_have_attribute("aria-label", "Strategy chart")

        def check(key, show):
            self.assertEqual(page.evaluate("""([key,show])=>{
                const panel=document.querySelector('#sideChart'),[r,u]=key.split('-'),
                    row=panel.querySelector('th[scope=row][aria-current=true]').parentNode,
                    heads=[...panel.querySelectorAll('th[scope=col][aria-current=true]')],
                    cells=[...row.querySelectorAll('td')];
                if(panel.closest('[aria-live]')||panel.getBoundingClientRect().bottom>innerHeight||
                    document.querySelector('#tBody').scrollWidth>document.querySelector('#tBody').clientWidth)
                    throw Error('Chart layout');
                if(heads.length!==3||heads.some(el=>el.textContent!==(u==='11'?'A':u)))throw Error('Column');
                if(cells.length!==10||!cells[__bj.UPS.indexOf(+u)].classList.contains('up'))throw Error('Squares');
                if(!show&&cells.some(c=>c.innerHTML||c.getAttributeNames().join()!=='class'||
                    !/^blank( up)?$/.test(c.className)))throw Error('Hidden answer exposed');
                if(show&&cells.some((c,i)=>c.textContent!==__bj.chartCode(r,__bj.UPS[i])))throw Error('Wrong plays');
                const buttons=[...document.querySelectorAll('[data-play],[data-qo]')];
                if(buttons.some(b=>b.getBoundingClientRect().bottom>innerHeight))throw Error('Buttons below fold');
                return row.dataset.row+'-'+u;
            }""", [key, show]), key)

        key = page.evaluate("__bj.QZ.q.key")
        check(key, False)
        self.answer()
        check(key, True)
        page.locator("#qNext").click()
        check(page.evaluate("__bj.QZ.q.key"), False)
        for width in (1099, 390):
            page.set_viewport_size({"width": width, "height": 844})
            expect(chart).to_be_hidden()
        page.set_viewport_size({"width": 1280, "height": 800})
        self.start_practice("8S 6D 8H 10S 3C 2D 9H 7C")
        check("P8-6", False)
        for action, before, after in [("split", "P8-6", "H11-6"), ("hit", "H11-6", "H13-6"),
                                      ("stand", "H13-6", "H17-6")]:
            page.locator(f"[data-play={action}]").click()
            check(before, True)
            page.locator("#psNext").click()
            check(after, False)
        page.locator("[data-play=stand]").click()
        page.locator("#psNext").click()
        expect(chart.locator("[aria-current]")).to_have_count(0)
        # A pair that cannot be split again is read as its total, like the coaching.
        self.start_practice("8S 6D 8H 10S 8C 8D 8S 8H 3C 3D")
        for _ in range(3):
            check("P8-6", False)
            page.locator("[data-play=split]").click()
            page.locator("#psNext").click()
        self.assertEqual(page.evaluate("__bj.TR.ps.h.length"), 4)
        check("H16-6", False)
        self.start_practice("8S 6D 8H 10S", True)
        expect(chart).to_have_count(0)
        self.tab("practice")
        page.locator("#wkGo").click()
        for _ in range(3):
            self.answer()
            page.locator("#qNext").click()
        self.assertEqual(page.evaluate("__bj.QZ.q.kind"), "strat")
        expect(chart).to_have_count(0)

    def test_next_question_keeps_the_phone_scroll_place(self):
        page = self.page
        page.set_viewport_size({"width": 320, "height": 480})
        page.locator("#hTrain").click()
        page.evaluate("scrollTo(0,400)")
        page.locator('[data-go="2"]').click()
        self.assertEqual(page.evaluate("scrollY"), 0)
        for _ in range(2):
            page.evaluate("scrollTo(0,90)")
            before = page.evaluate("scrollY")
            self.assertGreater(before, 0)
            self.answer()
            page.evaluate("document.querySelector('#qNext').click()")
            self.assertGreater(page.evaluate("scrollY"), 0)

    def test_new_session_confirmation_and_cancel(self):
        page = self.page
        page.locator("#hTrain").click()
        self.start_practice("5S 6H 6D KS 9C 9H")
        new = page.locator("[data-newshoe=coach]")
        expect(new).to_have_attribute("aria-live", "polite")
        new.tap()
        expect(new).to_be_focused()
        expect(new).to_contain_text("Tap again to start over")
        self.assertEqual(page.evaluate("[__bj.TR.ps.at,__bj.TR.ps.state]"), [4, "play"])
        page.locator("[data-play=stand]").click()
        expect(new).to_contain_text("New practice session")
        page.locator("#psNext").click()
        new.tap()
        self.assertEqual(page.evaluate("__bj.TR.ps.n"), 1)
        page.evaluate("__bj.renderTrain()")
        expect(new).to_contain_text("New practice session")
        new.tap()
        page.locator("#vBack").click()
        page.locator("[data-shoe=coach]").click()
        expect(new).to_contain_text("New practice session")
        new.tap()
        self.assertEqual(page.evaluate("__bj.TR.ps.n"), 1)
        new.tap()
        expect(page.locator("[data-newshoe=high]")).to_be_visible()
        self.assertEqual(page.evaluate("[__bj.TR.ps.n,__bj.TR.ps.state]"), [0, "ready"])
        page.locator("[data-newshoe=high]").tap()
        expect(new).to_contain_text("Use a regular shoe")
        self.assertTrue(page.evaluate("__bj.TR.ps.high"))
        new.tap()
        expect(page.locator("[data-newshoe=high]")).to_be_visible()
        self.assertFalse(page.evaluate("__bj.TR.ps.high"))
        page.evaluate("()=>{__bj.practice.fixed([],true);__bj.TR.ps.state='end';__bj.renderTrain()}")
        page.locator("[data-newshoe=exam]").click()
        self.assertEqual(page.evaluate("[__bj.TR.ps.test,__bj.TR.ps.state]"), [True, "ready"])

    def test_count_check_only_shows_visible_cards_in_test(self):
        page = self.page
        page.locator("#hTrain").click()
        for test in (True, False):
            counts = page.evaluate("""test=>{
                const {practice:p,TR}=__bj,click=q=>document.querySelector(q).click();
                p.fixed(Array(5).fill(['10S','9H','8D','8C']).flat(),test);
                const seen=[];
                for(let i=0;i<5;i++){
                    click('#psNext');seen.push(p.seen(TR.ps));click('[data-play=stand]');
                    if(!test)click('#psNext');
                    seen.push(p.seen(TR.ps));
                }
                return seen;
            }""", test)
            self.assertEqual(counts, [3, 4, 7, 8, 11, 12, 15, 16, 19, 20])
            form = page.locator("#psForm")
            if test:
                expect(form).to_contain_text("20 cards seen")
                expect(form).to_contain_text("Estimate the decks left from the discard tray.")
                expect(form.locator(".discardTray")).to_be_visible()
                self.assertNotRegex(form.inner_text(), r"\d+(?:\.\d+)? (?:cards left|decks)")
            else:
                expect(form).to_contain_text("396 cards left (7.62 decks)")

    def test_new_screens_fit_and_have_touch_targets(self):
        page = self.page
        page.locator("#hTrain").click()
        for w, h in [(390, 844), (320, 568), (768, 1024), (1366, 768)]:
            page.set_viewport_size({"width": w, "height": h})
            page.wait_for_function("w=>innerWidth===w", arg=w)
            issues = page.evaluate("""() => {
            const B=document.querySelector('#tBody'),issues=[];
            const check=name=>{
                if(B.scrollWidth>B.clientWidth||document.documentElement.scrollWidth>innerWidth)issues.push(name+' overflow');
                for(const el of document.querySelectorAll('#train button')){
                    const r=el.getBoundingClientRect();
                    if(r.width&&(r.width<44||r.height<44))issues.push([name,el.textContent,r.width,r.height]);
                }
            };
            const click=q=>document.querySelector(q).click();
            click('[data-tab="learn"]');check('list');
            if(new Set([...document.querySelectorAll('#tTabs button')].map(b=>b.offsetTop)).size!==1)issues.push('tabs wrap');
            click('#watchGo');check('bet');
            for(let i=0;i<3;i++)click('#watchNext');
            check('choice');click('[data-tab="learn"]');check('plan');
            click('[data-shoe="coach"]');if(!document.querySelector('[data-newshoe="high"]')){
                click('[data-newshoe="coach"]');click('[data-confirm]');
            }check('setup');click('[data-newshoe="high"]');check('high');
            __bj.practice.fixed('8S 6D 8H 10S 8C 8D 3H 2S 4S 5S 9S'.split(' '));
            click('#psNext');check('play');
            for(let i=0;i<3;i++){click('[data-play="split"]');check('feedback');click('#psNext')}
            check('four');
            __bj.practice.fixed(Array(5).fill(['AS','6D','KH','10S']).flat(),true);
            for(let i=0;i<5;i++)click('#psNext');
            check('test count');
            click('[data-tab="practice"]');check('practice');click('[data-page="drill"]');check('strategy');
            click('[data-page="practice"]');click('[data-page="flash"]');check('flash');
            click('[data-fg="dev"]');check('picture');
            click('[data-tab="chart"]');check('chart and rules');click('#hideC');check('reveal');
            click('#hideC');
            click('[data-tab="count"]');check('count');click('[data-cd="de"]');check('tray');
            if(document.querySelector('#deCheck').getBoundingClientRect().bottom>innerHeight)issues.push('Check below fold');
            click('#deCheck');check('estimate feedback');return issues;
        }""")
            self.assertEqual(issues, [], w)

    def test_practice_pause_cancels_speed_and_test_resumes(self):
        page = self.page
        page.locator("#hTrain").click()
        page.evaluate("__bj.P.train.pace='speed'")
        self.start_practice("5S 6H 6D KS 9C")
        page.evaluate("""() => {
            document.querySelector('[data-play=double]').click();
            document.querySelector('[data-tab=learn]').click();
        }""")
        page.wait_for_timeout(650)
        self.assertEqual(page.evaluate("[__bj.TR.advance,__bj.TR.ps.at]"), [0, 4])
        self.start_practice("5S 6H 6D KS 9C 9H")
        page.keyboard.press("h")
        page.wait_for_timeout(650)
        self.assertEqual(page.evaluate("[__bj.TR.advance,__bj.TR.ps.at]"), [0, 4])
        self.start_practice("5S 6H 6D KS 9C 9H")
        page.keyboard.press("d")
        page.wait_for_function("__bj.TR.ps.state==='over'")
        self.assertEqual(page.evaluate("__bj.TR.ps.at"), 6)
        self.start_practice("8D 6S 8C 10H 3D", True)
        page.locator('[data-tab="learn"]').press("Enter")
        page.locator('[data-shoe="exam"]').click()
        page.keyboard.press("p")
        page.locator("#tBack").press("Space")
        expect(page.locator("#train")).to_be_hidden()
        self.assertEqual(page.evaluate("[__bj.TR.ps.at,__bj.TR.ps.h.length,__bj.TR.advance]"), [5, 2, 0])

if __name__ == "__main__":
    unittest.main()
