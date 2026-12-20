// Queen City 21 table service, run on your own Cloudflare account.
//
// It does three jobs for the game:
//   1. Shared tables: hands out six-character table codes and passes encrypted
//      messages between the host's phone and each guest's phone.
//   2. Hand sharing (opt-in): stores completed hands that players chose to share.
//   3. Daily Challenge: replays submitted choices and ranks finished scores.
//   4. Weekly ranking: adds each player's best five verified Daily Challenge results of the week.
// The phones encrypt every table message end to end (ECDH + AES-GCM), so this
// service only ever sees opaque packets.

import {DurableObject} from 'cloudflare:workers';
import daily from '../../daily.js';

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const HEX32 = /^[a-f0-9]{32}$/;
const KEY64 = /^[A-Za-z0-9+/]{86,90}={0,2}$/;          // raw P-256 public key, base64
const MAILBOX_TTL = 12 * 3600;                        // seconds a mailbox token lasts
const HOST_SILENT_MS = 20_000;                        // host counts as offline after this
const TABLE_IDLE_MS = 6 * 3600_000;                   // forget a table after this
const OFFER_TTL_MS = 120_000;
const MAX_OFFERS = 16;
const LONG_POLL_MS = 20_000;
const MAX_PACKET = 300_000;                           // base64 characters
const MAX_QUEUED = 512;
const MAILBOX_IDLE_MS = 3600_000;
const SESSION_TTL = 900;                              // hand-sharing session, seconds
const MAX_ROUNDS = 16;
const WEEK_BEST = daily.WEEK_BEST;                   // daily results counted in a weekly total
const MAX_ROUND_BYTES = 24_000;
const MAX_QUEUED_BYTES = 4_000_000;                   // per direction of one mailbox
const ALARM_REFRESH_MS = 10 * 60_000;                 // move an idle alarm forward at most this often
const TABLE_SAVE_MS = 60_000;                         // persist a host's "last seen" at most this often

// Requests allowed per client address, per minute, when the RATE_* bindings exist (see wrangler.toml).
const LIMITS = {daily: 'RATE_DAILY', weekly: 'RATE_DAILY', open: 'RATE_OPEN', session: 'RATE_SESSION', rounds: 'RATE_ROUNDS', join: 'RATE_JOIN'};

// The fields a shared round may carry. Anything else is dropped before storage.
const ROUND_FIELDS = new Set(['version', 'id', 'player', 'deal', 'day', 'table', 'mode', 'decks', 'h17', 'das', 'ls', 'bjRatio',
  'opening', 'dealer', 'dealerStopped', 'mainStake', 'luckyStake', 'busterStake', 'insuranceStake', 'mainNet', 'luckyNet',
  'busterNet', 'insuranceNet', 'net', 'risk', 'hands', 'decisions', 'triluxStake', 'triluxNet', 'ezBustStake', 'ezBustNet']);

// Hands and decisions inside a round keep only these fields, each with a plain value.
const HAND_FIELDS = new Set(['cards', 'stake', 'net', 'result', 'doubled']);
const DECISION_FIELDS = new Set(['cards', 'up', 'hand', 'action', 'best', 'options']);
const plain = v => v === null || ['string', 'number', 'boolean'].includes(typeof v) && (typeof v !== 'string' || v.length <= 200);
const pick = (item, fields) => item && typeof item === 'object' && !Array.isArray(item)
  ? Object.fromEntries(Object.entries(item).filter(([k, v]) => fields.has(k) &&
      (plain(v) || (Array.isArray(v) && v.length <= 32 && v.every(plain))))) : null;
function cleanRound(round) {
  const out = Object.fromEntries(Object.entries(round).filter(([k, v]) => ROUND_FIELDS.has(k) && k !== 'hands' && k !== 'decisions' &&
    (plain(v) || (Array.isArray(v) && v.length <= 32 && v.every(plain)))));
  if (Array.isArray(round.hands)) out.hands = round.hands.slice(0, 8).map(h => pick(h, HAND_FIELDS)).filter(Boolean);
  if (Array.isArray(round.decisions)) out.decisions = round.decisions.slice(0, 64).map(d => pick(d, DECISION_FIELDS)).filter(Boolean);
  return out;
}

