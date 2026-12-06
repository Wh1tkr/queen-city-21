# Solo table regression tests

Run from the repository root with Python 3 and Playwright.

```sh
python -m pip install playwright
python -m playwright install --with-deps webkit
python -m unittest discover -s tests -v
```

WebKit opens the local checkout in a fresh mobile browser context for each test. The card fixtures set the next four cards of a saved eight-deck shoe and use the table controls to play. The suite checks the shoe inventory, hand journal, net payout, blackjack announcement, insurance decision cost and recovery after reloading a settled hand. The portrait status test opens the table details and checks the wager, hand total, dealer upcard and final result. A touch-pointer test checks a canceled chip drag and a completed refund across a reload.
