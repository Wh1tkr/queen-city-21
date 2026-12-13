# Queen City 21 — project status

**Status snapshot:** 2026-12-13T20:45:33Z (UTC)
**Active feature:** SAVE-001 — reliable saves and deliberate input  
**Implementation owner:** ChatGPT, current save-reliability session  
**Implementation branch:** `codex/desktop-session-safety` — local working branch at this snapshot  
**Claim recorded:** 2026-12-13T20:41:46Z; implementation began earlier in the session, with no precise start time recorded  
**Latest update:** 2026-12-13T20:45:33Z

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
| Shared handoff documentation | Supporting task DOCS-001, ChatGPT, `codex/shared-agent-handoff`: this file, AGENTS.md, CLAUDE.md, WORK_LOG, and a README entry link |

These supporting tasks belong to one feature release. They do not authorize starting the queued features.

### Implementation state

- Earlier local checkpoint: `449493e` on `codex/desktop-session-safety`.
- Additional working changes are **uncommitted** at this snapshot.
- Current work adds cooperative tab ownership, guarded saves and actions, and a canonical checkpoint in `qc21-save-v1` containing version, revision, profile, table, and history.
- The existing profile/table/history storage keys are compatibility mirrors; they must not override a newer canonical checkpoint.
- Existing deterministic test fixtures are being maintained to edit the canonical checkpoint as well as its mirrors.
- Offline caching, content fingerprints, native resources, and CI coverage have been prepared for the session guard.
- **These changes are not merged or published.** Local-only commit references may not be available from GitHub.

### Completed checks and remaining evidence

| Check | Latest known result |
| --- | --- |
| Node save-store tests | 11 passed in the current implementation session |
| Node session-guard tests | 12 passed in the current implementation session |
| Packaging syntax/configuration checks | Passed; isolated build-stamp run was idempotent; native resource references checked |
| Existing fixture maintenance | Ten post-launch mutation blocks adapted; Python and callback JavaScript syntax checks passed |
| Full real-browser session/recovery suite | Pending; do not report it as passed |
| Native build and new remote CI runs | Pending |
| Public deployment of SAVE-001 | Not performed |

Refresh this table with the final commands, commit, browser, and results before the release is presented as verified. Earlier interrupted browser runs do not count as passes.

Latest completed logic command: `node --test tests/session-guard.test.cjs tests/save-store.test.cjs` — **23 passed, 0 failed**. The focused browser checks use isolated saves in Original 2D with WebGL disabled; they do not establish 3D performance or physical-device behavior.

Known limitation under review: if Web Locks are unavailable and a tab is killed without cleanup, its storage-only ownership record can leave the game blocked. The fallback deliberately does not force a takeover that could race an unfinished save. Do not describe this fallback as complete crash recovery.

### Acceptance criteria

1. Two tabs cannot reproduce the confirmed bankroll/history rollback.
2. A staged wager survives takeover and reload exactly once.
3. A hand interrupted during deal, decision, dealer reveal, or payout resumes consistently without a second deduction, payout, or history entry.
4. The sole active tab reloads normally.
5. Unavailable/full storage and unavailable/rejected Web Locks cannot silently permit unsafe saves.
6. Holding a hand-action key does not make an unintended second decision.
7. Separate players at a shared table remain independent.
8. Offline and native packages contain the required session code and can recover saves.

**Next action:** finish the actual two-tab and interrupted-hand browser checks against the current canonical-save implementation, resolve failures, then complete relevant mobile/shared-table regressions and final packaging/build stamping.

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

- Inspected `origin/main` baseline for this handoff: `e94440faf8d97cd8aad8545b2c0f19f6add1812d`.
- Earlier live-review baseline: build `806a6c998317`; recheck before making any current live-build claim.
- GitHub was rechecked at this snapshot: public repository, `main` at the baseline above, no open pull requests. Refresh these facts before new edits or publication.
- An earlier branch-publication attempt was rejected by automatic approval review. No publication occurred from that attempt. The current work is implementation and verification; apply the user's current authorization when preparing a concrete release.

Use [docs/WORK_LOG.md](docs/WORK_LOG.md) for the decision and checkpoint history. Keep this file concise and current.