// ---------- small helpers ----------

const enc = new TextEncoder();
const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
const randomHex = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const now = () => Math.floor(Date.now() / 1000);

function cors(request, env) {
  const allowed = (env.ALLOWED_ORIGINS || '*').split(',').map(s => s.trim()).filter(Boolean);
  const origin = request.headers.get('Origin');
  let allow = '*';
  if (!allowed.includes('*')) allow = origin && allowed.includes(origin) ? origin : allowed[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra},
  });
}

const fail = (status, message, extra) => json({error: message}, status, extra);

// Reads at most `limit` bytes of the body, refusing a larger one before it is all in memory.
async function readJson(request, limit = MAX_PACKET + 2000) {
  const tooLarge = () => Object.assign(new Error('too large'), {status: 413});
  if (Number(request.headers.get('Content-Length') || 0) > limit) throw tooLarge();
  let text = '';
  if (request.body) {
    const reader = request.body.getReader(), decoder = new TextDecoder();
    let bytes = 0;
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) { await reader.cancel().catch(() => {}); throw tooLarge(); }
      text += decoder.decode(value, {stream: true});
    }
    text += decoder.decode();
  }
  if (!text) return {};
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    throw Object.assign(new Error('bad json'), {status: 400});
  }
}

function bearer(request) {
  const header = request.headers.get('Authorization') || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

async function hmac(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  return hex(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text))));
}

function sameText(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Tokens look like  <kind>.<expiry>.<id>.<signature>  so they need no lookup.
async function mint(env, kind, id, ttl) {
  const body = `${kind}.${now() + ttl}.${id}`;
  return `${body}.${await hmac(env.SIGNING_SECRET, body)}`;
}

async function verify(env, kind, token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 4 || parts[0] !== kind || !/^\d{10}$/.test(parts[1]) || !HEX32.test(parts[2]) || !/^[a-f0-9]{64}$/.test(parts[3])) return null;
  if (Number(parts[1]) < now()) return null;
  const expected = await hmac(env.SIGNING_SECRET, parts.slice(0, 3).join('.'));
  return sameText(expected, parts[3]) ? parts[2] : null;
}

function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return [...bytes].map(b => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

// Per-address limits on the calls that create things. Without the bindings (local tests) nothing is limited.
async function allowed(request, env, what) {
  const limiter = env[LIMITS[what]];
  if (!limiter) return true;
  const who = request.headers.get('CF-Connecting-IP') || 'unknown';
  try { return (await limiter.limit({key: `${what}:${who}`})).success; } catch { return true; }
}
const slowDown = () => fail(429, 'too many requests', {'Retry-After': '60'});

const validCode = code => typeof code === 'string' && code.length === 6 && [...code].every(ch => CODE_ALPHABET.includes(ch));

// ---------- the Worker ----------

export default {
  async fetch(request, env) {
    const headers = cors(request, env);
    if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers});
    let response;
    try {
      response = await route(request, env);
    } catch (error) {
      response = fail(error.status || 500, error.status ? error.message : 'server error');
    }
    const out = new Response(response.body, response);
    for (const [k, v] of Object.entries(headers)) out.headers.set(k, v);
    return out;
  },
};

