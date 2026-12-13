'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createSaveStore} = require('../session-guard.js');

const SAVE = 'qc21-save-v1';
const PROFILE = 'bj-cincy';
const TABLE = 'bj-cincy-table';
const HISTORY = 'qc21-history-v1';

function storageFixture(initial = {}) {
  const records = new Map(Object.entries(initial).map(([key, value]) =>
    [key, typeof value === 'string' ? value : JSON.stringify(value)]));
  const calls = [], rejectRead = new Set(), rejectWrite = new Set();
  const storage = {
    getItem(key) {
      if (rejectRead.has(key)) throw new Error('Storage access denied');
      return records.get(key) ?? null;
    },
    setItem(key, value) {
      calls.push({key, value: String(value)});
      if (rejectWrite.has(key)) throw new Error('QuotaExceededError');
      records.set(key, String(value));
    },
    removeItem(key) {
      calls.push({key, remove: true});
      if (rejectWrite.has(key)) throw new Error('QuotaExceededError');
      records.delete(key);
    }
  };
  return {storage, records, calls, rejectRead, rejectWrite};
}

function gameState(bank = 1050, hands = 2) {
  return {
    profile: {
      bank, stats: {hands, won: hands, net: bank - 1000},
      set: {table: 'floor', coach: false}, train: {done: {}}, buy: {}, stash: null
    },
    table: {
      v: 1, table: 'floor', decks: 8, shoe: '2STS9DKH9C', pos: 5,
      bets: {main: 0, ll: 0, tri: 0, bu: 0}, lastResultId: 'round-2',
      round: {stage: 'settled', bank, ledger: {id: 'round-2'}}
    },
    history: [{id: 'round-2', net: 25}, {id: 'round-1', net: 25}]
  };
}

function assertPayload(actual, expected) {
  assert.deepEqual(actual.profile, expected.profile);
  assert.deepEqual(actual.table, expected.table);
  assert.deepEqual(actual.history, expected.history);
}

test('legacy progress loads without overwriting it before the first atomic migration', () => {
  const old = gameState();
  const f = storageFixture({[PROFILE]: old.profile, [TABLE]: old.table, [HISTORY]: old.history});
  const errors = [];
  const store = createSaveStore({storage: f.storage, canWrite: () => true, onError: e => errors.push(e)});
  const imported = store.load();
  assert.equal(imported.v, 1);
  assert.equal(imported.revision, 0);
  assertPayload(imported, old);
  assert.equal(f.records.has(SAVE), false);
  assert.equal(f.calls.length, 0, 'Reading/import preview must not destroy legacy data');
  assert.equal(errors.length, 0);
});

test('a settled round commits bankroll, table and history in one authoritative write', () => {
  const f = storageFixture(), errors = [], next = gameState();
  const store = createSaveStore({storage: f.storage, canWrite: () => true, onError: e => errors.push(e)});
  assert.equal(store.commit(next), true);
  const primaryWrites = f.calls.filter(call => call.key === SAVE);
  assert.equal(primaryWrites.length, 1);
  assert.equal(f.calls[0].key, SAVE, 'The coherent checkpoint must precede compatibility mirrors');
  const written = JSON.parse(primaryWrites[0].value);
  assert.equal(written.v, 1);
  assert.equal(written.revision, 1);
  assertPayload(written, next);
  const reopened = createSaveStore({storage: f.storage, canWrite: () => true, onError: e => errors.push(e)});
  assertPayload(reopened.load(), next);
  assert.equal(store.hasPending, false);
  assert.equal(errors.length, 0);
});

test('mismatched legacy writes cannot roll back a migrated checkpoint', () => {
  const f = storageFixture(), next = gameState();
  const store = createSaveStore({storage: f.storage, canWrite: () => true, onError: assert.fail});
  assert.equal(store.commit(next), true);
  f.records.set(PROFILE, JSON.stringify({...next.profile, bank: 1025}));
  f.records.set(TABLE, JSON.stringify({...next.table, pos: 1, lastResultId: null}));
  f.records.set(HISTORY, 'not valid legacy JSON');
  const reopened = createSaveStore({storage: f.storage, canWrite: () => true, onError: assert.fail});
  const loaded = reopened.load();
  assert.equal(loaded.revision, 1);
  assertPayload(loaded, next);
});

