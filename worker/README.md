# Queen City 21 table service

A small Cloudflare Worker that the game uses for two things:

- **Shared tables.** The host's phone gets a six-character table code. A guest who enters the code is introduced to the host, and the two phones then pass messages through the service. The phones encrypt every message end to end (ECDH key exchange, then AES-GCM), so the service only relays sealed packets. This works on any network, including cell data, because it is plain HTTPS.
- **Hand sharing (opt-in).** Players who turn on **Share anonymous hand data** in Settings send completed hands here. They are kept in the Worker's own SQLite database.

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
curl -H "Authorization: Bearer $ADMIN_TOKEN" "https://queen-city-21.<your-subdomain>.workers.dev/rounds/export?limit=5000"
```

The answer has `rounds` and `next`. Pass `since=<next>` to get the following page.

## Free-plan capacity

Each phone at a shared table makes about one or two requests a second while connected (messages wait on the service instead of polling quickly). The free plan's 100,000 requests a day covers roughly 5 to 10 hours of a four-player table every day. If you play more than that, the $5/month Workers Paid plan removes the concern.

## Local development and tests

```sh
cd worker
printf 'SIGNING_SECRET="dev"\nADMIN_TOKEN="dev-admin"\n' > .dev.vars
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
| `POST /table/poll` `{code, ack}` + owner token | host | Keeps the table listed; returns guests waiting to be seated |
| `POST /table/join` `{code, key}` | guest | Returns the host's key and a mailbox token (404 no table, 410 host offline) |
| `POST /table/exchange` `{side, after, seq?, payload?, wait?}` + mailbox token | both | Sends a sealed packet and/or receives the other side's packets |
| `POST /table/open` | PeerJS tables (five-character codes) | A mailbox token when the direct connection stalls |
| `POST /table/close` `{code}` + owner token | host | Closes the table |
| `POST /session`, `POST /rounds` | players who opted in | Shared hands |
| `GET /rounds/export` + admin token | you | Download shared hands |
