# Queen City 21 — shared contributor instructions

These instructions apply to human contributors and coding assistants, including ChatGPT and Claude. The user's current instructions and authorization take precedence. Keep the shared plan and status in this repository so another contributor can continue without access to a private chat.

## Start here

1. Read [PROJECT_STATUS.md](PROJECT_STATUS.md) for the active task, owner, branch, evidence, and next step.
2. Read the relevant entries in [docs/WORK_LOG.md](docs/WORK_LOG.md), then [README.md](README.md) and the affected component's README.
3. Inspect the working tree, fetch current remote refs, and check the remote head and open pull requests before editing. A local checkout or status document can be stale.
4. If remote access is unavailable, record that limitation and the exact revision inspected. Do not describe a cached ref as a freshly verified remote state.

## One active feature release

Follow the ordered roadmap and active task in PROJECT_STATUS.md. Queued features stay queued until the active release is verified or the user changes the priority.

Claim work in PROJECT_STATUS.md before starting: task ID, owner, branch, intended files, UTC claim/start time, and latest UTC update. Supporting tests, review, and documentation can proceed within the active release when file ownership is clear. Use isolated branches/worktrees for separate work. Preserve another contributor's changes; do not reset, overwrite, or merge their unfinished work merely because it exists.

Check an existing owner's branch and pull request before taking over. Update the claim when ownership or scope changes. These coordination records do not create an extra permission requirement for routine work already authorized by the user.

## Product requirements to preserve

- Keep the Queen City 21 name and approved home artwork. Avoid named casino/city references elsewhere in user-facing game content.
- Preserve the established blackjack rules and side-bet payouts unless a separately requested rules change is supported by evidence.
- Keep betting areas on the felt, chips on the table, and the compact menu plus wager/turn header.
- Keep the hosted-table code out of the central playing area in 3D. Its planned compact header placement must preserve access to the code and invitations.
- Do not flash or pulse action buttons to indicate a turn. Preserve the distinction between action-button finishes.
- Preserve Original 2D and the supported fallback. Desktop changes must be checked against phone and tablet layouts.
- Keep anonymous hand sharing in Settings with the existing requested default. Account backup and anonymous hand sharing are different features.
- Use actual recorded data for statistics and actual test results for claims. Mark proposals, drafts, and incomplete checks explicitly.

## Architecture and boundaries

The game is a static frontend, principally `index.html`, with `table-scene.js`, `table-scene.css`, and bundled Three.js. The game owns cards, wagers, and accounting; rendering follows that state.

`worker/` is an existing Cloudflare backend using Durable Objects for shared-table relay and anonymous completed-hand collection. Its anonymous `/session` token is not account login. Current browser/native saves are separate; cross-device accounts are planned.

`ios/` bundles the same web assets. New code files must be named by the page with a content version (`scripts/stamp_build.py`), which is also how the offline helper finds them; pictures and sounds are saved when first used. New runtime dependencies must be included in build fingerprints, release assets, native copy resources, and the corresponding resource checks.

## Verification and releases

Use the commands and dependencies in the current workflows and [tests/README.md](tests/README.md). Add focused checks for the behavior being changed. Do not weaken an assertion or silently skip a failing feature to obtain a passing result. A rendering fallback is not proof that real 3D was tested.

After runtime changes, run `python scripts/stamp_build.py`. Check the resulting dependency versions and build marker after all edits settle.

`main` and the public website are separate release states: the website is served from `gh-pages`. Record the implementation commit, merge, deployment result, and observed live build separately. Justin gave standing GitHub approval for Queen City 21 on December 17, 2026 (US Eastern). For requested game updates, commit and push the changes, open and merge the pull request, and publish the tested update to gh-pages without asking again. Verify the live build. Honor later instructions to hold a release, work on a draft, or limit the scope.

## Leave a usable handoff

**Required for every contributor, ChatGPT and Claude alike:** any commit that changes the game, its tests, its release state or the plan must, in the same branch, append a dated entry to [docs/WORK_LOG.md](docs/WORK_LOG.md) and update [PROJECT_STATUS.md](PROJECT_STATUS.md) where its facts changed (active task, live build, open issues, next action). This includes small fixes and changes published straight to `gh-pages`. Merged work with no log entry is a gap: backfill it with a clearly labeled entry rather than editing earlier entries.

Update PROJECT_STATUS.md and append a dated WORK_LOG entry after a meaningful checkpoint. Record changed behavior, exact branch/commit, tests that completed, tests still pending, known limitations, publication state, and the next concrete action. Keep credentials, private chat contents, personal device paths, and temporary signed URLs out of repository documentation.
