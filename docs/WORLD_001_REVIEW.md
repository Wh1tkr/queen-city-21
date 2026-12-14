# Grand Casino realism pilot — review record

This is the first WORLD-001 implementation, not completion of all six environments or a claim of finished photorealism. Accounts remain last in the project roadmap. The owner requires a browser check before publication.

## Published web release

Build `1bff6179f6ae` is live at [Queen City 21](https://wh1tkr.github.io/queen-city-21/). Reviewed source `a0964d562eac66466c7d96bd7dd60fc6d8c63d1f` merged through PR #30 as `a568566080d83ed4180228c17f067e56e0d13fa7`; the scoped web release is `df1db9473751ebae8695d46309d2626b53799508`. [Pages run 49185219108](https://github.com/Wh1tkr/queen-city-21/actions/runs/49185219108) succeeded.

At 00:29:44 UTC, all 13 changed public paths and the unchanged session guard returned HTTP 200 and matched the reviewed Git blob hashes. [The deployment receipt](WORLD_001_DEPLOYMENT.json) records the responses and hashes. This verifies the served bytes after the prepublication browser checks; it does not claim a separate post-deployment browser playthrough or physical-device performance certification. The following visual, CI and navigation limitations remain open.

## Candidate and scope

- Baseline runtime: main `c6a35a1736ce69e0d0571926cd2c40f2740fd548`; the prior public SAVE-001 build was `9b5837a270ee`.
- Initial corrected review candidate: `30418158c053cc3c7a5aa1f3bc3904c927b92fc1`, build `b25866195227`, [PR #30](https://github.com/Wh1tkr/queen-city-21/pull/30).
- Accepted web runtime: build `1bff6179f6ae`, with the accepted geometry reduction and an actual rendered Maker preview. It regenerates both lighting maps after WebGL context restoration and releases their previous GPU callbacks during context loss. Reusable scene geometry, materials and images retain their CPU data. [Recovery evidence](WORLD_001_RECOVERY.md) records the rejected cleanup order and successful corrected acceptance. Occupied Casino wager captions share a raised text row so the lower camera does not hide them behind wallet chips. Final desktop large-payout/split captions and active-card graphics recovery passed. The `f702` phone all-four image then clipped the first Lucky Lucky letter at the canvas edge; it was rejected. Current `1bff` fits only the two outer occupied Casino captions inward in portrait and includes the fitting mode in its cache; focused phone normal, orientation/world-return, actual payout and occupied-split checks subsequently passed. Split side text remains small with minimal first-caption edge clearance.
- Changes are confined to the Grand Casino environment and its packaging, framing and verification. Game rules, payouts, saves and account features are outside this release.
- The room now has modeled joinery, stone surrounds, window reveals, a bar, shaped stools and lounge furniture, a ceiling and furniture contact shading. The table base is more proportionate.
- Six scanned color/normal/roughness maps are bundled locally. [Material provenance](../img/materials/README.md) records the sources, licensing, dimensions, sizes and hashes.
- Reflections capture the stationary room, excluding live cards and chips. The temporary cube capture and filtered world target have explicit cleanup. Only the selected room remains active.
- The desktop camera is lower and wider. The Casino Maker tile is exported from the actual renderer, without a fabricated preview image.

## Final browser acceptance

The owner required a browser check before publication. The accepted runtime is `1bff6179f6ae`. [The machine-readable receipt](WORLD_001_ACCEPTANCE.json) pins current source hashes and combines only completed cases from their named builds. No broad suite is claimed all green, and no interrupted attempt is counted as a pass.

- `f702` desktop: four actual wagers, Casino/Grove/Casino repaint, real large side payouts at $22,400, two occupied split hands at $21,400, and active-card WebGL loss/restore. Exact cards, wagers, bank, card labels, model count and selected look survived restoration with no GL/console errors.
- `1bff` phone, 390×844: actual touch wagers, four complete captions, portrait/landscape/portrait and Grove/Casino roundtrips. Exact staged state survived and the returned portrait pixels were identical (MAE 0).
- `1bff` isolated phone payout case: actual Main $1,000 plus three $100 side wagers; bank $700 before dealing, $22,400 after the real Lucky Lucky/TriLux payouts, and $21,400 after Split/first Stand. Payout and split images were independently inspected. All name/amount glyphs remain present; cards and chips do not cover them. GL, console, page, HTTP and request-failure lists are empty; source hashes stayed unchanged.
- Earlier `a172` uninstrumented recovery and complete phone lifecycle checks remain applicable to their unchanged paths: clean restoration/world changes/destruction/remount, exact reload and settlement, idling, rotation and one trusted touch placing exactly one wager.

The only runtime change from `f702` to `1bff` fits the two outer occupied Casino captions inward in portrait and includes that choice in the cache, plus stamping. Desktop captions, game logic, camera, room geometry, session logic and graphics recovery are unchanged. Source syntax and independent two-pass stamp/package checks passed.

**Visual limits:** long side-result text is small and condensed in split layouts. In the final phone split, clear gold pixels of the initial Lucky Lucky L begin at native x1–2, with a faint antialias fringe at column 0. No meaningful glyph is missing, but this is about one native pixel of clearance. An unrendered CPU projection at the unusually narrow 320×844 ratio predicts roughly 2 CSS pixels of overflow; that ratio is not certified. The skyline is still stylized and the other five worlds have not been redesigned.

**Navigation observations:** earlier payout-fixture reload attempts timed out at 45 seconds waiting for full load and, separately, DOMContentLoaded. They remain incomplete attempts. In the successful fresh phone-only run, the document request began at +0.012s, local fulfillment completed at +0.074s and HTTP 200 was observed at +0.075s; navigation committed at +33.526s and DOMContentLoaded at +33.584s. Source review confirmed a valid shoe permutation and correct staged-funds restoration. The delivery-to-commit delay's cause remains unproven. This is distinct from the baseline screenshot/composition stall and is not a physical-device loading measurement.

## Latest complete CI, before the portrait-only inset

Review source `54dc95cb8ad67cd59107100092a0dbabe2b659a8`, build `f70212767521`:

| Check | Result |
| --- | --- |
| [Web CI](https://github.com/Wh1tkr/queen-city-21/actions/runs/49182464955) | WebKit 92/97; five documented failed methods; not all green |
| Core / session | Core 37/37; WebKit session 13/13; Chromium session 13/13 |
| Actual Chromium rendering | Desktop and phone passed; artifact 16705400813; clean capture page/console/asset lists |
| Worlds / shared | Worlds 24/27; shared 18/20; no unittest errors. Existing Christmas/TriLux/rotation/coach/Ready assertion conditions remain |
| Logic / service | Node 30/30; Worker API 7/7 |
| [Native CI](https://github.com/Wh1tkr/queen-city-21/actions/runs/49182464959) | Build, 118 assets/extension, launch, quiet wager/Live Activity and Activity logs passed; XCTest 111.688s, zero failures |

The shared log also contains six cancelled Playwright route callbacks and disposed-request-context traces; it is not called a clean log. [Session follow-up](session-handoff-followup.md) and [the earlier native launch failure](native-launch-followup.md) remain open despite later passes. The separately checked `1bff` change is portrait text fitting only. Publication is limited to web assets; no new native app distribution is claimed.

## Actual rendering evidence

Baseline and initial corrected candidate captures use the same viewport profiles and the same interaction sequence. The desktop camera parameters intentionally differ because framing is part of this change. The following four-profile table predates the geometry reduction; it is retained as the initial comparison, not the final cost of the accepted room.

| Profile | CSS viewport | Candidate draw calls | Candidate triangles | Candidate textures |
| --- | --- | ---: | ---: | ---: |
| Laptop | 1366 × 768 | 236 | 354,722 | 48 |
| Widescreen | 1920 × 1080 | 236 | 354,722 | 48 |
| Phone portrait | 390 × 844 | 230 | 349,434 | 48 |
| Tablet landscape | 1024 × 768 | 236 | 354,722 | 48 |

The corrected candidate completed all four profiles with real WebGL, no page/console/WebGL errors, no failed local assets, and unchanged source hashes during the run. Desktop orbit and Maker views were also inspected. These were Chromium 158 with ANGLE/SwiftShader in an isolated test environment, not measurements on the owner's Windows laptop or physical phones/tablets. The increased geometry is a cost of the room detail; physical-device frame rate and thermal behavior are not yet certified. Screenshot elapsed time includes software rendering and readback and is not a loading benchmark.

The final portrait Casino camera uses a seated pitch of 0.53, compared with 0.62 in the initial corrected candidate. Side-by-side captures at 390 × 844 showed the counter and bottles entering the frame while retaining more felt area and fuller chip targets than the alternative 0.45 pitch. Active-hand interaction at this framing is part of the final browser walkthrough.

### Accepted geometry reduction

The final room replaces tiny non-shadowed trim bevels with shared boxes, reduces small bevel segmentation, and reduces distant bottle/decanter radial segments. A first comparison exposed bottle labels intersecting the faceted bodies; matching each label's existing bottle yaw corrected that defect without adding random draws or moving objects. The corrected desktop, phone, Maker and exported preview were inspected before copying the module and preview into the release candidate.

| Actual rendered view | Earlier draw calls / triangles | Accepted draw calls / triangles | Textures |
| --- | ---: | ---: | ---: |
| Desktop seated | 236 / 354,722 | 224 / 222,370 | 48 |
| Phone seated, final pitch | 231 / 351,314 | 219 / 220,866 | 48 |
| Maker | 194 / 352,940 | 182 / 220,716 | 40 |

The desktop scene submits 37.3% fewer triangles. This does not establish hardware FPS or thermal improvement. Room layout, materials, lighting, 2,734 instances and 19 light anchors are retained. There were no page, console, WebGL or asset errors in the corrected comparison. Source hashes stayed unchanged. The skyline remains visibly stylized; this pilot is not finished photorealism.

## Rejected reflection candidate and regression guard

The first candidate rendered all lit surfaces black while unlit text remained visible. It reported a ready scene and no WebGL error. Direct scene-atlas PMREM capture with the floor/support objects produced invalid radiance; the same room captured through six independent cube faces and then filtered had finite radiance. The rejected implementation and its temporary bypass were removed.

`capture_world.py` and `smoke_world.py` analyze actual screenshot pixels with a generous dark-frame threshold. The check rejects the saved broken render and accepts both the baseline and corrected render. It does not inject or alter runtime source. The Chromium CI job also captures desktop and phone evidence and uploads available screenshots/JSON, including on failure. This detects a black rendering failure; human inspection still determines visual quality.

## Browser walkthrough and limits

The separate HTTPS review build was opened in the interactive cloud browser. That browser explicitly reports WebGL disabled and enters the supported fallback. In an isolated preview profile with anonymous sharing disabled, a $25 wager, deal, stand, dealer bust and $1,025 final bankroll were verified. This is fallback gameplay evidence only; it does not count as a 3D walkthrough.

The working Chromium/WebGL browser exercised actual mouse chip selection, dealing, camera controls, Casino Maker transitions, active-hand recovery, split/stand settlement, texture counts, idle rendering and WebGL context recovery. Early actual chip selection, the $25 wager, visible Deal and exact active-card assertions passed before whole-page image capture timed out after fixture reload, including in a serialized run. That early interrupted run is not a completed smoke pass; later accepted checks and version boundaries are recorded in PROJECT_STATUS and the recovery report. Bounded diagnostics found a stopped render loop, unchanged gameplay and no WebGL errors; disabling finished CSS animations did not fix the capture.

The same capture timed out on pinned baseline `c6a35a1`. Native canvas readback then completed and the unchanged full-page image captured in 0.52 seconds. A fresh current page restored with the identical active save also produced a full-page image. The lifecycle helper now exports actual WebGL pixels during the render frame, explicitly labeling that page UI is excluded. UI controls remain exercised through real interactions; state, error, visibility, resource and context-image checks remain intact. Fresh full-page profile captures and their CI gate are unchanged. Readback timings reflect this software test environment and are not device frame-rate measurements.

The generic lighting map and Casino reflection are regenerated after context restoration because render-target contents do not survive context loss. The later uninstrumented `a172` recovery, phone lifecycle and `f702` active-card restoration passed; the final portrait caption gate also passed on `1bff`, with the readability limits below. Publication is a separate recorded step.

## Checks already completed

- 30 Node save/session tests passed.
- Existing offline no-signal test passed in Chromium, including the room builder and new maps.
- Script syntax, native resource references, workflow configuration and build-stamp idempotence passed.
- The browser unit-test inventory remains 97 methods, with no baseline assertions removed or weakened.

Initial candidate CI completed the core group (37/37), both session groups (13/13 each), and the complete native build/resource/launch/wager/Live Activity job. The worlds group had the previously documented Christmas, TriLux clipping and two rotation-subtest failure events. The next candidate's WebKit session run exposed a double-passive handoff failure with the settled round saved correctly. The same condition was found in a released-main CI run; session runtime and tests are byte-identical. Its cause remains unresolved and it is being recorded as a separate reliability follow-up. Existing baseline failures are listed in [PROJECT_STATUS.md](../PROJECT_STATUS.md); no failing assertion has been suppressed. The public website was unchanged at that earlier checkpoint; current publication state is recorded in PROJECT_STATUS.

### Additional findings to preserve

- [The session follow-up](session-handoff-followup.md) distinguishes the historical double-passive condition from a later newly observed missing-game-instance error after takeover readiness. A passing retry would not explain either failure.
- Initial shared CI had three new 5–10-second timeouts in Ready/sit-out scenarios. These fixtures use the default 3D room, so rendering cost is a possible interaction, not an established cause. The later `fa323b95` run passed both sit-out cases and completed in 823.540 seconds with only the known coach-note and Ready cash-snapshot failures. Ready stopped before its later round-advance wait. The initial timeouts remain unexplained.
- The old live-camera test compared Grove Reset View against a home anchor captured in Casino. The new Casino-specific pitch makes that cross-world equality invalid. The test now captures Grove's seated anchor before its zoom/orbit sequence and uses that reference for Grove movement/reset checks. All original thresholds, Casino checks, hand accounting and final target-reachability assertions remain. This is an explicit camera-contract update, not a claim that the prior timeout was an old baseline assertion.
