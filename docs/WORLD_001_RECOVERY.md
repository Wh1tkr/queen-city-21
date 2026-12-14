# Grand Casino graphics recovery — WORLD-001

## Browser failure that blocked publication

The `e739884a764b` desktop run passed actual mouse wagering/dealing, warmed Casino returns (44/44 textures), two Original 2D/3D remounts (42/42), same-hand reload, deterministic split settlement and table clearing at $950, and render-loop idling. Forced WebGL context loss preserved the bankroll and showed the supported fallback. Restoration then reported GL1282 and four `delete: object does not belong to this context` warnings. The acceptance run stopped; phone checks had not run.

The fallback/ready=false record was captured **during loss**, not after restoration. The failure screenshot showed the lit room returned. A separate pass-through diagnostic confirmed restored ready=true, scene=ready, bank $1,000, unchanged look settings and 224 calls / 222,370 triangles / 48 textures. Before/after native canvas images were pixel-identical (mean absolute error0). This was a GPU cleanup defect despite a visually restored scene, not a persistent black-screen diagnosis. The diagnostic retained the error rather than counting itself as acceptance.

## Confirmed cause and scope

The bundled Three r170 rebuilds its GPU managers on restoration. Existing JavaScript resources still retained disposal callbacks referencing the previous managers and handles.

The runtime trace attributed four old-handle deletions exactly:

- `environmentMap()` disposed the previous generic PMREM framebuffer and texture after restoration.
- `casinoProbe()` disposed the previous Casino PMREM framebuffer and texture after restoration.

The bounded continuation also found old texture, geometry-buffer and vertex-array deletion during a subsequent Grove change and scene destruction. Releasing only the two PMREM targets would therefore leave the confirmed failure in later cleanup. The trace reached the browser's warning cap; it is not a complete count of browser warning messages.

Stored look settings remained identical across restoration and remount. The earlier gold chip edges and rail stitching resulted from explicitly choosing the Casino preset in Maker, not an unintended recovery change.

## Candidate correction

Build `a1724de36e19` adds `releaseLostGraphics()` to the guarded context-loss handler. It snapshots the owned resources and includes all scene instance objects plus directional/other light shadow targets. It dispatches disposal while the old context is lost, before Three creates new GPU managers. The ordinary geometry arrays, texture images, material settings, instance matrices and resource ownership remain available for re-upload.

Only the generated generic/Casino environment targets are removed from the ownership collections; their references are cleared and they are rendered again after restoration. Shadow target fields are cleared for regeneration. The generic source canvas is retained. The loss handler checks the mount generation before clearing anything, matching the existing restoration guard.

The bundled `Texture`, `Material`, `BufferGeometry` and `WebGLRenderTarget` disposal methods preserve CPU data. Instance disposal can clear a morph texture, but this renderer has no morph targets. Dealer chips, rings and studs require the explicit instance traversal because not every table instance was registered through the resource helper.

The same candidate also combines occupied Casino wager names and amounts on their existing upper felt-text row. The prior lower amount row was visibly covered by wallet chips at the new seated angle. The all-four-occupied review subsequently found the first Lucky Lucky word still partly covered. Build `f70212767521` raises the combined Casino row from y342 to y306, preserving its font size and width. Its first four-wager Casino image passed two independent reviews: all names and amounts clear both wallet and wager chips. Circle locations, chips, raycasting and other worlds' two-line captions are unchanged. The caption cache includes the Casino layout flag so world changes repaint it.

## Acceptance status

Corrected `a1724de36e19` uninstrumented acceptance passed. Native WebGL functions were not replaced. The before/after images were pixel-identical, the room was ready, and all GL/console/page/asset error lists stayed empty through restoration, Grove/Casino changes and 2D destruction/remount. The old context had no errors during destruction. Bank/phase/look were preserved, and source hashes remained unchanged.

The same frozen build's phone lifecycle passed exact warmed returns (44/44), remounts (42/42), reload, split settlement and clearing at $950, idle rendering, landscape/Sideways and explicit portrait restoration. One trusted touchscreen pointer event placed exactly one $25 Main wager in a fresh profile, changing bank $1,000 to $975 and leaving all side bets zero. These were simulated phone viewports in Chromium with actual software WebGL, not physical-device measurements.

The permanent smoke now checks post-restoration world changes, the old context's error state during destruction, and selected-look preservation across remount. It retains the image-delta and all error assertions.

`f70212767521` differs only in the occupied caption's vertical position plus build stamping. Source syntax, packaging and stamp idempotence passed. The final desktop active-card recovery passed on `f702`: the actual $22,400 balance, exact normalized cards/wagers/bank, four card labels, model count and selected look survived a real loss/restore with no GL/console errors. Desktop large-payout and occupied-split captures also passed occlusion checks, with the split Lucky Lucky line still small and condensed. The first phone all-four image clips the first Lucky Lucky letter at the left canvas edge; that image is rejected and requires a narrow-screen text-fit correction before publication. The diagnostic's pass-through GL wrappers are not acceptance evidence.


## Portrait edge correction

The `f702` phone all-four capture at 390 × 844 showed the first Lucky Lucky letter outside the canvas; wallet clearance was correct. Candidate `1bff6179f6ae` preserves y306 and the59 px font, but fits only occupied outer Casino captions inward in portrait. Lucky Lucky uses center 220/maxWidth 320 and TriLux center 164/maxWidth 320; their 7 px stroke stays within the384 px texture. Main/Buster, desktop captions, circles, chips and hit targets retain their previous values. The drawing cache includes the portrait fitting flag, so orientation and world changes repaint.

CPU projection predicts positive clearance for common320×568 through430×932 phone profiles and768×1024 tablet portrait, but this is not visual acceptance. An unusually narrow 320×844 ratio still projects about2CSSpx beyond the edge because the existing table span is clamped; that remains a separate layout limitation. Actual 390×844 normal, world-return, orientation-return, large-payout and split images subsequently passed the scoped gate. Returned portrait pixels were identical; real payouts and split preserved the expected $22,400/$21,400 balances, with clean GL/console/page/HTTP/request results. The split Lucky Lucky initial L is present at native x1–2, but has minimal edge clearance and very small type. See [the final acceptance receipt](WORLD_001_ACCEPTANCE.json). No broader lifecycle or desktop pass is being rerun solely for this portrait-only text change.
