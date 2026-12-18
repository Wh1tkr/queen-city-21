# DAILY-001: Daily Challenge (spec)

Requested by Justin, 2026-12-18 ("the rewards are really boring and nothing draws a player back day after day"). He chose to build the Daily Challenge first (decision card, 19:23Z). Weekly challenges and Club levels are later releases, not part of this one.

## Goal

One reason to open the game every day: the same shuffle and the same $1,000 for everyone, a score that compares with other players and friends, a result worth sharing, and a streak that forgives one missed day a week.

## What the player sees

- **Home:** the "Today's shoe" button becomes **Daily Challenge**. Sub-line states: not played ("20 hands, same cards for everyone · streak 4"), in progress ("Hand 7 of 20 · $1,120"), done ("$1,340 · #12 of 87 · next in 4h 12m"). The countdown runs to local midnight.
- **Start:** a short sheet explains the rules in three lines (same shuffle and $1,000 for everyone; 20 hands, bets $10 to $500; your bankroll is not touched) with a Start button. Refused, with the current toast wording updated, at a shared table or with computer players seated.
- **Play:** the normal table, in the player's current world and look, with fixed challenge rules: 6 decks, dealer hits soft 17, double after split, blackjack 3:2, split to 4 hands, split Aces one card each, insurance and even money offered as usual, no surrender. Side bets and EZ Bust are off and their circles hidden or disabled. The header shows "Daily · hand 7 of 20". Chips come from a separate $1,000 challenge stack (reuse the `P.stash` mechanism used for table chips: `P.stash` keeps the real bankroll). No buying chips during the challenge.
- **End:** after 20 hands, when the cut card comes out, or when the stack falls below $10. A result sheet shows final chips and change, hands won/lost/pushed, decisions by the book, today's rank "#12 of 87", the top 10, friends' results, a **Share** button, and the player's own friend code with an "Add a friend" field. The old shoe report still follows for the decision review.
- **Share text** (navigator.share, else clipboard, toast "Copied"):
  ```
  Queen City 21 Daily · Dec 19
  $1,340 (+$340) · #12 of 87
  19/20 by the book · 🔥5
  🟩🟩🟥⬜🟨🟩🟥…
  https://wh1tkr.github.io/queen-city-21/
  ```
  One square per round: 🟨 blackjack, 🟩 win, 🟥 loss (bust included), ⬜ push. Rank line omitted when offline.
- **Streak:** days with a finished challenge. One free miss per rolling 7 days: if exactly one day was missed and no free miss was used in the 7 days before it, the streak continues and the result sheet says "Your free miss kept your 5-day streak." Shown on home and results ("free miss ready" or "free miss used, back Dec 23").
- **Bankroll, stats, history:** the real bankroll is never changed by the challenge. Challenge rounds appear in Hand history marked "Daily Challenge" and count toward decision accuracy and badges, but not toward bankroll net, best or worst (same rule as table chips today). Existing badges `daily1`, `daily7`, `dailyP` keep working from the new log.
- **Reload or app close mid-challenge:** the challenge resumes at the same hand with the same chips (see Resume). Only one challenge per local date; a challenge started before midnight counts for the day it started and can be finished after midnight, while its day is still within one day of the UTC date. After that it is dropped ("Your unfinished Daily Challenge from Mar 14 expired"), the real bankroll returns and today's challenge is offered.

## Shared engine: `daily.js`

A new UMD module at the repo root (pattern of `journey.js`), used by the page and by the Worker. No DOM, no storage.

