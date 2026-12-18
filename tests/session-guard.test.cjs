'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {createSessionGuard, createSaveStore, repeatedAction, OWNER, REQUEST, SAVE} = require('../session-guard.js');

const tick = () => new Promise(resolve => setImmediate(resolve));

function fixture(withLocks = true, transferTimeout = 1000, manualTime = false) {
  const saved = new Map(), listeners = new Map(), held = new Map(), waiting = new Map();
  const timers = new Map(), releases = [];
  let ids = 0, timerIds = 0, now = 0, holdReleases = false;
  const schedule = (callback, delay) => {
    if (!manualTime) return setTimeout(callback, delay >= 1000 ? delay : Math.min(delay, 5));
    const id = ++timerIds; timers.set(id, {at:now + delay, callback}); return id;
  };
  const cancel = id => manualTime ? timers.delete(id) : clearTimeout(id);
  async function advance(milliseconds) {
    assert.equal(manualTime, true);
    const end = now + milliseconds;
    await tick();
    while (true) {
      const next = [...timers].filter(([,timer]) => timer.at <= end).sort((a,b) => a[1].at-b[1].at)[0];
      if (!next) break;
      const [id,timer] = next; now = timer.at; timers.delete(id); timer.callback(); await tick();
    }
    now = end; await tick();
  }
  const locks = withLocks ? {
    request(name, options, callback) {
      assert.equal(options.steal, undefined, 'A live saved-game owner must release cooperatively');
      if (held.has(name) && options.ifAvailable) return Promise.resolve(callback(null));
      return new Promise((resolve, reject) => {
        const queue = waiting.get(name) || [];
        waiting.set(name, queue);
        const entry = {grant: null};
        const abort = () => {
          const index = queue.indexOf(entry);
          if (index >= 0) queue.splice(index, 1);
          reject(new DOMException('Request aborted', 'AbortError'));
        };
        entry.grant = () => {
          options.signal?.removeEventListener('abort', abort);
          held.set(name, entry);
          Promise.resolve().then(() => callback({name})).then(resolve, reject).finally(() => {
            const release = () => {
              if (held.get(name) === entry) held.delete(name);
              queue.shift()?.grant();
            };
            if (holdReleases) releases.push(release); else release();
          });
        };
        if (options.signal?.aborted) return abort();
        if (held.has(name)) {
          queue.push(entry);
          options.signal?.addEventListener('abort', abort, {once:true});
        } else entry.grant();
      });
    }
  } : null;
  function tab(session = new Map(), navigationType = 'navigate') {
    const who = ++ids;
    const storage = {
      getItem: key => saved.get(key) ?? null,
      setItem(key, value) {
        saved.set(key, String(value));
        for (const [other, listener] of listeners) {
          if (other !== who) queueMicrotask(() => listener({key, newValue: String(value)}));
        }
      },
      removeItem(key) {
        saved.delete(key);
        for (const [other, listener] of listeners) {
          if (other !== who) queueMicrotask(() => listener({key, newValue: null}));
        }
      }
    };
    let lost = 0, paused = false, receiver;
    const deferred = [], states = [];
    const guard = createSessionGuard({storage, locks, navigationType,
      sessionStorage: {getItem: key => session.get(key) ?? null,
        setItem: (key, value) => session.set(key, String(value)), removeItem: key => session.delete(key)},
      id: () => String(++ids), transferTimeout,
      setTimeout: schedule, clearTimeout: cancel,
      listen: listener => {
        receiver = listener;
        listeners.set(who, event => paused ? deferred.push(event) : listener(event));
      }, unlisten: () => listeners.delete(who),
      onState: (state, reason) => states.push({state, reason}),
      onLost: () => { lost++; }
    });
    return {guard, storage, session, states, lost: () => lost, stopDelivering: () => listeners.delete(who),
      pauseDelivery: () => { paused = true; },
      resumeDelivery: () => { paused = false; for (const event of deferred.splice(0)) queueMicrotask(() => receiver(event)); }};
  }
  return {tab, saved, locks, advance,
    pendingLocks: () => [...waiting.values()].reduce((count, queue) => count + queue.length, 0),
    pendingTimers: () => timers.size,
    holdLockRelease: () => { holdReleases = true; },
    releaseLocks: () => { holdReleases = false; for (const release of releases.splice(0)) release(); }};
}