async function route(request, env) {
  if (!env.SIGNING_SECRET) return fail(500, 'SIGNING_SECRET is not set');
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (request.method === 'GET' && path === '/') return json({ok: true, service: 'queen-city-21'});
  if (request.method === 'GET' && path === '/rounds/export') return exportRounds(request, env, url);
  if ((request.method === 'POST' && path === '/daily/score') ||
      (request.method === 'GET' && path === '/daily/board') ||
      (request.method === 'GET' && path === '/weekly/board')) {
    // Weekly reads share the Daily limit binding but count under their own key.
    if (!await allowed(request, env, path === '/weekly/board' ? 'weekly' : 'daily')) return slowDown();
    if (!await verify(env, 'hands1', bearer(request))) return fail(401, 'bad token');
    return path === '/weekly/board' ? weeklyBoard(env, url) : dailyRequest(request, env, url);
  }
  if (request.method !== 'POST') return fail(405, 'method not allowed');

  switch (path) {
    case '/table/host': return await allowed(request, env, 'open') ? hostTable(request, env) : slowDown();
    case '/table/join': return await allowed(request, env, 'join') ? joinTable(request, env) : slowDown();
    case '/table/poll': return tableCall(request, env, 'poll');
    case '/table/close': return tableCall(request, env, 'close');
    case '/table/open': return await allowed(request, env, 'open') ? openMailbox(env) : slowDown();
    case '/table/exchange': return exchange(request, env);
    case '/session': return await allowed(request, env, 'session') ? session(env) : slowDown();
    case '/rounds': return await allowed(request, env, 'rounds') ? storeRounds(request, env) : slowDown();
    default: return fail(404, 'not found');
  }
}

async function dailyRequest(request, env, url) {
  const score = request.method === 'POST';
  if (url.search.length > 1200) return fail(400, 'bad query');
  const data = score ? await readJson(request, 16384) : Object.fromEntries(url.searchParams);
  const {day, id, name, rounds} = data;
  const today = Math.floor(Date.now() / 86400000);
  if (!daily.validDay(day) || Math.abs(Date.parse(day) / 86400000 - today) > 1) return fail(400, 'bad day');
  if (typeof id !== 'string' || !HEX32.test(id)) return fail(400, 'bad id');
  const board = env.DAILY.get(env.DAILY.idFromName(day));
  const code = await dailyCode(env, id);
  if (score) {
    if (Object.keys(data).length !== 4 || typeof name !== 'string' || !name.trim() ||
        name.length > 16 || /[\x00-\x1f\x7f]/.test(name) || !daily.validRounds(rounds)) return fail(400, 'bad score');
    const result = daily.replay(day, rounds);
    if (!result.ok || !result.ended) return fail(400, 'invalid challenge');
    const standing = await board.submit(id, code, name.trim(), result.chips);
    // The weekly ranking is a copy of verified daily scores. A failure here must not cost the daily score.
    if (env.WEEKLY) {
      try { await weeklyStub(env, daily.weekOf(day)).add([{day, id, code, name: name.trim(), net: result.chips - daily.START}]); }
      catch (error) { console.error('weekly copy failed', error); }
    }
    return json({...standing, code});
  }
  const friends = data.friends ? data.friends.split(',') : [];
  if (friends.length > 50 || !friends.every(daily.validCode)) return fail(400, 'bad friends');
  return json({day, code, ...await board.read(id, friends)});
}

// A friend code is keyed with the service's secret, so nobody can choose an id that takes over someone else's code.
async function dailyCode(env, id) {
  const bits = parseInt((await hmac(env.SIGNING_SECRET, 'daily-code:' + id)).slice(0, 8), 16) >>> 2;
  return [25, 20, 15, 10, 5, 0].map(n => daily.CODE_ALPHABET[(bits >>> n) & 31]).join('');
}

const weeklyStub = (env, week) => env.WEEKLY.get(env.WEEKLY.idFromName(week));

