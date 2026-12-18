'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const club = require('../club.js');

const round = (id, decisions) => ({id, net:10, dealer:'TS7H', hands:[{bet:10, cards:'TH9S', result:'win'}], decisions});

test('the level curve rises, then holds, and never ends', () => {
  assert.equal(club.levelOf(0).level, 1);
  assert.equal(club.levelOf(99).level, 1);
  assert.equal(club.levelOf(100).level, 2);
  assert.equal(club.levelOf(700).level, 5);
  assert.equal(club.levelOf(2700).level, 10);
  assert.equal(club.levelOf(10450).level, 20);
  assert.equal(club.levelOf(10449).level, 19);
  assert.equal(club.step(19), 1000);
  assert.equal(club.step(500), 1000);
  const far = club.levelOf(10450 + 1000 * 980 + 5);
  assert.equal(far.level, 1000);
  assert.equal(far.into, 5);
});

test('each round pays once, with a bonus for book-perfect play', () => {
  let s = club.recordRound(undefined, round('a', [{action:'hit', best:'hit'}]));
  assert.equal(s.xp, club.EARN.round + club.EARN.perfect);
  s = club.recordRound(s, round('a', [{action:'hit', best:'hit'}]));
  assert.equal(s.xp, club.EARN.round + club.EARN.perfect, 'the same round never pays twice');
  s = club.recordRound(s, round('b', [{action:'stand', best:'hit'}]));
  assert.equal(s.xp, 2 * club.EARN.round + club.EARN.perfect);
  s = club.recordRound(s, {id:'c', net:'x', hands:[]});
  assert.equal(s.xp, 2 * club.EARN.round + club.EARN.perfect, 'an unfinished round pays nothing');
});

test('history reconciliation is idempotent and keeps newest ids', () => {
  const history = Array.from({length:150}, (_, i) => round('r' + i));
  let s = club.reconcile(undefined, {history});
  assert.equal(s.xp, 150 * club.EARN.round);
  s = club.reconcile(s, {history});
  assert.equal(s.xp, 150 * club.EARN.round);
  assert.equal(s.ids[0], 'r0');
  s = club.reconcile(s, {history:[round('new'), ...history.slice(0, 149)]});
  assert.equal(s.xp, 151 * club.EARN.round);
});

test('practice counters pay only new highs', () => {
  let s = club.reconcile(undefined, {strategy:10, lesson:2, daily:1, test:1});
  const first = 10 * club.EARN.strategy + 2 * club.EARN.lesson + club.EARN.daily + club.EARN.test;
  assert.equal(s.xp, first);
  s = club.reconcile(s, {strategy:10, lesson:2, daily:1, test:1});
  assert.equal(s.xp, first, 'a reload pays nothing');
  s = club.reconcile(s, {strategy:0});
  assert.equal(s.xp, first, 'a reset counter takes nothing away');
  s = club.reconcile(s, {strategy:5});
  assert.equal(s.xp, first, 'a reset counter pays again only past its old best');
  s = club.reconcile(s, {strategy:12});
  assert.equal(s.xp, first + 2 * club.EARN.strategy);
  s = club.reconcile(s, {strategy:-4, lesson:'x', daily:Infinity});
  assert.equal(s.xp, first + 2 * club.EARN.strategy, 'bad values are ignored');
});

test('unlocks follow the level and every unlock is unique', () => {
  const keys = club.UNLOCKS.map(u => u.kind + ':' + u.id);
  assert.equal(new Set(keys).size, keys.length);
  for (const u of club.UNLOCKS) assert.ok(club.KINDS.includes(u.kind) && u.level >= 2);
  let s = club.normalize(null);
  assert.equal(club.unlocked(s, 'deck', 'four'), false);
  assert.equal(club.unlocked(s, 'deck', 'classic'), true, 'items outside the Club are always available');
  s = {...s, xp:700};
  assert.equal(club.unlocked(s, 'deck', 'four'), true);
  assert.equal(club.unlocked(s, 'chips', 'deco'), false);
  const due = club.pending(s);
  assert.deepEqual(due.items.map(u => u.id), ['bronze', 'riverboat', 'emerald', 'four']);
  s = club.markShown(s);
  assert.equal(club.pending(s).items.length, 0);
});

test('a newer save is preserved and never locks content', () => {
  const future = {v:99, xp:5, anything:true};
  assert.equal(club.normalize(future), future);
  assert.equal(club.reconcile(future, {strategy:50}), future);
  assert.equal(club.recordRound(future, round('z')), future);
  assert.equal(club.unlocked(future, 'back', 'glass'), true);
  assert.equal(club.view(future).unsupported, true);
});

test('the view names the next unlock and the title', () => {
  const v = club.view({v:1, xp:2700, ids:[], seen:{}, shown:1});
  assert.equal(v.level, 10);
  assert.equal(v.title, 'Member');
  assert.equal(v.nextUnlock.level, 12);
  assert.equal(v.toNext, club.step(10));
  assert.equal(club.view({v:1, xp:10450 + 30000}).stars, 1);
});
