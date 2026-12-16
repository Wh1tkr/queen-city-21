import json
import os
import unittest
from playwright.sync_api import expect, sync_playwright
from test_cinematic_table import NO_WEBGL
from test_table import wait_for_game
from test_multiplayer_relay import BLOCK_PEER, relay_room


class TableChatTests(unittest.TestCase):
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
                expect(page.locator('#chatPops div').last).to_contain_text('shuffle manager')
            tablet.locator('#chatToggle').tap()
            tablet.locator('#chatText').fill('Nice hand!')
            tablet.locator('#chatSend').tap()
            for page in pages:
                expect(page.locator('#chatLog b')).to_have_text(['Sam', 'Ada', 'Jo'])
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
            page.locator('#chatToggle').tap()
            page.locator('#chatLines button').first.tap()
            expect(page.locator('#chatPops')).to_contain_text('shuffle manager')
            page.locator('#tableCodeButton').tap()
            expect(page.locator('#m-play')).to_be_visible()
            browser.close()