async function delayedTabs(t, withLocks, count = 3) {
  const f = fixture(withLocks, 30, true), tabs = Array.from({length:count}, () => f.tab());
  t.after(() => tabs.forEach(tab => tab.guard.destroy()));
  tabs[0].guard.start(); await f.advance(60);
  assert.equal(tabs[0].guard.state, 'active');
  for (const tab of tabs.slice(1)) tab.guard.start();
  await f.advance(60);
  for (const tab of tabs.slice(1)) assert.equal(tab.guard.state, 'passive');
  return {f, a:tabs[0], b:tabs[1], c:tabs[2]};
}

// Execute the production save path, including its ownership check. This is the
// path that previously replaced a completed round with a stale tab's bankroll.
function game(guard, storage, profile) {
  const source = fs.readFileSync(require.resolve('../index.html'), 'utf8');
  const section = (start, end) => {
    const from = source.indexOf(start), to = source.indexOf(end, from);
    assert.ok(from >= 0 && to > from, `Production source boundaries exist: ${start}`);
    return source.slice(from, to);
  };
  const production = section('function tableSnapshot(){', 'function restoreTable(){') + '\n' +
    section('function journeyReconcile(profile,history){', 'function journeyAppliedReward(){') + '\n' +
    section('function journeyRender(){', 'function journeyOpenMaker(') + '\n' +
    section('function clubFacts(profile){', 'function clubHome(') + '\n' +
    section('const save=(roundCheckpoint=false)=>{', 'window.QC21Session.setCheckpoint(');
  const store = createSaveStore({storage, canWrite:()=>guard.canWrite(), onError:()=>guard.blockStorage()});
  const context = vm.createContext({guard, localStorage: storage, initial: profile,
    window:{QC21Save:store, QC21Session:guard}});
  vm.runInContext(`
    const P=structuredClone(initial),gameSessionActive=()=>guard.canWrite();
    const NET={on:false,client:false},canTbl=()=>true,checkBadges=()=>{};
    // Exercise the real Journey hooks before feature initialization in this
    // session-only fixture. journey.test.cjs and test_journey_integration.py
    // cover initialized Journey progress and its canonical-save integration.
    const journeyReady=false,journeyUI=null,clubReady=false;
    const cash=n=>Math.round(n*100)/100,sum=o=>o.main+o.ll+o.bu+(o.tri||0);
    let phase='betting',roundStart=1000,bets={main:0,ll:0,tri:0,bu:0};
    const TK='bj-cincy-table',PLS=[],STYLES=[],TB={decks:8},ME={chips:[]},wallet=p=>p.chips;
    let shoe=[{r:'2',s:'S'}],pos=1,cut=312,cutOut=false,discN=0,rc=0,tensSeen=0,reshuffle=false;
    let dealerFloat=[],SNAP=null,hist=[],journal=[],lastResultId=null,last=null,target='main',SH={hands:0};
    const encC=cs=>cs.map(c=>c.r+c.s).join('');
  `.replace('structuredClone(initial)', 'JSON.parse(JSON.stringify(initial))') + production, context);
  return code => vm.runInContext(code, context);
}
const profile = bank => ({bank, stats:{hands:0,won:0,net:0},set:{table:'floor',coach:true},train:{},buy:{},stash:null});

test('second tab cannot initialize or overwrite the active saved game', async () => {
  const f = fixture(), a = f.tab(), b = f.tab();
  a.guard.start(); await a.guard.ready;
  b.guard.start(); await tick();
  assert.equal(a.guard.canWrite(), true);
  assert.equal(b.guard.canWrite(), false);
  assert.equal(b.guard.state, 'passive');
  let bStarted = false; b.guard.ready.then(() => { bStarted = true; });
  const runA = game(a.guard, a.storage, profile(1000));
  const staleB = game(b.guard, b.storage, profile(1000));
  runA("P.bank=1050;P.stats.hands=2;P.stats.net=50;pos=9;journal=[{net:25},{net:25}];save()");
  staleB('P.set.coach=false;save()');
  assert.equal(JSON.parse(f.saved.get('bj-cincy')).bank, 1050);
  assert.equal(JSON.parse(f.saved.get('bj-cincy')).stats.hands, 2);
  assert.equal(JSON.parse(f.saved.get('bj-cincy-table')).pos, 9);
  assert.equal(JSON.parse(f.saved.get('qc21-history-v1')).length, 2);
  assert.equal(JSON.parse(f.saved.get(SAVE)).profile.bank, 1050);
  assert.equal(JSON.parse(f.saved.get(SAVE)).table.pos, 9);
  assert.equal(JSON.parse(f.saved.get(SAVE)).history.length, 2);
  assert.equal(bStarted, false);
  a.guard.destroy(); b.guard.destroy();
});

