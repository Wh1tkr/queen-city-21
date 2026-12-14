# Grand Casino realism pilot — review record

This is the first WORLD-001 implementation, not completion of all six environments or a claim of finished photorealism. Accounts remain last in the project roadmap. The owner requires a browser check before publication.

## Candidate and scope

- Baseline runtime: main `c6a35a1736ce69e0d0571926cd2c40f2740fd548`; the public SAVE-001 build is `9b5837a270ee`.
- Initial corrected review candidate: `30418158c053cc3c7a5aa1f3bc3904c927b92fc1`, build `b25866195227`, [PR #30](https://github.com/Wh1tkr/queen-city-21/pull/30).
- Current candidate: build `f70212767521`, with the accepted geometry reduction and an actual rendered Maker preview. It regenerates both lighting maps after WebGL context restoration and releases their previous GPU callbacks during context loss. Reusable scene geometry, materials and images retain their CPU data. [Recovery evidence](WORLD_001_RECOVERY.md) records the rejected cleanup order and successful corrected acceptance. Occupied Casino wager captions share a raised text row so the lower camera does not hide them behind wallet chips. Final long-payout/split-caption and active-card recovery checks are still running.
- Changes are confined to the Grand Casino environment and its packaging, framing and verification. Game rules, payouts, saves and account features are outside this release.
- The room now has modeled joinery, stone surrounds, window reveals, a bar, shaped stools and lounge furniture, a ceiling and furniture contact shading. The table base is more proportionate.
- Six scanned color/normal/roughness maps are bundled locally. [Material provenance](../img/materials/README.md) records the sources, licensing, dimensions, sizes and hashes.
- Reflections capture the stationary room, excluding live cards and chips. The temporary cube capture and filtered world target have explicit cleanup. Only the selected room remains active.
- The desktop camera is lower and wider. The Casino Maker tile is exported from the actual renderer, without a fabricated preview image.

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

The working Chromium/WebGL browser is separately checking actual mouse chip selection, dealing, camera controls, Casino Maker transitions, active-hand recovery, split/stand settlement, texture counts, idle rendering and WebGL context recovery. Actual chip selection, the $25 wager, visible Deal action and the exact active cards have passed. Whole-page image capture then timed out after the fixture reload, including in a serialized run; that interrupted run is not a completed smoke pass. Bounded diagnostics found a stopped render loop, unchanged gameplay and no WebGL errors; disabling finished CSS animations did not fix the capture.

The same capture timed out on pinned baseline `c6a35a1`. Native canvas readback then completed and the unchanged full-page image captured in 0.52 seconds. A fresh current page restored with the identical active save also produced a full-page image. The lifecycle helper now exports actual WebGL pixels during the render frame, explicitly labeling that page UI is excluded. UI controls remain exercised through real interactions; state, error, visibility, resource and context-image checks remain intact. Fresh full-page profile captures and their CI gate are unchanged. Readback timings reflect this software test environment and are not device frame-rate measurements.

The generic lighting map and Casino reflection are regenerated after context restoration because render-target contents do not survive context loss. Final results, final CI and publication state must be added before this document is treated as release acceptance.

## Checks already completed

- 30 Node save/session tests passed.
- Existing offline no-signal test passed in Chromium, including the room builder and new maps.
- Script syntax, native resource references, workflow configuration and build-stamp idempotence passed.
- The browser unit-test inventory remains 97 methods, with no baseline assertions removed or weakened.

Initial candidate CI completed the core group (37/37), both session groups (13/13 each), and the complete native build/resource/launch/wager/Live Activity job. The worlds group had the previously documented Christmas, TriLux clipping and two rotation-subtest failure events. The next candidate's WebKit session run exposed a double-passive handoff failure with the settled round saved correctly. The same condition was found in a released-main CI run; session runtime and tests are byte-identical. Its cause remains unresolved and it is being recorded as a separate reliability follow-up. Existing baseline failures are listed in [PROJECT_STATUS.md](../PROJECT_STATUS.md); no failing assertion has been suppressed. The public website has not been updated at this checkpoint.

### Additional findings to preserve

- [The session follow-up](session-handoff-followup.md) distinguishes the historical double-passive condition from a later newly observed missing-game-instance error after takeover readiness. A passing retry would not explain either failure.
- Initial shared CI had three new 5–10-second timeouts in Ready/sit-out scenarios. These fixtures use the default 3D room, so rendering cost is a possible interaction, not an established cause. The later `fa323b95` run passed both sit-out cases and completed in 823.540 seconds with only the known coach-note and Ready cash-snapshot failures. Ready stopped before its later round-advance wait. The initial timeouts remain unexplained.
- The old live-camera test compared Grove Reset View against a home anchor captured in Casino. The new Casino-specific pitch makes that cross-world equality invalid. The test now captures Grove's seated anchor before its zoom/orbit sequence and uses that reference for Grove movement/reset checks. All original thresholds, Casino checks, hand accounting and final target-reachability assertions remain. This is an explicit camera-contract update, not a claim that the prior timeout was an old baseline assertion.
