**Status snapshot:** 2026-12-22T16:57Z

## LOAD-002 — faster loading, update 2 of 2, published by Claude 2026-12-22T16:56Z

PR #108 merged as a2a89b664c9d6f2628071e5bb7d50dcc60322778; every CI job passed on ee0bd70 (three browser-install timeouts passed on one re-run). gh-pages df7bd55 overlays index.html, sw.js, table-scene.js, README.md, img/materials (twelve WebP maps, README, sources) and the status/log from main; every runtime file matches main, and the twelve old JPEGs stay for tabs on the previous version. Pages run 51115523709 succeeded. Live build b7836e7b6f1b: the public page, sw.js, all 16 versioned code files and the twelve maps match by SHA-256. Checked in Chrome on Justin's laptop, which had an earlier version saved: the new helper took over, the save was kept, and opening again downloaded nothing (first paint 0.4 s, home screen 0.9 s, 3D table ready 5.5 s in the background). Claim released. Next: Justin reads the load times in Settings on his iPhone; no iPhone timing exists yet.

### LOAD-002 build notes

Second half of Justin's "Build both updates" approval (14:34Z). Owner Claude, branch claude/project-thread-0yg85v restarted from main f67f2dd. Files: sw.js, index.html, table-scene.js, scripts/stamp_build.py, scripts/capture_world.py, img/materials (twelve room maps as WebP, JPEGs removed), tests (test_offline, tests/README), README, AGENTS.md, status/log. Build b7836e7b6f1b.

The game opens from its saved copy at once and updates that copy in the background; a new version replaces the old one only when all of its code is saved and matches its hash. Only the world in use is downloaded; the others are saved the first time they are opened, so a never-opened world needs a connection once. First visit 6.8 MB instead of 51.5 MB, opening again downloads nothing (was 3.7 MB). Shrinking the code itself was measured and left out (92 KB, about 0.1 s).

## LOAD-001 — faster loading, update 1 of 2, published by Claude 2026-12-22T16:27Z

PR #107 merged as f67f2dd1b5b35b4bd3f196cad42d7f832420e354; every CI job passed on e603405 (four browser-install timeouts passed on one re-run). gh-pages bbfb55c overlays index.html, table-scene.js, table-scene.css, vendor/three.module.min.js and the status/log from main; those blobs and sw.js match main. Pages run 51109387181 succeeded. Live build 0fc6cefa36fa: the public page, both table-scene files, three.js and sw.js fetched on Justin's laptop match by SHA-256, and Back to your table took 0.04 s there. Next: Justin reads the load times on his iPhone.

### LOAD-001 build notes

Justin asked for much faster loading in all respects and chose "Build both updates" (decision card, 14:34Z), which covers building and publishing both once tests pass. Owner Claude, branch claude/project-thread-0yg85v from main cc1cad3, claimed 2026-12-22T14:35Z. Files: vendor/three.module.min.js (small documented hook), table-scene.js, table-scene.css, index.html, tests (test_load_speed.py new, test_offline, test_table, test_viewport), scripts/run_browser_tests.py, status/log. Build 0fc6cefa36fa. No new runtime assets, so sw.js, the stamp list and iOS resources are unchanged.

Cause: a room needs about 60 to 100 shader programs, all built inside the first visible frame, because nothing was painted while the home screen showed. On Justin's Windows laptop that froze Take a seat for about 10 s and a world change for 11 to 14 s. Now the table gets ready in short steps behind the home screen and before a world change, including stand-ins for bets, chips and cards. The home picture downloads first; voices, sounds and card art wait for the table (or the first tap); the bartender clip waits until the room has been on screen. The update check reads headers only. The Settings version line shows this device's real waiting times.

PR #107. On Justin's laptop this build took 0.04 s for Take a seat (10.6 s before) and 5.8 s without freezing for Haunted Manor (12.8 s before).

## WEEKLY-001 — weekly challenge and friends' weekly ranking, published by Claude 2026-12-21T14:20Z

Justin chose "Make it live after CI" (decision card 02:42Z) and replied "Deploy it" (14:02Z). PR #105 merged as 3321119d37dd2fb0597a498e55126db9692efbb7; CI on 7b719a6 all green except Save reliability (chromium) test_webgl_chat, which fails the same way on main (6341827, 4657cc5, a236269). Worker deployed from Justin's laptop at main 3321119: version 44e606ec-7a90-4181-b489-b92c27e6a47c (WEEKLY durable object, migration v3), replacing b6f9d30f. Live checks: GET / 200, POST /session 200, GET /weekly/board 200 with a token (empty board), 401 without. No live score submitted. gh-pages 1d08de7 overlays index.html, daily.js, club.js and the status/log from main; those blobs match main, sw.js unchanged. Pages run 50817512799 succeeded. Live build d95f354b4481. Public bytes not fetched (proxy blocks github.io). Claim released. Next: Justin checks the Weekly challenge on his iPhone; a real score reaching the live weekly board is untested.

### WEEKLY-001 build notes


Justin picked "Weekly challenges" (decision card in the Build Club levels thread, 22:50Z). Owner Claude, branch claude/project-thread-7r5fef from main e7af413. Files: daily.js (week helpers, 8 rotating goals, best-five weekly score), club.js (weekly counter, 250 points), index.html (home button, Weekly sheet, goal progress, badge Goal getter), worker/src/index.js + wrangler.toml (Weekly durable object, migration v3, GET /weekly/board), worker/README.md, tests (daily.test.cjs, test_weekly.py, worker/test/weekly.test.js, run_browser_tests.py), status/log. Build d95f354b4481. No new asset files, so sw.js and the iOS resource list are unchanged.

One goal a week (Monday to Sunday by local date), rotating: 3 blackjacks, 50 rounds, 4 Daily Challenges, 3 doubled wins, 20 rounds by the book, 2 Daily Challenges above $1,000, 4 wins in a row, 2 split hands won. Rounds at any table count once by round id. Completing it pays 250 Club points once (Club counter, so a reload cannot pay twice). Weekly ranking: best five Daily Challenge results of the week as chips won or lost, built on the Worker only from replay-verified daily scores; friends use the existing Daily friend codes. Tests (cloud Chromium): Node 100/100, test_weekly 2/2, test_daily 8/8, test_club + test_home_lounge pass, Worker daily 2/2, weekly 2/2, api 7/7. Gemini 4 Neon review: 7 findings, 5 fixed, 2 rejected. Not run: WebKit, iPhone. Next: PR and CI; then, on Justin's OK, deploy the Worker from his laptop (migration v3) before publishing gh-pages.

## HAUNT-004 — manor rain direction, moving candlelight, live mirror, more ghosts published by Claude 2026-12-20T18:15Z

Justin said "Push live when completed" (17:43Z). PR #103 merged as d389ddd8727fcbd4812b1d26475bd5f7c14c8ee8; every CI job passed on 2071905 (WebKit core, shared, worlds, Save reliability, chips, 2D and build-and-launch), no re-runs. gh-pages 3011c6e overlays index.html, haunted-manor.js, table-scene.js and the status/log from main; those blobs match main, sw.js unchanged (no new assets). Pages run 50661569714 succeeded. Live build 759252616585. Public bytes not fetched (proxy blocks github.io). Claim released. Next: Justin checks the manor on his iPhone; HAUNT-002 game reactions.

### HAUNT-004 build notes

Justin (17:06Z, 17:07Z): rain runs the wrong way on the pane; light shadows should move; the mirror reflection isn't good; more ghosts. Owner Claude, branch claude/haunt-rain-dir-1797786383 from main de10177. Files: haunted-manor.js, table-scene.js (manor lamps sway), index.html stamp, tests/manor-room.test.mjs, status/log. Build 759252616585. Drops only run down and far rain leans with the wind; sconce light is a breathing, swaying pool with a swinging shadow fan; fire and candle lights move; live planar mirror (replaces a painted canvas that used ctx.filter, unsupported on iPhone); ghosts now life size against the table (were about half size); six more room ghosts (side walls, behind the player, rising from the hearth, over the table, garden) and three seen only in the mirror. Node 98/98, offline+studio+sound 15/15; renders checked; frame time unchanged seated, +13% phone / +27% laptop with the mirror on screen (software GL). Not run: WebKit, iPhone. Next: PR, CI, merge, publish under the standing approval.

## HAUNT-003 — Haunted Manor rain and room, published by Claude 2026-12-20T17:20Z

Justin said "Go" (16:30Z). PR #101 merged as 41fd16b474fa240adf8b22d821ca74997c1ce4d7; all CI jobs passed on f491006 (WebKit shared passed on one re-run of the known coach-hint turn race). gh-pages 6034a4c overlays index.html and haunted-manor.js from main; blobs match main, sw.js and table-scene.js unchanged. Pages run 50654037622 succeeded. Live build 368f66bfdb34. Public bytes not fetched (proxy blocks github.io). Claim released. Next: Justin checks the manor on his iPhone; HAUNT-002 game reactions.

### HAUNT-003 build notes


Justin: "The rain isn't realistic. Looking behind me, there isn't really anything I can see." Multi-AI review (Codex Astra 6.3, Grok 4.7, GPT-6.3 Astra, Gemini 4 Neon; 62 findings, 51 accepted, 6 partly, 3 rejected, 2 deferred): https://claude.ai/artifact/N5MYGngQVtAwtoTgAd4DAF. Justin said "Build it" (15:30Z) for the whole plan. Owner Claude, branch claude/project-thread-b2hgae from main 6341827. Intended files: haunted-manor.js, table-scene.js (manor mount only), index.html stamp, sw.js if assets change, tests, status/log. Scope: fix wall-run trim built outside the walls and ghost material clones that drop their ripple shader; rebuild the rain (depth bands, instanced near streaks, lit by lightning, gusts, refracting glass drops, sill splashes, outside silhouettes); fireplace, mirror and bookcases on the wall behind the player; side-wall sconces. Not published until Justin approves.

Update 16:40Z: built on the branch, build 368f66bfdb34. Fixed three real bugs (trim outside the walls, ghost clones without their shader, a dark plane z-fighting the lower garden view); new rain, glass drops, outside silhouettes, fireplace wall with mirror and bookcases, side sconces. Node 94/94 (new tests/manor-room.test.mjs fails 3/3 on main), offline+studio+sound 15/15, cinematic 21/21 in cloud Chromium. Software-GL frame cost about +4% seated, +35% looking behind. Not run: WebKit, iPhone. Next: PR, CI, merge; publish on Justin's OK.

## HAUNT-001 — Haunted Manor world, published by Claude 2026-12-20T06:35Z

Justin said "Go" (06:29Z). PR #99 merged as e1423d6e5aff6b166ba0f2645c5759719c557c25 with all 45 CI jobs passing on 6ed2e36. gh-pages 76afac2 overlays index.html, sw.js, table-scene.js, table-scene.css, chip-art.js, journey.js, haunted-manor.js, the 11 img/worlds/manor-*.webp, snd/manor-storm-v1.mp3, snd/manor-thunder-v1.mp3 and the status/log from main; every overlaid blob matches main and every sw.js precache path exists. Pages run 50591379841 succeeded. Live build 11326a1bb2e9. Public bytes not fetched (proxy blocks github.io). Claim released. Next: Justin checks Haunted Manor on his iPhone; HAUNT-002 game reactions (candles gutter on a dealer bust, piano on a win streak).

### HAUNT-001 build notes

Justin asked to build the haunted house world (05:19Z), then for HD, realistic ghosts (05:25Z) that float and move (05:32Z). Owner Claude, branch claude/project-thread-hs6mcb from main 4657cc5. Files: haunted-manor.js (new, QC21Manor.build), table-scene.js, index.html, chip-art.js, journey.js, table-scene.css, sw.js (cache qc21-shell-v25-manor), scripts/stamp_build.py, ios project (haunted-manor.js resource), img/worlds/manor-*.webp (portraits, eye atlas, garden, five ghosts, preview), snd/manor-storm-v1.mp3, snd/manor-thunder-v1.mp3, tests (room, table-forms, test_sound, test_table_studio, test_offline), status/log. Build 11326a1bb2e9. World index 7 (end of list, saved choices stay valid).

A candlelit Victorian parlour in a thunderstorm: gothic leaded window with rain on the glass onto a misty graveyard (HD 3548x1774), lightning with a storm flash, breathing moth-eaten velvet curtains, guttering candles and candelabras, a crystal chandelier, three portraits whose eyes follow the camera, a grand piano, a grandfather clock stopped at 11:47 with a swinging pendulum, a hall beyond the door. Five photographic ghosts glide, hover, sway and ripple on their own paths: a lady in the garden and in the hall, a butler, a girl with a doll by the piano, a hooded wraith; a face at the window after some lightning strikes. Serpentine mahogany table on cabriole legs, oxblood velvet felt with skeleton-key art, Candlelit bone chips. Recorded storm loop and thunder timed to each strike. Not yet: game reactions (candles gutter on a dealer bust, piano plays on a win streak), planned as HAUNT-002.

Tests (cloud Chromium): Node 91/91; test_offline + test_table_studio + test_sound 15/15; test_cinematic_table 20/21 under load, the failing dealer peek test (known intermittent) passed alone. Phone and laptop with a dealt hand and look-around renders checked by eye. Not run: WebKit, iPhone, real phone frame rate. Next: PR, CI, merge; publish on Justin's OK.

## TILES-001 — cinematic world tiles, published by Claude 2026-12-20T00:15Z

Justin said Yes to publishing (23:28Z). PR #97 merged as 0b4013ff8e5de5b85d28835b6a198b8fcc894119; all 45 CI jobs passed on deb7a7b, and on the docs-only head 4ca0ef1 after one re-run of three takeover/badge timing failures (same runtime). gh-pages 769d3f5 overlays index.html, sw.js, table-scene.css, the seven img/worlds/*-preview.webp and the status/log from main; those blobs match main, table-scene.js matches main, and every sw.js precache path exists. Pages run 50558003984 succeeded. Live build b44200f470ac. Public bytes not fetched (proxy blocks github.io). Claim released. Next: Justin looks at Tables & Worlds on his iPhone.

### TILES-001 build notes