// GET /weekly/board?week=YYYY-MM-DD (a Monday)&id=…&friends=… : this week or last week only.
async function weeklyBoard(env, url) {
  if (!env.WEEKLY) return fail(404, 'not found');
  if (url.search.length > 1200) return fail(400, 'bad query');
  const {week, id, friends: list} = Object.fromEntries(url.searchParams);
  const thisWeek = daily.weekOf(new Date().toISOString().slice(0, 10));
  // A player's local date can run a day ahead of or behind the service's UTC date.
  const allowed = new Set([daily.weekOf(new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10)), thisWeek,
    daily.weekOf(new Date(Date.now() + 86400000).toISOString().slice(0, 10)),
    daily.weekOf(new Date(Date.parse(thisWeek) - 86400000).toISOString().slice(0, 10))]);
  if (!daily.validWeek(week) || !allowed.has(week)) return fail(400, 'bad week');
  if (typeof id !== 'string' || !HEX32.test(id)) return fail(400, 'bad id');
  const friends = list ? list.split(',') : [];
  if (friends.length > 50 || !friends.every(daily.validCode)) return fail(400, 'bad friends');
  const stub = weeklyStub(env, week);
  // Days scored before the weekly ranking existed are copied from the daily boards. A day still taking scores
  // (within one day of the service's date) is copied again on each read, in case a live copy failed;
  // a closed day is copied once and marked filled.
  const lastDay = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const closedBefore = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  for (const day of await stub.unfilled(daily.weekDays(week).filter(d => d <= lastDay)))
    await stub.add(await env.DAILY.get(env.DAILY.idFromName(day)).all(day), day < closedBefore ? day : null);
  return json({week, best: daily.WEEK_BEST, code: await dailyCode(env, id), ...await stub.read(id, friends)});
}

// One object per week: one row per player and day, copied from verified Daily Challenge scores.
export class Weekly extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS results (seq INTEGER PRIMARY KEY, day TEXT, id TEXT, code TEXT, name TEXT, net REAL, UNIQUE(day, id))');
    this.sql.exec('CREATE INDEX IF NOT EXISTS players ON results(id)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS codes ON results(code)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS filled (day TEXT PRIMARY KEY)');
  }

  unfilled(days) {
    const done = new Set(this.sql.exec('SELECT day FROM filled').toArray().map(r => r.day));
    return days.filter(d => !done.has(d));
  }

  // rows: [{day, id, code, name, net}] in the order they were scored. filledDay marks a completed copy of one day.
  add(rows, filledDay) {
    for (const r of rows) this.sql.exec('INSERT OR IGNORE INTO results(day,id,code,name,net) VALUES (?,?,?,?,?)', r.day, r.id, r.code, r.name, r.net);
    if (filledDay) this.sql.exec('INSERT OR IGNORE INTO filled(day) VALUES (?)', filledDay);
  }

  // Each player's best five days, ranked by total; ties go to whoever reached the week's board first.
  standings() {
    return this.sql.exec(`SELECT id, sum(net) AS total, max(days) AS days, min(first) AS first,
        (SELECT name FROM results n WHERE n.id = b.id ORDER BY day DESC, seq DESC LIMIT 1) AS name,
        (SELECT code FROM results c WHERE c.id = b.id ORDER BY seq LIMIT 1) AS code
      FROM (SELECT id, net, count(*) OVER (PARTITION BY id) AS days, min(seq) OVER (PARTITION BY id) AS first,
              row_number() OVER (PARTITION BY id ORDER BY net DESC, seq) AS pick FROM results) b
      WHERE pick <= ${WEEK_BEST} GROUP BY id ORDER BY total DESC, first`).toArray()
      .map((row, i) => ({rank: i + 1, ...row}));
  }

  read(id, codes) {
    const all = this.standings(), show = r => ({rank: r.rank, name: r.name, total: r.total, days: r.days});
    const mine = all.find(r => r.id === id);
    const friends = codes.map(code => {
      const row = all.find(r => r.code === code);
      return row ? {code, ...show(row)} : {code, played: false};
    });
    return {of: all.length, top: all.slice(0, 10).map(show), me: mine ? show(mine) : null, friends};
  }
}

