# Queen City 21 table service

A small Cloudflare Worker that the game uses for three things:

- **Shared tables.** The host's phone gets a six-character table code. A guest who enters the code is introduced to the host, and the two phones then pass messages through the service. The phones encrypt every message end to end (ECDH key exchange, then AES-GCM), so the service only relays sealed packets. This works on any network, including cell data, because it is plain HTTPS.
- **Hand sharing.** Players with **Share anonymous hand data** on in Settings (on by default; a player can turn it off) send completed hands here. Only a fixed list of round fields is kept. They are kept in the Worker's own SQLite database.
- **Daily Challenge.** The game submits a separate random player ID, a display name or “Player”, and the wagers and decisions from a finished challenge. The service replays the rounds with the shared `daily.js` and keeps the first valid score per player and day. Rankings are public to players. Friend lists stay on the device.
- **Weekly ranking.** Each verified Daily Challenge score is copied to a per-week board (Monday to Sunday by the challenge's date). A player's weekly total is their best five daily results, as chips won or lost. Days scored before the weekly board existed are copied from the daily boards when the week is first read.

It replaces the ChatGPT-hosted server the game used briefly in December 2026. It runs on Cloudflare's free Workers plan.

## First-time setup (about 10 minutes)

1. Create a free account at <https://dash.cloudflare.com/sign-up>.
2. On your computer, with Node.js installed:

   ```sh
   cd worker
   npm install
   npx wrangler login                      # opens a browser to approve
   npx wrangler secret put SIGNING_SECRET  # paste a long random string, e.g. from: openssl rand -hex 32
   npx wrangler secret put ADMIN_TOKEN     # another random string; you use it to download shared hands
   npx wrangler deploy
   ```

   `deploy` prints the service address, like `https://queen-city-21.<your-subdomain>.workers.dev`.
3. In `index.html`, set `const SERVICE='...'` to that address (no trailing slash), then publish the game as usual.

Check it is up: open the address in a browser. It answers `{"ok":true,"service":"queen-city-21"}`.

## Downloading shared hands

```sh
curl -H "Authorization: Bearer $ADMIN_TOKEN" "https://queen-city-21.<your-subdomain>.workers.dev/rounds/export?limit=5000&cursor=0"
```

The answer has `rounds`, `next` and `cursor`. Start with `cursor=0`, then pass `cursor=<cursor>` from each answer to get the following page; stop when `rounds` is empty. Paging by cursor never skips or repeats a hand. (Older scripts that leave out `cursor` and pass `since=<next>` still work: without `cursor`, `next` is a received time, and every stored hand has its own received time.)

## Abuse limits

`wrangler.toml` sets per-address rate limits (Cloudflare's Rate Limiting binding, Wrangler 4.36 or later) on opening tables and mailboxes, joining, sessions, Daily rankings and stored hands. Request bodies are capped before they are read, each mailbox direction holds at most 4 MB, and only the published game and the iPhone app may call the service from a browser (`ALLOWED_ORIGINS`). For local testing, `.dev.vars` sets `ALLOWED_ORIGINS="*"`.

## Free-plan capacity

Each phone at a shared table makes about one or two requests a second while connected (messages wait on the service instead of polling quickly). An idle host waits on one long poll at a time, about 180 requests an hour. The free plan's 100,000 requests a day covers roughly 5 to 10 hours of a four-player table every day. If you play more than that, the $5/month Workers Paid plan removes the concern.

## Local development and tests

```sh
cd worker
printf 'SIGNING_SECRET="dev"\nADMIN_TOKEN="dev-admin"\nALLOWED_ORIGINS="*"\n' > .dev.vars
npx wrangler dev          # serves http://127.0.0.1:8787
npm test                  # in another terminal: API tests against the local service
```

`tests/test_table_service.py` plays a real host and guest through the local service:

```sh
QC21_SERVICE=http://127.0.0.1:8787 python -m unittest tests.test_table_service -v
```

## How the API fits the game

| Call | Who | What it does |
|---|---|---|
| `POST /table/host` `{key}` | host | Reserves a table code; returns `{code, owner}` |
| `POST /table/poll` `{code, ack, wait?}` + owner token | host | Keeps the table listed; returns guests waiting to be seated. With `wait`, holds up to 20 seconds for a guest. 404/403 means the code is gone and the game takes a new one |
| `POST /table/join` `{code, key}` | guest | Returns the host's key and the guest's mailbox token; the host gets its own token in the offer (404 no table, 410 host offline) |
| `POST /table/exchange` `{after, seq?, payload?, wait?}` + mailbox token | both | Sends a sealed packet and/or receives the other side's packets. The token decides the side. `epoch` changes if the mailbox restarted |
| `POST /table/open` | PeerJS tables (five-character codes) | A token for each end of a mailbox when the direct connection stalls |
| `POST /table/close` `{code}` + owner token | host | Closes the table |
| `POST /session`, `POST /rounds` | players sharing hands | Shared hands |
| `POST /daily/score` + session token | Daily players | Replay a finished challenge and return chips, rank and player count |
| `GET /daily/board?day=…&id=…&friends=…` + session token | Daily players | Top ten, personal rank and up to 50 friend codes |
| `GET /weekly/board?week=…&id=…&friends=…` + session token | Daily players | This week's or last week's best-five totals: top ten, personal rank, friends |
| `GET /rounds/export` + admin token | you | Download shared hands |
