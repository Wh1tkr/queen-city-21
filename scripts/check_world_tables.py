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
        # Inspect the ink separately from the panorama and lighting. A change
        # of room alone must not count as a new design on the felt.
        context.add_init_script("""{
          const original = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function(type, ...options) {
            if (type === '2d' && this.width === 2048 && this.height === 1536)
              window.tablePrint = this;
            return original.call(this, type, ...options);
          };
        }""")
        prints = {}
        page = check.page = context.new_page()
        def console(message):
            if message.type in ('warning', 'error'):
                print(message.text[:1200], flush=True)
                if message.type == 'error':
                    errors.append(message.text)
        page.on("console", console)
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
            # Sample only the central six units seen at the default phone seat.
            digest = page.evaluate("""async () => {
              const canvas = window.tablePrint;
              const sample = document.createElement('canvas');
              sample.width = 192; sample.height = 128;
              const ctx = sample.getContext('2d');
              ctx.drawImage(canvas, 640, 512, 768, 512, 0, 0, 192, 128);
              const pixels = ctx.getImageData(0,0,192,128).data;
              const alpha = pixels.filter((_, i) => i%4 === 3);
              if (!alpha.some(a => a > 64)) throw Error('Empty seat artwork');
              // Ignore RGB, so a palette swap fails the distinctness check.
              let hash = 2166136261;
              for (const a of alpha) hash = Math.imul(hash ^ a, 16777619);
              return hash;
            }""")
            assert digest not in prints or prints[digest] == world, (prints, world, digest)
            prints[digest] = world
            check.shot(world)
            if args.motion:
                # Exercise live media changes without reloading or changing seats.
                page.emulate_media(reduced_motion='no-preference')
                start = page.evaluate('QC21Scene.stats.frames')
                page.wait_for_function('n=>QC21Scene.stats.frames>=n+4', arg=start)
                check.shot(world+'-moving')
                page.emulate_media(reduced_motion='reduce')
                page.wait_for_timeout(600)
                still = page.evaluate('QC21Scene.stats.frames')
                page.wait_for_timeout(500)
                assert page.evaluate('QC21Scene.stats.frames') == still, world
                assert page.evaluate(state) == before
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
    parser.add_argument('--motion', action='store_true')
    parser.add_argument('--hand', action='store_true')
    parser.set_defaults(sides=False)
    run(parser.parse_args())
