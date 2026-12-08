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
  assert.notEqual(offers[0].token, join.body.token, 'host and guest hold different ends of the mailbox');
  assert.equal((await call('/table/poll', {code: host.body.code, ack: [offers[0].channel]}, host.body.owner)).body.offers.length, 0);

  const t = join.body.token, h = offers[0].token;
  assert.equal((await call('/table/exchange', {side: 0, after: 0, seq: 1, payload: 'AAAA'}, t)).status, 200);
  assert.equal((await call('/table/exchange', {side: 0, after: 0, seq: 1, payload: 'AAAA'}, t)).status, 200, 'a retry is accepted');
  assert.equal((await call('/table/exchange', {side: 0, after: 0, seq: 5, payload: 'AAAA'}, t)).status, 409);
  assert.equal((await call('/table/exchange', {side: 1, after: 0}, t)).status, 403, "the guest's token can't act as the host");
  const got = await call('/table/exchange', {side: 1, after: 0}, h);
  assert.deepEqual(got.body.packets, [{seq: 1, payload: 'AAAA'}]);
  assert.match(got.body.epoch, /^[a-f0-9]{16}$/);

  // A waiting reader wakes as soon as the other side sends.
  const started = Date.now();
  const waiting = call('/table/exchange', {side: 0, after: 0, wait: true}, t);
  await new Promise(r => setTimeout(r, 400));
  await call('/table/exchange', {after: 1, seq: 1, payload: 'BBBB'}, h);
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
  assert.match(open.body.token0, /^tside0\.\d{10}\.[a-f0-9]{32}\.[a-f0-9]{64}$/);
  assert.match(open.body.token1, /^tside1\.\d{10}\.[a-f0-9]{32}\.[a-f0-9]{64}$/);
  assert.match(open.body.token, /^table1\./, 'older games read token, which serves both ends');
  assert.equal((await call('/table/exchange', {side: 1, after: 0}, open.body.token0)).status, 403);
  assert.equal((await call('/table/exchange', {after: 0}, open.body.token1)).status, 200);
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

test('an oversized body is refused before it is read', async () => {
  const r = await fetch(BASE + '/table/host', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: 'x'.repeat(10_000)});
  assert.equal(r.status, 413);
});

test('the host long poll returns as soon as a guest joins', async () => {
  const host = await call('/table/host', {key: key()});
  const started = Date.now();
  const waiting = call('/table/poll', {code: host.body.code, ack: [], wait: true}, host.body.owner);
  await new Promise(r => setTimeout(r, 400));
  assert.equal((await call('/table/join', {code: host.body.code, key: key()})).status, 200, 'a waiting host counts as online');
  const woke = await waiting;
  assert.equal(woke.body.offers.length, 1);
  assert.ok(Date.now() - started < 5000);
  await call('/table/close', {code: host.body.code}, host.body.owner);
});

test('export pages by cursor without skipping and drops unknown round fields', async () => {
  const s = await call('/session');
  const hex = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const ids = [hex(), hex(), hex()];
  for (const id of ids) await call('/rounds', {rounds: [{version: 1, id, player: 'd'.repeat(32), day: '2026-12-08', net: 1, junk: 'x'.repeat(100),
    hands: [{cards: 'TSKH', result: 'win', secret: 'x'}], decisions: [{hand: 1, action: 'stand', extra: {a: 1}}]}]}, s.body.token);
  const admin = {headers: {Authorization: 'Bearer ' + (process.env.QC21_ADMIN || 'dev-admin')}};
  const seen = [];
  let cursor = 0;
  for (let i = 0; i < 1000; i++) {
    const page = await (await fetch(`${BASE}/rounds/export?limit=1&cursor=${cursor}`, admin)).json();
    if (!page.rounds.length) break;
    seen.push(...page.rounds);
    assert.ok(page.next > cursor);
    cursor = page.next;
  }
  const mine = seen.filter(r => ids.includes(r.id));
  assert.equal(mine.length, 3);
  assert.ok(mine.every(r => !('junk' in r)));
  assert.ok(mine.every(r => r.hands[0].result === 'win' && !('secret' in r.hands[0]) && !('extra' in r.decisions[0])));
});

test('older scripts page by received time without skipping hands stored together', async () => {
  const s = await call('/session');
  const hex = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const ids = [hex(), hex(), hex()];
  await call('/rounds', {rounds: ids.map(id => ({version: 1, id, player: 'e'.repeat(32), day: '2026-12-08', net: 1}))}, s.body.token);
  const admin = {headers: {Authorization: 'Bearer ' + (process.env.QC21_ADMIN || 'dev-admin')}};
  const seen = [];
  let since = 0;
  for (let i = 0; i < 1000; i++) {
    const page = await (await fetch(`${BASE}/rounds/export?limit=1${since ? '&since=' + since : ''}`, admin)).json();
    if (!page.rounds.length) break;
    seen.push(...page.rounds);
    assert.equal(page.next, page.rounds[0].received);
    since = page.next;
  }
  assert.equal(seen.filter(r => ids.includes(r.id)).length, 3);
});
