# Queen City 21 — project status

**Status snapshot:** 2026-12-13T21:57:09Z (UTC)
**Active feature:** SAVE-001 — reliable saves and deliberate input\
**Implementation owner:** ChatGPT, current save-reliability session\
**Implementation branch:** `codex/desktop-session-safety` — available on GitHub\
**Review:** [draft PR #29](https://github.com/Wh1tkr/queen-city-21/pull/29), commit `9ab7983cafb09bca6810424e2989ac129281231c`
**Claim recorded:** 2026-12-13T20:41:46Z; implementation began earlier in the session, with no precise start time recorded\
**Latest update:** 2026-12-13T21:57:09Z

This is a dated handoff, not an automatic deployment monitor. Refresh remote refs and open pull requests before changing ownership or continuing work. Update this file when the facts change.

## Current priority

The owner asked for a detailed plan and **one priority at a time**, then authorized starting the save-reliability fix. Finish this release before starting accounts, graphics, or rewards.

The confirmed defect: in an isolated browser test, an older tab's settings write rolled a newer $1,050 bankroll back to $1,025 after two $25 wins, while history still contained both wins. These were test hands, not the owner's personal play statistics.

### SAVE-001 scope and ownership

| Work | Owner and scope |
| --- | --- |
| Save and session behavior | ChatGPT implementation owner: `session-guard.js`, `index.html` |
| Regression checks | Coordinated test work in `tests/`, including session ownership, atomic save storage, and existing save fixtures |
| Release packaging | Coordinated work in `sw.js`, `scripts/stamp_build.py`, `.github/workflows/`, native resource configuration, and test documentation |
| Shared handoff documentation | DOCS-001 established on main in [PR #28](https://github.com/Wh1tkr/queen-city-21/pull/28), merge `14b16cf`; update these records as SAVE-001 progresses |

These supporting tasks belong to one feature release. They do not authorize starting the queued features.

### Implementation state

- Review checkpoint: `9ab7983cafb09bca6810424e2989ac129281231c` on `codex/desktop-session-safety`; remote trees were verified against the reviewed local source. This adds the confirmed late-owner-release correction to the earlier save implementation.
- Candidate build: `9b5837a270ee`; final dependency versions and stamp idempotence passed.
- The implementation adds cooperative tab ownership, guarded saves and actions, and a canonical checkpoint in `qc21-save-v1` containing version, revision, profile, table, and history.
- The existing profile/table/history storage keys are compatibility mirrors; they must not override a newer canonical checkpoint.
- Existing deterministic test fixtures edit the canonical checkpoint as well as its mirrors.
- Offline caching, content fingerprints, native resources, and CI coverage have been prepared for the session guard.
- CI runs independent worlds, core, shared/service and two session-browser groups. `scripts/run_browser_tests.py` verifies that all 97 WebKit methods remain assigned exactly once; the same 13 session methods also run in Chromium.
- The fixture follow-up is committed: wait for initialized game state after asynchronous startup, an actual completed history entry, and the old tab's passive replacement document after handoff. Gameplay assertions and existing operation limits are preserved. Current main handoff instructions were also merged into the review branch.
- Bounded failure diagnostics proved that the requester's deadline cancelled its queue just before the original owner released. The correction retains the latest explicit transfer intent after the five-second visible deadline. Late release completes the original request; newer requests, shared denial, storage blocking and destruction cancel it. Passive bystanders stay passive. Storage fallback stops frequent polling after the deadline.
- Five deterministic regressions cover late release and cancellation/ordering; a new browser case holds the owner through the real deadline, then verifies one-click continuation and exact settlement. All 55 earlier browser assertions remain, with 10 new assertions added.
- **The implementation is published for review but is not merged into main or deployed to the live game.**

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
| Focused WebKit session/recovery CI | Current 13-case job pending; preceding `19e6cdd` runtime passed all 12 earlier cases in 99.105 seconds |
| Backend API tests | 7 passed on the original candidate workflow |
| Chromium session CI | Current 13-case job pending. The preceding diagnostic run proved the late-owner-release race; the correction now needs verification in CI Chromium160 |
| Core/platform CI | Latest completed `19e6cdd` group passed all 37 tests in 568.249 seconds |
| Broader browser CI | [Corrected-runtime workflow](https://github.com/Wh1tkr/queen-city-21/actions/runs/49169208030) running on `9ab7983`. Prior shared group passed 19/20 with baseline coach-note failure; worlds retains baseline Christmas/rotation checks plus an unclassified intermittent live-camera reachability failure |
| Native iPhone build, launch, wager and Live Activity | [Corrected-runtime workflow](https://github.com/Wh1tkr/queen-city-21/actions/runs/49169208034) pending. Earlier runtime passed full native checks; `19e6cdd` later failed the same Take a seat startup-window assertion seen on baseline after build/resources/separate launch passed |
| Public deployment of SAVE-001 | Not performed |

Refresh this table with the final commands, commit, browser, and results before the release is presented as verified. Earlier interrupted browser runs do not count as passes.

Latest completed logic command: `node --test tests/session-guard.test.cjs tests/save-store.test.cjs` — **30 passed, 0 failed**. The earlier complete local browser suite ran `python -u tests/test_session_safety.py -v` with a separately installed Chromium executable and a 480-second outer timeout. The correction's focused late-owner case also passed. Isolated saves use Original 2D with WebGL disabled; these checks do not establish 3D performance, Windows Edge behavior, or physical-device behavior. Remote CI verifies the pinned review commit.

Known limitation under review: if Web Locks are unavailable and a tab is killed without cleanup, its storage-only ownership record can leave the game blocked. The fallback deliberately does not force a takeover that could race an unfinished save. Do not describe this fallback as complete crash recovery.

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

**Next action:** inspect both 13-case session jobs on `9ab7983`, especially the formerly failing Chromium160 transfer and new deliberate delayed-owner case. Record broader/native outcomes and classify the intermittent live-camera reachability issue before the release decision. Keep the review branch separate from the live game until the remaining review and publication step are complete.

## Agreed roadmap

| Order | Task | Release | Completion goal | Status |
| --- | --- | --- | --- | --- |
| 1 | SAVE-001 | Reliable saves and deliberate input | No stale overwrite, lost progress, duplicate settlement, or unintended repeated action | Active |
| 2 | ACCOUNT-001 | One account across devices | Safe existing-save import; laptop/phone/tablet share progress and can continue the same game | Queued |
| 3 | DESKTOP-001 | Desktop and tablet usability | Deliberate layouts, sensible control sizes, mouse/keyboard/touch support | Queued |
| 4 | WORLD-001 | Sharp 3D worlds and table detail | All six worlds pass comparable visual and actual-device performance checks | Queued; draft held |
| 5 | JOURNEY-001 | Player Journey and return visits | Meaningful goals, badges, passport, and equipped rewards earned once and shared by the account | Queued; draft held |
| 6 | POLISH-001 | Broader polish and operation | Consistent customization, recovery, tested backups, and clear releases | Queued |

Testing applies to each release. Phase 6 is not a reason to postpone verification.

### Latest owner feedback

- **DESKTOP-001 — hosted-table code:** the owner reports that the table number is in the middle of the 3D view. Source inspection confirms `#tcode` is placed in the equipment-caption row between Discard and Shoe, with no dedicated 3D relocation rule. Move it to an unobtrusive header location, keep the cards and central playing area clear, and retain easy access to the table code and invite action. Check laptop, phone and tablet layouts in both orientations; preserve the 2D layout. The relocation is requested, not implemented.
- **WORLD-001 — believable worlds:** the owner reports that the new 3D environments look artificial. The visual target is convincing materials, lighting, object scale, depth and detail across the whole scene. Greater resolution alone does not satisfy this request. Assess representative actual renders and performance before accepting a redesign; no improved visual result is claimed yet.

A read-only review of the unchanged live-baseline renderer found simple primitive silhouettes, generic finishes on several distinct surfaces, shared lighting/reflection treatment, limited grounding shadows for furnishing batches, and different perspective treatment for distant artwork. These are source facts and plausible contributors, not a visual diagnosis from the owner's device. Establish one representative world to a convincing rendered standard before extending the redesign. The held procedural draft is not automatically an approved solution.

These requests remain in the ordered roadmap while SAVE-001's release gate is investigated.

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
- Earlier live-review baseline: build `806a6c998317`; recheck before making any current live-build claim.
- GitHub was rechecked for publication: public repository; PR #28 merged, PR #29 open as a draft. Refresh refs and open pull requests before new edits or publication.
- An earlier graphics-branch publication attempt was rejected by automatic approval review; that draft remains held. The shared documentation and SAVE-001 review branch above were subsequently published within their current scope. Neither is evidence of a live-game deployment.

Use [docs/WORK_LOG.md](docs/WORK_LOG.md) for the decision and checkpoint history. Keep this file concise and current.