test('a profile-only update retains its matching hand and history and advances one revision', () => {
  const f = storageFixture(), old = gameState();
  const store = createSaveStore({storage: f.storage, canWrite: () => true, onError: assert.fail});
  assert.equal(store.commit(old), true);
  const profile = {...old.profile, set: {...old.profile.set, coach: true}};
  assert.equal(store.commit({profile}), true);
  const written = JSON.parse(f.records.get(SAVE));
  assert.equal(written.revision, 2);
  assertPayload(written, {...old, profile});
});

test('explicitly clearing a table does not resurrect its old checkpoint', () => {
  const f = storageFixture(), old = gameState();
  const store = createSaveStore({storage: f.storage, canWrite: () => true, onError: assert.fail});
  assert.equal(store.commit(old), true);
  assert.equal(store.commit({table: null}), true);
  const reopened = createSaveStore({storage: f.storage, canWrite: () => true, onError: assert.fail});
  assertPayload(reopened.load(), {...old, table: null});
});

test('a failed primary commit preserves the complete old save and retries once ownership is active', () => {
  const old = gameState(1025, 1), next = gameState(1050, 2), f = storageFixture();
  const errors = [];
  let active = true;
  const store = createSaveStore({storage: f.storage, canWrite: () => active,
    onError: error => { errors.push(error); active = false; }});
  assert.equal(store.commit(old), true);
  const before = new Map(f.records);
  f.calls.length = 0;
  f.rejectWrite.add(SAVE);
  assert.equal(store.commit(next), false);
  assert.deepEqual(f.records, before, 'A failed checkpoint must not update any legacy mirror');
  assert.deepEqual(f.calls.map(call => call.key), [SAVE]);
  assert.equal(errors.length, 1);
  assert.equal(store.hasPending, true);
  assert.equal(store.retry(), false, 'Retry cannot bypass an inactive session');
  assert.deepEqual(f.records, before);
  f.rejectWrite.delete(SAVE);
  active = true;
  assert.equal(store.retry(), true);
  assert.equal(store.hasPending, false);
  const recovered = JSON.parse(f.records.get(SAVE));
  assert.equal(recovered.revision, 2, 'A failed attempt must not count as an extra completed revision');
  assertPayload(recovered, next);
  const reopened = createSaveStore({storage: f.storage, canWrite: () => true, onError: assert.fail});
  assertPayload(reopened.load(), next);
});

test('legacy mirror failures do not discard a successfully committed checkpoint', () => {
  const old = gameState(1025, 1), next = gameState(1050, 2);
  const f = storageFixture({[PROFILE]: old.profile, [TABLE]: old.table, [HISTORY]: old.history});
  for (const key of [PROFILE, TABLE, HISTORY]) f.rejectWrite.add(key);
  const errors = [];
  const store = createSaveStore({storage: f.storage, canWrite: () => true, onError: e => errors.push(e)});
  assert.equal(store.commit(next), true);
  assert.equal(store.hasPending, false);
  assert.equal(errors.length, 0, 'A compatibility-cache failure is not a lost game save');
  const reopened = createSaveStore({storage: f.storage, canWrite: () => true, onError: e => errors.push(e)});
  assertPayload(reopened.load(), next);
  assert.equal(errors.length, 0);
});

test('retrying an interrupted save cannot replace a newer committed revision', () => {
  const f = storageFixture(), errors = [];
  const store = createSaveStore({storage: f.storage, canWrite: () => true, onError: e => errors.push(e)});
  assert.equal(store.commit(gameState(1025, 1)), true);
  f.rejectWrite.add(SAVE);
  assert.equal(store.commit(gameState(1050, 2)), false);
  assert.equal(store.hasPending, true);
  f.rejectWrite.delete(SAVE);
  // A different legitimate writer has advanced the save while this attempt was
  // interrupted. The pending payload must not overwrite that newer result.
  const other = createSaveStore({storage: f.storage, canWrite: () => true, onError: assert.fail});
  const newer = gameState(1075, 3);
  assert.equal(other.commit(newer), true);
  const before = new Map(f.records), errorCount = errors.length;
  f.calls.length = 0;
  assert.equal(store.retry(), false);
  assert.equal(store.hasPending, true);
  assert.equal(errors.length, errorCount + 1);
  assert.equal(f.calls.length, 0);
  assert.deepEqual(f.records, before);
  assertPayload(other.load(), newer);
});

