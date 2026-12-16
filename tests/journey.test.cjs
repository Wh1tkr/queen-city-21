'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const journey = require('../journey.js');

const NOW = 1797379200000;
const finish = (id, patch = {}) => ({
  id, when:NOW - 60000, net:25, dealer:'8S8H',
  hands:[{cards:'TSQH', result:'win', bet:25}], ...patch
});
const finished = number => Array.from({length:number}, (_, index) => finish(`round-${index + 1}`));
const goal = (state, id) => journey.view(state).goals.find(item => item.id === id);
const deepFreeze = value => {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};

test('a new Journey starts at zero and never imports a dealt-hand or bankroll counter', () => {
  const state = journey.reconcile(null, {stats:{hands:1000, won:500, net:10000}, hands:1000, bank:50000}, NOW);
  assert.deepEqual(state, {
    v:1, progress:{lessons:0, strategyCorrect:0, flashcardsLearned:0, workouts:0, savedDesigns:0},
    roundIds:[], worlds:[], earned:{}
  });
  const view = journey.view(state);
  assert.equal(view.points, 0);
  assert.equal(view.rank.name, 'Newcomer');
  assert.equal(view.nextReward.id, 'copper-lounge');
  assert.equal(view.goals.length, 10);
  assert.ok(view.goals.every(item => !item.complete && item.progress === 0));
  assert.ok(view.rewards.every(item => !item.earned));
});

test('legacy credit uses unique finished receipts and imports learning facts without inventing award dates', () => {
  const receipt = finish('settled-1');
  const facts = deepFreeze({
    history:[receipt, receipt, {id:'dealt', when:NOW - 50000, decisions:[]}, finish('bad', {net:NaN})],
    lessons:1, strategyCorrect:9, flashcardsLearned:2, workouts:0,
    worlds:['casino'], savedDesigns:0, stats:{hands:900}
  });
  const state = journey.reconcile(undefined, facts, NOW);
  assert.deepEqual(state.roundIds, ['settled-1']);
  assert.equal(journey.view(state).points, 150);
  assert.deepEqual(state.earned, {round1:NOW, lesson1:NOW});
  assert.equal(goal(state, 'round25').progress, 1);
  assert.equal(goal(state, 'strategy10').progress, 9);
  assert.equal(goal(state, 'strategy10').complete, false);
  assert.deepEqual(journey.reconcile(state, facts, NOW + 5000), state);
});

test('unfinished, malformed, and unsupported receipts cannot award completed-round credit', () => {
  const invalid = [
    null, {}, {id:'dealt', hands:[]}, finish('', {}), finish('with space'), finish('x'.repeat(129)),
    finish('no-net', {net:undefined}), finish('string-net', {net:'25'}), finish('infinite', {net:Infinity}),
    finish('no-dealer', {dealer:undefined}), finish('bad-dealer', {dealer:'10S8H'}),
    finish('one-dealer-card', {dealer:'8S'}), finish('no-hands', {hands:[]}),
    finish('too-many-hands', {hands:Array(5).fill({cards:'TSQH', result:'win', bet:25})}),
    ...['', 'playing', 'loss', '<script>'].map(result => finish(`bad-result-${result.length}`, {hands:[{cards:'TSQH', result, bet:25}]})),
    ...[0, -1, Infinity, NaN, '25'].map(bet => finish('bad-bet', {hands:[{cards:'TSQH', result:'win', bet}]})),
    finish('bad-player-cards', {hands:[{cards:'TS', result:'win', bet:25}]}),
    finish('bad-split', {hands:[{cards:'TSQH', result:'win', bet:25}, {cards:'8C8D', result:'', bet:25}]})
  ];
  let state = journey.normalize();
  for (const receipt of invalid) state = journey.recordRound(state, receipt, NOW);
  assert.deepEqual(state.roundIds, []);
  assert.equal(journey.view(state).points, 0);
  assert.equal(journey.view(journey.reconcile(null, {history:invalid}, NOW)).points, 0);

  for (const result of ['win', 'lose', 'bust', 'push', 'bj', 'even']) {
    state = journey.recordRound(state, finish(`valid-${result}`, {hands:[{cards:'TSQH', result, bet:25}]}), NOW);
  }
  assert.equal(state.roundIds.length, 6, 'Every production settlement result is accepted');
  assert.equal(journey.view(state).points, 50, 'Result, wager, and net do not change Journey points');
});

test('round milestone credit is exactly once across duplicate events, reloads, and more than 150 later rounds', () => {
  let state = journey.normalize();
  for (let index = 1; index <= 24; index++) {
    const receipt = finish(`round-${index}`);
    state = journey.recordRound(state, receipt, NOW + index);
    const checkpoint = JSON.stringify(state);
    state = journey.recordRound(JSON.parse(checkpoint), receipt, NOW + 1000);
    assert.equal(JSON.stringify(state), checkpoint);
  }
  assert.equal(goal(state, 'round25').complete, false);
  assert.equal(goal(state, 'round25').progress, 24);
  state = journey.recordRound(state, finish('round-25'), NOW + 25);
  assert.equal(journey.view(state).points, 200);
  assert.equal(state.earned.round1, NOW + 1);
  assert.equal(state.earned.round25, NOW + 25);
  const complete = JSON.stringify(state);
  for (let index = 26; index <= 300; index++) state = journey.recordRound(state, finish(`round-${index}`), NOW + index);
  state = journey.reconcile(state, {history:[finish('round-1'), ...finished(150)]}, NOW + 1000);
  assert.equal(JSON.stringify(state), complete);
  assert.equal(state.roundIds.length, 25, 'Every credited ID is retained; no deduplication eviction window exists');
});

