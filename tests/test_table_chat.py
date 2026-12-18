import json
import os
import unittest
from playwright.sync_api import expect, sync_playwright
from test_cinematic_table import NO_WEBGL
from test_table import wait_for_game
from test_multiplayer_relay import BLOCK_PEER, relay_room


class TableChatTests(unittest.TestCase):
    @unittest.skipUnless(os.getenv('QC21_CHROMIUM'), 'Requires Chromium WebGL')
    def test_shared_turn_handoff(self):
        from test_shared_rounds import stage_hand, open_sheet, close_sheet
        from test_table import table_tap
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.environ['QC21_CHROMIUM'],
                args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            relay, pages = relay_room(), []
            for name, view in [('Ada','classic'), ('Sam','cinematic')]:
                ctx = browser.new_context(viewport=dict(width=390,height=844), is_mobile=True,
                    has_touch=True, reduced_motion='reduce', service_workers='block')
                ctx.route('**/*', relay)
                ctx.add_init_script(BLOCK_PEER)
                profile = json.dumps(dict(bank=1000, set=dict(pname=name,tableView=view,sound=False)))
                ctx.add_init_script(f"if(!localStorage.getItem('bj-cincy'))localStorage.setItem('bj-cincy',JSON.stringify({profile}))")
                page = ctx.new_page()
                page.set_default_timeout(60000)
                pages.append(page)
                page.goto('https://table.test')
                wait_for_game(page)
                page.locator('#hPlay').click()
            host, guest = pages
            stage_hand(host, ['5S','TS','6H','6D','KH','9C','5H','TD'])
            guest.wait_for_function("window.QC21Scene?.ready && document.documentElement.classList.contains('scene3d')")
            for page in pages:
                open_sheet(page,'m-play')
                page.locator('[data-own="1"]').click()
            host.locator('#mpTab [data-tab="host"]').click()
            host.locator('#bHost').click()
            host.wait_for_function('__bj.NET.host')
            close_sheet(host,'m-play')
            guest.locator('#oCode').fill(host.evaluate('__bj.NET.code'))
            guest.locator('#bJoin').click()
            guest.wait_for_function('__bj.NET.client')
            table_tap(guest, '#rack [data-v="25"]')
            guest.locator('#bDeal').click()
            host.wait_for_function('__bj.NET.ready.size===1')
            host.locator('#bDeal').click()
            for current, waiting, name in [(guest,host,'Sam'),(host,guest,'Ada')]:
                expect(current.locator('#tableGlance b')).to_have_text('Your turn', timeout=30000)
                expect(waiting.locator('#tableGlance b')).to_have_text('▶ '+name, timeout=20000)
                expect(waiting.locator('.opp.turn .otag b')).to_have_text(name)
                current.locator('#acts [data-a="stand"]').click()
            for page in pages:
                expect(page.locator('.opp.turn')).to_have_count(0, timeout=20000)
            browser.close()

    def test_three_players(self):
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('QC21_CHROMIUM'),
                                         args=['--enable-unsafe-swiftshader']) if os.getenv('QC21_CHROMIUM') else pw.webkit.launch()
            relay, pages, errors = relay_room(), [], []
            for name, width, height, view in [('Ada', 1280, 800, 'classic'),
                                              ('Sam', 390, 844, 'cinematic'),
                                              ('Jo', 768, 1024, 'classic')]:
                ctx = browser.new_context(viewport=dict(width=width, height=height),
                                          service_workers="block", reduced_motion="reduce",
                                          is_mobile=width < 1000, has_touch=width < 1000)
                ctx.route('**/*', relay)
                ctx.add_init_script(BLOCK_PEER)
                ctx.add_init_script(NO_WEBGL)
                profile = json.dumps(dict(bank=1000, set=dict(pname=name, tableView=view, sound=False)))
                ctx.add_init_script(f"localStorage.setItem('bj-cincy',JSON.stringify({profile}))")
                page = ctx.new_page()
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.set_default_timeout(30000)
                pages.append(page)
                page.goto('https://table.test')
                wait_for_game(page)
                expect(page.locator('#chatToggle')).to_be_hidden()
                page.locator('#hFriends').click()
                face = {'Ada':'Fox','Sam':'Shark','Jo':'Frog'}[name]
                page.locator(f'#seatFaces [aria-label="{face}"]').click()
                if len(pages) == 1:
                    page.locator('#mpTab [data-tab="host"]').click()
                    page.locator('#bHost').click()
                    page.wait_for_function('__bj.NET.host')
                    page.locator('#m-play [data-close]').click()
                else:
                    page.locator('#oCode').fill(pages[0].evaluate('__bj.NET.code'))
                    page.locator('#bJoin').click()
                    page.wait_for_function('__bj.NET.client && __bj.NET.hc.viaRelay')
            host, phone, tablet = pages
            expect(host.locator('.otag i[data-face="🦈"]')).to_be_visible()
            expect(phone.locator('.otag i[data-face="🦊"]')).to_be_visible()
            expect(phone.locator('.otag i[data-face="🐸"]')).to_be_visible()
            phone.locator('#chatToggle').tap()
            phone.locator('#chatText').fill(' <b>Hit me</b> 😂 ')
            phone.locator('#chatText').press('Enter')
            for page in pages:
                expect(page.locator('#chatPops div')).to_have_text(['Sam <b>Hit me</b> 😂'])
                expect(page.locator('#chatLog b')).to_have_count(1)
            host.locator('#chatToggle').click()
            host.locator('#chatLines button').first.click()
            for page in pages:
                expect(page.locator('#chatLog div')).to_have_count(2)
                expect(page.locator('#chatPops div').last).to_contain_text('tiny crown')
            tablet.locator('#chatToggle').tap()
            for category in ['Congrats', 'Roast', 'Ouch', 'Chaos']:
                tablet.locator('#chatMood button', has_text=category).tap()
                self.assertGreaterEqual(tablet.locator('#chatLines button').count(), 8)
            tablet.locator('#chatText').fill('Nice hand!')
            tablet.locator('#chatSend').tap()
            for page in pages:
                expect(page.locator('#chatLog b')).to_have_text(['Sam', 'Ada', 'Jo'])
            phone.wait_for_timeout(900)
            phone.locator('#chatToggle').tap()
            phone.locator('#chatReactions [aria-label="On fire"]').tap()
            for page in pages:
                expect(page.locator('#chatLog .reacted')).to_have_text('Sam 🔥')
                expect(page.locator('#chatLog .reacted b')).to_have_attribute('data-face','🦈')
            for page in [host, tablet]:
                expect(page.locator('.otag i[data-face="🦈"]')).to_have_attribute('data-reaction','🔥')
            expect(host.locator('[data-reaction]')).to_have_count(0)
            host.locator('#bMenu').click()
            host.locator('[data-open=m-play]').click()
            host.locator('#bCloseT').click()
            for page in pages:
                expect(page.locator('#chatToggle')).to_be_hidden()
                expect(page.locator('#chatLog div')).to_have_count(0)
            self.assertEqual(errors, [])
            browser.close()

    @unittest.skipUnless(os.getenv('QC21_CHROMIUM'), 'Requires Chromium WebGL')
    def test_webgl_chat(self):
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.environ['QC21_CHROMIUM'],
                                         args=['--use-gl=angle', '--use-angle=swiftshader',
                                               '--enable-unsafe-swiftshader'])
            ctx = browser.new_context(viewport=dict(width=390, height=844), is_mobile=True,
                                      has_touch=True, service_workers='block', reduced_motion='reduce')
            ctx.route('**/*', relay_room())
            ctx.add_init_script(BLOCK_PEER)
            page = ctx.new_page()
            page.set_default_timeout(60000)
            page.goto('https://table.test')
            wait_for_game(page)
            page.locator('#hFriends').tap()
            page.locator('#mpTab [data-tab="host"]').tap()
            page.locator('#bHost').tap()
            page.wait_for_function('__bj.NET.host')
            page.locator('#m-play [data-close]').tap()
            page.wait_for_function("window.QC21Scene?.ready && document.documentElement.classList.contains('scene3d')")
            expect(page.locator('#tableScene canvas')).to_be_visible()
            for width, height in [(390,844),(1280,800)]:
                page.set_viewport_size(dict(width=width,height=height))
                page.wait_for_timeout(350)
                span = 'QC21Scene.project(3,0,0).x-QC21Scene.project(-3,0,0).x'
                page.evaluate('QC21Scene.resetView()')
                home = page.evaluate(span)
                page.evaluate('QC21Scene.zoomBy(10)')
                self.assertLess(page.evaluate(span), home * (.33 if width == 390 else .6))
                page.wait_for_timeout(400)
                if os.getenv('QC21_CAPTURE'):
                    page.screenshot(path=f'/tmp/latest{width}.jpg')
                page.evaluate('QC21Scene.resetView()')
                self.assertAlmostEqual(page.evaluate(span), home)
            page.set_viewport_size(dict(width=390,height=844))
            page.locator('#chatToggle').tap()
            page.locator('#chatLines button').first.tap()
            expect(page.locator('#chatPops')).to_contain_text('tiny crown')
            if os.getenv('QC21_CAPTURE'):
                page.screenshot(path='/tmp/pop.jpg')
            page.locator('#tableCodeButton').tap()
            expect(page.locator('#m-play')).to_be_visible()
            browser.close()

    @unittest.skipUnless(os.getenv('QC21_CHROMIUM'), 'Requires Chromium WebGL')
    def test_shared_seat_layout(self):
        """Exercise the actual host UI and renderer with a reproducible guest settlement."""
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.environ['QC21_CHROMIUM'],
                                         args=['--use-gl=angle', '--use-angle=swiftshader',
                                               '--enable-unsafe-swiftshader'])
            ctx = browser.new_context(viewport=dict(width=390, height=844), is_mobile=True,
                                      has_touch=True, service_workers='block', reduced_motion='reduce')
            ctx.route('**/*', relay_room())
            ctx.add_init_script(BLOCK_PEER)
            page = ctx.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.set_default_timeout(60000)
            page.goto('https://table.test')
            wait_for_game(page)
            page.locator('#hFriends').tap()
            page.locator('#mpTab [data-tab="host"]').tap()
            page.locator('#bHost').tap()
            page.wait_for_function('__bj.NET.host')
            page.locator('#m-play [data-close]').tap()
            page.wait_for_function("window.QC21Scene?.ready && document.documentElement.classList.contains('scene3d')")
            for width, height, guests in [(390,844,1), (320,568,4), (844,390,4), (768,1024,2), (1366,768,4)]:
                page.set_viewport_size(dict(width=width,height=height))
                page.evaluate("""count=>{
                  __bj.P.set.bots=count;__bj.seatBots();
                  document.querySelectorAll('.opp .seat+.seat').forEach(el=>el.remove());
                  const opp=document.querySelector('.opp');
                  opp.querySelector('b').textContent='Alexandria Longname';
                  opp.querySelector('.onote').textContent='Side bet $55';
                  opp.querySelector('.cards').innerHTML=['J','4','8'].map(rank=>
                    '<div class="card" data-rank="'+rank+'" data-suit="♥"></div>').join('');
                  opp.querySelector('.res').textContent='Bust';
                  if(count===2){
                    const seat=opp.querySelector('.seat');
                    seat.parentNode.append(seat.cloneNode(true));
                  }
                  QC21Scene.resetView();
                  if(count===2){QC21Scene.orbitBy(6,-2);QC21Scene.moveBy(.025,.04)}
                  QC21Scene.redraw();
                }""",guests)
                page.wait_for_function("""n=>document.querySelectorAll('.opp').length===n&&
                  [...document.querySelectorAll('.opp')].every(el=>getComputedStyle(el).visibility==='visible')""",arg=guests)
                page.wait_for_function("document.querySelector('#tableScene').dataset.scene==='ready'")
                page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
                issues=page.evaluate("""()=>{
                  const rect=el=>el.getBoundingClientRect(),all=s=>[...document.querySelectorAll(s)];
                  const intersect=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
                  const failures=[],seats=all('.opp').map(rect),scene=rect(document.querySelector('#tableScene'));
                  seats.forEach((r,i)=>{
                    if(!r.width||!r.height||r.left<0||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1)
                      failures.push(['outside',r.toJSON()]);
                    if(seats.slice(i+1).some(other=>intersect(r,other)))failures.push('overlapping seats');
                    for(const el of all('#seats .bets button,#rack .chip')){
                      const p=QC21Scene.anchor(el);if(!p)continue;
                      const x=scene.x+p.x*scene.width/100,y=scene.y+p.y*scene.height/100;
                      if(x>r.x&&x<r.right&&y>r.y&&y<r.bottom)failures.push('covered bet');
                    }
                  });
                  const first=document.querySelector('.opp'),card=rect(first.querySelector('.card'));
                  if(card.bottom>rect(first.querySelector('.ohands')).bottom+1)failures.push(['clipped first card',card.toJSON(),rect(first).toJSON()]);
                  if(!card.width||intersect(card,rect(first.querySelector('.res'))))failures.push('covered card');
                  if(rect(first.querySelector('.onote')).bottom>rect(first).bottom+1)failures.push(['detached side bet',rect(first).toJSON(),rect(first.querySelector('.onote')).toJSON()]);
                  return failures;
                }""")
                self.assertFalse(issues,(width,height,issues))
                print('WebGL seats',width,height,guests,'passed',flush=True)
            self.assertFalse(errors)
            browser.close()
