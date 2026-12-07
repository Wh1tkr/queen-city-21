// Run against a local dev server:  npx wrangler dev  (in another terminal), then  npm test
import test from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.QC21_SERVICE || 'http://127.0.0.1:8787';
async function call(path, body, token) {
  const headers = {'Content-Type': 'application/json'};
  if (token) headers.Authorization = 'Bearer ' + token;
  const r = await fetch(BASE + path, {method: 'POST', headers, body: body && JSON.stringify(body)});
  return {status: r.status, body: await r.json()};
}
const key = () => Buffer.from(Uint8Array.from({length: 65}, (_, i) => i ? Math.random() * 256 : 4)).toString('base64');

test('host, join, seat and exchange packets both ways', async () => {
  const hostKey = key(), guestKey = key();
  const host = await call('/table/host', {key: hostKey});
  assert.equal(host.status, 200);
  assert.match(host.body.code, /^[A-Z2-9]{6}$/);
  assert.equal((await call('/table/poll', {code: host.body.code, ack: []}, host.body.owner)).body.offers.length, 0);

  const join = await call('/table/join', {code: host.body.code, key: guestKey});
  assert.equal(join.status, 200);
  assert.equal(join.body.key, hostKey);
  const {offers} = (await call('/table/poll', {code: host.body.code, ack: []}, host.body.owner)).body;
  assert.equal(offers.length, 1);
  assert.equal(offers[0].key, guestKey);
  assert.equal(offers[0].token, join.body.token);
  assert.equal((await call('/table/poll', {code: host.body.code, ack: [offers[0].channel]}, host.body.owner)).body.offers.length, 0);

  const t = join.body.token;
  assert.equal((await call('/table/exchange', {side: 0, after: 0, seq: 1, payload: 'AAAA'}, t)).status, 200);
  assert.equal((await call('/table/exchange', {side: 0, after: 0, seq: 1, payload: 'AAAA'}, t)).status, 200, 'a retry is accepted');
  assert.equal((await call('/table/exchange', {side: 0, after: 0, seq: 5, payload: 'AAAA'}, t)).status, 409);
  const got = await call('/table/exchange', {side: 1, after: 0}, t);
  assert.deepEqual(got.body.packets, [{seq: 1, payload: 'AAAA'}]);

  // A waiting reader wakes as soon as the other side sends.
  const started = Date.now();
  const waiting = call('/table/exchange', {side: 0, after: 0, wait: true}, t);
  await new Promise(r => setTimeout(r, 400));
  await call('/table/exchange', {side: 1, after: 1, seq: 1, payload: 'BBBB'}, t);
  const woke = await waiting;
  assert.deepEqual(woke.body.packets, [{seq: 1, payload: 'BBBB'}]);
  assert.ok(Date.now() - started < 5000);

  assert.equal((await call('/table/poll', {code: host.body.code, ack: []}, 'wrong-owner')).status, 403);
  assert.equal((await call('/table/close', {code: host.body.code}, host.body.owner)).status, 200);
  assert.equal((await call('/table/join', {code: host.body.code, key: guestKey})).status, 404);
});

test('unknown codes and bad tokens are refused', async () => {
  assert.equal((await call('/table/join', {code: 'ZZZZZZ', key: key()})).status, 404);
  assert.equal((await call('/table/exchange', {side: 0, after: 0}, 'table1.9999999999.' + 'a'.repeat(32) + '.' + 'b'.repeat(64))).status, 401);
  const open = await call('/table/open');
  assert.match(open.body.token, /^table1\.\d{10}\.[a-f0-9]{32}\.[a-f0-9]{64}$/);
});

test('shared hands are stored once and exported with the admin token', async () => {
  const s = await call('/session');
  assert.equal(s.status, 200);
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const round = {version: 1, id, player: 'c'.repeat(32), day: '2026-12-07', net: 2500};
  assert.equal((await call('/rounds', {rounds: [round]}, s.body.token)).body.accepted, true);
  assert.equal((await call('/rounds', {rounds: [round]}, s.body.token)).body.accepted, true);
  assert.equal((await call('/rounds', {rounds: [{id: 'x'}]}, s.body.token)).status, 422);
  assert.equal((await call('/rounds', {rounds: [round]}, 'nope')).status, 401);
  const r = await fetch(BASE + '/rounds/export?limit=5000', {headers: {Authorization: 'Bearer ' + (process.env.QC21_ADMIN || 'dev-admin')}});
  const rounds = (await r.json()).rounds.filter(x => x.id === id);
  assert.equal(rounds.length, 1);
  assert.equal((await fetch(BASE + '/rounds/export')).status, 401);
});
