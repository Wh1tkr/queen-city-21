# Grand Casino realism pilot — review record

This is the first WORLD-001 implementation, not completion of all six environments or a claim of finished photorealism. Accounts remain last in the project roadmap. The owner requires a browser check before publication.

## Candidate and scope

- Baseline runtime: main `c6a35a1736ce69e0d0571926cd2c40f2740fd548`; the public SAVE-001 build is `9b5837a270ee`.
- Initial corrected review candidate: `30418158c053cc3c7a5aa1f3bc3904c927b92fc1`, build `b25866195227`, [PR #30](https://github.com/Wh1tkr/queen-city-21/pull/30).
- Changes are confined to the Grand Casino environment and its packaging, framing and verification. Game rules, payouts, saves and account features are outside this release.
- The room now has modeled joinery, stone surrounds, window reveals, a bar, shaped stools and lounge furniture, a ceiling and furniture contact shading. The table base is more proportionate.
- Six scanned color/normal/roughness maps are bundled locally. [Material provenance](../img/materials/README.md) records the sources, licensing, dimensions, sizes and hashes.
- Reflections capture the stationary room, excluding live cards and chips. The temporary cube capture and filtered world target have explicit cleanup. Only the selected room remains active.
- The desktop camera is lower and wider. The Casino Maker tile is exported from the actual renderer, without a fabricated preview image.

## Actual rendering evidence

Baseline and candidate captures use the same viewport profiles and the same interaction sequence. The desktop camera parameters intentionally differ because framing is part of this change.

| Profile | CSS viewport | Candidate draw calls | Candidate triangles | Candidate textures |
| --- | --- | ---: | ---: | ---: |
| Laptop | 1366 × 768 | 236 | 354,722 | 48 |
| Widescreen | 1920 × 1080 | 236 | 354,722 | 48 |
| Phone portrait | 390 × 844 | 230 | 349,434 | 48 |
| Tablet landscape | 1024 × 768 | 236 | 354,722 | 48 |

The corrected candidate completed all four profiles with real WebGL, no page/console/WebGL errors, no failed local assets, and unchanged source hashes during the run. Desktop orbit and Maker views were also inspected. These were Chromium 158 with ANGLE/SwiftShader in an isolated test environment, not measurements on the owner's Windows laptop or physical phones/tablets. The increased geometry is a cost of the room detail; physical-device frame rate and thermal behavior are not yet certified. Screenshot elapsed time includes software rendering and readback and is not a loading benchmark.

The final portrait Casino camera uses a seated pitch of 0.53, compared with 0.62 in the initial corrected candidate. Side-by-side captures at 390 × 844 showed the counter and bottles entering the frame while retaining more felt area and fuller chip targets than the alternative 0.45 pitch. Active-hand interaction at this framing is part of the final browser walkthrough.

## Rejected reflection candidate and regression guard

The first candidate rendered all lit surfaces black while unlit text remained visible. It reported a ready scene and no WebGL error. Direct scene-atlas PMREM capture with the floor/support objects produced invalid radiance; the same room captured through six independent cube faces and then filtered had finite radiance. The rejected implementation and its temporary bypass were removed.

`capture_world.py` and `smoke_world.py` analyze actual screenshot pixels with a generous dark-frame threshold. The check rejects the saved broken render and accepts both the baseline and corrected render. It does not inject or alter runtime source. The Chromium CI job also captures desktop and phone evidence and uploads available screenshots/JSON, including on failure. This detects a black rendering failure; human inspection still determines visual quality.

## Browser walkthrough and limits

The separate HTTPS review build was opened in the interactive cloud browser. That browser explicitly reports WebGL disabled and enters the supported fallback. In an isolated preview profile with anonymous sharing disabled, a $25 wager, deal, stand, dealer bust and $1,025 final bankroll were verified. This is fallback gameplay evidence only; it does not count as a 3D walkthrough.

The working Chromium/WebGL browser is separately checking actual mouse chip selection, dealing, camera controls, Casino Maker transitions, active-hand recovery, split/stand settlement, texture counts, idle rendering and WebGL context recovery. The Casino reflection is recaptured after context restoration because render-target contents do not survive context loss. Final results, final CI and publication state must be added before this document is treated as release acceptance.

## Checks already completed

- 30 Node save/session tests passed.
- Existing offline no-signal test passed in Chromium, including the room builder and new maps.
- Script syntax, native resource references, workflow configuration and build-stamp idempotence passed.
- The browser unit-test inventory remains 97 methods, with no baseline assertions removed or weakened.

The initial candidate's WebKit/native CI is running. Existing baseline failures are listed in [PROJECT_STATUS.md](../PROJECT_STATUS.md); a baseline failure must be distinguished from a new regression. The public website has not been updated at this checkpoint.