test('takeover loads the newest checkpoint and rejects late saves from the old tab', async () => {
  const f = fixture(), a = f.tab(), b = f.tab();
  a.guard.start(); await a.guard.ready; b.guard.start(); await tick();
  const runA = game(a.guard, a.storage, profile(1000));
  runA('P.bank=1050;P.stats.hands=2;P.stats.net=50;save()');
  let checkpoints = 0;
  a.guard.setCheckpoint(() => { checkpoints++; return runA('save()'); });
  b.guard.takeover(); await b.guard.ready; await tick();
  assert.equal(checkpoints, 1);
  assert.equal(a.guard.canWrite(), false);
  assert.equal(a.lost(), 1);
  assert.equal(b.guard.canWrite(), true);
  const runB = game(b.guard, b.storage, JSON.parse(f.saved.get('bj-cincy')));
  runB('P.set.coach=false;save()');
  runA('P.bank=500;save()');
  assert.equal(JSON.parse(f.saved.get('bj-cincy')).bank, 1050);
  assert.equal(JSON.parse(f.saved.get('bj-cincy')).stats.hands, 2);
  a.guard.destroy(); b.guard.destroy();
});

test('staged chips are flushed before takeover without charging them twice', async () => {
  const f = fixture(), a = f.tab(), b = f.tab();
  a.guard.start(); await a.guard.ready; b.guard.start(); await tick();
  const runA = game(a.guard, a.storage, profile(1000));
  runA("P.bank=975;bets.main=25;hist=[{k:'main',v:25}];save()");
  a.guard.setCheckpoint(() => runA('save()'));
  b.guard.takeover(); await b.guard.ready;
  const p = JSON.parse(f.saved.get('bj-cincy')), table = JSON.parse(f.saved.get('bj-cincy-table'));
  assert.equal(p.bank, 1000);
  assert.equal(table.bets.main, 25);
  assert.equal(p.bank - table.bets.main, 975);
  a.guard.destroy(); b.guard.destroy();
});

test('normal reload releases ownership and resumes without a takeover prompt', async () => {
  const f = fixture(), first = f.tab();
  first.guard.start(); await first.guard.ready;
  first.guard.destroy(); await tick();
  const reloaded = f.tab(first.session, 'reload');
  reloaded.guard.start(); await reloaded.guard.ready;
  assert.equal(reloaded.guard.state, 'active');
  reloaded.guard.destroy();
});

test('revoked document reload stays passive and cannot steal ownership back', async () => {
  const f = fixture(), a = f.tab(), b = f.tab();
  a.guard.start(); await a.guard.ready; b.guard.start(); await tick();
  b.guard.takeover(); await b.guard.ready; await tick();
  a.guard.destroy();
  const oldReload = f.tab(a.session, 'reload'); oldReload.guard.start(); await tick();
  assert.equal(oldReload.guard.state, 'passive');
  assert.equal(b.guard.canWrite(), true);
  b.guard.destroy(); await tick();
  assert.equal(oldReload.guard.state, 'passive');
  assert.equal(oldReload.guard.canWrite(), false);
  assert.equal(f.saved.has(OWNER), false);
  oldReload.guard.destroy();
});

test('storage fallback elects one owner and protects it through explicit takeover', async () => {
  const f = fixture(false), a = f.tab(), b = f.tab();
  a.guard.start(); b.guard.start(); await a.guard.ready; await tick();
  assert.equal(a.guard.canWrite(), true);
  assert.equal(b.guard.canWrite(), false);
  b.guard.takeover(); await b.guard.ready; await tick();
  assert.equal(a.guard.canWrite(), false);
  assert.equal(b.guard.canWrite(), true);
  assert.equal(JSON.parse(f.saved.get(OWNER)).mode, 'storage');
  a.guard.destroy(); b.guard.destroy();
});

test('rejected Web Locks requests fall back to guarded storage ownership', async () => {
  const f = fixture();
  f.locks.request = () => Promise.reject(new DOMException('Unavailable in this environment', 'SecurityError'));
  const a = f.tab(), b = f.tab();
  a.guard.start(); await a.guard.ready;
  b.guard.start(); await tick(); await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(a.guard.canWrite(), true);
  assert.equal(b.guard.canWrite(), false);
  assert.equal(JSON.parse(f.saved.get(OWNER)).mode, 'storage');
  a.guard.destroy(); b.guard.destroy();
});

test('a shared table refuses local takeover without abandoning its players', async () => {
  const f = fixture(), a = f.tab(), b = f.tab();
  a.guard.start(); await a.guard.ready;
  a.guard.setCheckpoint(() => 'shared');
  b.guard.start(); await tick();
  b.guard.takeover(); await tick(); await tick();
  assert.equal(a.guard.canWrite(), true);
  assert.equal(a.lost(), 0);
  assert.equal(b.guard.state, 'passive');
  assert.equal(b.guard.canWrite(), false);
  a.guard.destroy(); b.guard.destroy();
});

