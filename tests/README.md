# Table and audio regression tests

Run from the repository root with Python 3 and Playwright.

```sh
python -m pip install playwright
python -m playwright install --with-deps webkit chromium
node --test tests/journey.test.cjs tests/session-guard.test.cjs tests/save-store.test.cjs
python -m unittest discover -s tests -v
QC21_SESSION_BROWSER=chromium python -m unittest discover -s tests -p test_session_safety.py -v
```

## Daily Challenge

Run `node --test tests/daily.test.cjs` for shuffle and replay rules. Run `python -m unittest discover -s tests -p test_daily.py -v` in WebKit and repeat with `QC21_SESSION_BROWSER=chromium`. The Original 2D tests use fixed local dates and randomized bets and actions. Each real settlement is compared with replay before the table clears. They also cover an interrupted split, ownership transfer, pausing, a midnight finish, offline delivery, friend names, privacy, focus and save repair. For the rankings endpoints, run the Worker tests in [worker/README.md](../worker/README.md).

## Training room

`tests/test_training.py` has 33 tests in Original 2D. They cover the four tabs, keyboard navigation and return paths, deck estimation and save repair, picture flashcards and answer records, the laptop chart and hidden answers, practice restart confirmation, test count checks, the guided hand, lesson pictures and mastery, coached shoe isolation and settlement, visible-card counts, high-count shoes, the 60-hand test and Ready badge, workout scoring and resume, unique questions, keyboard focus, the guard for a saved hand, phone touch targets and card size, the bet ramp, Learn and Speed modes, and migration of older saved progress. It uses WebKit by default.

```sh
python -m unittest discover -s tests -p test_training.py -v
QC21_SESSION_BROWSER=chromium python -m unittest discover -s tests -p test_training.py -v
```

Club levels: `node --test tests/club.test.cjs` covers the level curve, points paid once per round and per new training best, unlock order and future saves. `tests/test_club.py` (3 tests, Original 2D) checks the home badge at five sizes, locked frames, decks and chips staying locked, a saved locked look falling back, a round's points counted once across reload with one level-up message, and unlocked frames, dealer looks, four-colour cards, card backs and chips applying at the table and in Training.

```sh
node --test tests/club.test.cjs
QC21_SESSION_BROWSER=chromium python -m unittest discover -s tests -p test_club.py -v
```

## Hand focus (CAMERA-004)

`scripts/check_hand_focus.py` plays a real round in Chromium WebGL. It checks that betting keeps the room view, the dealt hand frames the cards closer, every card, occupied wager and all six wallet chips stay on screen, Reset returns to the hand framing, and `QC21Scene.handFocus=false` holds the room view.

```sh
python scripts/check_hand_focus.py --profile phone --output /tmp/qc21-focus
python scripts/check_hand_focus.py --profile phone --sides --output /tmp/qc21-focus
```

## Hosted-table layout acceptance

`scripts/check_desktop_layout.py` uses the production page and actual Chromium WebGL in an isolated browser, with the existing local relay fixture and an intercepted clipboard. It checks the hosted code's readable header placement and Players/invite access, native wagers, action reachability and a crowded four-hand split. It also checks phone orientation changes, Original 2D compatibility, deliberate no-WebGL fallback, and occupied side wagers through split settlement. The deterministic shoe is prepared while Home is open, before its first renderer paint (Home may already allocate a canvas). Screenshots and JSON reports record the observed layout and runtime hashes; software rendering does not establish physical-device frame rate.

```sh
python scripts/check_desktop_layout.py --profile phone --output /tmp/qc21-desktop-phone
python scripts/check_desktop_layout.py --profile laptop --output /tmp/qc21-desktop-laptop
python scripts/check_desktop_layout.py --profile phone --view classic --output /tmp/qc21-desktop-2d
python scripts/check_desktop_layout.py --profile phone --scope split-sides --output /tmp/qc21-desktop-sides
python scripts/check_desktop_layout.py --profile small-phone --view fallback --scope split-sides --output /tmp/qc21-desktop-fallback-sides
```

The **Hosted table layout evidence** workflow records representative phone, narrow-phone, landscape, tablet and laptop cases across its dated runs. Its current matrix checks the startup loading order against the candidate and an exact old-index negative control while the normal portrait tablet round retains its separate run; other completed cases retain their original reports. `--device-scale-factor` changes raster density only, and reports record requested/observed DPR and canvas/CSS dimensions. The solo header inventory still requires only the visible wager/turn and Menu controls; shared-table visibility and code lifecycle are checked separately.

`--scope startup` holds delivery of the actual deferred renderer and delays delivery of an actually granted native session lock until the document is interactive. It records that delivery and the real sceneApply queue before releasing the renderer. The production callback and lock ownership are preserved. After release, the candidate must mount real WebGL and preserve the untouched game. The paired `--startup-reference <40-character-SHA> --expect-startup-blocked` control serves that commit's exact index while retaining current asset bytes; it must reproduce an available renderer API with no mount or frames after load. Reports distinguish the served index from checkout source hashes. This checks a startup-order correction, not physical tablet performance.

## Chip artwork acceptance

The standalone **Chip realism evidence** workflow runs the selected checkout in fresh, isolated browsers. Chromium covers all five chip collections and all six denominations in Original 2D and actual WebGL at desktop 1366×768 and phone 390×844/DPR2. A 1024×768/DPR2 tablet job checks gilded chips in actual 3D. WebKit checks every collection and the custom materials on the phone layout. Its separately pinned baseline is the prior published runtime from main `65af03b56f39ab6c1ab5c7cde6b581d5a0b370cd`.

The real-WebGL desktop and phone coverage is partitioned into five single-collection cases, one custom-material sequence and three gameplay cases per profile. The gameplay cases cover Undo/drag/refund and saved wagers (`--scope drag`), a split with both hands doubled plus payout/clear/reload (`--scope round`), and all side payouts plus opponent bankrolls (`--scope sides`). Each independent round starts with a real $25 wager and the same saved shoe; `all` and `play` still run the original connected sequence with its carried bankroll. All original assertions and captures are retained.

The workflow has 22 candidate cases and one baseline case, each with a unique artifact name. Measured software-rendered single-collection jobs completed their wager checks but exhausted 480 seconds during the final screenshot. A split-round job completed its payout and clear checks after a 136-second payout-image readback, leaving five seconds for its preserved reload check. Spot and split-round cases therefore have a bounded 600-second process deadline, 630-second outer timeout, 11-minute check step and 20-minute job. Other candidate cases retain the 480/510-second process limits, nine-minute step and 15-minute job. Gameplay was partitioned after both complete sequences reached the final split payout capture at the 480-second deadline. The final acceptance receipt must compare the fetched atlas byte hashes across all five successful collection cases for each profile, require five distinct atlases, and verify matching runtime source hashes throughout. This preserves the cross-collection assertion when browser cases or harness revisions run independently.

The Chromium Original 2D desktop job first runs `node --test tests/chip-gesture.test.cjs` against the extracted production gesture handlers. This focused regression checks native event timing so delayed pointer-up processing cannot turn a short tap into a hold and suppress its wager. The browser cases then exercise the real controls and retain their exact single-activation bankroll checks.

