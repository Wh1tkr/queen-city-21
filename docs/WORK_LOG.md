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


## 2026-12-15T02:35:46Z — WORLD-002 production publication checkpoint

PR #37 merged accepted source fe0137452c1fd5872ef4beb15221dd762d986cbc at 38913600e2b04ce5d167b78b7d7912d68a63b90d. The production overlay installs final build 3a42cdf6afc2: accepted page, renderer, Casino module, offline helper, six actual reviewed Maker preview files and the new city texture/provenance. Only those twelve runtime/asset paths plus this dated status/log are overlaid onto prior production 5343649f2063f316e6dcbddc533f427b8742d833; all other paths, object modes and blob identities remain unchanged. This produces197 files:195 prior paths plus the two city files. Pages completion and exact live-byte/build verification are pending here. Final receipts and current status will be saved on main after verification without a receipt-only production redeployment.

The accepted browser gate is1252 passing checks/34 reviewed PNGs and six actual thumbnails, with scoped capture-to-final-source applicability, complete lifecycle/settlement/recovery and no recorded errors. Known panorama/geometry art limitations remain explicit. No user bankroll or saved game was modified by these isolated test fixtures. Hosted-code/Journey/accounts remain queued, accounts last.