test('an inactive owner cannot write or queue stale game state for a later retry', () => {
  const existing = {v: 1, revision: 9, ...gameState()}, f = storageFixture({[SAVE]: existing});
  const errors = [];
  const store = createSaveStore({storage: f.storage, canWrite: () => false, onError: e => errors.push(e)});
  assert.equal(store.commit(gameState(500, 0)), false);
  assert.equal(store.hasPending, false);
  assert.equal(f.calls.length, 0);
  assert.deepEqual(JSON.parse(f.records.get(SAVE)), existing);
  assert.equal(errors.length, 0);
});

test('corrupt or unsupported canonical records fail closed without falling back to old mirrors', () => {
  const old = gameState(1025, 1);
  for (const raw of [
    '{"v":1,',
    JSON.stringify({v: 99, revision: 4, ...old}),
    JSON.stringify({v: 1, revision: 4, profile: old.profile, table: old.table, history: {}})
  ]) {
    const f = storageFixture({[SAVE]: raw, [PROFILE]: old.profile, [TABLE]: old.table, [HISTORY]: old.history});
    const before = new Map(f.records), errors = [];
    const store = createSaveStore({storage: f.storage, canWrite: () => true, onError: e => errors.push(e)});
    assert.equal(store.load(), null);
    assert.ok(errors.length >= 1);
    assert.equal(store.commit(gameState()), false);
    assert.deepEqual(f.records, before);
    assert.equal(f.calls.length, 0);
  }
});

test('unreadable primary storage is an error, not permission to import or overwrite older data', () => {
  const old = gameState(1025, 1);
  const f = storageFixture({[SAVE]: {v: 1, revision: 5, ...gameState()}, [PROFILE]: old.profile});
  f.rejectRead.add(SAVE);
  const before = new Map(f.records), errors = [];
  const store = createSaveStore({storage: f.storage, canWrite: () => true, onError: e => errors.push(e)});
  assert.equal(store.load(), null);
  assert.ok(errors.length >= 1);
  assert.equal(store.commit(old), false);
  assert.equal(f.calls.length, 0);
  assert.deepEqual(f.records, before);
});

test('a malformed canonical profile cannot be loaded or silently replaced by a fresh bankroll', () => {
  const old = gameState(7250, 42);
  const rawProfiles = ['null', '"player"', '[]', '{}', '{"bank":null}',
    '{"bank":"7250"}', '{"bank":1e400}', '{"bank":-1e400}'];
  for (const profile of rawProfiles) {
    const raw = `{"v":1,"revision":9,"profile":${profile},"table":null,"history":[{"id":"existing-round","net":25}]}`;
    const f = storageFixture({[SAVE]: raw, [PROFILE]: old.profile, [TABLE]: old.table, [HISTORY]: old.history});
    const before = new Map(f.records), errors = [];
    const store = createSaveStore({storage: f.storage, canWrite: () => true, onError: e => errors.push(e)});
    assert.equal(store.load(), null, `Invalid profile must fail closed: ${profile}`);
    assert.equal(store.commit(gameState(1000, 0)), false);
    assert.ok(errors.length >= 1);
    assert.equal(store.hasPending, false);
    assert.equal(f.calls.length, 0);
    assert.deepEqual(f.records, before, 'Malformed progress must remain available for recovery');
  }
});

test('invalid outgoing profiles cannot replace or queue over the previous valid saved game', () => {
  const old = gameState(7250, 42);
  const invalid = [null, 'player', [], {}, {bank: null}, {bank: '1000'},
    {bank: NaN}, {bank: Infinity}, {bank: -Infinity}];
  for (const profile of invalid) {
    const f = storageFixture({[SAVE]: {v: 1, revision: 9, ...old},
      [PROFILE]: old.profile, [TABLE]: old.table, [HISTORY]: old.history});
    const before = new Map(f.records), errors = [];
    const store = createSaveStore({storage: f.storage, canWrite: () => true, onError: e => errors.push(e)});
    assert.equal(store.commit({profile}), false);
    assert.equal(errors.length, 1);
    assert.equal(store.hasPending, false, 'An invalid payload is not a retryable checkpoint');
    assert.equal(f.calls.length, 0);
    assert.deepEqual(f.records, before);
    assertPayload(store.load(), old);
  }
});