Saved-shoe reloads allow a bounded 150 seconds for navigation commit; settled-payout reloads retain 75 seconds. Both then require the active game/session, actual scene and loaded assets before checking saved state. The allowances follow observed Chromium reloads that returned the local document immediately but committed after 48.7–50.6 seconds for split fixtures and 89.3–100.3 seconds for side-bet fixtures; shorter navigation limits had already failed before those pages initialized normally. All readiness, accounting and whole-case deadlines remain active. Reports record document/script navigation events; failure document, game, control and pointer diagnostics are independent so a missing game object cannot prevent an actual page capture.

```sh
python scripts/check_chip_art.py --view classic --profile desktop --output /path/to/chip-evidence
python scripts/check_chip_art.py --view cinematic --profile phone --output /path/to/chip-3d-evidence
python scripts/check_chip_art.py --view classic --profile phone --browser webkit --scope designs --output /path/to/chip-webkit-evidence
```

`--executable` selects a separately installed browser; otherwise the utility uses Playwright's installation. Each report records the runtime/build hashes, exact browser, viewport, completed operations, errors and image hashes. The real-WebGL jobs require a ready mounted scene, check GL errors and reject a black table or fallback. Software rendering does not certify physical-device GPU speed. Full-page captures are unmodified game output. The labeled artwork specimen is produced by the same runtime art module and supplements, rather than replaces, the real table images.

Each collection is selected through Casino Maker. The check requires the six denomination samples and wallet controls, occupied wager stacks and dealer lanes, and verifies that the shared artwork reaches the actual surfaces. Every denomination is placed with a real click or tap and cleared with exact bankroll assertions. The customization sequence edits real color inputs, verifies the original-to-ceramic switch, captures all four edge patterns and checks reload persistence. Original 2D frames use the accepted layout helper's actual rectangle, label and control checks.

The full Chromium scenarios also check Undo, canceled and completed refunds, saved wagers, a deterministic split with both hands doubled, one payout and one journal entry, clearing and reloading the payout, exact Lucky Lucky/TriLux/Buster settlements and opponent bankroll stacks. Only the next cards in the saved shoe are selected by fixtures; production settlement functions are unchanged. Mobile Chromium uses trusted touch input for drag/cancel; ordinary pointer input is used on desktop. Any synthetic cancellation coverage is explicitly labeled in its report. Progress and available images are uploaded even when a check fails, and visual review is still required before publication. This utility does not change the existing general test inventory.

## Mounted Maker option checks

`scripts/check_chip_options.py` checks visible option changes without reopening or replacing the scene. The **Mounted chip option evidence** workflow runs on pushes to `codex/chip-options` and by manual dispatch: Original 2D on phone, actual WebGL on phone and desktop, and one pinned old-renderer desktop negative control. It reuses the chip harness's isolated checkout, native input, saved-state and error collection helpers; it does not rerun the gameplay or denomination matrices. Each job has a 600-second process deadline and 630-second outer timeout.

Normal pushes and every manual dispatch run all four cases. An explicit `[options-remaining]` marker in a push's head commit message runs only 2D phone and the old-renderer negative control, for a follow-up that retains the two completed actual-3D candidate cases at the same verified runtime. Record both runs and harness revisions in combined evidence; the marker does not make the partial run a complete acceptance by itself.

The candidate starts with an existing $25 wager, opens Maker once, and uses native controls to establish Neon circuit, Wide inlays and Original equipment. It captures a repeated unchanged frame, then checks Neon→Gilded→Neon and Wide→Solid→Wide. Equipment uses Original→Chrome→Original on phone and Original→Chrome→Brass→Smoke→Original on desktop. Actual compositor pixels are compared in observed 2D element bounds or live projected 3D chip, shoe and discard bounds. Labels, stored values and generated atlas hashes alone cannot satisfy the visible-change gate. A change must exceed both a minimum RGB/pixel-count difference and five times measured same-state noise; restoration must fall within the recorded tolerance. Equipment changes must preserve chip pixels and artwork bytes. The narrow tray apron remains supplementary because it is only a few pixels high in the preview.

The 2D discard is clear acrylic with mostly empty pixels inside its element bounds. Its comparison uses the frame defined by the shipped `img/discard.webp` alpha of at least 64, before mapping through the observed CSS contain/center layout and transform. Fixed 8×8 sampling retains compositor pixels with at least half of their area in that source frame. The same support and unchanged noise/change/restoration thresholds apply to every comparison. Reports keep the complete unmasked metrics, original screenshots, source hash, observed CSS geometry and mask PNG/hash. This measures the subtle painted-frame response without counting the unchanged felt interior or choosing pixels from an option difference.

The check requires the same mounted canvas, actual WebGL without fallback, and a new native render frame after each changed option. It does not call a redraw hook during the option sequence. Reduced-motion preferences and the existing static lighting/motion settings provide the noise control; it does not replace the application's clock or mutate render state. Closing Maker must retain the new wallet/existing-wager appearance while the committed shoe, bankroll, inventory, rules, other view's saved appearance and history remain unchanged. Reports retain source/helper hashes, browser and renderer details, exact pixel metrics, region bounds, PNG hashes, saved-state fingerprints and failures. Images still require independent visual review.

First opening Maker calls the existing `studioProfiles()` helper, which initializes a missing appearance library to an empty list. The check records the full before/after state and recursive diff, permits only that exact missing `profile.set.studioLooks` to `[]` initialization, then preserves the entire post-open state, including that library, for every option. Any other state change fails with complete before/after diagnostics; no game or additional library fields are ignored.

The separate negative control loads published commit `6281f23391c678c6bc7a7452dbd90ef7201c7391` and stages the same native $25 wager before its state baseline, committing existing startup defaults through normal game input. Its Equipment select and saved values must change, but its actual equipment pixels are expected to fail the candidate visible-change assertion, then restore to the original image. A successful negative-control report means that this specific old no-op was detected; it is not candidate acceptance and does not accept a renderer fallback or a navigation/capture error.

```sh
python scripts/check_chip_options.py --view classic --profile phone --output /path/to/options-2d
python scripts/check_chip_options.py --view cinematic --profile desktop --output /path/to/options-3d
```

## Wallet visibility through a hand

`scripts/check_wallet_visibility.py` runs two isolated Grove phone contexts in actual Chromium WebGL: a zero-$500 wallet and an equal-value wallet holding one $500 chip. Both begin at $7,644.50, place a $200 wager through two native $100 taps, and play the same saved-shoe loss. The check observes all six denomination controls before Deal, during the player decision, at the held result and after reopening betting. Inventory counts and exact cents must agree; every control remains disabled and unpickable during the hand, and a native tap on the visible $500 selector must preserve the complete game and save. One $200 loss and one history entry must be the only accounting change.

