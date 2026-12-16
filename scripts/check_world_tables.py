"""Capture each table in WebGL and verify that changing the design preserves play."""
import argparse
from pathlib import Path
from check_hand_focus import Check, INSIDE, PROFILES, sync_playwright

def run(args):
    check = Check(args)
    pr = PROFILES[args.profile]
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.executable, args=[
            '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
        context = browser.new_context(viewport=dict(width=pr['width'], height=pr['height']),
                                      is_mobile=pr['mobile'], has_touch=pr['mobile'],
                                      reduced_motion='reduce', service_workers='block')
        context.route('**/*', check.route)
        context.add_init_script("""localStorage.setItem('qc21-share-rounds','off');
            localStorage.setItem('bj-cincy',JSON.stringify({bank:1000,set:{
              tableView:'cinematic',look:{world:'orbital'},sound:false,speed:3,coach:false}}));""")
        page = check.page = context.new_page()
        page.on("console", lambda m: print(m.text[:250], flush=True) if m.type in ("warning", "error") else None)
        page.set_default_timeout(120000)
        errors = []
        page.on('pageerror', lambda e: (errors.append(str(e)), print(e, flush=True)))
        page.goto('http://table.test', wait_until='domcontentloaded')
        page.wait_for_function("window.__bj && window.QC21Session?.state==='active'")
        page.evaluate("document.querySelector('#hPlay').click()")
        page.wait_for_function('window.QC21Scene?.ready')
        print('WebGL ready', flush=True)
        state = '()=>[__bj.P.bank,__bj.phase,document.querySelectorAll("#rack .chip").length]'
        before = page.evaluate(state)
        assert before[2] == 6
        for world in args.worlds:
            print('Selecting',world,flush=True)
            frames = page.evaluate('QC21Scene.stats.frames')
            page.evaluate('w=>document.querySelector("[data-studio-world="+w+"]").click()', world)
            page.wait_for_function('n=>QC21Scene.ready && QC21Scene.stats.frames>n', arg=frames)
            page.wait_for_timeout(800)
            assert page.evaluate('__bj.P.set.look.world') == world
            assert page.evaluate(state) == before
            check.shot(world)
            assert not errors, errors
            print(args.profile, world, page.evaluate('QC21Scene.stats'), flush=True)
        if args.hand:
            assert check.deal()
            page.wait_for_function('QC21Scene.stats.handFocus === 1')
            items = page.evaluate(INSIDE)
            assert sum(i['name'].startswith('wallet') for i in items) == 6
            assert sum(i['name'].startswith('card') for i in items) >= 4
            assert all(i['inside'] for i in items), items
            check.shot('hand')
            print('Dealt hand and wallet inside view', flush=True)
        assert not errors, errors
        browser.close()

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--profile', choices=PROFILES, default='phone')
    parser.add_argument('--executable')
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--worlds', nargs='+', default=['orbital','grove','abyss','volcanic','christmas','casino'])
    parser.add_argument('--hand', action='store_true')
    parser.set_defaults(sides=False)
    run(parser.parse_args())
