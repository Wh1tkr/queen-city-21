# Queen City 21 — work log

Append a dated entry at each meaningful handoff. PROJECT_STATUS.md is the current task board; this log preserves why the plan or implementation changed. Record only completed actions and clearly labeled proposals. Do not rewrite earlier results to make a later release appear previously verified.

## 2026-12-13T20:41:46Z — Shared handoff established (DOCS-001)

**Owner:** ChatGPT\
**Branch:** `codex/shared-agent-handoff`\
**Base inspected:** `e94440faf8d97cd8aad8545b2c0f19f6add1812d`

### Request and findings

The owner wants ChatGPT and Claude to work from the same repository plan, status, and instructions. A read-only inventory of the checkout and inspected `origin/main` found component READMEs, but no AGENTS.md, CLAUDE.md, shared status board, or handoff log. Existing README and component instructions were preserved.

### Decisions recorded

- Work one feature release at a time. SAVE-001 remains active.
- Priorities are reliability, cross-device accounts, desktop/tablet usability, graphics, Player Journey, then remaining polish and operation.
- Hold the earlier graphics and Journey drafts for their respective phases.
- Separate drafted, tested, committed, merged, deployed, and live-verified status.
- Use AGENTS.md for shared instructions, PROJECT_STATUS.md for current facts, and this file for handoffs. CLAUDE.md imports the shared entry points.

### Current implementation handoff

The save-reliability branch has an earlier local checkpoint `449493e` plus uncommitted work on canonical checkpoint storage and cooperative tab handoff. The implementation owner reports 11 save-store and 12 guard Node tests passing (root rerun: 23 passed, 0 failed). Full browser recovery verification is pending. Packaging and old deterministic fixtures have been adapted for the new save path.

The new checkpoint format and handoff are not yet merged or deployed. The graphics checkpoint `d16a08c` and Journey checkpoint `5666595` are local-only, held drafts with incomplete integration/visual verification.

### Publication and next step

This documentation is prepared in an isolated branch. No commit, merge, deployment, or live verification is implied by this entry. Update the final status before publication.

Next: finish SAVE-001's real-browser stale-tab, staged-wager, interrupted-hand, and failure-path checks. Record exact passing commands and remaining limits before preparing that release.

## 2026-12-13T20:51:05Z — Shared instructions merged; SAVE-001 opened for review

**Owner:** ChatGPT\
**Documentation:** [PR #28](https://github.com/Wh1tkr/queen-city-21/pull/28) merged into main at `14b16cf9ce375fb2878d7eb54d5da344dc0a53a3`\
**Implementation:** [draft PR #29](https://github.com/Wh1tkr/queen-city-21/pull/29), branch `codex/desktop-session-safety`, commit `094cdd7d2ee76b01e1001e4db54b2c8280e535a9`\
**Candidate build:** `1babd499d3c6`

The shared AGENTS.md, CLAUDE.md, status board and log are now available on main. The implementation branch is also on GitHub so either assistant can inspect the same source. The remote implementation tree matched the reviewed local tree before the branch was created.

SAVE-001 now commits profile, table and history together; coordinates cooperative tab handoff; pauses on failed writes; preserves unreadable canonical records; and ignores held action keys. Review found a malformed bankroll could cause startup to replace an existing profile with defaults. Canonical load and outgoing save validation now reject that case; an isolated Chromium reproduction confirmed the original bytes remained unchanged and play was blocked. The prior solo snapshot is intentionally retained during shared play, matching the existing save boundary.

Completed checks: **25 Node tests passed** (13 save-store, 12 guard/production-path); **12 focused Chromium tests passed** with no skips; malformed-profile reproduction passed; syntax, packaging and final build-stamp idempotence passed. The browser suite covers the exact two-win rollback, older-build legacy writes, staged bets, deal/Hit/reveal/payout interruptions, split/double stakes, held keys, and storage failures. Original 2D with WebGL disabled was used for persistence testing.

Remaining: full remote WebKit/service/shared-table/offline checks and the iPhone simulator build/launch are running. The storage-only orphan-owner limitation remains documented. No graphics or account work was started, and no live-game deployment occurred. Next contributor action is to inspect the linked workflows and resolve any concrete failures before the release decision.

## 2026-12-13T21:24:03Z — Compatibility evidence and parallel CI (SAVE-001)

**Owner:** ChatGPT; implementation branch `codex/desktop-session-safety`, [PR #29](https://github.com/Wh1tkr/queen-city-21/pull/29). Runtime checkpoint `094cdd7`; CI-only checkpoint `a6f2930`; runtime build remains `1babd499d3c6`.

The native app built and passed packaged-resource verification. Its first launch check failed before the main game document committed, with an initial-page timeout and native “Frame load interrupted” overlay. No guard execution or guard exception was established by that failure. The baseline also showed delayed startup. A single unchanged-SHA retry passed launch/OCR, the quiet-wager/Home Screen test (105 seconds, one test, zero failures), and Live Activity verification. No speculative runtime change was made for that failure.

The sequential candidate browser workflow passed all 25 Node tests, seven service API tests, and all 12 session-safety tests in WebKit, but its overall job was cancelled at the 30-minute limit before Chromium ran. The baseline workflow also exhausted its budget. Neither entire browser run is a pass.

The reviewed CI-only change splits all tests into independent WebKit worlds (27), core/platform (37), shared/service (20), and session (12) groups; Chromium runs the same 12 session tests. Both matrices let sibling jobs finish. The inventory runner rejects missing/duplicate module assignments and discrepancies with full discovery, and refuses the shared group without its real service endpoint. No assertion was removed. Static checks, inventory validation and negative checks passed. The new standalone WebKit session job subsequently passed all 12 tests in 98.094 seconds.

Failures emitted before cancellation included four methods also seen in baseline: Christmas lights, rotated Maker gestures, shared-table coach hints, and guest ready controls. The candidate additionally emitted failures/errors in the Maker-mode reload, menu-switch resume, live-camera play, and guest-double tests. Complete traces were unavailable from the cancelled run. Source review found older fixtures reading game state immediately after asynchronous reload and treating an existing empty history key as a finished hand. A focused fixture correction is being prepared; remaining failures must be classified from completed group results. Do not label them all as product regressions or all as harmless timing failures without evidence.

The live release branch is unchanged. The next handoff should record the fixture commit and the complete parallel CI results.

## 2026-12-13T21:30:28Z — Fixture synchronization committed (SAVE-001)

**Owner:** ChatGPT. [PR #29](https://github.com/Wh1tkr/queen-city-21/pull/29) now contains `9a56d337cb69a2ba0dfaea2852d347774c552ed5`; runtime build remains `1babd499d3c6`. Current main documentation was merged into the review branch so an assistant checking out that branch also receives the shared handoff.

Completed worlds-group logs confirmed `ReferenceError: Can't find variable: __bj` in two tests that read game state immediately after reload. Eight Python test files now wait for initialized active ownership at the affected entry points, or for one completed history entry rather than the existence of the startup-created empty history key. The separate Chromium session job passed 11 tests and failed one banner assertion while the old tab was navigating; its helper now waits for the replacement document's passive state with interval polling before the unchanged banner check.

All 413 assertion calls in the seven general fixture files were unchanged. Three focused Chromium fallback cases passed in 58.712 seconds; the initial-deal takeover case passed separately in 54.085 seconds after passive-state synchronization. Interval polling was then selected for the intentionally background tab; the latest full CI run verifies that final fixture revision. Syntax, whitespace and 96-method inventory checks passed. No runtime code was modified by these fixture changes.

The completed prior worlds group reported 27 tests with two readiness errors, a Christmas-control visibility failure and two rotated-camera subcase failures. The readiness errors are addressed by this commit. Christmas visibility and rotated-camera failures were also observed on baseline; the earlier live-camera failure did not recur in this group. Do not alter unrelated assertions to obtain a green result. Latest [parallel CI](https://github.com/Wh1tkr/queen-city-21/actions/runs/49166235093) and [automatic native CI](https://github.com/Wh1tkr/queen-city-21/actions/runs/49166235089) are running; the earlier native runtime pass remains documented above. No live deployment has occurred.

## 2026-12-13T21:36:29Z — New visual feedback and unresolved save gate

The owner requested a progress update, reported that the hosted-table number occupies the center of the 3D screen, and described the new worlds as artificial. DESKTOP-001 now explicitly includes unobtrusive table-code placement with easy invitation access. WORLD-001 now explicitly requires convincing materials, lighting, scale and depth, in addition to clarity. Source inspection found `#tcode` in the equipment-caption row with no dedicated 3D relocation rule. These are recorded requirements; no visual change has been implemented or published in this checkpoint.

Latest Chromium session CI on `9a56d33` passed 11 tests and timed out in `test_takeover_during_initial_deal_resumes_the_same_hand_once` waiting for the receiving tab to become active and initialized. It did not reach the old-tab passive-state assertion corrected earlier. The cause is unresolved; a narrow diagnostic run is collecting both tabs' states and ownership/navigation evidence without changing production code or time limits. SAVE-001 remains a draft.

Latest WebKit session CI passed 12 tests in 74.992 seconds. The prior parallel core group passed 37 tests; the prior shared group finished 20 tests with one history-read error addressed by the fixture change and one coach-note assertion failure also observed on baseline. The prior automatic native workflow passed again with unchanged runtime. Latest broader groups remain under review.

A separate source review classified the Christmas visibility failure as stale test navigation: the test stays in Table styles while the control is in the hidden Lighting section. It does not establish broken lights. The rotated-Maker failure remains unresolved: it measures projected equipment movement, with the same nonzero result in both orientations; subsequent orientation-equivalence and live-camera checks were not reached. No unrelated assertion or renderer was changed to obtain a pass.

## 2026-12-13T21:43:45Z — Bounded CI diagnosis and concrete visual follow-ups

[PR #29](https://github.com/Wh1tkr/queen-city-21/pull/29) now points to `19e6cdd714377ceea8a50925ae184d48f663a31f`. Its tree was verified against the reviewed local tree. Runtime build remains `1babd499d3c6`. Only test diagnostics and the latest main handoff documents changed.

The unresolved Chromium takeover case passed twice locally without runtime or timeout changes (59.385 and 55.059 seconds; receiving-tab readiness about 0.20 seconds each). Local Chromium is version 158; the failed CI run uses version 160, so local passes do not clear the CI failure. The test now captures both tabs' guard/game/gate/visibility/ownership/save state, recent navigation/errors, and Web Lock request/grant/abort/rejection events. Each tab's capture is limited to 1.5 seconds and lock queries to 300ms. The observer preserves the original request promise and callback result. A stalled-document/lock-query probe completed in 1.844 seconds; observer-contract checks, syntax, inventory, and unchanged assertion/wait checks passed. No test retries or weaker assertions were introduced.

The latest [diagnostic browser workflow](https://github.com/Wh1tkr/queen-city-21/actions/runs/49167773471) and [automatic native workflow](https://github.com/Wh1tkr/queen-city-21/actions/runs/49167773377) are running. The completed prior core group passed 37 tests. Its worlds group has only the baseline Christmas/rotated-projection failures; the two reload-readiness errors are confirmed resolved. SAVE-001 remains a draft, with no live deployment.

The owner's hosted-table-code and realism feedback is now in the shared roadmap and instructions. Source review confirmed the code label's equipment-caption placement. A separate read-only renderer review identified primitive silhouettes, generic materials, shared lighting/reflections, limited grounding shadows, and panorama/foreground perspective differences as plausible visual contributors. No rendered improvement, device validation, or graphics edit is claimed. WORLD-001 should prove one representative world through actual rendered comparisons before expanding the approach.

## 2026-12-13T21:57:09Z — Late-owner race corrected and published for CI

The bounded Chromium160 failure report on `19e6cdd` established the cause: the requester queued at 1.089 seconds, its deadline cancelled the request at 9.586 seconds, and the owner released at 10.105 seconds. Both tabs then stayed passive, with no held/pending locks and the canonical initial-deal checkpoint preserved. This was a real first-click continuation failure in the unreleased save implementation, not a missed animation-frame poll.

[PR #29](https://github.com/Wh1tkr/queen-city-21/pull/29) now contains correction `9ab7983cafb09bca6810424e2989ac129281231c`, build `9b5837a270ee`. The five-second visible deadline remains, but the original cooperative request survives while its explicit intent is still current. Newer requests, shared denial, storage blocking and destruction cancel it. Late owner release completes the original Continue. Passive bystanders and revoked reloads cannot acquire automatically. The storage fallback stops frequent polling after timeout and wakes on ownership events. Delayed request notifications consult the current request before making an active owner yield.

Five deterministic regressions cover late release, queued supersession, late shared denial, storage blocking and owner-removal ordering. Four fail against the pre-fix guard; all pass on the correction. The combined Node suite passed **30/30**. A new browser case deliberately withheld the owner notification through the real deadline, then released it once. It passed **1/1 in 44.051 seconds** on local Chromium158, preserving exact cards, shoe position, bank before/after settlement, one history entry and reload stability. Existing browser assertions were retained. Inventory is now **97 WebKit methods, including 13 session methods, plus those 13 in Chromium**.

Stamping was byte-for-byte idempotent. The guard URL/hash is `43479568a1d36002`; combined asset fingerprint `c09abe6a5a0f152e`; scene/CSS hashes are unchanged. Offline/core and native resources, workflow syntax, commands and script syntax were checked. The remote tree matched the reviewed local tree before publication. [Corrected browser CI](https://github.com/Wh1tkr/queen-city-21/actions/runs/49169208030) and [native CI](https://github.com/Wh1tkr/queen-city-21/actions/runs/49169208034) are running; no live deployment occurred.

Other completed evidence: `9a56d33` shared tests passed 19/20, leaving only the coach-note text failure also seen on baseline. `19e6cdd` core passed 37 tests. Its worlds group again showed Christmas-section and rotated-projection failures, plus an intermittent TriLux reachability failure that passed on a6/9a and failed on 094/19e with unchanged runtime; baseline status is not established for that case. Its native build/resources/separate launch passed, but XCTest relaunch failed the same Take a seat 20-second assertion seen on baseline. The document completed after that window; the screenshot artifact is from the earlier successful launch, so it does not establish the failure screen or the whole cause. No rerun was used to erase those results.

## 2026-12-13T22:11:09Z — Corrected recovery verified; baseline layout and assertion races classified

On review head `9ab7983`, build `9b5837a270ee`, **both complete recovery suites passed: 13 WebKit tests in 89.322 seconds and 13 Chromium 160 tests in 323.113 seconds**. Both the formerly failing initial-deal transfer and deliberate delayed-owner regression passed in the browser version that exposed the race. Root fetched the completed logs. The same candidate passed all 37 core/platform tests and the full native build/resource/launch/wager/Home Screen/Live Activity job. Shared/service browser checks remain in progress; the combined Node and API steps passed. No live deployment has occurred.

The isolated baseline branch `codex/save-baseline-camera-check` at `6bdfd1089f3b6d413f03512b9d61587991a6f5e3` changes only its workflow from main `49b56da` (runtime still `e94440f`). A branch-specific push trigger ran the unchanged original camera test twice in one suite, with Playwright 1.66.0/WebKit and a ten-minute cap. Both executions failed identically: the TriLux right edge at 548.1812744140625 exceeded the allowance of 441. The suite retained both failures (2 tests, 2 failures, no errors/skips, 140.516 seconds). Root verified the commit diff and completed logs. This confirms pre-existing clipping; it does not diagnose its layout cause. The current corrected worlds group passed that case and retained only the known Christmas/rotation failures.

A separate read-only shared-table investigation traced the Ready cancellation assertion. The guest keeps $25 staged; the host first receives unready (cash $2,500, bets $0), then a delayed bets update (cash $2,475, bets $25). An isolated replay of the production handlers preserved authoritative funds of $2,500 and cash plus wagers of $2,500 throughout. All five relevant handlers are identical to baseline. The test's immediate bare-bank assertion races that legitimate update. The failed CI assertion itself omitted wager/funds fields, so the replay is not a claim to have observed every accounting field in that run. No runtime or test assertion was changed for this finding.

The shared plan now records the hosted-table-code placement, confirmed clipped target, and visual-realism work explicitly. The release branch remains separate from the public game while the remaining result and publication decision are completed.

## 2026-12-13T22:13:11Z — Final shared result and SAVE-001 release disposition

The corrected head `9ab7983` completed the shared/service group in 845.747 seconds: **19 of 20 browser tests passed**, with the sole assertion failure being the known baseline Settings coach-note text mismatch. The original Ready cancellation test, guest-double test, and both shared payout/recovery checks passed. No conservation assertion was changed to obtain those passes. All 30 Node tests and seven service API tests also passed. A request-context-disposed callback was logged during the final service-test cleanup; the test itself passed, with no unittest errors or skips.

The completed corrected candidate therefore has passing WebKit and Chromium recovery suites, core/platform checks, relevant shared-game accounting/recovery checks, and full native checks. Independent implementation review identified no remaining SAVE-001 blocker. The overall browser workflow remains red for the explicitly recorded baseline UI/test failures; none were suppressed. The storage-only orphan-owner limitation remains.

The release decision is to proceed through the normal PR merge and publish only the reviewed runtime changes (`index.html`, `sw.js`, and the new `session-guard.js`). All other existing runtime assets match the live baseline. A merge, deployment, and observed live build must still be recorded separately; this entry does not claim they have occurred. The hosted-table code and world-realism requests remain queued in the shared roadmap.

## 2026-12-13T22:16:45Z — SAVE-001 merged, deployed and live bytes verified

PR #29 was marked ready and merged normally as `ee0a92778a25c53782f169f782bb7e7e9a92e9db`, preserving the current main handoff documents. The merged runtime exactly matched the reviewed `9ab7983` tree; only the newer status/log differed from that checkpoint. No additional runtime change or weaker test was introduced for release.

The release was assembled from the three reviewed Git blobs on top of the existing `gh-pages` tree. Its exact tree `47e7db50e8c0a7841ef4d3adc8a80216c08b65c1` was computed locally and matched the remotely created tree before the branch moved, with an expected-head lease. Release commit `ed2ca64b704b455cbea0f26792d1bb0b29055f77` changes only `index.html`, `sw.js`, and the new `session-guard.js`. Existing graphics and other assets are unchanged.

[Pages run 49171206230](https://github.com/Wh1tkr/queen-city-21/actions/runs/49171206230) completed successfully. At **22:16:11 UTC**, no-cache HTTP reads from the public game returned 200 for all three files. The HTML reported **Queen City 21 · 9b5837a270ee** and guard version `43479568a1d36002`. Served Git blob hashes matched exactly:

| File | Reviewed and served blob |
| --- | --- |
| `index.html` | `c0fefec729d1c91bd093faa7e10abb324f5e7295` |
| `sw.js` | `c28970c75ae4d32be4de3748a497e264908feee0` |
| `session-guard.js` | `dca3439bd605ac9ad15cf4cf8e4b8e4e20930b98` |

A post-deployment local browser smoke could not navigate to the public site (`ERR_EMPTY_RESPONSE`). The initial system-browser attempt also found a missing binary; the previously used isolated Chromium executable launched but hit that network error. Neither attempt reached game assertions, so neither is claimed as a live startup pass or a game regression. The deployment verification is the successful Pages run and exact served-file comparison, supported by the completed candidate browser/native tests. No actual Windows laptop or physical phone/tablet validation is claimed.

SAVE-001 is complete and live within the documented scope and storage-only orphan limitation. ACCOUNT-001 is next in the agreed order and remains unclaimed. The hosted-table-code relocation, clipped betting target and world-realism requests are explicitly recorded; they were not implemented by this release. The shared Claude and contributor entry points remain on main.

## 2026-12-13T22:30:21Z — WORLD-001 implementation started after priority change

The owner explicitly moved account development to the bottom of the list, selected photorealistic environments first, and previously authorized continued work with live updates. Earlier replies had only reviewed source and changed the roadmap; no new graphics had been implemented. The active implementation now starts from freshly fetched main `c6a35a1736ce69e0d0571926cd2c40f2740fd548`; public branch remains `ed2ca64b704b455cbea0f26792d1bb0b29055f77`, and no open PR was present.

Claim: ChatGPT on `codex/world-realism`. The lead owns renderer integration, materials and lighting. Supporting work owns a new isolated casino-room builder, actual-WebGL baseline/candidate captures, and required offline/native/build packaging. The baseline was pinned separately before edits. The first deliverable is a complete Grand Casino pilot with coherent architecture, believable surfaces, lighting and grounding, reviewed at desktop, phone and tablet viewports before publication. Accounts remain last. No graphical improvement or deployment is claimed at this starting checkpoint.

## Entry format for future handoffs

Use a UTC timestamp, task ID, owner, branch/base and resulting commit when available. State the problem or decision, changed files/behavior, completed validation, pending checks or blockers, merge/deployment/live-build evidence, and the next concrete action. Link the relevant pull request or workflow only after its existence is verified.


## 2026-12-13 — WORLD-001 candidate implementation

Owner: ChatGPT; branch `codex/world-realism`. Grand Casino now has a dedicated room module, scanned dark-wood and marble materials, world-scaled surfaces, native cylindrical grain on flutes, room reflections, ceiling/contact shading, a slimmer table base, and desktop-specific framing. Accounts remain last. Runtime assets are included in offline caching, fingerprints and native bundle checks.

The first actual render exposed fully black PBR surfaces. GPU readback confirmed invalid reflected radiance; CubeCamera to PMREM filtering fixes the data path. Diagnostic renders and temporary bypass code were not accepted for publication. The temporary bypass has been removed. Corrected candidate `b25866195227` is undergoing viewport and lifecycle checks. Node save/session checks passed30/30, the existing offline test passed in Chromium, and stamping is idempotent. Native/WebKit CI and the owner's newly required interactive browser walkthrough remain pre-publication gates. No graphics release is live at this checkpoint.

## 2026-12-13T22:55:00Z — WORLD-001 final source freeze and browser checks

Draft PR #30 initially contains corrected commit `30418158c053cc3c7a5aa1f3bc3904c927b92fc1`. Its four real-WebGL viewport captures completed cleanly, with desktop orbit and Maker views also inspected. A separate phone comparison selected seated pitch 0.53 to bring the bar into view without the felt compression of 0.45. The final source is stamped `5478f90c57d0`, also including a Maker thumbnail exported from the actual room and reflection recapture on WebGL context restoration.

The requested interactive cloud-browser check reached the isolated HTTPS review build, but its browser reports WebGL disabled. One complete fallback hand passed, including a $25 wager and exact $1,025 bankroll after a dealer bust. This is explicitly fallback evidence. A separate working Chromium/SwiftShader browser is running the final 3D interaction, camera, world-switch, reload, settlement and context-restoration checks. An earlier screenshot timeout occurred while two software-GPU tasks were concurrent; that interrupted run is not a pass. The final run is serialized.

The known black-frame candidate is now rejected by an actual screenshot-luminance check; the check accepts both baseline and corrected captures. The Chromium CI session job now also captures desktop and phone screenshots and uploads the evidence without altering the 97-method browser suite. Initial candidate session CI passed all 13 WebKit and 13 Chromium tests. Final stamp idempotence, exact versioned dependencies and native/offline assets passed source inspection. Final browser/CI results and publication remain pending. See `docs/WORLD_001_REVIEW.md`; accounts remain last.

## 2026-12-13T23:04:00Z — WORLD-001 graphics recovery and bounded browser diagnostics

The source candidate is now `c39380f1e13e`: graphics-context restoration recreates the generic PMREM lighting target before recapturing the Casino reflection. One source canvas is retained per mount, replaced targets are disposed, and destroy resets the retained references. This avoids preserving empty render-target contents after context loss without accumulating a new source texture on every restoration.

The real3D browser passed actual chip selection, exact wager/bankroll, visible Deal and the deterministic active-card assertions. Whole-page screenshots after fixture reload timed out twice, including with one GPU process. A targeted diagnostic showed a resting renderer, unchanged state, clean WebGL status and no unfinished animations at the delayed capture; animation disabling also timed out. These are incomplete capture runs, not accepted full walkthroughs. One baseline comparison and one fresh-page capture are being used to isolate the failure.

CI for initial corrected `30418158` passed core 37/37 and the complete native job in addition to both13-test session suites. Worlds failures match recorded baseline Christmas, TriLux clipping and rotation cases. The subsequent WebKit session job `151275856624` on `fa323b95` had one takeover error: both tabs became passive while the saved round remained correctly settled. A historical released-main job `151262007502` contains the same condition in an initial-deal takeover. The session runtime and tests are byte-identical; this predates WORLD-001, but its cause and correction are unresolved. No hypothetical session fix is included in this graphics candidate. A separate reliability follow-up will preserve the traces and remaining questions. Publication is still pending.

## 2026-12-13T23:12:00Z — WORLD-001 capture evidence and camera-contract correction

Runtime remains `c39380f1e13e`, reviewed remote source `f0eaee9d0a69a816231f45743e59e654c1e2f797`. The active-hand whole-page screenshot stall also reproduced on the unchanged baseline. Both baseline and candidate produced valid native WebGL-canvas images with unchanged hand state; a fresh current page also produced a whole-page active-hand capture. The focused lifecycle utility now exports and labels actual canvas pixels during paint, excluding page UI from those images. It still operates visible controls and preserves all game-state, error, visibility, resource and context-recovery assertions. Fresh whole-page CI captures remain unchanged. A test-only gl.finish attempt did not solve the timeout and was removed.

The live-camera test's final reset compared Grove with a Casino home anchor. Because the intentionally adjusted Casino portrait camera differs from Grove, the test now records Grove's seated anchor before its zoom/orbit sequence. Numeric movement/reset thresholds, original Casino checks, exact split accounting, card placement and final betting-target reachability assertions are unchanged; all97 methods remain assigned. The revised contract still needs the normal browser run.

`docs/session-handoff-followup.md` preserves the historical double-passive condition and the separately observed current stale-tab missing-game-instance error without claiming a fix. Initial World shared CI had three new Ready/sit-out timeouts; the later candidate passed both sit-out cases and failed only known coach-note/Ready cash-snapshot assertions. These fixtures use 3D, so the first timeouts remain performance-relevant unresolved observations. No failing assertion is removed or relabeled as a proven baseline condition. Full final-source browser and CI results remain pending; the public branch is unchanged.

## 2026-12-13T23:32:00Z — WORLD-001 accepted room budget and final browser checks

The accepted candidate is build `e739884a764b`, room SHA256 `9485183310a184cc0e974b8bdaa028ac03982db0c76343c7a62af458c6e1e4dc`. Matched actual desktop/phone/Maker renders accepted the isolated geometry reduction after fixing a bottle-label facet intersection. Desktop scene cost fell from 354,722 to 222,370 triangles and 236 to 224 calls; phone from 351,314 to 220,866; Maker from 352,940 to 220,716. Textures, room layout and lighting remain the same. These are renderer counters, not physical-device frame rates. The final preview is exported from the corrected Maker render.

The previous runtime completed mouse wagering/dealing, visible camera controls, three orbit views and all-world transitions without altering the active hand. Texture identity diagnostics proved old room-floor resources were removed and identified two bounded warmup allocations. The smoke retains exact return-count equality after a documented Volcanic-to-Casino warmup. Final frozen source is now checking remaining lifecycle, exact split settlement, graphics recovery and trusted touch behavior. Source-only native/offline paths, dependency hashes and two-pass stamp idempotence passed. The earlier offline browser pass belongs to runtime `c39380f1e13e`.

Current review head `5847f66` completed core 37/37, WebKit session 13/13 and the native build/118-resource/launch/wager/Live Activity job. Chromium had one post-takeover settlement wait error and skipped its subsequent render step; the immediately preceding runtime-identical head passed both session and render steps. The new error is preserved in the separate handoff follow-up. Main and the public branch are still unchanged; no production publication has occurred.

## 2026-12-13T23:44:00Z — WORLD-001 browser defects found before publication

The frozen `e739884a764b` desktop run passed actual wager/deal, exact warmed returns and remount counts, same-hand reload, split settlement and clearing at $950, and idle rendering. It found a real caption occlusion at the lower Casino angle and GL1282 after forced context restoration. The room visibly returned, but a pass-through diagnostic traced old PMREM framebuffer/texture deletion after Three rebuilt its GPU managers. A subsequent world change and destroy exposed the same stale-callback lifetime problem in textures, buffers and vertex arrays. Restored pixels and look settings matched before loss; the cleanup errors were still release blockers.

New candidate `a1724de36e19` moves occupied Casino names/amounts onto the existing visible upper row and includes the layout flag in its caption cache. Context loss now discharges owned GPU disposal callbacks while preserving CPU scene data, includes otherwise-untracked instance and shadow objects, removes only the two generated lighting targets, and guards stale canvas events. The existing restore path regenerates both lighting maps and shadows. Renderer SHA256 is `ed6ee4c60e790d8ca508369d43c79641fc7bf8aa744af26330a76ffc834044d8`; index is `80a2ed8b94d58652d1958d772db5c9a7ae0ca6cd48613bd26bc1517d38fc08e4`. The room module and actual preview are unchanged.

Uninstrumented acceptance is now running for the precise recovery sequence, affected captions and remaining phone checks. No production update has occurred. The preceding `ee9c2234` CI passed both13-test session browsers and actual desktop/phone render capture; worlds completed with only the recorded three baseline failure methods. Normal render passes do not replace the failed recovery check.

## 2026-12-14T00:02:30Z — WORLD-001 corrected recovery and phone acceptance

Uninstrumented `a1724de36e19` graphics recovery passed: pixel-identical images, ready scene, clean GL/console/page/asset results, unchanged bank/phase/look, and clean subsequent world disposal plus 2D/3D remount. The complete focused phone run passed warmed44/44 and remount42/42 counts, exact active-hand reload, split settlement/clearing950, idle rendering and landscape/Sideways/portrait restoration. A trusted touch placed exactly one25 Main wager, bank1000→975, side bets zero. Source hashes stayed unchanged.

The all-four-occupied Casino image found one remaining caption occlusion: the white1 wallet stack covered part of the first Lucky Lucky word. Current `f70212767521` changes only the Casino occupied text row y342→y306 and stamps the build; font, footprint, camera, chips, raycasting and other-world captions are preserved. Its first actual four-wager Casino image passed independent visual review with all four captions fully visible. Long-payout/split images and active-card context recovery are the remaining browser checks. The helper now permanently checks post-context world changes and old-context destruction errors, without weakening assertions.

`a172` CI passed core 37/37, both13-test session groups and desktop/phone render capture. Its worlds failures remain the recorded baseline methods; shared is pending. Native build/resources passed but launch failed after a loopback HTTP 200 response and main-document timeout; wager/Activity checks were skipped. The native implementation/workflow are byte-identical to the prior full `e739` pass, but this failure's cause is unresolved. See `docs/native-launch-followup.md`. No native distribution is claimed. The planned release remains the web asset update, and the public branch has not moved.


## 2026-12-14T00:25:36Z — WORLD-001 browser acceptance complete

Accepted runtime `1bff6179f6ae` preserves the final room/recovery/desktop behavior and fits only occupied outer Casino captions inward in portrait. Lucky Lucky uses center 220/maxWidth 320; TriLux center 164/maxWidth 320. The font, y306 row, circles, chips and hit targets are unchanged; the cache includes the portrait mode. The initially clipped `f702` phone image was rejected. The final 390×844 images pass independent normal, orientation, world-return, actual-payout and occupied-split review. Returned portrait pixels were identical. Real side payouts reached $22,400; Split/first Stand left $21,400. No GL/console/page/HTTP/request failures were recorded in the completed phone payout run and source hashes stayed unchanged. The initial L remains present in the split image at native x1–2, but the tight edge and very small split side text remain documented polish limits.

`f702` desktop normal/payout/split and active-card context recovery passed. Earlier `a172` uninstrumented recovery, post-restore disposal/remount, complete phone lifecycle, exact settlement, orientation and trusted single-touch checks remain applicable to unchanged code. `docs/WORLD_001_ACCEPTANCE.json` pins final hashes and records only completed cases with their source versions. No extra full-world or lifecycle suite was repeated for the portrait text-only correction.

Two payout setup reload attempts remain incomplete:45-second full-load and DOMContentLoaded timeouts. A fresh isolated phone case completed with unchanged limits. Its document was fulfilled promptly, followed by about 33.45 seconds before navigation commitment; the cause remains unknown. Source review confirmed a valid 416-card fixture and correct $2,000 funds/$1,300 staged bets/$700 cash restoration. This is not the baseline-matched screenshot stall, is not called fixed, and does not establish physical-device performance.

Completed `f702` CI: WebKit 92/97 (core 37/37, session 13/13, worlds 24/27, shared 18/20), Chromium session 13/13 plus actual desktop/phone render passes, Node 30/30 and Worker API 7/7. The five failed WebKit methods retain the documented Christmas/TriLux/rotation/coach/Ready conditions. Shared also logged six cancelled route callbacks and disposed-context traces. Native build, 118 assets, launch, quiet wager/Live Activity and Activity verification passed; the earlier `a172` launch failure remains open. No assertion was weakened and the suite is not described as all green.

The independently reconstructed 13-path web release tree is `85d7b3041578cb36c5d60b6d822fadc58a07a20f` over current production `ed2ca64b`. It preserves all 178 other production entries, including the session guard. Two-pass stamping reproduces `1bff6179f6ae`; all 30 fingerprint assets and four dependency versions match. Main merge, deployment and served-byte verification are still separate next steps. Accounts remain last; the other worlds and hosted-code relocation are queued.


## 2026-12-14T00:29:44Z — WORLD-001 web pilot published and verified

Reviewed source `a0964d562eac66466c7d96bd7dd60fc6d8c63d1f` has the exact local reviewed tree `f0d1f8c1b21510d2b95dc62c3ad0ad4fc4c8b447`. PR #30 was marked ready and merged normally as `a568566080d83ed4180228c17f067e56e0d13fa7`; its tree matches that reviewed source exactly. No failing check was removed. The merge used the normal expected-head API, and the subsequent release ref update used force=false.

A fresh production-head check still found `ed2ca64b`. The 13-path web patch created the independently reconstructed tree `85d7b3041578cb36c5d60b6d822fadc58a07a20f`, preserving all 178 other production entries. Release commit `df1db9473751ebae8695d46309d2626b53799508` advanced `gh-pages` with expected-head verification and force=false. Pages deployment 49185219108 succeeded.

Public verification at 00:29:44 UTC returned HTTP 200 for all 13 changed files plus `session-guard.js`; every Git blob hash matched the reviewed source, and HTML reported `Queen City 21 · 1bff6179f6ae`. The complete record is `docs/WORLD_001_DEPLOYMENT.json`. This is post-deployment byte verification, not an unperformed live-browser playthrough. Browser acceptance occurred before publication on the exact runtime bytes.

The Grand Casino pilot is live; the other five worlds, stylized exterior, tiny/tight split side labels, physical-device performance evidence and separate reliability/native observations remain open. Hosted-code relocation stays in DESKTOP-001 and accounts remain last. No next runtime task has been started.

## 2026-12-14T00:58:00Z — Backfill: Dec 12–13 releases made before this log existed

**Owner:** Claude (documentation only), branch `claude/project-thread-6pp9ur`, base `8f11aa2`\
**Why:** this log began at 2026-12-13T20:41Z. The releases below were already merged and published, but had no entry. Each item was checked against its merged pull request, its main commit and its `gh-pages` "Publish" commit. Builds are the `BUILD` value named in that Publish commit. No runtime file changed in this entry, and nothing here is newly verified on the live site.

### Claude work, 2026-12-12 (UTC)

| PR | What changed | Main merge | Publish (`gh-pages`) |
| --- | --- | --- | --- |
| #11 | A guest's bought chips are added only after the host confirms them | `9d1fbb8` | `c5e8689` |
| #12, #13 | Sit out at a shared table without leaving (keeps seat, chips and connection); #13 removed accidentally committed bytecode | `d3356d0`, `faa9928` | `8f66b5c` |
| #14 | Three-AI playtest fixes: side bet capped at the main bet, guests can cancel Ready and see who is ready, host reminders, daily seeded shoe and streak, 22 skill badges, Solo/Shared stats split, hand-history filters, coach "why" notes, tap to speed up, side-bet paytable "i" | `84e24b7` | `fb2d302` |
| #15 | No coach hints, mistake popups or insurance tips at tables shared with friends; Training room closed during a shared hand | `75e8218` | `114b00f` |
| #16 | Round result banner shown once at one size and glides into place | `26aa0e6` | `1f9ac49` |
| #17 | Card styles: Classic, Old and worn, Modern, Black and gold (Customize › Card style) | `fb3431f` | `7c8c799` |

### ChatGPT/Codex work, 2026-12-13 05:39Z–17:39Z (UTC)

| PR | What changed | Main merge | Publish and build |
| --- | --- | --- | --- |
| #18 | Table Studio: themes, felt textures, rail materials, lighting, chips, card edges and saved looks | `9f78580` | `ce2f8fe` |
| #19 | Cinematic 3D table (bundled Three.js, `table-scene.js/.css`) with live customization and a phone layout | `6944aac` | `c14deac`, `b3a4bdef7e0a` |
| #20 | Six 3D worlds with orbit and zoom, and physical game objects | `2fb43a3` | `ec47b18`, `af4e8dfa8898` |
| #21 | 3D table stays active throughout play | `35593f9` | `094aa65`, `d4ced2febde0` |
| #22 | Original 2D and Immersive 3D selectable everywhere | `7f2ddd2` | `5a61713`, `befe77e08cff` |
| #23 | Unique 360° panoramas replace mirrored world tiles | `8b53450` | `eae8031`, `012f2b30afaf` |
| #24 | Casino Maker rebuilt as the single 2D and 3D appearance editor (replaces Table Studio's screen) | `2355b9b` | `e36e9cc`, `2cd781b9c384` |
| #25, #26 | Betting circles and wallet chips on the 3D felt, compact wager/turn header, dealer deal/peek/reveal/split/collect animations repaired; tests aligned | `ef58fb8`, `1bb8361` | `8ae586a`, `ec9d55ee6d02` |
| #27 | Casino Maker redesign and 3D play stability | `e94440f` | `94c1da0`, `806a6c998317` |

These commits carry no detailed body text, so this table is drawn from PR titles and commit subjects only. Their test results were not recorded at the time and are not claimed here.

### Parked Claude draft (not merged)

`claude/project-thread-s7y1aq` (head `6cb4de0`, based on `fb3431f`) holds a full-screen Customize rewrite with a lobby button. Casino Maker (#24/#27) superseded it, and it predates the 3D rewrite, so it should not be merged. Ideas in it that Casino Maker still lacks as of `8f11aa2`: four-colour suits, confetti/sparkle toggles, bet-stack neatness, and brightness/warmth/spotlight/edge-shadow sliders (Casino Maker has four lighting presets). If wanted, rebuild them inside Casino Maker as a queued POLISH-001 item.

### Gaps found while backfilling

- The two held drafts in PROJECT_STATUS.md (`d16a08c`, `5666595`) are not present on GitHub. They exist only on the machine that made them.

**Next action:** unchanged; see PROJECT_STATUS.md. From now on, every Claude change appends an entry here, following AGENTS.md "Leave a usable handoff".

## 2026-12-14T04:46:00Z — WORLD-001 Christmas lighting follow-up claimed

Owner: ChatGPT; branch `codex/christmas-world-lighting`, base `d855400dbf8c5e3f43d9701d7fce1ac7cc8ef498`. Fresh main/gh-pages refs and the empty open-PR list were checked before claiming. The owner requested a correction to Christmas lights that look out of place in the 3D worlds.

Source inspection identifies the screen-attached DOM strand remaining visible in the ready 3D Christmas Lodge, which already contains physical tree bulbs. Intended change: hide that overlay in ready 3D, retain physical Lodge lights and their existing setting, and preserve the Original 2D and lightweight fallback strand. Other worlds already suppress the overlay. Intended runtime files are `table-scene.css` and generated `index.html`; focused test coverage and shared documentation accompany them. No new animation, account work or broader room redesign is claimed. A review helper owns the test file; one validation helper owns the isolated browser runtime.

Actual browser acceptance is pending. The connected-browser extension is unavailable in this originating context; the live cloud browser reaches only the lightweight fallback and is not counted as 3D evidence. An isolated real-WebGL test browser is being prepared. The existing live build `1bff6179f6ae` and release `df1db9473751ebae8695d46309d2626b53799508` are unchanged.

## 2026-12-14T04:47:50Z — WORLD-001 Christmas lighting candidate ready for browser review

[PR #32](https://github.com/Wh1tkr/queen-city-21/pull/32), branch `codex/christmas-world-lighting`. Candidate runtime build `8e8cff848439` adds one ready-3D CSS suppression rule for the flat Christmas strand and regenerates the HTML dependency/build markers. The physical Lodge bulbs, renderer, game logic, Original 2D and fallback behavior are unchanged. README explains the lighting distinction. Independent source/cascade review passed; two stamp runs produced the same build, dependency hashes were independently recomputed, and `git diff --check` passed.

Focused test changes fix the existing fallback test's navigation to Lighting and add a real-WebGL on/off/on, 2D positive-control and return-to-3D test. No fallback-visible assertion is removed. Python syntax and `python scripts/run_browser_tests.py --check` passed: 98 discovered browser tests (28 worlds, 37 core, 20 shared, 13 session). These static checks are not browser acceptance.

Local Chromium could not create its required socket in the execution sandbox. Automatic approval review rejected the isolated test launch escalation because sandbox approvals are disabled. No page or local image was produced, and no alternate local launch is being attempted. The existing GitHub Actions Chromium runner is the separate managed browser environment for the pre-publication visual check. Candidate/baseline whole-page images, ready-WebGL assertions and preserved 2D/fallback behavior remain pending. Public assets are unchanged.

The focused `scripts/check_christmas_lights.py` preflight is included before the existing Chromium session tests. It uses pinned baseline `d855400` and the candidate in the same installed browser, hard-fails on unexpected fallback, records full-page desktop/phone/tablet images, exercises the physical lights on/off/on, preserves a real $25 wager across appearance changes, and checks camera controls, every world, Original 2D and an intentional fallback. Its artifact uploads even on failure. Python AST/import/CLI and workflow YAML checks passed; no execution result is claimed yet. `tests/README.md` documents the gate and current inventory.

## 2026-12-14T05:10:36Z — WORLD-001 Christmas lighting accepted for web publication

Reviewed source `dfaeb28d917adebb0b837d1f3dbd63730ad1b0d6`, [PR #32](https://github.com/Wh1tkr/queen-city-21/pull/32), build `8e8cff848439`. [CI run 49214949182](https://github.com/Wh1tkr/queen-city-21/actions/runs/49214949182) tested GitHub's merge `fefc3079d9f53f940f2d0caaddc6939a30441416`. The focused Chromium 160 / ANGLE Vulkan SwiftShader check completed successfully: seven runs, 30 full-page images, all candidate runtime hashes matching the frozen source. Artifact `christmas-lights-chromium` ID16718429818 has ZIP SHA256 `fd35c2e6c017594555f47f587f2a76f335f726a3fe9694b7d0267f9d39f3f829`. Permanent selected observations and image hashes are in `docs/CHRISTMAS_LIGHTING_ACCEPTANCE.json`.

Lead and independent visual reviewers inspected the complete image set. The floating multicolor strand is absent in all six ready-3D worlds. Desktop/tablet views show physical tree bulbs visibly off/on; draws return 170→167→170 across all three profiles. Each profile keeps $975 cash and a real $25 main wager, shoe and history. Camera drag/reset, 2D/fallback on/off/on and the ready-3D return passed. The phone frame excludes the tree, so its images are layout/wager evidence rather than visible bulb-toggle evidence. No page/console/asset/GL errors occur in the six real-WebGL contexts; the intentionally forced fallback emits only its two expected WebGL-creation messages. This validates software WebGL, not physical-device performance or a settled hand.

Both WebKit Christmas methods passed, including actual ready 3D without a skip. Full WebKit methods: core 37/37, session 13/13, worlds27/28, shared18/20 (95/98 total). Rotation failed two subcases with the exact baseline value 0.5394317601386334; coach text also matches fresh unchanged-runtime run49214600883. The Ready cash assertion 2475!=2500 matches earlier released-pilot run49182464955/job151298368272 and remains intermittent; the fresh baseline passed it. TriLux passed this candidate after failing the fresh baseline, without a TriLux change. No failure is hidden and no unrelated fix is claimed. The native build-and-launch job passed; Chromium session checks were still running separately.

The pre-publication browser gate is complete. The authorized release will copy only the two accepted runtime blobs (`index.html`, `table-scene.css`) and the dated status/work log to `gh-pages`, preserving all other production files. The production branch and observed public build remain unchanged at this checkpoint. Next: merge source, publish the scoped tree, verify Pages and public hashes, then append the exact deployment receipt on main.

## 2026-12-14T05:13:16Z — WORLD-001 Christmas lighting published and verified

[PR #32](https://github.com/Wh1tkr/queen-city-21/pull/32) merged as `7b488b76b911f1376e95bab9a32c398573cb070f`. Reviewed runtime source is `dfaeb28d917adebb0b837d1f3dbd63730ad1b0d6`; acceptance/documentation head `4d8d3dc0260c51deb16c9d921a52a6fcc1823c19` changes no tested runtime or test blob. The merge tree exactly matches that accepted source tree.

Published build `8e8cff848439` as `gh-pages` commit `3ca90893f706eb68808c6e051bd1caba72f84e2e`, tree `95a27cd04d1d357d141eca08d0f471cdee6c4157`, using an expected-head lease against `df1db9473751ebae8695d46309d2626b53799508`. Exactly `index.html` and `table-scene.css` changed; the dated status/work log were added as required. All 189 other existing production blobs are identical; the release has 193 blobs. [Pages run 49217593771](https://github.com/Wh1tkr/queen-city-21/actions/runs/49217593771) succeeded.

The first HTTP probe began before deployment completed and saw the old page/stylesheet. After Pages success, eight checks (home URL plus seven paths) all returned HTTP200 and matched the reviewed/published bytes exactly, including build `8e8cff848439`, CSS `77bc5ff07e19d794def9c218e2923b0e0fd9fa875b80af335b537794a30548b2`, and the unchanged renderer, session guard and service worker. `docs/CHRISTMAS_LIGHTING_DEPLOYMENT.json` records the full hashes and verification time. The published handoff files are intentionally the pre-verification snapshot; final facts are recorded here on main.

The focused Christmas browser gate and all 30 visual captures passed before publication. The PR's native build-and-launch job also succeeded. At this release checkpoint the later Chromium session group was still running separately; the already-recorded WebKit baseline/intermittent failures remain open, and the broader suite is not described as all green. No new native app was distributed. The lighting correction is complete; no next runtime scope is claimed. Continue the remaining WORLD-001 realism/readability work after refreshing refs and claiming scope. Accounts remain last.

## 2026-12-14T05:17:30Z — TABLE-2D-001 phone and desktop review claimed

The owner requested a full review of all 2D tables on phone and computer, substantial sizing/layout improvements, and explicitly provided full implementation/publication approval. This is the active priority before further world realism work; accounts remain last.

Owner: ChatGPT on `codex/2d-table-layout`, isolated from the completed lighting workspace, base `7da4446557f6d815e9793669c6ebf38d594cf39d`. Fresh main/gh-pages refs and open PRs were checked; the open-PR list was empty. Live remains `8e8cff848439` / `3ca90893f706eb68808c6e051bd1caba72f84e2e`.

The lead owns HTML/layout integration and handoffs; scoped contributors own 2D styling, browser evidence/regression tooling, and dependency/native packaging. Review covers all design and game-table presets at phone/desktop sizes, table composition, cards/chips/targets, active and split hands, action controls, and narrow/short screens. Preserve rules, money/session behavior, saved designs, and 3D/fallback. If used, `table-2d.css` will be included in runtime references, fingerprints, offline cache, native resources and release assets. No visual improvement or new deployment is claimed at this starting checkpoint. Next: inventory and actual baseline review, then implement and browser-check the correction before publication.

## 2026-12-14T05:20:25Z — TABLE-2D-001 baseline browser checkpoint

The 12 design presets are House Classic, Royal Gold, High Roller Noir, Neon Mirage, Midnight Emerald, Winter Luxe, Velvet Inferno, Ocean After Dark, The Private Club, Imperial Gallery, Total Eclipse and Christmas Table. Source review identifies the classic root scale as the cause of ordinary desktops selecting the short-landscape rail: 1366×768 becomes about 925×520 at scale 1.477. A live cloud-browser House Classic screenshot also shows enlarged equipment/menu/actions, a vertical right rail and excessive empty space. It is cloud-browser evidence, not access to the owner's physical Edge laptop.

This checkpoint adds `scripts/check_table_2d.py`, `.github/workflows/table-2d.yml` and their test documentation. Independent desktop/phone jobs capture 24 full-page screenshots each from pinned released baseline `7da4446`, with progress JSON, a whole-process deadline, an outer process timeout and always-upload artifacts. Python AST/CLI, workflow YAML, whitespace and unchanged 98-test inventory checks passed. No baseline browser completion or candidate acceptance is claimed. Runtime changes remain local work in progress and are excluded from this commit. Next: examine baseline images while implementing native-pixel responsive sizing, then run the candidate acceptance matrix before publication.

## 2026-12-14T05:26:00Z — TABLE-2D-001 first responsive candidate ready for browser review

Baseline commit `72da7d5e0b15bd1c694636db8af1aef2b48d779a` is on [draft PR #33](https://github.com/Wh1tkr/queen-city-21/pull/33). [Run 49218730612](https://github.com/Wh1tkr/queen-city-21/actions/runs/49218730612) completed both focused baseline jobs: Chromium 160.0.8195.19, desktop 24 screenshots in 33.358 seconds and phone 24 in 27.288 seconds. All 12 designs were captured in empty betting and deterministic active-hand states. Source inventory confirms floor, high-limit and custom game-table presets. The downloaded artifact ZIP hashes match GitHub's digests: desktop `26881c8e9603978e06bcf2cc8923d156b510a3e1088542c159b5f893f96ca8e2` (artifact16720056831), phone `9e84260a9b49c9a03860f5c355ed848ba2259a6be6f8e5e884e59f2060a06959` (artifact16719139129). Baseline images confirm the enlarged desktop sidebar and small side-bet labels; their basic geometry checks found no outside/covered normal-state controls. They do not certify edge cases.

The candidate adds `table-2d.css`, scopes its rules to the original table, removes whole-root scaling, bounds equipment/cards/chips separately, moves desktop decisions to the bottom, improves wager labels and amounts, keeps a consistent wager/turn header, and measures card space and long-hand fans. Normal phones and genuinely short landscapes have separate arrangements. Static review caught and corrected rotated app height and disappearing landscape deal/collection anchors and result messages. A narrow-landscape target-width concern adds a 568×320 browser gate rather than assuming the larger landscape result applies.

Packaging includes the new stylesheet in the offline core cache, deterministic build fingerprint and content-versioned link, Xcode resources, native byte checks and offline fetch tests. Rules, payouts, session logic, world assets and saved-design data remain unchanged. Ten independent candidate jobs use bounded real-browser runs at desktop/phone, short/narrow/safe/landscape/tablet/wide sizes and WebKit phone; all-design comparison, actual touch/mouse wagering and decisions, long/four-split hands, amounts, game-table rules and opponents are included. Static inline JavaScript, Python/YAML, resource wiring, 98-test inventory and whitespace checks passed. Actual candidate browser and visual acceptance are pending. No candidate deployment is claimed. Next: inspect candidate screenshots/geometry, correct observed issues, then record accepted evidence before the authorized publication.

## 2026-12-14T05:33:00Z — TABLE-2D-001 first browser findings corrected for a second candidate

Candidate `60f2497d7f3177b2b7c6fde77a13bbd37c444b92`, build `545f25fb0913`, ran in [focused workflow 49219425424](https://github.com/Wh1tkr/queen-city-21/actions/runs/49219425424). All nine Chromium candidate runs and the WebKit candidate reached the held first split result, then timed out because the new helper omitted the required Next hand click. The game was intentionally configured to retain results. This harness omission is corrected by waiting for the real visible Next hand control, capturing the held result, tapping it and requiring the betting phase; no assertion is weakened.

Actual images/geometry also expose runtime layout problems. The 320×568 and 1024×768 layouts let the dealer's auto grid track compress below its contents, overlapping player cards. Safe-inset phone and portrait split layouts have the same problem. Christmas landscape inherited a second-row footer placement, pushing controls off-screen. Two tablet split labels collided with a main amount. A native badge notice kept a stale position after responsive relayout. These findings are not accepted as baseline exceptions. The 1440×900 desktop's 26 images had zero geometry violations; normal 390×844 all-theme views, short390×667 and wide1920×1080 showed usable composition, but the latter's basic no-overlap result did not prove comfortable dealer/player separation in every split.

The second implementation makes portrait grid rows reserve their full content, refreshes card fitting on split-count changes, resets the Christmas landscape footer grid area, moves split side labels clear of main amounts and restores amount alignment under the actual main stack. A compact 768-pixel laptop/tablet arrangement reduces decorative sizes/gaps before shrinking the cards. Tiny portrait decorations also yield space. Badge/coach notices are measured within clear felt and repositioned after layout, with the wager/turn header preserved. Source syntax and whitespace checks passed; this is not yet browser acceptance.

The evidence helper adds portrait dealer-row clearance, an actual native-badge frame with overlap checks, natural toast expiry before clean matched views, 1366×768 laptop and Home/Training navigation/state checks. WebKit's first run took about240seconds through30images; its all-design review and representative-design gameplay now run independently with the existing bounded deadlines. All previously covered states remain required. The public build is unchanged. Next: run the corrected candidate, inspect every remaining hard state and all-design images, then publish only after acceptance.

## 2026-12-14T05:41:00Z — TABLE-2D-001 second browser review and crowded-state corrections

Second candidate `a25945648bdf5e5a37bafb5689f5ca9f8c584348`, build `40c7e435a761`, ran in [workflow 49220290249](https://github.com/Wh1tkr/queen-city-21/actions/runs/49220290249). The 12 candidate jobs produced 328 images; all 12 ordinary designs passed the separate WebKit review. The completed larger-profile gameplay paths preserve expected cash at 1050 after the first split, 1025 after the eight-card loss, 1125 after four-way split settlement and 1,102,000 in the later large-bank checkpoint. Page, console and local-asset error arrays are empty. This is not visual acceptance: layout failures remain.

Actual full images show the side payout label shrinking to 23–28px because its absolute position lacks an explicit width, producing character-by-character wrapping. Disabled wallet chips can be entirely below the table's clipping edge while still inside the viewport. In a safe-inset phone with four other players, the user's card total and wager row disappear behind an oversized footer. On smaller profiles, a real tap of a side-bet centre opens its nested paytable icon instead of selecting the wager. The earlier active-state fixture successfully follows Next hand; no navigation workaround is appropriate for this real target defect.

The next correction uses a shared compact-phone state for short, split and opponent layouts, reduces decorative equipment and repeated footer content, retains all occupied wagers, gives amount/result labels explicit widths, and moves the information hit area clear of the centre. Classic main-wager text now stays under its own stack; the complete selected-wager description remains in its accessible label/title. Full opponent names remain in accessible labels/titles when visually shortened. View switching refreshes the correct presentation. None of these changes modifies wagers, rules, payouts or saved-game values.

The evidence helper now audits the actual active Home/Training surface; the prior 12 covered-background-table reports there were not an active-screen defect. It additionally records side-circle centre selection, actual information-icon open/close with state preservation, full control containment including disabled chips, result-label word wrapping and amount/wallet collisions. Deliberate opponent-name ellipsis is permitted only with the complete accessible name; money labels retain full clipping checks. Browser acceptance and publication remain pending. Fresh remote main and gh-pages refs are unchanged at 7da4446/3ca9089, and PR 33 is the sole open draft.

The frozen third source also completes compact-row payout clearance and measures the new classic split composition before the moved card animation endpoint. Two deterministic stamping passes and inline JavaScript syntax checks passed before upload. These static results do not replace the next browser run.

## 2026-12-14T05:52:00Z — TABLE-2D-001 desktop acceptance and final compact-case findings

Third source `911d2fda06dad9e5eca3568a9aa2cb338ee015d3`, build `54de73cd7386`, ran in [workflow 49221847702](https://github.com/Wh1tkr/queen-city-21/actions/runs/49221847702). All 12 candidate jobs completed and produced 372 images. Seven passed all gates: Chromium 1440×900 desktop, 1366×768 laptop, 390×844 phone, 1024×768 tablet and 1920×1080 wide; WebKit 27.2 ordinary phone designs and gameplay. Chromium is 160.0.8195.19. The root reviewed all 12 desktop and phone designs in betting and active states and full stressed frames. The side-bet centre now selects the wager; actual information-icon open/Close restores exact state. All full-path accounting checks pass.

Five remaining jobs fail only their final measured layout gate. The 390×667 held five-player result clips the disabled wallet by 6.86px. The safe-inset 390×844 Christmas active/badge frame clips it by 12.80px because compact CSS and card fitting account for different strand heights. The 320×568 busy table still needs about 78px for its own wager and wallet, while its large payout split is only 4.38px short. Both landscape sizes put opponent rows above the player's hand in a narrow column; screenshots confirm tags above the table and wallet/side-payout overlap. The 568×320 four-split result badges overlap horizontally. These remain blockers, not accepted exceptions.

The fourth correction preserves ordinary layouts and changes these measured dense states: a stable classic lighting reserve for the short-layout decision plus the real strand height for card fitting; card/main-wager columns for an occupied compact single hand; compact landscape opponent metadata and display-only wager presentation; bounded split payouts/results and a slightly tighter compact row. Long-card fitting also respects the actual hand column. All betting-phase wager controls retain 44px targets. Occupied wagers and full accessible opponent names remain available.

Broader candidate 2 checks also finished: WebKit core 37/37 and session 13/13 passed. Worlds retained the two subcase failures in the known rotation test and exposed one additional final camera-reset assertion. Independent calculation reproduced the failed TriLux rectangle to rounding from the test's pre-reset camera, whereas the reset camera projects it inside the 440×956 viewport. The unchanged renderer updates camera state synchronously and pins DOM controls on its next paint. A minimal test-only wait now requires a newer rendered frame and DOM centres within 1px of renderer anchors before all original reachability/bounds/accounting assertions. The fourth candidate adds a bounded focused run of this same test with zero skips required; no renderer or camera behavior changes. Native and remaining broader checks are recorded separately. No publication is claimed. Next: verify the corrected compact cases and camera readiness in actual browsers, then create the acceptance/deployment receipts and publish the scoped release.


## 2026-12-14T05:59:00Z — TABLE-2D-001: fourth browser result and final crowded-state correction

Candidate `71dbf3f9d45fbf1b9e06c5024ac995a466a9c70a` (build `fa849b068d1b`, HTML SHA256 `3772d0932bda8d57be53bb5904e03f3b7cb7d636f4098f4699f58e97c21a1544`, CSS SHA256 `cc21bdfa893cfeda8af040c7127f09cc222313de034f05a290ea0406949c9766`) remains unpublished. Focused run [49222907591](https://github.com/Wh1tkr/queen-city-21/actions/runs/49222907591) passed all candidate profiles except 320×568: 11/12, with both separate pinned-baseline jobs also passing. That remaining job completed actual play/paytable/accounting flows and reported only six disabled wallet chips clipped 5.421875px in `held-result-5`; the actual screenshot confirms the clipped bottoms. The earlier short-phone, Christmas safe-area and both landscape failures are corrected.

The final 2D `ui()` update now refits measured table space after opponent result notes and the result banner change height; it then refreshes per-hand width and amount alignment. This is classic-only and does not change settlement/accounting. Crowded single-hand tables with side stakes receive a compact occupied-wager display next to the cards, retaining labels, exact values, paytable access and animation anchors. The helper appends an actual main-$25 plus three-$5 side-wager round with five players on the smallest portrait phone and smallest landscape profiles, after the retained main-only round. It captures occupied/active/six-card/settled states, taps and closes the moved active-list paytable control with exact state preservation, and requires exactly one journal entry and a $40 loss. No existing assertion is removed. All fifth-candidate browser acceptance remains pending.

The focused real-WebGL camera test passed without skips (job151428435101, artifact16722090362, ZIP SHA256 `5697ced5b4f545b653ddee8f886181ea1697d791f072c57538c2e7ad55d88929`). Its report confirms tests_run1, no errors/failures/skips and source_unchanged true; this validates waiting for the unchanged renderer's post-reset DOM paint before strict anchor/bounds assertions. No 3D runtime was changed.

Broader candidate 2 results: core37/37 and WebKit session13/13 passed; native build/119-resource checks/install/launch passed. Shared tests had the known coach/Ready failures plus one newly observed final sit-out timeout. Pinned baseline shared job151415144149 and candidate1 job151417377120 passed both sit-out tests. The entire shared protocol block and test are unchanged, but the new timeout is not relabeled baseline; independent repeat inspection is pending. Publication remains held for the fifth candidate's actual layout checks.

Follow-up at 06:00 UTC: candidate 3 shared job151425028319 completed all 20 methods in 769.041s, with both SitOut methods passing and only the known coach-note assertion failing (19/20, no unittest errors). This non-reproduction leaves the candidate 2 final-toggle timeout recorded as intermittent with unproved cause. Candidate 3 worlds repeated the earlier stale-reset DOM failure and baseline rotation values; candidate 4 already corrects only the camera-test wait and passes the focused real-WebGL test.


## 2026-12-14T06:09:51Z — TABLE-2D-001: visual review rejects overflowing result, adds compact summary

Candidate `278417d3791d85f73324bdaaa4c710df5df08d50`, build `9f018da66af4`, remains unpublished. All12 layout jobs in [run49223976221](https://github.com/Wh1tkr/queen-city-21/actions/runs/49223976221), both baseline jobs and the focused camera method passed. Real combined main/three-side wagers, exact bank/history and moved active paytable controls passed on320×568 and568×320. The smallest-phone held-result wallet clip is corrected. All12 designs were reviewed in both phases on desktop and phone. However, two independent reviewers found the long combined-result banner overlapping dealer/opponent text and chips in both new compact screenshots. This is a visual release blocker despite the existing automatic pass.

The sixth correction preserves original direct strong/small textContent for existing browser/native/shared tests and the full 3D/default presentation. A separate default-hidden compact div shows only signed net and a concise verdict for compact/landscape2D. The full headline/receipt remains in the live result's accessible name/title and in hand history. Classic result height is measured with offsetHeight (logical units also in Sideways), included in the clear-felt row minimum, refreshed by layout/ui and cleared when hidden. Compact typography fits within the existing42px minimum. Settlement, timers and rules remain unchanged.

The focused helper adds visible-result-text containment and collision checks to existing captures; hidden alternate text is excluded by actual rendered visibility. No extra scenario, matrix job, old assertion removal or result animation change. Source build `697364f8a27a`; HTML SHA256 `7038c4fddc69d2a7a6684ba125b31095d9000b34c7453c021e53dc14665fcbf2`; CSS SHA256 `02937958ced73871641cb2c90f0892313ba8279fee188dda01489dd48149df85`. Two-pass stamping, JavaScript/Python parse and diff-check pass; browser acceptance remains required. Candidate4 additionally completed core37/37 and native119-resource/build/launch/one-UI-test gates, explicitly earlier-source results.


## 2026-12-14T06:14:35Z — TABLE-2D-001: measured result fallback after the readable card floor

Candidate `5368707b0b25902ef0f805c3b886b4c7b8cf9a7d` / build `697364f8a27a` remains unpublished. The new result-text gate and independent full-size review pass both compact combined results: signed−$40 with15vs21 occupies38.80px, contained in42px portrait and72.30px landscape message regions; all cards/opponent text/wallet/actions are clear. Each combined round retained exact−$40 and one history row, and active info open/Close preserved state.

The laptop and tablet jobs complete gameplay but report six clipped wallet chips after the full result height is reserved. Laptop `held-result-4` (large split payout) has44px cards, message height87px, table bottom686.34375 and chip bottom708.65625. Full receipt expansion accounts for the remaining22.3125px crop. The seventh correction adds a classic-only measured fallback after fitting reaches44px: if the visible result still causes table overflow, apply the existing compact result presentation and recompute its reserve. Clear the adaptive class on hide and layout retry. No recursion, extra scenario, test weakening, account behavior or settlement change.

Build `dcf074d7548a`; HTML SHA256 `ea4f93f8d05bf21f7936aa231eebe9b8659b0a1ba807473605e93d2782c16ef7`; CSS SHA256 `9745628ce219e0640b79c7dd5c7b9786cc1c5c863d2a827450622505cd759523`; SW unchanged. Two-pass stamping, syntax and diff checks pass. Actual seventh-candidate browser acceptance remains required.

Candidate6 session job151435048211 ran13 methods with12 pass/one after-hit takeover timeout. Its diagnostics show lock grant followed by abort, request resolution, reload and both documents passive without a game. Released-main job151262007502/run49171145827 contains the same condition in the initial-deal method, not this exact after-hit test. Guard and session test sources match the recorded baseline. The checkpoint retained revision11/stage turns/cards9S2H9C/pos6/bank975/one hit decision/history empty; later recovery and settlement assertions were not reached. This is an unresolved historical condition, not a newly fixed or proven-caused-by-layout issue.

Tablet artifact16721813409 was subsequently ZIP-verified (`b313ce90ed597c7611bf17c48f9c7da286aa6794ea37a4b4d746f263b5fafa07`) and confirms the same `held-result-4` case: six chip bottoms705.234375 vs table689.765625, a15.46875px crop; cards44px, full receipt85.39px and message row87px. No other gate or error array fails. The measured fallback covers this case without another breakpoint.


## 2026-12-14T06:20:39Z — TABLE-2D-001 accepted for the authorized scoped release

Accepted source `9528c758805a4fed58fab4edfee1a969dba307dc`, tree `ad2f834243c4cb2b74a660a745dccddb62b04599`, CI merge checkout `1e8942bfad7f3cf56f40de90d279fbd150613707`, build `dcf074d7548a`. [Run 49225612008](https://github.com/Wh1tkr/queen-city-21/actions/runs/49225612008) completed all 15 jobs successfully: 12 candidate layout/gameplay jobs, two pinned baselines and one existing real-WebGL camera method with no skips. All 12 reports, their ZIPs and 380 PNG hashes match the frozen source. All report zero geometry violations, page errors, console errors and failed local responses. Evidence is committed as `docs/TABLE_2D_ACCEPTANCE.json`; this acceptance checkpoint changes no runtime file.

Visual acceptance covers every included design in both betting and active-hand phases on 1440×900 desktop and 390×844 phone. Independent full-size inspection covers the 320×568 and 568×320 combined-side results and the 1366×768 and 1024×768 large split results. Laptop/tablet now keep 11px clearance below all wallet controls; the 320px combined result has 1.92px clearance and the short landscape has 13px. Roomy desktop retains its complete $97,000 result receipt. These are measured simulated browser profiles, not physical device or GPU certification.

Actual mouse/touch flows preserve expected bank and history. Both combined main-$25 plus three-$5 side-wager rounds finish at 1,096,935 from 1,096,975, with exactly one −$40 journal entry. Moved active paytable controls open/Close without altering game state. Split, long-hand, large-payout, Home/Training, orientation and Sideways gates also pass. Current-source WebKit session job 151437170317 passed 13/13 in 95.955s. This does not erase candidate 6's unresolved historical handoff condition. Candidate 5 shared tests pass 19/20, including both SitOut and receipt/reload methods after candidate 4's extra timing failures; only the known coach assertion fails. Candidate 6 worlds pass 27/28, retaining only the exact baseline rotation failure.

Independent source/packaging review confirms the build and dependency hashes, 414 classic-scoped CSS rule groups, no new external asset dependency, preserved strong/small contracts, unchanged shared/accounting blocks and no missing resource. Earlier candidate 5 native build, 119-resource verification, extension, launch and one UI-test gate passed. Final-source native/general long runs may still be running. No all-suite-green or native distribution claim is made.

Publication plan: refresh refs; merge the exact accepted runtime with this documentation-only checkpoint; overlay three runtime assets and the two shared handoff files onto current gh-pages, preserving the other 189 production blobs. Require successful Pages deployment and exact HTTP byte checks before recording the task live. Public release remains the prior verified build until that receipt.


## 2026-12-14T06:28:53Z — TABLE-2D-001 published and verified; handoff complete

[PR #33](https://github.com/Wh1tkr/queen-city-21/pull/33) merged as `686d1d9fd54d6c38cfa900b0056808c998c372f5`. Its tree `29a12eb308bc8ff78abd87415cf4b2768ffc3036` exactly matches the accepted branch after the documentation-only checkpoint. Runtime remains the browser-tested source `9528c758805a4fed58fab4edfee1a969dba307dc`, build `dcf074d7548a`; no post-acceptance runtime edits were made.

Release `e2f20bdf18d7b3a15adbe4af5ebf8c8243dd1208` on gh-pages has tree `4d08033318a7603f61e15ee6215a28a2a29e885e`. Independent reconstruction matched that exact tree. Four existing files changed, `table-2d.css` was added, none were deleted, and all 189 other production blobs/modes are preserved. Only index, the new CSS and service worker are runtime changes; the other two overlays are the dated acceptance status/log.

[Pages run 49226755392](https://github.com/Wh1tkr/queen-city-21/actions/runs/49226755392) completed successfully at 06:25:47 UTC for the exact release commit. At 06:26:06 UTC, all 11 checked public URLs returned HTTP 200 and the expected SHA256: home/index, plain and versioned table-2d CSS, service worker, unchanged table-scene CSS/JS, casino-room and session-guard, plus the two published handoffs. The root then opened the public game in cloud Chrome, entered the saved House Classic table and inspected the screenshot. Compact navigation, on-felt wallet, separate wager/info controls and bottom actions are visible. This final live check did not play another hand; the completed pre-publication matrix covers actual play. Physical Windows or phone operation is not claimed.

The focused release gate is complete: 15/15 jobs, including 12 layout/play profiles, two pinned baselines and the real-WebGL camera method with zero skips. All 12 designs in both phases were visually reviewed through contact sheets and critical full-size frames; all 380 image hashes were verified. The release preserves rules, settlement/shared protocol, session guard, 3D assets and the Christmas correction.

Broader status at 06:28:29 UTC: source-7 WebKit save/recovery is 13/13; worlds is 27/28 with zero unittest errors/skips and only the exact baseline rotation value in two subcases. Core, shared and general Chromium remain running. Final-source native build, resources/widget verification and app launch/game-screen steps passed; quiet-wager/Home Screen UI is running, so the complete native workflow remains pending. Earlier-source successes and unresolved coach/Ready, handoff and timing failures remain separately qualified in the acceptance/deployment receipts. Candidate 5 core's first-active-native-bridge timeout has no established baseline match; it is not silently reclassified. No all-suite-green or native distribution claim is made.

Added `docs/TABLE_2D_DEPLOYMENT.json` with source, acceptance, merge, release, deployment, public hashes, preserved scope, browser observations and precise limits. Updated the current shared status to completed and retained the rejected-candidate history here. These final receipt files are main-only; the published handoffs remain the dated acceptance snapshot. Fresh main was `686d1d9fd54d6c38cfa900b0056808c998c372f5` and no open pull requests were present before this documentation update.

Next: claim the remaining Grand Casino realism/readability or hosted-table-code placement scope, preserving the new 2D layout. Account development remains last. No new runtime scope is claimed by this completion record.

## 2026-12-14T13:06:14Z — CHIP-001 claimed: all chip collections and surfaces

The owner rejects the chip appearance in the uploaded screenshot and requests a complete chip review and substantial visual improvement. Fresh main `65af03b56f39ab6c1ab5c7cde6b581d5a0b370cd`, gh-pages `e2f20bdf18d7b3a15adbe4af5ebf8c8243dd1208`, no open pull requests. The isolated `codex/chip-realism` checkout was reconstructed from and hash-checked against all 252 main blobs; the previous dirty checkout is preserved. Current public build remains `dcf074d7548a`.

Source and screenshot review identify broad gold/brown rims, flat colored centers and synthetic shadow stacks in the custom 2D path. Wallet/bet/tray/photo and 3D art currently differ. Claim covers shared physical chip art across five styles, six values, four edge patterns, custom colors and all actual chip surfaces, preserving accounting, saves, controls and layout. Root owns shared art/index and dependency/cache/native packaging; a 3D contributor owns table-scene.js; validation owns the focused helper/workflow/tests README; another contributor reviews visuals independently.

Next: agree the shared canvas/texture API, implement material/inlay/edge/stack improvements, capture all styles in actual phone/desktop and real 3D browser contexts, review the images and affected gameplay, then publish the accepted scope. No runtime or deployment claim is made in this planning commit. Accounts remain last.


## 2026-12-14T19:59:06Z — CHIP-001 resumed for completion and publication

The owner explicitly requested picking up the chip redesign and publishing when finished. Refreshed GitHub main, chip branch and gh-pages match the prior recorded SHAs, and there are no open pull requests. The isolated checkout starts at `16afae057426b4eed60fd70c8d8d92edede93ee6`; the only saved chip checkpoint is documentation. No uncommitted prior implementation was recovered here.

Root owns shared chip-art.js, index integration and dependency/offline/native packaging. A supporting contributor owns table-scene.js only; validation owns a new focused browser script/workflow and its tests README section; independent review is read-only. Shared face/edge artwork will cover all five collections and six denominations, four insert patterns and custom colors. Preserve inventory, wagers, payouts, accessible hit areas and the accepted table layout. Browser checks and image review precede publication; the current public build remains dcf074d7548a.


## 2026-12-14T20:03:04Z — CHIP-001 first implementation ready for browser review

Implemented shared deterministic high-resolution faces, wrapped edge inserts and perspective stack artwork in chip-art.js. All five collections and six values now use the same designs across 2D wallets, wager layers, dealer tray, movement, mini bankrolls and Maker samples. Thin inlay rings, clay/ceramic grain and contrasting denomination print replace the large dark/gold rings and synthetic shadow slabs. Existing hit boxes, layers, inventory and accounting functions are preserved.

The 3D renderer now uses the shared face/edge textures, softly beveled chip geometry with 0.086 thickness per unit diameter, aligned insert UVs and consistent wallet/tray/wager/preview spacing. Materials have restrained reflectivity and no whole-chip emission. Required loading, fingerprint, offline-core and native resource/CI checks include the new script; Maker wording no longer describes procedural chips as photos.

Completed: all runtime and inline JavaScript syntax checks; 30 existing save/session Node tests; geometry construction and orientation checks reported by the 3D contributor. Focused real-browser matrix and before/after imagery are prepared separately for all styles, denominations, custom edges/colors and wagering/settlement flows. Local browser installation was unavailable and its normal download returned HTTP403; no local browser pass is claimed. GitHub Actions browser evidence is the next gate. This is an implementation checkpoint, not visual acceptance or publication.

Pre-publication source review found clipping in the tallest wallet and single-chip atlas cells and a dealer tray band pitch that did not match the retained inventory mask. The stack baselines now leave positive cell margins, every cell has an explicit clip, and the tray restores the 76% front/1.88% per-chip contract with a visible front inlay. The small $1,000 chip label is now 1K, with larger denomination lettering throughout. No accounting value changes. Actual browser inspection remains pending.


## 2026-12-14T21:31:59Z — CHIP-001 underside insert alignment

The first implementation is preserved remotely at fa7502f59e7d47fda54077babce17bc598be7bba. Independent review also found that the asymmetric wide insert pattern on the bottom cap was mirrored against the side band. The underside now uses an aligned outer annulus while retaining the readable inner inlay orientation, with no extra texture or material. Real Three.js geometry checks report all 130 outer-ring UV samples aligned, no invalid normals/UVs or inward/degenerate triangles. Syntax and whitespace checks pass. The fingerprint is regenerated for this exact renderer. Browser visual and gameplay acceptance remain pending; no live change.


## 2026-12-14T22:17:57Z — CHIP-001 type clarity and atlas compositing

The first actual source-canvas face review showed the small DOLLARS label crowding the enlarged denomination, so that redundant word is removed. A bounded local native-canvas attempt to generate the first atlas was killed by the host; this is not evidence of browser failure. Review identified approximately 17,000 repeated one-pixel source draw calls in the original atlas path. The revised path samples each side band into one small raster, composites a wallet/single chip once per denomination, then reuses those tiles for stacks. This preserves matching inserts and inventory proportions while avoiding repeated source snapshots. Syntax passes; browser evidence is still pending in draft PR #34. No performance claim is made until measured.


## 2026-12-14T22:21:52Z — CHIP-001 first browser findings and correction

Focused candidate 205cfde / run 49407061467 exposed missing computed --qc-chip-sheet despite visible new face previews. The missing computed value is consistent with an oversized CSS variable (the reviewed native PNG encodes to about 2.58 million data-URL characters); artwork now uses local object URLs with explicit revocation on bounded cache eviction. Face URLs use the same short form. Pixel designs are unchanged. The wrapped-edge source context opts into repeated-readback mode to address the Canvas2D warning actually emitted in these reports.

The first 3D harness attempted to use the table-target helper to click Home Play, causing it to wait for a scene that starts only after Home closes. Startup now uses the ordinary visible Home control before requiring ready WebGL. Screenshot capture retains live animations with the existing reduced-motion preference and settled-frame waits; no DOM is hidden or altered. The art assertions now verify actual image loading and content hashes, not randomized object-URL identities. Earlier attempts remain failures, not acceptance.

Independent intrinsic-art review completed one optimized atlas in 888ms on the available native canvas runtime and inspected 44px chips. Those are host artwork measurements, not browser/device performance claims. Actual full-table and gameplay checks are rerun on this correction before publication. Current public release remains dcf074d7548a.


## 2026-12-14T22:26:16Z — CHIP-001 preview consistency and browser harness diagnosis

Candidate caafe7413dee45be287d10a6ca213146459cca1c / build 3fac60d3c0f6 delivers the shared atlas through short local image URLs. Standard 2D acceptance run 49407883772 has completed successful desktop, laptop, wide, tablet, small-phone and landscape jobs, plus the existing real-WebGL WebKit camera regression. This is a checkpoint; other jobs are still running. Full-table WebKit images from candidate 205cfde show coherent wallet/wager/dealer chips. They also expose the 2D Maker preview dealer tray still using the old rack photograph. That preview now has six shared-art channels within the existing frame and dimensions; no gameplay tray/inventory logic changes. Independent review also confirmed that existing chrome/brass/smoke equipment filters recolored the entire tray, including chips. Finishes now apply to the tray frame only, preserving denomination colors in gameplay and Maker. The existing custom-color capture uses chrome equipment to review this correction. The resulting runtime fingerprint is 234d358a93ee.

Focused run 49407883995 cannot yet be accepted. WebKit rejects image decoding while the isolated route aborts browser-owned blob requests. Chromium baseline and candidate captures time out after font settling, and 3D Maker selection has an actionability timeout despite the eventual failure image showing the form. The focused harness is being corrected to allow only same-origin browser-owned blob requests, explicitly wait for the visible Maker form, preserve failure diagnostics and use a documented compositor screenshot path if the regular Chromium capture times out. Actual image bytes, real WebGL, geometry, wagering and accounting assertions remain required. No live change has been made.


## 2026-12-14T22:30:59Z — CHIP-001 final runtime frozen, native control input follow-up

Runtime commit 65c28b8f351ed45ac3127a1d93be41ebe01c0867 / build 234d358a93ee includes the shared Maker tray and frame-only equipment finishes. Focused run 49408928883 now captures the pinned old-chip baseline successfully. Its 3D desktop control diagnostics record a visible, enabled chipStyle select (263.94 × 44 CSS pixels), open Maker, active Chips section, no blocking hidden/inert ancestor, and ready real WebGL. Nevertheless Playwright select_option stalls at its actionability wait for 30 seconds. The focused harness will use normal keyboard selection on that verified control, with focus and resulting native/game values asserted. This changes input transport only; runtime, visible controls, image decoding, real WebGL, geometry and money assertions stay intact.

The earlier caafe Chromium phone focused job completed successfully: 464 checks and 24 actual browser frames covering all five collections, six denominations, four custom edge patterns, custom colors/reload, trusted touch cancellation/refund, split/double, side payouts and opponents. The completed standard 2D desktop/small-phone artifacts were independently checked (78 image hashes total) and visually accepted. Final runtime 3D/all-collection acceptance and publication remain pending.


## 2026-12-14T22:36:33Z — CHIP-001 final 2D accepted; 3D pointer diagnostics

Focused run 49408928883 on frozen runtime 65c28b8 / build 234d358a93ee passes Chromium phone (486 checks, 24 frames) and WebKit phone (414 checks, 15 frames). WebKit records 142 local blob requests handled by the isolated browser route, and all image decoding/content assertions pass. Independent review confirms that the updated Maker tray and gameplay tray match the selected custom colors while chrome stays confined to equipment. Four final Maker/table PNG hashes were verified against those passed reports.

3D is not yet accepted. The phone job spent and refunded $1, $5, $25, $100 and $500, then its $1,000 activation left the bank unchanged. Tablet input timed out at the Clear button. The renderer contributor executed the existing pick implementation with actual Three.js geometry at phone/tablet/desktop cameras; all six anchor rays selected their own denominations. This excludes a static default-camera geometry mismatch but does not prove live event delivery. Playwright already sends touch start/end concurrently, so long RPC duration alone does not establish a long press. The focused harness now checks actual ready/pick identity immediately before a single native tap, checks ordinary controls with measured bounds/DOM hit tests before coordinate input, and records pointer timestamps/state and deferred accounting without retrying a wager. Failed captures use the working unchanged-viewport Chromium transport. Runtime remains frozen and public production unchanged.


## 2026-12-14T22:42:28Z — CHIP-001 split the measured slow 3D gate without reducing coverage

Harness-only commit abd9f492930d34e08eea70e1a9f5c19a8c01cfcf / run 49409550193 uses unchanged final runtime. Phone completed photo and ceramic Maker/table captures and all six denomination wagers/refunds, including the earlier $1,000 case. Desktop captured photo, ceramic and gilded tables plus neon Maker. Both combined jobs then exceeded the 480-second whole-process deadline; phone table captures were about 3.5 minutes apart. These partial runs remain failed acceptance attempts. The separately observed missing tap is not described as a fixed production bug.

To preserve the checks within bounded jobs, 3D desktop and phone collection tests are split into five single-collection cases apiece, plus independent custom-look and gameplay cases. The tablet spot check and three 2D profiles stay present. All six real denomination activations/refunds, shared-surface decoding, custom edge/color/reload assertions, and gameplay accounting/drag/payout assertions are retained. Aggregate acceptance must additionally require five distinct collection atlas hashes per 3D profile and matching frozen runtime hashes across every case. The duplicate preflight frame wait is removed; the measured two-paint readiness/hit-test gate remains. Input tracing is retained. No runtime code or production files change.


## 2026-12-14T22:49:22Z — CHIP-001 correct delayed quick-tap classification

Partitioned run 49411649962 / b60628 captures a conclusive phone/photo failure: $25 pointerdown at 138540.4ms and pointerup at 138541.6ms are 1.2ms apart, but pointerup is processed at 142820.4ms. The exact c25 pick is ready at both events; the old 480ms timer has already added the flip class and set wager suppression, so the scene's subsequent production click leaves cash at $10,000. This establishes a delayed-input long-press classification defect rather than a geometry/disabled/overlay defect. Earlier timing-only evidence did not establish this cause.

The chip gesture now stores pointerdown.timeStamp and classifies a hold using pointerup.timeStamp. Deliberate holds flip on release; a quick tap cannot become a hold merely because rendering delayed event processing. The window capture release handler runs before the scene's capture handler dispatches its existing synthetic click. Drag/cancel transactions and game rules remain unchanged. Shared art, textures and geometry are byte-identical to 65c28. Build ccbafdba2b1a stamps idempotently. All 15 extracted-production regression tests pass with zero skips, covering delayed taps in both views, the 480ms boundary, missing/reversed timestamps, deliberate hold and next tap, cancellation, drag, one-time refunds, transfers and closed betting. The test detects the original timer bug in both views (two failing controls) and incorrect 3D capture ordering. The focused workflow runs this gate before its desktop browser case. Inline/external JavaScript syntax and whitespace checks pass. The final 19-case browser matrix must accept this runtime before publication. Current public build remains dcf074d7548a.

## 2026-12-14T22:54:37Z — CHIP-001 preserve full gameplay coverage within measured browser budgets

The corrected runtime is committed as 8620ce5dd5e628c1303c4d3d233f0787ad8b8678, build ccbafdba2b1a, and run 49413345649 has started. No further runtime changes are planned. Prior b606 composite gameplay jobs ended at 480.118 seconds (desktop, 43 passing assertions) and 480.184 seconds (phone, 46 passing assertions), both while capturing the settled second Double. No gameplay assertion failed. The clear/reload and later side-payout/opponent checks were not reached; these partial jobs are not passes. Prior photo/neon/tablet cases likewise finished their wager assertions but reached the deadline at the final table capture.

The 3D gameplay sequence is partitioned into three independent cases per profile: drag/Undo/refund with staged-wager reload; split/both Doubles/payment/clear/reload; and all side payouts/opponents. The composite all/play implementation retains the same carried game state and all original assertions. Independent cases use real wager controls and the same deterministic saved-shoe fixtures. The resulting matrix has 22 candidate cases plus the pinned baseline. Single-collection 3D cases receive 600 seconds internally, 630 seconds externally, an 11-minute step and a 20-minute job; other case budgets stay unchanged. This accommodates measured software-render capture time without changing artwork, visibility, input or payment assertions. Final receipts retain source and harness identities and may combine successful cases from runs using the identical frozen runtime.


## 2026-12-14T23:07:13Z — CHIP-001 isolate early reload navigation from application readiness

Run 49414691743 / harness71639ed uses the frozen 8620ce5 runtime. Both independent drag cases pass their real cancellation/refund and staged-wager reload checks; WebKit phone and Chromium phone also pass. Both independent round and side-payout cases time out at their first prepared-shoe reload, waiting 30 seconds for DOMContentLoaded. Their initial real wagers and fixture writes pass, and no payout assertion has run. The old failure diagnostic then calls game() without __bj and fails before recording a screenshot, leaving inadequate document evidence.

Saved-shoe and settled-payout reloads now wait for navigation commit and then execute the unchanged active-session readiness, actual WebGL, loaded-assets and exact-bank/wager/history checks. The already-passing custom reload remains unchanged. Read-only navigation events record document/script requests/responses, commits, DOMContentLoaded and load. Document, game, control and pointer failure snapshots are independent, and a missing app no longer prevents failure capture. All 41 existing check call ASTs remain unchanged. This is a targeted navigation/diagnostic correction, not a proven root-cause diagnosis or a runtime change; its affected cases must still pass. Production remains on build dcf074d7548a.


## 2026-12-14T23:11:44Z — CHIP-001 accommodate measured reload commit latency

Diagnostic run 49416062877 / harness fe709701520d08045e7b523978da89c866914aba establishes that the observed delay precedes navigation commit: desktop request at 11.607s, HTTP 200 at 11.632s, commit at 62.249s, DOMContentLoaded at 62.324s; phone request at 13.718s, HTTP 200 at 13.753s, commit at 62.443s, DOMContentLoaded at 62.518s. Scripts then return 200 with no JavaScript, console or failed-request error. Failure images show the initialized Home screen with Back to your table; the phone snapshot retains $9,975 cash and a $25 Main wager. The 30-second navigation limit expired before those observed commits.

Only the prepared-shoe and settled-payout reload calls now receive timeout=75000, preserving navigation-commit waiting and all subsequent active-session, actual-WebGL, asset and exact-state checks. Whole-case 480/600-second deadlines are unchanged. The underlying commit-delay cause is not established and this does not certify device reload performance. Runtime stays frozen at 8620ce5 / build ccbafdba2b1a; four remaining round/side scopes must complete before publication.


## 2026-12-14T23:19:56Z — CHIP-001 retain side-payout checks through measured navigation latency

The prior fe7097 side cases committed after 91.345 seconds (desktop) and 100.271 seconds (phone), despite immediate HTTP 200. Current run 49416872854 / 0cd0c64 desktop sides confirms the same pattern: all 21 initial wager assertions pass; the 75-second navigation allowance expires, then the document commits after 89.273 seconds, with DOMContentLoaded/load about 75ms later and no application or failed-request errors. These are measured navigation limits, not failed payment assertions.

Only prepared-shoe reload now allows 150 seconds for commit. Settled-payout reload remains at 75 seconds. Every active-session, real-WebGL, asset, saved-wager and payout assertion and the whole-case deadlines are unchanged. No speculative render workaround or runtime change is added. Current successful round/tablet cases can contribute to the final matching-runtime receipt; only the remaining incomplete scopes need another completed pass. The commit-delay cause remains unestablished, and no device performance claim is made.


## 2026-12-14T23:27:47Z — CHIP-001 preserve the final settled-hand reload gate

The 0cd0c64 phone round completes Split, both Doubles, all four images, the exact $10,100 bankroll and single journal entry, and Next hand without a second payment. Its payout capture stage runs from 337.974s to 474.249s (136.275s), leaving only 5.27 seconds when settled-payout reload begins at 474.730s. The whole-case deadline then expires; 29 assertions passed with zero assertion/application errors. This partial run does not count as a complete round pass.

The workflow now gives round scopes the same bounded 600-second internal/630-second outer allowance, 11-minute step and 20-minute job as spot scopes. No script, assertion, fixture, image, input or runtime code changes. Other scope budgets remain unchanged. Existing successful matching-runtime cases are retained; the final post-settlement reload check must still complete before acceptance.


## 2026-12-14T23:37:12Z — CHIP-001 accepted for web release with explicit tablet limitation

Frozen runtime 8620ce5dd5e628c1303c4d3d233f0787ad8b8678 / build ccbafdba2b1a is accepted for web publication. Reviewed harness head is 83bec135cd0962381709af6a96681736d0d81a51. The completed combined evidence contains 22 of 23 scopes (21 candidate plus pinned baseline), 2,994 passing assertions and 112 hash-verified PNGs. All selected candidate runtime hashes match the frozen source, all recorded error counts are zero, and both profiles have five distinct collection atlas hashes. All 47 selected actual-3D frames and six final-runtime 2D sample frames were independently visually inspected. Both split/double round cases now pass their final settled-payout reload, resolving the previous incomplete gate. Side-payout/opponent cases also pass on desktop and phone.

The full automated aggregate remains false because the supplementary tablet case stopped at its final full-table capture. Its 100 passing assertions include all six real denomination spend/refund cycles and the exact $56 main + $5 each side wager ($9,929 bank). Its actual Gilded Maker PNG is hash-verified and visually reviewed; the second metadata row has no image file/hash and is not counted. No failed functional assertion or recorded application/request/geometry error occurred. Independent release review recommends publication on the sufficient completed scope, shared unchanged layout footprint, and this explicit remaining visual limit. No runtime/assertion weakening or extra optional rerun is included; the later redundant-target harness optimization is deferred.

The acceptance receipt retains exact artifacts, hashes, input/capture provenance, all 15 passing gesture regressions and their negative controls, 120-resource native packaging, broader CI limitations, and this manual release rationale. WebKit core passed 37/37. Worlds and session failures match recorded historical conditions; native OCR failed at an already-loaded table rather than its expected Home label, so no complete native pass is claimed. Fresh refs show main65af03b and gh-pages e2f20bd with only PR34 open. Publication is authorized and now proceeds with the four runtime paths plus dated status/log, preserving all other production assets. Merge, Pages and live-byte/browser verification are still pending at this checkpoint.


## 2026-12-14T23:46:52Z — CHIP-001 published and verified; feature complete

PR #34 merged at 2c30a2f4a50e6cff54642ed144d9057e5d4b313c from accepted head c6dd6878a102ee4990d3a0b3611c5ea94256a635. Production commit 6281f23391c678c6bc7a7452dbd90ef7201c7391 (tree fde3a405a09babd7e373356f723cc787ba137764) publishes the frozen 8620ce5 runtime / build ccbafdba2b1a. The six-path overlay retains 189 other existing production blobs/modes, adds only chip-art.js and deletes nothing, as independently verified from both actual remote trees.

Pages run 49421447006 succeeded; its deploy job completed at 23:45:20 UTC. At 23:45:53 UTC all 17 selected public URLs returned 200 and exactly matched accepted bytes. Root/index and plain/versioned chip artwork/renderer match, the new cache core is present, and unchanged layout/session/room assets remain exact. An actual cloud-Chrome reload then displayed the redesigned wallet stacks and dealer tray on House Classic; Settings visibly reported Queen City 21 · ccbafdba2b1a. Saved bankroll and zero wager were unchanged. No new wager/round was created. This is a post-publication 2D visual check; actual 3D desktop/phone verification is the separately accepted matching-runtime browser artifact set.

The completed acceptance remains 22 scopes, 2,994 passing assertions, 112 verified PNGs and 53 explicitly reviewed final-runtime frames. The supplemental tablet record stays incomplete with 100 passing checks and a reviewed Maker image; its missing full-table capture/tail is not relabeled. The full automated aggregate remains false. Broad CI and native OCR limits stay recorded; no native binary or all-repository-green claim is made.

CHIP_DEPLOYMENT.json records exact source/merge/release identities, Pages job results, all 17 public hashes, independent preservation audit and live-browser observations. This commit changes documentation only on main; production is not republished for a receipt-only update. CHIP-001 is complete. Environment realism/hosted-code work stays queued and accounts remain last. Refresh refs and claim the next feature separately.


## 2026-12-15T00:17:42Z — CHIP-002 claimed after owner reports ineffective Maker options

The owner supplied a Maker screenshot showing Neon circuit, Wide inlays and Original equipment and asked whether these controls change anything. The follow-up was interrupted before checks ran; work resumed at this checkpoint. Fresh main is 68c09f84514c3ba948fa945bb697416bc81118a6, gh-pages is 6281f23391c678c6bc7a7452dbd90ef7201c7391, and no PRs are open. The interrupted local release-receipt tree exactly matched committed main, so it was synchronized without discarding changes and an isolated `codex/chip-options` branch created.

Renderer source review confirms Equipment finish is a 3D no-op: look.equipment is not read and gear uses fixed/shared materials. Chip collection and edge are present in the full update path, artwork keys and texture replacement; no stale-cache defect is established. Previous tests did not directly compare equipment pixels, and the distinct 3D collection artifacts came from fresh scenes. The fix will give existing gear dedicated finish materials and verify actual same-session changes for all three controls, with Original restoration and saved-state preservation. Scope/ownership is recorded in PROJECT_STATUS.md. Existing publication authorization applies; this remains an unpublished follow-up to live build ccbafdba2b1a.


## 2026-12-15T00:23:14Z — CHIP-002 equipment material correction ready for rendered validation

The minimal renderer change retains dedicated body, trim, base and glass materials for dealer equipment. Warm brass, Silver chrome and Smoked steel now apply distinct palettes and material properties. Original restores the existing body/glass defaults and copies the current table trim/wood after worldLighting, including custom colors, maps and world roughness. Shared table/chip materials are unchanged; material identities remain stable through toggles, registered resources follow the existing cleanup path, and the reference clears on destroy. No geometry, inventory, rules or accounting code changes.

Independent review accepts source propagation, Original restoration, isolation and lifetime handling. JavaScript syntax and whitespace checks pass; an extracted production-function check using bundled Three confirms four distinct material states, A-to-B-to-A restoration, custom trim/rail/map/world-roughness restoration and unchanged shared materials. Build stamping is idempotent at bf0225ef1ec0; index changes only its generated scene/build fingerprints. Renderer SHA256 is 185173d120706c1a5799834fde12ac03d950762646ae1254827b1a114bcbf1de.

The live cloud browser visibly changed Original chips to Neon and Classic inserts to Wide within one lightweight preview. Silver chrome applies the expected grayscale/brightness to preview shoe/discard and tray frame while chip lanes remain unfiltered. The browser explicitly reports lightweight fallback; no actual-3D pass is claimed. The initial House Classic appearance and 2D mode were restored, preserving the saved $1,025 bankroll and shoe with no new wager/round. Focused same-scene rendered comparisons are in preparation; the candidate is not yet accepted or published. The old production renderer will serve as the equipment no-op negative control.


## 2026-12-15T00:27:17Z — CHIP-002 focused mounted-scene browser gate prepared

Runtime is frozen at c35c9f72b95d49e0ede749d894fbb11afbb59e12 / build bf0225ef1ec0. The new check_chip_options.py reuses existing isolated browser boot and native input helpers, without running the earlier denomination/gameplay matrix. It compares actual unmodified compositor pixels in chip/shoe/discard regions, grounded in live DOM bounds or projected existing 3D geometry. Repeated unchanged frames establish noise. Native collection and edge changes must alter visible chips and actual atlas bytes, then restore them. Equipment finishes must change actual shoe/discard pixels without changing chips; Original must restore the prior pixels. The complete saved profile apart from appearance, saved table/shoe/history, other view's look and live bank/wagers/wallet/cards remain exact. The same actual WebGL canvas must remain mounted and native changes must advance frames; no redraw hook is called. Existing wallet and wager pixels must change when returning to the game.

The new branch-push/manual workflow has exactly four bounded jobs: 2D phone, actual-3D phone, actual-3D desktop and a pinned old-production desktop negative control. The negative control uses the same visible-change gate and must detect the old equipment no-op. Desktop checks all four finishes; phone checks Original/Chrome/Original. Python syntax/import/CLI, thirteen embedded JavaScript snippets, workflow structure and whitespace checks pass. No rendered pass is claimed yet. The old full CHIP-001/2D matrices are unchanged and are not rerun as an unrelated publication gate. Fresh main remains 68c09f8, gh-pages 6281f23 and no PR is open. Production remains ccbafdba2b1a; the next step is to run and review these four focused cases before publication.


## 2026-12-15T00:30:35Z — CHIP-002 record and constrain Maker's existing first-open initialization

Focused run 49429316375 on harness c16152c05a43d956ead40965212143f51304a5dc stopped its 2D phone case after selecting Neon at 14.066 seconds on saved-state equality. The real $25 wager, $9,975 bankroll, inventory, initial capture and distinct 2D checks had passed; no visual option comparisons ran. Artifact 16829135204 is retained. The original failure report lacked full before/after state, so its exact differing field cannot be reconstructed from that artifact and is not asserted as a confirmed runtime defect.

Production source establishes an expected first-visit change: casinoMakerOpen calls drawSwatches, studioRefresh, studioLibrary and studioProfiles, which creates P.set.studioLooks=[] when missing. The isolated fixture did not supply that appearance-library field. The harness now records complete before/after Maker snapshots and a recursive diff. It permits only no change or the exact addition of that empty field, rejects every other difference, and then preserves the entire post-open state, including studioLooks, throughout all options and closure. Later failures retain full snapshots and diffs. No additional field is ignored; no pixel, native-input, actual-3D, restoration or error gate changes. Syntax/import/whitespace checks pass. Frozen runtime c35c9f7 / build bf0225ef1ec0 is unchanged and remains unpublished. A complete focused pass is still required.


## 2026-12-15T00:36:19Z — CHIP-002 actual-3D cases accepted; two precise harness corrections remain

Run 49429781749 / harness 0b1b75c883c3d8d6e2352d2a6a31c248a76b86df completes both actual-3D candidate cases: desktop 242 and phone 182 passing assertions, 22 PNGs and all 22 recorded runtime hashes per report verified. Independent visual review individually opens all 12 desktop and 10 phone PNGs and accepts their chip/edge/material changes and returns. Four equipment finishes differ pairwise on desktop; phone Original/Chrome/Original responds. Equipment-only comparisons leave chip pixels exact. Every restored Maker PNG is byte-identical to the starting image. Returned tables preserve the visible $25 wager and $9,975 bank. These are bounded compositor captures, not full-viewport layout or physical-device performance evidence. No additional runtime change is indicated.

The same run's 2D case confirms the exact permitted studioLooks=[] initialization and passes collection/edge changes and restoration. Chrome changes the shoe at mean absolute RGB 4.128566 with 34.5721% of pixels differing by at least 8. The mostly clear acrylic discard's whole box measures 0.418544 and 0.1126%, below the generic 0.5/1% gate, so that case remains failed. Independent inspection finds subtle expected grayscale/brightness on an almost white acrylic outline, not a newly established no-op. The fixed source-alpha frame support uses the original WebP alpha>=64 before its observed contain/rotation geometry, fixed 8x8 coverage sampling and majority coverage. This selects painted frame support independent of the image differences; the same support applies to noise/change/restoration and the original thresholds remain. The initial resampled-opacity probe (203/1,776 pixels, 0.9852% changed) also remains recorded as below threshold. The literal source-frame probe (109/1,776 pixels, RGB difference 2.431193, 2/109=1.834862% changed) was calculated before independent alignment confirmation; no cutoff was tuned afterward. Original whole-box measurements are retained. The new CI must validate the measured live geometry; this probe is not itself a complete case pass.

The negative-control setup skipped the candidate's initial wager and records one additional first-save default, profile.train.dly={n:0,streak:0,best:0,last:'',flawless:0,days:{}}. Source dailyLog() confirms this initialization. It will now make the same isolated native $25 wager before baseline capture, committing defaults through the app; train.dly remains fully preserved rather than excluded. The next explicitly marked [options-remaining] push runs only the two unfinished scopes while ordinary pushes/manual dispatch retain all four. Completed 3D cases remain accepted at exact frozen source c35c9f7; failed attempts are preserved, not relabeled. Production remains ccbafdba2b1a.


## 2026-12-15T00:41:28Z — CHIP-002 accepted for web publication after four complete browser scopes

Frozen runtime c35c9f72b95d49e0ede749d894fbb11afbb59e12 / build bf0225ef1ec0 is accepted. The selected evidence combines completed actual-3D desktop/phone cases from run 49429781749 (harness 0b1b75c8) with completed Original 2D phone and pinned old-renderer negative cases from run 49430791033 (harness fcc0c6f2). Totals are 588 candidate and 101 expected-negative assertions (689 passed), 36 actual UI PNGs and one source-support mask, all hashes verified. Independent reviewers opened all 36 UI images and the mask. All candidate runtime hashes match the frozen source, and all recorded page/console/request/geometry/WebGL error counts are zero.

The final 2D case passes 164 checks in 21.256 seconds. Observed live CSS geometry reproduces exactly 109 supported acrylic-frame pixels and the fixed unchanged-threshold Chrome measurement (mean RGB 2.431193, changed fraction 0.018349); the original unmasked failed metrics remain in its report. The mask is based on the unchanged asset and measured transform, never chosen from pixel differences. All noise/change/restoration masks match, and restoration is exact. The negative case passes 101 checks in 58.634 seconds, after staging the same real $25 wager as the candidates. Its native Chrome value saves and the scene advances, but shoe/discard pixels change by exactly zero, so the candidate gate correctly fails. All four old-renderer PNGs are byte-identical and match the corrected renderer's Original desktop Maker frame.

Every accepted candidate confirms visible collection/edge changes and restoration in one mounted scene, equipment isolation from chip pixels, updated wallet/existing-wager art on return, and preserved complete saved game state. Desktop distinguishes all four finishes; phone checks Original/Chrome/Original. Direct automated equipment comparisons cover shoe/discard; tray changes are independently visual and supplementary. Compositor crops do not certify the full viewport or physical hardware performance. Earlier failed attempts remain failures; the prior run's overall failure is not relabeled green. The two passing actual-3D cases were retained by exact runtime hash, and only unfinished scopes were rerun. Prior broad CI/native limits remain separately recorded in CHIP_ACCEPTANCE.json.

CHIP_OPTIONS_ACCEPTANCE.json retains exact run/job/artifact/report/image/source identities, comparison metrics, state fingerprints, methodology chronology and review hashes. Fresh main remains 68c09f84514c3ba948fa945bb697416bc81118a6 and gh-pages 6281f23391c678c6bc7a7452dbd90ef7201c7391, with no open PR before this checkpoint. The owner-authorized publication now proceeds through PR/merge and a four-path production overlay: index.html, table-scene.js and dated status/log only. Other 191 production blobs/modes remain intact. This documentation-only acceptance checkpoint uses [skip ci], and the subsequent merge reuses the already completed exact-runtime focused evidence; no required protection is overridden. Pages and public-byte/browser verification are still pending, so ccbafdba2b1a remains the public build at this dated checkpoint.


## 2026-12-15T00:43:39Z — CHIP-002 merged and publishing the exact accepted runtime

PR #35 merged at 38c85bb4e83a0787518c499b8e26f4f65d0646ea from accepted source head 0e8bd18eb45e61615b680879d06a84f3a09f600b. All 22 accepted runtime hashes match the actual merge. Frozen source c35c9f72b95d49e0ede749d894fbb11afbb59e12 / build bf0225ef1ec0 remains unchanged after the four complete browser scopes, 689 passed checks and review of 36 UI PNGs plus the fixed source mask.

This production checkpoint is based on freshly verified gh-pages parent 6281f23391c678c6bc7a7452dbd90ef7201c7391. The overlay changes only index.html, table-scene.js, PROJECT_STATUS.md and docs/WORK_LOG.md. It retains the other 191 production blobs and modes, deletes/adds nothing and keeps 195 files total. The index and renderer are the exact accepted blobs; this does not replace production with main's entire tree. The owner authorized publication. Pages deployment and public HTTP/browser verification remain pending at this dated commit, so no completed-live claim is made here. A final receipt and completed status will follow on main, without another docs-only production deployment.


## 2026-12-15T00:47:09Z — CHIP-002 published and verified; follow-up complete

PR #35 merged at 38c85bb4e83a0787518c499b8e26f4f65d0646ea from accepted head 0e8bd18eb45e61615b680879d06a84f3a09f600b. Production commit 316f6a3d5258fec66dc7cbfdda582ab17644e61e (tree cfc6ea7ccf1bcb063ed263b2eb8ccd88ca74c47a) publishes frozen source c35c9f72b95d49e0ede749d894fbb11afbb59e12 / build bf0225ef1ec0. Independent actual-remote-tree review confirms the exact four changed paths, 191 other unchanged blob/type/mode entries, no additions/deletions and 195 files total. All 22 accepted runtime hashes match the actual main merge.

Pages run 49431887579 succeeded; the deploy job completed at 00:45:10 UTC. At 00:45:52 UTC, all 17 selected public URLs returned 200 and matched the accepted bytes exactly, including root/index, plain/versioned renderer and chip artwork, service worker, unchanged layout/session/room assets, casino preview and the dated status/log. The live cloud Chrome tab was then reloaded normally. House Classic visibly displayed the wallet/dealer artwork, and Menu → Settings → Version showed Queen City 21 · bf0225ef1ec0. Bankroll remained $1,025, current wager $0, with five discards and 7.9 decks left; no new wager, round or appearance preference change was made. Settings was closed and the verified table left ready for review. Actual 3D evidence remains the separately accepted exact-runtime desktop/phone browser artifacts; the final live check is Original 2D and the visible version.

Acceptance is complete: four selected cases, 689 passing assertions, 36 individually reviewed UI captures and one verified source mask. Source, report, archive, harness/helper and PNG identities are retained. The old-renderer negative control reproduces the exact no-op while the candidate passes. Earlier failed attempts, subtle 2D clear-acrylic metrics, small measured baseline noise, cropped-image limits and prior broader CI/native limitations remain documented. Publication does not relabel those results, claim physical GPU performance, or distribute a native binary.

CHIP_OPTIONS_DEPLOYMENT.json records source/accepted-head/merge/release identities, Pages jobs, all 17 public hashes, preservation audit and live-browser observations. This final receipt/status/log commit is documentation only on main and uses [skip ci]; production is not republished for receipt-only changes. CHIP-002 is complete alongside the already-published chip redesign. Environment realism/hosted-code work stays queued and accounts remain last. Refresh refs and claim subsequent work separately.


## 2026-12-15T01:09:32Z — CHIP-003 claimed: missing wallet denomination during a hand

The owner reports that the $500 wallet chip disappears during play and returns when the hand ends. Fresh remote main is a825f93cdfa1f134b6109b22a8b85a04863dc04f and gh-pages is 316f6a3d5258fec66dc7cbfdda582ab17644e61e, with no open PRs. ChatGPT claims codex/wallet-chip-visibility under the owner's existing fix/test/publish authorization. Production remains build bf0225ef1ec0.

Two independent source inspections identify the syncControls rule that removes zero-count wallet denominations outside betting. The DOM keeps all six controls with actual counts and disables active-hand wagering. The planned correction retains every denomination using the existing disabled wash, without changing inventory, bankroll, settlement, geometry or input guards. The screenshot does not establish the user's precise inventory; isolated synthetic fixtures will reproduce the reported $200 wager/$7,444.50 bank with both zero and positive $500 counts.

Root owns the renderer, generated page stamps, README and shared status/log/receipts. Supporting validation owns a narrow actual-3D phone harness/workflow, its tests README entry and the existing cinematic wallet test's visibility expectation. The previous test explicitly encoded disappearance; the new all-six contract is intentional and preserves disabled-input/accounting assertions. Independent review is read-only. Next: implement, verify real Chromium 3D with positive and pinned-old-renderer negative controls, review images, and only then merge/deploy and verify live bytes. No implementation or browser pass is claimed yet.


## 2026-12-15T01:11:13Z — CHIP-003 display correction implemented; browser acceptance pending

Claim c75ced51b84665feb64574ab112d5d2d0db36c17 is published on codex/wallet-chip-visibility. The only renderer behavior change removes syncControls' phase/count early return. Every denomination selector now retains its existing position and minimum one-chip artwork; the normal resting wash and phase/disabled input guards are unchanged. README describes the all-six behavior. No inventory, bank, bet, settlement, material or layout code changed. Index differs only in three generated stamps.

Candidate build a95553da47dd has page SHA256 fbcc2d1b81d93d8910025fdbe25f8ca8a58b8ce939cc06b5c7ea90cae8fdcc71 and renderer d7c331d8e12eccad3ed37d06b69c997d5e3a73b4dc7cdfa6ec001a360a1861c2. node --check succeeds and a second stamp run leaves the page bytes identical. Independent source review passes the narrow scope and disabled/accounting invariants. The focused actual-3D phone harness is still being prepared; no browser or release pass is claimed. Production remains bf0225ef1ec0.


## 2026-12-15T01:13:45Z — CHIP-003 focused browser regression prepared

Frozen implementation f609d6f1971673182fcc425c5818ccf7a4881b5c remains build a95553da47dd with the reviewed page/renderer hashes unchanged. The new Wallet visibility evidence workflow runs two jobs only: current candidate and pinned published renderer316f6a3d5258fec66dc7cbfdda582ab17644e61e. Each uses two isolated Grove phone390x844/DPR2 wallets at $7,644.50, one without a $500 chip and one holding it. Native $100 taps create a $200 wager/$7,444.50 bank. A fixed saved shoe deals player16/dealer16, then a dealer5 produces one $200 loss after Stand.

The harness requires actual WebGL and the same mounted canvas, normal phase paints, exact wallet/DOM counts and cents, all six visible anchors, disabled/unpickable controls during play and result, complete game/save preservation after a native disabled-$500 tap, exactly one history entry and no duplicate payment on Next. The old renderer must reproduce only the zero-$500 missing anchor during player/done, while its held-$500 control and both reopened betting rows remain complete. Three full visible captures per wallet retain before/during/after evidence for independent pixel review; anchors alone do not establish visible pixels. Runtime, helpers and Grove assets are hashed. Bounded navigation/whole-process deadlines and unconditional failure artifacts retain actual failures.

The existing cinematic wallet test deliberately changes its obsolete present==(count>0) expectation to all six present, adds an explicit zero-$500 assertion and retains disabled/pick/accounting checks. Source review of the harness and workflow finds no blocker. Python compilation, JavaScript grammar, fixture arithmetic, workflow matrix and diff checks pass. No local browser run is claimed; the isolated CI browser execution is the next required gate. Production stays bf0225ef1ec0.


## 2026-12-15T01:26:28Z — CHIP-003 accepted after complete actual-3D phone comparison

Frozen runtime f609d6f1971673182fcc425c5818ccf7a4881b5c / build a95553da47dd is accepted at harness head6903a71c235e87faf94c9b98cf137e033d108ab3. Workflow49436420376 completes both jobs successfully: candidate152174455346/artifact16831549210 and published-negative152174455512/artifact16830988411. All four isolated Grove phone cases complete324 checks and12 full visible PNGs. Independent reviewers individually inspected every PNG; root also compared the two zero-$500 active-hand frames directly. All archives, reports, images,22 runtime files,2 Grove assets and harness/helpers match pinned source. Candidate ZIP3f0ee08707b3a2d8190ec821367247af74e50159eb710fe921b3f9a88ae3db25; baseline ZIP69eccc8191648d83d2e16807fc2b57f3b9c798125ed801f1a588c4bac4d11c89.

The old zero-$500 case visibly reproduces the empty slot during play and its rendered anchor is also absent during the held result. Candidate zero/held wallets retain all six selectors; the old held-$500 control remains visible. Every corresponding before/after image pair is byte-identical. Native $200 wagering produces$7,444.50 bank, then exactly one$200 loss/history entry and shoe advance1→5→6. Disabled visible-$500 taps preserve complete game/save; no tap is claimed on the old absent target. Reopening betting never repays or changes wallet inventory. All reports show zero application, console, request and WebGL errors.

The actual WebGL phone viewport is390x844/DPR2 on Chromium160/ANGLE/SwiftShader, with normal phase paints and the same mounted scene. Candidate cases complete239.966/232.847s; baseline281.988/274.823s, within existing600s budgets. No failed attempt, relaxed assertion or rerun was needed. Full PNGs cover staged/player/returned phases; held result has state/input assertions. No physical-device performance, amended legacy-WebKit execution, broad-suite or native certification is claimed.

WALLET_VISIBILITY_ACCEPTANCE.json contains the complete identities, source maps, case states and independent review receipts. This documentation-only acceptance checkpoint uses[skip ci]; the merge will reuse completed exact-runtime evidence rather than repeat unrelated suites. Current main a825f93 and production316f6a3 remain unchanged with no open PR at the refreshed checkpoint. The authorized next action is PR/merge and a four-path gh-pages overlay, then Pages/public-byte/live-browser verification. Production is still bf0225ef1ec0 here.


## 2026-12-15T01:31:32Z — CHIP-003 published and verified; wallet visibility correction complete

PR #36 merged at c7130ae2edff0fdfa6de745a07313b5e3d701f92 from accepted head 71baa61d705bb6d71127f84468098124de504232. Production commit 5343649f2063f316e6dcbddc533f427b8742d833 / tree 1e3df87cfc575dd16f4c183c718e8219c6028fee publishes frozen runtime f609d6f1971673182fcc425c5818ccf7a4881b5c / build a95553da47dd. Independent actual-remote-tree review confirms exactly four changed paths, 191 other blob/type/mode entries preserved, no additions/deletions and 195 total files. All 22 runtime files and both Grove assets match the accepted source in both actual merge and release.

Pages run 49438529714 succeeded; deploy completed at 01:28:58 UTC. At 01:29:42 UTC, all 17 selected public URLs returned HTTP 200 with exact accepted bytes and build markers. The existing live Chrome tab was then reloaded normally. House Classic visibly loaded, and Menu → Settings → Version displayed Queen City 21 · a95553da47dd. Bankroll stayed $1,025, wager $0, with five discards and 7.9 decks left. No wager, new round or appearance/preference change was made. Settings was closed and the table marked ready for review. This live check is Original 2D/version verification; the exact-runtime isolated phone cases supply actual-3D proof.

Acceptance remains complete: four actual-3D cases, 324 passing checks and 12 individually reviewed full visible PNGs, including the exact old zero-$500 gap and corrected visible selector. Disabled-input, complete-save, wallet-cents and exactly-once loss/return checks pass with zero recorded errors. All identities and reviews are preserved in WALLET_VISIBILITY_ACCEPTANCE.json; WALLET_VISIBILITY_DEPLOYMENT.json records the completed release. No optional reruns or further runtime changes were needed. Broader/native and physical-device limits remain explicitly scoped.

Final receipt/status/log are saved on main using a documentation-only [skip ci] commit. Production retains its dated publication checkpoint; no docs-only deployment loop is introduced. CHIP-003 is complete with the chip redesign and Maker follow-up. Environment/hosted-code work stays queued and accounts remain last.


## 2026-12-15T01:53:23Z — WORLD-002 claimed after owner selects environment realism

The owner selected roadmap item1: believable3D worlds, beginning with Grand Casino as the visual quality reference. ChatGPT claims codex/world-002-realism from freshly verified main e61a141de4e52ba46efe7f2156709224478c3b1a; gh-pages remains5343649f2063f316e6dcbddc533f427b8742d833 / build a95553da47dd. No open PRs were present and the working tree was clean. Existing authorization includes browser verification before publishing and continuing verified releases.

Root coordinates renderer/material/lighting, assets/dependencies, stamps and documentation. Casino support owns casino-room.js after design review; other-world art support is initially read-only until precise sections/module ownership are assigned. Validation support prepares focused actual-WebGL source-pinned evidence, with no unrelated broad matrices. The goal includes all six worlds, beginning with a reviewed Casino reference; the earlier pilot is not complete photorealism. Gameplay/accounting, the completed chip work, Original2D/fallback and customization controls must remain intact. Hosted code, Journey and accounts stay queued; accounts last.

Source/old actual-preview review identifies a still-stylized repeated skyline, repeated wall composition, flat dark upholstery and an overly broad floor highlight as concrete Casino targets. These observations are not a fresh full-device visual certificate. Next: obtain current representative actual renders, choose bounded material/light/scenery improvements, implement under clear ownership, review paired phone/desktop/tablet evidence and lifecycle/gameplay risks, then publish and verify the accepted production overlay. No runtime change or new live result is claimed yet.


## 2026-12-15T02:01:27Z — WORLD-002 baseline capture ready; implementation in progress

Claim6032b2b160e5a1f13f7bf340ce1f4ab0942bbba3 remains the active branch base. The new focused world evidence harness/workflow uses pinned published commit5343649f2063f316e6dcbddc533f427b8742d833 for13 independent baseline jobs: six worlds on desktop/phone plus Casino tablet. Each stages a native$25 wager in an isolated$1000 fixture and records full saved-game preservation, a full visible seated frame, an explicitly UI-excluded actual orbit canvas, normal repaint/camera/reset behavior, actual WebGL, all world/material/requested-source hashes and errors. Disabled wallet controls remain visible and must be unpickable; enabled ones must pick. Casino retains the existing black-table pixel gate. Baseline appearance is observation, never candidate acceptance. Candidate mode adds actual Maker-derived640x400 thumbnails and a separate bounded world-switch/2D/remount/context-recovery/hand-settlement case. No live user state or service is used.

Python compilation/import/CLI,33 embedded JavaScript grammar checks, workflow parsing/matrix review and diff checks pass. Local browser execution is not claimed; the authorized isolated CI browser supplies the visual gate. The new workflow uses explicit world-baseline/world-candidate commit markers, bounded600s processes and retained failure evidence.

Parallel runtime changes remain unstaged and unpublished. Root owns Casino materials, per-world lighting, floor finishes, reflection/integration, dependency/stamps and shared docs. Casino support owns the room module and one generated city exterior asset/provenance. Non-Casino support owns furnishing/Lodge/sky/natural helpers excluding root's roomFloor/buildWorld, with no game/camera/input edits. Static Casino construction with supplied finishes is135356 triangles/78 mesh batches versus released150780/79; optional city omits repeated procedural tower meshes. Actual browser performance/appearance is still pending. The generated city texture is1774x887 at286876bytes; no upscaling or photoreal-runtime certification is claimed.

This commit contains only the focused harness/workflow/tests documentation and dated status/log. The world-baseline marker starts the pinned comparisons while implementation continues locally. Production is unchanged at build a95553da47dd. Next: inspect baseline frames, finish integrated runtime, stamp and capture the candidate, address concrete failures, then publish only accepted bytes under existing authorization.


## 2026-12-15T02:07:34Z — WORLD-002 integrated candidate frozen for actual browser review

Baseline harnessc52f61141b18c4d3dceadece1f905a9ad9a64e25 started run49443335522 against published5343649f2063f316e6dcbddc533f427b8742d833. At this checkpoint all12 desktop/phone cases and24 images are complete/hash-verified with no recorded application/asset/GL errors or observed seated-layout violations; Casino tablet remains running. Actual baseline frames confirm dark block-like city/window dots, nearly black upholstery, broad white floor reflection and repeated artificial foreground treatments. They are comparison observations, not new-renderer acceptance.

Candidate build f70efd7afb9f freezes the coordinated environment work. Casino uses generated exterior8377905f4d53798fcfdaafb5551e812572820f239948c6dcd45901b95dbc4a8c beyond modeled glazing, curved chairs, vertical wood and continuous counter finishes, calibrated satin floor roughness and warm/cool room lighting. The source image remains1774x887 with no upscaling. Captured-light rig changes now invalidate the room reflection without recapturing for chip-only changes. Grove receives rooted banks/ferns; Ocean framed dry decking and outside reef/seabed; Ember rough dark basalt and local connected lava; Astral structural bays; Lodge refined flames/glow and irregular trees. All six use tailored light/floor treatments; generic glowing platform rings are removed.

WORLD_002_IMPLEMENTATION.json contains exact source hashes, generated asset integration, CPU construction and independent material callback/shader review. Node syntax, diff checks and idempotent stamping pass. Canonical page behavior and renderer outside the environment function block are byte-identical to the parent. Casino's24 focused source assertions pass. Geometry construction is finite, deterministic and owned/disposable across the five other worlds; their selected geometry falls34–69%. Casino panorama geometry is135356 triangles/78 meshes versus150780/79. These are CPU counts, not WebGL or physical-device frame-time certification.

The new city is in SWv11/SHELL and the build fingerprint; existing recursive native img copying and byte checks cover it, with no new native build claimed. Original gameplay/accounting/chip/input code, CSS and session guard are unchanged. This world-candidate push starts13 real-WebGL world/device captures plus one bounded lifecycle/state/settlement check. Actual source-matched Maker frames will supply new previews after visual acceptance. Current public build remains a95553da47dd. No new live or visual pass is claimed; next is image/test review, concrete fixes if needed, authorized publication and live verification.


## 2026-12-15T02:22:16Z — WORLD-002 targeted visual refinement after actual first-candidate review

The pinned baseline run49443335522 completed13 render cases/858 assertions/26 PNGs. First candidate94fe5b2545365b2d00f2858612592efa0a475c19, run49444275586, completed13 render cases/1004 assertions/32 PNGs and six Maker-derived previews with all source/archive/helper identities verified. Casino appearance is accepted within those desktop/phone/tablet, seated/orbit/Maker views: glare removed, readable upholstery, continuous counters and detailed exterior. City texture remains1774x887 and visibly soft in wider views. Five other worlds were visually rejected for flat disk terrain/texture repeats, Ocean seabed height, severed Ocean/Astral cutaway beams, and stylized Lodge fire/sparse firs. Their first thumbnails are not imported.

Refinement build fa19b77d29d1 fixes those observed defects using non-repeating uneven terrain, actual ground-height placement for scenery, a lower seabed, complete supported structural instances, crooked trunks/taller selected fronds, irregular local terrain-following fissures and turbulent fire/full layered firs. New terrain is2035 vertices/3920 triangles per surface, with finite upward normals/valid indices and level playable Grove/Ember centers. Frame43-check CPU review preserves12-bay placements, batches and triangles and finds no unsupported retained beam across720 directions per world; shader WebGL compilation/appearance remains pending. Natural/Lodge CPU construction is deterministic, finite and owned; exact receipts are embedded in WORLD_002_REFINEMENT.json. Casino code/assets and gameplay paths are unchanged; source applicability will retain correct capture/source attribution. Node syntax, diff check and idempotent stamping pass.

The first lifecycle completed233 passing assertions, world texture counts47/47/47/47/47, remount46/46 and byte-identical context recovery, then failed a45-second predicate wait after both split hands correctly lost to dealer21 at bank950. Source confirms keep=true intentionally holds busy=true until native Next. Only the readiness predicate changes to phase done plus visible Next; all32 check call structures, native Next/no-repay/idle assertions and600-second bound remain unchanged. This failed attempt stays recorded and is not counted as a completed pass.

The targeted world-refine workflow mode runs ten changed desktop/phone render profiles plus the complete lifecycle. No unrelated broad matrix is added, no assertion is weakened and no runtime game logic is changed. Next: inspect corrected actual images and lifecycle, import accepted actual Maker thumbnails, finalize source/asset applicability and publish under existing authorization with Pages/public-byte verification. Main/public remain unchanged; public build a95553da47dd.


## 2026-12-15T02:33:02Z — WORLD-002 accepted after corrected actual renders and complete lifecycle

Selected evidence is complete: original-candidate Casino desktop/phone/tablet contributes224 checks/seven PNGs; corrected7a0e1243c74aa56f8f3c93917d894e1daa4f9399 contributes ten other-world cases/780 checks/25 PNGs and a complete248-check lifecycle/two PNGs. Total1252 passing checks,34 individually reviewed PNGs and six actual640x400 Maker thumbnails, with zero recorded page/console/request/WebGL errors. Run49446281347 is completed/success. Baseline13 cases/858 checks/26 PNGs remains comparative evidence. WORLD_002_ACCEPTANCE.json embeds exact source/archive/helper/image hashes, all independent reviews, scoped Casino applicability and the initial rejected art/failed predicate history.

Reviewed visual improvements include corrected Casino glare/upholstery/counter/city, natural-ground seam removal and rooted Grove depth, lower Ocean seabed, supported Ocean/Astral frame cutaways, jagged local Ember fissures and turbulent Lodge fire/full exterior firs. Broad simple terrain, procedural bark/vegetation and soft1774x887 panoramas remain documented. No full-photorealism or physical-device GPU claim is made.

The corrected lifecycle completes in376.118 seconds with all248 checks. It preserves the active pair of eights and dealer9/back through world switches, two remounts and real context recovery; textures stay47/47/47/47/47 and46/46, recovery RGB MAE1.74485e-7. Split/Stand/Next returns to betting at exact950 without repeat settlement, with the renderer idle. The former held-result predicate is corrected without weakening any assertion or increasing the600-second bound. Root independently viewed both active-card recovery images.

All six accepted actual Maker preview WebPs are imported byte-for-byte. Two-pass stamping yields final build3a42cdf6afc2; only Scene-assets/BUILD markers differ from tested7a0e page behavior, and all other runtime code is unchanged. Casino's original94fe/buildf70 images retain their real provenance via explicit source applicability, not relabeling. Canonical page/chip/game/input/camera/CSS/session preservation is verified. No optional broad rerun or native distribution is claimed.

This acceptance checkpoint uses[skip ci] after completed exact-scope actual browser gates. Refreshed main e61a141 and production5343649 remain unchanged; no open PR was present. Existing user authorization covers the next PR/merge and minimal gh-pages overlay, followed by Pages/public HTTP exact-byte verification. Public build remainsa95553da47dd at this checkpoint. Hosted-code/Journey/accounts stay queued, accounts last.


## 2026-12-15T02:39:25Z — WORLD-002 published and verified; accepted environment release complete

PR #37 merged accepted source fe0137452c1fd5872ef4beb15221dd762d986cbc at38913600e2b04ce5d167b78b7d7912d68a63b90d. Production commit51bc4e348369bb9de01811eaeeaa8775b416665e / tree71e3eb1c82979fe988e010611ac09ba560d774ae publishes build3a42cdf6afc2 over prior5343649f2063f316e6dcbddc533f427b8742d833. Independent actual-remote-tree audit passes289 checks: exactly14 intended overlays, two new city files,197 total files,183 prior blob/type/modes retained, no deletion or existing mode change. All12 runtime/asset overlays match accepted source/merge; merge and accepted trees are identical.125 captured source records and60 unchanged unique production dependencies are verified with explicit capture/final mapping.

Pages run49448132104 completed successfully; deploy finished02:36:46UTC. At02:37:42UTC all26 public URL checks returned HTTP200 and exact accepted bytes/build: root/index, plain/versioned dependencies, vendor, offline helper, city image/provenance, six actual previews and dated status/log. No live-user wager or preference change was made. The exact-runtime isolated Chromium cases supply actual3D evidence; public HTTP checks establish serving, not an additional interactive3D run.

Acceptance remains1252 passing checks,34 individually reviewed PNGs and six actual640x400 Maker previews. Full refined lifecycle includes world switches, remounts, near-pixel-identical context recovery, exact once-only split settlement, native Next and idle rendering. Casino evidence retains94fe provenance via source applicability; five worlds/lifecycle retain7a0e provenance. Independent final-preview/stamp review passes62 checks; final code equals tested refinement and only six actual preview bytes/generated page markers change. Initial visual rejection and incorrect harness predicate remain recorded. No assertion was weakened or budget raised.

WORLD_002_DEPLOYMENT.json contains the completed release evidence. Final receipt/status/log are committed on main using[skip ci]; gh-pages keeps its dated publication checkpoint without a docs-only redeployment loop. Remaining art limitations include soft1774x887 backgrounds and simplified/procedural terrain/vegetation; no completed-photorealism, physical-device FPS or new native-binary claim is made. The next queued task is DESKTOP-001 hosted-code/layout work. Player Journey and later polish remain ordered, and accounts stay last. No new feature is claimed.


## 2026-12-15T02:48:30Z — CAMERA-001 claimed after phone look-direction feedback

The owner requests full up/down/all-around viewing in3D on a phone, taking priority over queued hosted-code work. Fresh main48b21a9544205585a6f70db69ca9dd57064ef509 and production51bc4e348369bb9de01811eaeeaa8775b416665e/build3a42cdf6afc2 are confirmed with no open PR. ChatGPT claims codex/camera-001-free-look. Root owns camera/input integration, camera menu/hint, stamping and docs; room support owns only the separately retained ceiling material; validation owns focused actual-WebGL trusted-input evidence.

Source confirms yaw is unbounded but every view looks at the table. Vertical orbital pitch clamps to.39–1.07 normally/.22–1.38 in camera controls; phone vertical gain is95/height compared with180/width horizontally. The intended fix separates safe eye position from gaze, supports nearly straight up/down plus360° horizontal travel, balances vertical phone sensitivity, preserves home/reset projection and gesture priorities, and retains an independent Maker camera. Casino's existing cutaway removes the ceiling directly over the normal seated eye, so that ceiling needs its own owned material kept outside the cutaway when full upward gaze is enabled. No geometry or artwork redesign is intended.

Browser gates will include all six new upward/downward views, phone/native touches, rotated tablet signal-mode isolation, desktop controls, a pinned old-source negative, complete save preservation and return to usable betting/hand controls. Root will publish under existing authorization after actual acceptance and verify deployment/public bytes. No implementation or new live result is claimed by this claim-only commit.


## 2026-12-15T02:57:11Z — CAMERA-001 implementation and bounded enclosure support ready for browser evidence

Candidate build57dbe5f42577 changes the live camera from fixed-table-target vertical orbit to independent gaze with a fixed safe seated eye. Absolute elevation is bounded at±88.5676°; continuous yaw, existing zoom clamps, exact home/reset projection, Maker independence and Done's retained direction are preserved. Touch vertical gain uses180/min(logicalWidth,logicalHeight), retaining rotation mapping. The visible menu/hint now explains look-around and Reset. Game source differs only in those two strings and generated fingerprints.

True upward viewing requires complete ceilings: Grand Casino receives a private owned plaster clone exempt from room cutaway; Lodge receives a downward timber cap at14.4/radius20,32 radial/rim beams without upward faces,16 connected ordinary-cutaway upper posts, and a closed retained dedicated winter backdrop. No existing transforms, random consumption, lights or texture pixels change. Lodge's bounded delta is768 triangles/two batches/48 instances/four owned resources, with exact disposal. This adjusts the original claim's no-geometry expectation only where the newly reachable view required a missing enclosure; it does not expand into general world art work.

Independent source checks pass515 camera assertions across36 world/layout combinations and19 Casino ceiling checks. Default/reset matrices exactly equal pinned production; eye stays above floor and below the Casino ceiling, and near-pole gaze remains finite/upright. Lodge construction/resource/RNG checks pass. Both modules parse, whitespace checks pass and stamping is idempotent. CAMERA_001_IMPLEMENTATION.json retains the exact reports/hashes. No actual browser or live publication result is claimed in this checkpoint.

The focused nine-job camera workflow exercises native phone/rotated tablet/desktop, all six world up/down views, actual GPU draw matrices, save equality and a pinned old-release negative. Review identified private DRG access in the draft harness before it ran; observation-only forwarding wrappers around the existing exported grab/cancel APIs replace it without adding a production test getter. Lodge's existing lean case also captures its Maker view. Browser/visual acceptance is the next gate, followed by already-authorized publication and exact live verification. Public source/build remain51bc4e348369bb9de01811eaeeaa8775b416665e/3a42cdf6afc2; no conflicting PR was present.


## 2026-12-15T03:08:01Z — CAMERA-001 first actual attempt rejected; isolate post-swipe menu input

Run49451361037 tested7093a71009ae95005ec0480715547b4eaa8c9cdb/build57dbe5f42577. All eight completed candidate cases establish fresh+88.5676° actual GPU gaze with fixed eye and unchanged save, then fail: Casino's three up images are uniformRGB53,33,19; Lodge is near-black; Astral's upper starfield is visibly clipped/sparse; Grove/Ocean/Ember reach a full up panorama but Menu does not open after one trusted tap. The old-source negative is still running. Reports, archives, source identities and interrupted PNGs remain recorded as failed evidence.

The camera's range works; exposed indoor surfaces need bounded detail/illumination fixes, and Astral stars must be exempt from room clipping. Source/ray analysis confirms the existing player-side Casino ceiling is blank under all sampled up rays; Lodge's dark downward timber has no useful direct illumination and no beam in that footprint. Contributors are making isolated overhead corrections, preserving global lighting, game logic and input. Actual corrected acceptance remains pending.

The new[camera-input-diagnostic] trigger runs only Grove phone/world with unchanged600s/630s bounds. Observation-only event/menu tracing distinguishes missing native click from handler execution/open-then-close. It forwards bMenu.onclick with original this/arguments/return, records class mutations, and waits3s for the visible menu after one native tap. There is no retry, synthetic page click, transport change or weakened existing assertion; all41 previous check ASTs remain. This commit stages only test/workflow/tests README/status/log, preserving concurrent unstaged room edits. Production remains51bc4e348369bb9de01811eaeeaa8775b416665e/build3a42cdf6afc2. Full acceptance and authorized publication are pending.


## 2026-12-15T03:13:37Z — CAMERA-001 overhead refinements and coherent native-input test prepared

Initial run49451361037 completes with eight rejected candidates and a successful pinned old-source negative (378 checks/four exact PNGs,554.386s within600s). Every candidate reaches actual+88.5676° upward gaze with fixed eye/save, but their next image/menu gates fail. Old source remains downward for native vertical gestures and moves its eye; horizontal sweep, pinch/cancel, keyboard, Reset, menus and complete saves pass. These first-run failures stay recorded and excluded from acceptance.

Diagnostic894796edda7fbb317730b51e5065082f119a539a/run49452556864 retains the rejected7093 runtime and traces the Grove failure. Its single post-swipe Menu action delivers trusted pointer/touch start/end with defaultPrevented false in capture and bubble, but no compatibility mouse/click, original-handler invocation or modal mutation. Earlier setup activation works. This confirms the missing browser click rather than an application handler closing the menu. Exact transport cause was not isolated. The next harness uses one page-lifetime CDP session for all mobile gestures and native50ms touch taps at unchanged validated hit points; it adds no DOM click, retry or game-handler change. Shared helper default behavior is AST-identical after factoring the forwarding method. All42 prior camera check ASTs remain.

Build8efe42bc1d1b contains bounded exposed-surface corrections. Casino adds retained4.2-unit shallow coffers using private existing plaster/brass/cove clones,110 instances/1100 triangles/three batches, no new texture/light; lowest underside13.52000002 exceeds maximum eye13.38880869 by.13119133, beyond the.1 near plane. Lodge adds private baked wood fill/darker beam finish and16 connected tie segments,160 triangles/one material/no added batch or texture/light. Its original furnishings,32 prior beam transforms and RNG are unchanged. Astral only exempts its existing dedicated starfield material from room cutaway, preserving star geometry/colors/count/random sequence.

Thirty source comparisons map the unchanged515-camera proof through10 exact camera/input/HUD/Maker/clipping/paint scopes;181 other runtime entries are unchanged. Both modules parse, whitespace checks pass and stamping is idempotent. CAMERA_001_REFINEMENT.json retains exact source/resource reports and the rejected/diagnostic history. No corrected rendered acceptance is claimed yet.

The full nine-case camera workflow now includes the coherent native input, complete traces, retained indoor variance gates and a predefined sparse-sky oracle only for Astral up: actual4200-point draw, source-dark background, bright stars in all outer quadrants and nonzero signal. Casino phone adds one Maker capture alongside Lodge,33 expected images. The same600s/630s bounds, fixed-eye/world-gaze,360° sweep, pinch/cancel, hand-signal, Reset and complete-save gates remain. Run the full candidate next, then actual image review, authorized merge/publication and exact live verification. Production remains3a42cdf6afc2 until accepted.


## 2026-12-15T03:37:59Z — CAMERA-001 native-tap method rejected before game entry; bounded driver probe

Refined7676df0c2fb9976c932292f4418a58e201614b6f/build8efe42bc1d1b run49455723080 rejects all eight touch cases at Home, including the unchanged old negative. Input.synthesizeTapGesture produces trusted pointer/touch start/end but no compatibility click; Home's original handler is never reached and no3D draw or corrected roof image occurs. Page/console/request errors are absent. Desktop retains the existing mouse path and is still running. These are failed harness-input results, not camera or new room image evidence. All exact archives/reports are retained.

Source inspection of installed Playwright1.62.1 confirms its native touchscreen.tap uses concurrent raw Input.dispatchTouchEvent start/end on the page client, not queued synthesizeTapGesture. Chrome's successful synthetic-gesture callback does not assert a DOM click. The precise original post-drag suppression cause remains unproven; no production Menu or input code has been modified to accommodate the test.

This commit adds only a bounded native-touch probe, its single[camera-touch-probe] workflow trigger, test notes and required handoff. Seven fresh contexts compare baseline Playwright,50ms serialized and concurrent raw pairs, explicit emulation, mixed/persistent post-swipe input and the rejected synthetic method. Each records trusted click/handler counts and full propagation traces. An observed working driver is confirmed on real isolated2D Home without a wager, page error or save change. The probe has175s internal/180s outer limits and does not claim WebGL acceptance. Runtime and full camera harness stay unchanged. After observed driver proof, finish the pending touch and image gates, then authorized release and exact live verification. Public release remains3a42cdf6afc2.


## 2026-12-15T03:42:59Z — CAMERA-001 desktop passes; native post-swipe probe refined

Refined run49455723080 completes its desktop case with345 passing checks/four PNGs in384.996s. All four vertical gaze checks reach±88.5676° with fixed eye; horizontal travel is360°, eight Menu activations each have one trusted click/handler, complete saves match, and error lists are empty. The corrected up image shows Casino coffers. Source/harness provenance is retained; independent full image review is pending. Failed touch attempts in that run remain excluded.

Probe8ede2742a7d05b5ca76282f3f40f6818f0bafb35/run49456598939 completes in6.456s. Four fresh-context raw/Playwright paths yield a single trusted click, and raw50ms opens real isolated2D Home with bank1000/no wager/errors. Both instantaneous swipe-then-tap paths still suppress compatibility click after650ms. This disproves persistent session alone as a sufficient remedy; the synthetic-tap method also fails. All11 audit checks pass and negative observations remain explicit.

The next probe adds only paced eight-step motion, paced motion plus120ms stationary pre-release dwell, and native touch scroll with preventFling:true/speed800. All use the observed raw50ms tap and retain650ms between release and tap. Event traces now include touchmove/scroll and viewport/page offsets. Current Chromium primary source establishes an80ms stationary-on-UP velocity reset and an analogous native prevent-fling end dwell; exact browser configuration and actual fling occurrence remain unobserved. This is a bounded mechanism test, not a production handler change or an arbitrary after-action wait. Runtime/full camera harness remain unchanged. Complete actual mobile acceptance after driver proof, then already-authorized publication and public verification; live stays3a42cdf6afc2.


## 2026-12-15T03:45:19Z — CAMERA-001 observed native motion remedy; seven pending touch cases

The ten-variant probe eef8ecb4d388c79e7c9043138673494184846224/run49457246266 completes in11.719s on Chromium160.0.8195.19. Three added motion variants each produce one trusted click/handler after the swipe: eight30ms steps; those steps plus120ms stationary end dwell; and native touch scroll with preventFling:true. Page/visualViewport offsets remain zero, scale1,390×844. The original instantaneous mixed/persistent swipes still lack compatibility click; synthesizeTapGesture still fails. Negative evidence is retained. Working raw50ms native taps also preserve the isolated real Home control. This demonstrates an observed movement-timing remedy without claiming an unobserved browser fling as root cause.

The camera harness now follows the observed eight-step raw swipe,120ms pre-release stationary dwell and raw50ms tap. Pinch/reverse pinch use the same pacing discipline without changing original endpoints or chip-first/second-finger cancellation checks. Cancel still emits real touchCancel. All camera, input, image, save and timeout contracts remain. The focused touch-candidate workflow runs only the seven outstanding candidate mobile cases; accepted desktop7676/run49455723080 and pinned old-negative51bc with7093 harness/run49451361037 are preserved under exact identities rather than rerun or relabeled.

Root individually reviewed all four corrected desktop images and accepts the normal seated/reset layout, visible coffer ceiling and continuous downward floor/rug for this camera scope. The report has345 passing checks and zero errors. Phone/tablet and remaining actual room images still require acceptance; runtime remains7676/build8efe42bc1d1b, publication is already authorized and public build remains3a42cdf6afc2 until the pending gates finish.


## 2026-12-15T03:54:22Z — CAMERA-001 native controls pass world checks; close the two deck footprints

The five non-Casino e036/run49457713095 cases pass751 technical checks with16 exact PNGs and no recorded errors. Independent review accepts14 images within camera scope and holds Astral/Ocean down: both show the curved platform only in the upper approximately38%, with open space/seabed beyond its edge below. Root separately opened and confirmed both. These are valid rendered frames but an unacceptable seated-floor composition. Their six world images will be replaced, not relabeled or silently accepted. Grove/Ember/Lodge and corrected desktop/old-negative evidence retain actual provenance. Casino phone/tablet remain in their bounded test step at this checkpoint.

The isolated deck correction changes only roomFloor indices1/3 to radius35 from11.4, retaining the same96-segment cylinder, height, material, texture and world-space pattern. UV repeat multiplies by35/11.4 and offset becomes1-35/11.4; the original texture scale/phase remains exact. All other renderer bytes, four other world branches, random consumption, furnishings, lighting and resource counts remain unchanged.28 focused source/UV/ray checks pass; the maximum sampled near-down corner radius34.568646 at zoom23 in32:9 is inside the polygon's34.981261 inradius. Six established layouts require circumradius at most28.301. This does not promise every oblique ray stays over the deck.

Buildabcba42a5403 stamps idempotently; module syntax and whitespace checks pass. CAMERA_001_DECK_REFINEMENT.json preserves the rejected images/review and exact bounded source evidence. The new[camera-deck-candidate] workflow selects exactly Ocean and Astral with the existing world scope, native harnessSHA0518c61746750018ffdb1ff1d25f547752df99b00dae4c81701d1255a1cd35e9, thresholds and600/630s limits. No broader suite is repeated. Actual corrected images, completion of Casino touch review, combined acceptance and already-authorized publication remain pending; public build stays3a42cdf6afc2.


## 2026-12-15T04:02:01Z — CAMERA-001 scoped completion after software-render deadlines

Casino phone/tablet run49457713095 stop at the original600-second deadline, after291/226 successful assertions and seven captured images. Neither has a failed assertion or app/console/request error. Phone reaches native Deal/exact paired hand before active-up motion; tablet reaches successful zoom-in before reverse-pinch motion. Native gesture latency accumulates in software WebGL: phone movements take36–50s and tablet movements75–88s. Both raw reports remain passed:false, with exact interrupted state and completed obligations retained. Independent review accepts only their seven completed appearance captures.

The three new completion scopes retain the original600/630s limits and every assertion: phone active-hand tail; tablet pinch/reverse/cancel/recovery plus native Deal; tablet active-hand tail. Each begins with the same isolated shoe fixture and native $25 wager. No full core run is repeated. The two active tails supply exactly the missing reset-active-hand images, and the input-only tail reports vertical coverage as unexercised. All46 original check ASTs are unchanged; inlining the extracted helpers reproduces the original full core/world sequence apart from scope dispatch and report metadata. Driver/oracle/Reset methods stay exact. CAMERA_001_COMPLETION_SCOPES.json preserves the timeout diagnosis and complete obligation mapping. No runtime is staged in this test-only commit.

Two-deck run49458933717/source4b0b24a/buildabcba42a5403 passes299 technical checks/six images. Actual review accepts up/down but rejects both seated frames: the expanded far-side floor blocks Astral's planet and most Ocean reef scenery. This superseded geometry is not approved for publication. A bounded player-facing extension will keep the original far-side floor footprint while covering the downward camera range; only the two affected world cases will repeat. Other accepted evidence remains reusable under exact source mapping. Public stays3a42cdf6afc2; publication is authorized after the outstanding obligations and images pass.


## 2026-12-15T04:03:52Z — CAMERA-001 floor coverage preserves the far-side environment

Actual run49458933717 remains rejected for seated-view composition: the full-radius floor hid Astral's planet and most Ocean reef, despite299 passing technical checks. The final isolated material refinement keeps the original11.4-radius disk complete and discards only added outer floor on the far side of the existing roomCut normal. It binds that normal by reference after construction and uses a dedicated program-cache key. No camera/view/input method, world randomness, geometry, UV scale/phase, texture/material/light/resource count or other-world branch changes.

The focused36-check proof confirms minimum1.642824 cut-plane clearance for every sampled near-down frustum corner across zoom7–23/layouts through32:9 and1599 reopened original seated far-side rays. JavaScript syntax and whitespace checks pass. Build4d468ac933ca stamps idempotently. CAMERA_001_DECK_CUTAWAY.json records exact source evidence and retains the visual rejection. Only the two deck world cases repeat under the unchanged600/630s limits. In parallel, run49459828693/source931824c is completing the three scoped Casino obligations; neither prior timed-out report is relabeled passed. Final combined acceptance/publication is still pending, and live stays3a42cdf6afc2.


## 2026-12-15T04:11:38Z — CAMERA-001 accepted for already-authorized publication

Final source2f63118b38b285e352b056e0cff8f2b519a4ff38/build4d468ac933ca passes the complete composed source/gesture/save/visual gate. Independent audit086f6e0c3484d417dd688498a8bfac11f54d3efb5967b02cd7f1f83a8e439af8 passes315 comparisons with no pending item or audit error. Twelve raw reports cover nine complete logical cases and33 individually reviewed PNGs. There are2,108 candidate assertion executions plus378 pinned-negative assertions (2,486 total). No application/console/request/WebGL errors are recorded in selected evidence.

Both original Casino core reports retain passed:false for600-second deadlines. Their517 completed assertions/seven images remain explicitly partial, while three completed scopes supply every missing obligation: phone hand177,tablet hand173,tablet pinch/recovery/nativeDeal145 (495 total). The original46 assertion ASTs and full core sequence remain exact through helper expansion. No interrupted action is counted. Active Reset images preserve cards,$25 wager,$975 bank and all six denominations; rotated tablet restores its saved signal mode.

Final Ocean/Astral run49460152019 passes299 assertions and all six source-bound image reviews. Planet/reef seated views are restored, downward floors remain continuous and upward views remain complete. The10 retained Grove/Ember/Lodge images,13 selected Casino images and4 old-negative images have independent exact-hash reviews. Historical blank/dark ceilings, clipped stars, driver failures, floor-edge failures, oversized-floor seated failures and raw deadline reports remain recorded rather than rewritten.

CAMERA_001_ACCEPTANCE.json includes the portable audit, source/harness mappings, obligation composition, all selected visual receipts and limits. Runtime is frozen; this commit changes documentation only. Fresh remote observation at04:09:33UTC found main48b21a9544205585a6f70db69ca9dd57064ef509,production51bc4e348369bb9de01811eaeeaa8775b416665e and no open PR. Merge/publication are authorized; final main/release/Pages/public-byte receipts follow separately. No physical iPhone/Safari performance claim is made.


## 2026-12-15T04:16:40Z — CAMERA-001 merged, published and public bytes verified

PR38 merged accepted head84ac09bc5b8119015fc133971cec856934b199ae asfe791c753d2c2924c96f8b6fcda03fe5484994c1. Accepted and merge trees are exactly7ee6c03bd4fe4da5b9c9ce44f450c7b1669432d1. The accepted head changes only three documentation paths from tested runtime2f63118b38b285e352b056e0cff8f2b519a4ff38/build4d468ac933ca; no runtime changed after acceptance.

Published release940fd8d18dc5739a43b815317485fe6069fa2880, parent51bc4e348369bb9de01811eaeeaa8775b416665e, treee2f752e1bedf79f1c9c784ebbe4311c0360e2311. Independent actual-remote preservation receipt361d578088a6283940e83b4e68cde675f96279841bd3662cb6fe7d2e73ab116f passes224 checks:197entries, exactlyfive accepted overlays,192 prior blob/type/mode entries retained, no deletion or mode/type change,184 tested runtime dependencies exact, independently fetched index/renderer/room bytes match accepted SHA256/build.

Pages run49461345291 succeeded for the exact release SHA (updated04:14:14UTC). At04:15:25UTC all26 public responses returned HTTP200 with exact accepted bytes/build, including root/index, plain/versioned dependencies, offline/vendor helpers, unchanged world assets/previews and the publication checkpoint. Public verification was read-only; no live-user wager, save or preference was changed.

CAMERA_001_DEPLOYMENT.json retains the merge/release/Pages/publicHTTP/preservation receipts and scope limitations. Browser acceptance remains nine logical cases/12 original reports/33 reviewed PNGs; the two original600s deadline statuses stay false and are completed through the three explicitly mapped successful scopes. Final completion receipt/status/log are saved on main only; production keeps its dated publication checkpoint without a receipt-only redeploy. The task is complete and ownership released. DESKTOP-001 remains next; accounts stay last.


## 2026-12-15T04:14:45Z — CAMERA-002 isolated follow-up for zoomed room coverage

The owner asked to continue the 3D worlds. An independent continuation reviewed the camera source and completed evidence while preserving a concurrently active publisher. CAMERA-001 now has merge fe791c753d2c2924c96f8b6fcda03fe5484994c1, release940fd8d18dc5739a43b815317485fe6069fa2880 and successful Pages49461345291. Fifteen independently fetched public URLs exactly match build4d468ac933ca at04:14:29UTC; all192 other production entries remain unchanged. The other session's final receipt must be preserved.

The additional code review confirms a newly reachable Casino floor-edge exposure after zooming out and looking nearly straight down: distance18.75 (one Zoom out, then Done) projects the existing floor boundary to y749/844 on phone and y699/768 on desktop. At Explore distance23, a desktop upward ray also passes beyond the retained roof. These are mathematical source observations, not new visual captures. Default-zoom CAMERA-001 images remain accepted, and this does not invalidate their recorded scope.

Claim CAMERA-002 on codex/camera-002-room-coverage, isolated from the active publication checkout. Runtime ownership is limited to Casino floor/roof coverage in table-scene.js/casino-room.js. A focused harness will retain actual WebGL, native camera controls, unchanged source/camera behavior, complete saves and Reset/Maker composition, with bounded cases rather than a repeated full input matrix. Root owns stamps/status/work log. Publication remains authorized after affected actual images pass. This claim changes no runtime.


## 2026-12-15T04:18:37Z — CAMERA-002 preserves the completed camera release handoff

Integrated main5d5bba5 and its final CAMERA-001 deployment receipt unchanged into the isolated follow-up. The live Settings screen independently displays build4d468ac933ca. This continuation browser reports disabled WebGL and correctly uses the lightweight fallback; it supplies no actual3D acceptance. Restored House Classic after preview inspection; visible bank$1025/wager$0/shoe7.9decks/five discards remain, with no new wager or round. Focused real3D evidence remains the CI browser gate.

A read-only review also resolves stale DESKTOP-001 wording: the recorded TriLux post-Reset failure was a pre-paint DOM position and commit71dbf3f fixed the wait without weakening bounds/accounting. Subsequent actual-WebGL runs passed. The backlog now records that specific resolution; it does not certify all future layouts. Runtime files owned by the room contributor remain uncommitted and excluded from this documentation merge.


## 2026-12-15T04:24:10Z — CAMERA-002 indoor surface correction ready for focused rendering

The source review also confirmed a Lodge floor gap at allowed Explore distance23: near-down corner radius27.378404phone/27.902009desktop exceeded its radius25floor, while its existing radius20roof still covers those near-up views. The same bounded correction now includes both indoor floors; Lodge roof stays unchanged. Casino floor72x72 retains its original43x43square, Casino ceiling48x48 retains originalcoffers/openback, and Lodge floorradius35 retains its originalradius25disk. Added floor is restricted to the viewer side. UV remapping preserves procedural/scanned grain scale and phase; the existing satin roughness shader remains composed with the cutaway.

Candidate build60d0e4a97500 passes82 CPU/source checks, both JavaScript syntax checks and whitespace checks. Camera/input/Maker source and otherfourworld geometry/shaders/texture transforms remain exact; resource/RNG/triangle/light/instance deltas arezero. Sourcebounds cover15layouts through32:9, zoom7–23 and near-vertical gaze80–88.5676degrees. CAMERA_002_IMPLEMENTATION.json retains the actual proof and limits.

The focused browser gate will compare both rooms on phone/desktop plus a pinned CAMERA-001 Casinophone negative, with native zoom and look controls, actualdraw matrices, geometry+pixel coverage, saved state and Reset/Maker framing. No unrelated full gameplay/inputmatrix is repeated. Actual render acceptance and already-authorized publication remain pending; live staysbuild4d468ac933ca.


## 2026-12-15T04:34:49Z — CAMERA-002 rejects Lodge material boundary despite passing geometry checks

Run49463239638 completed five cases from candidate59eb5cad735208ee80fac67ced04401068e4745a/build60d0e4a97500: Casino phone269 checks, Casino desktop269, Lodge phone216, Lodge desktop216, pinned old Casino phone267; all raw reports passed, with28 PNGs. All five archives match their published SHA256 digests. Casino maximum up/down views are complete; pinned old Casino down has91/169 ray hits and42.7725% clear-background pixels. Casino Reset/Maker comparisons are exact.

Independent and root visual review reject both Lodge maximum-down images: wood ends in a curved boundary and gray snow covers much of the frame. snowyPines builds its existing18.7–40 radius ring at y=-5.485 above the backing floor top-5.5. The initial oracle intersected only the structural floor. Earlier Lodge gap wording refers to the wood backing geometry, not a proven clear-background hole in the released full scene. The accepted Casino results remain retained; Lodge will add a bounded viewer-side snow cutaway, with near-side visible-layer and pixel checks, an exact rejected-source negative, and direct normal-seat/Maker comparisons. No assertion is weakened, and the600-second process bound stays. No CAMERA-002 publication yet.


## 2026-12-15T04:38:07Z — CAMERA-002 bounded Lodge snow correction ready for focused retry

Build75a86dd0320e adds only a private onBeforeCompile shader to the existing Lodge snow material. It discards snow within radius34.98 on the viewer-facing side, revealing the timber; far-side and outer snow retain their original geometry, texture, position and appearance. The cut is inside the actual radius35 polygon's34.98126056 inradius, exceeding the proven34.56864613 near-down requirement. No new geometry, material, texture, light, instance, triangle or RNG call is added. Casino and every camera/input/Maker function remain unchanged. Renderer SHA256 b4c60f6c39f590d198d8b58d30dff04f224187d9161a1159daaa31e9164a0d21; casino-room SHA2569ac5cdc5e9406fcd175d68025d25efe76e9bf8866c02b971c691680e080951d5.

Twenty-four additional CPU/source checks pass and retain the prior82-check floor/ceiling proof. Captured-pose calculations map all original Lodge snow-occluded near-down samples to wood with no uncovered region; seated/Maker viewer-side radii stay below18.7. These remain calculations until new rendered evidence. The focused retry retains every original assertion and adds all-layer occlusion plus fixed5x5-patch warmth gates for viewer-side radii18.75–34.98. Two candidate Lodge cases and a pinned59eb5ca Lodge desktop control run with unchanged600-second bounds. The control must pass structural coverage while specifically reproducing visible snow. Publication remains pending.


## 2026-12-15T04:49:25Z — CAMERA-002 final room evidence accepted

Final runtime835256d1471ce53a2bdbcd7b47f78f85fc2dcebb/build75a86dd0320e passes run49464773570: phone223 checks/199.005s, desktop223/250.161s, pinned occluded desktop222/309.181s. Corrected views have169/169 floor hits and zero background;91/91 phone and102/102 desktop visible-wood/warm-patch samples pass. The negative has0/102 of each, with102 matched snow occlusions while structural coverage passes. All archive/source/helper/report/image identities and complete save invariants pass independent audit.

All15 new originals are reviewed. Corrected max-down images show continuous timber; all eight normal Lodge images are byte-identical across sources. The pinned control exactly reproduces the first attempt. Source-mapped Casino evidence combines into four candidate cases/two controls,984+489=1,473 assertion executions and33 PNGs. Full history retains eight raw reports,1,905 checks and43 reviewed captures. Two original Lodge reports and their ten images remain explicit rejected-case history; only two images are individual visual rejections.

The committed-source audit passes28 checks: only the14-line Lodge callback and generated stamps differ; all other renderer bytes and Casino source remain exact. The committed stamper reproduces the page entirely in memory. The82-check initial proof and24-check refinement embed exactly in the implementation record. CAMERA_002_ACCEPTANCE.json records normalized evidence paths with original receipt/source/image identities and review decisions. No runtime change follows acceptance. Authorized merge/publication and exact live verification are next; public stays4d468ac933ca.


## 2026-12-15T04:53:48Z — CAMERA-002 source merged; live publication blocked by automatic approval review

PR39 merged accepted80e3becd77ba13d133245148dec78f818210c9e0 at9166a96a1ff3c40dd60c29844e39ba140b5a7cbf; its tree equals the accepted source. Prepared release61539141ad1a93a59f282c537e06f5116704e63e/tree13d85aab21db6337a684b419e44f5d2abb20dc25 contains the three reviewed runtime files plus dated status/log over actual production940fd8d18dc5739a43b815317485fe6069fa2880.

Automatic approval review rejected the expected-head update of gh-pages, stating that advancing the public branch is a production deployment and the current continuation request did not explicitly authorize that effect. The rejection was honored; no workaround or repeat deployment mutation was attempted. Fresh remote GETs confirmed gh-pages still940fd8d, main9166a96 and the prepared commit object exists. At04:52:29UTC, public root/index and both affected JavaScript files returnedHTTP200 and exact previous-release bytes/build4d468ac933ca. No candidate Pages deployment started; the latest live Pages run remains49461345291.

CAMERA_002_DEPLOYMENT.json records the fully reviewed build75a86dd0320e, prepared commit, blocked action/reason and unchanged live evidence. All implementation, browser review, source merge and release preparation are complete. The remaining action is explicit user approval to publish this concrete candidate, followed by a fresh branch lease check, Pages success and public byte/build verification. Keep DESKTOP-001 queued until this release is verified.

Independent remote release-candidate audit at this checkpoint passes13 checks and remains explicitly UNPUBLISHED. Actual GitHub trees confirm exactlyfive overlays and192 preserved path/type/mode/blob entries,197 files total, no additions/deletions/mode changes. The three runtime blobs match accepted80e3bec and merge9166a96 exactly. Two independent ref reads retain actualgh-pages940fd8d. Receipt SHA2569bfc308fbf5967e5a64985fdf8f50e7409f158bfb12fd818c2328f9357af3751 is embedded in the blocked deployment record. No publication retry occurred.


## 2026-12-15T12:46:07Z — CAMERA-002 explicitly authorized, published and verified live

The owner explicitly approved live publication. Fresh GitHub refs still showed gh-pages940fd8d18dc5739a43b815317485fe6069fa2880 and main1052ddb44291add3be29a61374c1e4a78d8c86a6, with no open PR. A fresh independent remote-tree audit passed10 checks, reconfirming the prepared parent/tree, three accepted runtime blobs and exactfive overlays/192 preserved entries. The former automatic review block is resolved by the new explicit authorization; no workaround was used.

The expected-head gh-pages update to61539141ad1a93a59f282c537e06f5116704e63e succeeded. Pages run49542924139 completed successfully for that exact release. At12:45:33UTC, all15 checked public URLs returnedHTTP200 and exact release bytes/build75a86dd0320e: root/index, plain/versioned renderer/room/chips/styles/sessionguard, serviceworker and dated status/log. Actual fetched release trees have197files, exactlyfive changes,192 untouched path/mode/type/blob entries and no additions/deletions. All three runtime hashes match acceptance. No live play, wager or preference change was made.

CAMERA_002_DEPLOYMENT.json now records the successful deployment and public verification while preserving the historical approval rejection. The1,473-assertion/33-selected-image acceptance remains unchanged; no additional runtime edit or unrelated test rerun was needed. This docs-only main update completes the shared handoff without a receipt-only production redeployment. CAMERA-002 is complete; DESKTOP-001 remains the next queued task and account development stays last.


## 2026-12-15T12:53:34Z — CAMERA-003 gameplay camera-position work claimed

The owner requests easier movement toward/over the table, suggesting two-finger movement. Fresh refs are main869bceeb0d356938a073c791012ceafa4fb8e2f2 and public61539141ad1a93a59f282c537e06f5116704e63e/build75a86dd0320e, with no open PR. The existing two-pointer branch only changes distance; it ignores centroid translation. An isolated worktree/branch codex/camera-003-table-position preserves all other work.

Claim runtime table-scene.js, focused validation harness/workflow/tests README, root camera UI hints/stamps/docs, and independent read-only bounds/interaction/visual review. Determine a predictable slide/pinch contract that helps gameplay, retains one-finger look and chip ownership, and keeps camera bounds within accepted room surfaces. Reset/Maker and complete save/active-hand preservation are required. Desktop gets an equivalent movement gesture. No runtime change or new test pass is claimed in this entry. DESKTOP-001 stays queued; account work stays last.


## 2026-12-15T13:09:36Z — CAMERA-003 movement implementation ready for native evidence

Build `99a9d15c0ae2` implements bounded two-finger centroid movement and latched desktop Shift-drag, while span remains pinch zoom and ordinary drag remains look. The eye moves horizontally toward/over the table and keeps the original zoom-dependent height. Sideways offset is limited to +/-3, forward component stays at least 3, and total horizontal radius stays inside the previous seated orbit. Reset clears offsets/held input; Maker is independent. Root adds responsive hints, menu wording and Shift+arrow movement. No world art/geometry, chip/card, rules/accounting, save or 2D behavior is changed.

The implementation caught an interleaved-pinch edge: a transient centroid shift could clamp the look angle and leave residual drift. Anchoring lookTilt alongside distance/position fixes it. The portable production-source proof passes 21 checks, with a negative control reproducing 0.02674539 radians of drift without that anchor. Five baseline profile matrices and eight distance-extreme bounds pass. Root reran the 21-check proof; independent source/algebra review accepts the frozen renderer `5e8e5415c37e06f141239932c3db214c4b6cbb739d1c37c750ab1a60d7b8d36f`. Node/inline syntax, whitespace and idempotent build stamping pass. CAMERA_003_IMPLEMENTATION.json retains the complete proof and limitations.

Native validation owns the new focused browser harness; root now owns its four-case workflow and tests README in addition to UI/docs. The gate uses actual WebGL/native events, useful moved-view wagers and gameplay, complete save invariants, contact recovery, Reset/Maker and a pinned `61539141` phone negative. All images still require review. This checkpoint claims implementation/source checks only; browser acceptance and authorized publication remain pending, with live still `75a86dd0320e`.


## 2026-12-15T13:14:33Z — CAMERA-003 native gate started on the frozen candidate

Candidate `f6facc27a7a222c3a4516823f0db2cada0a91ccd`, tree `63c1a74ecc1a4af1e3c1a7d8ebe0c1154bb174c1`, is published to the feature branch. Run49548052525 has four active native-browser cases: phone, rotated tablet, desktop and pinned public phone. Runtime remains build `99a9d15c0ae2`; no runtime or harness edit follows the test snapshot. The shared handoff records the actual source/run and keeps browser acceptance pending. A draft review will expose this active branch to other contributors without starting a separate feature. This documentation-only checkpoint does not change production.


## 2026-12-15T13:27:11Z — CAMERA-003 native prefixes retained; bounded completion prepared

Run49548052525 on frozen f6facc27a7a222c3a4516823f0db2cada0a91ccd/build99a9d15c0ae2 ended with four incomplete raw reports. Phone completed266 checks then timed out during maximum-view capture; rotated tablet completed171 then timed out during moved-view capture. Desktop completed267 of268, with its sole failure sampling a white center patch between card pips. Old phone completed257 of258, with its sole failure requiring hidden Deal/Clear buttons during phaseplayer. All application/console/local-response/request error collections are empty. All four archive digests were verified. These outcomes remain passed:false.

Independent review inspected all14 original PNG files (12 registered captures plus two duplicate diagnostics). Phone/desktop moderate views are useful and the desktop extreme is clearly legible; outer phone bets/chips crop as an intentional closer position. Useful card-center span increases25.96%/28.37%; the exact public negative remains unchanged. No uncaptured tablet/phone image receives a verdict. Root independently inspected the phone moved and desktop moved/maximum frames.

Only completed obligations are reused. Ten bounded capsules cover phase-correct active UI, same-run active Reset pixels, native Stand/Next, independent Maker pairs, missing phone maximum pixels, and missing tablet input/visual recovery. Corrected printed-region analysis retains variation requirements and original failure metadata. Runtime/world assets remain unchanged; test orchestration, receipts and handoff are the only work in this checkpoint. No native acceptance or publication yet.

The final completion harness141e7701710c37b01163d40bdf1413b5827e44113036f028bcbcdb4eeddad32b passes AST/22 embedded JavaScript syntax checks and independent source/scope review. Four offline audits retain their original report/image identities; all eight active images pass projected printed-index checks. Independent +/-1.3degree endpoint evaluation also passes all24 image-angle combinations (minimum ink13.43%, minimum max-channel deviation62.53, versus3%/3 thresholds). These pixel audits complete only the original blank-patch diagnosis, not missing native gates. The ten completion cases are ready to run.


## 2026-12-15T13:46:30Z — CAMERA-003 nine completion capsules accepted; two tablet obligations isolated

Run49551810673 on d12ee87d6e5ccd1f2a636ebecc8b00b429671d4c completed nine successful capsules:1,179 passing checks and17 PNGs. Independent audit rechecks complete state equality, exact Maker revision2-to-3-only transitions, all source/served identities and native Stand/Next. The four Reset and four Maker image pairs are byte-identical, with exact camera matrix comparisons. Each deliberate round records one loss/history entry/additional dealer card and bank975; Next preserves the settled statistics/history/shoe position. All error lists are empty.

The rotated-tablet input capsule retains passed:false at600.2seconds. All173 completed assertions passed, including useful framing (+23.056%), ordinary look/reversal, three-to-two-to-one contacts, cancellation and native Reset. Its sole saved moved image is visually accepted within scope. The next fresh pair's paced motion took138.202seconds; its release started at572.061seconds and hit the deadline. Post-release movement, terminal checks and the maximum image were never reached and are not counted as completed. All32 available originals have individual visual decisions.

Only two bounded capsules are added: tablet recovery through the fully released fresh pair (no PNG work) and tablet maximum view (one PNG). The maximum uses a safe native.78 slide if actual DOM/pick guards permit it, with the existing.3+.6 sequence as fallback; a.10 start candidate is restricted to long rotated touch and retains every endpoint guard. Independent review accepts harnessa97d89ec3d8f5c9ea8f0b21425815d69ef64c4b11c3b5534bd4c2f1b373be626. All execution bounds stay unchanged. The three runtime files remain exact build99a9d15c0ae2; source/visual/acceptance receipts continue to distinguish completed prefixes, successful capsules and raw failures. Publication remains pending.


## 2026-12-15T13:57:55Z — CAMERA-003 composed native and visual evidence accepted

Final run49554854074 on9da6bbf6fd4174c4571575842cf560b48945d7bd/build99a9d15c0ae2 succeeds: tablet maximum89checks/234.466seconds and recovery129checks/241.011seconds. The actual safe native.78 maximum path uses the existing.20 start and ends atZ3.000000143; no fallback or added.10 start is needed. Fresh contact recovery fully releases its next pair, reaches the expected rendered pose and passes all terminal state/error/source/served checks. No runtime change follows the first native candidate.

Independent audit verifies16raw reports,2,531passing assertion executions (2,007candidate/524negative),11successful bounded capsules and five preserved failed/partial reports. All31registered PNGs and two duplicate diagnostic files have individual visual decisions. Completed Reset/Maker pairs are exact; native Stand/Next accounting is exact once. All composed obligations are complete. The original three deadlines and two unsuitable oracles retain their failures, with immutable source/archive/report/image identities. The explicit Maker betting-pair/active-state scope distinction is preserved.

The independent final source mapping confirms first candidatef6facc, completiond12ee87 and final9da6bbf runtime/blob/build identities. Broader automatic2D and iPhone simulator workflows pass. Chip regression has21successful jobs and two deadline-only incomplete reports (84/84 and100/100 completed assertions). General WebKit session takeover, shared-coach text and rotated-Maker threshold failures have exact prior-run matches and unchanged relevant functions/tests; they remain real open limitations. No new CAMERA-003 regression is identified by those failures, and no full general-suite pass is claimed. The source audit records the exact current/prior runs and conditions.

Acceptance is scoped to the reviewed browser sizes/native inputs, save/gameplay invariants, visual frames and source bounds. Physical-device/Safari performance is not certified. Source merge, actual five-file public-tree audit, Pages deployment and live byte/build verification remain separate next steps under the owner's publication authorization.


## 2026-12-15T14:05:07Z — CAMERA-003 published and verified live

Accepted sourceaefa8a1d4b4bbfd7191d7ed008e4d2ef0ebbc68d merged through PR40 at8d5c63ac27f7cb60668ae87d2f3359645b203c17; the merge tree equals the accepted treee2c977e82305c4aa372e5167dcbfd04f0db54281. Prepared release75c513d56e909973a76554dc3434d90cd001aa8d/treecb2cae72a3e7ef92aa5e0c6ea20b549f1b890bb7 has sole parent61539141. Root and independent actual-GitHub audits verify exactlyfive overlays,192 identical remaining path/type/mode/blobs,197 total entries and no additions/deletions/type/mode changes. Allthree runtime blobs/SHA256/build markers match every accepted native candidate. The frozen14-check release audit is retained.

Under the existing owner publication authorization, the expected-head gh-pages update succeeded and was fetched at14:02:59UTC. Pages run49557968146 succeeded for the exact release at14:03:25UTC. At14:04:19.740621UTC, all17 public checks returnedHTTP200 and exact committed release bytes/build99a9d15c0ae2: root/index; plain and versioned renderer/room/chips/both table styles/sessionguard; serviceworker; dated status and worklog. There are no byte mismatches. No production user play, wager or preference action occurred.

CAMERA_003_DEPLOYMENT.json embeds the successful Pages/public-byte evidence and separate accepted-source/merge/release identities. Its33-image/2,531-passing-assertion scoped acceptance is unchanged; original failed/partial reports and broader historical-CI limitations remain documented. This final documentation-only main update closes the handoff without a receipt-only production redeployment. CAMERA-003 is complete. DESKTOP-001 remains queued and account development stays last.


## 2026-12-15T21:39:00Z — DESKTOP-001 layout and usability work claimed

Justin authorized number 1 from the agreed roadmap: hosted-table code placement and responsive gameplay usability. Fresh main is bacefd9507e224e95e6f488815980bea0f115146, public remains CAMERA-003 build99a9d15c0ae2, and no open PR was returned. Branch codex/desktop-001-table-layout starts at that verified main. Root owns runtime/header styling, any confirmed renderer layout fix, build stamps, README and handoff docs; a supporting validator owns a focused browser test and a separate read-only reviewer audits the layouts.

Source confirms the hosted code still occupies the equipment-caption row. Move it to an unobtrusive accessible header position with access to Players/invitations, then inspect phone, tablet and laptop layouts, orientation changes, active and crowded hands, and 2D compatibility. Preserve the already-corrected post-Reset TriLux check. No new runtime or validation result is claimed in this entry. The owner’s existing publication authorization applies after review and verification. Player Journey follows; accounts remain last.


## 2026-12-15T21:44:37Z — DESKTOP-001 compact shared header ready for browser review

Candidate build1f79a01fa205 adds the full Table code beside Menu, with a native44px control opening the existing Players/invitation sheet. renderPlay updates its visibility, text, accessible name and the shared-header layout together. The code is removed from cinematic equipment captions while Original2D keeps its prior placement. Solo retains only its two visible header controls; exploration hides the header through its existing behavior. Runtime changes are index.html and table-scene.css only.

Independent source review found no blocking CSS, accessibility or runtime issue. Syntax, focused Python compilation,98-test inventory and whitespace checks pass. A focused nine-case Actions workflow tests six WebGL viewport profiles, Original2D, explicit fallback and encrypted local guest/code rotation; short568x320 landscape and wide-code320px checks are included. Review corrected three test-fixture assumptions before execution: shared rounds clear automatically, joining closes Players, and continuous relay polling cannot satisfy global network-idle. The production fixture's four hands10/11/12/13 versus dealer26 and own-bankroll1000 to1100 were independently traced. Browser execution, screenshots and publication remain pending.


## 2026-12-15T23:06:56Z — DESKTOP-001 visual review and crowded-hand refinement

First browser run49668258400 at source d5856c80b35e6700ed91cc98922c74af3c659dc4/build1f79a01fa205 completed phone, small-phone, guest and numerical fallback cases. Actual images verified the unobtrusive code and readable controls, but exposed cramped side labels in fallback and a tiny first Main ring in 3D split hands. The 3D cause is tableLayout dividing the first hand's slot among four targets while other hands have only Main.

Refined builda28c2a5dd1e8 separates shared occupied side bets from split Main rings, retaining .has result labels until clearing. In 3D the occupied row uses the dealer/player gap and temporarily replaces the table imprint; fallback uses equal split columns and a reserved side row. Source review caught and corrected Maker preview retaining that hidden imprint: the preview path now explicitly restores it before rendering samples. Empty side targets are omitted during split play. Header behavior is unchanged from reviewed source. Runtime files are index.html, table-scene.css and table-scene.js; public release will overlay these plus README and the dated status/log while preserving other production files.

Original2D's first-run failure was a test expectation that contradicted the unchanged compact code-suppression rule; the follow-up verifies Players/invitation access during that state. Portrait-tablet fixture reload timed out; the shoe is now prepared on Home before mounting WebGL, without increasing its timeout. Laptop/tablet split rendering did not finish and landscape browser installation timed out. These are retained incomplete/failed runs, not accepted results. A narrow-strip artifact in the first 2D failure image also requires a fresh visual comparison. Revised browser acceptance, including occupied sides and exact settlement, remains pending. The site still serves99a9d15c0ae2.


## 2026-12-15T23:20:12Z — DESKTOP-001 bounded fallback correction and Home-fixture repair

Run49672282792 at source2b7b67d176cda548979c45ab581acb728ad5fb90/builda28c2a5dd1e8 completed Original2D106checks and empty-side fallback91checks. All seven originals passed independent visual review; the previous 2D narrow-strip image anomaly is absent in the fresh four-split frame. Occupied fallback correctly failed because its side circles and result labels lay below #table's381px clipping edge. Build6f5677e87cab keeps those circles/result labels inset and, only for occupied splits on a short portrait fallback, uses65px top spacing and hides decorative dealer equipment. The 3D renderer remains byte-identical, and the added layout selectors exclude ready3D.

The real3D round cases stopped at the newly added fixture assertion, not gameplay: the production page allocates a canvas on Home while visibility suppresses its first paint. The harness now asserts visible Home, athome, not-ready and zero rendered frames; canvas count is diagnostic. The exact saved shoe, bank1000, zero-wager and45s reload checks remain. Raw failure screenshots/reports are retained. The next run repeats only the six WebGL profiles, occupied3D/Maker and occupied fallback; successful unchanged scopes are not unnecessarily rerun. Runtime publication remains pending and production stays99a9d15c0ae2.


## 2026-12-15T23:49:00Z — DESKTOP-001 nine scopes accepted; targeted tablet completion

Current runtime8c6bbfac75f2afd7868deb00b5169f3219648d9f/build6f5677e87cab completed six cases in run49675973865: phone125checks, small-phone99, landscape125 including568x320, laptop93, occupied3D/Maker116 and occupied fallback93. All21 original PNGs were individually reviewed. Main wager rings now have consistent readable sizes, cards/actions/header remain clear, fallback occupied results fit above its footer, and Maker visibly restores the table imprint then returns to the unchanged live hand. The three occupied3D side-result captions remain compact at320px but are separate from cards and Main wagers. Earlier Original2D106/emptyfallback91/guest45 passes retain run49672282792 and exact source2b7b67d identities.

Only two tablet cases remain incomplete. Portrait stopped before the deferred renderer initialized after a commit-only fixture reload; the harness now waits for DOMContentLoaded within the same45s and requires the scene API. Landscape tablet passed native wagers/picking and its Menu visibly opened, but the native tap acknowledgment exceeded30s. The targeted follow-up records DPR1 instead of2 for these same CSS viewports/touch modes, reducing software raster work while keeping every functional oracle and30s/480s deadline. Requested/observed DPR and canvas/CSS dimensions are recorded. The original failures are retained, and no physical-device performance conclusion is claimed. Runtime files are unchanged; the public site still serves99a9d15c0ae2.


## 2026-12-15T23:56:59Z — DESKTOP-001 retained startup hook and deterministic loading-order gate

The portrait case in run49677696698/sourcecb53440d55e5229323946ee3b5e0aa0a6182c5a7 again stopped at first actual3D readiness. Its completed Home reload shows document complete and scene API loaded, with canvasCount0, sceneStatenull and frames0. DPR1 and DOMContentLoaded fixture readiness did not repair the underlying missing mount. This raw failure and exact archive/report/image identity are retained.

Source review confirms the game awaits session ownership before registering scene startup. If it resumes interactive before the deferred renderer executes, the old microtask returns without an API and has no later hook. Buildb09bb9726282 always retains the one-shot DOMContentLoaded listener and queues an immediate attempt once parsing ends. Existing sceneApply.pending, mountPromise and mounted-host guards make the two paths idempotent. Only the index startup hook and generated build stamp differ from accepted layout runtime6f5677e87cab; renderer, CSS, gameplay, accounting and camera code remain unchanged.

A focused startup scope holds the actual deferred renderer, records the interactive/session/API ordering, then releases unchanged bytes. The candidate must reach real3D readiness; an exact8c6bbfac index negative must show the missed mount after completed load. Separate source and served-index hashes prevent relabeling old evidence. Landscape tablet subsequently completed its full round atDPR1 in run49677696698; its original captures await visual review. The targeted workflow now retains only the portrait tablet round atDPR1 with existing functional assertions and deadlines. New browser evidence and publication remain pending; public build is still99a9d15c0ae2.


## 2026-12-16T00:02:15Z — DESKTOP-001 startup fixture ordering corrected; runtime frozen

In run49679006468 on d20238f3b708737ad3ee5bbeb2a825d2ab71656b, both startup cases stopped before renderer release: the document was interactive when inspected, but sceneApplyQueues was empty. The production inline game had initialized while loading; the first fixture did not exercise the claimed interval. These raw setup failures remain failed and do not demonstrate a runtime regression.

The test-only correction delays delivery of an actually granted native game lock until readystateinteractive, retaining real browser ownership and returning the production held-lock Promise. It records the grant/delivery timing and the real unmodified sceneApply callback queue with API absent. The candidate still requires actual3D readiness; the pinned8c6 old index still requires no mount/canvas/frames after completed load. Assertions and deadlines are unchanged. Only these two startup cases repeat; the normal portrait round continues under original d202 source.

The completed cb534 tablet case has99 passing checks and three individually accepted originals. Total accepted layout evidence is992 checks and33 original captures with their source identities retained. The workspace transport reconnected to an older local snapshot; a fresh isolated worktree was restored from authoritative remote d202, preserving the old checkout. All runtime files remain exact buildb09bb9726282. Publication remains pending.


## 2026-12-16T00:07:13Z — DESKTOP-001 focused acceptance complete

Final portrait tablet in run49679006468 on d20238f3b708737ad3ee5bbeb2a825d2ab71656b/buildb09bb9726282 passes99 checks. Root and independent review accept allthree originals: header/code, dealer/player ranks, totals10/11/12/13, four consistent Main rings, captions and actions fit. The cb534 landscape-tablet case has99 checks andthree accepted originals with unchanged post-mount layout provenance.

The corrected controlled-startup pair in run49679784909 on02ef36d84eccb831f8d7ffbbeffc8d6c32086be7 passes14 candidate and7 old-control checks. Both record actual native lock delivery and sceneApply queuing during interactive with the renderer API absent. Candidate then has one ready canvas and3 frames. The exact8c6 index has an API but no mount/canvas/frame; its blocked PNG matches the earlier repeated portrait failure byte-for-byte. Both originals were reviewed, and the candidate preserves the untouched game. The first setup-control failures remain failed and are separately recorded.

The composed acceptance now contains11 successful layout/gameplay scopes plus2 startup scopes:1,105 candidate and7 negative-control checks,38 individually reviewed original PNGs, and empty page/asset error lists in every accepted report. All source/archive/report/image identities are retained. The final source mapping confirms33 unchanged stamped runtime assets after8c6 and only the index startup hook/comments/generated stamp. No rules/accounting/camera change follows accepted layout evidence.

Broader automatic checks receive a bounded separate review; a WebKit first-hand badge-capture expiry failure is not relabeled as a pass. Source merge, exact six-file public overlay, Pages and live-byte verification remain pending. Existing publication authorization applies after the concrete release review. Public still serves99a9d15c0ae2.

The bounded broad-check review observed27 passes,1 failure and16 pending. WebKit phone-designs job153022988919 passed its First hand visibility wait but capture later saw toast_visiblefalse; same-runtime phone-gameplay job153022988698 passed the identical badge assertion and subsequent gameplay. The badge/toast/classic source and3400ms lifetime are unchanged, and classic startup returns before mounting. The precise timing cause is not established; the failed capture remains an evidence limitation. No demonstrated production blocker was identified, and no full broad-suite pass is claimed. Main has no required branch status gate or inherited ruleset in the fresh API snapshot.


## 2026-12-16T00:12:46Z — DESKTOP-001 published and verified live

Accepted source41c6848366f0ca3ffdd9db123d90f294e159acb5/tree8101f290b47d31ce5e8da5fe28fae857e8198415 merged through PR41 atdeadf79620e30a60695f5b42321b10a0e899de38 with the identical tree. Prepared releasee983fe33343c565a04809c759ee34f3f58196c97/tree9387a9c7aac916c98ceed6adce3fce00956ebf00 has sole parent75c513d. Root and independent actual-GitHub audits verified197 blobs: six intended overlays matching accepted source,191 other files identical in blob/path/mode/type, and no additions/deletions/mode/type changes. Allsix overlay contents were independently fetched.

The authorized expected-head gh-pages update succeeded and was verified at00:11:03UTC. Pages run49680958677 completed successfully for the exact release at00:11:42UTC. At00:12:16.599700UTC all18 public URL checks returnedHTTP200 and exact release bytes: root/index, six plain/versioned dependencies, serviceworker and README/status/worklog. Both public index URLs contain buildb09bb9726282. There are zero mismatches. The raw HTTP receipt hash is3d68515b503b80f6ca6d9bd1b52e013effe2f9447bd80c45a69297ac981d289e. No production-user wager, hand, preference or account mutation occurred.

DESKTOP_001_DEPLOYMENT.json embeds the Pages/public-byte evidence and distinguishes accepted source, merge, release and observed live build. Focused acceptance remains1,105 candidate checks plus7 pinned-old checks and38 individually reviewed originals, with historical raw failures and the bounded broader badge-capture limitation retained. This final docs-only main handoff does not redeploy production solely to copy its receipt.

The recovered original checkout's staged tree exactly matched the already committed d5856c8 snapshot, with no unstaged or untracked files. It was safely reconciled to that commit, switched to main and fast-forwarded to the reviewed merge; no uncommitted contribution was lost. DESKTOP-001 is complete and its ownership is released. JOURNEY-001 remains next queued and unclaimed. Accounts remain last.


## 2026-12-16T00:28:21Z — JOURNEY-001 claimed from current main

Justin requested starting Player Journey after the published desktop release. Fresh main8a13b909044b1c8fcbef13e9b87db71737798c61 has no open PR; live remains buildb09bb9726282 on e983fe33343c565a04809c759ee34f3f58196c97. New isolated branch codex/journey-001-player-progress starts from that current main. The historical local-only return-play-rewards branch returns404, and checkpoint5666595 is unavailable remotely, so its implementation is not assumed present.

The intended release adds a responsive Journey view, goals grounded in existing training/play evidence, durable progress and new earned Maker designs. Existing customization stays available. Points are separate from bankroll/payouts; accounts remain last. Root owns main integration, canonical save boundaries, dependencies/offline/native packaging and release docs. Supporting contributors own the pure model/tests, Journey UI module/styles, and focused integration/browser validation respectively. No implementation or acceptance is claimed at this checkpoint. Source and browser/visual acceptance precede publication under the owner's existing authorization.


## 2026-12-16T00:37:46Z — JOURNEY-001 candidate implementation; browser acceptance pending

- Owner: ChatGPT; active branch `codex/journey-001-player-progress`; parent claim `25314dccdca369d1d166b9c6489cc8a6bec4dc91`. Candidate build `a77ab52a1e08`. Public remains DESKTOP-001 build `b09bb9726282`; no merge/publication is claimed.
- Added the pure `journey.js` finite milestone model, `journey-ui.js` and `journey-ui.css`. Ten learning/play/exploration/design goals total1,200 points. Four additional curated designs unlock at100/350/700/1,200. Existing presets/worlds/chips remain available; appearances are applied only inside Casino Maker. Home/Menu show progress, exact goals, reward previews and existing22 badges. No reward dialog interrupts a hand.
- Root integrated durable `P.journey` into both canonical profile save branches. Actual finalized ledgers are credited immediately before synchronous settled checkpoints; dealt-hand counters are excluded. Migration uses completed history and known training/design facts. Active solo appearance saves preserve the canonical bank/statistics/training/table/history, adding current visual settings and Journey events. Points never modify chips/payouts. Known earned goals survive counter/design deletion resets; future schema data is preserved unchanged.
- All three dependencies are versioned in HTML, fingerprinted with the36 runtime files, cached by the new service-worker core and included in native copy resources and iOS byte checks. The offline test now requests their plain and versioned paths with networking disabled. Product/test documentation and browser inventory are updated.
- Review corrected two navigation problems before browser acceptance: Journey resumes an existing partial workout, and opening an earned design focuses/scrolls its visible Maker action. Pure UI view-signature caching avoids rebuilding unchanged cards on round checkpoints and preserves tab/focus/scroll on changes.
- Local verification:42/42 Node model/save/session tests pass,105-test browser inventory matches discovery, module/inline syntax and whitespace checks pass, all3 new dependencies are present in version/build/offline/native manifests. The first combined unit run exposed missing Journey bindings in the session VM and was stopped; a bounded attempt failed for the same fixture gap. The fixture now extracts production helper functions with Journey deliberately before initialization, retaining all original behavioral assertions;17/17 session methods pass. No runtime workaround or weakened assertion was used.
- Pending: bounded native browser integration, responsive/original screenshot review, actual3D active-hand reward application and exact settlement, offline reload, source review, merge, publication and public-byte verification. Local Chromium wrapper has no underlying binary, so browser work uses GitHub Actions. Next action: push this candidate with `[journey]`, inspect every focused result and original screenshot, then fix any demonstrated defects before release.


## 2026-12-16T00:45:45Z — JOURNEY-001 browser results and bounded capture follow-up

- Active branch unchanged; runtime source `32d072ab061551511688e58e097ac87fd1132092`, build `a77ab52a1e08`. No runtime edit, merge or public release in this checkpoint.
- Focused run49685693905 passed42 model/save/session tests; all7 native Original2D integration cases;172 UI report checks over five viewports and2D/fallback reward application; and the existing WebKit offline reload/resource test. Integration confirms all ten native facts reach1,200 points, completed-round/lesson idempotence, partial-workout resume, active-hand named-design/earned-look preservation, stale-tab takeover and failed-settlement-write Retry recovery. Every case reports no page/local-asset error.
- Root and UI reviewer individually reviewed all20 original UI PNGs. No material visual blocker found. The844x390 opening puts cards beneath the rank summary, requiring scrolling; lower cards/actions are readable and reachable. This is a nonblocking density observation, not physical-device performance acceptance.
- The first actual3D report remains failed. It reached Grand Casino WebGL2/ANGLE/SwiftShader,1366x768/DPR1, an active hand and a ready canvas, but `page.screenshot` timed out after fonts loaded before producing its first PNG. It did not exercise the reward application or settlement tail. Artifact16948746022 is retained with its original failure.
- Harness-only follow-up uses the project’s established CDP viewport capture for Chromium scene scope, returning unchanged original PNG bytes with a30s call deadline,5s diagnostic deadline and preserved360s whole-case deadline. Exact viewport dimensions are asserted. All WebGL/readiness/pixel-change/state/settlement assertions stay intact. Two Home captures/checks cover the new Journey entry on phone/laptop; reward use now explicitly checks table name and decoration preference as well as world and other-view design. Python syntax/whitespace and bounded-alarm checks passed. Targeted UI+scene rerun is pending.
- Verified initial artifacts: UI16949240548 ZIP SHA256e9be884fee29901ee9f45dcfcd140f6f2da74473811b47c04d0322f30fa0eed7; integration16948234070 SHA256c83df200ad64e02c3f8d19d47500dd17f2c0bbc584854f026910bbb88e92a8cc; offline16945994922 SHA256a65fe503eb759a29c7a085354b2757db7cc6584336e5216c72e7775206575206; failed scene16948746022 SHA2562766e16c42740ca77054eeecbe5bd2d86771452bd3f2247bbe3c6f36b6fda6db. Public remains DESKTOP-001; complete3D and Home evidence before release.


## 2026-12-16T00:51:40Z — JOURNEY-001 Home acceptance and software-renderer capture diagnosis

- Active draft PR 42 is based on `6d392a51ff0b5cf6ba99d69e2a9a0868f4debe1b`. Runtime remains byte-identical to implementation `32d072ab061551511688e58e097ac87fd1132092`, build `a77ab52a1e08`. No merge or publication is claimed.
- Follow-up run 49686596929 passed 42 unit tests and 204 responsive/UI checks. All 22 original PNGs are visually accepted: 16 exactly match already reviewed images; six new or changed captures were individually reviewed. The phone and laptop Home entries fit and remain reachable. Artifact 16948567178 ZIP SHA256 is `4995e143d2e5f45da962caccc89122e5204d38777e23d221a187bf70882be927`; report SHA256 is `dbcad3854ba8a9aa20f3eec72aa3fdd53bbaf81158eba6b5d66342c41299f180`.
- The second actual 3D scope also failed at its first 30-second capture. It had a ready WebGL 2/ANGLE/SwiftShader canvas, 15 frames, an active $25 hand with $975 available and no graphics/page/console errors. No PNG or reward/settlement result was produced. A request for the startup update probe was also recorded as aborted during finalization; the report lacks navigation timing to prove its cause. The asset-gate failure masked the primary timeout in the final error field; both tracebacks remain in the raw report. Artifact 16948537292 ZIP SHA256 is `0caa48427ed41d31dfaf9141d72c6cf691c4091e035a987a1f450f8893a9d40c`; report SHA256 is `9913ebf46d0422b018715f9ee665b32d78eb153fcaf85bc9aaef08fc9ae7b11c`.
- Inspection found the accepted desktop harness allows 90 seconds per screenshot; the earlier CDP precedent was also not proof of a 30-second budget. The focused scene harness now uses that established 90-second capture allowance inside its unchanged 360-second total deadline. It waits for the first native update probe before reloading the prepared shoe and records that probe state. It records the primary error before diagnostics and separately retains finalization errors. No capture is substituted for the full visible viewport, and all dimensions, actual WebGL, pixel-change, game-state, progress, accounting and asset-error assertions stay intact.
- Independent identity audit verified all six downloaded report bytes against their ZIP entries, all 150 source-hash entries (25 distinct paths), 532 recorded requested-file hashes (56 distinct paths), and 18 harness hashes against their respective commits and the current frozen runtime. Integration and offline reports have no per-request hash manifests; no such claim is made. All 37 stamped runtime files are unchanged. The draft acceptance receipt records completed scopes and retains both scene failures.
- Local follow-up verification passed Python compilation, whitespace, all 32 unchanged evidence-check calls, runtime-hash comparison and fault injection preserving the primary plus two secondary errors.
- The only repeated feature scope is actual 3D; model checks also run under the existing focused workflow. Automatic PR workflows may run on synchronization. General/native results remain separately bounded and are not a substitute for the pending feature check. Next: inspect the 3D result and original images before final acceptance and authorized publication.


## 2026-12-16T00:59:31Z — JOURNEY-001 actual 3D accepted; broader image-readiness correction prepared

- Runtime stays frozen at implementation `32d072ab061551511688e58e097ac87fd1132092`, build `a77ab52a1e08`. Current feature head is `47e662d815fac500d1401806b087ea2a5d855783`; PR 42 remains draft. No merge/publication is claimed.
- Run 49687569989 passed 42 model/save/session unit tests and all 20 actual 3D checks. Its three original PNGs were individually reviewed and accepted by root and the UI reviewer. Real WebGL 2/ANGLE/SwiftShader remained ready, frames advanced 16 to 24, and graphics/page/asset/console errors are empty. Copper Lounge visibly changes actual table pixels while the live $25 hand and $975 bank remain. Settlement and Next produce one +$25 result, one corresponding Journey receipt and a $1,025 bank.
- The original screenshots took 44.746, 3.105 and 16.917 seconds under the established 90-second allowance; the whole case completed in 141.445 seconds under its unchanged 360-second limit. This supports the bounded capture correction and is not a physical-device performance claim. The first two scene attempts stay failed. Successful artifact 16950070152 ZIP SHA256 is `9e3d3e71eb1055b0fe9565cea26430d9128836663a7aadd8797ba01a22abbf70`; report SHA256 is `485f7cc541d2fb44eea6b466ec7c58e0ec41b0099b16bdb594497a0bcee8c7a1`.
- The completed focused acceptance receipt records seven reports, 45 archived PNG files (29 distinct reviewed image versions), exact artifact/report/image identities and both source/visual reviewers. Independent identity review covers 175 source-hash entries, 588 recorded served-file hashes, 21 harness hashes and all 37 runtime files. Pre-apply snapshots are not separately serialized; their equality is established by the passing verified harness comparisons. Post-apply and final states were independently recomputed.
- Broader PR validation exposed a separate test readiness problem: all ten Chromium Original 2D failures wait on every incomplete document image before layout/accounting checks. Fifteen completed chip failure logs stop in the same pattern. Journey creates lazy badge images inside a hidden tab; this is a possible cause awaiting controlled browser proof, not a claimed game defect or confirmed explanation yet.
- The Original 2D helper now waits for rendered/unclipped images, including below-fold and zero-size candidates, within 15 seconds and fails visible image load/decode errors. Both older chip harness callers reuse that helper. Existing geometry/gameplay/accounting/source/real-WebGL/pixel assertions remain intact. The diagnostic alone observes the original Promise, records unresolved image properties, promotes only pending hidden lazy images, and requires the identical Promise to resolve with decoded pixels. A separate process/context runs normal acceptance, and probe plus acceptance is rejected by the CLI.
- Explicit PR marker `[2d-image-settle]` narrows that workflow to the bounded diagnostic plus the full existing desktop/phone Original 2D acceptance and one Classic desktop chip check across all five styles. Default main/full-dispatch/full-PR coverage remains unchanged. Local verification passed Python/JavaScript/YAML parsing, ten visibility cases, five selector cases, scope rejection, unchanged original assertions/check ASTs, runtime identities and whitespace. The root chip caller changes also compile and retain their existing checks.
- Next: run the explicit diagnostic and representative acceptance, inspect original evidence, then finalize source/release audits and authorized publication. The public site remains DESKTOP-001; no all-green broad/native claim is made.


## 2026-12-16T01:12:07Z — JOURNEY-001 complete acceptance and final source handoff

- Implementation/runtime remain `32d072ab061551511688e58e097ac87fd1132092`, build `a77ab52a1e08`. Validation head `fa201df42f49625dbbc646b1857b2915a09a5665` and actual PR checkout `282eb334931d2b41d401a38f3e77dc68c30101fc` have identical tree `bb3c6ab61c785c28a5e0a35a0768ff6d24614bf7`. All 37 runtime files remain exact. PR 42 is ready for final source/release review; public still serves DESKTOP-001.
- Targeted run 49688859593 passed both causal probes (five checks each), complete phone Original 2D acceptance (174 checks/49 originals), complete desktop Original 2D acceptance (169 checks/47 originals) and Classic desktop chips across photo/ceramic/gilded/neon/obsidian (529 checks/23 originals). Page/console/asset-response error and geometry-violation lists are empty. Phone and desktop acceptance completed in 121.561 and 98.128 seconds; the chip scope completed in 304.793 seconds within its existing 480-second limit.
- Both diagnostic contexts observed 22 hidden lazy `img/badge.webp` decodes pending on the old Promise. Promoting only those images to eager resolved that identical Promise with decoded pixels. Normal acceptance uses fresh contexts without eager mutation. This establishes that dependency in the tested contexts; it does not prove every old timeout shared the cause or explain the earlier separate 3D capture deadlines. The original failed broad runs are not relabeled as passes.
- Phone artifact 16949067543 ZIP SHA256 `49138b5c68997be9010319d395ee30095e8c1f5994c3ac8f261b4aa31e2dc374`; desktop/chip artifact 16950411321 SHA256 `c897474376d453d4e8e6b7fbe4a2e9a08225eed45eb425023574c9eac26b054b`. All five report hashes and 119 original PNG hashes/dimensions are recorded and verified. Four phone and three desktop/chip originals were sampled visually and accepted; remaining broader images have integrity/automated checks, not a claimed individual visual review. The changed Journey UI/3D originals retain their separate complete review.
- Native run 49686642550/job 153049532996 passed app/extension build, 125 installed resource byte comparisons, launch, quiet wager and Live Activity. Actual checkout `cfd442c50677bed65b45e30c723098affbacf98d` has the same tree as `6d392a51`; runtime is unchanged. Artifact 16949908110 SHA256 `7f8816d926a2fa0c8c83c495939f28519befeb9838ec8e373ba49f8a032514b4`. Three simulator originals were individually reviewed; Home includes Journey clearly. SpringBoard does not show readable Live Activity contents, so that success is a log/test claim. No native binary publication or physical-device performance claim.
- Bounded broader review found a new strict-mode test selector ambiguity, not a game viewport result: a descendant `h3` now matches the original section heading plus nested Earned designs. The one-line direct-child selector keeps the original viewport assertion. Python/static validation confirms exactly one direct heading in all nine sections; this corrected browser method was not rerun. No runtime workaround was made.
- WebKit worlds otherwise passes 26/28 methods. Both subcases of its camera displacement method fail at exactly `0.5394317601386334 > 1`, matching original run 49214600883/job 151401977606 on Dec 14. Both original logs were inspected and hashed; renderer, CSS and camera test are unchanged from pre-Journey. This existing unresolved threshold failure remains documented for later polish, with no new camera regression or fix claimed. No all-green general-suite claim is made.
- Final source changes after the validated head are acceptance/status/log documentation and the one-line test selector. Existing owner authorization covers merge and public release after the actual tree audit. Next: expected-head PR merge, exact eight-path gh-pages overlay, Pages success and exact public-byte/build verification, followed by the final deployment receipt. Accounts remain last.

## 2026-12-16T01:18:54Z — JOURNEY-001 merged, published and verified live

- [PR #42](https://github.com/Wh1tkr/queen-city-21/pull/42) was marked ready and merged with the expected accepted head `be72abb45f1e5c524773d432242d01e4ac7f8f96`. Main merge `c95dcf7f22c3bfc734cf2d3f38485df6e2631df1` has the identical accepted tree `608f0b337afe90d2bc54cd51ad2a6ad72d5fa6bb`. Runtime remains the tested implementation `32d072ab061551511688e58e097ac87fd1132092`, build `a77ab52a1e08`.
- Prepared public commit `cf98e07f0eef4f2139328515bdf258bd45ab5cca` has sole parent `e983fe33343c565a04809c759ee34f3f58196c97` and tree `d384ae288d806465a71f3c512de407a00ee46930`. Root and an independent reviewer inspected actual GitHub commit/tree objects. All eight overlays match accepted source and merge by path/mode/type/blob: five modifications, three additions (`journey.js`, `journey-ui.js`, `journey-ui.css`), no deletions or mode/type changes. The other 192 existing blobs and all directory paths are preserved. The resulting release has 200 files.
- Existing owner authorization covered publication. The expected-head `gh-pages` update succeeded and was verified at 2026-12-16T01:17:39Z. [Pages run 49691413081](https://github.com/Wh1tkr/queen-city-21/actions/runs/49691413081) completed successfully for exactly `cf98e07f0eef4f2139328515bdf258bd45ab5cca` at 2026-12-16T01:18:11Z.
- At 2026-12-16T01:18:21.603786+00:00, all 24 checked public URLs returned HTTP 200 and exact committed bytes: root/index, nine plain/versioned dependencies, service worker and three release-note files. Both HTML routes contain build `a77ab52a1e08`. Raw public-receipt SHA256 is `c1f0e939a623ac215ec3c4a84df807daa8652e4afa8d619a1cb72c1988ffd640`. No production user wager, hand, preference or account was changed.
- [JOURNEY_001_DEPLOYMENT.json](JOURNEY_001_DEPLOYMENT.json) records source/merge/release identities, both actual-tree audits, Pages and exact public responses. The existing acceptance receipt retains completed feature/2D/chip/offline/native evidence, failed capture attempts and review limits. The corrected Maker heading selector was not browser-rerun; the pre-existing camera threshold failure remains unresolved. No all-green general-suite or physical-device-performance claim is made.
- This final main handoff changes documentation only and does not redeploy production for the receipt. JOURNEY-001 is complete, its old held draft is marked superseded, and ownership is released. POLISH-001 remains queued, unclaimed and unstarted; ACCOUNT-001 stays last. Refresh remote refs and open pull requests before the next claim.

### 2026-12-16 01:23 UTC — CHAT-001
ChatGPT, codex/table-chat from d534dfe. Added host-relayed typed chat and 12 one-tap lines in index.html (30452161046a), ephemeral recent messages and leave cleanup. Expanded the relay fixture to isolate multiple connections and included three-player testing in shared and Chromium CI. Node checks passed 42/42. Local Chromium executable missing, browser validation pending in Actions. No publication.

- 01:26 UTC, PR 43. Chromium on ea95de66 timed out on opening Friends. Split relay testing from a dedicated WebGL test, wait for startup, and give unnamed players distinct labels in af3d19019127. Rechecking both.

- 01:31 UTC, 6471eccc confirmed the Menu intercepted the chat button in cinematic fallback and WebGL. Increased shared navigation selector specificity to retain the fourth grid column after scene CSS loads. Rechecking.

- 01:35 UTC, d931cc68. Header taps and three-player guest delivery passed in Chromium. Host local popup was missing because the panel was open during synchronous dispatch. Close before dispatch and rerun both browser tests.

### 2026-12-16 01:39 UTC — CHAT-001 verification
PR 43, codex/table-chat, runtime c3ac719c6d0d4e007ea62fa386406d34e0a0c941, build 280b897c903e. Actions run 49694189478, job 153075186608 step 5 passed both Chromium tests. Three isolated profiles on a local relay exchanged typed and preset chat and cleared history on close. Separate mobile WebGL host check sent a preset and opened Players through the code. Local bounds, cleanup, rate and default-label checks passed. Broader checks still running. No physical iPhone or production chat test. Main d534dfe and gh-pages cf98e07 remain unchanged. Next review checks and coordinate release.

### 2026-12-16T01:42:55Z — CHAT-001 released
User authorized publishing. Merged codex/table-chat at b01fc56f via PR 43 into main (6aa18079). Published gh-pages fe10a1ea4c04e0d1093ad36fc001ba2e4e5f6f2d with index.html and the two handoff documents. Pages run 49694935615 succeeded. Public root and index.html matched build 280b897c903e with SHA-256 8b7831a7f5912ab446db4c0d06730b0c5e3ed33426330c6b05c10b08b83193fd. Chromium chat checks passed in job 153075186608. Full regression results and physical iPhone play remain unverified. Next review broader checks during POLISH-001.

### 2026-12-16T02:18:15Z — POLISH-001 shared seating
ChatGPT claimed codex/shared-3d-seating at 02:12:13 UTC from main eeae69b95cfb2c964c34729ed4f2fd98458549d0. Replaced detached guest labels and tiny stakes with complete side panels using the live hand, adjusted table framing, chip contrast, captions, action spacing and menu invitation access. Preserved compact hosted code, totals preference and 2D view. Build 0ec14eed044c stamped after reproducing original 280b897c903e. Syntax, test compilation and whitespace checked. Local Chromium binary unavailable. Check new hosted WebGL fixture and other PR checks next. No production change.

### 2026-12-16T02:22:31Z — POLISH-001 compact seats
PR 44 branch codex/shared-3d-seating. Initial ec0f858c passed the 390x844 seat case and existing chat tests. Job 153096384974 caught the note overflowing on 320x568. Reserve the projected wagering arc, allow side seats to share space, keep status and balance fixed around scrollable split hands, clear the shoe labels, separate split card and stake spacing. Added camera movement and card clipping assertions. Local syntax, test compilation, whitespace and stamp passed for 1b5fa8cd55db. Recheck hosted Chromium. Production unchanged.

### 2026-12-16T02:28:38Z — POLISH-001 hosted layout checks
PR 44 at b38db33b0fd641617fc52a7878894f8e3162a756 passed the shared Chromium step in job 153098543877, including five viewports, camera movement, split seat fixture, 320x568 status containment and existing chat checks. A phone drag capture showed a line intersecting the amount. Cut the ring behind captions, restore the original audio guard and use the existing numeric badge for the active total. Build 1fd1ea343e51 passes local syntax, whitespace and 1,440 modeled projection cases with no bet centers under guest panels. Verify the new head in CI. No public deployment or physical iPhone test.

### 2026-12-16T02:35:43Z — POLISH-001 publishing
User authorized release. PR 44 head c15d8fb1e2c1ea21545649c6b3905cdaa98690cf merged as a87357427caa2ea183db46e82c0e97e19e7dbd9b. Chromium shared layout and chat step passed in job 153101408308. WebKit session handoff for staged chips timed out in 153101408153. Broader checks incomplete, no physical iPhone check. Release index.html and table-scene.js/css plus handoff files from gh-pages fe10a1ea. Verify Pages and build 1fd1ea343e51.

### 2026-12-16T02:38:12Z — POLISH-001 live verification
Published PR 44 (c15d8fb1, merge a8735742) on gh-pages 6b9dab6d42ac35a2fa9f919f7602955e2f69e678. Public root and index.html matched build 1fd1ea343e51, SHA-256 be52ff78ac97da7a8447a5626ffc28f7e38fcc291d493b55310b0ff4e1d1234d. Both browser-requested renderer and CSS URLs byte-matched the tested files. No Pages run ID returned. Shared Chromium step passed. WebKit staged-chip takeover timed out. Next review broader checks and physical iPhone layout.

## 2026-12-16T02:42:12Z — VIEW-CHAT claim
Codex on feature/wider-view-chat from f4b3a0a. Wider zoom and shared chat revision. Tests pending.

## 2026-12-16T02:46:10Z — VIEW-CHAT implementation
On feature/wider-view-chat from f4b3a0a, build 96b37e2ae2e4. Zoom moves out to 22 then widens the lens to an effective 32 in both modes. Replaced all presets with 34 lines in four groups. Larger high-contrast bubbles last 6–12 seconds, newest only on compact layouts. Node suite 57 passed, camera probe passed pinch/reset/explore exit in 24 combinations. Chromium three-player chat and five WebGL seat layouts passed. Zoom screenshots pending. No deployment.

## 2026-12-16T02:47:05Z — VIEW-CHAT portrait adjustment
Initial desktop and phone WebGL zoom/reset test and chat passed. At 390×844 the rail still extended beyond both sides. Build 909649e353c3 increases effective portrait limit with aspect ratio (up to 54), retaining 32 on desktop. All 24 camera probe combinations passed again. Final portrait capture pending.

## 2026-12-16T02:48:19Z — VIEW-CHAT verification
feature/wider-view-chat b5a60ca2d9f7241a91a5ec2d2cf6e780087d0d3a, build 909649e353c3. Final test_webgl_chat passed on Chromium 131 with SwiftShader, including zoom/reset at 390×844 and 1280×800 and sending a preset. Portrait capture shows the entire rail. Physical iPhone and WebKit untested. Next review CI. No merge or deployment.

## 2026-12-16T02:51:04Z — VIEW-CHAT publication
PR 45 merged at 3b62eea187774310dea85f97f464f38c85fd219c. Publish build 909649e353c3 to gh-pages from 6b9dab6. Only index.html and table-scene.js changed at runtime. Verify live page and renderer next. Broader CI was still running at merge.

## 2026-12-16T02:54:13Z — VIEW-CHAT live verification
PR 45 merge 3b62eea1, gh-pages 0ad0b891c543923f1a3ccf5d4a28090f9b05fe45. Pages run 49705094055 succeeded. Public root and index.html matched build 909649e353c3 byte-for-byte, as did table-scene.js?v=9a3542a3eadc3f34 against the tested renderer. Broader PR checks still pending. Next review CI and physical iPhone gameplay.

## 2026-12-16T04:10:00Z — CAMERA-004 claim and candidate (Claude)
Claimed CAMERA-004 under POLISH-001 on `claude/project-thread-w93jds` from main 0a11152 (no open PRs). Justin chose the first Dec 16 review item: make 3D cards readable during hands. table-scene.js adds hand focus: once dealt, the seated camera eases nearer (orbit up to −42%, pitch +0.15, target z −0.2), scaled down until cards, main bet, occupied side bets and all six wallet chips stay on screen; the wallet row draws in while focused. Betting framing is byte-identical. Build 390eb7850695 (stamp idempotent). New scripts/check_hand_focus.py: 6/6 passed (phone, small phone, landscape, tablet, desktop, phone with side bets). Growth ×1.46–1.50 except landscape ×1.07 and phone-with-side-bets ×1.00. check_desktop_layout phone and laptop passed. check_camera_look hand-tail now uses the hand framing as the in-hand reference and checks it is closer than the seat; check_camera_move sets QC21Scene.handFocus=false for its seated contracts. Both pass every functional assertion and fail only the final console gate on SwiftShader ReadPixels warnings, which unchanged main also fails here. WebKit, broader CI and a real iPhone are pending. Next: PR review, CI, Justin's on-device check.

## 2026-12-16T04:35:00Z — CAMERA-004 CI follow-up and publication request (Claude)
Justin asked to publish (04:14Z). PR 46 CI on 50f1f30: WebKit `test_live_camera_keeps_cards_on_the_table_and_split_play_available` timed out because it captured the Grove "home" anchor during the dealt hand (now the closer framing) and then expected Reset at betting to return there. The test now records the Grove betting seat with `QC21Scene.handFocus=false`, restores focus, and expects Reset at betting to return to that seat; it also requires the two to differ. Passed in a Chromium stand-in (40.7 s); WebKit not available here. Other red jobs at this point: Chips phone/obsidian failed installing its browser (packages.microsoft.com 403, no test ran); Chips desktop/drag timed out in its image-readiness wait on hidden lazy Journey badges (the same case passes that step locally on both candidate and unchanged main, then both stop at the SwiftShader console gate); WebKit phone-designs lost the native first-hand badge before capture, the same intermittent 2D assertion recorded for DESKTOP-001. Remaining CI was still running. Runtime unchanged (build 390eb7850695).

## 2026-12-16T04:25:00Z — CAMERA-004 published (Claude)
On Justin's publish request, PR 46 merged at dcaaf3612a5aba19c74a8cf269d44f5c4605644b (head fc5bb2d). gh-pages a5797a8 changes only index.html, table-scene.js, PROJECT_STATUS.md and docs/WORK_LOG.md over 0ad0b89. Pages run 49717094357 succeeded. Released table-scene.js equals main byte-for-byte; index.html build 390eb7850695. Live HTTP bytes not checked from the cloud (github.io blocked). Broader PR CI was still running at merge; early red jobs are listed in the previous entry. Next: Justin's on-device check; rerun runner-failed jobs once.

## 2026-12-16T12:39:58Z — TABLE-001 themed 3D tables (Codex)

Reviewed Claude's CAMERA-004 changes on main ad3ebee and matching published renderer a5797a8 before editing. No open PR at claim. Branch `codex/world-tables` adds a reusable printed felt layer, instanced cushion inlays, title treatments and wager rim patterns. Each world has a distinct design even with identical custom colors. No new assets, wagers, camera changes or save migration. Build 9d4bba0dc51a.

Passed Node regression tests (42), syntax, repeat stamp, and a local drawing check with identical palettes and trim changes. Chromium SwiftShader at 390×844 captured Station, Grove, Ocean, Citadel and Lodge before the last emblem spacing adjustment. The combined run navigated away during Casino after the stamp changed. The isolated Casino phone rerun and desktop Citadel passed on the final build. Tablet Grove was checked before that adjustment. Final Station phone check passed after adjustment, including a real dealt hand with all cards, main and six wallet anchors in view. In the close view the empty outer side wagers crop and the wallet sits behind the action area. Physical iPhone, WebKit and full CI pending. No public deployment.

## 2026-12-16T12:51:17Z — TABLE-001 publication

Justin requested publication. PR 48 merged as c901bd0 from 57eda0f. Publish index.html and table-scene.js over a5797a8 with these records. The existing WebKit 2D first-hand badge timing assertion failed and was restarted. Check Pages and compare public bytes next.

## 2026-12-16T12:53:16Z — TABLE-001 live verification

Release c29f426 deployed by Pages 49800862378. At 12:52:43Z the public root and index.html matched the candidate (SHA-256 81a4bb46…), and table-scene.js?v=7e67169d3eacfcc4 matched the renderer (7e67169d…). Follow up on PR CI. The Chromium save job failed in test_webgl_chat at the camera Reset comparison, not a saved balance assertion. Chip jobs included badge readiness failures and process timeouts. WebKit 2D badge retry and other jobs still pending at verification.

## 2026-12-17T04:33Z — POLISH-001 claimed

ChatGPT on codex/dealer-mobile-audio from 4430019. Justin requested dealer motion, mobile performance and atmosphere together, then publication. Tests and deployment pending.

## 2026-12-17T04:38Z — POLISH-001 candidate 83ea430bf485

On codex/dealer-mobile-audio after 1c8c8ad. Curved deals, reveal and collection, tray-to-felt settlement, cached lighting and shadow work, touch module preload and six optional audio profiles. Build stamp and syntax checked. Added WebKit payout flight coverage. Chromium executable absent locally, hosted tests and release pending. Physical iPhone untested.

## 2026-12-17T04:55Z — POLISH-001 verification after merge cf64e1b

PR 49 implementation 9855cc6. 57 Node checks passed, all six mocked audio profiles switched and stopped on mute. Chromium phone and desktop split/double payouts and drag passed, as did the 2D workflow, WebKit saves, dealer peek and reduced motion. The WebKit payout test sampled one frame only; slow the fixture for settlement and add 48 deterministic Three.js path checks (passed locally). Production timing unchanged. The prior WebKit panorama and rotated camera failures recur. iPhone simulator OCR reached bets open but expected lobby. Chip badge and timeout jobs retried. No physical iPhone check. Pages pending.

## 2026-12-17T04:56Z — POLISH-001 publication

Publishing index.html and table-scene.js from 9855cc6 (merged cf64e1b) with status/log over c29f426. Test update 45c5abe on main. Check Pages and build marker next.

## 2026-12-17T05:11Z — POLISH-001 initial deployment receipt and first-frame correction

Pages 49979625293 succeeded. Public root, index.html and table-scene.js matched build 83ea430bf485 at 04:57:49Z. Chrome showed the live Grand Casino preview. All 44 core WebKit checks and both save jobs passed. Chip rerun 21/23, remaining hidden badge failures (phone obsidian and desktop gilded). Shared coach and Ready checks failed as before. WebKit job 154057081477 sampled the full payout path but detected a zero-position anchor before the first visible frame. Compute the positions even at hidden endpoints and extend all 48 trajectories to check both endpoints. 58 Node tests passed. No changes to the game clock or payout accounting. Publish follow-up d5c9bccdfa53 after verification.

## 2026-12-17T05:34Z — POLISH-001 final publication

4c9bfaf on main passed real WebKit dealer chip flight, balance, peek, reveal and reduced-motion tests (job 154064453116), WebKit core and saves. Prior panorama, rotated camera, shared coach and simulator launch checks still fail. Publishing d5c9bccdfa53 over 3016f6c. Confirm public bytes next.

## 2026-12-17T05:35Z — POLISH-001 deployment receipt

Pages 49984714069 succeeded (d4cc31a). Live public root and index.html SHA-256 3a4d4f739426549b… and renderer b95124cda948f353… matched the candidate byte-for-byte at 05:35:01Z. 58 local tests passed including flight endpoints. No measured on-device speed claim. Released ownership on main.

## 2026-12-17T13:43Z — STABILITY-001

ChatGPT claimed codex/stability-001 from 5fbc1b1. Reproduce camera, panorama, chip and multiplayer failures before changing code. No open PRs found.

## 2026-12-17T13:47Z — STABILITY-001 candidate

On codex/stability-001 after claim a50071e70995338ea9c8818be91a304fa269e6e7, added shared coach notice and tested editable wagers against guest bank and host funds. Inspect actual panorama draw before occlusion, use full pitch gesture, and allow slow software WebGL two frames with stage diagnostics. Candidate 7fdf739b5fb5. 58 Node tests passed. Local browser executables missing, run PR CI. Unpublished.

## 2026-12-17T13:50Z — STABILITY-001 follow-up

PR #50, codex/stability-001 after eff0998. Keep the editable guest wager visible when cancelling Ready, including the first host broadcast. Apply final preview release coordinates when moves are coalesced. Retain the short pitch check and add a reverse drag. 61 Node checks passed including cancellation, old connections, duplicated messages and rotated preview releases. Browser CI pending for b90f71426f54. No merge or deployment.

## 2026-12-17T14:13Z — STABILITY-001 camera verification

On 60ad52c, PR #50, WebKit rendered the full compass correctly. Both preview orientations showed the same small rear equipment displacement on a short drag. Check yaw and pitch in radians using projected axes at the actual preview target, and retain equipment displacement for horizontal and reverse travel. The Three.js projection probe recovered .61, .76 and .35 radians within .00002. Runtime unchanged. iPhone simulator, WebKit saves, both previously failing chip styles, and 16 active 2D jobs passed. Remaining browser and retry results pending. No publication.

## 2026-12-17T14:36Z — STABILITY-001 short drag

9ef9fcb on codex/stability-001 passed shared (23), core, panorama and 2D. Measured WebKit pitch travel .032 vs .15 in both orientations. Prevent native selection/drag in Maker outside the play container, pace the five mouse moves across frames and retain pointer diagnostics. New candidate b33d8215d99a passed 61 Node tests. Verify via PR #50. Earlier stale-tab and chip timing failures require recheck. Unpublished.

## 2026-12-17T15:34Z — STABILITY-001 verification

PR #50, codex/stability-001, implementation a7b6e5a619a568d2145ec4d7e890a84b1642fd21, build b33d8215d99a. Confirmed remote tree matches locally tested files. 61 local Node tests passed. All four Actions workflows finished successfully. Game and table service 50078691616 passed worlds (29 including both orientations and panorama), core, Chromium and WebKit saves and shared (retry 154414558913). Chip evidence 50078691712 passed 23 jobs after timeouts and retries. 2D 50078691641 passed 16 active jobs after repeating a missed first-hand badge capture. Simulator 50078691530 passed. Earlier shared failures included opening Friends, sit-out timing and payout text. A successful rerun does not establish that intermittent timing problems are gone. No physical iPhone test. No merge or deployment. Next step is publication decision. Main 5fbc1b1 and the public release remain unchanged by this work.

## 2026-12-17T15:57Z — STABILITY-001 live

Implementation a7b6e5a, PR #50 merged 8079645 on main. Published 3584e73 on gh-pages. Pages run 50094656312 succeeded. Public root, index.html and versioned table-scene.js and CSS matched build b33d8215d99a byte for byte. 61 local tests and four workflows passed with CI retries as described above. Investigate intermittent timing and verify on physical iPhone next.

## 2026-12-17T17:09Z — STABILITY-002

ChatGPT claimed codex/stability-002 from 59c991f for shared timing and chip/badge reliability. Testing pending.

## 2026-12-17T17:13Z — STABILITY-002 candidate

Build 0db42d380c2b on codex/stability-002. Gate delayed wager updates on betting state, protect current stake during shuffle, release the previous gesture guard on a new press, give opening badges a reading interval after the deal. Browser checks wait for active sessions, shared hand, receipt and chip input and verify badge text through capture. Local 42 Node checks, inline JS syntax, Python compilation, build marker passed. Browser runs pending on GitHub (no local Chromium or Playwright WebKit executable). No deployment yet.

## 2026-12-17T17:18Z — STABILITY-002 capture timing

PR #51 e81b6d5 WebKit phone job 154508908732 saw First hand at geometry measurement but failed the new post-capture assertion after report writes. Buffer the report in memory for this capture and verify immediately after the PNG, without stopping the game clock or changing the DOM. Added rapid second press regression tests in Original 2D and 3D. All 59 local Node tests passed. Build unchanged. Await fresh browser results.

## 2026-12-17T17:27Z — STABILITY-002 image verification

WebKit job 154511645788 captured the correct badge. Inspection of artifact 17141833603 showed the delayed DOM check failed after the screenshot. Check text and geometry before capture and require the light background and dark lettering in the actual PNG. Measured background coverage 68% in the captured badge and 0% after expiry. Wait for trusted release and click without two redundant software WebGL frames after every press. Keep pre-input hit tests, wager accounting and screenshot paint checks. Runtime remains 0db42d380c2b. Browser runs pending.

## 2026-12-17T17:58Z — STABILITY-002 shared timing

PR 51 b64e09c passed 16 active 2D jobs including WebKit phone badge capture. Shared job 154517939985 missed Ready and sit-out deadlines on two default desktop views. Use two 390×844 reduced-motion phones for timing-sensitive relay scenarios, preserve real game input, rendering and relay, poll the round counter independently of animation frames, and wait for both players to finish before a new round. Keep existing 5/10 second deal deadlines and desktop join, buy-in, coach and card style checks. No runtime changes. Pending shared rerun.

## 2026-12-17T18:45Z — STABILITY-002 verified live

Runtime e81b6d5, PR #51 head c467376 merged b4c0ded. Published gh-pages 099720e via Pages 50125774054. Documentation 2ae1114 via 50126118776. Root and index.html both matched 0db42d380c2b (SHA256 2b43c4f236c949e7ad493fdd950ef670b7d0bed879d58b4632df50050c0c4c31) at 18:26 and 18:40 UTC. Publication proceeded with reruns outstanding on the strength of combined identical-runtime coverage.

59 Node checks passed locally. PR game workflow 50120304282 passed all five jobs including 23 shared checks on retry 154558842817 after the coach fixture initially saw zero decisions. PR and main passed all 16 active 2D jobs including WebKit phone badge (main needed two installation retries). PR iPhone simulator 50120304214 passed, main simulator 50125640909 missed the Settings button. No physical iPhone test. Chip workflow 50120304195 passed 21 of 23 after retries. Phone side bets and tablet gilded hit whole-process deadlines. Same game and capture scripts passed both in jobs 154535375142 and 154535373790 on b64e09c, before the relay-test-only change. Main game workflow 50125640910 still running at handoff. Investigate slow software WebGL readback, stage a guaranteed coach decision, and check simulator menu readiness. No rule or payout changes.

## 2026-12-18T01:17Z — AUDIO-003 on feature/dealer-room

Codex from main f05a8c3, candidate d688fdac2693. The prior dealer selection landed in PR 55 and the Pages branch carried 410675bff10c. No merge or publication for AUDIO-003.

Bundled 24 ElevenLabs lines (Jessica, Roger), four conversations and two cheers. The original 95 cues per voice remain. Session memory uses settled main results, combines splits and expires after 30 minutes of inactivity or page reload. No rules, payouts, accounts or telemetry changes. Optional table ambience adds spatialized neighbors and a third scene per world. The new layers duck during dealer speech. The iOS folder reference copies snd. New assets included in the offline shell and build stamp.

70 Node checks, WebKit sound suite, Now Playing and the two native bridge paths passed. Chromium checked Original 2D and all six actual WebGL worlds, both selected reaction recordings, all 30 cue peaks, volume recovery and mute. The WebKit no-handler reload reported sample request errors on main and the candidate. Canceling idle requests on pagehide alone was too late. The unchanged no-handler test passed after adding beforeunload cancellation. No physical phone, subjective listening or full CI sign-off. Next step is review and phone listening.

## 2026-12-18T01:27Z — AUDIO-003 verified live

AUDIO-003 build d688fdac2693 published. PR #56 ae98781 merged as 5a43cf8. Pages run 50201074534 succeeded for gh-pages ded740c. Live root and index.html matched the tested SHA-256 ce7911dc49e6f5df40376f3e65cb9e6101238ccac70d9e877e183703e17e007d. The live sw.js, floor-v1.mp3, jessica-reactions-v1.mp3 and roger-reactions-v1.mp3 also matched byte for byte. Local checks passed (70 Node, 7 WebKit, Chromium Original 2D and six WebGL rooms). PR CI still in progress at release. Physical iPhone listening pending. Feature claim released.

## 2026-12-18T03:06Z — SOCIAL-001 ready for review

SOCIAL-001 build bc400385dbdb on feature/social-seats from efc3a6d. Six saved avatar choices before joining or hosting, seat icons, six shared chat reactions with timed seat feedback, active player name and steady turn highlights. The host supplies sender identity. No changes to rules or relay service.

Passed 70 Node tests, Chromium three-player chat and reactions with seat expiry, mixed Original 2D and WebGL turn handoff, WebGL chat and camera, and five WebGL seat layouts. Used simulated relay and SwiftShader, no physical iPhone or production multiplayer session. Next merge and verify Pages. Prior PR 56 chip check timed out in Chromium cinematic phone sides.

## 2026-12-18T03:11Z — SOCIAL-001 verified live

PR #57 bf84b24 merged as 0f99329. Pages run 50214733376 succeeded for gh-pages 4925dfb. Both public URLs matched build bc400385dbdb at 03:11Z, SHA-256 14a7c8624703fd0de2c62530e5037ea3f18d3553896475d08921dc93f1ea1185. Shared avatars, chat reactions and named turn highlights are live. Claim released.

Local checks passed on Chromium with a simulated relay including a mixed 2D/WebGL hand, three-player reactions, WebGL chat and five layouts. 70 Node tests passed. Physical iPhone untested. PR workflows still running at verification. Desktop cinematic gilded chip job 154867337850 failed installing browsers. Check final CI and retry infrastructure failures when available. Accounts last.

## 2026-12-18T03:24Z — HOME-001 tested

HOME-001 build b2b85406239f from 053db54 on feature/home-lounge. New wide and portrait riverfront artwork in img (already copied by native folder reference), offline shell and build stamp. Home Settings opens in place. Bankroll expands to show the latest session and remaining allowance. Speed and coaching stay in Settings. Added six people and six comic choices to the original animals.

70 Node checks passed. Chromium verified five home sizes, Settings save and return, all 18 options with selection persistence, and three-player chat and reaction delivery via simulated relay. Build marker passed. No physical device test. Next merge, deploy and check both public URLs and artwork.

## 2026-12-18T03:25Z — HOME-001 publication

PR #58 5e7b384 merged as 30d0789 with the tested tree. Publishing the two images, index and service worker from main onto 4925dfb. Public checks pending.

## 2026-12-18T03:26Z — HOME-001 browser test registration

On main after 30d0789. Added test_home_lounge to the core group in scripts/run_browser_tests.py after missing assignment blocked CI. Inventory check now covers 112 tests exactly once. No change to released files. Pages run 50217064155 pending.

## 2026-12-18T03:27Z — HOME-001 verified live

Pages run 50217064155 succeeded for 65aded3. At 03:27Z both public entry points matched b2b85406239f (SHA-256 bbb43fb55b4d23a13d1c4165f7c33b473d84c725352707280eacafcbc04f469b), and sw.js and both terrace images matched byte for byte. Test registration corrected in 613a943. Full CI and physical iPhone checks pending. Feature claim released.

## 2026-12-18T04:02Z — TABLE-002 ready for publication

TABLE-002 build 78582e95f66c on feature/world-craft from 5e3d5c9. Four reusable instanced batches dress the rails. Illustrated felt, world titles and six wager treatments preserve chip and card positions, hit areas and Maker finishes. No rule, save, 2D or camera changes.

70 Node tests, syntax, stamp, browser inventory and Chromium SwiftShader checks passed. Inspected all six phone and desktop table captures. Desktop compared distinct central ink alpha masks. After a final fade behind the Astral Station name, reran its phone betting view and hand with card and wallet anchors. Existing close camera crops empty outer spots and the action bar partly covers the inactive chip row. Physical phone and WebKit untested. Next merge and check Pages.

## 2026-12-18T04:03Z — TABLE-002 merge

PR #59 28622c8 merged as f026aa2, identical to tested tree 72f5772. Publishing index.html and table-scene.js onto 65aded3. Live checks pending.

## 2026-12-18T04:06Z — TABLE-002 verified live and GitHub approval recorded

Pages run 50221807880 succeeded for gh-pages 8abeaf8. At 04:06Z the live root, index.html and versioned table-scene.js matched build 78582e95f66c byte for byte. Released claim. Broader PR workflows still running. Physical device checks pending. Recorded Justin’s standing GitHub and publication approval for requested Queen City 21 updates in AGENTS.md.

## 2026-12-18T04:16Z — TABLE-003 tested

Build 5d24443273fd on feature/table-forms from a0376fecd98167711f26b0d95ae2da3f86816d5a. Six tabletop meshes with matching rails, aprons, lighting and bases. Casino twin pedestals, orbital V-frame, Grove roots, ocean fluted column, volcanic basalt cluster and Lodge trestles. Maker preview follows the contour. Wager positions and game rules unchanged.

Passed syntax, stable stamp, 71 Node tests and browser inventory (112 discovered). Chromium SwiftShader rendered all six at desktop and phone sizes on a73df11c3eb0 and dealt on phone. After tapering Grove root tips, rechecked low angles, phone Grove and a dealt hand on 5d24443273fd. Physical iOS and full browser suite outstanding. Next merge and verify Pages.

## 2026-12-18T04:18Z — TABLE-003 merged

PR #60 implementation a3247fa90e25df5f8d1e843d042d5131a1b65705 merged as 96f2df15d64460e7d82c02c9de575321f8a0d29d. Tree matches tested files. Ocean tablet Chromium render passed. Publishing 5d24443273fd over gh-pages 8abeaf8cc1feb967e7bc20d748f95ef7f8464559. Next verify public files and record deployment.

## 2026-12-18T04:21Z — TABLE-003 published

Build 5d24443273fd verified live at 04:21Z. gh-pages 396b2b36b83ce3d895853be1720d466bb5434e20 deployed successfully in run 50223725412. Public root, index.html and versioned table-scene.js match the tested files byte for byte. Claim released. Follow up on remaining CI and physical iPhone play testing.

## 2026-12-18T04:29Z — WORLD-004 tested

Build 1768da9cd5a7 on feature/living-worlds from b6ea021abfa40dd85cd860c45e838382a697315f. Instanced swimming schools, bubbles, waterfall currents and mist, fireflies, a rotating planet and intermittent meteors, rising sparks, glowing lava, snow, hearth, candle flames and moving city lights. The active room has one capped clock. Visibility, preview and reduced motion pause it. Ambient renders bypass gameplay synchronization.

Passed syntax, stable stamp, 73 Node tests and browser inventory (112 discovered). Checked six desktop Chromium scenes at two clock positions with a local time override on 1f3ccdd0eab3. Rechecked the brighter meteor and waterfall flow after tuning. Phone motion toggle checks passed for five worlds so far. Next check Casino, deal, merge and verify Pages. Physical iOS and full browser suite outstanding.

## 2026-12-18T04:31Z — WORLD-004 merged

PR #61 implementation cfc2c2518a6a7a458e6f5a2b91d16c6a6c84a97a merged as b9ce6ff94e3ecdacd58ae908634206f5a4e4772a. Tree matches tested files. Casino motion toggle and dealt hand with wallet passed on a fresh phone session on 1768da9cd5a7. Final desktop sampled meteor, waterfall and Casino without shader errors. Publishing over gh-pages 396b2b36b83ce3d895853be1720d466bb5434e20. Next verify public files.

## 2026-12-18T04:35Z — WORLD-004 published

Verified live at 04:35Z. Pages run 50225378747 succeeded on bee21ee9f28ee2d968640f4de7bd0375f1d631fb. Public root, index.html and versioned table-scene.js match 1768da9cd5a7 byte for byte. Final phone Chromium --motion checks passed across all six rooms in two sessions. Claim released. Next review remaining CI and check battery usage and animation smoothness on physical iOS.

## 2026-12-18T04:42Z — WORLD-005 tested

Build ae389862fbb9 from 218cbca0e1f9681681c263c725e91d41f057d84f. Snow falls from above the Lodge roof with varied speeds, sizes and light crosswind. Independent phase and speed for drifting particles. Fish follow the tangent to each path. Meteor heads travel steadily while their trails change length.

Passed syntax, stable stamp and 73 Node tests. Browser inventory validated (112 tests discovered). New WebGL2 transform feedback regression reproduced 2023 upward snow samples on 1768da9cd5a7. Corrected renderer measured 2040 falling, zero rising and eight faded resets. Sparks and bubbles rise, fireflies drift both ways. Sampled six desktop worlds at two times on 11249c6c703a with an injected clock and rechecked Lodge after final tuning. Strongest window flake displacement was seven pixels down in 250 ms. Next finish phone motion run, merge and verify Pages. Physical iOS and full CI outstanding.

## 2026-12-18T04:49Z — WORLD-005 render review

Following 03af96928a461ca9e9039201be6a232316aed4a6 on PR #62, build 1da7b4af8ebb replaces the warped fireplace texture with three overlapping procedural flame layers, six split logs with emissive cracks, 104 coals and rising sparks. Added a swimming ray with flexible wings and tail, fish fins and varied strokes, slow pine movement, cloud drift, moving mist, molten surface breakup and shaped candle flames.

Passed 74 Node tests, WebGL2 direction checks and close-up hearth renders. Checked ray, Lodge and changing rooms in Chromium on 598de66c6de5. Final fire placement and fade adjusted after close inspection. Next complete browser checks and publish.

## 2026-12-18T04:52Z — WORLD-005 merged

PR #62 implementation d4ee4dd3fcad2e2888659a138cbf84aef4aee774 merged as c7ab1975eb1ee1418233a628b8e13ec703aee88c. All six desktop samples and phone motion toggle checks plus a dealt hand passed on 598de66c6de5. Rechecked final Lodge build 1da7b4af8ebb in phone Chromium with motion toggling and a dealt hand. Merged tree matches tested files. Publishing over gh-pages bee21ee9f28ee2d968640f4de7bd0375f1d631fb. Next verify public files.

## 2026-12-18T04:56Z — WORLD-005 published

Verified live at 04:56Z. Pages run 50227913751 succeeded on e3ad610e92fbff548584722d1773209b403bcad9. Public root, index.html and versioned table-scene.js match 1da7b4af8ebb byte for byte after one transient 503 on the script. Claim released. Next review remaining CI and physical iPhone performance.

## 2026-12-18T06:16Z — REVIEW-001 tested (Claude)

Branch claude/project-thread-n48h9w from b0c94b3, build 15f430a854f5. Justin asked for a full review of graphics, 3D and 2D worlds, animation, play and avatars, including today's TABLE-002 to WORLD-005 work, plus a new home-screen icon.

Review inputs: Claude screenshots of all six worlds on phone and desktop, 2D phone and tablet, home and landscape. Grok 4.7 screenshot critique: 15 points, 4 accepted (wallet chips under the rail labels, clipped empty side-bet circles, side result colours, small 2D cards on big screens), 11 rejected (first-visit badge toast and logo covered by it, Deal/Hit/Stand icons against the action-button rules, shared shoe and props by design, landscape dock and home links minor or opinion, animation ideas already present). Codex Astra 6.3 read-only code review of b0c94b3: 16 findings, 5 fixed (#2 stale guest Ready refund, #3 Reset bankroll at a shared table, #4 settled insurance in the wager readout, #5 EZ Bust offer at shared tables, #11 21 call ignoring the totals setting), 1 rejected (#12, streak follows the main hand by design), 10 not fixed and kept as leads to reproduce first (#1 hosted shoe can rewind after a host reload is the most important; #6-#10 and #13-#16 lower severity, #10 overlaps the 2D card change).

Changes: table-scene.js wallet tuck 0.5 and draw 1.05 with the fit floor at the footer top so chips stay above the labels; empty side-bet circles skipped in portrait hands; won/lost side captions tinted. index.html 2D card cap grows to 150 px on tall screens; avatar reactions as a badge beside the face; the five game fixes; icon links ?v=3. New gold chip icon set (icon-180/192/512, maskable, favicon, iOS AppIcon) made with Perplexity GPT Image 2.6 Sunburst, manifest ?v=3, sw cache qc21-shell-v13-icon. tests/room.test.cjs covers the 21 call with totals on and off.

Checks: 74 Node tests pass; stamp stable. check_hand_focus.py passed five sizes (card growth phone 1.34, small phone 1.28, landscape 1.10, tablet 1.50, desktop 1.46); phone hand screenshot shows chips clear of labels. Chromium stand-in suites: table chat 4/4, shared rounds 10/10, cinematic 21/21, TriLux 2/2, table 12/13, multiplayer relay 3/6; the four errors reproduce identically on unchanged main. Reaction badge checked in a phone screenshot. WebKit and physical iPhone untested; Justin must remove and re-add the home-screen shortcut to see the new icon.

## 2026-12-18T06:20Z — REVIEW-001 published (Claude)

PR #63 merged as b0dd440e590e98b545879330da7a8197a101b69e, tree identical to tested 8cfb742. Published gh-pages 27f64ea3336e3df5594988efd2a89f6ad2f3ea82 over e3ad610 with the 11 changed web files (ios/ and tests excluded); index.html, table-scene.js and sw.js blobs equal main. Pages run 50238682240 succeeded; the github-pages deployment records 27f64ea at 06:18:51Z. Live bytes were not fetched (cloud proxy blocks github.io); a live check on Justin's phone is pending. Claim released. Follow-ups: Codex lead #1 (hosted shoe rewind after host reload) and the other unfixed review leads, physical iPhone check of wallet placement and icon.

## 2026-12-18T13:04Z — Home artwork restored on gh-pages (Claude)

Justin reported a blank home screen on iPhone. gh-pages commit bee21ee (WORLD-004 publish) had removed img/terrace-tall.webp and img/terrace-wide.webp while main kept them, so the lounge background 404ed and the service worker precache list referenced missing files. Restored both from main in gh-pages 9da7d28a6d5ea86885dfcc82f43f016d278d0fed; Pages run 50300923722 succeeded. A full tree comparison found no other runtime differences between main and gh-pages. No runtime code changed, so the build stays 15f430a854f5. Live bytes not fetched from the cloud; Justin to confirm on the phone.

## 2026-12-18T13:25Z — SETTINGS-001 tested (Claude)

Branch claude/project-thread-7ge7dl from ee02ce5, build 58df5fc14ee8. Justin asked for a full review and cleanup of the Settings page and whether Sound, Dealer voice and an atmosphere option are all needed. Finding: they are three different things (master sound; recorded dealer calls; the looping crowd track, off by default), but showing them as three equal switches plus a separate dealer picker and Hear dealer button was confusing. Casino Maker's "Room atmosphere" is a lighting choice, not sound, and is unchanged.

Changes (index.html): Settings regrouped under Sound, Playing, Coaching and practice, Privacy, Table and bankroll. Dealer voice is one menu (Off, Jessica, Roger) that keeps the last dealer when off; the background crowd is renamed "Casino crowd in the background"; both sit under Sound and hide while Sound is off. Hear dealer removed; Test sound plays the dealer after the chips and card when the voice is on. Long labels shortened with grey one-line explanations. New Casino Maker button. Table status "Sound settings" button renamed "Settings"; menu tile subtitle "Sound, play, coaching & privacy". Save keys and defaults unchanged. tests/room.test.cjs section marker and tests/test_sound.py updated to the new controls with the same assertions (voice off stops talking, sound stays on, dealer kept, sound off silences and hides the voice options).

Checks: 74 Node tests pass, stamp stable. Chromium stand-in: test_sound, test_home_lounge, test_round_collection, test_offline 12/12; test_now_playing 1/1; test_ios_bridge 2 errors and test_coach_shared 2 errors reproduce on unchanged main ee02ce5 (timeouts before Settings). Phone 390x844 and desktop 1366 screenshots reviewed. WebKit, physical iPhone untested. Not merged or published yet: layout sent to Justin for approval.

## 2026-12-18T13:50Z — SETTINGS-001 adds a home world card (Claude)

Justin asked to draw attention to changing tables and worlds without being obnoxious, and for a possible new name for Casino Maker. Build ede239816597 on the same branch after merging main 01729d9. Home: the small Casino Maker link becomes a card under Play with friends showing the current world's preview image (img/worlds/<world>-preview.webp, already cached offline), "Your 3D world" (or "Your 2D table" with the theme art) and "Change ›"; it opens the same Casino Maker. Training room, Today's shoe and Player Journey sit in one row of three. #hStudio id kept. Checked phone 390x844, small phone 375x667, landscape 844x390 (all buttons above 348 px) and desktop 1440x800; world swap to Everdawn Grove updates the card image and name. test_home_lounge passes in Chromium. Rename pending Justin's choice.

## 2026-12-18T14:05Z — SETTINGS-001 rename and native test fix (Claude)

Justin picked "Tables & Worlds" as the new name for Casino Maker. Renamed in the home card label, table menu tile, editor heading, close and section labels, Settings link, EZ Bust rules text, out-of-chips tip and Player Journey goal/reward text (journey.js, journey-ui.js). Internal ids and code names unchanged. tests/test_cinematic_table.py now checks the home card's accessible name.

PR #66 build-and-launch failed at QueenCity21UITests.swift:35: the native test looked up checkboxes labelled "Sound" and "Table ambience", but the new Settings labels include the explanation text and the crowd switch is renamed and hidden while sound is off. Fix: each Settings control gets aria-label (title) plus aria-describedby (its explanation); the UI test looks for "Casino crowd in the background", taps Sound if it is showing, and waits for it to disappear. Build 81f919b13815. 74 Node tests pass; Chromium stand-in test_sound, test_round_collection, test_home_lounge, test_table_studio and the cinematic editor test pass (17/17). Native CI rerun pending on push.

## 2026-12-18T14:15Z — SETTINGS-001 native test timing (Claude)

On head 41ce490, PR #66 build-and-launch got past the Settings labels but failed at QueenCity21UITests.swift:31: it tapped "Settings" about 2 seconds after opening Menu, before the menu sheet's tile could be found. On 9532abd the same tap found the tile after about 1 second. The UI test now waits up to 10 seconds for the Settings, Done and Home screen buttons before tapping them. Test-only change; no runtime or build-stamp change. Other PR #66 failures (WebKit phone-designs first-hand badge capture, Chromium after-hit takeover on 9532abd) match known intermittent failures on unchanged main and are explained on the PR. Not published.

## 2026-12-18T14:30Z — SETTINGS-001 published (Claude)

Justin chose Publish at 14:22Z. PR #66 merged as c9ee4c2 (main had no newer commits). gh-pages 6184226 overlays index.html, journey.js, journey-ui.js, PROJECT_STATUS.md and docs/WORK_LOG.md from main; checked that every runtime file on main is present on gh-pages. Pages run 50314562076 succeeded; live build 81f919b13815. Public bytes not fetched (cloud proxy blocks github.io). Remaining PR CI on a2ebf24 (WebKit groups, Save reliability, iPhone build-and-launch) was still running at merge. Next: Justin checks Settings, the home world card and the Tables & Worlds name on his iPhone.

## 2026-12-18T15:00Z — TRAINING-REVIEW, Training room review (Claude, no code change)

Justin asked for a full review of the Training room: easier to use, better at teaching, using images. Read-only review of main 9052eb7 (live build 81f919b13815); no runtime file changed. Played every tab in Chromium at 390×844 and 1366×900; Codex gpt-6.3-astra read-only review on Justin's laptop (22 problems, 16 reproduced by running the game's code, 6 by reading; all 22 accepted); Perplexity Gemini 4 Neon trainer and learning-science research (8 points used, 14 set aside for lack of openable sources). Review doc: https://claude.ai/artifact/4FCpkKF21pop3v11i7ENfc (screenshots and mockups in the project files, qc21-training-review-dec18).

Confirmed defects to fix first: daily workout can score 21 of 20 after leave/resume; strategy-cell and flashcard mastery is not keyed to table rules (e.g. soft 19 vs 6 stays mastered on High limit, paused workout keeps old table's answers); tcItem can ask impossible counts (running +45 with half a deck played); workout can repeat a flashcard (fl.includes on fresh cards() objects) and grows past 20 on misses; Enter/Space in trainKey override a focused button; Plan step 7 button never opens count-play flashcards; Plan step 4 ignores two-card speed rounds (cv.b2); bet ramp fixed at 1/2/4/8 regardless of break-even count; #hTrain resumes a saved hand before the training guard; content slips (hard 8 "can't win", never-split omits 4s without DAS, "16 vs 10 worst spot"); screen-reader gaps (fill-in names, tab state, feedback replaced before announced). Only test_coach_shared.py and test_journey_integration.py touch training.

Proposed releases: (1) fixes, obvious first step, Learn/Speed modes, bigger phone cards and 44 px chart squares, training tests; (2) teaching pictures (soft Ace, double/split, dealer bust chart, chart row after a miss, Hi-Lo groups, running total); (3) guided practice hand, coached practice shoe with high-count option, pass/fail test-out; (4) four tabs instead of seven, deck estimation drill, picture flashcards, laptop side-by-side. Nothing claimed; waiting for Justin to pick.

## 2026-12-18T17:30Z — TRAINING-R1, Training room fixes and Learn/Speed modes (Claude, Codex)

Justin asked at 15:19Z to build all four releases from the Training review without approving each one, using other AI models for code, images and checks. Release 1 written by Codex (Astra 6.3) in a scratch clone on Justin's laptop (branch codex/training-r1, 0505c13 on 9052eb7), merged into claude/project-thread-3m09pl and reviewed by Claude. Codex findings and changes: 15 items accepted; one unrequested rewrite of Lesson 5's opening was reverted on the laptop before handoff.

Changes (index.html): workout keeps exactly 20 unique questions, no in-workout re-asks, resume shows the real count, score cannot exceed answered; chart-square mastery stored per rule set key (H17/S17-DAS/NDAS) by migrateTraining(), old flat records moved to the current table's rules; flashcard records store the answer text and count as new when the table's answer differs; tcItem keeps |running count| <= 10 per deck played; trainKey leaves Enter/Space to focused controls; Plan step 4 uses the better of the one- and two-card speed round, step 7 adds a Flashcards button; betRamp() (1/2/4/8 units starting at beTC()) feeds lesson 5, rules sheet, flashcards, bet questions and, after Claude's review, the at-table dealer count check; #hTrain uses openTraining(true), which checks the guard (including a pending saved hand) before hiding home; content fixes (hard 8 explanation, "4s, 5s and 10s" when 4s never split, "one of the worst spots"); aria-live feedback and card aria-labels; "Start Lesson 1" card for new players with the workout below the ladder until lessons 1-3 are done; Learn/Speed switch saved in P.train.pace (learn for new players, speed with 50+ drill hands). Claude changed flashcards to never auto-advance in Speed so the explanation can be read. Phone training cards about 1.3x, fill-in squares 44 px in two rows of five.

Tests: new tests/test_training.py (9 tests) registered in the browser groups; 9/9 in Chromium (cloud) and Chromium plus WebKit (laptop); Node test files pass; run_browser_tests.py --check validates 121 tests. Laptop Chromium run of the other browser tests: 95 pass, 4 skipped. Not tested: physical iPhone, worker API tests. Phone screenshots of Plan, strategy drill and fill-in checked at 390x844.

## 2026-12-18T17:15Z — TRAINING-R1 published, TRAINING-R2 teaching pictures built (Claude)

Correction: the previous entry's heading time 17:30Z was wrong; it was written about 16:55Z.

R1: Gemini 4 Neon (Perplexity, incognito, public diff) reviewed the R1 diff for scoring, migration, flashcard and keyboard bugs and found none. PR #68 merged as 01851e7. Published as gh-pages a0e6bb4 (index.html, PROJECT_STATUS.md, docs/WORK_LOG.md from main; no runtime asset differs). Pages run 50345970769 succeeded, live build bc34390706ec. PR CI: Save reliability (chromium) failed in test_webgl_chat with exactly the same values as main 9052eb7 (30.156 != 104.404); chip and 2D acceptance jobs were still running at merge.

R2 (build a7cb80df7f76, branch claude/project-thread-3m09pl from 01851e7): six lesson cover pictures (img/train/lesson1-6.webp) made with Perplexity GPT Image 2.6 Sunburst; Claude checked every card rank and pip count and that no picture has text or faces. Lesson list shows covers; first step of each lesson shows its cover. New tpic() pictures built from the game's cards: soft Ace, double, split, dealer bust bar chart, Hi-Lo groups. dealerBust() computes the bust chance per table rule (infinite deck, 10/A already checked for blackjack); results match an independent Python calculation (H17: 35.7 37.7 39.7 41.8 43.9 26.2 24.5 22.8 23.0 20.1; S17 Ace 16.7, 6 42.3). Count steps reveal a card-by-card running total after answering. A missed strategy question shows the chart row with the dealer card outlined. First screenshot pass found the diagram chips collided with the table's .chips class (absolutely positioned); renamed to .tchips. sw.js cache v14 and stamp_build.py include the six images.

Tests: three new tests in tests/test_training.py (covers and pictures with card counts, bust chart values for floor H17 and high S17 tables, running total reveal, chart row after a miss); 12/12 in Chromium; Node tests pass; run_browser_tests.py --check validates 124. WebKit and physical iPhone not run here.

## 2026-12-18T18:35Z — TRAINING-R2 published; TRAINING-R3 and R4 built (Claude, Codex)

R2: PR #69 merged as ef599a6 and published as gh-pages fef89a1 (index.html, sw.js, img/train/lesson1-6.webp, status, log). Live build a7cb80df7f76. CI: WebKit core fails only test_viewport.test_dealer_tray_and_sprigs_clear_shoe_labels, as on main; build-and-launch (Take a seat window) and WebKit shared (30-minute limit; test_multiplayer_relay card style ERROR before the cut) passed on one re-run.

R3 and R4 were written by Codex (Astra 6.3) through Remote Control on Justin's laptop, with tests run there in Chromium and WebKit; Claude reviewed the diffs, reran test_training (33/33 Chromium), the Node tests and the inventory check (145) in the cloud, and checked phone (390x844) and laptop (1280x800) screenshots of the guided hand, coached shoe, count check, four tabs, deck drill and side chart. They are merged together into claude/project-thread-3m09pl from main ef599a6 (merge commit, build 68f70ae790c5) so they share one CI run.

Choices made in review on the laptop: lessons and the guided hand always wait for Next, even in Speed, because the rule now sits in the answer; high-count shoes remove 3 low cards per deck, not 6 (6 made nearly every bet the maximum; 3 gives a true count of +2 or more about 80% of the time in a simulation; that test's threshold went from 75% to 60%). Rejected from Codex: an unrequested phone redesign of the hidden-answer chart, and code that could block the second tap of "New practice session" on iPhone. Codex findings tally across R3 and R4: all requested features accepted; 2 extras rejected; 9 small fixes made on review. test_journey_integration only changes the tab names it clicks.

Still open: physical iPhone/iPad check; the deck drill is not in the daily workout.

## 2026-12-18T19:10Z — TRAINING-R3/R4 published (Claude)

PR #70 (guided hand, coached practice shoe, 60-hand test, ask-first lessons with Mastered checks, four tabs, decks-left drill, picture flashcards, laptop side chart) merged as 45bf5bbfa21b236369f2646b6cfdec508477608d. PR CI: all jobs passed except WebKit (core) test_viewport.PortraitViewportTests.test_dealer_tray_and_sprigs_clear_shoe_labels (78/79), which fails identically on main; commented on the PR. Diffed main against gh-pages first: index.html was the only runtime file differing. gh-pages d625900cd7e3117f17e8f67c9032ae176f1cea39 checks out index.html, PROJECT_STATUS.md and docs/WORK_LOG.md from main. Pages run 50366568710. Live build 68f70ae790c5. Public bytes not fetched (cloud proxy blocks github.io). Not tested: physical iPhone/iPad. All four Training releases from the Dec 18 review are now live.

## 2026-12-18T19:40Z — REWARDS-REVIEW and DAILY-001 claimed (Claude)

Justin: "The rewards are really boring and nothing draws a player back day after day. Think this through." Read-only review of main e59438d: Player Journey is 10 one-time goals (1,200 points) whose 4 rewards are recolors any player can pick in Tables & Worlds; 22 one-time badges; Today's shoe scores only privately; up to $5,000 free chips a day, so chips cannot be a reward. Shared-hand data Dec 8-18: 12 device ids, only one played on more than 2 days. Proposal: Daily Challenge with rankings, weekly challenges, Club levels unlocking new content; no free-chip wheels, mystery boxes, loss bonuses or chip sales. Sources checked by Claude: Duolingo streak posts; Australia's R18+ rating for simulated gambling since 2024-09-22. Perplexity (Gemini 4 Neon) research: 4 of 20 claims accepted, the rest unverified vendor figures.

Justin chose "Daily Challenge first" (decision card 19:23Z). Claimed DAILY-001 on claude/project-thread-u68ghy from e59438d. Spec: docs/DAILY_CHALLENGE_SPEC.md. Intended files: daily.js (new shared engine), index.html, sw.js, scripts/stamp_build.py, ios resources, worker/src/index.js, worker/wrangler.toml, worker/test, tests. Implementation by Codex (Astra 6.3) on Justin's laptop, review by Claude. Next: build, test, PR, deploy the Worker, publish.

## 2026-12-18T21:18Z — DAILY-001 built and tested on the laptop (Codex, Claude)

Codex implemented docs/DAILY_CHALLENGE_SPEC.md on codex/daily-challenge from b80acc5; Claude reviewed the diff and reran the tests. Build 0b78baaea970 (stamped with LF files; second stamp changes nothing). Not merged, Worker not deployed, gh-pages untouched.

Behavior: daily.js (shoe, replay, validation, friend codes) is shared by the page and the Worker. The challenge plays on the normal table with fixed rules and a separate $1,000 stack while P.stash holds the real bankroll, resumes after reload or session takeover, and ends at 20 hands, the cut card or under $10. Worker: Daily Durable Object, migration v2, RATE_DAILY, POST /daily/score and GET /daily/board.

Differences from the spec: going Home between hands pauses the challenge and restores the real bankroll; friend codes are the first 30 bits of the random daily id itself, not of its SHA-256; scores older than the Worker's one-day window are dropped from the queue unranked; the Daily Challenge button is full width.

Tests on the laptop, each test run alone: test_daily 7/7, test_table 13/13 and test_session_safety 13/13 in both Chromium and WebKit. WebKit only: test_training 33/33, test_shared_rounds 10/10, test_journey_integration 7/7, test_multiplayer_relay 6/6, test_viewport 6/6, test_round_collection 4/4, test_table_chat 4/4, test_coach_shared 3/3, test_ios_bridge 3/3, test_count_plays 2/2, test_trilux 2/2, test_home_lounge 1/1, test_now_playing 1/1, test_table_service 1/1 against a local Worker. Node 79/79, Worker API 9/9, wrangler deploy --dry-run bundles daily.js, inventory validates 152. Extra check by Claude: 160 more settlements on 8 other days matched replay, and two pages playing against the real local Worker got the right ranks, top 10 and friend result.

Failing, also on unchanged b80acc5 on this laptop: test_sound 0/3 (this Windows WebKit has no Web Audio) and test_offline muted launch (3/4 pass). A first Chromium and WebKit run of test_table had 30-second timeouts because too many browsers ran at once; the rerun at a lighter load passed. Not run: test_cinematic_table, test_table_studio, the scripts/check_* acceptance jobs, native iOS build, physical iPhone or iPad.

Existing assertions: the daily-shoe test in test_table.py now plays 20 real rounds instead of setting the hand counter to 19, with its checks kept; test_offline.py also requires daily.js.

Open points: (1) an unfinished challenge from an earlier day must be finished before today's can start, and by then its score may be too old to rank while the result sheet still says rankings will appear when back online; (2) with codes taken straight from the id, someone can pick an id that copies a friend's code, so decide on the code format before launch because changing it later breaks saved codes; (3) daily results are no longer trimmed to 60 days, so the save grows slowly.

## 2026-12-18T21:55Z — DAILY-001 review fixes (Claude)

On claude/project-thread-u68ghy (Codex commit 21f9e74 plus Claude's fixes), build 4f8a4061c6bb. Codex tally: 3 findings from Claude's review on the laptop, all 3 fixed here, 0 of Codex's code rejected.

1. Friend codes: the Worker now derives each code from HMAC-SHA256(SIGNING_SECRET, 'daily-code:'+id) and returns it as `code` from /daily/score and /daily/board; daily.js no longer exports friendCode. The page saves it in P.train.dly.code. Worker test: an id that copies another player's first 8 hex digits gets a different code.
2. Old unfinished challenge: dropped once its day is more than one day before the UTC date (the Worker's ranking window), on load and when tapping Daily Challenge; the real bankroll returns with a toast, and the result sheet says "This day can no longer be ranked" instead of "back online" for such days. New browser test test_old_unfinished_challenge_expires.
3. Saved daily results are capped at the latest 120 days.

Also: the result sheet no longer shows a second "Review shoe"/"Close" button under Top 10.

Tests here: test_daily 8/8 and test_session_safety 13/13 in Chromium (Playwright 1.63), Node 79/79, Worker 9/9 against wrangler dev (an immediate second run returns 429 from the daily rate limit, as designed), wrangler deploy --dry-run bundles 33 KiB, run_browser_tests.py --check validates 153. Phone and 1280x800 screenshots of home, start, table and result checked. WebKit and physical iPhone not run on this revision. Next: PR CI, merge, deploy the Worker from the laptop, then publish gh-pages.

## 2026-12-18T22:10Z — DAILY-001 published (Claude)

Justin: "Make it live" (22:00Z). Merged PR #72 as 2d6341d. Worker deployed from the laptop (Remote Control) at main 2d6341d: version b6f9d30f-5c21-4f55-ae0e-105c8120c7f9, bindings TABLES, MAILBOXES, HANDS, DAILY; RATE_DAILY 30, RATE_OPEN 30, RATE_JOIN 30, RATE_SESSION 20, RATE_ROUNDS 120. Live: GET / 200, POST /session 200, GET /daily/board?day=2026-12-18 200 (empty board, code returned), 401 without token, 400 without id. No score submitted live. Published gh-pages 9f9041c (index.html, daily.js, sw.js, status/log from main); every file sw.js precaches exists on gh-pages; Pages run 50397541337 succeeded. Live build 4f8a4061c6bb; public bytes not fetched (proxy blocks github.io). CI at merge: WebKit core 86/87 (test_viewport dealer tray, fails on main too), build-and-launch failed waiting for Settings with an empty simulator web accessibility tree (same job failed on main ef599a6) and was re-run; all other jobs passed. Not done: physical iPhone, first live score. Next: Justin tries today's challenge.

## 2026-12-18T22:55Z — CLUB-001 Club levels built (Claude)

Justin (19:15Z): "The rewards are really boring and nothing draws a player back day after day." He picked "Club levels next" after the Daily Challenge. Branch claude/project-thread-07ivsc from main 91de479, build 65910bc8c814.

Behavior: new club.js (UMD, Node-testable, loaded after journey.js) keeps a never-ending level in the canonical save (`profile.club` = {v, xp, ids, seen, shown}). Points: 10 a finished round plus 5 when every decision matched the book (round ids deduplicated, 200 kept), and new highs of the lifetime Training counters (strategy +2 and counting +1 per right answer, flashcard learned +10, lesson +50, lesson check +50, watched hand +25, workout +40, shoe report at the table +30, 60-hand test +250, Daily Challenge +100). A counter pays only above its old best, so reloads, second tabs and repairs never pay twice. Existing players are credited from their kept 150 rounds and Training progress on first load ("Welcome to the Club" toast). Level steps rise from 100 points by 50 a level and hold at 1,000 from level 19, without end; titles Guest, Regular, Member, Insider, High roller, Legend; a star every tenth level from 50. Nothing changes wagers, payouts, the shoe or the bankroll; no prize wheels, mystery boxes, loss bonuses or purchases.

Unlocks (22, levels 2 to 40): avatar frames (Bronze ring 2, Silver laurel 8, Gold crown 14, Neon 19, Ruby 25, Sapphire 30, Emerald 35, Diamond 40), card backs (Riverboat 3, Peacock 7, Celestial 12, Botanical 16, Koi 18, Stained glass 22), Training dealers (Emerald waistcoat 4, Tuxedo 9, Riverboat dealer 15, Evening dealer 20), card faces (Four-colour 5, Four-colour bold 10: clubs green, diamonds blue, in 2D and 3D) and chip collections (Art deco 6, Mother of pearl 13, procedural in chip-art.js and 3D finishes in table-scene.js). Locked items show a level badge in Tables & Worlds and a toast when tapped; a saved look naming a locked item falls back to the default. Frames show in the Club sheet and, at shared tables, on opponent tags, the Players list and chat (validated against a fixed list on receipt). Home gets a Club button with a progress ring and a dot for new unlocks; the Club sheet shows level, progress, next unlock, frame and dealer pickers, the unlock list and how points are earned.

Images: 6 card backs (360x504 with rounded alpha corners) and 4 dealer portraits (256x256) made with Perplexity GPT Image 2.6 Sunburst (Gemini 4 Neon orchestrating, incognito). Claude checked contact sheets and zoomed crops against the brief: 10 accepted, 0 rejected. Added to sw.js (cache qc21-shell-v16-club), stamp_build fingerprints, iOS resources (club.js) and test_offline.

Outside review: Gemini 4 Neon (Perplexity) read club.js and the page's Club code: 3 findings, all 3 accepted and fixed. (1) The mid-hand save merged from memory; it now starts from whichever of the saved or in-memory Club state is ahead or newer. (2) If club.js failed to load, every saved look fell back to defaults; now only Club items stay locked and the Club button hides. (3) A save from a newer build showed level 1 with a permanent new-unlock dot; it now shows a short notice instead.

Tests (cloud Chromium, Playwright 1.63): new tests/test_club.py 3/3 (home badge at five sizes, locks, saved locked look, round points once across reload with one level-up toast, unlocked frame/dealer/four-colour cards/koi back/deco chips applied at the table and in Training), test_training 33/33, test_daily 8/8, test_journey_integration 7/7, test_home_lounge 1/1, test_offline 4/4 (run in Chromium via a copy, the file launches WebKit), Node 81/81 including new club.test.cjs 7/7. session-guard.test.cjs now loads the Club save hooks with clubReady=false, as it does for Journey. run_browser_tests.py --check validates 156. Screenshots checked: phone Club sheet and level-up toast, four-colour cards in 2D (390x844) and 3D (1366x768). test_table 12/13: the Daily shoe test timed out tapping Take a seat in its second browser (startup takes about 10 s per page in this cloud Chromium, on main and on this branch alike); on unchanged main 91de479 the same test also fails here, later, with "challenge timeout". Not run: WebKit, physical iPhone, the shared-table suites (frames over the relay are covered only by reading the code).

Known limits: dealer looks appear only in the Training room (the table has no dealer figure); four-colour court cards keep their original picture colours.

## 2026-12-18T23:25Z — CLUB-001 published (Claude)

Standing approval (AGENTS.md). PR #74 merged as 2f620b1. PR CI: everything passed except WebKit core test_viewport dealer tray (fails on main as before); in WebKit, test_club 3/3 and test_table 13/13 passed, so the cloud Daily shoe timeout was environmental. gh-pages 1d9194e overlays index.html, club.js, chip-art.js, table-scene.js, sw.js, cards/back-{riverboat,peacock,celestial,botanical,koi,glass}.webp, img/club/dealer-*.webp and the status/log from main; runtime blobs match main and no main web asset is missing from gh-pages. Pages run 50409267575 succeeded. Live build 65910bc8c814; public bytes not fetched (proxy blocks github.io). Claim released.

## 2026-12-19T00:30Z — POLISH-001 speed, battery and recovery (Claude)

Branch claude/project-thread-eim34k from main 168bb0e, build 8cb65640cce7. Justin picked the Polish release.

- Shoe rewind after a host reload: index.html startHost commits the solo table snapshot with `hosted:1` before the host's shoe starts dealing the shared table; restoreTable starts a fresh shoe for a marked table (unless a saved solo hand is resuming) and shows a toast; backToSolo saves after a host leaves. Reproduced on main with the reload test (saved shoe after reload identical to the one dealt at the table); passes with the fix in Chromium.
- Battery: table-scene.js ambient clock (ambientPace slow 45 s, pause 180 s) slows to about 10 fps when idle and stops after 3 minutes; pointerdown, keydown, wheel or a phase change wake it with no jump in room time. New Node test in world-motion.test.mjs; real 3D check in cloud Chromium (0 frames while paused, painting again after a tap). Listeners moved out of listen() so the chip gesture harness still loads.
- tests/test_viewport.py dealer tray: Stand wait 20 s for full-motion dealing on CI software rendering (measured 5.7 s for 4 cards in cloud Chromium, 0.47 s per card by design).
- Not attempted: session-handoff double-passive and rotated Maker projection need instrumented WebKit runs (see docs/session-handoff-followup.md). No helper tools used (small diff, no laptop linked).
- Tests: Node 87/87, test_shared_rounds reload test 1/1 (Chromium stand-in). WebKit and iPhone pending in CI / on device.

## 2026-12-19T00:30Z — POLISH-001 published (Claude)

Justin chose Publish now on the decision card (auto mode had blocked the standing-approval publish). PR #76 merged as d2125ca with all 46 CI jobs green (the dealer tray test now passes in WebKit core). gh-pages ffe2400 overlays index.html, table-scene.js, PROJECT_STATUS.md and docs/WORK_LOG.md from main; index.html and table-scene.js blobs equal main. Pages run 50418146503 succeeded; live build 8cb65640cce7. Public bytes not fetched (cloud proxy blocks github.io). Claim released.

## 2026-12-19T01:15Z — HD-001 sharper 3D worlds (Claude)

Branch claude/project-thread-wtx9g1 from main c71964f, build eaca4242a517. Justin asked what is next to make all graphics top quality and HD, then said keep working.

- Measured on main: Grove, Abyss and Volcanic backdrops are 1774x887 panoramas (about 5 px per degree) shown several times enlarged by the globe's widened projection, so the scenery behind the dealer looked blocky at native phone and laptop resolution. Phones already render near native (390x844 at 2.92 of 3x). Touch tablets shared the phone budget of 2.8M pixels (iPad Pro 1024x1366 drew at about 1.43x instead of 2x). The desktop sun shadow map was 1024. Cards (600x840 faces) and chips (512 faces) are not the limiting factor.
- table-scene.js: new partial sphere `frontPlate` just inside the globe covers the 144 degrees around the dealer (panorama U .3-.7, rows 133-710 of 887) with a 4x image, fading out over its outer 7-9%. The globe and the plate share `backdropShader(rect,fade)`; `plateRect` maps the plate's UVs back to panorama coordinates so the animated waterfall, reef glints and lava stay registered. The image loads after the panorama and is optional (a failed load keeps the soft view); `data-backdrop="sharp"` marks it. Touch tablets (min side 600+) get a 5.6M pixel budget; non-touch shadow map 2048.
- Images img/worlds/{grove,abyss,volcanic}-front.webp (2800x2308, 0.6-0.8 MB): crops of the existing panoramas upscaled 4x with Real-ESRGAN x4plus (BSD-3-Clause, ncnn-vulkan build run in the cloud container on the CPU), then tone-matched to the original with a 10 px low-frequency gain map (the upscaler darkened them about 6%). Added to sw.js (cache qc21-shell-v17-hd) and the stamp_build fingerprints; img/ is a native folder reference.
- New scripts/check_hd_backdrop.py renders each world with the front image blocked and served and compares the top 30% of the frame. Cloud Chromium (SwiftShader, budget lifted in a temp copy): low-frequency difference 0.73-0.97 of 255 (alignment and colour kept), 1-3 px detail gain 1.07-1.21, all 6 cases pass (Volcanic/Grove phone gains 1.15/1.07; desktop 1.19/1.10; Abyss 1.10/1.10). Before/after renders and a camera-turn sequence checked by eye: no visible seam at the plate edge.
- Helpers: Grok 4.7 screenshot critique, 8 points: 2 accepted (soft poster backdrops; low-poly trunks and rocks, the latter left for the next release), 3 partly (weak contact shadows and non-world reflections, plain procedural felt, hard-dot particles: later), 3 rejected (jagged edges: renders at native density with MSAA; chips are flat cylinders: CHIP-001 art has edges and inlays; phone crop cutting chips: an artifact of the contact sheet). Gemini 4 Neon fact checks: GPT Image 2.6 max 3840 px edge, Real-ESRGAN licence (confirmed BSD-3 from the repo LICENSE), Poly Haven CC0 PBR sets, iOS WebGL2 16384 max texture, three.js equirect environment; used for the plan, only the licence was needed for this build.
- Tests: Node 87/87; test_cinematic_table panorama orientation test 1/1 (Chromium stand-in). Not done: WebKit, physical iPhone/iPad.
- Next (plan for Justin): Casino window city view upscale (running); scanned CC0 ground, bark and rock materials for Grove/Volcanic/Lodge; world-matched reflections from each panorama; contact shadows under props; woven felt.

2026-12-19T01:35Z — HD-001 CI follow-up (Claude). PR #78 CI: Chips (chromium / classic / desktop / all) hit its 480 s whole-process deadline one capture before the end (run 50422790869; the same job took 4-7 min on the last PRs). Locally the same check passes 529 checks in 56 s on c84db1d plus this change. Software renderers (SwiftShader, llvmpipe) now keep the 1024 sun shadow map, so the 2048 map only costs real GPUs. Build 751eb1790741. test_cinematic_table 21/21 in Chromium (667 s). Next: CI, merge, publish.

2026-12-19T02:40Z — HD-001 published (Claude). Justin chose Publish now (decision card 02:34Z) after auto mode blocked the gh-pages push. PR #78 merged as 35c834b. gh-pages a4e2109 overlays index.html, table-scene.js, sw.js, the three img/worlds/*-front.webp and status/log from main; runtime blobs match main. Pages run 50432468800 succeeded; live build 751eb1790741. Public bytes not fetched (proxy blocks github.io). CI at merge: 44/46; Save reliability test_webgl_chat matches main c71964f; WebKit shared coach test failed twice (no open player turn, then a Deal click timeout on a slow runner; same test failed in run 50409470057 before this PR). Follow-up: make test_coach_shared wait for a player turn. Claim released.

2026-12-19T04:15Z — HD-002 built (Claude). Branch claude/project-thread-wtx9g1 from main c4a1b76, build f4f3259cc0b4. Justin asked what in the look and feel still needs work (02:57Z); the honest answer was two items, and he said Yes (03:39Z). (1) Casino window city view: casino-exterior-v2 (1774x887) upscaled 4x with Real-ESRGAN x4plus in the cloud, Lanczos to 3548x1774, tone matched with an 8 px gain map, saved as img/worlds/casino-exterior-v3.webp (547,800 bytes) with a provenance file; v2 kept as the source. (2) Scanned CC0 Poly Haven maps by Rob Tuytel: Brown Mud Leaves 01 on the Grove ground, Rock Ground on the Volcanic ground, Bark Brown 02 on Grove trunks, forks and roots (rotated upright on the tube UVs). Converted to WebP (8.1 MB of JPEG to 3.06 MB); originals' URLs, sizes and SHA-256 in img/materials/outdoor-sources.json. scanSurface now takes repeat pairs, a rotation and a file extension. The terrain repeats the maps every ~4 m and multiplies a grey-centred 512 px mottle at terrain scale so the repeat does not show. Lodge already used scanned floor and stone, so it is unchanged. sw.js cache qc21-shell-v18-hd2 and stamp_build list the ten new files; test_offline checks the nine maps. Tests: Node 87/87; test_offline 4/4; test_cinematic_table 21/21 (Chromium, 198372b). Phone views show little ground, so the change is mostly visible on laptops and tablets and when looking around. Also researched 3D add-ons at Justin's request (03:42Z): recommended N8AO ambient occlusion (CC0), EZ-Tree trees (MIT, bundled texture licence to check) and KTX2 compressed textures; not recommended realism-effects, three-gpu-pathtracer, WebGPU-only demos, physics engines. Next: PR, CI, merge, publish; then prototype N8AO and EZ-Tree with before/after and phone frame rates.

2026-12-19T04:50Z — HD-002 published (Claude). Justin said "Push live" (04:28Z). PR #80 merged as cd82965. gh-pages 3d10260 overlays index.html, table-scene.js, sw.js, casino-exterior-v3 (+provenance), nine material WebPs (+sources, README) and status/log from main; Pages run 50445291558 succeeded; live build f4f3259cc0b4; public bytes not fetched (proxy blocks github.io). PR CI: 45 jobs passed including WebKit worlds, WebKit shared, both Save reliability jobs and build-and-launch. WebKit (core) was cancelled at the 30-minute limit after 76 ok, 2 FAIL and 1 ERROR (side-bet settle after bust, natural 3:2 announce, daily shoe); per-test times were broadly about 35% slower than main's passing run 155609797557, and the two FAIL tests pass in cloud Chromium (89 s). No traceback was printed because the job was cancelled. Not yet known whether the slowdown is runner variance or the larger Casino window texture; the post-merge main job will tell. Claim released.

2026-12-19T05:35Z — HD-003 3D add-ons built (Claude). Branch claude/project-thread-wtx9g1 from main 2140ab8, build 1fd897e54eda. Justin said "Add the plugins" (04:54Z) after the add-on research. Files: table-scene.js, vendor/qc21-post.js, vendor/qc21-trees.js, vendor/ez-tree-LICENSE.txt, sw.js (cache qc21-shell-v19-hd3), scripts/stamp_build.py, tests/test_offline.py, tests/world-motion.test.mjs, status/log.
- Ambient occlusion: vendor/qc21-post.js is an esbuild bundle of N8AO 2.1.2 (CC0) with three r170 EffectComposer, OutputPass and SMAAPass (MIT); three is imported from ./three.module.min.js. Loaded after the first frame; Medium quality at full resolution on laptops, Performance at half resolution on phones and touch tablets; off on software rasterizers (SwiftShader, llvmpipe) unless `QC21Scene.ao=true`. The N8AO beauty target is marked so materials tone map themselves and OutputPass only converts to sRGB, so `toneMapped:false` fire, lamps and felt keep their colours (mean difference about 1 level). Context loss and destroy dispose the composer; a render error turns it off and falls back to the plain render. All render calls go through `draw()`.
- Trees: vendor/qc21-trees.js bundles EZ-Tree 1.1.0 (MIT, Daniel Greenheck). Its bark and leaf images have no stated licence, so textures.js is a stub and none are shipped. Loaded only when the Grove or Lodge opens. Grove: six trees (Ash Medium and Oak Medium, lighter sections, about 10-11k triangles each) and nine bushes (Bush 2), on the CC0 bark_brown_02 bark with a drawn leaf spray. Lodge: the nearest ring of 36 painted pine sheets becomes 3D snowy pines (Pine Medium, about 4.7k triangles each, narrowed to the sheets' width) in the same places, with a little self light for the night view. Leaves sway with the room clock. Added resources join the world's and are disposed on world change.
- KTX2 compressed textures: measured, not added. KTX-Software 4.4.2 on grove-front (2800x2308): ETC1S 1.38 MB, PSNR 34.2 dB (slightly blocky up close); UASTC+RDO+zstd 5.7 MB, PSNR 41.4 dB, against the 0.82 MB WebP. Either costs sharpness or about 7x download per backdrop, plus a 0.58 MB transcoder. Worth revisiting only if iPhone memory or start-up shows a problem.
- tests/world-motion.test.mjs harness stubs the new draw() beside its stub renderer (no assertion changed).
- Tests (cloud Chromium, SwiftShader): Node 87/87; test_offline 4/4; test_cinematic_table 20/21 in a run beside test_offline, the failing dealer peek test passes 1/1 alone on this branch and on main (timing under load). AO on/off renders checked for Casino, Grove and Lodge at laptop and phone sizes with no console errors; tree before/after renders checked. Not measured: real phone frame rates (software GL only here). Post-merge main WebKit core job 155650020612 for HD-002 passed in 28 min (22 min before HD-002).

2026-12-19T05:50Z — HD-003 CI fix (Claude). PR #82 WebKit (worlds) test_panorama_runs_once_around_the_table_without_mirroring errored "No panorama draw": on the Linux CI WebKit the GPU name is hidden or generic, so the software-GL check missed it, ambient occlusion turned itself on and the globe was drawn into its offscreen target. Ambient occlusion now starts by itself only when the browser names a real GPU (iPhone Safari reports "Apple GPU"); `QC21Scene.ao=true` still forces it. Build 13ed4b63c561. Node 87/87; panorama test 1/1 in Chromium. Save reliability (chromium) test_webgl_chat fails with the same values as on main since 9052eb7 (commented on the PR).

## 2026-12-19T06:10Z — HD-003 panorama test with ambient occlusion

Claude, branch claude/project-thread-wtx9g1. WebKit (worlds) still failed test_panorama with "No panorama draw for orbit step 0" after the named-GPU gate: WebKit on the Linux CI runner reports a GPU name that the software-renderer check does not match, so ambient occlusion starts and the globe is first drawn into the AO offscreen target, which the test's on-screen pixel read skips. Reproduced in cloud Chromium by forcing AO on. The test now turns AO off (QC21Scene.ao=false) only while it samples the globe and restores automatic AO afterwards; its orientation and card assertions are unchanged. Passes 1/1 in Chromium with automatic AO and with AO forced on. Runtime unchanged (build 13ed4b63c561). Other PR #82 red checks, commented on the PR: Save reliability test_webgl_chat (same numbers on main), Chips phone obsidian home Play tap not delivered in 15 s (passes that step locally), WebKit shared coach turn race (known). Follow-up: WebKit CI likely also runs with softwareGL false elsewhere (pixel budget, pacing); worth measuring its renderer string.
2026-12-19T06:40Z — BAR-001 photoreal casino bar built (Claude). Branch claude/project-thread-h433ke from main 2140ab8, build b901971f9520. Justin (04:53Z, phone screenshot looking up at the Grand Casino back bar): "The bar sucks. Make it photorealistic with moving animation that look real. Use your best AI models."
- Back bar: a photographic art-deco back bar (walnut, brass, four backlit onyx panels, glass shelves of unbranded decanters) made with GPT Image 2.6 Sunburst through Perplexity (incognito), 1448x1086, upscaled 4x with Real-ESRGAN x4plus in the cloud, reduced to 2896x2172 and tone matched with a 20 px gain map; img/worlds/casino-back-bar-v1.webp (902,508 bytes). casino-room.js draws it on a 4:3 unlit plane at z -19.3 framed by walnut posts, brass strips, a top cornice and a ledge. The old modelled cabinet (bottles, mirrors, shelves, frieze) moves to its own group and stays as the fallback until the image decodes (backBar.show()). table-scene.js casinoBackBar(): shader adds slow glints that travel across bright glass and bottle highlights and a warm flicker from the four counter candles.
- Bartender: Veo 3.1 image-to-video from the back bar image (Perplexity), 151 frames at 24 fps; each frame cut out with rembg u2net_human_seg and packed colour-over-alpha into img/worlds/casino-bartender-v1.mp4 (400x1200 H.264, 1,375,702 bytes). He walks left to right behind the counter at human scale with a soft shadow on the shelves, first at about 7 s, then every 28-52 s while the table is active (not when the room is idle or paused). Muted, playsinline; play is unlocked on the first touch for iOS. MP4 is not precached by sw.js (Safari range requests); the back bar WebP is (cache qc21-shell-v19-bar). QC21Scene.barStaff reports state and can hold a frame for tests. Video is stopped and released when the world changes or the scene is destroyed.
- Room: three pendant cones replaced with hand-blown opal globes on brass galleries (light positions unchanged); warm amber spill from the shelves on the back of the counter top.
- Provenance: img/worlds/casino-bar.provenance.json (models, prompt summaries, source and runtime sizes and SHA-256, processing).
- Helpers: Grok 4.7 critique of the first render, 8 points: 5 accepted or partly (warmer light on the bartender, his shadow on the shelves, amber spill on the counter, warmer globes, bartender scale .45 to .48), 3 rejected (onyx panels repeat: they differ; flat plate camera: intended frontal elevation; old counter and candles: WORLD-005 design, out of scope). Codex not used (no laptop run approved in this thread).
- Tests: Node 91/91 (new tests/casino-bar.test.mjs: photo replaces the modelled bar only once shown, fallback without the image, pendant anchors unchanged, walk track matches all 151 frames and never jumps); test_offline 4/4 (now fetches the back bar WebP); test_cinematic_table 20/21, the miss is test_dealer_peek_reveals_in_place (hole card x 0.690 vs 0.638), which passed 1 of 2 alone here and failed 1 of 3 on unchanged main 2140ab8 (timing on the software renderer). Held-frame renders checked by eye at phone (390x844) and laptop sizes in cloud Chromium with no console errors. Not run: WebKit, physical iPhone (video autoplay on iOS needs Justin's check).

2026-12-19T13:20Z — BAR-001 published (Claude). Auto mode blocked the gh-pages push twice; Justin chose Publish now on the decision card (13:16Z). PR #83 merged as f5697a6 with all 45 CI jobs passing. gh-pages 833bda3 overlays index.html, table-scene.js, casino-room.js, sw.js, the back bar WebP, bartender MP4, provenance and status/log from main; runtime blobs match main. Pages run 50492011556 succeeded; live build b901971f9520. Public bytes not fetched (proxy blocks github.io). Claim released.

## 2026-12-19T13:45Z — HD-003 merged with BAR-001 main

Claude, branch claude/project-thread-wtx9g1. Justin said "Push live" (13:23Z). Main had moved to 9a7bc2f (BAR-001 casino bar and bartender). Merged main into the branch: index.html restamped (build e2ec5e38fd1e, stamp idempotent), sw.js cache qc21-shell-v20-hd3 with both vendor bundles and the back bar image, status/log sections kept from both. The bar's rendering goes through the same draw() path, so ambient occlusion covers it. Tests in cloud Chromium on the merge: Node 91/91, test_offline plus test_cinematic_table 25/25.

## 2026-12-19T14:40Z — HD-003 published

Claude. Justin said "Push live" (13:23Z). PR #82 merged as b65a42f (merge of a206253). CI on a206253: all jobs passed except Save reliability (chromium) test_webgl_chat (30.16 != 104.40, same as main; commented). gh-pages b3c489b checks out index.html, sw.js, table-scene.js, vendor/qc21-post.js, vendor/qc21-trees.js, vendor/ez-tree-LICENSE.txt and the status/log from main; runtime blobs verified equal to main. Pages run 50499377692 succeeded. Live build e2ec5e38fd1e. Public bytes not fetched (proxy blocks github.io).

## 2026-12-19T15:55Z — HD-004 built (Claude)

Branch claude/project-thread-wtx9g1 from main 23389ac, build 24309750cf08. Justin asked (14:36Z) "What other vast improvements can you make to the graphics?"; I listed four measured gaps (256 px procedural felt/leather/wood, grey-gradient reflections outside the Casino, no glow, only the front of three backdrops sharpened) and he said "Let's do all of it" (14:57Z).
- Table materials: img/materials/table/ holds 14 WebP maps (about 1.97 MB) from Poly Haven CC0 scans: caban (baize and the pattern felts), velour_velvet, rough_linen, scuba_suede, leather_white, wood_table_001. Albedo is greyscale (tinted by the player's chosen colour), plus OpenGL normal maps and roughness for leather and wood. Sources, sizes and SHA-256 in sources.json. fabric() draws the scan into the 1024 canvas instead of noise; marble keeps its procedural look. Maps load lazily and the old look stays until they decode.
- Reflections: the stationary-room cube probe now runs in every world and captures the panorama sky (globe moved to the probe, phone perspective squeeze off via backdropProbe), refreshed when the world, panorama, front plate or a scanned surface loads.
- Glow: vendor/qc21-post.js rebuilt with three r170 UnrealBloomPass (MIT). Only materials marked with emits() (beauty alpha above 1) and warm bright panorama pixels feed the bloom, so felt and cards do not bloom. It runs inside the HD-003 post chain, so only where ambient occlusion runs (named GPU, not software); QC21Scene.bloom reports and switches it.
- Backdrops: img/worlds/{grove,abyss,volcanic}-hd.webp, 3548x1774. The side and back strip was upscaled 2x with Real-ESRGAN realesr-animevideov3 (BSD-3; x4plus took about 2 h per strip), feathered over a Lanczos 2x and gain-matched (means within 0.3 levels). Failed loads fall back to the original PNG. Provenance in img/worlds/backdrop-hd.provenance.json.
- sw.js cache qc21-shell-v21-hd4 and the stamp fingerprints include all 17 new files; test_offline fetches them. The panorama test routes grove-hd.webp to 404 so it still checks the original compass image through the fallback (assertions unchanged).
- Speed in cloud Chromium SwiftShader, Grove 390x844, 15 s: main 277.8 ms/frame plain, 340.9 with AO; this branch 288.5 plain, 365.9 AO, 375 AO+bloom. Extra GPU memory estimated about 34 MB table maps and about 25 MB more for the 2x panorama.
- Tests: Node 91/91; test_offline 4/4; test_cinematic_table 24/25 with the panorama test failing on the new 2x image, fixed and 1/1 alone. Renders checked by eye: Casino felt close-up, Grove wood rail, custom velvet/suede and hex/wood looks, glow in Lodge, Volcanic, Casino and Grove with AO forced on. Not run: WebKit, physical iPhone frame rates.

## 2026-12-19T16:40Z — HD-004 published (Claude)

PR #86 merged as 14522a6. CI: all jobs passed; WebKit (core) failed once on test_daily test_broke_midnight_streak_reconnect_and_friends (Stand button not visible within 30 s; passes in cloud Chromium on the branch, on main, and with AO forced on) and passed on its one re-run. Auto mode blocked the gh-pages push twice; Justin chose Publish now on the decision card (16:34Z). gh-pages 0c3c164 checks out index.html, sw.js, table-scene.js, vendor/qc21-post.js, img/materials/table/, img/worlds/{grove,abyss,volcanic}-hd.webp, backdrop-hd.provenance.json and the status/log from main; runtime blobs verified equal to main. Pages run 50511829459 succeeded. Live build 24309750cf08. Public bytes not fetched (proxy blocks github.io).

## 2026-12-19T17:00Z — HD-005 world chips and Ocean table fix (Claude)

Justin: "I want the default chips for each world to match the world style" (16:41Z). Found the presets used Gilded for Grove, Volcanic and Lodge and Ceramic for Ocean. Added four drawn collections in chip-art.js (grove, tide, ember, lodge; palettes plus worldInlay art), select options and CSS in index.html, 3D roughness/metalness in table-scene.js finishChip, presets switched, and a one-time migration in studioNormalize (worldChips flag) that moves looks still on the old world default. While checking renders found the Ocean table black since HD-004 in software GL: the seabed floor's bump map made a NaN normal inside the reflection probe capture; bisected to scenery child 0 and to bumpMap (removing it restored brightness 7.7 -> 29.9 in the test crop). Fixed with a NaN-safe guard appended to THREE.ShaderChunk.normal_fragment_maps at mount. Build f852d3935c77 (stamp idempotent). Tests: Node 91/91, test_club + test_offline 7/7 in Chromium; six-world phone renders checked. Not run: WebKit, iPhone. Next: PR, CI, merge, publish.

## 2026-12-19T17:50Z — iPhone simulator startup failure (Claude)

Justin asked (17:14Z) to find and fix the intermittent build-and-launch failure. Branch claude/project-thread-wtx9g1 (PR 88). Of the last 40 ios.yml runs, 10 failed: launch-step OCR never found Take a seat (spinner then "Frame load interrupted", or the table without home), or the UI test could not find Menu after Take a seat.

Evidence: commit 426d244 added a DEBUG-only page diagnostic script (start, errors, resource failures, home.hidden changes, state every second) and server logging. Failing run 50516696859: the app loaded at 17:26:13, the server closed a connection with no request at 15 s, the page started only at 17:26:57 (44 s; 5 s in passing run 50516694733); showHome ran 2.6 s after start. The UI test then failed because Menu did not appear within 10 s of Take a seat; in the passing run the same wait took about 28 s, with accessibility queries blocking while the 3D table loaded. Earlier run 50514156391 ended in "Frame load interrupted"; 50511974527 showed the 2D table with no home for 90 s; docs/native-launch-followup.md recorded the same 15 s cut on Dec 13.

Change: GameServer.swift closes only connections that send no complete request within 90 s (was: every connection at 15 s, including ones mid-response) and logs requests that arrive more than 10 s after their connection opened. QueenCity21UITests waits 60 s for Menu and 30 s for the $25 chip; no assertion removed. Swift not compiled here (no toolchain); CI builds it. Next: repeated simulator runs, then merge and publish HD-005.

## 2026-12-19T17:55Z — iPhone startup: chip artwork exception (Claude)

Simulator run 50518093856 on a559492 failed the launch step with the table up and no home screen. The page log showed an exception from CanvasRenderingContext2D.createPattern in chip-art.js grain(), called through QCChipArt.apply from the startup applyLook(), before showHome. WebKit throws there when it cannot back a canvas (memory pressure on a busy simulator). Fix: grain() skips the texture when createPattern throws or returns null; the startup applyLook() is wrapped so a look failure is logged and the home screen still opens. Chromium check with createPattern forced to throw: before the fix home stayed hidden with "The object is in an invalid state."; after, home shows with no page error. Node 91/91. Build 07a573346e05 (stamp idempotent). Branch claude/project-thread-wtx9g1 (PR 88).

## 2026-12-19T18:00Z — iPhone UI test: Settings wait (Claude)

Run 50519078948 on 9635765: launch passed (home shown); the server logged a request that arrived 10 s after its connection opened, which the old 15 s cut would have come close to dropping. The UI test passed the new 60 s Menu wait (the page was blocked about 30 s after Take a seat) but failed waiting 10 s for Settings after tapping Menu, while the first 3D world was still loading. The sheet-button wait in QueenCity21UITests is now 30 s; no assertion removed.

## 2026-12-19T18:15Z — iPhone UI test: longer Menu wait after the first 3D table (Claude)

Seven simulator runs on the fixes (9635765 x4, de8e590 x3): the app launched and showed the home screen in all seven, with no page errors. Five passed the whole job. The two failures were both in the UI test after Take a seat, while the first 3D table loaded with software rendering: 50519078948 (10 s Settings wait, fixed in de8e590) and 50520357894 on de8e590, where the page log shows the web process gave no update for over 60 s after the tap and the accessibility tree was empty, so the 60 s Menu wait ran out. The Menu wait is now 180 s; no assertion removed. Real iPhones render with the GPU and were not measured here.

## 2026-12-19T18:35Z — iPhone UI test: tap and heartbeat logging (Claude)

Run 50521956070 on c58b2d6 failed again after Take a seat, now after the 180 s Menu wait, so this is not a slow 3D load. The page log shows the home screen up and the game in betting 2.5 s before the tap, then nothing for over three minutes, with no navigation error and no web process termination. Either the tap never reached the page (state unchanged, so nothing logged) or the page hung inside the seat handler. The DEBUG-only page log now records every pointerdown and click with its target and a heartbeat every 15 s, so the next failure says which. The same page log also caught the chip grain error on de8e590 run 50520332731 ("Table look could not be applied ... InvalidStateError"), and the home screen opened anyway, confirming that fix on the simulator.

## 2026-12-19T18:55Z — HD-005 ready to merge (Claude)

All three simulator runs on c6cce76 passed, and every PR 88 CI job passed there (Chips chromium classic desktop failed once with 6 control-clipped measurements and passed on its one re-run; the only change since its previous pass was the DEBUG Swift log and this file). Across 13 simulator runs on the startup fixes the home screen opened every time; 11 passed the whole job and 2 found no Menu after Take a seat. That remaining failure is open: the new tap/heartbeat log will show whether the tap is lost or the page hangs the next time it happens.

## 2026-12-19T19:05Z — HD-005 published (Claude)

Justin chose Publish now on the decision card (18:59Z) after auto mode blocked the gh-pages push. PR #88 merged as 91c4bc4; gh-pages bc830fa overlays index.html, chip-art.js, table-scene.js and the status/log from main, with those blobs and sw.js matching main. Pages run 50526938307 succeeded. Live build 07a573346e05. Public bytes not fetched (proxy blocks github.io). iOS changes ship with the next app build. Open: the intermittent "no Menu after Take a seat" simulator failure (2 of 13 runs).

## 2026-12-19T19:40Z — JOKES-001 built by Claude

Justin asked for more Exploding Kittens style sayings, approved all 33 proposed dealer lines and asked for funnier multiplayer chat lines. Branch claude/project-thread-wtx9g1 from main c0c6801, build aa675fa75cbb.

Recorded the 33 lines once per dealer with ElevenLabs eleven_v4 (premade Jessica cgSgspJ2msm6clMCkdW9 and Roger CwhRBWXzGAHq8TQ4Fs17, about 1,117 credits each), cut them at the silences between lines, confirmed every cut against an ElevenLabs Scribe word-timed transcript (all 33 texts matched, starts within 0.35 s), raised the gain 3 dB to match the reaction clips, and packed each voice as snd/<voice>-jokes-v1.mp3 (24 kHz mono 64 kbps, about 1 MB) with jokeCues in index.html. dealerCall plays a joke cue from that file; extraTrack loads it on first use. New lines join existing rotations (callBust, callResult, sessionLine streak/double/split keys, natural, player bust, shuffle, insurance). Losing by exactly one point now uses a banter turn (room.test.cjs expectation updated, and the 'coldB'/'backB' second rotation is now the new joke). Chat: 24 new quick replies, 6 per mood. sw.js precaches both files (cache v22-jokes); stamp_build fingerprints them; test_sound excludes them from the effects count like the reaction files.

Tests in cloud Chromium: Node 91/91; test_sound 3/3; test_table_chat 1 ran, 3 skipped (need WebGL); test_offline 4/4; a decode check of all 66 joke cues (peak 0.05-0.99 inside, under 0.02 for 300 ms after). Not run: WebKit, physical iPhone listening.

## 2026-12-19T19:45Z — JOKES-001 published by Claude

PR #90 merged as e4bac4e with every CI job green. Auto mode blocked the gh-pages push twice; Justin chose Publish now on the decision card (19:39Z). gh-pages 209d027 overlays index.html, sw.js, both jokes recordings and the status/log from main (blobs match main; all sw.js precache paths present). Pages run 50531034679 succeeded. Live build aa675fa75cbb. Public bytes not fetched (proxy blocks github.io). Claim released.

## 2026-12-19T20:05Z — Claude: Skyship Deck world planned (SKY-001/SKY-002)

Justin asked for five immersive 3D world ideas (19:47Z): Midnight Express, Skyship Deck, Neon Rooftop, Haunted Manor, Tiny Table. He chose Skyship Deck (19:48Z) and asked for a perfect plan. Plan doc: https://claude.ai/artifact/6zSn86icJsb6S1e7kM1FzT. Read before planning: buildWorld() in table-scene.js (worlds hard-coded by index in about 50 places), STUDIO_WORLDS in index.html, journey.js WORLD_IDS (goal is 3 worlds, unaffected). Tools checked: ElevenLabs offers looping Sound Effects v3, and its usage page needs a connector reconnect; Perplexity has 23,154 seat credits left, renewing Dec 21; api.polyhaven.com is blocked by the proxy (dl.polyhaven.org works). No code changed. Next: step 1 look check (three sky panoramas plus a deck concept).

## 2026-12-19T20:50Z — SKY-001 Skyship Deck world built by Claude

Branch claude/project-thread-wtx9g1 from main d3ff0a0, build 6f44b3d695ff. Justin chose Skyship Deck and the golden-hour sky (card 19:56Z). New world index 6 (last, so saved worlds keep their index).

Files: skyship-deck.js (new module, window.QC21Skyship.build), table-scene.js (world list, oval table outline and roll rail, compass-rose felt and flank art, lighting profile, skyshipMaterials, per-world fog, buildWorld branch, HD panorama list, cloud-sea shader branch, title), index.html (script tag, STUDIO_WORLDS preset, STUDIO_ENUM, WORLD_CHIPS, "Brass compass" chips, ambience table and events, recorded wind loop), chip-art.js ('skyship' collection), journey.js (WORLD_IDS), sw.js (cache v23-skyship), scripts/stamp_build.py, iOS project (skyship-deck.js in Copy Web Game), img/worlds/skyship{.png,-hd.webp,-front.webp,-preview.webp}, img/materials/wood_planks_* (Poly Haven CC0 by Amal Kumar, verified on polyhaven.com; recorded in outdoor-sources.json), snd/skyship-wind-v1.mp3, tests (table-forms, room, test_offline, test_sound).

Art: GPT Image 2.6 Sunburst panorama (1774x887), Real-ESRGAN animevideov3 2x for the HD copy and x4plus for the front plate, both gain-corrected (mean RGB within 0.4). Sound: ElevenLabs Sound Effects v3, loop on, 24 s, two takes (80 credits); picked the take with the smaller start/end level step (0.4 dB) and darker spectrum, raised 11 dB with a limiter (-29.5 LUFS, -3.7 dBTP), stored as 30 s (one period plus 6 s) and looped from 3 s to 27 s so MP3 padding never lands in the loop; decoded file is exactly periodic.

Fixes found while building: (1) the 4x front backdrop plate was a transparent object, so it was depth-tested over any scenery farther than its 60.8 radius (the Skyship bow rail vanished). It now draws in the opaque pass after the globe, like the globe; other worlds' scenery sits inside that radius, so they are unchanged. (2) The Tables & Worlds preview never runs world motions, which left the clouds, birds and distant airship at the origin on top of the table; the module now places every moving piece once at build time. (3) The bow was moved in (deck 57 instead of 82 units long) and its bulwark opens to a toe rail ahead of the table, so the normal seated view looks over the brass rail onto the cloud sea.

Tests (cloud Chromium): Node 91/91 (room.test.cjs now expects Skyship's extra wind loop source and checks its loop window); test_offline + test_sound 7/7; test_cinematic_table 21/21; renders at 390x844, 820x1180 and 1440x900 before and during a dealt hand, a seven-direction look-around and the Maker preview checked by eye; motion check (propellers, bunting, clouds, lanterns change between frames 3 s apart); frame time on a 390x844 software-GL phone: Skyship 246-273 ms, Grove 306, Lodge 300, Casino 300. Not run: WebKit, physical iPhone. Next: PR, CI, merge; publish on Justin's OK; SKY-002 (game reactions, dealer welcome, crew).

## 2026-12-19T21:15Z — SKY-001 tile fix by Claude

PR #93 WebKit (worlds) failed test_each_maker_section_opens_its_options_without_changing_the_game: the seventh world thumbnail did not load because table-scene.css had no `[data-studio-world=skyship]` rule (the grid tile was blank). Added the rule, the test now expects 7 thumbnails, and the 3D World choice card says "Seven places to play" (was Six). Build 40d74663f0b3 (stamp idempotent). Test passes 1/1 in cloud Chromium; tile checked by eye at 390x844. Justin said Publish at 20:58Z; publishing after CI is green.

## 2026-12-19T21:40Z — SKY-001 published by Claude

Justin said "Publish" (20:58Z). PR #93 merged as 38a54bb after all 45 CI jobs passed on d7c6258 (the earlier Save reliability takeover timeout on 47a4ba4 passed on the re-run; commented on the PR). gh-pages 69b5144 overlays the 16 runtime/asset paths plus status/log from main; blobs match main and every sw.js precache path exists. The gh-pages push was not blocked this time. Pages run 50542812991 succeeded. Live build 40d74663f0b3. Public bytes not fetched (proxy blocks github.io). Next: Justin checks on his iPhone; SKY-002.

## 2026-12-19T22:15Z — SKY-003 realistic distant airship and gulls by Claude

Justin (21:46Z): "The blink and birds look fake" (read as the distant blimp and the bird flock; told him that reading). Owner Claude, branch claude/project-thread-wtx9g1 from main 427a08c. Files: skyship-deck.js, table-scene.js, index.html (stamp), status/log. Build ff17491028c2 (stamp idempotent).

Before: the sister ship was a plain ellipsoid with a box under it, large and close above the bow; the birds were flat dark triangle darts. Now: the sister ship uses the same cigar profile as our envelope with canvas gores and hoops, a darker keel and warm sunlit crown, four tapered tail fins, a capsule gondola with 14 lit windows on brass struts, two engine pods with turning three-blade propellers and red/green running lights; it flies nose first, 80% size, about 120 units out so the haze softens it, on a 150 s crossing. The flock is 11 gulls (7 on phones and software GL), each a body, tail and two-jointed wings with black tips built from triangles, animated in the vertex shader (flap then glide, wrist lag, body lift on downstrokes), flying a curved line across the bow with spacing, drift, bob and banking. Skyship camera far plane 230 (was 100 for every world; other worlds unchanged) so the farther ship is not clipped. Heights picked against the panorama's horizon as seen from the seat (looking forward over the bow).

Tests (cloud Chromium): Node 91/91; Tables & Worlds preview checked by eye (nothing stray at the table); seated and look-around views at fixed times checked by eye with before/after crops; phone software-GL frame time 234-250 ms vs 234-238 ms on main (noise). test_cinematic_table + test_offline + test_sound 28/28 OK. Not run: WebKit, physical iPhone. Next: PR, CI, merge; publish on Justin's OK.

## 2026-12-19T22:50Z — SKY-003 published by Claude

Justin said Yes to publishing (22:20Z). PR #95 merged as a236269 after all 45 CI jobs passed on c4ce3ac. gh-pages c43fe56 overlays index.html, skyship-deck.js, table-scene.js and status/log from main; blobs (and sw.js) match main and every sw.js precache path exists. Pages run 50549456577 succeeded. Live build ff17491028c2. Public bytes not fetched (proxy blocks github.io). Next: Justin checks on his iPhone; SKY-002.

## 2026-12-19T23:45Z — TILES-001 cinematic world tiles (Claude)

Justin: "I want the world preview icons to look way cooler" (23:01Z). Replaced all seven img/worlds/*-preview.webp (Tables & Worlds tiles and the home 3D world card) with in-game renders from a per-world cinematic camera (render harness overrides the camera inside draw(); world presets from STUDIO_WORLDS). Camera picks: Casino/Grove/Volcanic/Skyship (9,4.5,15)->(-3,5,-30) fov 50; Ocean (7,5,15)->(-5,8,-30) fov 54 to keep the manta; Astral (5,15,13)->(-6,-10,-31) fov 55 to show the planet below the deck; Lodge (6,9.5,17)->(-1,3,-28) fov 50 to clear the table for the fireplace. 1280x800 WebP q80. table-scene.css: image layer in ::before eases to scale 1.06 on hover/selected, vignette in ::after, gold inner edge when chosen; the element keeps its background image so the thumbnail test still reads it. sw.js cache qc21-shell-v24-tiles so installed copies refresh. Build b44200f470ac. Tests: test_table_studio + test_offline 12/12 (Chromium), Node 91/91. Not run: WebKit, iPhone.

## 2026-12-20T00:15Z — TILES-001 published (Claude)

Justin said Yes (23:28Z). PR #97 merged as 0b4013ff8e5de5b85d28835b6a198b8fcc894119 (45/45 green on deb7a7b; on head 4ca0ef1, a docs-only commit, Original 2D webkit phone-gameplay badge capture, WebKit core journey stale-tab takeover and Save reliability takeover-during-payout timed out once each and passed on one re-run). gh-pages 769d3f5 overlays index.html, sw.js, table-scene.css, img/worlds/{casino,orbital,grove,abyss,volcanic,christmas,skyship}-preview.webp, PROJECT_STATUS.md and docs/WORK_LOG.md from main; blobs match main; all 136 sw.js precache paths exist. Pages run 50558003984 succeeded. Live build b44200f470ac. Public bytes not fetched (proxy blocks github.io).

## 2026-12-20T06:10Z — HAUNT-001 Haunted Manor world built (Claude)

Justin: "Let's build the haunted house world" (05:19Z, idea 4 of the world ideas: candlelit Victorian parlour in a thunderstorm), "I want ghosts. I want it hd and realistic" (05:25Z), "I want the ghosts to float and move" (05:32Z). Branch claude/project-thread-hs6mcb from main 4657cc5. Build 11326a1bb2e9 (stamp idempotent).

New module haunted-manor.js (window.QC21Manor.build, loaded like skyship-deck.js) builds world index 7, 'manor', at the end of the list so saved choices stay valid. Room: procedural oxblood damask wallpaper with ceiling grime, dado panels, cornice and beams; gothic stone window with leaded glass (diamond cames, rain beads and running drops in a shader) onto a graveyard garden plane with ground mist, a lightning bolt and a rain sheet; velvet curtains that breathe (vertex shader) with moth holes; candles with flicker motion, candelabras, two consoles, tall floor candelabras, glow cards placed at flame world positions, an eight-candle crystal chandelier that sways; three portraits (lady, gentleman, girl with a doll) whose eyes follow the camera through an eye atlas; grand piano with instanced keys (playPiano hook), grandfather clock stopped at 11:47 with a swinging pendulum; a hall beyond the doorway with a cold sconce; cobwebs and floor mist. Five photographic ghosts as additive planes with a hem ripple and shimmer shader, hover bob, sway and lean, each on its own path and period: a lady in the garden and again across the hall, a butler, a girl by the piano, a hooded wraith high behind the dealer; a face at the glass after every fourth lightning strike. Lightning on a repeatable schedule drives a storm light and a qc21-thunder event. Hooks gutter(at) and playPiano(at) exist but are not wired to the game yet (HAUNT-002).

Renderer (table-scene.js): serpentine table outline, mahogany frame with gilt bead and four cabriole legs on ball-and-claw feet, rail inlays and felt art (skeleton key under a gothic arch, candles, crescent moon, bats), title HAUNTED MANOR, warm lighting profile, rose rug, three flickering point lights at the module's anchors, camera far 130, scanned dark wood, stone and a velvet sheen material. chip-art.js: 'manor' Candlelit bone collection (quatrefoil, two candle flames, rivet ring), the world's default chips. index.html: Tables & Worlds entry and preset, "Eight places", soundscape with the recorded storm loop (loop 3-27 s of a 30 s file) and thunder timed to each strike (near strikes 0.35 s, far 1.2-2.6 s, low-passed), clock chimes, door creak, chimney wind; listener cleanup on leaving the world. journey.js, table-scene.css (tile art), sw.js (cache qc21-shell-v25-manor, all new assets precached), stamp_build.py, iOS project resource.

Assets: GPT Image 2.6 Sunburst (via Perplexity, incognito, public prompts only) for the three portraits, eye atlas, garden panorama and five ghosts (all accepted after visual checks: dark edges for additive blending, faces, hands); garden upscaled 4x with Real-ESRGAN x4plus, tone-matched with a 10 px blurred gain map and served at 3548x1774 (708 KB). ElevenLabs Sound Effects v3 for the storm loop (crossfaded seamless 24 s, -31.5 LUFS) and thunder (8 s, -22.1 LUFS), about 63 credits. Poly Haven CC0 scans reused from earlier releases. Preview tile is an in-game render (window face, portraits, hall ghost).

Fixes found while building: the title, font and chip-rim arrays had seven entries (3D fell back to 2D until the eighth was added); halos first appeared over the felt because they used local coordinates; table feet lowered to reach the floor test; piano plate rotation sign; a white streak at the doorway from a degenerate arch triangulation.

Tests (cloud Chromium with the WebKit-to-Chromium shim): Node 91/91; test_offline + test_table_studio + test_sound 15/15; test_cinematic_table 20/21 under load, the failing test_dealer_peek_reveals_in_place_and_never_redeals_the_hole_card (known intermittent, seen on unchanged main) passed alone. Phone 390x844 and laptop 1366x768 with a dealt hand, look-around renders of the hall ghost, the girl by the piano, the garden lady and the window face checked by eye. Not run: WebKit, iPhone, real phone frame rate. Next: PR, CI, merge; publish on Justin's OK; then HAUNT-002 game reactions.

## 2026-12-20T06:35Z — HAUNT-001 published (Claude)

Justin said "Go" (06:29Z). PR #99 merged as e1423d6e5aff6b166ba0f2645c5759719c557c25 (45/45 CI green on 6ed2e36). gh-pages 76afac2 overlays index.html, sw.js, table-scene.js, table-scene.css, chip-art.js, journey.js, haunted-manor.js, img/worlds/manor-*.webp (11), snd/manor-storm-v1.mp3, snd/manor-thunder-v1.mp3, PROJECT_STATUS.md and docs/WORK_LOG.md from main; blobs match main; all sw.js precache paths exist. Pages run 50591379841 succeeded. Live build 11326a1bb2e9. Public bytes not fetched (proxy blocks github.io).

## 2026-12-20T16:40Z — HAUNT-003 Haunted Manor rain and room built (Claude)

Justin: "The rain isn't realistic. Looking behind me, there isn't really anything I can see. Do a full design review with multiple AI agents" (15:03Z). Review (Codex Astra 6.3, Grok 4.7, GPT-6.3 Astra, Gemini 4 Neon; 62 findings: 51 accepted, 6 partly, 3 rejected, 2 deferred): https://claude.ai/artifact/N5MYGngQVtAwtoTgAd4DAF. Justin said "Build it" (15:30Z) for the whole plan. Branch claude/project-thread-b2hgae from main 6341827. Files: haunted-manor.js, index.html (stamp), tests/manor-room.test.mjs (new), status/log. No new asset files, sw.js unchanged. Build 368f66bfdb34.

Bugs fixed (all three reproduced on main by the new Node test, which fails 3/3 on main's module and passes 3/3 on the branch):
- Wall-run trim (dado, skirting, panels, picture rail, cornice) was built on the outside of the walls because the run normals pointed outward; 68 pieces sat outside the room and the front wall had no run at all. Normals flipped, front and chimney-breast runs added.
- Ghost materials were made with Material.clone(), which does not copy onBeforeCompile or customProgramCacheKey (three r170), so every ghost on screen had lost its ripple and shimmer shader. ghostCopy() re-attaches both.
- The dark bank under the garden picture sat at the same depth as the picture and z-fought it, blacking out the lower garden and a band at the right of the window. Moved under and behind the picture.

Rain: two fine rain sheets at different depths with slant from the wind, gaps that fill as the rain swells, and a faint spray veil; 380 instanced near streaks (230 on phones) that fall at their own speeds and shift against the sheets as the camera moves; everything is dim by default and flares silver with lightning, brightest on the side the bolt struck (three bolt shapes, placed per strike); slow swells and sudden gusts drive the amount, the slant, the curtains and the tree. Glass: small stick-slip drops at two scales that run, pause and leave bead trails, each a lens that shows a flipped view of the garden with a dark rim and a pin candle glint; static beads that come and go; condensation thicker at the bottom and wiped along trails; lightning throws a window-shaped pool of light on the floor. Outside: an old tree crossing the top of the glass and a row of headstones and railings as silhouettes lit by lightning; a wet stone ledge with sill splashes.

Behind the player (front wall): a papered chimney breast with an arched firebox, stone surround, mahogany mantel with a bracket clock, candelabra and vases; a fire of crossed flame cards over coals and three logs with its own flickering light; an overmantel mirror whose old silvering shows a dim reflection of the storm window and the chandelier, where the lady ghost appears for about 9 s every 71 s; tall bookcases either side (books in one instanced draw, gaps and flat stacks) with a library ladder. Brass candle sconces with wall wash on both side walls.

Cost (cloud Chromium, software GL, median frame while orbiting, two runs each): seated view 733-810 ms on main vs 757-858 ms on the branch (about +4%); looking behind 411-421 ms vs 526-601 ms (about +35%, the empty wall is now furnished). Draw calls from the side view 93 to 107 (phone) and 318 to 349 (laptop). Real phone frame rate not measured.

Tests (cloud Chromium with the WebKit-to-Chromium shim): Node 94/94 (new manor-room test 3/3); test_offline + test_table_studio + test_sound 15/15; test_cinematic_table 21/21. Phone and laptop before/after renders (seated, window close-up, behind, behind looking up, left, right) checked by eye. Not run: WebKit, iPhone. Not published: waiting for Justin's OK after the pictures. Next: PR, CI, merge; publish on Justin's OK.

## 2026-12-20T17:20Z — HAUNT-003 published (Claude)

Justin said "Go" (16:30Z). PR #101 merged as 41fd16b474fa240adf8b22d821ca74997c1ce4d7. CI on f491006: every job passed; WebKit (shared) failed test_no_coach_hints_at_a_shared_table once (0 not greater than 0, the known shared-table turn race also seen before this change on Dec 19) and passed on its one re-run. gh-pages 6034a4c overlays index.html and haunted-manor.js from main; both blobs match main, and sw.js and table-scene.js already match main (no new assets). Pages run 50654037622 succeeded. Live build 368f66bfdb34. Public bytes not fetched (proxy blocks github.io). Claim released. Next: Justin checks the manor on his iPhone (rain, window drops, turning around to the fireplace wall); HAUNT-002 game reactions.

## 2026-12-20T18:05Z — HAUNT-004 manor rain direction, moving candlelight, live mirror, more ghosts (Claude)

Justin (17:06Z): "Rain is traveling the wrong direction on the window pane." (17:07Z, iPhone screenshot of the side-wall sconces): "Light shadows should move. The reflection in the mirror isn't good. I want more ghosts". Owner Claude, branch claude/haunt-rain-dir-1797786383 from main de10177. Files: haunted-manor.js, table-scene.js (manor lamps sway), index.html stamp, tests/manor-room.test.mjs, status/log. Build 759252616585.

- Rain on the glass: the run curve had a wobble term that moved drops back up the pane about a third of the time; now a stick-slip descent that only goes down. The far rain sheets leaned against the wind (sign flipped) and now lean the same way as the near streaks.
- Light: the side-wall sconce wash was a painted disc; now a shader pool that breathes with the candle rhythm, drifts as the flame sways, and the cup and arm throw a fan of shadow down the paper that swings the other way. Glow halos turn to face the viewer (side-wall ones were seen edge-on) and flicker. The fire light and the three candle point lights move with their flames, so shading in the room shifts. (No new shadow-casting lights: cube shadow maps cost too much on phones.)
- Mirror: was a painted canvas using ctx.filter blur, which iPhone Safari ignores. First tried a one-time cube capture with box projection: rejected after rendering (the far window filled the glass at about 25 texels, blurry and smeared). Now a live planar mirror (three.js Reflector method with an oblique near plane): when the glass is on screen the room is drawn again from the reflected viewpoint into a 640 px (384 on phones) target, at most every 30 ms (70 ms on phones), with local clipping off so the far wall is not cut away. Old-glass softness, foxing and edge darkening in the shader. Cards are face down in the reflection as in the room.
- Life size (Justin 17:43Z: "Make sure the ghosts are life like in size"): the walking ghosts were about half size, because each figure fills only about 73% of its picture. Now scaled to the card table (felt about 0.9 m up, about 5.5 units a metre): lady card 12.4 units (1.65 m figure), butler 13.4 (1.78 m), girl 9.1 (1.2 m), feet at the floor; wraiths 8-9. The hall ceiling is raised from 9 to 12 units so the hall figures fit. Garden figures use the same scale, not checked against the painted gravestones.
- Ghosts: six more in the room (butler down the left wall, lady down the right wall, girl along the bookcases behind the player, a wraith rising from the hearth rug, and on non-phones a wraith over the table and the butler in the garden), all turned to face the viewer; ghosts are exempt from the room cutaway so a side-wall figure does not vanish as the view turns. Three figures (lady, butler, girl) stand across the room but are drawn only in the mirror reflection (replacing the single flat lady on the glass).

Tests (cloud Chromium, software GL): Node 98/98, test_offline + test_table_studio + test_sound 15/15 (before the size change, which only resizes cards) (manor-room adds 4 checks: drops only run downward, far rain slant matches, ghosts appear on both side walls and behind the player, mirror is live and no ctx.filter; the new checks fail on main). Renders checked by eye: laptop mirror with the lady and butler in the reflection, side-wall ghosts, sconce walls; phone seated, behind, mirror, both walls. Frame time (median, software GL): seated about unchanged (phone 829 vs 833 ms, laptop 975 vs 891), looking behind with the mirror on screen +13% phone, +27% laptop. Pictures in project files qc21-haunt004. Not run: WebKit, iPhone. Next: PR, CI, merge, publish (standing approval for requested game updates).

## 2026-12-20T18:20Z — HAUNT-004 published (Claude)

Justin said "Push live when completed" (17:43Z). PR #103 merged as d389ddd8727fcbd4812b1d26475bd5f7c14c8ee8 with every CI job passing on 2071905, no re-runs. gh-pages 3011c6ea8c3d733c3c8634a8f9d446162cfb25e6 overlays index.html, haunted-manor.js, table-scene.js, PROJECT_STATUS.md and docs/WORK_LOG.md from main; the three runtime blobs match main and sw.js is unchanged. Pages run 50661569714 succeeded. Live build 759252616585. Public bytes not fetched (proxy blocks github.io). Not run: physical iPhone. Next: Justin checks the manor on his iPhone; HAUNT-002 game reactions (candles gutter on a dealer bust, piano on a win streak).

## 2026-12-20T23:50Z — WEEKLY-001 weekly challenge and weekly friends ranking (Claude)

Justin picked "Weekly challenges" as the next rewards release (decision card, 22:50Z), the second item of the Dec 18 rewards plan. Owner Claude, branch claude/project-thread-7r5fef from main e7af413, build d95f354b4481. Not merged, Worker not deployed, not published.

- Week: Monday to Sunday, keyed by the local date string (the same day strings the Daily Challenge uses), so page and Worker agree. daily.js gains weekOf, validWeek, weekDays, GOALS, goalFor, roundCredit, runStep, dailyCredit and weekScore; the Worker imports them as it already does for replay.
- Goal: one per week from a rotation of eight (epoch Monday 2026-01-05; week of Dec 21 is "Finish 4 Daily Challenges", Dec 28 "Win 3 doubled hands"). Round goals are counted as each round is booked (P.train.wkly, round ids kept so a round counts once); Daily goals are read from finished challenges dated in the week. A completed goal sets done, adds to won, and the Club pays 250 points through a new "weekly" counter (new highs only). Toast "Weekly goal done: …", kept in front of a Club level-up message that may follow. New badge Goal getter. A clock moving back across Monday does not reopen a week.
- Ranking: sum of a player's best five Daily Challenge results of the week (chips minus $1,000). Weekly durable object (SQLite, migration v3) holds one row per player and day, copied from each verified /daily/score; a day already on a daily board before the weekly board existed is copied on read (closed days once, open days on each read in case a live copy failed). GET /weekly/board takes this week or last week, the daily id and friend codes; returns top ten, me and friends (name, total, days), never ids. Friend codes are the Daily ones.
- Home: Weekly challenge button under Daily Challenge (on short landscape screens the two share a row without icons so Training room and Player Journey stay on screen). Weekly sheet: goal with progress bar and reward, weekly total, rank, Play today's Daily Challenge, friends with Add a friend, top ten, last week's goal result.
- Review: Gemini 4 Neon (Perplexity) on the diff: 7 findings. Fixed 5: weekly total computed from chips, open days re-copied instead of marked filled, latest name by day, dailyCredit guards a bad week, no backward week roll, weekly refresh requests coalesced. Rejected 2: "daily goals never trigger" (recordDaily runs before the weekly check in recordRound; test_weekly proves the toast and payment) and "start-up award not saved" (start-up calls save(true) right after).

Tests (cloud Chromium): Node 100/100 (new daily.test.cjs week and goal checks); test_weekly 2/2 (round goal pays once and survives reload; Daily goal, sheet, best-five total, new week and last-week line); test_daily 8/8; test_club 3/3; test_home_lounge 1/1 at five sizes; Worker (wrangler dev) daily 2/2, weekly 2/2, api 7/7; wrangler deploy --dry-run bundles with the WEEKLY binding. Screens checked: home at 390x844, 320x568, 844x390; Weekly sheet at 390x844 with a mocked board. Not run: WebKit, iPhone, live Worker. Next: PR, CI, Justin's OK, Worker deploy from the laptop (wrangler deploy, migration v3), then gh-pages overlay of index.html, daily.js, club.js and status/log.


Update 23:40Z: PR #105 CI, WebKit (shared): the Worker test run (`npm test`, all files in one minute) hit 429 in daily.test.js because the new weekly test's board reads shared the Daily per-address limit (30 a minute). Weekly reads now count under their own key on the same binding, and the weekly test drops one repeat submission. Full `npm test` 11/11 under wrangler dev.

Update 23:45Z: WebKit (core) failed test_round_goal_pays_club_points_once when the dealt hand offered EZ Bust (phase ez), which the test loop did not answer. The loop now declines it (#ezNo), as test_coach_shared does. No game change.

## 2026-12-21T14:20Z — WEEKLY-001 published (Claude)

Justin chose "Make it live after CI" (decision card 02:42Z) and replied "Deploy it" (14:02Z). PR #105 merged as 3321119d37dd2fb0597a498e55126db9692efbb7. CI on head 7b719a6: every job passed except Save reliability (chromium) test_webgl_chat (camera reset span 30.16 != 104.40), which also fails on main 6341827, 4657cc5 and a236269; Original 2D (chromium, wide) passed on a re-run after a browser-install 403. Fixes during CI: Worker weekly reads use their own rate-limit key (200f63c); test_weekly declines an EZ Bust offer (7b719a6).

Worker deployed from Justin's laptop at main 3321119 (`npx wrangler deploy`): version 44e606ec-7a90-4181-b489-b92c27e6a47c, 100% of traffic, bindings TABLES, MAILBOXES, HANDS, DAILY, WEEKLY; replaces b6f9d30f. Local Worker tests 11/11 on the laptop before the deploy. Live: GET / 200, POST /session 200, GET /weekly/board?week=2026-12-21 200 with a token (`of:0`, empty), 401 without. No score submitted; a real score reaching the live weekly board is untested.

gh-pages 1d08de7 overlays index.html, daily.js, club.js, PROJECT_STATUS.md and docs/WORK_LOG.md from main; the three runtime blobs match main and sw.js is unchanged (no new files). Pages run 50817512799 succeeded. Live build d95f354b4481. Public bytes not fetched (proxy blocks github.io). Next: Justin checks the Weekly challenge on his iPhone.


## 2026-12-22T15:36Z — Faster loading, update 1 (LOAD-001)

**Owner:** Claude\
**Branch:** `claude/project-thread-0yg85v` from main `cc1cad3`\
**Build:** `0fc6cefa36fa` (stamp idempotent)

Justin asked for vast improvements in loading speed (2026-12-22T02:58Z) and approved building and publishing two updates once tests pass (14:34Z).

What was wrong: the 3D table painted nothing while the home screen showed, so the first frame after Take a seat built every shader program and uploaded every texture at once. A world change did the same.

What changed:
- `vendor/three.module.min.js`: one hook, `renderer.qc21Hold`, noted in the file header. When it is set, `setProgram` asks before building or using a program and `renderBufferDirect` skips that draw. Unset, three.js behaves as released.
- `table-scene.js`: `prepare()` rehearses a frame without drawing or clearing, in steps of about 10 ms on the home screen and 48 ms at the table, then does one hidden full draw. Order matters: shaders of the reflection capture, textures, the capture, then shaders of the real view. Without `KHR_parallel_shader_compile` (Safari builds one program at a time) each program's link counts against the step. After 20 s at the table it draws regardless. During a world change the old picture stays up with "Getting this world ready…". Stand-in pieces keep the bet, chip and card shaders built while the player is away. `QC21Scene.prepared` and `QC21Scene.timing` are new.
- `index.html`: home picture preloaded at high priority; `loadExtras()` holds voices, sounds and card art until the table is ready, 1.5 s after the first tap, or 9 s at most; bartender clip after about 4 s on screen; the first update check compares the page's own date with a HEAD request instead of downloading the page again; load times in the Settings version line.

Tests completed (cloud Chromium, software WebGL):
- Pictures against main cc1cad3, all eight worlds at 390x720, reduced motion, seated from home and after switching away and back: identical, except Christmas Lodge at a mean difference of 0.002 of 255 (largest 2).
- Shader programs built after the home screen: 0 on sitting down, betting and dealing in the Casino (was all of them).
- Node 100/100. test_load_speed 2/2 (new), test_offline 4/4, test_sound 3/3, test_table_studio 8/8, test_home_lounge 1/1, test_daily 8/8, test_weekly 2/2, test_trilux 2/2, test_training 33/33, test_club 3/3 (one earlier run saw an aborted update check during a reload; passes 2/2 alone since), test_table pending in CI. test_cinematic_table 20/21; the failing dealer peek test is the known intermittent one and passed twice alone.
- test_viewport: 5/6 here against 4/6 on main in the same setup; the remaining one is a 30 s wait with two software-rendered tables at once. The setup wait is now 60 s; assertions are unchanged.

Checked on Justin's Windows laptop (this build on the live site's page, real Intel graphics, ambient occlusion on, cold shader cache): Take a seat 0.04 s (10.6 s before), Haunted Manor 5.8 s with no pause above 0.35 s (12.8 s before, frozen), table ready 7.0 s after launch, both pictures correct.

PR 107 CI on ecd4dd3: every job passed, including WebKit core and shared, Save reliability in both browsers and build-and-launch, except WebKit worlds 30/31. `test_panorama_runs_once_around_the_table_without_mirroring` read a pixel one animation frame after each camera step; a table that is still preparing a late picture now draws a moment later. The test waits for the drawn frame (`stats.frames`); its colour and position assertions are unchanged. Original 2D (webkit, phone-gameplay) was re-run once because installing the browser timed out.

Not run: physical iPhone.

Next: WebKit worlds on the test fix, merge and publish; then LOAD-002.

## 2026-12-22T16:28Z — LOAD-001 published

**Owner:** Claude

PR #107 merged as f67f2dd1b5b35b4bd3f196cad42d7f832420e354; every CI job passed on e603405 (four browser-install timeouts passed on one re-run). gh-pages bbfb55c overlays index.html, table-scene.js, table-scene.css, vendor/three.module.min.js and the status/log from main; those blobs and sw.js match main. Pages run 51109387181 succeeded. Live build 0fc6cefa36fa: the public page, both table-scene files, three.js and sw.js fetched on Justin's laptop match by SHA-256, and Back to your table took 0.04 s there. Next: Justin reads the load times on his iPhone.

The laptop check ran in a background browser pane, which slows timers and does not allow the offline helper, so its launch time is not a measurement of a normal visit.

## 2026-12-22T16:28Z — Faster loading, update 2 (LOAD-002)

**Owner:** Claude\
**Branch:** `claude/project-thread-0yg85v` from main after PR 107\
**Build:** `b7836e7b6f1b` (stamp idempotent)

Second half of the "Build both updates" approval (2026-12-22T14:34Z).

What changed:
- `sw.js`: the game opens from its saved copy at once and brings that copy up to date in the background. A new version replaces the old page only after every code file it names is saved, and each file is checked against the SHA-256 in its address, so half a release can never be opened. Installing saves the page, its code, the typefaces and the portrait home picture; world pictures and sounds are saved the first time they are used. The code list comes from the page, so the helper needs no list or new cache name per release. The cache keeps its name so current players keep the files they already have. Invitation links ask the network first, so a guest meets the host's version. Saved pictures are looked at again only when a newer version has arrived since they were saved.
- `index.html`: import map with content versions for the three `vendor/` modules (written by `scripts/stamp_build.py`); the update check has the helper save the new version before the page reloads into it; on a first visit the page hands the helper the pictures and sounds that arrived before it was running; the helper is checked for updates on every open.
- `img/materials/`: the twelve room maps (floor, stone, dark wood, marble) are WebP at quality 86 instead of JPEG: 1,277,046 bytes instead of 6,152,564. Sources and hashes in `casino-sources.json`.
- Trade-off: a world that was never opened on a device now needs a connection the first time. Before, all eight were downloaded up front.
- Not done: shrinking the game's own code. Measured with terser and esbuild it saves 92 KB of 747 KB compressed (about 0.1 s at 9 Mbps, and only on a first visit or a new version) and would publish code that differs from the tested source.

Measured with a local server and the page's own helper registration (cloud Chromium, 390x844, Casino):
- First visit, 9 s after the table is ready: 6.79 MB in 93 files, was 51.45 MB in 206.
- Opening again: nothing downloaded and the home screen up in 0.9 s, was 3.74 MB and 2.0 s (software renderer, both running at once).
- From the live version d95f354b4481 to this build to a later release: the player keeps the saved pictures, the twelve old JPEGs are removed, the saved copy opens in 0.2 s and the newer version replaces it by itself about 4 s later.

Tests completed (cloud Chromium, software WebGL): Node 100/100; test_offline 6/6 (three new or rewritten: no signal, only what is used is saved, a new version replaces the old one whole); test_load_speed 2/2, test_table_studio 8/8, test_home_lounge 1/1, test_sound 3/3, test_club 3/3, test_daily 8/8, test_weekly 2/2, test_trilux 2/2. Casino and Christmas pictures against main cc1cad3: mean difference 0.02 and 0.05 of 255. test_session_safety 13/13, test_training 33/33, test_shared_rounds 10/10. test_cinematic_table 21/21, four of them (dealer peek, reduced-motion reveal, rest rendering, insurance from Maker) only on a second run alone after failing in a run that shared four cores with other suites.

Not run: WebKit (CI), physical iPhone. Next: PR, CI, merge, publish `index.html`, `sw.js`, `table-scene.js` and the twelve WebP maps together; the old JPEGs stay on `gh-pages` for tabs still running the previous version.

## 2026-12-22T16:57Z — LOAD-002 published

**Owner:** Claude

PR #108 merged as a2a89b664c9d6f2628071e5bb7d50dcc60322778; every CI job passed on ee0bd70 (three browser-install timeouts passed on one re-run). gh-pages df7bd55 overlays index.html, sw.js, table-scene.js, README.md, img/materials (twelve WebP maps, README, sources) and the status/log from main; every runtime file matches main, and the twelve old JPEGs stay for tabs on the previous version. Pages run 51115523709 succeeded. Live build b7836e7b6f1b: the public page, sw.js, all 16 versioned code files and the twelve maps match by SHA-256. Checked in Chrome on Justin's laptop, which had an earlier version saved: the new helper took over, the save was kept, and opening again downloaded nothing (first paint 0.4 s, home screen 0.9 s, 3D table ready 5.5 s in the background). Claim released. Next: Justin reads the load times in Settings on his iPhone; no iPhone timing exists yet.

CI note: the "Install isolated browser" step hit its 5-minute limit in eight jobs today because the Ubuntu package mirror was slow (font packages at under 100 KB/s). The seven on the two merged heads passed on one re-run; the limit is unchanged.