The **Wallet visibility evidence** workflow runs only this focused check on pushes to `codex/wallet-chip-visibility` or manual dispatch. Its candidate and pinned production `316f6a3d5258fec66dc7cbfdda582ab17644e61e` jobs each retain six full visible screenshots and source/harness/inventory evidence. The negative control must reproduce exactly the zero-$500 disappearance during the active/held hand, while its held-$500 control remains visible; a fallback, unrelated missing selector, input or accounting failure cannot count as that expected result. Phase observations use normal application paints without a forced redraw. Each job has a 600-second process and 630-second outer deadline. Independent image review remains required.

```sh
python scripts/check_wallet_visibility.py --output /path/to/wallet-visibility
```

## Player Journey goals and earned designs

`tests/journey.test.cjs` tests the shipped pure model: finite milestone totals, honest completed-history migration, unique round IDs across reload/duplicate/long-history sequences, monotonic awards, malformed input, immutable rewards, future schemas and exact 100/350/700/1,200-point boundaries. The session fixture still extracts the production save functions and holds Journey before initialization; the separate Journey integration cases exercise initialized progress in the real app.

`tests/test_journey_integration.py` uses native game controls and the canonical save at a secure isolated origin. Seven methods cover lesson completion/replay and paused-workout continuation; round settlement/Next/reload; held-result reload; active-hand named design save and earned-look application; honest legacy facts and all milestone mappings; stale-tab takeover; and a failed settlement write followed by native **Retry saving**. Test fixtures prepare recorded legacy evidence or upcoming saved-shoe cards. They never call production award or settlement functions to earn progress.

The **Player Journey evidence** workflow has bounded, independently uploaded scopes. `[journey]` runs the complete focused gate; `[journey-integration]`, `[journey-ui]`, `[journey-scene]` and `[journey-offline]` select one browser scope. Manual dispatch can narrow a UI follow-up to one profile or an integration follow-up to one method. Phone/laptop Home captures also verify the new entry’s44px reachability and every rendered text range inside its card. UI captures use Home at 320×568, 390×844, 844×390, 768×1024 and 1366×768, with actual controls, focus/keyboard checks and Original 2D/fallback reward use. One actual WebGL scope applies an earned design during a deterministic hand, compares protected canonical and live game state, records visible pixel change, then settles exactly once. Reports retain source/build/harness identities, original screenshots, checks, state and failures. Chromium scene captures use the existing project’s CDP compositor viewport method with 90-second calls, matching the accepted desktop screenshot allowance while retaining the 360-second whole-case deadline; original PNG dimensions must equal the viewport. The scene fixture waits for the first native update probe to finish before reloading its prepared shoe, avoiding an interrupted startup probe without suppressing requests or changing the asset-error gate. Primary failures are persisted before diagnostics and remain authoritative if final fixture checks also fail. Screenshots require visual review; DPR1 software-rendered evidence does not certify physical-device performance.

```sh
node --test --test-timeout=20000 tests/journey.test.cjs tests/session-guard.test.cjs tests/save-store.test.cjs
python scripts/check_journey.py --scope integration --browser chromium --timeout 360 --output /path/to/journey-integration
python scripts/check_journey.py --scope ui --browser chromium --timeout 240 --output /path/to/journey-ui
python scripts/check_journey.py --scope scene --browser chromium --timeout 360 --output /path/to/journey-scene
python scripts/check_journey.py --scope offline --browser webkit --timeout 180 --output /path/to/journey-offline
```

Journey's model, UI and stylesheet must all be included in content versions (which is how the offline helper finds its core files), the build fingerprint, the public release and native copy resources. The existing offline reload test fetches both plain and page-versioned Journey assets with the network disabled. Native resource validation compares copied bytes with source.

## Parallel CI groups

CI runs the same browser tests in five independent jobs, with sibling jobs allowed to finish if another fails. The three general WebKit groups cover 122 tests. The session group runs 13 tests in WebKit and the same 13 in Chromium. This covers 135 WebKit tests in total. These counts can change as tests are added.

| Group | Browser | Current tests | Command from the repository root |
| --- | --- | ---: | --- |
| Worlds | WebKit | 29 | `python scripts/run_browser_tests.py worlds` |
| Core and platform | WebKit | 69 | `python scripts/run_browser_tests.py core` |
| Shared tables | WebKit | 24 | `QC21_SERVICE=http://127.0.0.1:8787 python scripts/run_browser_tests.py shared` |
| Session safety | WebKit | 13 | `QC21_SESSION_BROWSER=webkit python scripts/run_browser_tests.py session` |
| Session safety | Chromium | 13 | `QC21_SESSION_BROWSER=chromium python scripts/run_browser_tests.py session` |

The shared CI job also runs the Node save/ownership tests and the Worker's API tests. It starts the local Worker before the browser tests. The runner refuses to execute this group without `QC21_SERVICE`, so the real service integration test cannot silently skip.

Every group validates that the manifest in `scripts/run_browser_tests.py` includes every `test*.py` module exactly once and that its test IDs and counts match full `unittest` discovery. Assign new modules to a group in that manifest. To check inventory without launching a browser, run `python scripts/run_browser_tests.py --check` after installing Playwright. Existing full-discovery commands remain available for local use; they skip the service integration test when `QC21_SERVICE` is unset.

## Original 2D baseline inventory and images

The independent `Original 2D layout evidence` workflow runs desktop 1440×900 and phone 390×844 capture jobs in parallel. It is not queued behind the 3D/Christmas capture or the session suite. Each job uses pinned main `7da4446557f6d815e9793669c6ebf38d594cf39d` and records all 12 Original 2D design presets in betting and deterministic active-hand states: 24 full-page images per size. The actual Casino Maker controls select each preset; a real mouse click or touch wager and Deal produce the active hand. Each style change must preserve the hand and bankroll. The report also inventories all game-table rule options from the live UI and game state.

```sh
python scripts/check_table_2d.py --root /path/to/pinned-checkout --output /path/to/evidence --label baseline --profile desktop
python scripts/check_table_2d.py --root /path/to/pinned-checkout --output /path/to/evidence --label baseline --profile phone
```

The utility serves only the selected checkout at `http://table.test`, blocks external requests and service workers, disables anonymous hand sharing, and asserts Original 2D with no mounted 3D canvas. It records runtime/build hashes (including any `table-2d.css`), browser version, control reachability, actual text bounds, page/console/local-asset errors and image hashes. No production game state is used or changed. Geometry in a baseline report is an observation, not candidate acceptance, and the images still need visual review.

Progress JSON is saved before every browser operation. The process and CI step have separate deadlines, leaving time for the always-run artifact upload even on failure. Available images and reports are retained for seven days as `table-2d-baseline-desktop` and `table-2d-baseline-phone`. This standalone utility does not change the 98-method browser-test inventory.

Captures wait up to eight seconds for the game's own transient toast to expire, without hiding or removing it. A toast still present after that bound is recorded as a capture warning and remains in the image. Failures also attempt a bounded screenshot and live state/geometry record before closing the isolated context.

### Candidate acceptance