test('migration cannot infer missing lifetime history and a later recorded round can finish the bounded goal', () => {
  let state = journey.reconcile(null, {history:finished(24), stats:{hands:10000}}, NOW);
  assert.equal(state.roundIds.length, 24);
  assert.equal(goal(state, 'round25').complete, false);
  state = journey.recordRound(state, finish('new-round'), NOW + 1);
  assert.equal(goal(state, 'round25').complete, true);
  assert.equal(state.earned.round25, NOW + 1);
  const started = Array.from({length:150}, (_, index) => ({id:`started-${index}`}));
  assert.equal(journey.reconcile(null, {history:[...started, finish('outside-history')]}, NOW).roundIds.length, 0);
});

test('learning, exploration, and named design milestones stay earned when source counters reset', () => {
  let state = journey.reconcile(null, {
    history:finished(25), lessons:3, strategyCorrect:50, flashcardsLearned:5, workouts:1,
    worlds:['casino', 'orbital', 'grove'], savedDesigns:1
  }, NOW);
  const earned = JSON.stringify(state);
  assert.equal(journey.view(state).points, 1200);
  assert.equal(journey.view(state).rank.name, 'Curator');
  assert.equal(journey.view(state).rank.nextAt, null);
  assert.equal(journey.view(state).nextReward, null);
  assert.ok(journey.view(state).goals.every(item => item.complete));
  assert.ok(journey.view(state).rewards.every(item => item.earned));
  state = journey.reconcile(state, {
    history:[], lessons:0, strategyCorrect:0, flashcardsLearned:0, workouts:0, worlds:[], savedDesigns:0
  }, NOW + 1000);
  assert.equal(JSON.stringify(state), earned);

  const recovered = journey.normalize({v:1, earned:{lesson1:NOW}});
  assert.equal(journey.view(recovered).points, 100, 'Known valid stored awards survive even if a source counter is missing');
  assert.equal(goal(recovered, 'lesson1').progress, 1);
  assert.equal(goal(recovered, 'lesson1').complete, true);
});

test('world and design events are monotonic, validate known world IDs, and do not multiply points', () => {
  let state = journey.normalize();
  for (const world of ['casino', 'casino', 'not-a-world', {}, null]) state = journey.visitWorld(state, world, NOW);
  assert.deepEqual(state.worlds, ['casino']);
  assert.equal(goal(state, 'worlds3').progress, 1);
  state = journey.visitWorld(state, 'orbital', NOW + 1);
  state = journey.visitWorld(state, 'abyss', NOW + 2);
  assert.equal(state.earned.worlds3, NOW + 2);
  state = journey.saveDesign(state, NOW + 3);
  const checkpoint = JSON.stringify(state);
  assert.equal(journey.view(state).points, 200);
  state = journey.saveDesign(state, NOW + 4);
  state = journey.reconcile(state, {savedDesigns:500, worlds:['abyss']}, NOW + 5);
  assert.equal(JSON.stringify(state), checkpoint);
});

test('malformed state, timestamps, unknown award IDs, and inherited properties cannot inflate points', () => {
  const state = journey.normalize({
    v:1, points:10000000, xp:10000000,
    progress:{lessons:-1, strategyCorrect:Infinity, flashcardsLearned:'5', workouts:NaN, savedDesigns:1.9, fake:999},
    roundIds:['one', 'one', '', null, 'unsafe id'], worlds:['casino', 'casino', 'unknown'],
    earned:{round1:0, round25:-1, lesson1:'1797379200000', lessons3:Infinity, strategy10:NaN,
      strategy50:1.1, flashcards5:8640000000000001, workout1:NOW, worlds3:NOW, design1:NOW, invented:NOW}
  });
  assert.deepEqual(state.progress, {lessons:0, strategyCorrect:0, flashcardsLearned:0, workouts:0, savedDesigns:1});
  assert.deepEqual(state.roundIds, ['one']);
  assert.deepEqual(state.worlds, ['casino']);
  assert.deepEqual(state.earned, {workout1:NOW, worlds3:NOW, design1:NOW});
  assert.equal(journey.view(state).points, 350);
  assert.equal(journey.view({v:1, earned:Object.create({round25:NOW})}).points, 0);
  assert.equal(journey.reconcile(null, Object.create({lessons:3, workouts:1}), NOW).progress.lessons, 0);
  for (const invalid of [null, [], 3, 'journey', {v:'2'}, {v:-1}, {v:NaN}, {v:1, earned:[]}, {v:1, progress:[]}]) {
    assert.equal(journey.view(invalid).points, 0);
  }
  const capped = journey.reconcile(null, {lessons:1e10, strategyCorrect:1e10, flashcardsLearned:1e10, workouts:1e10, savedDesigns:1e10}, NOW);
  assert.deepEqual(capped.progress, {lessons:3, strategyCorrect:50, flashcardsLearned:5, workouts:1, savedDesigns:1});
  const repairedTime = journey.reconcile(null, {lessons:1}, -1).earned.lesson1;
  assert.ok(Number.isSafeInteger(repairedTime) && repairedTime > 0 && repairedTime <= 8640000000000000);
});