// One object per day. SQLite row order breaks ties even within one millisecond.
export class Daily extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS scores (seq INTEGER PRIMARY KEY, id TEXT UNIQUE, code TEXT, name TEXT, chips REAL)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS standings ON scores(chips DESC, seq)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS codes ON scores(code)');
  }

  standing(id) {
    const [row] = this.sql.exec('SELECT seq, chips FROM scores WHERE id=?', id);
    if (!row) return null;
    const {rank} = this.sql.exec('SELECT count(*)+1 AS rank FROM scores WHERE chips>? OR (chips=? AND seq<?)',
      row.chips, row.chips, row.seq).one();
    return {chips: row.chips, rank};
  }

  count() {
    return this.sql.exec('SELECT count(*) AS n FROM scores').one().n;
  }

  submit(id, code, name, chips) {
    this.sql.exec('INSERT OR IGNORE INTO scores(id,code,name,chips) VALUES (?,?,?,?)', id, code, name, chips);
    return {...this.standing(id), of: this.count()};
  }

  // Every score of the day in the order it was made, for the weekly ranking.
  all(day) {
    return this.sql.exec('SELECT id, code, name, chips FROM scores ORDER BY seq').toArray()
      .map(r => ({day, id: r.id, code: r.code, name: r.name, net: r.chips - daily.START}));
  }

  read(id, codes) {
    const top = this.sql.exec('SELECT name,chips FROM scores ORDER BY chips DESC,seq LIMIT 10')
      .toArray().map((row, i) => ({rank: i+1, ...row}));
    const friends = codes.map(code => {
      const [row] = this.sql.exec('SELECT id,name FROM scores WHERE code=? ORDER BY seq LIMIT 1', code);
      return row ? {code, name: row.name, ...this.standing(row.id)} : {code, played: false};
    });
    return {of: this.count(), top, me: this.standing(id), friends};
  }
}

const tableStub = (env, code) => env.TABLES.get(env.TABLES.idFromName(code));

async function hostTable(request, env) {
  const {key} = await readJson(request, 4000);
  if (typeof key !== 'string' || !KEY64.test(key)) return fail(400, 'bad key');
  const owner = randomHex(24);
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = newCode();
    const answer = await tableStub(env, code).claim(key, owner);
    if (answer.ok) return json({code, owner});
  }
  return fail(503, 'no free table code');
}

// Each end of a mailbox gets its own token, so a token can only send as, and acknowledge for, its own side.
// The guest (or the phone that opens a mailbox) is side 0; the host (or the phone it invites) is side 1.
const sideTokens = async (env, channel) => [await mint(env, 'tside0', channel, MAILBOX_TTL), await mint(env, 'tside1', channel, MAILBOX_TTL)];

async function openMailbox(env) {
  const channel = randomHex(16), [token0, token1] = await sideTokens(env, channel);
  // `token` serves both ends, for games that loaded before per-side tokens existed.
  return json({token: await mint(env, 'table1', channel, MAILBOX_TTL), token0, token1});
}

async function joinTable(request, env) {
  const {code, key} = await readJson(request, 4000);
  if (!validCode(code)) return fail(404, 'no such table');
  if (typeof key !== 'string' || !KEY64.test(key)) return fail(400, 'bad key');
  const channel = randomHex(16);
  const [guestToken, hostToken] = await sideTokens(env, channel);
  const answer = await tableStub(env, code).join(key, channel, hostToken);
  if (answer.status !== 200) return fail(answer.status, answer.error);
  return json({key: answer.hostKey, token: guestToken});
}

async function tableCall(request, env, what) {
  const body = await readJson(request, 8000);
  if (!validCode(body.code)) return fail(404, 'no such table');
  const owner = bearer(request);
  if (!owner) return fail(401, 'missing token');
  const stub = tableStub(env, body.code);
  const answer = what === 'poll'
    ? await stub.poll(owner, Array.isArray(body.ack) ? body.ack.filter(c => typeof c === 'string' && HEX32.test(c)).slice(0, 64) : [], body.wait === true ? LONG_POLL_MS : 0)
    : await stub.close(owner);
  if (answer.status !== 200) return fail(answer.status, answer.error);
  return json(answer.body);
}