The same workflow runs independent candidate jobs with `--acceptance`. Chromium covers all 12 designs at desktop 1440×900 and phone 390×844, plus representative House Classic, Royal Gold and Christmas designs at laptop 1366×768, small phone 320×568, short 390×667, safe-inset 390×844, landscape 844×390, small landscape 568×320, tablet 1024×768 and wide desktop 1920×1080. WebKit uses two independent phone 390×844 jobs: all 12 design/geometry captures, and the three representative designs with the complete gameplay/orientation sequence. All assertions and design coverage remain present across the two jobs. The safe-inset fixture uses the existing `window.__ins` test hook with 47px top and 34px bottom insets.

```sh
python scripts/check_table_2d.py --output /path/to/evidence --label candidate --profile phone --acceptance
python scripts/check_table_2d.py --output /path/to/evidence --label candidate --profile small-phone --presets representative --acceptance
python scripts/check_table_2d.py --output /path/to/design-evidence --label candidate --profile phone --browser webkit --scope designs --acceptance
python scripts/check_table_2d.py --output /path/to/play-evidence --label candidate --profile phone --browser webkit --presets representative --acceptance
```

Geometry gates use live browser rectangles and text ranges. They require visible controls inside the viewport and reachable at their centers, actionable mobile targets at least 44×44 CSS pixels, no text clipped by the viewport or a scrolling/clipping ancestor, no overlapping labels, no cross-hand or hand/footer overlap, and no horizontal document overflow. Portrait layouts additionally require at least 6px vertical clearance between the dealer cards and every player/opponent hand; landscape and Sideways use separate columns. Chips that are disabled and wager spots that are only displaying an active hand do not receive an interactive touch-size requirement. Overlap among cards in the same fanned hand remains intentional. Violations accumulate while images are captured, then fail the job; a failed geometry check is never labeled a visual pass.

The first native hand badge receives its own capture before expiry. Its real toast must remain in the viewport and clear the cards, wager spots and controls. The ordinary matched views then wait for it to expire. These checks observe the game's existing badge behavior without injecting text or changing its DOM/styles.

Each capture asserts which surface is active. Home and Training use their own navigation reachability checks; the table intentionally remains rendered but inert behind Home, so its covered controls are not treated as active wagers there. Every betting and active-hand capture still requires the table surface and all table geometry gates.

Held-result badges receive the same text-bound and clipping checks as wagers, and individual result words may not split across lines. Opponent names may use deliberate single-line ellipsis only when the full name remains in a title or accessible label; their visible text bounds are then measured while the full text and unclipped ranges are retained in the report. This exception does not apply to bankrolls, wagers or payouts.

The round summary's actually visible text must fit inside its reserved `.mid` region and clear dealer/player hands, wallet chips and other measured labels. Hidden full/compact copies are excluded by their real rendered visibility; native result visibility and animation behavior are preserved. This gate applies to the existing held-result captures and does not add scenarios.

Visible controls, including disabled wallet chips, must fit inside every clipping ancestor. Main/side amounts may not overlap wallet chips. The gameplay sequence also opens Lucky Lucky's paytable through its actual info icon and uses Close to return, requiring identical game state and selected wager before and after. The two compact combined-state rounds repeat this real interaction at the info icon's moved active-list position, where there is no selected wager during play.

The 568×320 and 320×568 profiles retain the original five-player Main-only round, then append one five-player round with Main $25 and $5 on each side bet. They capture occupied bets, the active hand, six cards after four real Hits, and the held result. The fixture loses all four wagers against dealer 21; the bank must move from $1,096,975 to $1,096,935 and exactly one new journal entry must record Main −$25 and each side −$5. This combines the compact layout's occupied-side branch with multiple players without adding a matrix job or replacing the existing accounting checks.

The WebKit split follows measured candidate1 timing in run `49219425424`: its 30 images took about 240 seconds including a 20-second wait caused by the harness failing to use the selected Keep cards setting's Next hand control. That navigation omission was corrected without changing gameplay. Separate design and gameplay jobs preserve coverage and leave margin within each 300-second process deadline; no browser or assertion is skipped. Their artifacts are `table-2d-webkit-phone-designs` and `table-2d-webkit-phone-gameplay`.

The same focused workflow has one independent `Existing 3D camera regression (WebKit)` job for `CinematicTableTests.test_live_camera_keeps_cards_on_the_table_and_split_play_available`. It runs that existing method alone, requires exactly one successful test and zero skips, and always saves `table-camera-regression-webkit` progress/result JSON and its unittest log. A fallback WebGL skip is a failed gate. The final Reset View check waits for a rendered frame and measured DOM-target alignment before retaining its original viewport, picking and accounting assertions; it does not change the renderer or expand the 2D matrix.

The candidate uses real mouse clicks on desktop and trusted taps on phone/tablet to wager, undo, clear, Deal, Split, Hit, Stand and Next hand. Each wager first verifies that its centre tap selected the requested circle without opening a paytable or making the app inert; geometry also records the centre hit target so an overlapping info control cannot count as a reachable wager. Saved-shoe fixtures choose cards without changing production rules. It checks exact bankrolls after a two-hand split, an eight-card hand and a maximum four-hand split; occupied floor/high/custom rule tables; a one-million-dollar isolated test bankroll and actual suited-sevens/TriLux payouts; four computer opponents with long names and a six-card player hand; and active-hand portrait/landscape/portrait plus Sideways on/off preservation. Held result screens are captured before using Next hand. The desktop/laptop/wide jobs also capture Home and Training, verify their navigation, and return to the same game. Original 2D/no-canvas assertions remain active throughout. Full-page evidence and progress are always uploaded as `table-2d-{browser}-{profile}`. A successful script still requires image review before publication and does not certify a physical device.

## Coverage

WebKit opens the local checkout in a fresh mobile browser context for each test. The card fixtures set the next four cards of a saved eight-deck shoe and use the table controls to play. The suite checks the shoe inventory, hand journal, net payout, blackjack announcement, insurance decision cost and recovery after reloading a settled hand. The portrait status test opens the table details and checks the wager, hand total, dealer upcard and final result. A touch-pointer test checks a canceled chip drag and a completed refund across a reload.

The audio tests decode the shipped recordings and render game cues, synthesized fallbacks, and muted playback in WebKit. The Now Playing test plays the ambience track and inspects the title and artwork published for a dealt hand. The iPhone system interface and its speakers require a physical device to verify.

The session-safety suite opens multiple desktop tabs in the same isolated browser context to check ownership, staged wagers, saved hands, and deliberate keyboard actions. A delayed-owner case holds the handoff response past the wait deadline and checks that the original Continue request safely finishes without another click or duplicate settlement. It uses Original 2D with WebGL disabled, so these checks cover persistence and input rather than graphics. It runs with WebKit in normal discovery and with Chromium in the dedicated command above. Set `QC21_CHROMIUM_EXECUTABLE` only when using a separately installed Chromium executable. Multiplayer tests use separate contexts for separate players, so local session ownership is not confused with account or device synchronization.

## Comparable world screenshots and renderer checks

### WORLD-002 focused comparisons

`World realism evidence` runs on an explicitly marked push to `codex/world-002-realism` or a manual mode selection. A `[world-baseline]` push captures published source `5343649f2063f316e6dcbddc533f427b8742d833`; `[world-candidate]` captures the current checkout. The unchanged harness runs thirteen independent render jobs: all six worlds at desktop 1366×768/DPR1 and phone 390×844/DPR2, plus Casino tablet 1024×768/DPR2. Ordinary branch pushes do not start another matrix.

