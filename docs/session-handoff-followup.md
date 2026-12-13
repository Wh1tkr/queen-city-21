# Session handoff follow-up

**Evidence recorded:** 2026-12-13 (UTC)  
**Status:** Open reliability issue; cause not established.  
**Scope:** Cooperative ownership between two browser tabs. This record does not claim a production correction or a passing takeover test.

## Current observation

On World candidate `fa323b95ce9c0bbb5bc5a7001001de987ece165e`, the [WebKit session job](https://github.com/Wh1tkr/queen-city-21/actions/runs/49175471528/job/151275856624) completed 13 tests in 144.862 seconds: 12 passed and one errored.

`test_takeover_during_dealer_reveal_settles_once` timed out after 30 seconds in the receiving tab's readiness check. The call path was `takeover(first, second)` → `ready(second)` → waiting for both `QC21Session.state === 'active'` and `window.__bj`.

The bounded diagnostic printed before the traceback is more specific than the timeout:

- The receiving tab was granted the Web Lock.
- Its acquisition signal then aborted while the lock observer reported `granted: true`.
- The native lock request subsequently **resolved**. The observer did not report a rejection for that request.
- The receiving tab reloaded.
- Both replacement documents were passive, had no game instance, and displayed Continue here. The owner record was `null`; Web Locks reported no held or pending locks.
- No page error was recorded. Canonical save revision 12 still contained the settled hand, its table bankroll of 1,025, and one +25 history entry. The profile bankroll remained 1,000 in that checkpoint. The test did not reach its recovery, exact-settlement, or reload assertions, so retained checkpoint data is not a substitute for a completed recovery pass.

These tests explicitly select Original 2D and disable WebGL. This observation is not a software-GPU screenshot timeout.

### Later candidate observation

On recovery candidate `f0eaee9d0a69a816231f45743e59e654c1e2f797`, the [WebKit session job](https://github.com/Wh1tkr/queen-city-21/actions/runs/49176433582/job/151278918345) completed 13 tests in 84.812 seconds: 12 passed and one errored. The dealer-reveal method passed in this run.

The error instead occurred in `test_stale_tab_cannot_replace_two_completed_wins`. Both wins and the first tab's bankroll assertion of 1,050 passed. `takeover(first, second)` returned after seeing an active receiving tab with a game instance and a passive prior tab. The immediately following `second.evaluate('__bj.P.bank')` raised `ReferenceError: Can't find variable: __bj` at line 246. Consequently, the receiving tab's bankroll, completed-hand count, setting-change/reload, and stale-write assertions were not completed.

This error occurred outside the takeover helper's diagnostic handler, so this log contains no bounded failure snapshot. It does not establish whether the receiving tab reloaded, became passive, or lost ownership by the same sequence observed above. It is a distinct observed failure location that remains unresolved; it must not be described as an exact reproduction of the earlier timeout without further evidence.

All 13 preceding executions of this exact stale-tab method in the already-inspected history passed, including the released-main WebKit job with the initial-deal failure below. The history therefore does not establish this particular error as a previously observed baseline failure.

### Chromium settlement wait on the same runtime

Candidate `5847f66dae2c7d033005b34264349a5cd83882c9` retains the `f0eaee9d` runtime and build `c39380f1e13e`. Its [Chromium session job](https://github.com/Wh1tkr/queen-city-21/actions/runs/49177374477/job/151281906216) completed 13 tests in 495.206 seconds: 12 passed and one errored.

The dealer-reveal takeover method passed `takeover(first, second)` and `play(second)`, then timed out after 30 seconds in `assert_one_finished_round(second)` at line 195, waiting for `__bj.phase === 'betting' && !__bj.busy`. The log contains no bounded takeover failure snapshot because the error occurred after the takeover helper returned. It does not establish the final phase, ownership record, or checkpoint contents, and the exact bankroll/history/reload assertions were not reached. This is a distinct settlement-wait observation, not evidence that the earlier receiving-tab readiness failure had the same cause.

The same head's [WebKit session job](https://github.com/Wh1tkr/queen-city-21/actions/runs/49177374477/job/151281906251) passed all 13 tests in 92.676 seconds. The preceding runtime-identical `f0eaee9d` [Chromium job](https://github.com/Wh1tkr/queen-city-21/actions/runs/49176433582/job/151278918688) passed all 13 in 479.564 seconds. These passing observations do not resolve the recorded failures. No session implementation or assertions were changed.

Because the current Chromium session step failed, its following actual-render capture step was skipped. The preceding runtime-identical `f0eaee9d` job completed both desktop and phone render captures successfully; that evidence must be attributed to its own run.

## Matching observation on released main

The same post-grant handoff condition occurred before the World changes on released-main merge `ee0a92778a25c53782f169f782bb7e7e9a92e9db`. Its [WebKit session job](https://github.com/Wh1tkr/queen-city-21/actions/runs/49171145827/job/151262007502) completed with 12 passed and one error in 125.564 seconds.

That failure was in `test_takeover_during_initial_deal_resumes_the_same_hand_once`, at the same receiving-tab readiness check. Its preserved save was revision 7, in the initial-deal stage, with no completed history entry. The dealer-reveal test itself passed in that job.

| Event, seconds from test start | Released-main initial-deal failure | Current dealer-reveal failure |
| --- | ---: | ---: |
| Receiving tab requests lock | 3.719 | 4.649 |
| Receiving tab receives lock | 3.726 | 4.655 |
| Signal aborts with `granted: true` | 3.732 | 4.657 |
| Granted lock request resolves | 4.000 | 4.999 |
| Receiving tab reloads | 4.068 | 5.050 |
| Final document state | Both passive, no game | Both passive, no game |
| Owner record and Web Locks | No owner; no held or pending locks | No owner; no held or pending locks |

The released-main job and the reviewed-release pass used Playwright 1.66.0 with WebKit 27.2, build 2405.

The history review found no earlier failure of the exact dealer-reveal method in 13 preceding executions inspected. It did find the matching handoff condition above. Those statements are different: the condition predates the graphics work, but it remains a real reliability failure.

## Relevant passing evidence and source comparison

| Source | Session results |
| --- | --- |
| Reviewed release `9ab7983cafb09bca6810424e2989ac129281231c` | [WebKit 13/13](https://github.com/Wh1tkr/queen-city-21/actions/runs/49169208030/job/151255809029), 89.322 seconds; [Chromium 13/13](https://github.com/Wh1tkr/queen-city-21/actions/runs/49169208030/job/151255809255), 323.113 seconds |
| Released-main merge `ee0a9277` | Matching WebKit error above; [Chromium 13/13](https://github.com/Wh1tkr/queen-city-21/actions/runs/49171145827/job/151262007221), 366.960 seconds |
| Initial World candidate `30418158` | [WebKit 13/13](https://github.com/Wh1tkr/queen-city-21/actions/runs/49174454450/job/151272607052), 102.206 seconds; [Chromium 13/13](https://github.com/Wh1tkr/queen-city-21/actions/runs/49174454450/job/151272607088), 304.581 seconds |

The following files were compared directly with the released `9ab7983` contents and were identical at `fa323b95`. Their diff between initial World head `30418158` and `fa323b95` was also empty.

| File | Git blob SHA |
| --- | --- |
| `session-guard.js` | `dca3439bd605ac9ad15cf4cf8e4b8e4e20930b98` |
| `tests/test_session_safety.py` | `21a68256264bfab8ea65154d70b27ff9292882a1` |
| `tests/session-guard.test.cjs` | `2621037c3a52030af6d313a73d67517dc2a63cbe` |
| `tests/save-store.test.cjs` | `31246ce8916b179d427888efb77f7fd58732ad09` |

File identity alone would not establish that an observed failure existed before the World work. The released-main failure log supplies that additional evidence.

## What remains unresolved

`activate()` calls `clearPending()`, which aborts the acquisition controller even after the callback has received a lock. This explains the observed abort event. It does **not** establish the later cause of ownership loss: the recorded native promise resolved rather than rejected, so the current log does not substantiate a rejection → catch → lost path.

The code also calls `lost()` when an active tab's owner-record check no longer matches, or when it processes a valid newer takeover request. `destroy()` runs on pagehide and releases ownership. The current bounded report records final storage and lock state, but not every intervening owner-record write/removal, the originating document/token of those mutations, or the reason for each internal state transition.

Consequently, the existing evidence cannot determine which document removed the owner record, whether the receiving tab called `lost()` or `destroy()` first, or whether its held callback promise completed before the native lock request resolved. No hypothetical abort-after-grant correction was applied or presented as a fix.

The earlier fixed late-owner-release issue was different. In [diagnostic job 151251206277](https://github.com/Wh1tkr/queen-city-21/actions/runs/49167773471/job/151251206277), the initial-deal requester aborted at 9.586 seconds with `granted: false`; the old owner released at 10.105 seconds. The later failures recorded here obtained the lock first.

## Next bounded investigation

Preserve the current assertions and saved state. Instrument one affected real-browser test to record bounded, timestamped ownership transitions: localStorage owner writes/removals and their document/token, owner reads that trigger `canWrite()` failure, `lost()`/`destroy()` reasons, pagehide/pageshow events, and both the held callback promise and the outer Web Locks promise. Keep its Original 2D/no-WebGL fixture.

Use that trace to build a deterministic regression for the demonstrated ordering before selecting a production correction. A successful uninstrumented retry would not explain the recorded failure. The existing released-main occurrence already establishes prior existence; another blind baseline run is unnecessary for that purpose.

Acceptance remains: the requested tab becomes the sole active writer, the prior tab stays passive, the saved hand resumes, and the existing exact payout/history/reload assertions pass without an extra Continue click. This issue stays separate from World rendering validation and must remain visible in release evidence until resolved.
