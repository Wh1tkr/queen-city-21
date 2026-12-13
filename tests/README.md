# Table and audio regression tests

Run from the repository root with Python 3 and Playwright.

```sh
python -m pip install playwright
python -m playwright install --with-deps webkit chromium
node --test tests/session-guard.test.cjs tests/save-store.test.cjs
python -m unittest discover -s tests -v
QC21_SESSION_BROWSER=chromium python -m unittest discover -s tests -p test_session_safety.py -v
```

WebKit opens the local checkout in a fresh mobile browser context for each test. The card fixtures set the next four cards of a saved eight-deck shoe and use the table controls to play. The suite checks the shoe inventory, hand journal, net payout, blackjack announcement, insurance decision cost and recovery after reloading a settled hand. The portrait status test opens the table details and checks the wager, hand total, dealer upcard and final result. A touch-pointer test checks a canceled chip drag and a completed refund across a reload.

The audio tests decode the shipped recordings and render game cues, synthesized fallbacks, and muted playback in WebKit. The Now Playing test plays the ambience track and inspects the title and artwork published for a dealt hand. The iPhone system interface and its speakers require a physical device to verify.

The session-safety suite opens multiple desktop tabs in the same isolated browser context to check ownership, staged wagers, saved hands, and deliberate keyboard actions. It uses Original 2D with WebGL disabled, so these checks cover persistence and input rather than graphics. It runs with WebKit in normal discovery and with Chromium in the dedicated command above. Set `QC21_CHROMIUM_EXECUTABLE` only when using a separately installed Chromium executable. Multiplayer tests use separate contexts for separate players, so local session ownership is not confused with account or device synchronization.
