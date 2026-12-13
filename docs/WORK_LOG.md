# Queen City 21 — work log

Append a dated entry at each meaningful handoff. PROJECT_STATUS.md is the current task board; this log preserves why the plan or implementation changed. Record only completed actions and clearly labeled proposals. Do not rewrite earlier results to make a later release appear previously verified.

## 2026-12-13T20:41:46Z — Shared handoff established (DOCS-001)

**Owner:** ChatGPT  
**Branch:** `codex/shared-agent-handoff`  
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

## Entry format for future handoffs

Use a UTC timestamp, task ID, owner, branch/base and resulting commit when available. State the problem or decision, changed files/behavior, completed validation, pending checks or blockers, merge/deployment/live-build evidence, and the next concrete action. Link the relevant pull request or workflow only after its existence is verified.