test('an unresponsive owner times out safely without its lock being stolen', async () => {
  for (const withLocks of [true, false]) {
    const f = fixture(withLocks, 30), a = f.tab(), b = f.tab();
    a.guard.start(); await a.guard.ready;
    const before = f.saved.get(OWNER);
    a.stopDelivering(); // Frozen documents cannot receive a checkpoint request.
    b.guard.start(); await tick();
    let initialized = false; b.guard.ready.then(() => { initialized = true; });
    b.guard.takeover();
    await new Promise(resolve => setTimeout(resolve, 25));
    assert.equal(a.guard.canWrite(), true);
    assert.equal(f.saved.get(OWNER), before);
    assert.equal(b.guard.state, 'passive');
    assert.equal(b.guard.canWrite(), false);
    assert.equal(initialized, false);
    a.guard.destroy(); b.guard.destroy();
  }
});

test('a timed-out Continue completes after late owner release while an unrequested tab stays passive', async t => {
  for (const withLocks of [true, false]) {
    const {f,a,b,c} = await delayedTabs(t, withLocks);
    const snapshot = {v:1,revision:7,profile:profile(1000),
      table:{pos:1,round:{stage:'deal',bank:975,bet:25}},history:[]};
    a.storage.setItem(SAVE, JSON.stringify(snapshot));
    const store = createSaveStore({storage:a.storage,canWrite:()=>a.guard.canWrite(),onError:()=>a.guard.blockStorage()});
    let checkpoints = 0, started = false, bystanderStarted = false;
    a.guard.setCheckpoint(() => { checkpoints++; return store.commit({profile:profile(1000)}); });
    b.guard.ready.then(() => { started = true; });
    c.guard.ready.then(() => { bystanderStarted = true; });
    a.pauseDelivery(); b.guard.takeover();
    const request = f.saved.get(REQUEST), owner = f.saved.get(OWNER);
    await f.advance(31);
    assert.deepEqual(b.states.at(-1), {state:'passive',reason:'waiting'});
    assert.equal(started, false);
    assert.equal(b.guard.canWrite(), false);
    assert.equal(a.guard.canWrite(), true);
    assert.equal(f.saved.get(OWNER), owner);
    assert.equal(checkpoints, 0);
    if (!withLocks) {
      await f.advance(90);
      assert.equal(f.pendingTimers(), 0, 'A timed-out storage fallback waits for owner events, not a polling loop');
    }
    a.resumeDelivery(); await f.advance(150);
    assert.equal(b.guard.state, 'active', 'The original Continue must finish after the owner releases');
    assert.equal(started, true);
    assert.equal(b.guard.canWrite(), true);
    assert.equal(a.guard.canWrite(), false);
    assert.equal(a.lost(), 1);
    assert.equal(checkpoints, 1);
    assert.equal(f.saved.get(REQUEST), request, 'No second Continue request was needed');
    const saved = JSON.parse(f.saved.get(SAVE));
    assert.equal(saved.revision, 8);
    assert.deepEqual(saved.table, snapshot.table);
    assert.deepEqual(saved.history, []);
    assert.equal(store.commit({profile:profile(500)}), false);
    assert.equal(JSON.parse(f.saved.get(SAVE)).profile.bank, 1000);
    b.guard.destroy(); await f.advance(150);
    assert.equal(c.guard.state, 'passive');
    assert.equal(c.guard.canWrite(), false);
    assert.equal(bystanderStarted, false);
    assert.equal(f.saved.has(OWNER), false);
  }
});

test('a newer Continue supersedes an older request while it is still queued', async t => {
  for (const withLocks of [true, false]) {
    const {f,a,b,c} = await delayedTabs(t, withLocks);
    let olderStarted = false, checkpoints = 0;
    b.guard.ready.then(() => { olderStarted = true; });
    a.guard.setCheckpoint(() => { checkpoints++; return true; });
    a.pauseDelivery(); b.guard.takeover(); await f.advance(10);
    c.guard.takeover(); await f.advance(1);
    assert.equal(b.guard.state, 'passive');
    if (withLocks) assert.equal(f.pendingLocks(), 1, 'Only the newest requested lock may remain queued');
    await f.advance(31);
    a.resumeDelivery(); await f.advance(150);
    assert.equal(c.guard.state, 'active');
    assert.equal(c.guard.canWrite(), true);
    assert.equal(b.guard.state, 'passive');
    assert.equal(b.guard.canWrite(), false);
    assert.equal(olderStarted, false);
    assert.equal(checkpoints, 1);
    assert.equal(JSON.parse(f.saved.get(OWNER)).token, JSON.parse(f.saved.get(REQUEST)).by);
  }
});

