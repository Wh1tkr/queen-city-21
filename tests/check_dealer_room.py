"""Exercise real decoded audio and a rendered WebGL table, not a fallback."""
import os
import json
from playwright.sync_api import sync_playwright
from test_table import ORIGIN, ROOT, serve_checkout, wait_for_game

PROBE = """
window.roomTest={
 async peaks(){
  const result={};
  for(const [name,cues] of Object.entries(extraCues)){
   const buffer=await extraTrack(name),pcm=buffer.getChannelData(0),scale=buffer.sampleRate/1000;
   for(const [key,[at,len]] of Object.entries(cues)){
    if((at+len)*scale>pcm.length)throw Error(key);
    result[name+key]=pcm.subarray(at*scale,(at+len)*scale).reduce((m,v)=>Math.max(m,Math.abs(v)),0);
   }
  }
  return result;
 },
 get world(){return soundscape?.floor&&soundscape.world},
 get mix(){return soundscape?.mix.gain.value},
 get speaking(){return !!speaking},
 async check(name){
  quietDealer();P.set.dealerName=name;dealerCues=dealerPacks[name];
  await dealerCall('ice');
  return speaking?.source.buffer===await extraTrack(name);
 },
 stop(){quietDealer()},
 mute(){P.set.ambience=false;updateAmbience();return !soundscape}
};
"""

def check(browser, world):
    classic = world == "classic"
    page = browser.new_page(reduced_motion="reduce",viewport={"width": 390, "height": 844} if classic else {"width": 568, "height": 320})
    page.set_default_timeout(90000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", serve_checkout)
    html = (ROOT / "index.html").read_text().replace("window.__bj=", PROBE + "window.__bj=", 1)
    page.route(ORIGIN + "/", lambda r: r.fulfill(content_type="text/html", body=html))
    profile = {"bank":1000,"set": {"sound": True, "ambience": True, "dealerVoice": True,
                       "tableView": "classic" if classic else "cinematic", "look": {"world": world}}}
    page.add_init_script("localStorage.setItem('bj-cincy',JSON.stringify(" + json.dumps(profile) + "));")
    page.goto(ORIGIN, wait_until="domcontentloaded")
    wait_for_game(page)
    page.locator("#hPlay").click()
    print(world, "entered", flush=True)
    if not classic:
        page.wait_for_function("document.documentElement.classList.contains('scene3d') && QC21Scene.ready")
    page.wait_for_function("world=>roomTest.world===world", arg=world)
    print(world, "ready", flush=True)
    peaks = page.evaluate("roomTest.peaks()")
    assert len(peaks) == 30 and all(.01 < p < .99 for p in peaks.values()), peaks
    for name in ["jessica", "roger"]:
        assert page.evaluate("name=>roomTest.check(name)", name)
        page.wait_for_function("roomTest.speaking && roomTest.mix<.4")
        page.evaluate("roomTest.stop()")
        page.wait_for_function("roomTest.mix>.9")
    assert page.evaluate("roomTest.mute()")
    assert not errors, errors
    print(world, "passed", flush=True)
    page.close()

if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=["--enable-unsafe-swiftshader"])
        for world in ["classic", "casino", "orbital", "grove", "abyss", "volcanic", "christmas"]:
            check(browser, world)
        browser.close()
