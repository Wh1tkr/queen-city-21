# Native loopback launch follow-up

**Status:** Cause found and fix proposed 2026-12-19 (PR 88); see the last section.  
**Observed build:** `a1724de36e19`, review commit `872877d326e4fac88f45848b8329ff31927e2c34`.  
**Event date:** 2026-12-13; times below are UTC.

## Failed gate and evidence

The [native CI job](https://github.com/Wh1tkr/queen-city-21/actions/runs/49180636198/job/151292392492) built successfully and verified all 118 bundled game assets and the embedded extension. It then failed **Launch the app and verify its game screen** because the Take a seat button never appeared. The subsequent quiet-wager XCTest and Live Activity verification were skipped, not passed.

The [failure artifact](https://github.com/Wh1tkr/queen-city-21/actions/runs/49180636198/artifacts/16704620411) contains `native-startup.log` and `game-screen.png`. The downloaded ZIP was 222,357 bytes; its complete startup log contains 582 lines. The screenshot visibly displays the native error overlay: “The table couldn’t open”, “Frame load interrupted”, and “Try again”. This is a failed launch, not an approved game screenshot.

## What the complete log establishes

| UTC time | Observed event |
| --- | --- |
| 23:51:19.756 | The loopback listener reports ready on `127.0.0.1:53921`. |
| 23:51:22.227 | First inbound loopback connection, C1. |
| 23:51:37.979 | C1 is cancelled after 15.750 seconds, with zero bytes in and out. |
| 23:52:16.415 | Second inbound loopback connection, C2. |
| 23:52:16.460 | C2 ends after 0.044 seconds; its counters report 485 bytes in and 524,322 bytes out. |
| 23:52:16.495 | WebKit records HTTP 200 for the main-frame resource, ID 20. |
| 23:53:17.487 | The main document reports timeout code `-1001`. |
| 23:53:17.565–.576 | Provisional navigation fails with `NSURLErrorDomain -1001`, followed by `WebKitErrorDomain 102`. |

The 524,322 outgoing bytes exactly match this build’s 524,082-byte `index.html` plus the 240-byte HTTP header constructed by `GameServer.swift` for a full successful HTML response. That establishes a response-size match. It does not establish that WebKit consumed the complete body or committed the document: the preserved log contains no main-document commit or body-completion entry for this load.

The source loads bundled files through the loopback HTTP server. It does not fetch the game document from the public GitHub Pages site. The failure must not be described as a public-site outage, an inaccessible bundle, or a listener that never started. The reason a recorded HTTP 200 response did not result in a committed page remains unresolved.

## Comparison with the last complete native pass

The preceding [e739 native job](https://github.com/Wh1tkr/queen-city-21/actions/runs/49179399141/job/151288417773), on commit `ee9c22344ee7fef7f12c79cbe448f98dffbf2ae5`, passed build, resource verification, launch, the quiet-wager/Live Activity XCTest, and Activity log verification. Its single XCTest passed in 99.811 seconds.

The entire `ios` source tree and native workflow were compared between the two reviewed commits and were byte-identical:

| Item | Git object SHA, identical in both reviews |
| --- | --- |
| `ios` tree | `b91ffe3c9cbebe28f6843a7dd25e12a7dc90e814` |
| `.github/workflows/ios.yml` | `b1bddb530d69a2757983370316e1f7580f3230a1` |
| `ios/QueenCity21/GameServer.swift` | `65b366032827e89e662b69823762362fe753356d` |
| `ios/QueenCity21/GameWebView.swift` | `4fc030db3796860552d8660aabe3f44e1e1af6e7` |

The game’s renderer and build fingerprint changed between these builds. Native-source identity and a prior passing job do not establish this particular failure as a known baseline condition or prove its cause. No retry was used to replace this failed result, and no native implementation or gate was changed.

## Release scope

This failure does not certify a native distribution of `a1724de36e19`. The planned World publication is a selective update of static web assets on `gh-pages`; it does not distribute a new native application or modify the native server. Web publication must be assessed against its own final-source rendering, gameplay, recovery, touch, packaging and visual checks, with this native failure kept explicit.

Native follow-up should trace the request and response through document commitment before choosing a correction. The present evidence is sufficient to distinguish successful loopback startup and response delivery from successful app launch, but it does not justify changing timeouts or applying a speculative server/navigation fix.


## Later run, separate from the unresolved failure

The [f702 native run](https://github.com/Wh1tkr/queen-city-21/actions/runs/49182464959), on review commit `54dc95cb8ad67cd59107100092a0dbabe2b659a8`, passed build, 118 asset/extension checks, launch, the quiet-wager/Live Activity XCTest and Activity-log verification. The single XCTest passed in 111.688 seconds with zero failures; artifact `16705127478` was 16,377,931 bytes. This is a later successful run of unchanged native sources, not a diagnosis or correction of the earlier `a172` document-load failure. The follow-up remains open.

## 2026-12-19 diagnosis

Startup logging (commit 426d244) caught the same pattern: a connection that WebKit opened was closed by the server's fixed 15 s timer before any request arrived, and the document came much later (44 s instead of 5 s) or not at all. The same timer also cut off any file still being sent after 15 s, which can leave a script half loaded. The server now closes only connections with no complete request after 90 s and lets responses finish. Separately, the UI test's 10 s wait for Menu after Take a seat was shorter than the 20-30 s the first 3D table takes in the CI simulator. Details in WORK_LOG 2026-12-19T17:50Z.