test('a late shared-table denial cancels a timed-out Continue intent', async t => {
  for (const withLocks of [true, false]) {
    const {f,a,b} = await delayedTabs(t, withLocks, 2);
    a.guard.setCheckpoint(() => 'shared');
    a.pauseDelivery(); b.guard.takeover(); await f.advance(31);
    a.resumeDelivery(); await f.advance(60);
    assert.deepEqual(b.states.at(-1), {state:'passive',reason:'shared'});
    assert.equal(a.guard.canWrite(), true);
    assert.equal(a.lost(), 0);
    a.guard.destroy(); await f.advance(150);
    assert.equal(b.guard.state, 'passive');
    assert.equal(b.guard.canWrite(), false);
    assert.equal(f.saved.has(OWNER), false);
  }
});

test('storage blocking cancels a timed-out Continue before late owner release', async t => {
  for (const withLocks of [true, false]) {
    const {f,a,b} = await delayedTabs(t, withLocks, 2);
    let started = false; b.guard.ready.then(() => { started = true; });
    a.pauseDelivery(); b.guard.takeover(); await f.advance(31);
    b.guard.blockStorage();
    a.resumeDelivery(); await f.advance(150);
    assert.equal(b.guard.state, 'blocked');
    assert.equal(b.guard.canWrite(), false);
    assert.equal(started, false);
    assert.equal(f.saved.has(OWNER), false);
  }
});

test('owner removal just before the timeout does not strand a delayed lock grant', async t => {
  const {f,a,b} = await delayedTabs(t, true, 2);
  a.pauseDelivery(); f.holdLockRelease(); b.guard.takeover(); await f.advance(29);
  a.resumeDelivery(); await f.advance(0);
  assert.equal(f.saved.has(OWNER), false);
  assert.equal(a.guard.canWrite(), false);
  await f.advance(2);
  assert.equal(b.guard.canWrite(), false);
  f.releaseLocks(); await f.advance(150);
  assert.equal(b.guard.state, 'active');
  assert.equal(b.guard.canWrite(), true);
});

test('a duplicated passive tab cannot claim ownership by reloading copied sessionStorage', async () => {
  const f = fixture(false), a = f.tab();
  a.guard.start(); await a.guard.ready;
  const copy = f.tab(new Map(a.session));
  copy.guard.start(); await tick();
  assert.equal(copy.guard.state, 'passive');
  copy.guard.destroy();
  const reload = f.tab(copy.session, 'reload');
  reload.guard.start(); await tick();
  assert.equal(reload.guard.state, 'passive');
  assert.equal(reload.guard.canWrite(), false);
  assert.equal(a.guard.canWrite(), true);
  a.guard.destroy(); await tick();
  assert.equal(reload.guard.state, 'passive');
  assert.equal(f.saved.has(OWNER), false);
  reload.guard.destroy();
});

test('changing settings during a hand preserves the committed accounting and table', async () => {
  const f = fixture(), a = f.tab();
  a.guard.start(); await a.guard.ready;
  const run = game(a.guard, a.storage, profile(1000));
  run("P.bank=975;bets.main=25;hist=[{k:'main',v:25}];save()");
  const before = JSON.parse(f.saved.get(SAVE));
  run("phase='dealer';P.bank=400;P.stats.hands=50;P.set.coach=false;save()");
  const after = JSON.parse(f.saved.get(SAVE));
  assert.equal(after.profile.bank, 1000);
  assert.equal(after.profile.stats.hands, 0);
  assert.equal(after.profile.set.coach, false);
  assert.deepEqual(after.table, before.table);
  assert.deepEqual(after.history, before.history);
  a.guard.destroy();
});

test('repeat guard blocks repeated decisions but preserves normal keys and camera controls', () => {
  const key = (value, phase, extra = {}) => repeatedAction({key:value,repeat:true,...extra}, phase);
  for (const value of ['h','s','d','p','Enter',' ']) assert.equal(key(value,'player'), true);
  for (const value of ['y','i','n']) assert.equal(key(value,'insurance'), true);
  assert.equal(key('Enter','betting'), true);
  assert.equal(key('Escape','done'), true);
  assert.equal(key('h','player',{repeat:false}), false);
  assert.equal(key('h','player',{ctrlKey:true}), false);
  for (const value of ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-']) {
    assert.equal(key(value,'player'), false);
  }
});