Justin asked for "way cooler" world preview icons (23:01Z). Owner Claude, branch claude/project-thread-wtx9g1 from main 9e724b0; files img/worlds/*-preview.webp (all seven), table-scene.css, sw.js (cache qc21-shell-v24-tiles), index.html stamp, status/log. Build b44200f470ac. The old tiles all showed the same table from the same seat with a sliver of world; the new ones are in-game renders (Chromium software GL, each world's own preset look) from a low cinematic camera aimed at each world's signature feature: bar and bartender, the planet, the giant tree, the manta and reef, the citadel, the fireplace and tree, the bunting and sunset. 1280x800 WebP (was 640x400), 667 KB for seven (was 354 KB). CSS: soft vignette, the shot eases 6% closer on hover or when chosen (no looping motion, none with reduced motion), gold inner edge on the chosen world. The home world card uses the same images. Tests (cloud Chromium): test_table_studio + test_offline 12/12, Node 91/91; phone, tablet and desktop screenshots checked by eye. Not run: WebKit, iPhone. Next: PR, CI, merge, publish.


## SKY-003 — realistic distant airship and gulls, published by Claude 2026-12-19T22:50Z

Justin said Yes to publishing (22:20Z). PR #95 merged as a2362699324e2fae7716ee7c13a50431c7e519e1 with all 45 CI jobs passing on c4ce3ac. gh-pages c43fe56 overlays index.html, skyship-deck.js, table-scene.js and the status/log from main; those blobs and sw.js match main and every sw.js precache path exists. Pages run 50549456577 succeeded. Live build ff17491028c2. Public bytes not fetched (proxy blocks github.io). Claim released. Next: Justin looks over the bow on his iPhone; SKY-002.

### SKY-003 build notes

Justin said the blimp and birds look fake (21:46Z). Owner Claude, branch claude/project-thread-wtx9g1 from main 427a08c; files skyship-deck.js, table-scene.js (Skyship camera far plane 230), index.html stamp, status/log. Build ff17491028c2. Detailed sister ship (gored envelope, fins, lit gondola, engine pods, turning propellers, running lights) flying farther and smaller in the haze; 11 shaped gulls (7 on phones) with flapping, gliding, banking flight. Node 91/91, test_cinematic_table + test_offline + test_sound 28/28; renders checked by eye; frame time unchanged. Not run: WebKit, iPhone. Next: PR, CI, merge; publish on Justin's OK. SKY-002 (game reactions, dealer welcome lines, crew) still queued.

## SKY-001 — Skyship Deck world, published by Claude 2026-12-19T21:40Z

Justin said "Publish" (20:58Z). PR #93 merged as 38a54bbe077581c2867c19fe6d95ba1278dc099e with all 45 CI jobs passing on d7c6258 (WebKit core, shared, worlds, Save reliability, chips, 2D and build-and-launch). gh-pages 69b5144 overlays index.html, sw.js, table-scene.js, table-scene.css, chip-art.js, journey.js, skyship-deck.js, snd/skyship-wind-v1.mp3, img/worlds/skyship{.png,-hd,-front,-preview}.webp, img/materials/wood_planks maps and outdoor-sources.json, and the status/log from main; every overlaid blob matches main and every sw.js precache path exists on gh-pages. Pages run 50542812991 succeeded. Live build 40d74663f0b3. Public bytes not fetched (proxy blocks github.io). Claim released. Next: Justin checks Skyship Deck on his iPhone; then SKY-002 (game reactions, dealer welcome lines, crew).

### SKY-001 build notes

Owner Claude, branch claude/project-thread-wtx9g1 from main d3ff0a0. Justin chose Skyship Deck (19:48Z), said "Start" (19:51Z) and picked the golden-hour sky (decision card 19:56Z); crew and fixed time of day are my defaults (SKY-002). Plan doc: https://claude.ai/artifact/6zSn86icJsb6S1e7kM1FzT. A seventh 3D world at index 6 (end of the list, so saved choices stay valid): skyship-deck.js builds an airship's teak deck (Poly Haven wood_planks, CC0, Amal Kumar), hull, bulwark opening to a brass rail at the bow, cigar envelope with gores and hoops, rigging, two spinning propellers, swaying lanterns, wheelhouse, fluttering bunting, drifting cloud banks, a bird flock and a distant airship. Golden-hour panorama (GPT Image 2.6 Sunburst) at 1x, 2x HD and 4x front plate; compass-rose felt, oval table with leather roll rail, Brass compass chips, preset and Tables & Worlds preview; recorded seamless 24 s wind/creak/propeller loop (ElevenLabs Sound Effects v3) under the procedural layer. Renderer fix for every world: the sharp front backdrop draws in the opaque pass so it no longer hides scenery beyond 61 units. Build 40d74663f0b3 (stamp idempotent; was 6f44b3d695ff before the 21:15Z tile fix). Tests (cloud Chromium): Node 91/91, test_offline + test_sound 7/7, test_cinematic_table 21/21, phone/tablet/laptop renders with a dealt hand checked by eye, frame time 246-273 ms vs 300-306 ms for Grove/Lodge/Casino (software GL, plain). PR #93 CI 21:08Z: WebKit worlds caught a real gap, the Skyship tile in Tables & Worlds had no thumbnail CSS rule; fixed in table-scene.css, test now expects 7 thumbnails, and the 3D World card says Seven places. Justin said Publish (20:58Z). Next: CI green, merge, publish; then SKY-002.

## JOKES-001 — new dealer jokes and funnier chat replies, published by Claude 2026-12-19T19:45Z

Auto mode blocked the gh-pages push; Justin chose Publish now on the decision card (19:39Z). PR #90 merged as e4bac4e1fbf14541735e02b8cb76ec12f8c931e4 with every CI job passing (including WebKit core, shared, worlds and build-and-launch). gh-pages 209d027 overlays index.html, sw.js, snd/jessica-jokes-v1.mp3, snd/roger-jokes-v1.mp3 and the status/log from main; those four runtime blobs match main and every sw.js precache path exists on gh-pages. Pages run 50531034679 succeeded. Live build aa675fa75cbb. Public bytes not fetched (proxy blocks github.io). Claim released. Next: Justin listens to the new jokes on his iPhone.

### JOKES-001 build notes

Owner Claude, branch claude/project-thread-wtx9g1 from main c0c6801. Justin asked for more Exploding Kittens style sayings (19:04Z), approved all 33 proposed dealer lines ("All.", 19:10Z) and asked for funnier multiplayer chat lines (19:10Z). Files: snd/jessica-jokes-v1.mp3, snd/roger-jokes-v1.mp3 (new), index.html, sw.js (cache qc21-shell-v22-jokes), scripts/stamp_build.py, tests/room.test.cjs, tests/test_sound.py, status/log. Build aa675fa75cbb.

33 new spoken lines per dealer (ElevenLabs eleven_v4, premade Jessica and Roger voices, one take each, cut at silences, positions confirmed against an ElevenLabs Scribe transcript, loudness matched to the reaction clips at about -21.5 LUFS). They join the existing rotations: dealer busts (plus one line only on 25, two only on 22), pushes, wins, losing by one point (new: the plain loss call stays for bigger losses), blackjack, player bust, three and five win or loss streaks, comebacks, doubled wins, split wins, the reshuffle and insurance. The quiet-hand rule between jokes is unchanged. Chat: 6 new quick replies in each of Congrats, Roast, Ouch and Chaos (58 total). Tests (cloud Chromium): Node 91/91, test_sound 3/3, test_table_chat three-player 1/1, test_offline 4/4, all 66 joke cues decode with sound inside and silence after. Not run: WebKit, iPhone listening. Next: PR, CI, merge, publish.


## HD-005 — world-matched chips and Ocean table fix, published by Claude 2026-12-19T19:05Z

Auto mode blocked the gh-pages push; Justin chose Publish now on the decision card (18:59Z). PR #88 merged as 91c4bc43b46edd36ea64990cf67349d8de4b2a57 with every CI job passing. gh-pages bc830fa overlays index.html, chip-art.js, table-scene.js and the status/log from main; the four runtime blobs checked (with sw.js) match main. Pages run 50526938307 succeeded. Live build 07a573346e05. Public bytes not fetched (proxy blocks github.io). The iPhone app fixes (GameServer, UI test, DEBUG log) ship with the next app build, not gh-pages. Claim released. Open: 2 of 13 simulator runs found no Menu after Take a seat; the next failure's tap/heartbeat log will say whether the tap was lost or the page hung. Next: Justin checks the world chips on his iPhone.

### HD-005 build notes

Owner Claude, branch claude/project-thread-wtx9g1 from main after PR 87. Justin asked (16:41Z) that each world's default chips match the world style. Files: chip-art.js, index.html, table-scene.js, status/log. Build f852d3935c77.

Four new chip collections drawn in chip-art.js and offered in Tables & Worlds: Everdawn leaf (laurel branches, birch rings; Grove), Sea glass (wave lines, bubbles; Ocean), Molten basalt (glowing cracks; Volcanic), Holly & snow (holly, berries, snowflakes; Lodge). The Grove, Ocean, Volcanic and Lodge presets now pick them; Casino keeps Gilded and Astral keeps Obsidian. One-time migration (look.worldChips): a saved look still on that world's old default (Grove/Volcanic/Lodge gilded, Ocean ceramic) moves to the new set; any other chosen collection is kept. Not club items, so never locked. No new asset files, so sw.js unchanged.

Ocean table fix: since HD-004 the Ocean table, rail and chips rendered black in Chromium software GL (main 14522a6 too; HD-003 base was fine). Cause: the bump-mapped seabed disk gave a NaN normal in the reflection cube capture, and the blurred NaN turned every reflection black. A guard in three's normal_fragment_maps chunk falls back to the unbumped normal when the bumped one is not finite. Whether real iPhones showed it is unknown.

iPhone startup failure (Justin, 17:14Z: find and fix it): the simulator job failed about 1 run in 4 in two ways. Startup diagnostics (DEBUG-only page log, server log) showed (1) the local game server closed every connection after 15 s, even one WebKit had opened but not yet written its request on a busy simulator, and even a large file still being sent; in failing runs the page arrived about 44 s late or never ("Frame load interrupted"), or a cut-off script left the table up without the home screen; (2) after Take a seat the first 3D table keeps the simulator's web process busy for 20-30 s, longer than the UI test's 10 s wait for Menu. Fix: the server now closes only a connection with no complete request after 90 s and lets responses finish; the UI test waits 60 s for Menu and 30 s for the $25 chip. Third cause, caught at 17:41Z by the same page log on a559492: chip-art.js grain() threw from canvas createPattern (WebKit refuses patterns when canvas memory runs short) inside the startup applyLook(), which stopped start-up before the home screen; this matches the earlier "table without home" failures. Grain is now skipped when the pattern fails, and a failed startup look no longer stops the home screen (reproduced in Chromium by making createPattern throw: home hidden before, shown after). Build 07a573346e05. Seven simulator runs after the fixes: home screen shown in all seven, five full passes; both failures were UI test waits during the first software-rendered 3D table (one over 60 s), so the Settings wait is 30 s and the Menu wait 180 s. One more run then found no Menu even after 180 s, with no page update after the tap; the DEBUG page log now records taps and a 15 s heartbeat to tell a lost tap from a hung page. Final tally across 13 runs on the fixes: home screen in all 13, 11 full passes, 2 "no Menu after Take a seat" failures (cause still open; all three runs on c6cce76 passed, so no tap log yet). Every PR 88 CI job passed on c6cce76 (Chips classic desktop passed on one re-run after a control-clipped count with no runtime change).

Tests (cloud Chromium): Node 91/91, test_club + test_offline 7/7; phone renders of all six worlds plus migrated Grove/Volcanic/Lodge (gilded) and Ocean (ceramic) checked by eye. WebKit CI passed on PR 88. Not run: physical iPhone. Next: merge, publish.

## HD-004 — scanned table materials, world reflections, glow and sharper backdrop sides, published by Claude 2026-12-19T16:40Z

Justin said "Let's do all of it" (14:57Z); auto mode blocked the gh-pages push and Justin chose Publish now on the decision card (16:34Z). PR #86 merged as 14522a679609ee8023e21865c4254912c168b8b4 with every CI job passing (WebKit core passed on one re-run after test_daily test_broke_midnight_streak_reconnect_and_friends timed out waiting for Stand once; it passes in cloud Chromium on the branch and on main). gh-pages 0c3c164 overlays index.html, sw.js, table-scene.js, vendor/qc21-post.js, img/materials/table/, img/worlds/{grove,abyss,volcanic}-hd.webp, backdrop-hd.provenance.json and the status/log from main; runtime blobs match main. Pages run 50511829459 succeeded. Live build 24309750cf08. Public bytes not fetched (proxy blocks github.io). Claim released. Next: Justin checks the felt, reflections, glow and backdrops on his iPhone; real phone frame rates still unmeasured.

### HD-004 build notes

Owner Claude, branch claude/project-thread-wtx9g1 from main 23389ac. Justin asked what other big graphics improvements were possible (14:36Z), then said "Let's do all of it" (14:57Z). Files: table-scene.js, vendor/qc21-post.js (adds UnrealBloomPass), img/materials/table/ (14 CC0 Poly Haven WebP maps, README, sources.json), img/worlds/{grove,abyss,volcanic}-hd.webp (+backdrop-hd.provenance.json), sw.js (cache qc21-shell-v21-hd4), scripts/stamp_build.py, index.html, tests/test_offline.py, tests/test_cinematic_table.py, status/log. Build 24309750cf08 (stamp idempotent).

Changes: scanned felt (caban), velvet, linen, suede, leather and wood replace the 256 px noise textures; every world reflects its own scenery and sky (was Casino only); bloom glow on lava, candles, fire, sparks, fireflies and lamps (runs only where ambient occlusion runs, so not on software renderers); Grove, Ocean and Volcanic panoramas served at 2x (3548x1774) with the original as fallback. Tests (cloud Chromium): Node 91/91, test_offline 4/4, test_cinematic_table 24/25 then the failing panorama test fixed and 1/1. Software-renderer cost about +4% per frame plain, +10% with AO and bloom. Not run: WebKit, physical phones. Next: PR, CI, merge, publish.


## HD-003 — 3D add-ons: ambient occlusion and grown trees, published by Claude 2026-12-19T14:40Z

Justin said "Push live" (13:23Z). PR #82 merged as b65a42f3f8f43532615d147cc51cac0c5b6e1b34 (merged with BAR-001 main 9a7bc2f). gh-pages b3c489b overlays index.html, table-scene.js, sw.js, vendor/qc21-post.js, vendor/qc21-trees.js, vendor/ez-tree-LICENSE.txt and the status/log from main; the five runtime blobs match main. Pages run 50499377692 succeeded. Live build e2ec5e38fd1e. Public bytes not fetched (proxy blocks github.io). PR CI on the merged head: every job passed, including WebKit core, worlds and shared and build-and-launch, except Save reliability test_webgl_chat (same numbers as main, commented on the PR). Claim released. Next: Justin checks Grove trees, Lodge pines and ambient occlusion on his iPhone; real phone frame rates still unmeasured.

### HD-003 build notes


Owner Claude, branch claude/project-thread-wtx9g1 from main 2140ab8, build 13ed4b63c561. Justin said "Add the plugins" (04:54Z). N8AO ambient occlusion (CC0, vendor/qc21-post.js; half resolution on phones, off on software GL) and EZ-Tree trees (MIT, vendor/qc21-trees.js, its unlicensed images left out): six trees and nine bushes in the Grove, 36 snowy 3D pines outside the Lodge windows, CC0 bark. KTX2 measured and not added (sharpness or about 7x download per backdrop). Tests: Node 87/87, test_offline 4/4, test_cinematic_table 20/21 under load with the failing dealer peek test passing alone here and on main. Not run: WebKit, physical devices, real phone frame rates. HD-002's post-merge WebKit core job passed (28 min). PR #82: WebKit worlds panorama test samples the globe with AO off. Justin said "Push live" (13:23Z); merged with BAR-001 main 9a7bc2f, build e2ec5e38fd1e, Node 91/91 and offline+cinematic 25/25 in Chromium. Next: CI, merge, publish.

## BAR-001 — photoreal Grand Casino bar with a walking bartender, published by Claude 2026-12-19T13:20Z

Justin chose Publish now (decision card 13:16Z) after auto mode blocked the gh-pages push. PR #83 merged as f5697a617f0cf0dc0f5d01d438486b1177fc2e3f with all 45 CI jobs passing (WebKit core, shared, worlds, Save reliability, chips, 2D and build-and-launch). gh-pages 833bda3 overlays index.html, table-scene.js, casino-room.js, sw.js, img/worlds/casino-back-bar-v1.webp, casino-bartender-v1.mp4, casino-bar.provenance.json and the status/log from main; the four runtime blobs match main. Pages run 50492011556 succeeded. Live build b901971f9520. Public bytes not fetched (proxy blocks github.io). Claim released. Next: Justin checks on his iPhone that the bartender plays after the first tap.

### BAR-001 build notes

Owner Claude, branch claude/project-thread-h433ke from main 2140ab8, build b901971f9520. Justin asked (04:53Z) to make the casino bar photorealistic with real-looking motion. Files: casino-room.js, table-scene.js, sw.js (cache v19-bar), scripts/stamp_build.py, img/worlds/casino-back-bar-v1.webp, img/worlds/casino-bartender-v1.mp4, img/worlds/casino-bar.provenance.json, tests/casino-bar.test.mjs, tests/test_offline.py, status/log. Photographic back bar (GPT Image 2.6 Sunburst, Real-ESRGAN 2x) with shader glints and candle flicker; Veo 3.1 bartender cut out with rembg and walking behind the counter every 28-52 s while the table is active; opal globe pendants; counter glow. Modelled cabinet kept as the fallback. Tests: Node 91/91, test_offline 4/4, test_cinematic_table 20/21 (dealer peek test is intermittent on unchanged main too) in Chromium. Not run: WebKit, iPhone. Next: PR, CI, merge, publish; Justin checks on his iPhone that the bartender plays.

## HD-002 — Casino window view and scanned outdoor ground, published by Claude 2026-12-19T04:50Z

Justin said "Push live" (04:28Z). PR #80 merged as cd82965b283ed651c1d2847f8205ffc90d9306ae. gh-pages 3d10260 overlays index.html, table-scene.js, sw.js, img/worlds/casino-exterior-v3.webp (+provenance), the nine img/materials/*.webp maps (+outdoor-sources.json, README) and the status/log from main; runtime blobs match main and no other runtime file differs. Pages run 50445291558 succeeded. Live build f4f3259cc0b4. Public bytes not fetched (proxy blocks github.io). PR CI: every job passed except WebKit (core), which was cancelled at the 30-minute job limit with 76 ok, 2 FAIL (test_side_bet_wins_settle_after_the_main_hand_busts, test_natural_announces_player_and_pays_three_to_two) and 1 ERROR (test_daily_shoe); the run was about 35% slower in every test than main c4a1b76 (22 min, all passed), and both failing tests pass in cloud Chromium. Follow-up: check the post-merge WebKit core job; if it is slow again, measure page start-up cost of the larger Casino window texture in WebKit. Claim released. Next: Justin checks the worlds on his iPhone/iPad; prototype N8AO ambient occlusion and EZ-Tree trees with before/after and phone frame rates.

### HD-002 build notes


Owner Claude, branch claude/project-thread-wtx9g1 from main c4a1b76. Justin said Yes (03:39Z) to the two look-and-feel items found after HD-001: the soft Casino window city view and the plain procedural ground and trunks in the outdoor worlds. Files: table-scene.js, img/materials/ (nine CC0 Poly Haven maps as WebP plus outdoor-sources.json and README), img/worlds/casino-exterior-v3.webp (in progress), sw.js (cache v18-hd2), scripts/stamp_build.py, tests/test_offline.py, status/log.

Changes: Grove ground uses Brown Mud Leaves 01, Volcanic ground uses Rock Ground, Grove trunks, forks and roots use Bark Brown 02 (all Rob Tuytel, CC0, served as WebP, 3,060,180 bytes for nine maps), with a broad grey mottle at terrain scale to hide the 4 m repeat. Maps load only in their world and keep the old procedural surface until decoded. Lodge already used scanned wood floor and stone, so it is unchanged. Casino window view is casino-exterior-v3.webp: v2 upscaled 4x with Real-ESRGAN x4plus, reduced to 3548x1774 and tone matched (mean RGB within 1 level). Build f4f3259cc0b4.

Tests (Chromium in the cloud): Node 87/87, test_offline 4/4, test_cinematic_table 21/21 (on 198372b, before the window image). Before/after laptop renders of Grove, Volcanic and Casino checked. Not run: WebKit, physical devices. Next: PR, CI, merge, publish.


## HD-001 — sharper 3D worlds, published by Claude 2026-12-19T02:40Z

Justin chose Publish now (decision card 02:34Z). PR #78 merged as 35c834b9837b276d7b467a524ef647be35ca6e22. gh-pages a4e2109bd816ea03966d105d7bb3e365159ce62b overlays index.html, table-scene.js, sw.js, img/worlds/{grove,abyss,volcanic}-front.webp and the status/log from main; the three runtime blobs match main. Pages run 50432468800 succeeded. Live build 751eb1790741. Public bytes not fetched (proxy blocks github.io). PR CI: 44 of 46 passed; Save reliability test_webgl_chat fails with the same numbers on main c71964f; WebKit shared test_no_coach_hints_at_a_shared_table failed twice (turn race, also failed in run 50409470057 before this PR; passed on head c84db1d). Claim released. Next: Justin checks Grove/Abyss/Volcanic on his iPhone and iPad; casino window upscale and CC0 ground/bark/rock materials are the next graphics steps.

### HD-001 build notes

Owner Claude, branch claude/project-thread-wtx9g1 from main c71964f, build eaca4242a517. Justin asked what is next to make all graphics top quality and HD, then said keep working. Files: table-scene.js, img/worlds/{grove,abyss,volcanic}-front.webp, sw.js (cache v17-hd), scripts/stamp_build.py, status/log.

Measured on main: the Grove, Abyss and Volcanic backdrops are 1774x887 panoramas (about 5 pixels per degree) shown several times enlarged, so they look blocky on phones and laptops; phones already render at about native density (390x844 at 2.92 of 3); touch tablets were held to the phone budget (iPad Pro at about 1.4x instead of 2x); desktop sun shadows used a 1024 map.

Files also: img/worlds/abyss-front.webp, scripts/check_hd_backdrop.py, tests/README.md.

Changes: a sharp front backdrop (the 144 degrees around the dealer, rows 133-710) upscaled 4x with Real-ESRGAN x4plus (BSD-3, run locally) and tone-matched to the original, drawn on a partial sphere just inside the globe with faded edges and the same animated water/glint/lava shader (plateRect maps its UVs back to the panorama); touch tablets get a 5.6M pixel budget; non-touch shadow map 2048. Casino window city view upscale still running (not in this build).

Update 01:35Z: software renderers keep the 1024 shadow map (CI chip deadline follow-up); build 751eb1790741; test_cinematic_table 21/21 and classic desktop chip check 529 checks pass in Chromium.

Tests: Node 87/87; check_hd_backdrop 6/6 (three worlds, phone and laptop; alignment difference under 1/255, detail gain 1.07-1.21); panorama orientation test 1/1 in Chromium. Not run: WebKit, physical devices. Next: PR, CI, merge, publish.


## POLISH-001 — speed, battery and recovery, published by Claude 2026-12-19T00:30Z

Justin chose Publish now (decision card 00:27Z). PR #76 merged as d2125cac247115ddf206360f940f3d806c307544; all 46 PR CI jobs passed, including WebKit core, shared, worlds and build-and-launch. gh-pages ffe2400dcc4ddc5431a537063d9bf6791fe0c84d overlays index.html, table-scene.js and the status/log from main; both runtime blobs match main and no other runtime file differs. Pages run 50418146503 succeeded. Live build 8cb65640cce7. Public bytes not fetched (proxy blocks github.io). Claim released. Next: Justin checks battery on his iPhone; session-handoff double-passive and rotated Maker projection still need instrumented WebKit runs.

### POLISH-001 build notes

Owner Claude, branch claude/project-thread-eim34k from main 168bb0e. Justin chose the Polish release (decision card in the Club thread). Build 8cb65640cce7. Files: index.html, table-scene.js, tests/test_shared_rounds.py, tests/test_viewport.py, tests/world-motion.test.mjs.

1. Host reload no longer replays the shoe (Codex review lead #1, reproduced on main 168bb0e): shared hands never save the table, so a host who reloaded went back to the solo snapshot from before hosting and was dealt the same cards the table had already seen. Starting to host now marks that saved table `hosted:1`; restoring a marked table starts a fresh shoe (wallet, bets and bankroll kept) and says so. Leaving the table as host saves the continued shoe. test_shared_payout_survives_reload_at_receipt now checks this; on unchanged main it fails with the identical shoe.
2. Battery: living 3D worlds keep about 24 frames a second while someone plays, drop to about 10 after 45 s with no touch, key or game step, and hold still after 3 minutes until the next touch. Cloud Chromium 390x844: 13 frames in 4 s active, 0 idle, 7 in 2 s after a tap. QC21Scene.ambient reports and sets the timings for tests.
3. WebKit core test_viewport dealer tray failure (on main since about 18:30Z): the Stand wait timed out while full-motion dealing was still painting through the CI software renderer (4 cards took 5.7 s in cloud Chromium, default wait 5 s). Wait raised to 20 s; the tray/label assertions are unchanged.

Tests: Node 87/87; test_shared_rounds reload test 1/1 in Chromium. Not fixed, need instrumented WebKit runs: session-handoff double-passive, rotated Maker projection. Not done: physical iPhone battery measurement. Next: PR, CI, merge, publish.


## CLUB-001 — Club levels published by Claude, 2026-12-18T23:25Z

PR #74 merged as 2f620b1a3a6edfd63489aa7eb036ae59e49c8ff1. gh-pages 1d9194e736ffb2b82d28b6a8ab504292f6e632aa overlays index.html, club.js, chip-art.js, table-scene.js, sw.js, 6 card backs, img/club/ and the status/log from main; every runtime file checked matches main. Pages run 50409267575 succeeded. Live build 65910bc8c814. Public bytes not fetched (proxy blocks github.io). PR CI: all jobs passed except WebKit core test_viewport dealer tray, which fails on main too; test_club passed 3/3 in WebKit there. Claim released. Next: Justin checks the Club on his iPhone; weekly challenges are the remaining part of the rewards rethink.

### CLUB-001 build notes

Owner Claude, branch claude/project-thread-07ivsc from main 91de479. Justin chose Club levels as the second part of the rewards rethink. Build 65910bc8c814. Never-ending Club level (club.js, saved as profile.club) earned from finished rounds and real Training progress, unlocking 22 new items to level 40: 8 avatar frames, 6 card backs and 4 Training dealers (images by GPT Image 2.6 Sunburst, 10/10 accepted), two four-colour card faces and two chip collections (Art deco, Mother of pearl). Home Club button with progress ring; Club sheet; locks in Tables & Worlds; frames at shared tables. No effect on wagers, payouts or bankroll. Files: club.js, index.html, chip-art.js, table-scene.js, sw.js, scripts/stamp_build.py, scripts/run_browser_tests.py, cards/back-*.webp, img/club/, ios project, workflows, tests. Tests: test_club 3/3, Training 33/33, Daily 8/8, Journey 7/7, home 1/1, offline 4/4, Node 81/81 (Chromium in the cloud). Gemini 4 Neon review: 3 findings, 3 fixed. Not run: WebKit, iPhone, shared-table suites. Next: PR, merge, publish to gh-pages, Justin checks on his iPhone.


## DAILY-001 — Daily Challenge published by Claude, 2026-12-18T22:10Z

Justin said "Make it live" (22:00Z). PR #72 merged as 2d6341d00e84809d0e062f5ff3bdc2e4d711bb21. Worker deployed from Justin's laptop at main 2d6341d: version b6f9d30f-5c21-4f55-ae0e-105c8120c7f9 (DAILY durable object, RATE_DAILY 30/60 s). Live checks: GET / 200, POST /session 200, GET /daily/board 200 with a code, 401 without a token. No live score submitted (it would stay on the public board). gh-pages 9f9041c7cf4f116f31a8a8d2a55aaf5a5117444c overlays index.html, daily.js, sw.js and the status/log from main; Pages run 50397541337 succeeded. Live build 4f8a4061c6bb. Public bytes not fetched (proxy blocks github.io). PR CI: WebKit core test_viewport dealer tray fails as on main; build-and-launch failed once on an empty simulator accessibility tree (also failed on main ef599a6) and was re-run. Claim released. Next: Justin plays today's challenge on his iPhone; weekly challenges and Club levels are later releases.

### DAILY-001 build notes (claimed 2026-12-18T19:40Z

Owner Claude (implementation by Codex Astra 6.3 on Justin's laptop), branch claude/project-thread-u68ghy from main e59438d. Justin chose this as the first part of the rewards rethink (decision card 19:23Z). Spec: [docs/DAILY_CHALLENGE_SPEC.md](docs/DAILY_CHALLENGE_SPEC.md): same shuffle and $1,000 for everyone, 20 hands, rankings for everyone and friends through the Worker (server replays every score with the shared daily.js engine), share text, streak with one free miss a week, real bankroll untouched. Intended files: daily.js, index.html, sw.js, scripts/stamp_build.py, ios resources, worker/, tests. Weekly challenges and Club levels are later releases. Build and laptop tests done 2026-12-18T21:18Z on branch codex/daily-challenge (from b80acc5), build 0b78baaea970; details in docs/WORK_LOG.md. Not merged, Worker not deployed, not published. Next: review the open points in the log, PR and CI, deploy the Worker (migration v2) before publishing the page, publish, then check on a physical iPhone.


Update 21:55Z: Codex built it (21f9e74); Claude fixed three review findings (server-keyed friend codes, expired unfinished challenges, 120-day result cap) and the duplicate result-sheet button. Build 4f8a4061c6bb. test_daily 8/8, test_session_safety 13/13 (Chromium), Node 79/79, Worker 9/9. Rankings need the Worker deployed (migration v2, Daily class, RATE_DAILY) before gh-pages is published.
## TRAINING-R3/R4 — published by Claude, 2026-12-18T19:10Z

PR #70 merged as 45bf5bbfa21b236369f2646b6cfdec508477608d. gh-pages d625900cd7e3117f17e8f67c9032ae176f1cea39 overlays index.html, PROJECT_STATUS.md and docs/WORK_LOG.md from main; index.html was the only runtime file differing from gh-pages. Pages run 50366568710 started. Live build 68f70ae790c5. Public bytes not fetched (proxy blocks github.io). PR CI: everything passed except WebKit core test_viewport dealer tray, which fails on main too (commented on PR 70). All four training releases are now live. Claim released. Next: Justin tries it on his iPhone.

### TRAINING-R3/R4 build notes (claimed 17:15Z from ef599a6)

Releases 3 and 4 of 4, shipped together in one PR to save a CI cycle. Written by Codex (Astra 6.3) on Justin's laptop (branches codex/training-r3 e2b4db8 and codex/training-r4 11972d9, Codex weekly usage 10% to 12%); reviewed by Claude. Build 68f70ae790c5.

R3: "Watch a full hand" card at the top of the lessons (a win, then a player bust that loses although the dealer busts; dealer draws per the table's soft 17 rule). Coached practice shoe inside the Training room (table's decks and rules, corrects each play with the book and Hi-Lo play, count check every 5 hands, optional high-count shoes with 3 low cards removed per deck); never touches bankroll, stats, history or the live table. Full shoe test: 60 hands without feedback, pass at 95% strategy and 90% count, dated Ready badge (P.train.testPassed); bet size scored but not part of the pass. Lessons ask first and explain in the answer; each lesson ends with a 3-question check, all right marks it Mastered (P.train.mastered) separate from Done. Lessons always wait for Next, also in Speed.

R4: seven tabs become four (Learn, Practice, Chart, Counting) with old tab names mapped; "Decks left by eye" drill on the Counting tab (P.train.de); hand flashcards show the real cards (ids unchanged); at 1100 px and wider the strategy drill and practice shoe show the chart beside the hand, the asked row blank until answered; "New practice session" needs a second tap; the 60-hand test's count check shows a discard tray instead of the exact decks left.

Tests: test_training 33/33 in Chromium (cloud) and Chromium plus WebKit (laptop); test_session_safety 13/13 WebKit, Journey 7/7 both engines (one Journey and one session test failed once on the busy laptop, then passed 3/3 alone and in a full rerun); Node tests pass; run_browser_tests.py --check validates 145. Phone and 1280x800 screenshots checked by Claude. Not done: physical iPhone/iPad. Next: PR CI, merge, publish.

## TRAINING-R2 — published by Claude, 2026-12-18T18:30Z

PR #69 merged as ef599a63cfc53f8fa1404478ebe014fc6e6b8e88. gh-pages fef89a1bd423c2392a4ed623ef59a28ae135ce99 overlays index.html, sw.js, img/train/lesson1-6.webp, PROJECT_STATUS.md and docs/WORK_LOG.md from main. Live build a7cb80df7f76. Public bytes not fetched (proxy blocks github.io). PR CI: WebKit core test_viewport dealer tray fails as on main; build-and-launch and WebKit shared passed on one re-run (first: native Take a seat window; shared hit the 30-minute job limit). Claim released.

Release 2 of 4 (Justin's 15:19Z request: build and publish all four). Build a7cb80df7f76. Lesson list and each lesson's first step show a cover picture (img/train/lesson1-6.webp, 960x540, made with Perplexity GPT Image 2.6 Sunburst, card ranks and pips checked by Claude). Lesson steps now carry pictures drawn from the game's own cards: soft Ace (A+6 then a 9), doubling (bet doubles, exactly one card), splitting (one pair becomes two hands, same bet again), dealer bust chance by upcard computed for the current table's soft 17 rule (H17 36/38/40/42/44/26/24/23/23/20%, S17 Ace 17%), Hi-Lo groups, and a card-by-card running total revealed after the count questions. A missed Strategy question shows the whole chart row with the dealer's card outlined. New images added to sw.js (cache qc21-shell-v14-train) and the build fingerprints; img/ is already a native folder reference. Files: index.html, sw.js, scripts/stamp_build.py, img/train/, tests/test_training.py. Tests: test_training 12/12 in Chromium, Node tests pass, browser inventory 124. Phone screenshots checked at 390x844. Next: PR, merge, publish, then Release 3 (guided hand, coached shoe, test-out).

## TRAINING-R1 — published by Claude, 2026-12-18T17:10Z

PR #68 merged as 01851e781843a7cd950b9cb51e922576acb1cff1. gh-pages a0e6bb49811df03068e10ad96bca06e050087216 overlays index.html, PROJECT_STATUS.md and docs/WORK_LOG.md from main; no runtime asset missing from gh-pages. Pages run 50345970769 succeeded. Live build bc34390706ec. Public bytes not fetched (proxy blocks github.io). Gemini 4 Neon review of the R1 diff found no bugs. PR CI at merge: Save reliability (chromium) test_webgl_chat fails with the same numbers on main 9052eb7; seven chip and 2D jobs were still running. Claim released.

### TRAINING-R1 build notes (claimed 2026-12-18T15:20Z from 9052eb7)

Justin asked (15:19Z) to build all four review releases without per-release approval and publish each after tests. Release 1 build bc34390706ec: workout score capped at questions answered and always 20 unique questions; chart mastery stored per rule set (H17/S17 × DAS/NDAS) with old progress migrated; flashcards remember the answer they were learned with; realistic running counts in true-count questions; Enter/Space no longer override a focused button; Plan step 4 credits the two-card speed round and step 7 gets a Flashcards button; bet ramp starts at the table's break-even count everywhere, including the dealer count check at the table; Training opens from home without resuming a saved hand; content fixes (hard 8, never-split pairs, 16 vs 10); aria-live feedback and card labels; Start Lesson 1 card for new players; Learn/Speed switch (flashcards never auto-advance); bigger phone cards and 44 px fill-in squares. Files: index.html, tests/test_training.py, scripts/run_browser_tests.py, tests/README.md. Codex (Astra 6.3) wrote it on Justin's laptop; Claude reviewed and changed two things (table count check ramp, no flashcard auto-advance). Tests: 9/9 test_training in Chromium here and in Chromium and WebKit on the laptop, Node tests pass, browser inventory 121 validated. Next: merge, publish, then Release 2 (teaching pictures).

## TRAINING-REVIEW — review delivered by Claude, 2026-12-18T15:00Z, no code changed

Read-only review of the Training room on main 9052eb7 at Justin's request. Review doc: https://claude.ai/artifact/4FCpkKF21pop3v11i7ENfc. Found confirmed scoring/progress defects (workout 21 of 20, mastery not keyed to table rules, impossible true-count questions, repeated flashcards, Enter overriding focus, Plan steps 4 and 7) plus a four-release improvement plan (fixes and clear start; teaching pictures; guided hand and coached practice shoe; tab consolidation). Details in the work log. Nothing claimed yet; next action is Justin choosing which release to build.

## SETTINGS-001 — published by Claude, claude/project-thread-7ge7dl from ee02ce5, claimed 2026-12-18T13:05Z, updated 2026-12-18T14:30Z

Published 2026-12-18T14:26Z on Justin's approval (decision card 14:22Z). PR #66 merged as c9ee4c23fdc21406c577c7aa568c8806f7a728c9. gh-pages 61842265f05d9fb92026e241943b73a5f4cb721e checks out index.html, journey.js, journey-ui.js and the status/log from main; no runtime asset is missing from gh-pages. Pages run 50314562076 succeeded. Live build 81f919b13815. Public bytes not fetched (proxy blocks github.io). PR CI at merge: WebKit phone-designs first-hand badge capture and Chromium after-hit takeover match known intermittent failures on unchanged main; the iPhone UI test timing fix (a2ebf24) was still running. Justin to check on his iPhone. Claim released.

Justin asked for a cleaner, more logical Settings page and asked whether Sound, Dealer voice and ambience all need to exist. Build 58df5fc14ee8 (index.html, tests/room.test.cjs, tests/test_sound.py). Settings now has five headed groups: Sound, Playing, Coaching and practice, Privacy, Table and bankroll. Sound is the master switch; Dealer voice (Off / Jessica / Roger) and the background casino crowd (was "Table ambience") sit under it and hide when Sound is off. The separate Dealer voice switch and Hear dealer button are gone; Test sound now also plays the dealer when the voice is on. Short titles with one-line explanations replace the long labels. A Casino Maker button points to table look and rules. Saved settings keys and defaults are unchanged (dealerVoice/dealerName kept; hand sharing still on by default).

74 Node tests pass. Chromium stand-in: sound, home lounge, round collection, offline 12/12 and now playing 1/1; iOS bridge 2 and coach-shared 2 errors fail identically on unchanged main ee02ce5 before reaching Settings. Phone and desktop screenshots checked. WebKit and physical iPhone untested. Not published: waiting for Justin to approve the layout.

Added on the same branch (build 81f919b13815): a home card under Play with friends shows the current world's preview, name and a Change button (Justin asked to make table and world changes stand out). Justin chose to rename Casino Maker to "Tables & Worlds" (decision card 13:51Z); every player-facing label is renamed, internal ids keep the maker/studio names. Settings inputs now have short accessible names so the iOS UI test's "Sound" and "Casino crowd in the background" lookups work; the native UI test now expects the crowd switch to hide when sound is off, and waits for menu buttons before tapping them (14:15Z).

## HOTFIX-HOME-ART — published by Claude, 2026-12-18T13:04Z

Justin's iPhone home screen showed an empty lounge area. Cause: the WORLD-004 publish commit bee21ee on gh-pages deleted img/terrace-tall.webp and img/terrace-wide.webp, which the home lounge CSS and the sw.js precache list use (main still had them). gh-pages 9da7d28a6d5ea86885dfcc82f43f016d278d0fed restores both files from main byte for byte; Pages run 50300923722 succeeded. No other runtime file differs between main and gh-pages. Public bytes not fetched (proxy blocks github.io). Lesson: publish by checking out changed files from main, never by syncing a tree that lacks assets.

## REVIEW-001 — published by Claude, claude/project-thread-n48h9w from b0c94b3, claimed 2026-12-18T05:40Z, updated 2026-12-18T06:16Z

Published 2026-12-18T06:20Z. PR #63 merged as b0dd440e590e98b545879330da7a8197a101b69e (tree identical to the tested branch). gh-pages 27f64ea3336e3df5594988efd2a89f6ad2f3ea82 overlays the 11 changed web files; index.html, table-scene.js and sw.js blobs match main. Pages run 50238682240 succeeded and the github-pages deployment records 27f64ea at 06:18:51Z. Public bytes not fetched: the cloud proxy blocks github.io. Justin to confirm Settings shows 15f430a854f5 and re-add the home-screen shortcut for the new icon. Claim released.

Whole-game review requested by Justin (graphics, 3D and 2D worlds, animation, play, avatars), including today's TABLE-002 through WORLD-005 work, plus a new home-screen icon. Outside reviews: Grok 4.7 screenshot critique (15 points, 4 accepted), Codex Astra 6.3 read-only code review of b0c94b3 (16 findings, 5 fixed, 1 rejected, 10 left as follow-ups). Build 15f430a854f5.

Changes: 3D wallet chips stay above the footer and rail labels during a hand (tuck 0.5, draw 1.05, fit floor at the footer top); empty side-bet circles are skipped during portrait hands so they no longer clip at the screen edge; won and lost side-bet captions are tinted green and rose; 2D cards grow on tall screens (cap up to 150 px from 96); avatar reactions show as a small badge beside the face instead of replacing it; new gold chip app icon (icons ?v=3, sw cache v13, iOS AppIcon). Game fixes: a guest's Ready clears when their bets change after Ready, Reset bankroll is refused at a shared table, settled insurance no longer shows in the wager readout, the EZ Bust offer follows the player's own setting at shared tables, and the 21 call respects the totals setting.

Hand focus check passed on five sizes (phone card growth 1.34, small phone 1.28, landscape 1.10, tablet 1.50, desktop 1.46). 74 Node tests pass. Chromium stand-in browser tests: table chat 4/4, shared rounds 10/10, cinematic 3D 21/21, TriLux 2/2; table 12/13 and multiplayer relay 3/6, where all four errors (a home-screen click timeout in a second browser context) fail identically on unchanged main b0c94b3 in this browser. WebKit not available here. Physical iPhone check of the icon and wallet pending.

Follow-ups not fixed (Codex leads, need reproduction): hosted shoe can rewind after host reload (#1), plus #6-#10 and #13-#16 recorded in the work log.

## WORLD-005 — published by Codex, fix/world-physics from 218cbca, claimed 2026-12-18T04:39Z, updated 2026-12-18T04:56Z

Verified live at 04:56Z. Pages run 50227913751 succeeded on e3ad610e92fbff548584722d1773209b403bcad9. Public root, index.html and versioned table-scene.js match 1da7b4af8ebb byte for byte after one transient 503 on the script. Claim released. Next review remaining CI and physical iPhone performance.

PR #62 implementation d4ee4dd3fcad2e2888659a138cbf84aef4aee774 merged as c7ab1975eb1ee1418233a628b8e13ec703aee88c. All six desktop samples and phone motion toggle checks plus a dealt hand passed on 598de66c6de5. Rechecked final Lodge build 1da7b4af8ebb in phone Chromium with motion toggling and a dealt hand. Merged tree matches tested files. Published over gh-pages bee21ee9f28ee2d968640f4de7bd0375f1d631fb.

Following 03af96928a461ca9e9039201be6a232316aed4a6 on PR #62, build 1da7b4af8ebb replaces the warped fireplace texture with three overlapping procedural flame layers, six split logs with emissive cracks, 104 coals and rising sparks. Added a swimming ray with flexible wings and tail, fish fins and varied strokes, slow pine movement, cloud drift, moving mist, molten surface breakup and shaped candle flames.

Passed 74 Node tests, WebGL2 direction checks and close-up hearth renders. Checked ray, Lodge and changing rooms in Chromium on 598de66c6de5. Final fire placement and fade adjusted after close inspection.

Build ae389862fbb9 from 218cbca0e1f9681681c263c725e91d41f057d84f. Snow falls from above the Lodge roof with varied speeds, sizes and light crosswind. Independent phase and speed for drifting particles. Fish follow the tangent to each path. Meteor heads travel steadily while their trails change length.

Passed syntax, stable stamp and 73 Node tests. Browser inventory validated (112 tests discovered). New WebGL2 transform feedback regression reproduced 2023 upward snow samples on 1768da9cd5a7. Corrected renderer measured 2040 falling, zero rising and eight faded resets. Sparks and bubbles rise, fireflies drift both ways. Sampled six desktop worlds at two times on 11249c6c703a with an injected clock and rechecked Lodge after final tuning. Strongest window flake displacement was seven pixels down in 250 ms. Phone motion checks and a dealt hand passed on ae389862fbb9 before the additional realism pass. Physical iOS and full CI outstanding.

## WORLD-004 — published by Codex, feature/living-worlds from b6ea021, claimed 2026-12-18T04:24Z, updated 2026-12-18T04:35Z

Verified live at 04:35Z. Pages run 50225378747 succeeded on bee21ee9f28ee2d968640f4de7bd0375f1d631fb. Public root, index.html and versioned table-scene.js match 1768da9cd5a7 byte for byte. Final phone Chromium --motion checks passed across all six rooms in two sessions. Claim released. Next review remaining CI and check battery usage and animation smoothness on physical iOS.

PR #61 implementation cfc2c2518a6a7a458e6f5a2b91d16c6a6c84a97a merged as b9ce6ff94e3ecdacd58ae908634206f5a4e4772a. Tree matches tested files. Casino motion toggle and dealt hand with wallet passed on a fresh phone session on 1768da9cd5a7. Final desktop sampled meteor, waterfall and Casino without shader errors. Published over gh-pages 396b2b36b83ce3d895853be1720d466bb5434e20.

Build 1768da9cd5a7 on feature/living-worlds from b6ea021abfa40dd85cd860c45e838382a697315f. Instanced swimming schools, bubbles, waterfall currents and mist, fireflies, a rotating planet and intermittent meteors, rising sparks, glowing lava, snow, hearth, candle flames and moving city lights. The active room has one capped clock. Visibility, preview and reduced motion pause it. Ambient renders bypass gameplay synchronization.

Passed syntax, stable stamp, 73 Node tests and browser inventory (112 discovered). Checked six desktop Chromium scenes at two clock positions with a local time override on 1f3ccdd0eab3. Rechecked the brighter meteor and waterfall flow after tuning. Phone motion toggle checks passed for five worlds before a local page reload during the Casino check. Physical iOS and full browser suite outstanding.

## TABLE-003 — published by Codex, feature/table-forms from a0376fe, claimed 2026-12-18T04:09Z, updated 2026-12-18T04:21Z

Build 5d24443273fd verified live at 04:21Z. gh-pages 396b2b36b83ce3d895853be1720d466bb5434e20 deployed successfully in run 50223725412. Public root, index.html and versioned table-scene.js match the tested files byte for byte. Claim released. Follow up on remaining CI and physical iPhone play testing.

PR #60 implementation a3247fa90e25df5f8d1e843d042d5131a1b65705 merged as 96f2df15d64460e7d82c02c9de575321f8a0d29d. Tree matches tested files. Ocean tablet Chromium render passed. Published 5d24443273fd over gh-pages 8abeaf8cc1feb967e7bc20d748f95ef7f8464559.

Build 5d24443273fd on feature/table-forms from a0376fecd98167711f26b0d95ae2da3f86816d5a. Six tabletop meshes with matching rails, aprons, lighting and bases. Casino twin pedestals, orbital V-frame, Grove roots, ocean fluted column, volcanic basalt cluster and Lodge trestles. Maker preview follows the contour. Wager positions and game rules unchanged.

Passed syntax, stable stamp, 71 Node tests and browser inventory (112 discovered). Chromium SwiftShader rendered all six at desktop and phone sizes on a73df11c3eb0 and dealt on phone. After tapering Grove root tips, rechecked low angles, phone Grove and a dealt hand on 5d24443273fd. Physical iOS and full browser suite outstanding.

## TABLE-002 — published by Codex, feature/world-craft, from 5e3d5c9, claimed 2026-12-18T03:54Z, updated 04:06Z

TABLE-002 build 78582e95f66c on feature/world-craft from 5e3d5c9. Four reusable instanced batches dress the rails. Illustrated felt, world titles and six wager treatments preserve chip and card positions, hit areas and Maker finishes. No rule, save, 2D or camera changes.

70 Node tests, syntax, stamp, browser inventory and Chromium SwiftShader checks passed. Inspected all six phone and desktop table captures. Desktop compared distinct central ink alpha masks. After a final fade behind the Astral Station name, reran its phone betting view and hand with card and wallet anchors. Existing close camera crops empty outer spots and the action bar partly covers the inactive chip row. Physical phone and WebKit untested. PR #59 28622c8 merged as f026aa2. Pages run 50221807880 succeeded for gh-pages 8abeaf8. At 04:06Z the live root, index.html and versioned table-scene.js matched build 78582e95f66c byte for byte. Released claim. Broader PR workflows still running. Physical device checks pending. Recorded Justin’s standing GitHub and publication approval for requested Queen City 21 updates in AGENTS.md.

## HOME-001 — published by Codex on feature/home-lounge from 053db54, claimed and updated 2026-12-18T03:27Z

HOME-001 build b2b85406239f from 053db54 on feature/home-lounge. New wide and portrait riverfront artwork in img (already copied by native folder reference), offline shell and build stamp. Home Settings opens in place. Bankroll expands to show the latest session and remaining allowance. Speed and coaching stay in Settings. Added six people and six comic choices to the original animals.

70 Node checks passed. Chromium verified five home sizes, Settings save and return, all 18 options with selection persistence, and three-player chat and reaction delivery via simulated relay. Build marker passed. No physical device test. PR #58 5e7b384 merged as 30d0789. Pages run 50217064155 succeeded for 65aded3. At 03:27Z both public entry points matched b2b85406239f (SHA-256 bbb43fb55b4d23a13d1c4165f7c33b473d84c725352707280eacafcbc04f469b), and sw.js and both terrace images matched byte for byte. Test registration corrected in 613a943. Full CI and physical iPhone checks pending. Feature claim released. Registered the new home test in the core group after PR CI reported a missing assignment. All 112 browser tests accounted for by --check. Full CI pending.


## SOCIAL-001 — published

PR #57 bf84b24 merged as 0f99329. Pages run 50214733376 succeeded for gh-pages 4925dfb. Both public URLs matched build bc400385dbdb at 03:11Z, SHA-256 14a7c8624703fd0de2c62530e5037ea3f18d3553896475d08921dc93f1ea1185. Shared avatars, chat reactions and named turn highlights are live. Claim released.

Local checks passed on Chromium with a simulated relay including a mixed 2D/WebGL hand, three-player reactions, WebGL chat and five layouts. 70 Node tests passed. Physical iPhone untested. PR workflows still running at verification. Desktop cinematic gilded chip job 154867337850 failed installing browsers. Check final CI and retry infrastructure failures when available. Accounts last.

## AUDIO-003 — dealer personalities and casino floor

AUDIO-003 build d688fdac2693 published. PR #56 ae98781 merged as 5a43cf8. Pages run 50201074534 succeeded for gh-pages ded740c. Live root and index.html matched the tested SHA-256 ce7911dc49e6f5df40376f3e65cb9e6101238ccac70d9e877e183703e17e007d. The live sw.js, floor-v1.mp3, jessica-reactions-v1.mp3 and roger-reactions-v1.mp3 also matched byte for byte. Local checks passed (70 Node, 7 WebKit, Chromium Original 2D and six WebGL rooms). PR CI still in progress at release. Physical iPhone listening pending. Feature claim released.

**Next:** Check CI and listen on a physical iPhone. Accounts last.

## STABILITY-002 (published)

PR #51 c467376 merged b4c0ded. Pages 50125774054 deployed 099720e and 50126118776 published documentation 2ae1114. Both public entry points verified twice. All 23 shared checks passed on rerun. Two chip captures passed only on the preceding revision with identical game and chip code. See work log.

## STABILITY-001 (published)

PR #50 merged 8079645. Pages run 50094656312 succeeded. Live root, index and versioned renderer and stylesheet matched the tested files.

## POLISH-001 — dealer, mobile rendering and atmosphere (published)

PR 49 merged cf64e1b, follow-ups 45c5abe and 4c9bfaf. Pages run 49984714069 passed. Live root, page and renderer matched at 05:35:01Z. WebKit verified dealer payout motion and balance. Follow up on previous panorama, rotated camera, shared coach, hidden badge and simulator OCR failures. Physical iPhone performance and listening checks pending. Accounts last.

## TABLE-001 — six world-specific tables (published)

Claimed 2026-12-16T12:28Z from ad3ebee. Scope table-scene.js, index.html, focused browser check, tests README, status and log. Preserve hand focus and custom finishes.
PR 48 merged as c901bd0. Pages run 49800862378 succeeded. Verified the public root, index.html and renderer at 12:52:43Z. Follow up on the camera Reset assertion in test_webgl_chat and chip and 2D reruns. Physical iPhone pending.

## CAMERA-004 — closer 3D framing during a hand (published)

Justin asked to publish at 04:14Z. PR 46 merged as dcaaf361; gh-pages a5797a8 overlays index.html, table-scene.js and the dated status/log. Pages run 49717094357 succeeded. The released table-scene.js matches main (SHA-256 45056036…) and index.html carries build 390eb7850695 with table-scene.js?v=45056036b19c6b66. The public site was not fetched directly (cloud proxy blocks github.io); physical iPhone check pending with Justin. Broader PR CI was still running at merge. CAMERA-004 ownership is released.

Owner Claude, branch `claude/project-thread-w93jds`, claimed 2026-12-16T03:40Z from main 0a11152. Intended files: table-scene.js, generated index.html stamp, scripts/check_hand_focus.py, two camera check scripts, tests/README.md, status and log. First item from the Dec 16 design review: 3D cards were too small while playing.

Candidate build 390eb7850695. Betting keeps the exact room view. Once cards are dealt the seated camera eases closer to the cards (520 ms, instant with reduced motion) and returns for betting. The close framing is reduced until every card, the main wager, every occupied side bet and all six wallet denominations stay in view; the inert wallet row draws in during the hand. Look, move, zoom and Reset work on top of the hand framing. `QC21Scene.handFocus=false` holds the room view.

Chromium SwiftShader results: player cards grow ×1.46 at 390×844, ×1.50 at 375×667, ×1.47 at 820×1180 and ×1.47 at 1440×900; ×1.07 in 844×390 landscape. With Lucky Lucky and TriLux staged on a phone there is no zoom, because those results already reach the screen edges. New check_hand_focus.py passed all six cases. check_desktop_layout.py passed phone and laptop. check_camera_look.py hand-tail now measures hand-time look/Reset from the hand framing; check_camera_move.py holds the room view for its seated-geometry contracts. Both reach their final console gate, which fails here on GPU ReadPixels driver warnings; unchanged main fails the same gate in this environment. WebKit and physical iPhone untested. At 04:14Z Justin asked to publish. CI follow-up: the WebKit live-camera test's final Reset oracle now uses the betting seat (see work log); other early red jobs were a runner browser-install 403, a hidden-badge image-readiness timeout and the known intermittent 2D first-hand badge capture.

## VIEW-CHAT — 2026-12-16T02:46:10Z

Build 909649e353c3 on feature/wider-view-chat. Wider camera and 34 quick replies. Three-player chat and five shared layouts passed in Chromium. Commit b5a60ca2 passed the final Chromium WebGL zoom, reset and chat rerun. Full rail visible at 390×844. PR 45 merged as 3b62eea1. Pages run 49705094055 succeeded. Verified public site and renderer byte-for-byte. Next review broader CI and physical iPhone.

## POLISH-001 shared 3D layout

Build 1fd1ea343e51 merged in PR 44 at a8735742. Verified public root, index.html and both versioned table-scene assets byte-for-byte. Next review broader CI and confirm iPhone play. Chromium seating and chat passed. WebKit session handoff timed out.

## CHAT-001 published and verified live

[PR 43](https://github.com/Wh1tkr/queen-city-21/pull/43) merged as 6aa18079. [Pages deployment](https://github.com/Wh1tkr/queen-city-21/actions/runs/49694935615) succeeded. Public HTML byte-matched the tested game. Shared tables support typed messages and 12 one-tap replies. Recent history clears on exit. Both Chromium chat checks passed on c3ac719c. Physical device and production multiplayer testing remain unverified.

## JOURNEY-001 complete — published and verified live

Player Journey adds ten finite learning, play, exploration and design goals worth 1,200 points; four additional curated designs unlock at 100, 350, 700 and 1,200 points. Home/Menu expose Goals, Rewards and existing Badges. Earned designs open Casino Maker and preserve the selected world, table name, other view, rules and live game. Existing customization stays available. Progress is stored with the canonical game and finalized round IDs count once. Migration credits supported recorded facts without using the dealt-hand statistic or inventing missing history. Accounts remain deferred.

The runtime has been unchanged since implementation `32d072ab`, build `a77ab52a1e08`. All three new modules/styles are included in versioned HTML, the 36-asset build fingerprint, the offline core, native copy resources and corresponding checks. Subsequent work corrected test fixtures, captured evidence and documented results.

Completed acceptance:

- 42 model/save/session unit tests; seven native-control integration methods covering migration, reload/idempotence, ownership takeover, active-hand appearance changes and failed-write Retry recovery; WebKit offline reload plus plain/versioned Journey dependencies.
- 204 responsive Journey UI checks across five simulated viewports and 22 accepted current UI originals. Three accepted actual WebGL originals and 20 passing scene checks confirm earned-design application during a hand, protected state, actual pixel changes and exactly one payout/progress receipt.
- Broader Chromium follow-up run 49688859593 passed complete existing Original 2D acceptance on phone (174 checks, 49 originals) and desktop (169 checks, 47 originals), plus Classic desktop chip acceptance over all five styles (529 checks, 23 originals). These retain their existing geometry, gameplay, accounting, graphics and source gates. Four phone and three desktop/chip originals were visually sampled and accepted; the full broader image inventory was not individually reviewed.
- Two separate five-check diagnostic probes confirm the old all-image Promise remained pending on 22 hidden lazy badge images and resolved when only those images became eager. Normal acceptance runs in fresh contexts and does not perform that mutation. The shared readiness helper waits for rendered/unclipped images and fails visible decode/load errors within 15 seconds. Both older chip callers reuse it. Earlier failed jobs remain failed in the record.
- Native simulator run 49686642550 passed the Xcode build, 125 resource byte comparisons, app launch, one quiet-wager UI test and Live Activity verification. Three original iPhone 17 Pro Max simulator images were reviewed. Native publication and physical-device performance are not claimed.

The two initial 3D screenshot timeouts remain recorded. The completed run used the existing desktop allowance of 90 seconds inside the unchanged 360-second case limit; its captures took 44.746, 3.105 and 16.917 seconds. The scene report does not serialize full pre-apply snapshots separately: their equality comes from verified passing harness comparisons, while post-apply/final states were independently inspected.

Broader CI is not described as all green. The WebKit worlds shard completed 26 of 28 methods successfully. One test had an ambiguous descendant heading selector after Earned designs added a nested heading; it now selects the original direct `h3`, with the viewport assertion preserved. That one-line test correction passes compile/static checks but was not rerun in a browser. The other method's normal/rotated camera displacement failures exactly match the Dec 14 original log (`0.5394317601386334` versus `> 1`); renderer/styles/camera test are unchanged from before Journey. That existing unresolved threshold result is retained for POLISH-001, with no camera fix claimed. No new production regression was established by these failures.

Source/archive/report/image identities, failed attempts, independent reviews and coverage limits are retained in the acceptance receipt. Accepted source `be72abb45f1e5c524773d432242d01e4ac7f8f96` adds only documentation and the direct-heading test selector after the validated head. PR 42 merged at `c95dcf7f22c3bfc734cf2d3f38485df6e2631df1` with an identical tree.

The authorized expected-head update published release `cf98e07f0eef4f2139328515bdf258bd45ab5cca`, tree `d384ae288d806465a71f3c512de407a00ee46930`, over `e983fe33343c565a04809c759ee34f3f58196c97`. Root and independent actual-GitHub audits verified all eight overlays against accepted source and merge: five existing files changed, three Journey files added, and the other 192 existing blobs preserved exactly. [Pages run 49691413081](https://github.com/Wh1tkr/queen-city-21/actions/runs/49691413081) succeeded at 2026-12-16T01:18:11Z. At 2026-12-16T01:18:21.603786+00:00, all 24 public URL checks returned HTTP 200 and exact release bytes; root/index include build `a77ab52a1e08`. No live-user game or preference changes were made.

Publication is complete. [The deployment receipt](docs/JOURNEY_001_DEPLOYMENT.json) separates accepted source, merge, release, successful Pages and observed public bytes. Final completion notes live on main; production retains its dated acceptance checkpoint without a receipt-only redeployment. JOURNEY-001 ownership is released. POLISH-001 is next queued; account development remains last. Refresh remote refs and open pull requests before the next claim.

## DESKTOP-001 complete — published and verified live

[Queen City 21](https://wh1tkr.github.io/queen-city-21/) serves **buildb09bb9726282**. Accepted PR41 merged atdeadf79620e30a60695f5b42321b10a0e899de38. The expected-head update published releasee983fe33343c565a04809c759ee34f3f58196c97 over75c513d. [Pages run49680958677](https://github.com/Wh1tkr/queen-city-21/actions/runs/49680958677) succeeded at00:11:42UTC on2026-12-16. At00:12:16UTC, all18 public checks returnedHTTP200 and exact committed bytes/build. No live-user game or preference changes were made.

The complete hosted-table code now sits beside Menu in a native44px header button, clear of the cards and central felt. It opens the existing Players/invitation sheet, follows code replacement, and hides when leaving the shared table or exploring the camera. Original2D retains its existing compact placement/suppression behavior and Players access.

Split hands in3D now each have a consistently sized Main wager. Occupied side bets and their result labels share a separate row between dealer and player; empty side circles do not crowd the first hand. The table imprint gives that row space while occupied and is explicitly restored in Maker preview. The lightweight fallback uses equal split columns and, on a short occupied-split portrait screen, uses decorative equipment space to keep side results inside the table. Rules, payouts, bankroll accounting, saves and camera controls are unchanged.

Testing also exposed an actual startup-order gap. Async session ownership can resolve while the document is interactive before the deferred renderer exists. The old immediate attempt then returns without another startup hook. The candidate retains a one-shot DOMContentLoaded hook and also attempts immediately once parsing ends; existing pending/mount guards prevent duplicate work. The deterministic browser pair delays delivery of the real acquired game lock until interactive while holding the renderer. Both sources record that exact ordering. After release, the candidate mounts one ready3D canvas; the pinned old index loads its API but never mounts. The old blocked image exactly matches the earlier portrait failure.

**Focused acceptance:**11 completed layout/gameplay scopes plus2 startup scopes; **1,105 candidate checks and7 old-control checks**, with **38 original PNGs individually reviewed**. The composed evidence preserves each source/run/artifact/report/image identity: Original2D/empty fallback/guest in49672282792; phone, narrow phone, landscape, laptop, occupied3D/Maker and occupied fallback in49675973865; tablet in49677696698; final portrait tablet in49679006468; controlled startup pair in49679784909. Earlier raw failures remain failed, including first visually rejected split layouts, timing deadlines and the first startup setup that did not exercise the intended ordering.

Native host/invite/guest/code replacement, all betting targets, four split hands, occupied side results, camera exploration/Reset and Maker return have completed scoped evidence. Deliberate rounds settle exactly once with expected wagers, bank balances and one history entry. All accepted reports have no page or local-asset errors. The last portrait round passed99 checks; root and an independent reviewer accepted its three originals at768x1024/DPR1. The startup pair passes14 candidate and7 negative-control checks. Source mapping verifies all33 stamped runtime assets remain identical after the accepted layout source; the final index difference is only the startup hook/comments and generated stamp.

The current runtime is frozen. The bounded broader-check snapshot is27 passed,1 failed and16 pending. WebKit phone-designs observed the native First hand badge, then lost it during font/image/frame settling before capture; the exact same assertion and gameplay passed in a separate job on the same runtime. Badge/toast/classic source is unchanged; the precise timing cause is not established. The failed capture remains a limitation and no full general-suite success is claimed. No demonstrated production blocker was found. Source, merge and release identities are recorded separately in [the deployment receipt](docs/DESKTOP_001_DEPLOYMENT.json). Root and independent actual-GitHub audits confirm197 public files: exactlysix accepted overlays,191 identical remaining files, and no additions/deletions/mode/type changes. Allsix release blobs match accepted source41c6848 and the merge tree. Publication and exact public-byte verification are complete under the owner's existing authorization.

**Limits:** browser coverage uses simulated Chromium sizes/software WebGL, including DPR1 tablet evidence; it does not certify physical iPhone/Safari frame rate or gesture performance. Occupied3D side-result captions remain compact at320px. Historical panorama/material limitations remain. No new native binary is distributed by this web release.

DESKTOP-001 ownership is released. At that completion checkpoint JOURNEY-001 was next queued; its current claim is recorded above. Accounts stay last. Final completion notes live on main; production retains its dated publication checkpoint without a receipt-only redeployment. Refresh remote refs and open pull requests before the next claim. Earlier release sections retain their historical observations.

## CAMERA-003 complete — two-finger movement published

[Queen City 21](https://wh1tkr.github.io/queen-city-21/) serves **build `99a9d15c0ae2`**. Reviewed PR40 merged at `8d5c63ac27f7cb60668ae87d2f3359645b203c17`. The authorized expected-head update published `75c513d56e909973a76554dc3434d90cd001aa8d` over the verified `61539141` parent. [Pages run49557968146](https://github.com/Wh1tkr/queen-city-21/actions/runs/49557968146) succeeded at14:03:25UTC on2026-12-15. At14:04:19UTC, all17 checked public URLs returned HTTP200 and exact release bytes/build. No live-user wager, hand or preference change was made.

Build `99a9d15c0ae2` lets two fingers move toward/over the felt or sideways while pinch still zooms and one finger looks around. Downward motion gives a steeper view from the existing eye height. On desktop, Shift-drag and modified arrows move the viewpoint. Menu → Move and look around provides input-specific hints, Reset and Done. Gesture-start position/zoom/gaze anchors prevent interleaved-contact drift; a second finger cancels chip ownership, and contact-count changes rebase. Reset restores the original seat and clears held input. The existing Done zoom clamp and independent Maker preview remain.

**Accepted evidence:** four logical source/profile cases composed from16 raw reports, with **2,531 passing assertion executions** (2,007 candidate and524 pinned-negative) and **31 registered PNG captures plus two diagnostic duplicates**, all33 individually reviewed. Eleven bounded capsules completed successfully. Five earlier raw reports remain failed: three deadlines and two unsuitable UI/pixel oracles; only their completed observations are reused. [The acceptance receipt](docs/CAMERA_003_ACCEPTANCE.json) maps every source, harness, run, artifact, report, image and obligation without relabeling a failure. The first run is49548052525, completion run49551810673, and final tablet run49554854074. All three candidate sources have identical runtime bytes.

Native phone, rotated tablet with saved hand signals, desktop and pinned public phone checks cover moved-view wagers, larger card framing, one-finger look, pinch/chip ownership, Shift over a physical chip,3-to-2-to-1 contact recovery, a fully released new pair after cancellation, bounds, Reset and native Stand/Next. Each deliberate round settles exactly once, draws one extra dealer card and records one history entry; Next preserves the settled result. All four Reset pairs and four Maker pairs are byte-identical, with exact recorded camera matrix comparisons. Completed terminal page/console/request/source/served-byte checks pass. The source proof separately passes21 checks, including the anchored-look negative control and safe-position envelope.

**Maker scope:** completed prefixes verify active-hand Maker save preservation, its existing revision increment and return pose. New same-run pixel pairs use fresh betting fixtures. This is the documented bounded composition, not an uninterrupted original active-hand Maker pixel pair. Closer phone/tablet views intentionally crop some outer chips and betting artwork; the cards, relevant play actions and recovery controls remain clear, and Reset restores the full seated layout.

[Independent source mapping](docs/CAMERA_003_SOURCE_AUDIT.json) verifies the three runtime files, build/dependency stamps, unchanged helpers/resources and the final test-only commits. Runtime changes are restricted to camera/input in table-scene.js, camera UI/key branches and generated stamps in index.html, and five hint-style lines in table-scene.css. Worlds, artwork, rules, accounting, chip/card rendering, save/session code and 2D behavior remain unchanged. The actual public overlay is exactly those three runtime files plus the dated status and WORK_LOG:197 entries total, five changes,192 preserved, no additions/deletions/mode changes. The independent actual-GitHub release audit passes14 checks; all five overlay blobs match the accepted head and main merge. Public root/index, plain/versioned dependencies, service worker and release notes match their committed bytes.

Automatic 2D and iPhone simulator workflows also passed. The broader chip workflow has21 successful jobs and two incomplete deadlines, without a failed functional assertion. General WebKit takeover, shared-coach wording and rotated-Maker threshold failures have exact earlier-run matches and unchanged relevant source; they remain documented limitations, not fixed or passing results. These are separate from the completed focused camera acceptance. Evidence uses simulated browser sizes and software WebGL; it does not certify physical iPhone/Safari gesture performance or frame rate.

**Publication is complete.** [The deployment receipt](docs/CAMERA_003_DEPLOYMENT.json) separates accepted source, main merge, release tree, successful Pages and observed HTTP bytes. Final completion notes live on main; production retains its dated publication checkpoint without a receipt-only redeployment. CAMERA-003 ownership is released. DESKTOP-001 is next queued; account development stays last.

## CAMERA-002 complete — zoomed indoor room coverage published

[Queen City 21](https://wh1tkr.github.io/queen-city-21/) serves **build `75a86dd0320e`**. The owner explicitly approved publication on2026-12-15. Fresh remote checks confirmed that the prepared release still had the current public parent, and the expected-head update succeeded. [Pages run 49542924139](https://github.com/Wh1tkr/queen-city-21/actions/runs/49542924139) completed successfully for release `61539141ad1a93a59f282c537e06f5116704e63e`. At **12:45:33 UTC on2026-12-15**, all15 checked public URLs returned HTTP200 and exact release bytes/build. No live-user play, wager or preference change was made.

Casino floor and ceiling cover the maximum-distance near-vertical view. Lodge timber remains visible beneath the viewer; only overlapping near-side snow is cut away. Far/outer snow, normal composition and wood-grain scale remain intact. Camera/input/Maker, rules, accounting, chips, cards, styles, session guard, the other four worlds and assets are preserved. No new geometry, material, texture, light, instance or triangle is added.

**Acceptance:** four candidate cases plus two pinned controls,1,473 assertion executions and33 selected PNG captures. [Run49463239638](https://github.com/Wh1tkr/queen-city-21/actions/runs/49463239638) supplies Casino phone/desktop and the old Casino control with original source identities. [Run49464773570](https://github.com/Wh1tkr/queen-city-21/actions/runs/49464773570) supplies corrected Lodge phone/desktop and the first-candidate Lodge negative. Both succeeded. The14-line Lodge-only refinement and generated stamps are explicitly mapped; earlier Casino captures are not relabeled as final-source captures.

Every candidate surface has169/169 sampled intersections and zero clear-background pixels. Lodge has91/91 phone and102/102 desktop first-visible wood and warm-pixel samples; the rejected source has0/102 of each despite passing structural coverage. All eight normal Lodge images are byte-identical across sources. Within-case Reset/Maker images are identical, and complete saved state is preserved apart from two exact existing Maker revision increments. Selected application/console/request/GL error lists are empty.

The first Lodge structural passes remain visually rejected history. Eight raw reports,1,905 technical assertions and43 individually reviewed PNG captures remain recorded. Ten images belong to those historical cases; two were individually rejected. No raw verdict is rewritten. The original82-check proof,24-check snow refinement and28-check committed-source audit are retained.

**Production preservation:** actual release trees contain197 files with exactlyfive overlays: index.html, table-scene.js, casino-room.js and dated status/log. The other192 paths, modes, types and blobs are unchanged, with no additions/deletions. The three runtime blobs match accepted source and the main merge exactly. The former automatic approval block was resolved by the owner's explicit publication instruction; its historical record remains in the deployment receipt.

Evidence uses simulated phone/desktop Chromium WebGL, not physical iPhone/Safari or frame-rate evidence. Panorama softness, simplified scenery and coffer aliasing remain known limits. No new native binary was distributed. Final completion docs live on main; production keeps its dated publication checkpoint without a receipt-only redeployment.

CAMERA-002 ownership is released. DESKTOP-001 is next in the queue; accounts remain last.

## CAMERA-001 complete — full phone look-around published

[Queen City 21](https://wh1tkr.github.io/queen-city-21/) serves **build `4d468ac933ca`**. Pages run49461345291 completed successfully for release940fd8d18dc5739a43b815317485fe6069fa2880. At **04:15:25 UTC on2026-12-15**, all26 checked public URLs returned HTTP200 and exact accepted release bytes/build. Public serving is confirmed separately from source and release-branch commits. No live-user wager or preference change was made during verification.

Phone/touch camera gaze now reaches±88.5676° with continuous360° horizontal travel and balanced vertical response. The eye stays on the safe seated orbit. Reset restores the original seat/projection; Done retains the direction; Maker remains independent. Menu: **Look around and reset view**. Native pinch/zoom, same-pointer chip cancellation, interrupted-gesture recovery, active hands and saved tablet hand-signal mode are verified.

Casino/Lodge overhead surfaces are complete and visible; Astral's starfield remains present. Ocean/Astral downward floor coverage preserves their normal seated reef/planet views by keeping the original disk and restricting added floor to the viewer side through a private material shader. Game source changes are limited to two camera UI strings and generated dependency/build markers. Rules, accounting, chips, cards, styles, session guard and assets are preserved.

**Acceptance:** nine complete logical cases from12 raw reports,33 individually reviewed PNGs,2,108 candidate assertion executions and378 pinned-negative assertions;315 independent source/identity/obligation/review comparisons. Selected application/console/request/WebGL error lists are empty. Both original Casino core reports retain **passed:false** for600-second deadlines:517 completed prefix assertions are explicitly composed with three completed scopes adding495 assertions and the two missing active Reset images. No interrupted action or raw failure is relabeled. Every source/harness/run/artifact/image identity remains recorded in [acceptance](docs/CAMERA_001_ACCEPTANCE.json).

**Production preservation:** independent actual GitHub-tree/byte review passes224 checks. The release has197 entries, exactlyfive accepted overlays (index.html, table-scene.js, casino-room.js and dated status/log), and192 prior entries unchanged in blob/type/mode; no deletion or existing mode/type change. All184 tested runtime dependencies match the accepted source. The merge tree equals the accepted tree, and the accepted head differs from tested2f63118 only in three documentation paths. Independently fetched runtime bytes match their Git blob identities and accepted SHA256/build.

Evidence uses isolated Chromium/ANGLE/SwiftShader at simulated phone, rotated tablet and desktop sizes; it is not physical-device/Safari performance evidence. Earlier soft panoramas, simple terrain/timber and fine coffer-trim aliasing remain visual limits. Rejected earlier appearances, driver attempts and deadline reports are retained in the dated evidence. The final receipt/status/log live on main; the release branch keeps its dated publication checkpoint without a documentation-only redeployment.

CAMERA-001 ownership is released. Next queued work is DESKTOP-001: hosted-table code placement and layout reachability. Accounts remain last.

## WORLD-002 complete — six-world environment update published

[Queen City 21](https://wh1tkr.github.io/queen-city-21/) serves **build `3a42cdf6afc2`**. Pages deployment succeeded at **02:36:46 UTC on 2026-12-15**. At **02:37:42 UTC**, all 26 checked public URLs returned HTTP 200 and exact accepted release bytes: root/index, plain/versioned page dependencies, vendor runtime, offline helper, new city artwork/provenance, six previews and dated status/log. Public serving is confirmed separately from main and release-branch commits. No new live-user wager or preference change was made during verification.

Grand Casino now has a detailed generated exterior beyond its modeled glazing, shaped readable upholstery, vertical wood grain, continuous counters and a satin floor without the broad white glare. All worlds have tailored lighting and ground treatment. Grove gains non-repeating terrain and rooted trunks/ferns; Ocean has a lower outside seabed and dry framed deck; Ocean/Astral keep cutaway beams attached to their supports; Ember uses jagged local fissures; Lodge has turbulent flame structure and fuller layered firs. All six selection thumbnails come from the accepted actual Maker renders.

**Accepted browser evidence:** 13 selected render cases cover all six worlds on desktop/phone plus Casino tablet: **1,004 passing checks and 32 individually reviewed PNGs**. A complete separate lifecycle adds **248 passing checks and two reviewed active-card recovery PNGs**. Total: **1,252 checks, 34 PNGs and six actual 640×400 Maker previews**, with zero recorded page, console, local-asset/request or WebGL errors. Baseline 13 cases/858 checks/26 PNGs remain comparative evidence. [The acceptance receipt](docs/WORLD_002_ACCEPTANCE.json) records all exact source/archive/helper/image hashes and independent reviews.

Casino captures retain actual source `94fe5b2545365b2d00f2858612592efa0a475c19` / build `f70efd7afb9f`, run49444275586. Nine source comparisons and 58 byte-identical dependencies map that bounded evidence to refinement. The other five worlds and lifecycle were captured from `7a0e1243c74aa56f8f3c93917d894e1daa4f9399` / `fa19b77d29d1`, successful run49446281347. Final build `3a42cdf6afc2` imports their exact preview bytes and changes only generated page markers. Independent final-package review passes 62 checks, including all six preview identities/dimensions and 27 unchanged fingerprinted assets. Captures are not relabeled as a final-build browser run.

The lifecycle preserves the active hand through world switches, two 2D/3D remounts and real graphics context loss/restore. Warmed Casino texture counts stay 47/47/47/47/47, remount counts 46/46; recovery RGB MAE is 1.74485e-7. Native split/Stand/Next settles once and returns to betting at exactly $950 with the renderer idle. The first candidate's rejected non-Casino art and incorrect held-result test predicate remain recorded; the corrected test retains every assertion and the original 600-second limit. Canonical page, chip/game/card/input/camera behavior, styles and session guard are preserved.

**Production preservation:** independent actual GitHub-tree review passes 289 checks. Exactly 14 intended paths are overlaid, including two new city files; all **183 other prior blob/type/mode entries are preserved**, with no deletion or existing mode change and 197 total files. All 12 runtime/asset overlays equal the accepted source and merge. The merge and accepted source have identical complete trees; 125 captured runtime source records and 60 unchanged unique production dependency paths are verified. [The final deployment receipt](docs/WORLD_002_DEPLOYMENT.json) includes the remote-tree audit, Pages result and live HTTP evidence.

**Remaining limits:** distant 1774×887 panorama artwork stays soft in wider views; some ground, bark and vegetation remain simplified/procedural. This release is a substantial bounded realism improvement, not completed photorealism, unrestricted camera-angle certification or a physical-device frame-rate result. No new native binary is distributed. Existing unrelated broader CI/session/native follow-ups remain separately recorded below.

WORLD-002 is complete within this accepted scope. The next queued work is DESKTOP-001: move the hosted-table code out of the central playing area and address the recorded layout/reachability issues. Player Journey follows the ordered roadmap; account development stays last. No next feature is claimed. Final completion docs live on main; production retains its dated publication checkpoint to avoid a receipt-only redeployment.

## CHIP-003 complete — the $500 denomination stays visible during play

[Queen City 21](https://wh1tkr.github.io/queen-city-21/) serves build **`a95553da47dd`**. Pages deployment completed successfully at **01:28:58 UTC on 2026-12-15**. At 01:29:42 UTC, all 17 checked public URLs returned HTTP 200 and exactly matched the accepted release bytes: root/index, plain/versioned renderer and chip art, service worker, unchanged layout/session/room files, preview asset and dated status/log. The subsequent live Chrome reload visibly restored House Classic and Settings showed **Queen City 21 · a95553da47dd**. Displayed bankroll remained $1,025, wager $0, five discards and 7.9 decks left. No new wager, round or preference change was made.

The confirmed defect was an explicit renderer rule that removed zero-count denominations outside betting. The fix retains all six denomination selectors in their existing positions with their normal disabled shading. Their actual inventory counts and active-hand input guards remain intact. The runtime change is limited to the renderer guard/comment and three generated page markers. Inventory, bankroll, betting, rules, settlement, chip artwork, materials, geometry and styles are unchanged.

**Completed acceptance:** [focused run 49436420376](https://github.com/Wh1tkr/queen-city-21/actions/runs/49436420376) passes both jobs, all four cases and **324 assertions**, with **12 individually reviewed full visible PNGs**. Corrected zero-$500 and held-$500 wallets show all six denominations before, during and after the hand. The pinned old renderer reproduces exactly the zero-$500 active-hand gap; the held-$500 control remains visible. All four corresponding before/after image pairs are byte-identical. Every runtime, Grove-asset, helper, report, archive and PNG identity is verified.

Both sources use isolated synthetic wallets at $7,644.50 and two native $100 taps, reproducing a $200 wager/$7,444.50 bank. Every wallet control remains disabled and unpickable during player/done. Native taps on visible $500 controls preserve complete game/save state. Each prepared round settles exactly one $200 loss and one history entry; returning to betting does not repay or change inventory. No application, console, request or WebGL errors are recorded. These are test fixtures, not recovered user data.

Actual-3D evidence uses Chromium160/ANGLE/SwiftShader, 390x844/DPR2 and normal phase paints in the same mounted scene. PNGs cover betting/player/reopened betting; held result has state/input assertions. This focused release does not certify physical-device frame rates, rerun the amended legacy WebKit method or unrelated broad/native suites, or distribute a native binary. Historical broader CI/native limits remain recorded separately.

Independent actual-remote-tree review confirms precisely four changed production paths: the accepted page/renderer and dated status/log. **All other 191 blobs, types and modes are preserved**, with no additions/deletions and 195 files total. All 22 accepted runtime files and both Grove assets match the actual merge and release. The final receipt and completed handoff live on main; the production docs remain their explicitly dated publication checkpoint to avoid a receipt-only redeployment.

CHIP-001, CHIP-002 and CHIP-003 are complete. Environment realism and hosted-code placement remain queued; account development stays last. Refresh refs and claim the next feature separately.

## CHIP-002 complete — Maker options verified and equipment finish fixed

[Queen City 21](https://wh1tkr.github.io/queen-city-21/) serves build **`bf0225ef1ec0`**. Pages deployed successfully at **00:45:10 UTC on 2026-12-15**. At 00:45:52 UTC, all 17 checked public URLs returned HTTP 200 with exact accepted bytes: root/index, plain/versioned renderer and chip art, service worker, unchanged layout/session/room assets, casino preview and the dated published status/log. A subsequent live cloud-Chrome reload visibly loaded House Classic and its wallet/dealer artwork, and Settings displayed **Queen City 21 · bf0225ef1ec0**. The saved $1,025 bankroll, zero wager, five discards and 7.9-deck display remained intact. No wager, round or appearance change was made during that final check.

The confirmed defect was that Equipment finish saved a value but the 3D renderer never used it. Dedicated reusable equipment body/trim/base/glass materials now implement Original, Warm brass, Silver chrome and Smoked steel. Original restores current table colors, wood map and world lighting properties, with existing resource cleanup. The runtime change is limited to `table-scene.js` and generated `index.html` stamps. Geometry, chip artwork/materials, rules, accounting, 2D styles and the session guard are unchanged. Collection and edge already worked; actual same-session images now verify their visible response and restoration in both views.

**Completed acceptance:** four selected browser cases provide **689 passing assertions** (588 candidate plus 101 expected-negative), **36 individually reviewed UI PNGs** and one verified source-support mask. All source, harness, report, archive and image identities are recorded. Actual-3D desktop/phone cases pass in run 49429781749; Original 2D phone and the pinned old-renderer negative case pass in run 49430791033. Candidate checks confirm native collection/edge changes, equipment response, restoration, equipment isolation from chip pixels and updated wallet/existing-wager artwork after Maker closes. Complete saved bankroll, wager, wallet, shoe, rules, history and the other view's appearance remain unchanged. No recorded application, asset, geometry or WebGL errors occur.

All four equipment finishes visibly differ on desktop; phone checks Original/Chrome/Original. The old renderer saves Chrome but produces exactly zero shoe/discard change, correctly failing the candidate visible-change gate. Its Original images match the corrected renderer's Original images. Direct automated equipment comparisons cover shoe/discard; tray evidence is visual and supplementary.

**Precise scope:** earlier failed attempts remain failures. The combined receipt retains only completed cases at exact runtime hashes; the prior four-job run is not relabeled green. First opening Maker is allowed only its observed empty appearance-library initialization, after which complete state is preserved. The 2D clear-acrylic Chrome response is subtle: fixed source-alpha/observed-transform support selects 109 painted-frame pixels, two changing by at least eight levels. Original unmasked failures and unchanged thresholds remain recorded. Small measured baseline noise is retained. The images are compositor-region captures, and actual 3D uses Chromium/ANGLE/SwiftShader; no full-viewport or physical-device performance certification is claimed. The previous broader CI/native limitations remain in CHIP_ACCEPTANCE.json and were not re-certified here.

The actual four-path production overlay changes only the two runtime files and dated status/log. Independent comparison of the actual remote trees confirms **191 other blobs/modes preserved, no additions/deletions and 195 files total**. The exact published runtime matches the accepted source and merged main. No new native binary is distributed.

The completed deployment receipt and this status live on main. The production status/log remain their expressly dated publication checkpoint to avoid a receipt-only deployment loop. **CHIP-001 and CHIP-002 are complete.** Environment realism and hosted-code placement remain queued; account development remains last. Refresh refs and claim the next feature separately.

## CHIP-001 complete — redesigned chips are live

[Queen City 21](https://wh1tkr.github.io/queen-city-21/) serves build **`ccbafdba2b1a`**. Pages deployed successfully at **23:45:20 UTC on 2026-12-14**. At 23:45:53 UTC, all 17 checked public URLs returned HTTP 200 with exact accepted bytes, including root/index, plain/versioned artwork and renderer, service worker, unchanged layout/session/room assets and the dated published status/log. The following cloud-browser inspection visibly confirmed the new wallet/dealer-tray artwork on House Classic and read the exact new Version label in Settings. Existing saved state stayed intact; no new wager or round was created.

Shared 512px face artwork and wrapped side artwork cover all five collections, six denominations, four edge choices and custom colors across wallet/wagers, dealer trays, chip movement, opponent stacks, Maker previews and actual 3D. Thin bevels, aligned inserts, consistent stack spacing, readable inlays and restrained material response replace the broad rims and artificial stacks. Equipment finishes affect the tray frame without changing chip colors. Native pointer timestamps now distinguish a quick tap from a deliberate hold even when rendering delays event processing; deliberate flips happen on release before the 3D click handler. Rules, settlement logic, session implementation and accepted 2D layout are unchanged.

**Acceptance scope and limitation:** 22 completed cases (21 candidate plus pinned baseline) contain 2,994 passing assertions and 112 hash-verified PNGs. Independent visual review covers all 47 selected actual-3D images and six final-runtime 2D sample frames. Desktop/phone coverage includes all collections and denominations, custom looks, drag/cancel/refunds, saved wagers, split/both doubles, side payouts, opponents and exactly-once settled payouts after reload. All 15 focused production-source gesture regressions pass, with negative controls detecting the prior timer bug and wrong event order.

The supplemental tablet case completed 100 assertions, all six denomination spend/refund cycles, the exact staged $71 wager and a reviewed Maker image. Its final full-table screenshot and later successful tail did not finish before the deadline. The automated 23-case aggregate remains **false**. The scoped web release was explicitly accepted on the completed evidence and documented tablet supplement; publication did not relabel that incomplete case. Physical-device GPU and frame-rate certification are not claimed.

The actual release changes only three existing runtime files, adds `chip-art.js`, and updates the two dated handoff files. Independent remote-tree review confirms 189 other existing production blobs/modes preserved, no deletions and 195 total blobs. Offline core caching, six dependency fingerprints and 120 native resource references include the artwork. No new native binary is distributed.

**Broader CI remains separately scoped:** the accepted snapshot records WebKit core 37/37 passed; the exact historical rotated-Maker and after-hit session-handoff conditions remain. Native build and resource/widget verification passed, but its OCR Home-label gate failed on a captured loaded table, so later native steps were skipped. This is not an all-repository-green or complete-native-pass claim. See the full acceptance record for exact states, source comparisons and remaining limits.

This final receipt and completed handoff live on main. The release-branch status/log remain their expressly dated publication checkpoint to avoid a documentation-only deployment loop. The owner-authorized chip redesign and publication are complete. Remaining environment realism and hosted-code placement stay queued; account development remains last.

## Earlier release snapshots

### Previous release: TABLE-2D-001 — published and verified

The TABLE-2D-001 release served build **`dcf074d7548a`** before CHIP-001. Pages completed successfully at 06:25:47 UTC. At 06:26:06 UTC, all 11 checked public URLs returned HTTP 200 and exactly matched accepted SHA256 bytes, including the home page, plain/versioned new CSS, service worker and unchanged 3D/session assets. The subsequent cloud-browser check opened House Classic and visually confirmed the new desktop table. Physical Windows/phone control is not claimed.

All 12 included 2D designs were reviewed in betting and active-hand states on phone and desktop. The overhaul removes oversized whole-interface desktop scaling, bounds the table and action controls, fits cards to their actual hand space, keeps the wallet visible and separates wager centres from information controls. Crowded split/opponent tables have dedicated arrangements. Result banners reserve their real height. Compact and landscape layouts use a short net/verdict; other layouts switch to that summary when the full receipt still cannot fit. Full detail remains available. Safe-area, Christmas and landscape arrangements were checked.

[Focused run 49225612008](https://github.com/Wh1tkr/queen-city-21/actions/runs/49225612008) passed **15/15 jobs** before publication: 12 layout/gameplay profiles, two pinned baselines and one real-WebGL camera method with zero skips. All 380 candidate PNG hashes and 12 candidate artifact ZIPs were verified. Every profile reports zero geometry violations, page/console errors and failed local responses. Actual wager, undo/clear, split/hit/stand, long-hand, large-payout, five-player side-bet, paytable, Home/Training and orientation flows passed. The [acceptance record](docs/TABLE_2D_ACCEPTANCE.json) gives exact sources, dimensions, evidence and limits.

The release changes three runtime paths (`index.html`, `table-2d.css`, `sw.js`) and publishes the dated acceptance status/log. All 189 other production blobs and modes are preserved, giving 194 blobs total. Rules, settlement/shared protocol, session guard and 3D assets are unchanged. The Christmas overlay correction remains in place. No native binary is distributed.

**Broader checks, snapshot 06:28:29 UTC:** current-source WebKit save/recovery passed 13/13. Worlds passed 27/28, retaining the exact baseline rotation failure. Core, shared and general Chromium jobs were still running. Final-source native build, 119-resource/embedded-widget verification and launch/game-screen verification passed; its quiet-wager UI test was still running. The complete native workflow is pending, not green. Historical coach/Ready, session-handoff and timing observations remain open in the acceptance/deployment records and work log; this is not an all-repository-green claim.

The original claim and rejected-candidate findings are preserved chronologically in [the work log](docs/WORK_LOG.md). The accepted manifest remains the dated pre-publication checkpoint. This final receipt and completed handoff live on main; the published status/log remain their explicitly dated acceptance snapshot to avoid a documentation-only redeployment loop.

**Next action:** CHIP-001 is complete. Remaining environment realism and hosted-code placement are queued; account development remains last. Claim the next feature separately and refresh refs before editing.

## Previous release: WORLD-001

The owner authorized continuing work and pushing updates live, moved accounts to last, selected photorealistic environments first, and required a browser check before publication. That browser gate completed before both the first Grand Casino pilot and this Christmas lighting correction were published.

**Prior release verification:** the Christmas lighting release served build `8e8cff848439`. At 05:13:16 UTC, the home URL and seven checked public paths returned HTTP 200 and matched the accepted bytes exactly: the page, stylesheet, unchanged renderer/session guard/service worker, and published status/work log. The [lighting deployment receipt](docs/CHRISTMAS_LIGHTING_DEPLOYMENT.json) records hashes, source/merge/release identities and Pages success. The release changes two runtime paths, adds the required two handoff files, and preserves all 189 other existing production blobs. This does not distribute a new native app. The earlier Grand Casino pilot remains documented in [its deployment receipt](docs/WORLD_001_DEPLOYMENT.json).

The pilot's implementation and release are complete. The six-world realism goal is not complete.

### Completed follow-up: Christmas lighting placement

The owner reports that Christmas lights look out of place in 3D worlds. ChatGPT has claimed a focused correction on `codex/christmas-world-lighting`, starting from freshly checked main `d855400dbf8c5e3f43d9701d7fce1ac7cc8ef498`; no open PRs were present. Intended files: `table-scene.css`, the generated `index.html` build stamp, focused coverage in `tests/test_cinematic_table.py`, and the shared documentation. Supporting validation owns isolated browser checks; supporting review owns only the focused test file.

Source inspection confirmed that the flat, screen-attached Christmas strand was exempted from suppression in the ready 3D Lodge, even though the Lodge already has modeled tree lights. The published correction suppresses that overlay in ready 3D while retaining the room's physical tree lights and the Original 2D/lightweight fallback strand. Other worlds already suppressed the overlay. No new animation or room redesign is included. Browser acceptance, publication and served-byte verification are complete.

Accepted build `8e8cff848439` implements the scoped CSS rule; `index.html` has the matching generated stamp. [PR #32](https://github.com/Wh1tkr/queen-city-21/pull/32) records the claim and review. Independent source/cascade review and two-pass build stamping passed. The focused WebKit regression retains the fallback positive control, fixes its Lighting navigation, and adds a ready-3D on/off/on and 2D-return check. Both Christmas methods passed, including the ready-3D case without a skip. Browser test inventory is 98 (worlds 28, core 37, shared 20, session 13).

The isolated local Chromium launch was blocked before any page opened, and automatic approval review rejected sandbox escalation because `sandbox_approval=false`. No local visual pass is claimed. The repository's separate GitHub Actions Chromium environment supplied the required actual-WebGL evidence without relaxing the local restriction.

**Completed browser acceptance:** [run 49214949182](https://github.com/Wh1tkr/queen-city-21/actions/runs/49214949182), reviewed source `dfaeb28d917adebb0b837d1f3dbd63730ad1b0d6`, CI merge `fefc3079d9f53f940f2d0caaddc6939a30441416`. Chromium 160.0.8195.19 / ANGLE Vulkan SwiftShader passed all seven focused runs and produced 30 complete page images. The [acceptance receipt](docs/CHRISTMAS_LIGHTING_ACCEPTANCE.json) records runtime and image hashes, exact observations and [artifact 16718429818](https://github.com/Wh1tkr/queen-city-21/actions/runs/49214949182/artifacts/16718429818).

- Matched desktop 1366×768, phone 390×844/DPR2 and tablet 1024×768/DPR2 images confirm that the cross-screen strand is removed without moving the table or controls. All six 3D worlds were inspected.
- Desktop/tablet images show warm tree bulbs turning off and returning. All three candidate profiles record draws 170→167→170 and preserve a real staged $25 wager, $975 cash, shoe and history. The phone's seated frame excludes the tree; it proves stable layout, not a visible bulb toggle.
- Camera drag/reset, Original 2D on/off/on, intentional fallback on/off/on and return to ready 3D passed. All six real-WebGL contexts have no page, console, local-asset or GL errors. The forced fallback has only its two expected context-creation messages.
- Candidate WebKit: core 37/37, session 13/13, worlds 27/28 methods, shared 18/20; 95/98 methods overall. One rotation method fails both subcases, plus coach-note and Ready cash-snapshot failures. Rotation and coach match the fresh unchanged-runtime baseline run 49214600883; Ready matches the earlier released-pilot run 49182464955 and remains intermittent. The candidate TriLux pass does not establish a fix. No assertion was removed or weakened.
- Native build-and-launch job succeeded. Chromium session checks were still running at this acceptance checkpoint; their separate status does not replace the completed Christmas visual gate. This release does not distribute a native app and does not certify physical-device GPU performance.

**Release scope verified:** only the accepted `index.html` and `table-scene.css` runtime blobs changed. The dated `PROJECT_STATUS.md` and `docs/WORK_LOG.md` were added on `gh-pages`; all 189 other production blobs were preserved. Those published handoff files are the explicitly dated pre-verification snapshot. The final deployment receipt and current handoff live on main, avoiding a documentation-only redeployment loop. No next runtime scope has been claimed.

### What the pilot changes

- A modeled salon with walnut joinery, stone surrounds, windows, bar, shaped stools, lounge furniture, ceiling detail and furniture contact shading.
- Six locally bundled scanned material maps, with source/license/hash records. The actual renderer supplies the Maker preview.
- Lower, wider Casino desktop framing and a separately checked portrait camera. The other five worlds keep their current design.
- Stationary-room reflections, excluding live cards/chips, and corrected graphics recovery. Context loss releases old GPU callbacks while preserving CPU scene data; restoration regenerates lighting and shadow targets.
- Raised, combined occupied Casino bet captions so wallet chips do not cover their amounts. Betting circles, chips, hit targets and other worlds' caption layout are unchanged.

This is a more detailed pilot toward believable environments, not finished photorealism. The skyline is still visibly stylized. Long Lucky Lucky payouts become small and condensed in split layouts. In the accepted phone split image, the initial L remains present but has only about one native pixel of left clearance. These are remaining readability/layout limitations, not claims of comfortable text at every size.

### Browser evidence

Actual 3D checks use isolated Chromium 158 with ANGLE/SwiftShader and mouse or trusted touch input. They are real WebGL checks at simulated viewport sizes, not physical Windows/phone/tablet GPU certification. An interactive cloud-browser fallback hand also passed, but is explicitly excluded from 3D evidence.

| Check | Confirmed result and version |
| --- | --- |
| Initial matched rendering | Baseline and corrected candidate at laptop, wide desktop, phone and tablet sizes; actual orbit/Maker views inspected |
| Final room geometry | Desktop/phone/Maker renders accepted; desktop scene reduced from 354,722 to 222,370 triangles and 236 to 224 calls **within the new pilot**. This is not an FPS claim or a reduction relative to the simpler public room |
| Mouse play, camera and worlds | Wager/deal, visible camera controls, left/right/rear views, and 13 world changes preserving the active cards and bankroll |
| Lifecycle and settlement | Warmed texture returns 44/44, two remounts 42/42, exact active-hand reload, split settlement/clearing at $950 and idle rendering; desktop `e739`, complete phone `a172` |
| Corrected graphics recovery | `a172`: uninstrumented loss/restore with pixel-identical images, clean GL/console/page/asset lists, clean Grove/Casino changes and 2D/3D destruction/remount; bank/phase/look preserved |
| Phone orientation and touch | `a172`: landscape, Sideways, explicit portrait restoration; one trusted touch creates exactly one $25 Main wager, bank $1,000 → $975, side bets zero |
| Final occupied desktop captions | `f702`: four actual wagers, Casino/Grove/Casino cache transition, large side payouts and occupied split views inspected; no chip/card/wallet occlusion |
| Active-card graphics recovery | `f702`: actual $22,400 bank, exact normalized cards/wagers/bank, four card labels, model count and selected look preserved; clean GL/console status |
| Final phone normal/caching | `1bff`: full names/amounts fit; actual touch wagers and $900 bank survive portrait/landscape/portrait and Grove/Casino changes. Returned portrait pixels are identical, with no errors |
| Final phone large payouts/split | `1bff`: actual touch stakes, exact $22,400 payout bank and $21,400 after split/first Stand; all names/amounts remain present and unoccluded. Final split side text is very small and the first L has minimal edge clearance. Source unchanged; no GL/console/page/HTTP/request errors |

The `f702` runtime moved the Casino caption row from y342 to y306 relative to the checked `a172` recovery/phone implementation. Accepted build `1bff6179f6ae` additionally fits the two outer occupied Casino captions inward in portrait: Lucky Lucky center 220/maxWidth 320, TriLux center 164/maxWidth 320 within their 384 px texture. Font, vertical position, Main/Buster and desktop captions are preserved; the cache includes the portrait fitting flag. Both changes include build stamping. The final room module is unchanged. Source hashes remained fixed during the completed runs. The initial black-reflection candidate, the old-context cleanup failure, and the first partly obscured Lucky Lucky row were rejected and corrected before publication.

See [the review](docs/WORLD_001_REVIEW.md), [graphics recovery evidence](docs/WORLD_001_RECOVERY.md) and [geometry review](docs/WORLD_001_GEOMETRY.md). A whole-page capture timeout also reproduced on the baseline. The focused helper therefore exports explicitly labeled native canvas pixels during paint; visible controls and state/error assertions remain real, while separate CI retains fresh whole-page captures. Readback time is not a device FPS measurement.

### CI and open limitations

The complete [f702 web CI run](https://github.com/Wh1tkr/queen-city-21/actions/runs/49182464955) passed core 37/37, both 13-test session groups, actual desktop/phone render capture, 30 Node tests and 7 Worker API tests. Worlds passed 24/27 and shared passed 18/20: overall WebKit 92/97, with the five documented failed methods (Christmas navigation, TriLux reachability, rotated Maker projection, coach-note and Ready cash snapshot). Worlds/shared reported zero unittest errors; the shared log additionally contains six cancelled Playwright route callbacks and disposed-request-context traces, so the log is not described as clean. No failing assertion was removed. These full-suite checks predate only the portrait-specific caption inset in `1bff`; its affected views passed the focused checks recorded in [the acceptance receipt](docs/WORLD_001_ACCEPTANCE.json).

The `f702` native job passed build, all 118 assets/extension checks, launch, the quiet-wager/Live Activity XCTest and Activity-log verification. The earlier `a172` native run built successfully but failed its simulator loopback document launch, skipping subsequent checks. A later success does not explain that failure; [native launch follow-up](docs/native-launch-followup.md) remains open. This pilot publishes web assets and does not distribute or certify a new native app build.

[Session handoff follow-up](docs/session-handoff-followup.md) also remains open: an intermittent double-passive condition is confirmed in released-main and candidate CI; later missing-game-instance and settlement-wait failures have no established earlier match. Three initial shared-game timing failures remain unexplained. Subsequent passes do not explain or fix those observations. Session code and tests are unchanged by this world update.

The final phone payout fixture required a separate completed run. Earlier attempts timed out at 45 seconds, once waiting for full load and later at DOMContentLoaded. They are not counted as passes and are distinct from the baseline-matched screenshot stall. The completed fresh run received its local HTML response promptly, then committed navigation about 33.45 seconds later; its cause remains unproven. The fixture preserves the complete shoe and intentionally restores $700 cash from $2,000 funds with $1,300 staged bets. These observations do not establish physical-device load times.

**Remaining WORLD-001 work:** the six-world realism target and Grand Casino readability follow-ups remain open. The current next action is recorded at the top of this file.

## Previous release: SAVE-001

The confirmed defect was an older tab's settings write rolling a newer $1,050 test bankroll back to $1,025 after two $25 wins while history retained both wins. SAVE-001 was merged, deployed and checked against served runtime bytes. The following records describe that prior release.

### SAVE-001 scope and ownership

| Work | Owner and scope |
| --- | --- |
| Save and session behavior | ChatGPT implementation owner: `session-guard.js`, `index.html` |
| Regression checks | Coordinated test work in `tests/`, including session ownership, atomic save storage, and existing save fixtures |
| Release packaging | Coordinated work in `sw.js`, `scripts/stamp_build.py`, `.github/workflows/`, native resource configuration, and test documentation |
| Shared handoff documentation | DOCS-001 established on main in [PR #28](https://github.com/Wh1tkr/queen-city-21/pull/28), merge `14b16cf`; update these records as SAVE-001 progresses |

These supporting tasks were completed within one feature release. No account, world or rewards feature was included.

### Implementation state

- Review checkpoint: `9ab7983cafb09bca6810424e2989ac129281231c` on `codex/desktop-session-safety`; remote trees were verified against the reviewed local source. This adds the confirmed late-owner-release correction to the earlier save implementation.
- Released build: `9b5837a270ee`; final dependency versions and stamp idempotence passed.
- The implementation adds cooperative tab ownership, guarded saves and actions, and a canonical checkpoint in `qc21-save-v1` containing version, revision, profile, table, and history.
- The existing profile/table/history storage keys are compatibility mirrors; they must not override a newer canonical checkpoint.
- Existing deterministic test fixtures edit the canonical checkpoint as well as its mirrors.
- Offline caching, content fingerprints, native resources, and CI coverage have been prepared for the session guard.
- CI runs independent worlds, core, shared/service and two session-browser groups. `scripts/run_browser_tests.py` verifies that all 97 WebKit methods remain assigned exactly once; the same 13 session methods also run in Chromium.
- The fixture follow-up is committed: wait for initialized game state after asynchronous startup, an actual completed history entry, and the old tab's passive replacement document after handoff. Gameplay assertions and existing operation limits are preserved. Current main handoff instructions were also merged into the review branch.
- Bounded failure diagnostics proved that the requester's deadline cancelled its queue just before the original owner released. The correction retains the latest explicit transfer intent after the five-second visible deadline. Late release completes the original request; newer requests, shared denial, storage blocking and destruction cancel it. Passive bystanders stay passive. Storage fallback stops frequent polling after the deadline.
- Five deterministic regressions cover late release and cancellation/ordering; a new browser case holds the owner through the real deadline, then verifies one-click continuation and exact settlement. All 55 earlier browser assertions remain, with 10 new assertions added.
- **Merged and live:** main `ee0a92778a25c53782f169f782bb7e7e9a92e9db`; release branch `ed2ca64b704b455cbea0f26792d1bb0b29055f77`. The [Pages deployment](https://github.com/Wh1tkr/queen-city-21/actions/runs/49171206230) succeeded. At 22:16:11 UTC, the public HTML, guard and service worker all returned HTTP 200 and matched the reviewed Git blob hashes exactly; the page reported build `9b5837a270ee`.

### Completed checks and remaining evidence

| Check | Latest known result |
| --- | --- |
| Node save-store tests | 13 passed in the current implementation session |
| Node session-guard tests | 17 passed on the corrected implementation; 30 Node tests total |
| Packaging syntax/configuration checks | Passed; final source build stamp was idempotent; native resource references checked |
| Existing fixture maintenance | Reload-readiness errors and guest-double history-read error are confirmed resolved in completed prior CI; current correction has an additional delayed-owner case |
| Earlier complete local Chromium recovery suite | 12 passed, 0 failed, 0 skipped; 382.707 seconds, before the new delayed-owner regression |
| Malformed-profile browser reproduction | Passed after validation fix: original saved bytes preserved, play blocked, no profile reset |
| Deliberate late-owner browser regression | Passed 1/1 in 44.051 seconds on local Chromium158; exact cards, wager, one payout/history entry and reload stability verified |
| Focused WebKit session/recovery CI | Corrected `9ab7983` passed all 13 tests in 89.322 seconds; [job](https://github.com/Wh1tkr/queen-city-21/actions/runs/49169208030/job/151255809029) |
| Backend API tests | All 7 passed on corrected `9ab7983` |
| Chromium session CI | Corrected `9ab7983` passed all 13 tests in 323.113 seconds on Chromium160, including both transfer cases; [job](https://github.com/Wh1tkr/queen-city-21/actions/runs/49169208030/job/151255809255) |
| Core/platform CI | Corrected `9ab7983` passed all 37 tests in 611.723 seconds |
| Broader browser CI | Corrected worlds group completed 27 tests with only baseline Christmas/rotation failure events; no errors. Shared/service completed 20 tests in 845.747 seconds: 19 passed, one baseline coach-note assertion failed. Ready, shared payout/reload and guest-double checks passed; no test errors/skips. A route callback reported a disposed request context during service-test cleanup; that test passed |
| Native iPhone build, launch, wager and Live Activity | Corrected `9ab7983` completed [native CI](https://github.com/Wh1tkr/queen-city-21/actions/runs/49169208034) successfully, including build, resources, launch, quiet wager/Home Screen and Live Activity |
| Public deployment of SAVE-001 | Succeeded for `ed2ca64b`; public HTML, guard and service-worker bytes matched the reviewed source, build `9b5837a270ee`, at 22:16:11 UTC |
| Post-deployment browser startup | Local direct browser navigation was unavailable (`ERR_EMPTY_RESPONSE`), so no additional live startup/reload pass is claimed. The first attempt also found a missing system browser binary. CI tested the exact deployed runtime; physical-device and Windows Edge checks remain unverified |

The results above are pinned to the reviewed runtime and observed deployment. Earlier interrupted browser runs do not count as passes.

Latest completed logic command: `node --test tests/session-guard.test.cjs tests/save-store.test.cjs` — **30 passed, 0 failed**. The earlier complete local browser suite ran `python -u tests/test_session_safety.py -v` with a separately installed Chromium executable and a 480-second outer timeout. The correction's focused late-owner case also passed. Isolated saves use Original 2D with WebGL disabled; these checks do not establish 3D performance, Windows Edge behavior, or physical-device behavior. Remote CI verifies the pinned review commit.

Known released limitation: if Web Locks are unavailable and a tab is killed without cleanup, its storage-only ownership record can leave the game blocked. The fallback deliberately does not force a takeover that could race an unfinished save. Do not describe this fallback as complete crash recovery.

The original combined [candidate workflow](https://github.com/Wh1tkr/queen-city-21/actions/runs/49162124204) and [unchanged-baseline workflow](https://github.com/Wh1tkr/queen-city-21/actions/runs/49161745646) reached the 30-minute job limit. Neither was a complete browser-suite pass. Both emitted some interface-test failures before cancellation; the parallel groups are intended to produce complete failure traces and preserve all coverage, not suppress those failures.

### Acceptance criteria

1. Two tabs cannot reproduce the confirmed bankroll/history rollback.
2. A staged wager survives takeover and reload exactly once.
3. A hand interrupted during deal, decision, dealer reveal, or payout resumes consistently without a second deduction, payout, or history entry.
4. The sole active tab reloads normally.
5. Unavailable/full storage and unavailable/rejected Web Locks cannot silently permit unsafe saves.
6. Holding a hand-action key does not make an unintended second decision.
7. Separate players at a shared table remain independent.
8. Offline and native packages contain the required session code and can recover saves.

**Current next action:** follow the current priority at the top of this file. The SAVE-001 implementation is already live; its separate reliability follow-ups remain open.

### Broader findings carried into follow-up work

- **Session handoff:** an intermittent double-passive condition is confirmed in both released-main and World-candidate CI. A later candidate also lost its game instance after the takeover readiness check; that failure location has no established earlier match. The session code and tests are unchanged, but the cause remains open. [Detailed evidence and next investigation](docs/session-handoff-followup.md).
- **Existing TriLux clipping:** an isolated branch based on unchanged runtime ran the original live-camera test twice. Both failed with the same TriLux right edge at 548.18 pixels, beyond the 441-pixel allowance. [Baseline run](https://github.com/Wh1tkr/queen-city-21/actions/runs/49169838367), branch `codex/save-baseline-camera-check`, head `6bdfd108`; only its test workflow differs from main. This establishes a pre-existing layout issue, whose cause and correction remain DESKTOP-001 work.
- **Christmas test navigation:** the test checks a Lighting control while still in Table styles. Correct the navigation before judging the lights.
- **Rotated Maker projection:** both orientations fail the same projected-motion threshold. The stronger orientation and live-camera restoration checks are not reached; diagnose the measure and rendering before changing an assertion.
- **Shared Ready assertion:** Cancel Ready keeps the staged wager. A production-handler replay showed host cash changing from $2,500 to $2,475 when the retained $25 wager message arrives, while authoritative funds and cash plus wager remain $2,500. These handlers are unchanged from baseline. The test races the two valid states; its failed CI snapshot did not capture every funds field. A stable check should wait for matching staged bets and assert total funds.
- **Shared coach note:** the expected explanatory text differs from current Settings text, also observed on baseline.
- **Native startup timing:** earlier runs sometimes failed the Take a seat window, also seen on baseline. The corrected candidate passed the complete native job; earlier timing evidence remains in the log.

## Agreed roadmap

| Order | Task | Release | Completion goal | Status |
| --- | --- | --- | --- | --- |
| 1 | SAVE-001 | Reliable saves and deliberate input | No stale overwrite, lost progress, duplicate settlement, or unintended repeated action | Live; fallback limitation and handoff follow-up documented |
| 2 | TABLE-2D-001 | Responsive 2D table overhaul | All 12 designs, phone/desktop proportions, crowded states and playable controls | Live; 12 layout/gameplay jobs passed, public bytes verified |
| 3 | WORLD-001 / WORLD-002 | 3D environment realism | Improved materials, lighting, depth and detail; six worlds validated | Live; all six improved and verified, remaining art limitations documented |
| — | CAMERA-001 | Full phone look-around | Up/down,360° yaw, safe Reset and complete newly visible views | Live; browser/source/visual/public verification complete |
| 4 | DESKTOP-001 | Desktop and tablet usability | Hosted table code, layouts and input | Complete and published; PR #41 |
| 5 | JOURNEY-001 | Player Journey | Goals and earned cosmetics | Complete and published; PR #42 |
| 6 | POLISH-001 | Broader polish and operation | Performance, customization and recovery | Queued |
| 7 | ACCOUNT-001 | One account across devices | Safe import and shared progress | Deferred to last |

Testing applies to each release. Deferring accounts is not a reason to postpone verification.

### Latest owner feedback

- **TABLE-2D-001 — all 2D tables:** completed and live. All 12 designs received the responsive overhaul described above; full approval and pre-publication browser review were honored.

- **DESKTOP-001 — hosted-table code:** the central equipment-row code is replaced in cinematic presentation by a compact header button opening Players. The released implementation preserves the existing 2D placement. Full code readability, invitations, laptop/phone/tablet orientations and crowded-hand usability passed focused browser review and are published in buildb09bb9726282.
- **DESKTOP-001 — camera reachability:** the specific historical post-Reset TriLux failure was resolved by commit `71dbf3f9d45fbf1b9e06c5024ac995a466a9c70a`: camera matrices update immediately, while DOM targets align on the next painted frame. The preserved bounds/accounting test passed without a skip in runs 49222907591 and the final TABLE-2D acceptance. Retain that post-render check; investigate any new layout failure from current evidence before changing the renderer.
- **WORLD-001 — believable worlds:** the owner reports that the new 3D environments look artificial. The visual target is convincing materials, lighting, object scale, depth and detail across the whole scene. Greater resolution alone does not satisfy this request. Assess representative actual renders and performance before accepting a redesign. WORLD-002 now publishes the reviewed six-world improvement above; remaining panorama resolution, simple terrain and procedural vegetation are explicitly documented. Future art work should use actual rendered comparisons and preserve that acceptance standard.

A read-only review of the unchanged live-baseline renderer found simple primitive silhouettes, generic finishes on several distinct surfaces, shared lighting/reflection treatment, limited grounding shadows for furnishing batches, and different perspective treatment for distant artwork. These are source facts and plausible contributors, not a visual diagnosis from the owner's device. Establish one representative world to a convincing rendered standard before extending the redesign. The held procedural draft is not automatically an approved solution.

The hosted-code and scoped reachability requests are completed DESKTOP-001 work. WORLD-002 addresses the six-world visual improvement within the scope and limitations recorded above.

### Decisions carried forward

- Keep GitHub as the source-code home and the existing public host during the account prototype. A hosting move alone does not synchronize saves.
- Reuse the existing Cloudflare backend where suitable; select a managed authentication provider during the account phase. No provider purchase or hosting migration has been selected here.
- Account continuity includes unfinished-game recovery and explicit device handoff. Shared-table/host-device transfer needs its own implementation milestone before claiming every mode continues seamlessly.
- Preserve existing local saves during account migration. Do not sum independent device bankrolls or duplicate allowances and history.
- Keep anonymous hand sharing separate from account identity and backup.
- Reward learning, exploration, and customization; Journey points do not change blackjack payouts or bankroll.

## Held drafts

| Draft | Local branch/checkpoint | Evidence limit |
| --- | --- | --- |
| Three native 3D backgrounds | `codex/desktop-world-clarity`, `d16a08c` | Syntax/geometry checks completed; full visual and performance approval incomplete |
| Player Journey | `codex/return-play-rewards`, `5666595` | Superseded by completed JOURNEY-001 / PR #42; do not merge this old draft. Cross-device synchronization remains ACCOUNT-001 scope |
| Claude full-screen Customize | `claude/project-thread-s7y1aq`, `6cb4de0` (on GitHub) | Superseded by Casino Maker and predates 3D; do not merge. Its extras (four-colour suits, confetti toggles, bet-stack neatness, lighting sliders) could be rebuilt in Casino Maker later |

These are local-only references from the earlier session, not public releases. Do not merge them into SAVE-001. If a draft is unavailable, use the requirements and repository history rather than assuming its code exists remotely.

## Repository and publication evidence

- TABLE-2D-001: reviewed runtime `9528c758805a4fed58fab4edfee1a969dba307dc`, merged PR #33 as `686d1d9fd54d6c38cfa900b0056808c998c372f5`, published `e2f20bdf18d7b3a15adbe4af5ebf8c8243dd1208`, build `dcf074d7548a`. Pages run 49226755392 succeeded; all 11 checked public responses matched accepted bytes. See the final deployment receipt.

- Original runtime baseline: `e94440faf8d97cd8aad8545b2c0f19f6add1812d`. The coordination documents were merged onto it as `14b16cf9ce375fb2878d7eb54d5da344dc0a53a3`.
- Previous live build: `806a6c998317` at release branch `94c1da018e6e48f259b507ebd112f99ce6ed5e47`.
- SAVE-001: reviewed head `9ab7983`, merged as `ee0a927`, published as `ed2ca64b`, live build `9b5837a270ee`. Only `index.html`, `sw.js` and `session-guard.js` changed on the release branch. All three public responses matched the reviewed blob hashes.
- WORLD-001: review `a0964d5`, merged as `a568566`, published as `df1db947`, live build `1bff6179f6ae`. [Pages deployment](https://github.com/Wh1tkr/queen-city-21/actions/runs/49185219108) succeeded; all 13 changed public files plus the guard matched reviewed blobs at 00:29:44 UTC.
- GitHub was rechecked for publication: public repository; PR #28, #29 and #30 merged. Refresh refs and open pull requests before new edits or publication. Automatic post-merge CI is separate from the completed candidate checks; the runtime is identical.
- An earlier graphics-branch publication attempt was rejected by automatic approval review; that draft remains held. This save-only release did not include it or the Journey draft.

- Dec 12–13 releases made before the work log began (PRs #11–#27, Claude and ChatGPT) were backfilled into the work log on 2026-12-14 from their merged PRs and Publish commits.

Use [docs/WORK_LOG.md](docs/WORK_LOG.md) for the decision and checkpoint history. Keep this file concise and current.