async function exchange(request, env) {
  const token = bearer(request);
  let channel = null, side = null;
  for (const s of [0, 1]) if (!channel && (channel = await verify(env, 'tside' + s, token))) side = s;
  if (!channel) channel = await verify(env, 'table1', token);   // older games: one token for both ends
  if (!channel) return fail(401, 'bad token');
  const body = await readJson(request);
  if (side === null) side = body.side;
  else if (body.side !== undefined && body.side !== side) return fail(403, 'wrong side');
  if (side !== 0 && side !== 1) return fail(400, 'bad side');
  const after = Number.isSafeInteger(body.after) && body.after >= 0 ? body.after : 0;
  let packet = null;
  if (body.payload !== undefined) {
    if (!Number.isSafeInteger(body.seq) || body.seq < 1 || typeof body.payload !== 'string' || body.payload.length > MAX_PACKET) return fail(400, 'bad packet');
    packet = {seq: body.seq, payload: body.payload};
  }
  const wait = body.wait === true ? LONG_POLL_MS : 0;
  const stub = env.MAILBOXES.get(env.MAILBOXES.idFromName(channel));
  const answer = await stub.exchange(side, after, packet, wait);
  if (answer.status !== 200) return fail(answer.status, answer.error);
  return json({packets: answer.packets, epoch: answer.epoch});
}

// ---------- hand sharing ----------

async function session(env) {
  return json({token: await mint(env, 'hands1', randomHex(16), SESSION_TTL), expiresAt: (now() + SESSION_TTL) * 1000});
}

async function storeRounds(request, env) {
  if (!await verify(env, 'hands1', bearer(request))) return fail(401, 'bad token');
  const body = await readJson(request, MAX_ROUNDS * MAX_ROUND_BYTES + 1000);
  const rounds = body.rounds;
  if (!Array.isArray(rounds) || !rounds.length) return fail(422, 'no rounds');
  if (rounds.length > MAX_ROUNDS) return fail(413, 'too many rounds');
  const rows = [];
  for (const round of rounds) {
    if (!round || typeof round !== 'object' || !HEX32.test(round.id) || !HEX32.test(round.player)) return fail(422, 'bad round');
    const text = JSON.stringify(cleanRound(round));
    if (text.length > MAX_ROUND_BYTES) return fail(413, 'round too large');
    rows.push({id: round.id, player: round.player, day: typeof round.day === 'string' ? round.day.slice(0, 10) : '', body: text});
  }
  const answer = await env.HANDS.get(env.HANDS.idFromName('hands')).store(rows);
  if (!answer.ok) return fail(429, 'storage full', {'Retry-After': '3600'});
  return json({accepted: true});
}

async function exportRounds(request, env, url) {
  if (!env.ADMIN_TOKEN || !sameText(bearer(request), env.ADMIN_TOKEN)) return fail(401, 'admin token required');
  // Page with `cursor=<cursor of the previous page>` (start at cursor=0); `next` is then the same row cursor.
  // Without `cursor`, older scripts page with `since=<next>`, and `next` stays a received time as it always was.
  const whole = (v, d) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : d; };
  const byCursor = url.searchParams.has('cursor');
  const cursor = whole(url.searchParams.get('cursor'), 0), since = whole(url.searchParams.get('since'), 0);
  const limit = Math.min(5000, whole(url.searchParams.get('limit'), 1000));
  const rows = await env.HANDS.get(env.HANDS.idFromName('hands')).list(byCursor, cursor, since, limit);
  const last = rows[rows.length - 1];
  return json({rounds: rows.map(r => ({received: r.received, ...JSON.parse(r.body)})),
    next: byCursor ? (last ? last.cursor : cursor) : (last ? last.received : since),
    cursor: last ? last.cursor : cursor});
}

// ---------- Durable Objects ----------

