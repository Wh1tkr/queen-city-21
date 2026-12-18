import os
import unittest
from playwright.sync_api import expect, sync_playwright
from test_table import serve_checkout, wait_for_game


class HomeLounge(unittest.TestCase):
    def test_home_settings_and_faces(self):
        with sync_playwright() as pw:
            exe = os.getenv('QC21_CHROMIUM')
            browser = pw.chromium.launch(executable_path=exe, args=['--enable-unsafe-swiftshader']) if exe else pw.webkit.launch()
            context = browser.new_context(has_touch=True, service_workers="block", reduced_motion="reduce")
            context.route('**/*', serve_checkout)
            page = context.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto('https://table.test')
            wait_for_game(page)
            for w,h in [(320,568),(390,844),(844,390),(768,1024),(1366,768)]:
                page.set_viewport_size(dict(width=w,height=h))
                page.wait_for_timeout(250)
                for selector in ['#hSettings','#hPlay','#hFriends','#hTrain','#hStudio','#hJourney','#hDaily']:
                    expect(page.locator(selector)).to_be_in_viewport(ratio=0.99)
                art = page.evaluate("getComputedStyle(document.querySelector('.lobby'),'::before').backgroundImage")
                self.assertIn('terrace-wide' if w > h else 'terrace-tall', art)
            page.set_viewport_size(dict(width=375,height=667))
            page.locator('#hBalance summary').tap()
            expect(page.locator('#hBuy')).to_be_visible()
            page.locator('#hSettings').tap()
            expect(page.locator('#m-set')).to_be_visible()
            page.locator('#oSpeed').select_option('1.8')
            page.locator('#m-set [data-close]').tap()
            expect(page.locator('#hSettings')).to_be_focused()
            expect(page.locator('#hBuy')).to_be_hidden()
            page.locator('#hSettings').tap()
            expect(page.locator('#oSpeed')).to_have_value('1.8')
            page.keyboard.press('Escape')
            page.locator('#hFriends').tap()
            expect(page.locator('#seatFaces button')).to_have_count(18)
            for name in ['Mia','Definitely Not Counting','Frank Furter, Attorney at Slaw']:
                page.locator(f'#seatFaces [aria-label="{name}"]').tap()
                expect(page.locator('#faceCaption')).to_have_text(name)
            page.reload()
            wait_for_game(page)
            page.locator('#hFriends').tap()
            expect(page.locator('#seatFaces [aria-pressed=true]')).to_have_text('🌭')
            self.assertEqual(errors, [])
            browser.close()