The targeted `[world-refine]` push marker (or manual `refine` mode) runs the five non-Casino worlds at desktop/phone plus the same lifecycle gate: ten render jobs and one lifecycle job. It changes only matrix selection, with identical assertions, captures and deadlines. Completed Casino evidence may be retained only with an explicit source/asset applicability audit; it is never relabeled as a capture of a different commit. Earlier technical passes and visually rejected appearances remain separately recorded. Normal baseline and candidate modes retain their full thirteen-case coverage.

```sh
python scripts/check_world_realism.py --root /path/to/pinned-production --baseline --world casino --profile phone --output /path/to/baseline
python scripts/check_world_realism.py --world casino --profile desktop --output /path/to/candidate
python scripts/check_world_realism.py --scope lifecycle --output /path/to/lifecycle
```

Each render case uses a fresh synthetic $1,000 wallet, sharing off, blocked external requests and service workers, reduced motion and the actual native Maker world preset. A native $25 wager leaves $975. The seated PNG contains the unmodified full visible viewport and gameplay UI. Native camera controls and keyboard orbit/zoom produce a second actual WebGL-canvas PNG, explicitly excluding page UI; native Reset must restore the seated anchors. All game/save fields and the selected appearance remain unchanged during camera operations. Candidate controls must remain inside the viewport and reachable. Baseline geometry is recorded as observation, never candidate acceptance. Real WebGL, error-free local assets/graphics, nonempty pixels, unchanged sources and the existing Casino black-table gate are mandatory in both modes; fallback cannot pass.

Candidate desktop jobs additionally save the actual Maker canvas and derive a 640×400 WebP by a recorded centered aspect-preserving crop/resample. The original PNG, crop rectangle and both hashes remain in the report. These are actual-render thumbnails, not independent illustrations. Normal native-change paints are observed before the canvas utility requests its readback frame; a forced redraw cannot satisfy the native world-repaint check. Canvas images do not establish UI layout. Every expensive operation has persisted progress and timing. Runtime, helper, all world/material assets, requested local files, graphics implementation, draw calls/triangles/textures, state, errors and PNG identities are retained. Visual review is still required; script completion is not a realism or physical-device performance certification.

One separate candidate desktop lifecycle job carries a deterministic active $25 hand through all six worlds, repeated warmed Casino returns, two Original 2D/3D destroy/remount cycles, actual context loss/restoration and post-restoration world/resource cleanup. It keeps exact saved-game invariants, stable repeated texture counts, one mounted canvas, clean GL errors and the existing restoration pixel MAE≤2 gate. An unsupported context-loss extension fails this requested gate rather than claiming recovery. The preserved split hand must settle to exactly $950, Next must not repay it, and rendering must stop at rest. The full existing smoke and browser suites remain unchanged; this focused workflow does not implicitly rerun their other scenarios.

Every job has a 600-second process deadline, a 630-second outer deadline, an 11-minute check step and a 20-minute job bound. Available reports and images upload even on failure under `world-{world}-{profile}` or `world-lifecycle` for seven days. A timeout remains a failure and cannot supply completed acceptance.

The standalone world utilities require Playwright and an actual Chromium executable. They serve the selected local checkout at `http://table.test`, block external requests and service workers, disable anonymous hand sharing, and use a fresh profile for each screen size. They require real WebGL; a fallback canvas is a failure. These utilities do not add methods to the CI test inventory.

Capture a baseline from a detached worktree at a known commit, then capture the candidate with the same arguments and a different output directory and label:

```sh
python scripts/capture_world.py --root /path/to/checkout --output /path/to/evidence --executable /path/to/chromium --label candidate --orbit
python scripts/smoke_world.py --root /path/to/checkout --output /path/to/evidence --executable /path/to/chromium --label candidate
```

`capture_world.py` uses desktop 1366×768, wide 1920×1080, phone 390×844 and tablet 1024×768 profiles. Phone and tablet use device pixel ratio 2; the other profiles use 1. `--orbit` adds the same desktop orbit and Casino Maker views. `--profiles desktop,phone` selects a subset. The JSON report records internal canvas size, graphics implementation, draw calls, triangles, textures, page errors, console warnings/errors, failed local assets and WebGL errors alongside each screenshot. Its initial elapsed time includes software rendering and screenshot readback, so it is not a device loading benchmark.

`capture_world.py` takes whole-page screenshots. The lifecycle smoke exports actual WebGL-canvas pixels in the render frame and labels its images accordingly; page UI is excluded from those images but is operated through its visible controls. This avoids a whole-page compositor capture timeout after reload that also reproduced on the pre-change baseline. Native readback timings are recorded as capture overhead, not physical-device FPS measurements. No game source or gameplay assertion is changed to obtain an image. `--thumbnail /path/to/casino-preview.webp` with `--orbit` exports the actual Maker canvas without design editing.

`smoke_world.py` defaults to desktop and phone. It carries one deterministic active hand through world changes, repeated returns to Grand Casino, two Original 2D/3D destroy/remount cycles, and reload; then it splits and settles the hand. It checks preserved gameplay state, stable return/remount texture counts, one mounted canvas, clean WebGL errors and a stopped render loop at rest. Before measuring world-return texture counts, it records the cold Casino count and visits Volcanic → Casino once. This initializes the shared stone rail texture and the current room's procedural floor upload, which can be absent on hidden startup before the scanned floor maps decode. A focused resource-identity audit confirmed those two bounded allocations and removal of previous rooms' floor textures. The measured return sequence still requires exact texture-count equality; it does not allow arbitrary growth. Desktop captures include left, right and rear orbits. The phone run also checks landscape and Sideways mode. Both utilities use ANGLE/SwiftShader, which provides actual software WebGL but does not certify physical Windows, phone or tablet GPU performance. Review the images as well as the JSON before treating a world change as visually verified.

The Chromium save-reliability CI job also runs `capture_world.py --profiles desktop,phone` after its session tests, using Playwright's installed Chromium. This gate checks actual Grand Casino rendering, including screenshot luminance that catches a black table even when WebGL reports no error. It uses unchanged runtime source and leaves the 98-test inventory intact. Screenshots and JSON reports are uploaded as the `casino-render-chromium` artifact for seven days, including available evidence when the capture fails. The longer gameplay and renderer lifecycle smoke remains a focused release check.

When `WEBGL_lose_context` is supported, the focused smoke also compares the rendered pixels and game state after restoration. It then changes Casino → Grove → Casino and destroys/remounts the scene once more. This catches stale disposal callbacks that can leave the restored image looking correct but raise WebGL errors when the old room or renderer is later released. It checks the old context's error state during destruction as well as the new scene, preserves the selected look across remount, and rejects console warnings/errors. An unavailable context-loss extension is recorded as unsupported, not a recovery pass.

The live-camera gameplay test records a separate seated home anchor after switching from Grand Casino to Grove. Grand Casino's portrait composition uses a lower camera pitch, so Grove's Reset View is compared with Grove's own home anchor. The original Casino reset checks, movement/reset thresholds, split-hand accounting, card placement and betting-target reachability assertions are preserved.