// One per table code. Remembers the host's public key and the guests waiting to be seated.
// The host holds a long poll open, so a join reaches it at once and the table is written to storage rarely.
export class Table extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.waiters = new Set();
    this.savedAt = 0;
  }
  async load() {
    if (this.state === undefined) this.state = (await this.ctx.storage.get('table')) || null;
    return this.state;
  }
  async save(force = false) {
    if (!force && Date.now() - this.savedAt < TABLE_SAVE_MS) return;
    this.savedAt = Date.now();
    await this.ctx.storage.put('table', this.state);
    await this.ctx.storage.setAlarm(Date.now() + TABLE_IDLE_MS);
  }
  hostOnline(table) {
    return this.waiters.size > 0 || Date.now() - table.seen <= HOST_SILENT_MS;
  }
  async claim(hostKey, owner) {
    const table = await this.load();
    if (table && Date.now() - table.seen < TABLE_IDLE_MS) return {ok: false};
    this.state = {hostKey, owner, seen: Date.now(), offers: [], joins: []};
    await this.save(true);
    return {ok: true};
  }
  async join(guestKey, channel, token) {
    const table = await this.load();
    if (!table) return {status: 404, error: 'no such table'};
    if (!this.hostOnline(table)) return {status: 410, error: 'host offline'};
    const minuteAgo = Date.now() - 60_000;
    table.joins = table.joins.filter(t => t > minuteAgo);
    table.offers = table.offers.filter(o => o.at > Date.now() - OFFER_TTL_MS);
    if (table.joins.length >= 30 || table.offers.length >= MAX_OFFERS) return {status: 429, error: 'too many attempts'};
    table.joins.push(Date.now());
    table.offers.push({channel, key: guestKey, token, at: Date.now()});
    await this.save(true);
    for (const wake of this.waiters) wake();
    return {status: 200, hostKey: table.hostKey};
  }
  async poll(owner, ack, wait = 0) {
    const table = await this.load();
    if (!table) return {status: 404, error: 'no such table'};
    if (!sameText(owner, table.owner)) return {status: 403, error: 'not the host'};
    table.seen = Date.now();
    const before = table.offers.length;
    table.offers = table.offers.filter(o => !ack.includes(o.channel) && o.at > Date.now() - OFFER_TTL_MS);
    if (!table.offers.length && wait) {
      for (const wake of [...this.waiters]) wake();       // one waiting poll per table: a newer one replaces it
      await new Promise(resolve => {
        const done = () => { clearTimeout(timer); this.waiters.delete(done); resolve(); };
        const timer = setTimeout(done, wait);
        this.waiters.add(done);
      });
      if (this.state !== table) return {status: 404, error: 'no such table'};
      table.seen = Date.now();
    }
    await this.save(table.offers.length !== before);
    return {status: 200, body: {offers: table.offers.map(({channel, key, token}) => ({channel, key, token}))}};
  }
  async close(owner) {
    const table = await this.load();
    if (!table) return {status: 200, body: {}};
    if (!sameText(owner, table.owner)) return {status: 403, error: 'not the host'};
    this.state = null;
    for (const wake of [...this.waiters]) wake();
    await this.ctx.storage.deleteAll();
    return {status: 200, body: {}};
  }
  async alarm() {
    const table = await this.load();
    if (table && Date.now() - table.seen < TABLE_IDLE_MS) return this.ctx.storage.setAlarm(table.seen + TABLE_IDLE_MS);
    this.state = null;
    await this.ctx.storage.deleteAll();
  }
}