- `seed(day)` returns `qc21-challenge-${day}` (a new seed; the old daily seed is not reused).
- `shoe(day)` builds the 6-deck shoe and cut position with exactly the page's `seeded()` and `newShoe()` algorithm (same card order, same `cut=Math.round(len*(.72+pick(9)/100))` draw after the shuffle). The page must use this function for the challenge shoe, so the two cannot drift.
- `replay(day, rounds)` where `rounds=[{bet, actions:[...]}]`. `actions` lists every decision in the order the table asks for them: `insurance`/`decline` (or `even-money`/`decline`), then `hit`/`stand`/`double`/`split` across split hands left to right. Returns `{ok, error, chips, rounds:[{net, result:'bj'|'win'|'lose'|'push', cards}], pos, ended:'hands'|'cut'|'broke'|null}`. It enforces bet limits ($10 to $500 in $1 steps, not more than chips), legal actions and the end rules, deals in exactly the table's order (player, dealer up, player, dealer hole; dealer peek; split card order) and settles exactly as `settle()` does. Any illegal or extra action returns `ok:false` with a reason. If a round would empty the shoe (the table's `restock()` uses a random shuffle), it returns `ok:false, error:'shoe'`.
- Export constants: `START=1000, HANDS=20, MIN=10, MAX=500, RULES`.

## Resume

The page keeps the live challenge in the saved profile: `P.train.dly.cur={day, rounds:[{bet, actions}], startedAt}`. On load (and session takeover), if `cur` exists and is not finished, rebuild the shoe with `daily.shoe(day)`, run `daily.replay` to get chips and shoe position, and continue. Each round is appended to `cur.rounds` when it settles, in the same save as the settlement. A round interrupted mid-hand resumes the same way the table already recovers an unfinished hand, then continues the challenge.

## Rankings (Worker)

New Durable Object class `Daily` (SQLite), migration `v2` with `new_sqlite_classes=["Daily"]`. Use the existing session token and rate-limit patterns (add a `RATE_DAILY` limit, about 30 per minute per address).

- `POST /daily/score` `{day, id, name, rounds}`. `id` is a random 32-hex daily player id kept in `P.train.dly.id` (separate from the anonymous hand-sharing id, because rankings are not anonymous: they show a name). `day` must be within one day of the server's UTC date. The Worker replays with `daily.js`, stores `(day, id)` once (first submission wins; a repeat returns the stored result), and returns `{chips, rank, of}`. Tampered rounds are refused with 400.
- `GET /daily/board?day=…&id=…&friends=CODE1,CODE2` returns `{day, of, top:[{rank,name,chips}] (10), me:{rank,chips}|null, friends:[{code,name,chips,rank}|{code,played:false}]}`.
- Friend code: 6 Crockford base32 characters from the first 30 bits of HMAC-SHA256(SIGNING_SECRET, 'daily-code:'+id), computed only by the Worker and returned as `code` by both endpoints, so nobody can choose an id that takes over someone else's code. The page stores it in `P.train.dly.code` and shows "appears when you're online" until it has one. Friends are stored on the device in `P.train.dly.friends` (max 50 codes). No accounts. (Changed in review 2026-12-18; Codex's first version used the id's own first 30 bits.)
- Name: `myName()` (already cleaned), max 16 characters. A Settings → Privacy switch "Show my name in Daily rankings" (default on); off sends "Player".
- Offline or service down: the challenge still plays and the streak still counts; the score is queued and sent when the connection returns; the result sheet says "Rankings will appear when you're back online."
- Ties: equal chips rank by submission time.

## Packaging

`daily.js` goes into the versioned page dependencies, `sw.js` offline core and cache name bump, `scripts/stamp_build.py` fingerprints, `ios/` native copy resources and their resource checks, and the Worker bundle (`import` from `worker/src/index.js`; check that `npx wrangler deploy --dry-run` bundles it).

## Tests

- Node: `daily.js` shoe matches the page's existing `seeded()`/`newShoe()` output for a fixed seed; replay rules (blackjack, dealer peek, insurance, split Aces, resplit to 4, DAS, double, broke, cut card, 20 hands, illegal actions).
- Worker (`worker/test`): valid score stored and ranked, tampered chips or actions refused, duplicate submission returns the first result, day out of range refused, board top 10, me and friends.
- Browser (Chromium stand-in here, WebKit on the laptop): play a full challenge with random legal plays and bets on several days; the table's final chips equal `daily.replay`. Reload mid-challenge resumes the same hand and chips. Real bankroll unchanged after the challenge. Share text format. Refusal at a shared table and with bots. Update the existing daily shoe test in `tests/test_table.py`.

## Not in this release

Weekly challenges, Club levels and new unlockable art, push notifications, server accounts.