## Christmas lighting release evidence

`scripts/check_christmas_lights.py --baseline-root /path/to/pinned-checkout --output /path/to/evidence` uses Playwright's installed Chromium (or `--executable /path/to/chromium`). The Chromium CI job checks out baseline `d855400dbf8c5e3f43d9701d7fce1ac7cc8ef498` and runs this focused gate immediately after browser installation, before session tests. Available screenshots and the JSON report are always uploaded as `christmas-lights-chromium` for seven days, even when a check fails.

The gate saves matched full-page Lodge screenshots at desktop 1366×768, phone 390×844 and tablet 1024×768. Each candidate size uses the visible controls to place a $25 wager and turn Lodge decorations on/off/on; the wager, bankroll, shoe and history must remain unchanged. Desktop renderer draw calls must decrease when physical tree bulbs are off and return when they are on; narrower views record their counts because the tree can be outside their framing. Desktop evidence also includes camera drag/reset, every 3D world, Original 2D Christmas decorations and the return to Lodge. A separate context intentionally disables WebGL and checks that the fallback decorations still work. Only the expected WebGL-creation console messages are permitted in that fallback context. The real-3D checks hard-fail on fallback and reject page errors, failed local assets, WebGL errors and unexpected console warnings/errors.

Review the full-page images before publishing: canvas exports alone cannot demonstrate removal of a DOM light strand. The JSON records exact baseline/candidate commits, build markers, runtime hashes and browser/graphics implementation. This check validates software WebGL and responsive framing; it does not certify physical device performance or play a settled hand.

## CAMERA-001: trusted look-around input

```sh
python scripts/check_camera_look.py --profile phone --world casino --scope core --output /tmp/camera-phone
python scripts/check_camera_look.py --profile tablet --world casino --scope core --output /tmp/camera-tablet
python scripts/check_camera_look.py --profile desktop --world casino --scope core --output /tmp/camera-desktop
python scripts/check_camera_look.py --profile phone --world grove --scope world --output /tmp/camera-grove
```

The focused `camera-look.yml` workflow runs on `[camera-candidate]` pushes to `codex/camera-001-free-look` or manual dispatch. Its nine parallel cases contain three candidate Casino core profiles, one pinned old-release phone negative (`51bc4e348369bb9de01811eaeeaa8775b416665e`), and five lean phone world-view cases. A `[camera-touch-candidate]` push selects only the seven candidate touch cases, retaining the separately accepted desktop and old-source evidence under their actual source and harness identities. A `[camera-deck-candidate]` push selects only the existing Ocean (`abyss-phone`) and Astral (`orbital-phone`) world-view cases after their downward-view floor correction; all other completed cases retain their exact captures and scoped source-applicability evidence. The focused selection changes no assertion, image threshold or gesture. Each process retains a 600-second deadline, 630-second outer bound, 11-minute check step and 20-minute job limit. The tablet uses a 768×1024 physical touch viewport with Rotate enabled, exercising the 1024×768 logical scene and saved hand-signal preference. No production data or external table service is used.

A `[camera-tail-candidate]` push runs three bounded completion cases after the measured Casino phone/tablet core timeouts: phone `--scope hand-tail`, tablet `--scope touch-tail`, and tablet `--scope hand-tail`. Every case prepares the same isolated pair shoe, places the real native $25 wager and observes the seated camera before native Reset. The touch tail reuses the exact pinch/reverse-pinch, chip ownership, pointerCancel, next-drag recovery and Reset checks, then deals the prepared pair and verifies its exact stake/cards. Each hand tail natively deals that same pair and runs the original active-hand up/down, keyboard, Reset, complete-save and disabled-chip checks; the tablet also verifies temporary signal override and saved signal restoration. Only the two missing `reset-active-hand` PNGs are captured. The seven existing prefix images and their passing assertions retain their original incomplete reports; the failed cases are never relabeled as passes. A combined acceptance must explicitly require the phone hand tail and both tablet tails to close the remaining obligations. The touch tail records vertical gaze as unexercised rather than treating an empty set of vertical checks as a pass. All original full-core/world sequences, assertions, native endpoints and 600-second process limits remain.

A `[camera-input-diagnostic]` push runs only the same bounded Grove phone world case. It records compatibility touch/mouse/click events before and after application listeners, calls through the original Menu handler, and Menu class transitions. A three-second visible-dialog check attributes a failed Menu activation directly; the observer never cancels or substitutes an event, retries an action, or changes game state. This diagnostic does not replace any of the nine acceptance cases. The original instantaneous swipe produced no post-swipe compatibility click, and the later synthetic-tap command also failed on a fresh isolated button. The working observed driver uses one persistent CDP session, raw touchStart/touchEnd separated by50ms, and eight linear motion steps at30ms intervals with120ms stationary dwell plus a final stationary move before release. Drag, pinch and reverse-pinch keep their original endpoints and ownership checks; cancellation still sends an actual touchCancel. The probe establishes the timing correction for this reproduction without claiming an internal fling mechanism was observed. The shared helper's default method retains its exact existing Playwright touch call for all other harnesses; application input handlers remain unchanged.

`[camera-touch-probe]` runs one diagnostic job capped at 180 seconds. `python scripts/check_camera_touch_probe.py --output /tmp/camera-touch-probe` compares ten fresh-context native input paths: Playwright tap, serialized 50ms raw CDP tap, concurrent Playwright-shaped raw CDP pair, explicit touch emulation, mixed swipe/tap clients, one-client swipe/tap, the synthetic-tap command, an eight-step raw swipe over about240ms, that same swipe with120ms stationary dwell plus a final stationary move, and a native touch scroll with `preventFling:true` and `speed:800`. Every swipe variant retains the fixed650ms gap before its single intended tap; the three added motion variants use the raw50ms tap. The probe records viewport/page scroll, trusted click-handler counts and unmodified native event traces, then confirms an observed working driver on the real isolated 2D Home button. No DOM click, action retry, runtime change or WebGL acceptance is involved; negative driver observations are retained instead of assuming a successful protocol command generated a click.

The observer passes every WebGL call through unchanged and records the view/projection uniforms used by an actual visible/default-framebuffer draw. A pose requires a subsequent normal rendered frame and a fresh matching draw; shadow/reflection uploads and stale draws cannot substitute for a sky-only frame. Uniform values may be reused only by the actual current program/draw, as WebGL legitimately caches identical values. Tests derive true gaze elevation, yaw and camera position from those rendered matrices. They never call a camera mutation API to establish input success. All cases require real WebGL, same-canvas continuity, source/asset/helper/image hashes and no unexpected application, console, request or graphics errors.

The Astral true-up canvas uses a predefined sparse-star oracle: a fresh visible draw of its 4,200-point source geometry in the same camera frame, dominant RGB within two levels of `#020611`, more than 90% matching background pixels, at least 16 bright pixels with every channel at least 32, at least one bright pixel in each outer quadrant excluding the central 10% cross, and nonzero variance. Full RGB statistics and the original PNG remain in evidence. Every other image retains the existing standard-deviation threshold above 3, including Casino and Lodge ceilings. The star rule does not substitute for the fresh camera, elevation, fixed-eye, input or saved-state checks.