// One per connection between two phones. Holds each side's packets until the other side reads them.
// Packets live in memory only. If Cloudflare restarts the object, the epoch changes and both phones
// reconnect at once instead of waiting on a sequence that started over.
export class Mailbox extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sides = [{last: 0, packets: [], bytes: 0}, {last: 0, packets: [], bytes: 0}];
    this.waiters = [new Set(), new Set()];
    this.touched = Date.now();
    this.alarmAt = 0;
    this.epoch = randomHex(8);
  }
  async exchange(side, after, packet, wait) {
    this.touched = Date.now();
    const mine = this.sides[side], theirs = this.sides[1 - side];
    if (packet) {
      if (packet.seq === mine.last + 1) {
        if (mine.packets.length >= MAX_QUEUED || mine.bytes + packet.payload.length > MAX_QUEUED_BYTES) return {status: 429, error: 'mailbox full'};
        mine.packets.push(packet);
        mine.bytes += packet.payload.length;
        mine.last = packet.seq;
        for (const wake of this.waiters[1 - side]) wake();
      } else if (packet.seq > mine.last + 1) {
        return {status: 409, error: 'out of order', epoch: this.epoch};
      } // an older seq is a retry of a packet already stored
    }
    // Everything up to `after` has been read by this side, so the other side's copies can go.
    const kept = theirs.packets.filter(p => p.seq > after);
    if (kept.length !== theirs.packets.length) {
      theirs.packets = kept;
      theirs.bytes = kept.reduce((n, p) => n + p.payload.length, 0);
    }
    if (!theirs.packets.length && wait && !packet) {
      for (const wake of [...this.waiters[side]]) wake();  // one reader per side: a newer poll replaces an older one
      await new Promise(resolve => {
        const done = () => { clearTimeout(timer); this.waiters[side].delete(done); resolve(); };
        const timer = setTimeout(done, wait);
        this.waiters[side].add(done);
      });
    }
    if (Date.now() - this.alarmAt > ALARM_REFRESH_MS) {
      this.alarmAt = Date.now();
      await this.ctx.storage.setAlarm(Date.now() + MAILBOX_IDLE_MS + ALARM_REFRESH_MS);
    }
    let size = 0;
    const out = [];
    for (const p of theirs.packets) {
      if (p.seq <= after) continue;
      if (out.length >= 64 || (out.length && size + p.payload.length > MAX_PACKET * 2)) break;
      out.push(p);
      size += p.payload.length;
    }
    return {status: 200, packets: out, epoch: this.epoch};
  }
  async alarm() {
    if (Date.now() - this.touched < MAILBOX_IDLE_MS) return this.ctx.storage.setAlarm(this.touched + MAILBOX_IDLE_MS);
    this.sides = [{last: 0, packets: [], bytes: 0}, {last: 0, packets: [], bytes: 0}];
    await this.ctx.storage.deleteAll();
  }
}

// A single object that keeps shared hands in its own SQLite database.
// Rows are paged by rowid, which only ever goes up, so an export never skips or repeats a hand.
export class Hands extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS rounds (
      id TEXT PRIMARY KEY, player TEXT NOT NULL, day TEXT NOT NULL, received INTEGER NOT NULL, body TEXT NOT NULL)`);
    ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS rounds_received ON rounds (received)');
  }
  async store(rows) {
    // The largest rowid is at least the row count and needs no table scan.
    const top = this.ctx.storage.sql.exec('SELECT COALESCE(MAX(rowid), 0) AS n FROM rounds').one().n;
    if (top + rows.length > 2_000_000) return {ok: false};
    // Every row gets its own, strictly later received time, so older scripts paging by `since` never skip a row.
    let received = Math.max(Date.now(), this.ctx.storage.sql.exec('SELECT COALESCE(MAX(received), 0) AS t FROM rounds').one().t + 1);
    for (const row of rows) {
      const added = this.ctx.storage.sql.exec('INSERT OR IGNORE INTO rounds (id, player, day, received, body) VALUES (?, ?, ?, ?, ?)',
        row.id, row.player, row.day, received, row.body).rowsWritten;
      if (added) received++;
    }
    return {ok: true};
  }
  async list(byCursor, cursor, since, limit) {
    if (byCursor) {
      return this.ctx.storage.sql.exec('SELECT rowid AS cursor, received, body FROM rounds WHERE rowid > ? ORDER BY rowid LIMIT ?', cursor, limit).toArray();
    }
    return this.ctx.storage.sql.exec('SELECT rowid AS cursor, received, body FROM rounds WHERE received > ? ORDER BY received LIMIT ?', since, limit).toArray();
  }
}
