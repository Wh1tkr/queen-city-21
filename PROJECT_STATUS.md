# Queen City 21 — project status

**Status snapshot:** 2026-12-14T06:20:39Z (UTC)\
**Current public release:** WORLD-001 Christmas lighting correction, build `8e8cff848439`\
**Active feature:** TABLE-2D-001 — browser accepted; publication in progress\
**Current owner:** ChatGPT on `codex/2d-table-layout`\
**Claim started:** 2026-12-14T05:17:30Z; prior verified publication below\
**Review:** [merged PR #32](https://github.com/Wh1tkr/queen-city-21/pull/32), reviewed runtime source `dfaeb28d917adebb0b837d1f3dbd63730ad1b0d6`\
**Main merge:** `7b488b76b911f1376e95bab9a32c398573cb070f`\
**Release branch commit:** `3ca90893f706eb68808c6e051bd1caba72f84e2e`\
**Pages deployment:** [run 49217593771](https://github.com/Wh1tkr/queen-city-21/actions/runs/49217593771), succeeded

This is a dated handoff, not an automatic deployment monitor. Refresh remote refs and open pull requests before continuing. The source branch, main merge, Pages deployment and observed public build are separate states.

## Current priority and publication state

### Browser acceptance complete — publication pending

Accepted source: `9528c758805a4fed58fab4edfee1a969dba307dc`, build **`dcf074d7548a`**. [Focused run 49225612008](https://github.com/Wh1tkr/queen-city-21/actions/runs/49225612008) completed 15/15 jobs: 12 layout/gameplay profiles, two pinned baselines and one real-WebGL camera regression without a skip. All 380 candidate images and 12 artifact ZIPs have verified hashes. Every profile reports zero geometry violations, page/console errors and failed local assets. The complete [acceptance record](docs/TABLE_2D_ACCEPTANCE.json) records source/runtime identities, image hashes, profiles and limits.

All 12 included 2D designs were reviewed in betting and active-hand states on phone and desktop. Floor, high-limit and custom table presets passed, along with actual wagering, undo/clear, split/hit/stand, long hands, large payouts, five-player side bets, paytable controls, Home/Training and orientation transitions. Final full-size review confirms that the previously failing laptop/tablet payout rows and both compact combined results are clear. Desktop retains the full receipt where it fits; the short result is selected only where required.

The candidate uses native pixel layout, bounded desktop controls, responsive cards and wallet, separate wager/info targets, arrangements for crowded tables, stable Christmas safe-area spacing and measured result/notice space. New CSS is included in offline, build and native resource packaging. Rules, settlement/shared protocol and 3D assets remain unchanged. Current-source WebKit session tests passed 13/13. Broader baseline and intermittent issues remain documented; no all-repository-green claim is made.

The authorized production release will overlay only `index.html`, `table-2d.css`, `sw.js` and this dated status/work log. It must preserve all 189 other production blobs, then verify Pages and public bytes before marking this task live. The last verified public build is still `8e8cff848439`. No new native binary is distributed.

### Active claim: TABLE-2D-001

The owner now prioritizes reviewing every 2D table on phone and computer and making substantial improvements to sizing and layout, with full implementation/publication approval. This supersedes the next-world priority for the current release. ChatGPT claimed `codex/2d-table-layout` from freshly verified main `7da4446557f6d815e9793669c6ebf38d594cf39d`; no open PRs were present. The current live release is unchanged.

Scope: inventory every 2D design and game-table preset; inspect actual phone/desktop views; improve responsive table composition, card and chip sizing, betting targets, hand spacing, menus/status, action controls and narrow/short-screen behavior. Preserve rules, payouts, saved state, the new Christmas fix, 3D/fallback behavior and user designs. Review active/split hands as well as empty tables. Accounts remain last.

Ownership: lead owns `index.html` layout integration and shared handoffs; a layout contributor owns the dedicated 2D styling; a browser contributor owns focused visual/regression tooling and its CI; a packaging contributor owns new dependency caching/stamping/native resource updates and source audit. Intended supporting files include `table-2d.css`, `sw.js`, `scripts/stamp_build.py`, relevant tests/workflows and iOS resource declarations if the dedicated stylesheet is used. Runtime edits start only after this claim. Actual browser acceptance and publication remain required.

Baseline checkpoint: all 12 `STUDIO_THEMES` designs share the current layout. Source inspection and a live cloud-browser desktop view confirm that classic root scaling selects the short-landscape rail on an ordinary desktop, enlarging its controls. A separate bounded GitHub Actions workflow now captures every design at 1440×900 and 390×844 in betting and active-hand states from pinned baseline `7da4446`. The harness passed static syntax/inventory checks; browser results are pending. This checkpoint changes no runtime file and does not publish the planned layout.

Candidate checkpoint, [draft PR #33](https://github.com/Wh1tkr/queen-city-21/pull/33): both baseline jobs in [run 49218730612](https://github.com/Wh1tkr/queen-city-21/actions/runs/49218730612) passed, producing 48 full-page images across every design and both phases. Their desktop/phone ZIP digests are `26881c8e9603978e06bcf2cc8923d156b510a3e1088542c159b5f893f96ca8e2` and `9e84260a9b49c9a03860f5c355ed848ba2259a6be6f8e5e884e59f2060a06959`. The first implementation uses a dedicated classic-only stylesheet, native-pixel table coordinates, bounded desktop composition, readable wager labels, a consistent wager/turn header, responsive action controls and per-hand card fitting. Short and rotated layouts retain dealer animation anchors. New CSS is wired into the build fingerprint, offline cache and native resource copy/checks.

Ten independent candidate jobs now cover Chromium desktop/phone plus narrow, short, safe-inset, landscape, small-landscape, tablet and wide sizes, and WebKit phone. They exercise real wagers, splits, hit/stand, long hands, large payouts, game-table presets and opponents. Candidate visual acceptance and these actual browser results are still pending; static checks alone are not approval to publish. The live build remains unchanged.

First candidate `60f2497` / build `545f25fb0913` is **not accepted**. [Run 49219425424](https://github.com/Wh1tkr/queen-city-21/actions/runs/49219425424) produced useful actual-browser images but stopped at a harness omission: the fixture retained completed hands and the helper failed to tap the real Next hand control. Independent visual/geometry review also found genuine layout issues: compressed dealer tracks overlapping hands on small/safe/tablet screens, Christmas landscape controls placed below the viewport, split amount/label collisions, and a stale badge position. Desktop's 26 images had zero reported geometry violations; this does not cancel the other failures.

The next candidate reserves the real height of card rows, keeps Christmas controls in the correct grid area, aligns the main amount with its chip stack, refreshes split fitting, and positions transient notices within a reserved clear-felt area. Short laptop/tablet decoration is reduced before shrinking cards. The harness now follows Next hand, strengthens portrait hand separation and native-badge checks, adds the 1366×768 laptop and Home/Training navigation, and splits the slower WebKit design/play checks into independent bounded jobs. No assertion was removed. Candidate acceptance remains pending; publication is still held.

Second candidate `a25945648bdf5e5a37bafb5689f5ca9f8c584348`, build `40c7e435a761`, is **not accepted**. [Run 49220290249](https://github.com/Wh1tkr/queen-city-21/actions/runs/49220290249) produced 328 candidate images. WebKit passed all 12 ordinary design views. Larger profiles completed the actual wager, split, long-hand, large-payout and five-player flows with expected bankrolls and no page/console/local-asset errors, but crowded layouts still clipped side amounts and wallet chips. On short/narrow screens, tapping a side-circle centre sometimes hit the expanded information icon and opened House rules. The full phone and WebKit play captures also show opponent rows and wrapped footer links pushing the user's wagers below the felt. These are release blockers.

The next correction compacts dense phone layouts, reserves readable payout/result labels, preserves full opponent names through accessible annotations, reduces repeated wager text and makes the wager centre and paytable icon distinct targets. The browser helper now checks the active Home/Training surface instead of the intentionally covered background table, and checks disabled-chip containment, result words, actual paytable open/close and wager-target selection. These are measured failure corrections, with the original gameplay/accounting paths retained. The candidate remains unpublished pending the next browser results.

Third candidate `911d2fda06dad9e5eca3568a9aa2cb338ee015d3`, build `54de73cd7386`, remains **unpublished and not fully accepted**. [Run 49221847702](https://github.com/Wh1tkr/queen-city-21/actions/runs/49221847702) completed all 12 candidate jobs and 372 images. Seven passed: Chromium desktop, laptop, phone, tablet and wide; WebKit phone designs and gameplay. All five remaining jobs finished the complete play and paytable flows before reporting only layout violations. Short-phone's remaining failure is a 6.86px wallet clip at a five-player held result; safe-phone's Christmas wallet clip is 12.80px. Narrow portrait and both landscape sizes still need occupied-table composition changes. No accounting or interaction gate was bypassed.

The fourth correction is restricted to those measured cases: count the Christmas strand consistently in classic height decisions, pair the active hand with its main wager on compact occupied tables, compact opponent metadata and unused decoration, reserve split payout space, and fit long hands to their actual column. Separately, a new broader-suite camera failure was traced exactly to a stale pre-reset DOM position. The unchanged renderer updates the camera before its queued paint pins the DOM. The camera test now waits for a rendered frame and DOM/anchor agreement before the same strict reachability assertion; a focused real-WebGL run is required. The previous rotation-test baseline failures remain open. Candidate 2's core 37/37 and WebKit save 13/13 passed; these are explicitly earlier-source results, not final acceptance.

Fourth candidate `71dbf3f9d45fbf1b9e06c5024ac995a466a9c70a`, build `fa849b068d1b`, is **not yet accepted**. [Run 49222907591](https://github.com/Wh1tkr/queen-city-21/actions/runs/49222907591) passed 11 of 12 candidate layout jobs and the separate real-WebGL camera regression with no skip. The 320×568 job completed all play and accounting checks but found six wallet chip boxes clipped by 5.421875px in the final five-player held result. Its dealer/player cards still exceeded the 44px floor: opponent result notes and the banner grew after the earlier fit. The fifth correction refits the final classic UI composition, and gives occupied side wagers a compact display beside the hand in crowded layouts. Betting targets remain full size. An additional real five-player round on the smallest phone and smallest landscape profiles combines main and all three side wagers, long cards, result display, actual open/Close of the moved active paytable icons and exact journal/bank checks; its actual browser result is still required.

Broader-suite qualification: candidate 2 core 37/37 and WebKit session 13/13 passed, as did its native build/119-resource/launch gate. Candidate 2 shared checks additionally timed out on the final sit-out transition after the guest-only hand. That test and the entire shared protocol block are unchanged, but the pinned baseline and candidate 1 passed it, so this is **not** labeled a known baseline failure. Candidate 3 shared job151425028319 passed both sit-out methods, including that final transition; its 20 methods finished with only the known coach assertion (19/20, no unittest errors). The candidate 2 timeout is an intermittent observation with unproved cause, not a claimed fix or exact baseline match. Previously documented rotation/coach/Ready failures remain explicit. No all-suite or physical-device performance claim is made.

Fifth candidate `278417d3791d85f73324bdaaa4c710df5df08d50`, build `9f018da66af4`, remains **unpublished and visually rejected**. All12 layout jobs (Chromium and WebKit), compact combined-side actual play, moved paytable controls and the focused camera check passed. Independent inspection of the two new combined-result screenshots found the long banner extending outside its reserved felt row into dealer/opponent text and the wallet. Passing geometry alone is not visual acceptance. The sixth correction keeps the original full headline/receipt for ordinary and 3D views, adds a separate short net/verdict presentation only on compact 2D tables, and reserves the actual logical result height. The original direct strong/small text contracts and accounting remain intact. The same captures now enforce visible result text within its reserved row and clear of cards, other labels and chips. No new scenarios or matrix jobs are added. Actual sixth-candidate validation is pending.

Sixth candidate `5368707b0b25902ef0f805c3b886b4c7b8cf9a7d`, build `697364f8a27a`, corrected the compact result overlap. Both compact combined-result images now show a38.80px summary inside the reserved row, with complete bank/journal and moved-icon checks passing. The full-receipt reservation exposed a remaining six-wallet clip on laptop and tablet; laptop's large split result has reached the44px card floor and its87px message row leaves the wallet22.31px below the felt. Tablet confirms the same large split result, with15.47px wallet clipping at the44px card floor. Publication remains held. The seventh correction chooses the compact result only if measured overflow remains after cards reach that floor; normal full receipts remain the default. Layout/hide reset that adaptive choice. The existing matrix and assertions are unchanged.

Candidate6 WebKit session qualification:12/13 methods passed; after-hit takeover timed out before the receiving game became active. Diagnostic timing matches the previously documented released-main post-lock-grant/abort/reload/both-passive condition, though the historical failure was a different initial-deal method. Guard and session tests are unchanged; this is an unresolved condition with no cause or fix claimed. The checkpoint retained its cards and hit decision; later recovery/settlement assertions were not reached. Do not turn an earlier or later-source pass into an all-suite claim.

The owner authorized continuing work and pushing updates live, moved accounts to last, selected photorealistic environments first, and required a browser check before publication. That browser gate completed before both the first Grand Casino pilot and this Christmas lighting correction were published.

**Live and verified:** [Queen City 21](https://wh1tkr.github.io/queen-city-21/) reports build `8e8cff848439`. At 05:13:16 UTC, the home URL and seven checked public paths returned HTTP 200 and matched the accepted bytes exactly: the page, stylesheet, unchanged renderer/session guard/service worker, and published status/work log. The [lighting deployment receipt](docs/CHRISTMAS_LIGHTING_DEPLOYMENT.json) records hashes, source/merge/release identities and Pages success. The release changes two runtime paths, adds the required two handoff files, and preserves all 189 other existing production blobs. This does not distribute a new native app. The earlier Grand Casino pilot remains documented in [its deployment receipt](docs/WORLD_001_DEPLOYMENT.json).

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

**Next action:** publish browser-accepted TABLE-2D-001 build `dcf074d7548a` and verify the public bytes. The remaining Grand Casino realism/readability work and hosted-code relocation remain queued. Accounts remain last.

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

**Current next action:** follow the current WORLD-001 next action above. The SAVE-001 implementation is already live; its separate reliability follow-ups remain open.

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
| 2 | WORLD-001 | Photorealistic 3D environments | Convincing materials, lighting, detail and sharpness; six worlds validated | Active; Grand Casino pilot live, further work remains |
| 3 | DESKTOP-001 | Desktop and tablet usability | Hosted table code, layouts and input | Queued |
| 4 | JOURNEY-001 | Player Journey | Goals and earned cosmetics | Queued |
| 5 | POLISH-001 | Broader polish and operation | Performance, customization and recovery | Queued |
| 6 | ACCOUNT-001 | One account across devices | Safe import and shared progress | Deferred to last |

Testing applies to each release. Phase 6 is not a reason to postpone verification.

### Latest owner feedback

- **DESKTOP-001 — hosted-table code:** the owner reports that the table number is in the middle of the 3D view. Source inspection confirms `#tcode` is placed in the equipment-caption row between Discard and Shoe, with no dedicated 3D relocation rule. Move it to an unobtrusive header location, keep the cards and central playing area clear, and retain easy access to the table code and invite action. Check laptop, phone and tablet layouts in both orientations; preserve the 2D layout. The relocation is requested, not implemented.
- **DESKTOP-001 — camera reachability:** fix the confirmed pre-existing camera/layout case that places the TriLux target beyond the viewport, and check other betting targets across supported layouts.
- **WORLD-001 — believable worlds:** the owner reports that the new 3D environments look artificial. The visual target is convincing materials, lighting, object scale, depth and detail across the whole scene. Greater resolution alone does not satisfy this request. Assess representative actual renders and performance before accepting a redesign. The Grand Casino pilot has actual render evidence above; it is not a completed six-world redesign.

A read-only review of the unchanged live-baseline renderer found simple primitive silhouettes, generic finishes on several distinct surfaces, shared lighting/reflection treatment, limited grounding shadows for furnishing batches, and different perspective treatment for distant artwork. These are source facts and plausible contributors, not a visual diagnosis from the owner's device. Establish one representative world to a convincing rendered standard before extending the redesign. The held procedural draft is not automatically an approved solution.

These requests remain in the ordered roadmap. SAVE-001 did not change their visual or layout behavior.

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
| Player Journey | `codex/return-play-rewards`, `5666595` | Model and responsive-modal checks completed; full integration and account synchronization incomplete |
| Claude full-screen Customize | `claude/project-thread-s7y1aq`, `6cb4de0` (on GitHub) | Superseded by Casino Maker and predates 3D; do not merge. Its extras (four-colour suits, confetti toggles, bet-stack neatness, lighting sliders) could be rebuilt in Casino Maker later |

These are local-only references from the earlier session, not public releases. Do not merge them into SAVE-001. If a draft is unavailable, use the requirements and repository history rather than assuming its code exists remotely.

## Repository and publication evidence

- Original runtime baseline: `e94440faf8d97cd8aad8545b2c0f19f6add1812d`. The coordination documents were merged onto it as `14b16cf9ce375fb2878d7eb54d5da344dc0a53a3`.
- Previous live build: `806a6c998317` at release branch `94c1da018e6e48f259b507ebd112f99ce6ed5e47`.
- SAVE-001: reviewed head `9ab7983`, merged as `ee0a927`, published as `ed2ca64b`, live build `9b5837a270ee`. Only `index.html`, `sw.js` and `session-guard.js` changed on the release branch. All three public responses matched the reviewed blob hashes.
- WORLD-001: review `a0964d5`, merged as `a568566`, published as `df1db947`, live build `1bff6179f6ae`. [Pages deployment](https://github.com/Wh1tkr/queen-city-21/actions/runs/49185219108) succeeded; all 13 changed public files plus the guard matched reviewed blobs at 00:29:44 UTC.
- GitHub was rechecked for publication: public repository; PR #28, #29 and #30 merged. Refresh refs and open pull requests before new edits or publication. Automatic post-merge CI is separate from the completed candidate checks; the runtime is identical.
- An earlier graphics-branch publication attempt was rejected by automatic approval review; that draft remains held. This save-only release did not include it or the Journey draft.

- Dec 12–13 releases made before the work log began (PRs #11–#27, Claude and ChatGPT) were backfilled into the work log on 2026-12-14 from their merged PRs and Publish commits.

Use [docs/WORK_LOG.md](docs/WORK_LOG.md) for the decision and checkpoint history. Keep this file concise and current.