Native downward/upward drags must reach true upward/downward gaze beyond ±80° while keeping the seated eye fixed and staying below the pole singularity. Done must retain that gaze; native Reset must restore the current world's exact home matrices and reachable physical controls. Core cases also complete a continuous 360° horizontal sweep, verify native pinch or wheel zoom, retain chip ownership until a second finger cancels it for pinch, verify trusted pointer cancellation/next-gesture recovery on touch profiles, and preserve a prepared active hand through look and keyboard controls. The old phone case must reproduce the vertical-look contract failure while passing the same source, graphics, native-input and state-preservation safeguards.

Every gesture preserves the entire committed save, including its revision, and the live profile, wallet, wagers, shoe position, cards and phase. Seated and final active-hand Reset images include the unmodified visible UI. Up/down images are actual canvas exports, explicitly excluding page UI, and require separate visual review of newly exposed room surfaces. The five world-view jobs each retain home/up/down images, complete state equality and Reset checks without repeating unrelated gameplay. Lodge and the candidate Casino phone each record one actual Maker canvas at the already-open preview stage to inspect the new ceilings in the existing preview composition; the pinned old negative has no added Maker capture. These software-WebGL results do not certify physical-device frame rate or every possible camera position.

## CAMERA-002: Casino and Lodge at maximum camera distance

```sh
python scripts/check_camera_room.py --world casino --profile phone --output /tmp/room-casino-phone
python scripts/check_camera_room.py --world christmas --profile desktop --output /tmp/room-lodge-desktop
```

The focused `camera-room.yml` workflow runs five cases on a `[room-review]` push to `codex/camera-002-room-coverage` or manual dispatch: candidate Casino and Lodge on phone/desktop, plus the pinned old Casino phone. Focused retries can select only that old case with `[room-baseline]`, or only the four candidate cases with `[room-candidate]`. Unmarked documentation commits do not run the checks. The old source is the exact CAMERA-001 production commit `940fd8d18dc5739a43b815317485fe6069fa2880`; its test harness comes from the triggering branch and is recorded separately. Each process is capped at 600 seconds, with a 630-second outer bound, 11-minute check step and 20-minute job limit. It uses the existing isolated $1,000 synthetic wallet, sharing off, blocked external requests, actual Maker world selection and native $25 wager; it never opens the public game or uses production data.

Every case reuses `CameraCheck`'s observation-only visible WebGL view/projection matrices, native target validation, paced touch transport, mouse drag, complete-save checks and exact native Reset. Two actual **Zoom out** button activations must reach the source-defined distances: 18.75 then 23 for a home distance of 15, or 21 then 23 for Lodge's desktop home distance of 16.8. Native vertical drags expose Casino's ceiling and floor at maximum distance, with Reset between them; Lodge exercises its changed floor only. The test does not call a camera mutation API. Both sources must pass the existing free-look, fixed-eye, real-WebGL, graphics/console/request, source identity and save-preservation gates; the old negative differs only in its room-coverage expectation.

A passthrough observer retains the actual Three/root Scene from a guaranteed native switch into Casino. The isolated fixture initially opens Lodge; after installing the observer, the test selects Casino through Maker, then selects Lodge again for Lodge cases. This avoids dependence on whether the initial scene already built. A forwarding `Scene.onBeforeRender` callback observes the current real meshes and wraps the floor's existing compile callback only to read its completed shader and uniforms. Every original callback keeps its arguments, `this` and return value; no renderer constructor, geometry, camera, shader text or material setting changes. A 13×13 grid of rays derives from the view/projection matrices of the captured visible frame and intersects the actual floor or ceiling geometry. Candidate floor intersections also apply the observed shader's exact original-square/original-disk plus added-floor discard predicate and live normal uniform; missing uniforms and unexpected clipping are rejected. The same PNG independently counts pixels within two channel levels of the source `#070d11` clear background. Candidate surfaces require all sampled rays to be covered and at most 0.5% background pixels. The pinned old downward view must miss a ray and fail the same pixel threshold, including a background-colored pixel at a missing-ray sample. Its ceiling result is recorded under the identical gates and is not presumed to fail. Every surface PNG must still contain ordinary visible detail; unrelated blank images and errors cannot satisfy the negative control.

Six images per Casino case and five per Lodge case retain the initial/restored full seated view, initial/restored actual Maker canvas, and the required maximum-distance surface canvases. Reset and Maker must restore their exact original view/projection matrices. Their paired images must have mean absolute RGB difference no greater than 0.5 levels and no more than 0.5% of pixels changing by more than eight levels in any channel. Selecting the already-current Maker view has one existing `save()` call: each comparison entry must advance the saved revision by exactly one and preserve every other committed/live field, with full before/after states recorded. All subsequent camera operations preserve the entire committed save, including that revision; wagers, bankroll and selected appearance never change. Source, helper, served-asset, image and capture identities remain in each report; actual images still require visual review. This bounded two-room check does not certify other worlds, every combination of zoom and orientation, a physical iPhone/Safari, or physical-device frame rates.

### Lodge visible-ground correction

The first five-case run at `59eb5cad735208ee80fac67ced04401068e4745a` passed the structural floor and clear-background checks, but visual review rejected the Lodge floor view: its existing snow ring sat 0.015 units above the enlarged wood backing. The original reports and PNGs retain that technical pass and visual rejection. A structural floor hit alone does not identify the material visible in the PNG.

The additive Lodge gate reads all visible `keepFloor` ground layers, records their geometry/material settings and sorts intersections from the same captured rays. Transparent ground overlays are recorded separately; the test asks which opaque layer is visible first. The normal scene callback also observes the snow ring's normally compiled shader. Candidate snow must have the exact `lodgeSnowCutNormal` uniform and `dot(lodgeSnowXZ,lodgeSnowXZ)<=1223.6004 && dot(lodgeSnowXZ,lodgeSnowCutNormal.xz)<=0.` discard, with the live normal matching the captured eye and no unaccounted clipping planes. The visibility samples cover the viewer side from radius18.75 through34.98, including the annulus inside the original radius25 floor. At least12 samples must qualify; every one must reach wood as its first accepted opaque ground layer. Every matching actual PNG patch, up to5×5 pixels centered on the sample, must also have median red minus green at least8 and median red minus blue at least12. These fixed thresholds precede the corrected run; the rejected gray samples fail both color differences, while the original wood is well above them. All original geometry, clear-background, native-input, source, save, Reset and Maker gates remain active.

The separate `--occluded-lodge-control` case pins the first candidate `59eb5cad735208ee80fac67ced04401068e4745a` on Lodge desktop. It must pass the ordinary enlarged-floor coverage and background gates, retain uncut snow, and reproduce a first-visible snow hit with a matching non-wood PNG patch. It cannot substitute a missing floor, unrelated rendering error or save failure. A `[room-lodge]` push runs exactly three cases: corrected Lodge phone, corrected Lodge desktop and this pinned occlusion negative, each with the unchanged600-second bound. The full `[room-review]` and manual matrix now includes this sixth case; `[room-baseline]` still selects only the original Casino footprint control and `[room-candidate]` the four candidates. Casino evidence from the earlier run is reused only with exact unchanged source-function identities recorded in the acceptance receipt.

