# Queen City 21 — project status

**Status snapshot:** 2026-12-14T00:02:30Z (UTC)
**Completed release:** SAVE-001 — reliable saves and deliberate input, live\
**Active feature:** WORLD-001 — Grand Casino room, material and lighting implementation\
**Implementation owner:** ChatGPT — WORLD-001\
**Implementation branch:** `codex/world-realism`, based on verified main `c6a35a1`; renderer, casino room module, material assets, visual checks and packaging\
**Last completed release review:** [merged PR #29](https://github.com/Wh1tkr/queen-city-21/pull/29), reviewed commit `9ab7983cafb09bca6810424e2989ac129281231c`; main merge `ee0a92778a25c53782f169f782bb7e7e9a92e9db`
**WORLD-001 implementation claim:** 2026-12-13T22:30:21Z\
**Latest update:** 2026-12-14T00:02:30Z

This is a dated handoff, not an automatic deployment monitor. Refresh remote refs and open pull requests before changing ownership or continuing work. Update this file when the facts change.

## Current priority

### Active WORLD-001 work

The owner requested that work continue and updates be published, then explicitly moved accounts to last and selected photorealistic environments first. The first implementation release is a Grand Casino pilot. The previous source review did not implement or deploy a graphics change.

**Current candidate:** build `f70212767521`, [draft PR #30](https://github.com/Wh1tkr/queen-city-21/pull/30). The room now includes modeled joinery, stone surrounds, a bar, seating, a ceiling and furniture contact shading, with six locally bundled scanned material maps. Desktop framing is lower and wider so the room is visible. A separate portrait camera trial selected pitch 0.53 to show the counter while preserving more playing space than the 0.45 alternative. The accepted geometry reduction preserves the room layout and furniture, reducing actual seated desktop triangles from 354,722 to 222,370 and draw calls from 236 to 224. Desktop, phone and Maker renders were inspected; an initial bottle-label intersection was corrected before acceptance. This is a geometry cost reduction, not a measured hardware frame-rate gain. The other five worlds keep their existing design.

**Publication gate added by the owner:** run the candidate in the browser and check it before pushing it live. `gh-pages` remains on the SAVE-001 release until the interactive walkthrough and candidate validation complete. Current work is a pilot toward more believable environments, not a claim of finished photorealism.

Completed so far: baseline and corrected-candidate WebGL captures at four viewport sizes, Node save/session checks (30 passed), offline dependency check in Chromium, native resource configuration review and idempotent build stamping. An initial candidate rendered lit surfaces black despite clean WebGL error status. A targeted GPU readback traced invalid radiance to direct scene-atlas reflection capture with the floor/support geometry. Six-face cube capture followed by PMREM filtering produced finite results and replaced that path. The discarded black candidate is not approved. Screenshot luminance now guards this failure in the Chromium CI capture step. The interactive cloud browser has WebGL disabled; a complete fallback hand passed there and is not counted as 3D evidence. Final-source real-WebGL interaction/lifecycle/context-recovery checks are running separately in Chromium. Initial candidate session CI passed 13/13 in both WebKit and Chromium. Broader WebKit, native launch, final-source CI and publication remain pending. See [the review record](docs/WORLD_001_REVIEW.md) for evidence and limits.

The active-hand whole-page capture timeout also reproduces on the pre-change baseline. Native WebGL-canvas readback produced valid images with unchanged gameplay; the focused lifecycle smoke now uses that explicitly labeled image path, while fresh full-page viewport captures remain separate. A per-world camera-reset test now compares Grove against its own seated anchor, retaining the original thresholds and all gameplay/reachability assertions. [Session handoff follow-up](docs/session-handoff-followup.md) records the existing double-passive condition plus a newly observed missing-game-instance error; neither is claimed fixed. Three initial shared-game timing errors remain unexplained; a later candidate passed both sit-out cases and failed only the previously recorded coach-note and Ready cash-snapshot assertions. No publication is claimed while final checks are incomplete.

The preceding runtime passed actual mouse wagering/dealing, visible camera controls, left/right/rear views, and a 13-change sequence across every world with unchanged active cards and bankroll. A resource-identity audit explained two bounded cold-to-warm texture allocations and verified disposal of previous rooms' floor textures. Measured returns now warm those resources once and still require exact count equality. The `e739884a764b` walkthrough reached the context-recovery failure described below. Packaging and stamp idempotence also pass for the new `a1724de36e19` source. Earlier `5847f66` CI passed core 37/37, WebKit session 13/13 and native build/launch/wager/Live Activity; Chromium session had one unexplained post-takeover settlement timeout. Its render step was skipped, while the preceding runtime-identical run completed it. No session code or assertions have been changed to hide these results.

**Browser findings before publication:** `e739884a764b` passed actual wager/deal, warmed world returns (44/44 textures), two 2D/3D remounts (42/42), exact active-round reload, split settlement and table clearing at $950, and a stopped idle renderer. It exposed two blockers: the lower Casino camera partly hid the occupied Main amount behind the wallet, and graphics restoration deleted old-context GPU handles. A bounded trace confirmed the restored scene was ready, lit and pixel-identical, but old PMREM targets and later world/destroy cleanup produced GL1282. The candidate now places occupied Casino captions on one visible row and disposes old GPU callbacks during context loss while retaining the reusable CPU scene. Final uninstrumented browser acceptance is pending; these defects are not described as fixed until that passes. Phone orientation and trusted touch remain pending. On preceding `ee9c2234`/`e739`, both session browsers passed13/13 and desktop/phone render CI passed; worlds retained only the three documented baseline failure methods. See [graphics recovery evidence](docs/WORLD_001_RECOVERY.md).

**Latest completed acceptance:** `a1724de36e19` passed uninstrumented context restoration, pixel-identical before/after images, clean post-restoration Grove/Casino changes and destruction/remount, and preservation of bank/phase/look. Its phone run passed the complete focused lifecycle, exact split settlement at $950, landscape/Sideways/portrait restoration, idle rendering and a single trusted touch wager ($1,000 → $975, exactly one $25 Main bet). Source hashes stayed unchanged and all page/console/GL/asset error lists were empty. The all-four-bet image exposed one remaining Lucky Lucky caption overlap. `f70212767521` changes only that Casino text row from y342 to y306 plus the build stamp; its first actual all-four Casino image passed two independent visual reviews. Remaining final checks are long payout/split captions and active-card context recovery. Packaging and two-pass stamp idempotence pass for `f702`.

Current `a172` CI passed core37/37, both13-test session groups and actual desktop/phone render capture. Worlds retains the three documented baseline failure methods; shared is still pending. Native build and all118 asset checks passed, but the simulator's loopback document load timed out before the game opened; wager/Live Activity checks were skipped. [Native launch follow-up](docs/native-launch-followup.md) records the exact evidence and unknown cause. No native distribution is approved from that run. The planned publication is the separately validated web asset release; `gh-pages` has not moved.


| Work | Owner and scope |
| --- | --- |
| Integration, materials and lighting | ChatGPT lead: `table-scene.js`, `index.html`, selected room material assets and credits |
| Grand Casino architecture and furnishings | Coordinated room builder: new `casino-room.js`; no game-state or DOM writes |
| Matched renders and focused validation | Coordinated visual reviewer: capture tooling and render/gameplay checks; baseline pinned to `c6a35a1` |
| Offline/native/build resources | Coordinated packaging reviewer: build fingerprints, service worker, iOS resources and existing dependency checks |

Preserve the table, camera controls, custom appearances, gameplay, bankroll and original 2D mode. Build convincing room geometry, coherent material scale, grounded furniture and lighting. Compare actual WebGL renders at the same camera and viewport before publication. Software rendering and viewport simulation do not establish physical-device frame rates. The other five worlds remain queued until the pilot is reviewed; do not substitute the earlier held procedural draft.

The owner asked for a detailed plan and **one priority at a time**, then authorized starting the save-reliability fix. That release is now merged, deployed and verified against the served runtime files. The owner has explicitly reprioritized photorealistic environments first, and moved account continuity to the bottom of the roadmap. The new hosted-table-code and world-realism requests remain explicit requirements in the desktop and world phases below.

The confirmed defect: in an isolated browser test, an older tab's settings write rolled a newer $1,050 bankroll back to $1,025 after two $25 wins, while history still contained both wins. These were test hands, not the owner's personal play statistics.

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

**Next action:** review the current renderer and establish a photorealistic Grand Casino pilot, with matched before/after real-WebGL renders and mobile performance checks before publication. Accounts are deferred to last.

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
| 2 | WORLD-001 | Photorealistic 3D environments | Convincing materials, lighting, detail and sharpness; six worlds validated | Active; pilot first |
| 3 | DESKTOP-001 | Desktop and tablet usability | Hosted table code, layouts and input | Queued |
| 4 | JOURNEY-001 | Player Journey | Goals and earned cosmetics | Queued |
| 5 | POLISH-001 | Broader polish and operation | Performance, customization and recovery | Queued |
| 6 | ACCOUNT-001 | One account across devices | Safe import and shared progress | Deferred to last |

Testing applies to each release. Phase 6 is not a reason to postpone verification.

### Latest owner feedback

- **DESKTOP-001 — hosted-table code:** the owner reports that the table number is in the middle of the 3D view. Source inspection confirms `#tcode` is placed in the equipment-caption row between Discard and Shoe, with no dedicated 3D relocation rule. Move it to an unobtrusive header location, keep the cards and central playing area clear, and retain easy access to the table code and invite action. Check laptop, phone and tablet layouts in both orientations; preserve the 2D layout. The relocation is requested, not implemented.
- **DESKTOP-001 — camera reachability:** fix the confirmed pre-existing camera/layout case that places the TriLux target beyond the viewport, and check other betting targets across supported layouts.
- **WORLD-001 — believable worlds:** the owner reports that the new 3D environments look artificial. The visual target is convincing materials, lighting, object scale, depth and detail across the whole scene. Greater resolution alone does not satisfy this request. Assess representative actual renders and performance before accepting a redesign; no improved visual result is claimed yet.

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

These are local-only references from the earlier session, not public releases. Do not merge them into SAVE-001. If a draft is unavailable, use the requirements and repository history rather than assuming its code exists remotely.

## Repository and publication evidence

- Original runtime baseline: `e94440faf8d97cd8aad8545b2c0f19f6add1812d`. The coordination documents were merged onto it as `14b16cf9ce375fb2878d7eb54d5da344dc0a53a3`.
- Previous live build: `806a6c998317` at release branch `94c1da018e6e48f259b507ebd112f99ce6ed5e47`.
- SAVE-001: reviewed head `9ab7983`, merged as `ee0a927`, published as `ed2ca64b`, live build `9b5837a270ee`. Only `index.html`, `sw.js` and `session-guard.js` changed on the release branch. All three public responses matched the reviewed blob hashes.
- GitHub was rechecked for publication: public repository; PR #28 and PR #29 merged. Refresh refs and open pull requests before new edits or publication. Automatic post-merge CI is separate from the completed candidate checks; the runtime is identical.
- An earlier graphics-branch publication attempt was rejected by automatic approval review; that draft remains held. This save-only release did not include it or the Journey draft.

Use [docs/WORK_LOG.md](docs/WORK_LOG.md) for the decision and checkpoint history. Keep this file concise and current.