test('newer Journey schemas remain untouched by every updater and expose an explicit unsupported view', () => {
  const newer = deepFreeze({v:2, progress:{futureMetric:8}, earned:{futureAward:{date:NOW}}, payload:['keep', {value:4}]});
  const checkpoint = JSON.stringify(newer);
  for (const update of [
    raw => journey.normalize(raw),
    raw => journey.reconcile(raw, {history:finished(25), lessons:3}, NOW),
    raw => journey.recordRound(raw, finish('new'), NOW),
    raw => journey.visitWorld(raw, 'grove', NOW),
    raw => journey.saveDesign(raw, NOW)
  ]) {
    assert.equal(update(newer), newer);
    assert.equal(JSON.stringify(newer), checkpoint);
  }
  const view = journey.view(newer);
  assert.equal(view.unsupported, true);
  assert.deepEqual(view.goals, []);
  assert.deepEqual(view.rewards, []);
  assert.equal(view.nextReward, null);
});

test('reward thresholds are exact and cosmetic catalogs cannot inject game, world, or title changes', () => {
  const states = [
    [journey.reconcile(null, {lessons:1}, NOW), 100, ['copper-lounge']],
    [journey.reconcile(null, {lessons:3, strategyCorrect:10}, NOW), 350, ['copper-lounge', 'midnight-sapphire']],
    [journey.reconcile(null, {history:finished(25), lessons:3, strategyCorrect:50}, NOW), 700,
      ['copper-lounge', 'midnight-sapphire', 'ivory-atelier']]
  ];
  for (const [state, points, expected] of states) {
    const view = journey.view(state);
    assert.equal(view.points, points);
    assert.deepEqual(view.rewards.filter(item => item.earned).map(item => item.id), expected);
  }
  const below = journey.view(journey.recordRound(null, finish('first'), NOW));
  assert.equal(below.points, 50);
  assert.ok(below.rewards.every(item => !item.earned));
  const visualKeys = new Set(['felt', 'rail', 'trim', 'texture', 'railMaterial', 'lighting', 'room', 'lightColor',
    'intensity', 'stitch', 'stitchColor', 'chipStyle', 'chipEdge', 'cardEdge', 'equipment', 'metal', 'font',
    'mark', 'buttons', 'deck', 'back', 'motion', 'reaction', 'chipColors']);
  for (const reward of journey.REWARDS) {
    assert.ok(Object.keys(reward.look).every(key => visualKeys.has(key)));
    assert.ok(Object.isFrozen(reward) && Object.isFrozen(reward.look) && Object.isFrozen(reward.look.chipColors));
    assert.throws(() => { reward.look.felt = '#000000'; }, TypeError);
    assert.equal(journey.reward(reward.id), reward);
  }
  assert.equal(journey.reward('__proto__'), null);
  assert.equal(journey.reward('unknown'), null);
  assert.equal(journey.reward(null), null);
});

test('all transitions and view derivation leave frozen inputs and source receipts untouched', () => {
  const state = deepFreeze(journey.reconcile(null, {lessons:1, history:finished(1)}, NOW));
  const facts = deepFreeze({history:finished(3), lessons:3, strategyCorrect:12, worlds:['grove'], savedDesigns:1});
  const receipt = deepFreeze(finish('event'));
  const original = JSON.stringify({state, facts, receipt});
  journey.normalize(state);
  journey.reconcile(state, facts, NOW + 1);
  journey.recordRound(state, receipt, NOW + 1);
  journey.visitWorld(state, 'orbital', NOW + 1);
  journey.saveDesign(state, NOW + 1);
  const view = journey.view(state);
  view.goals[0].title = 'External view edit';
  view.rank.name = 'External view edit';
  assert.equal(JSON.stringify({state, facts, receipt}), original);
  assert.equal(journey.view(state).goals[0].title, 'First round');
  assert.equal(journey.view(state).rank.name, 'Explorer');
});

test('the shipped browser module exposes the same model without DOM or storage dependencies', () => {
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../journey.js'), 'utf8'), context);
  assert.ok(Object.isFrozen(context.QC21Journey));
  const state = context.QC21Journey.reconcile(null, {lessons:1}, NOW);
  assert.equal(context.QC21Journey.view(state).points, 100);
  assert.equal(context.QC21Journey.reward('copper-lounge').look.metal, 'copper');
});