## CAMERA-003: move toward and over the table

```sh
python scripts/check_camera_move.py --profile phone --output /tmp/camera-move-phone
python scripts/check_camera_move.py --profile tablet --output /tmp/camera-move-tablet
python scripts/check_camera_move.py --profile desktop --output /tmp/camera-move-desktop
node scripts/check_camera_move_source.mjs --output /tmp/camera-move-source
```

The focused `camera-move.yml` workflow runs four parallel cases on `[camera-move-candidate]` pushes to `codex/camera-003-table-position`, or manual dispatch with `suite=full`: Casino phone, rotated tablet with saved hand signals, desktop, and a phone negative pinned to production `61539141ad1a93a59f282c537e06f5116704e63e`. The old source must preserve its existing look, pinch, graphics and saved state while failing the new movement contract. The harness source and served runtime source retain their separate identities. Each browser process is capped at 600 seconds, with a 630-second outer bound, an 11-minute check step and a 20-minute job limit.

The native input checks distinguish a parallel two-finger slide from centered pinch, and observe the actual camera matrices used by visible WebGL draws. A useful moderate approach must provide a steeper view and support real betting/gameplay controls. A deliberate maximum close-up is checked separately for bounded position and reachable camera recovery; it need not show every outer chip. Phone checks chip ownership when the second finger joins. Tablet checks logical coordinates after rotation and interrupted-contact recovery. Desktop checks Shift-drag, its ownership over a physical chip, and keyboard movement. Reset and the independent Maker preview must restore their reference framing. Camera gestures preserve the complete committed save and live hand; intended native wagers and actions have their own explicit accounting checks. Actual PNGs require visual review before publication.

These cases use isolated synthetic saves, disabled sharing, blocked external requests/service workers and Chromium software WebGL. They do not play the production game or certify physical iPhone/Safari performance. The source proof separately executes the production camera/input functions with bundled Three.js and minimal DOM/event stubs. It compares unchanged framing against git baseline `869bceeb0d356938a073c791012ceafa4fb8e2f2` (that object must already exist locally), verifies bounds and input transitions, and includes a negative control for the look-angle anchor. It is a scoped release check, not a substitute for native browser evidence.

### Bounded CAMERA-003 completion

The first native run49548052525 retains four incomplete raw reports. CAMERA_003_COMPLETION_SCOPES.json maps completed prefixes to missing obligations without treating timeouts or unsuitable test oracles as passing cases. A `[camera-move-completion]` push (or manual `suite=completion`) runs ten small capsules within the same600-second process limit:

- `--scope play-tail` on phone, rotated tablet, desktop and pinned old phone: phase-appropriate active UI, same-run seated/Reset pixels, strict saved-hand preservation and native Stand/Next. Desktop includes modified arrows and Done.
- `--scope maker-tail` on those four source/profile cases: two exact Maker images/matrices around movement/Reset, with the betting-phase scope reported explicitly. Original prefixes separately retain completed active-hand Maker/save checks.
- `--scope maximum-only` on phone: the missing actual maximum-closeup image and bounded eye.
- `--scope input-tail` on rotated tablet: useful moved framing, ordinary look,3-to-2-to-1 contact/cancel recovery and maximum-closeup pixels.

The original four-case full workflow remains available with `[camera-move-candidate]` or manual `suite=full`. The default harness scope is `position`. Saved-image printed-region audits verify original PNG hashes and use observed camera matrices; original failed report metadata is preserved. Corrected active UI assertions check current action controls and hidden betting controls, and retain exact six-denomination picking guards. A blank card-center patch does not establish missing printed detail; the projected printed-index regions retain the variation threshold and add an ink check.

The rotated-tablet input capsule in run49551810673 reached its600-second limit during the new pair's release after173 passing checks. Its completed moved image, framing, ordinary look and3-to-2-to-1/cancel/Reset checks remain prefix evidence. `[camera-move-tablet]` or manual `suite=tablet` runs only the two outstanding capsules: `--profile tablet --scope recovery-tail` completes contact recovery and a fully released fresh pair with no screenshot; `--profile tablet --scope maximum-only` captures the closest view. A safe native.78 slide is used when measured DOM/pick endpoints allow it; otherwise the original.3+.6 sequence is retained. The extra.10 start candidate applies only to long rotated touch, with every original endpoint guard. These scopes retain terminal error/source/served-byte gates and the600-second limit.

## World table finishes (TABLE-001)

Run `python scripts/check_world_tables.py --profile phone --hand --output /tmp/world-tables` to select all six world presets on the production page, capture each WebGL view and check a dealt hand in the last world. Use `--worlds orbital grove` to limit the selection or `--executable` for a local Chromium. Inspect the central illustrations at phone width, the sculpted rails in wider views and the wager captions. The check compares the alpha masks of the central artwork between worlds so a recolor or a panorama change alone cannot pass. The script checks bank, phase, denomination count, page errors and optional hand anchors. Visual comparison is manual.

### Dealer reactions and neighboring tables

Run `node --test tests/room.test.cjs` for streaks, main-wager settlement, stereo and mono playback, six crowd clips and shutdown. Run `python tests/check_dealer_room.py` with Playwright Chromium installed (or set CHROMIUM to the executable). The latter requires real WebGL rendering in the six worlds, decodes each of the 30 additional cues, and checks both dealers, volume reduction and restoration, and ambience shutdown. Original 2D uses the same audio code. The bundled iOS snd folder and the offline shell include the three new recordings. Listen on a phone for balance, pauses and pronunciation before signing off on subjective quality.

### 3D environment motion

Run `python scripts/check_hd_backdrop.py --executable /path/to/chromium` after changing a panorama world (Grove, Abyss, Volcanic) or its sharp front image (`img/worlds/<world>-front.webp`). It renders each world on a phone and a laptop size with the front image blocked and then served, and fails when the blurred pictures differ (the sharp layer is shifted, mirrored or recoloured) or the backdrop gains no fine detail. It lifts the software-renderer pixel budget in a temporary copy so the difference is visible; it is an image check, not a speed measurement.

Run `python scripts/check_particle_motion.py` with Playwright Chromium for a WebGL2 direction check. Pass `--executable /path/to/chromium` for a local browser. Transform feedback reads the renderer's particle shader at two times. Snow must fall, bubbles and sparks must rise, fireflies drift both ways and recycling must occur while faded. Use `node --test tests/world-motion.test.mjs` for heading, meteor speed and visibility checks, and `python scripts/check_world_tables.py --profile phone --motion --hand --output /tmp/world-motion` for six-room motion preference changes and a dealt hand.

Run `node --test tests/manor-room.test.mjs` to build the Haunted Manor headless (stub canvases) and check that wall trim stays inside the room, every on-screen ghost keeps its ripple shader, and the wall behind the player is furnished.
