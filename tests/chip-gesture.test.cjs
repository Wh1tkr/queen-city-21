'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scene = fs.readFileSync(path.join(root, 'table-scene.js'), 'utf8');

function between(source, start, end) {
  const from = source.indexOf(start), to = source.indexOf(end, from);
  assert.ok(from >= 0 && to > from, `Production source boundaries exist: ${start}`);
  return source.slice(from, to);
}

// Exercise the shipped gesture and accounting code, including the scene's
// synthetic click. Only DOM, rendering, sound, and the processing clock are fake.
const gestureSource = between(html, 'const DRG=', '/* ---------- full screen:');
const addChipSource = between(html, 'function addChip(v,', 'function undo()');
const rackClickSource = html.match(/\$\('#rack'\)\.onclick=.*\n/)[0];
const sceneTouchSource = between(scene, '  let tap,grabId;', '  const worlds=');

function fixture(physical = true) {
  const listeners = new Map(), timers = new Map(), ghosts = [];
  let now = 0, timerId = 0, flips = 0;
  const listen = (node, type, fn, options) => {
    const list = listeners.get(node) || [];
    list.push({type, fn, capture:options === true || !!options?.capture});
    listeners.set(node, list);
  };
  const invoke = (node, event, capture) => {
    for (const listener of listeners.get(node) || []) {
      if (listener.type === event.type && listener.capture === capture) listener.fn(event);
    }
  };
  const classList = (...initial) => {
    const names = new Set(initial);
    return {
      contains: name => names.has(name),
      add(name) { names.add(name); if (name === 'flip') flips++; },
      remove: name => names.delete(name)
    };
  };
  const element = (kind, dataset = {}) => {
    const node = {
      kind, dataset, style:{}, classList:classList(), disabled:false,
      offsetWidth:44, offsetParent:true, inert:false, hidden:false,
      addEventListener(type, fn, options) { listen(node, type, fn, options); },
      removeEventListener() {}, setPointerCapture() {},
      getBoundingClientRect: () => ({left:0, top:0, width:44, height:44}),
      matches(selector) {
        return kind === 'chip' && selector === '#rack .chip' ||
          kind === 'bet' && selector === '#seats [data-k]';
      },
      closest(selector) {
        if (kind === 'chip' && selector === '.chip') return node;
        if (kind === 'bet' && ['[data-k]', '#seats [data-k]'].includes(selector)) return node;
        if (kind === 'bet' && selector === '.seat') return seat;
        if (['chip', 'bet'].includes(kind) && selector.startsWith('button,')) return node;
        return null;
      },
      remove() { node.removed = true; },
      animate() { return {set onfinish(callback) { callback(); }}; },
      click() { if (kind === 'chip') rack.onclick({target:node}); }
    };
    return node;
  };
  const window = {}, app = element('app'), host = element('canvas');
  const rack = element('rack'), seats = element('seats'), seat = element('seat');
  const chip = element('chip', {v:'25'});
  const main = element('bet', {k:'main'}), side = element('bet', {k:'ll'});
  seat.querySelector = selector => selector.includes('"main"') ? main : side;
  const pick = x => x < 60 ? chip : x < 180 ? main : x < 300 ? side : null;
  const documentElement = {classList:classList(...(physical ? ['scene3d'] : [])), matches:() => false};
  const document = {
    documentElement,
    getElementById: id => id === 'app' ? app : null,
    elementFromPoint: pick,
    createElement() { const ghost = element('ghost'); ghosts.push(ghost); return ghost; },
    body:{append() {}}
  };
  const P = {bank:10000, set:{side:true}};
  const bets = {main:0, ll:0, tri:0, bu:0}, hist = [];
  const context = {
    window, document, DE:documentElement,
    $: selector => ({'#app':app, '#rack':rack, '#seats':seats}[selector] ||
      (selector.startsWith('#rack .chip') ? chip : null)),
    addEventListener: (type, fn, options) => listen(window, type, fn, options),
    setTimeout(fn, delay) { const id = ++timerId; timers.set(id, {at:now + delay, fn}); return id; },
    clearTimeout: id => timers.delete(id),
    phase:'betting', busy:false, NET:{readyMe:false, sitOut:false},
    P, bets, hist, target:'main', TB:{min:15}, DEN:[1, 5, 25, 100, 500, 1000], U:1,
    seat0:() => seat, sum:values => Object.values(values).reduce((a, b) => a + b, 0),
    cap:key => key === 'main' ? 1000 : 100, capNote:() => 'Limit',
    snd() {}, delayedSound() {}, toast() {}, dismissReceipt() {}, chipFly() {},
    showBets() {}, ui() {}, save() {},
    mounted:physical, rendered:true, disposed:false, hidden:false,
    state:{preview:false, visible:true}, exploring:false, gesture:null, inputHost:null,
    pointers:new Map(), host, width:390, height:844, pick,
    localPoint:(x, y) => [x, y], requestPaint() {}, turnPreview() {}, zoomBy() {}, orbitBy() {}
  };
  window.QC21Scene = {pick};
  vm.createContext(context);
  vm.runInContext(gestureSource + '\n' + addChipSource + '\n' + rackClickSource +
    '\n' + sceneTouchSource + '\nlisten(true);globalThis.gestureState=DRG;', context);

  function advance(milliseconds) {
    const end = now + milliseconds;
    for (;;) {
      const next = [...timers].filter(([, timer]) => timer.at <= end)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      const [id, timer] = next; now = timer.at; timers.delete(id); timer.fn();
    }
    now = end;
  }
  function fire(type, fields = {}) {
    const event = {type, pointerId:1, isPrimary:true, button:0, clientX:20, clientY:20,
      timeStamp:100, target:physical ? host : chip, preventDefault() {}, ...fields};
    // Respect the real propagation order and each production registration's
    // capture option. In 3D, touch() clicks during the app capture phase.
    invoke(window, event, true);
    invoke(app, event, true);
    if (!physical) invoke(event.target.kind === 'bet' ? seats : rack, event, false);
    invoke(window, event, false);
    return event;
  }
  function release(timeStamp, fields = {}) {
    fire('pointerup', {timeStamp, ...fields});
    if (!physical) chip.click();
  }
  const snapshot = () => ({bank:P.bank, bets:{...bets}, history:JSON.parse(JSON.stringify(hist)),
    flips, on:context.gestureState.on, skip:context.gestureState.skip});
  function seedBet(key, amount) {
    P.bank -= amount; bets[key] = amount; hist.push({k:key, v:amount});
  }
  return {fire, release, advance, snapshot, context, chip, main, side, host, app, ghosts, seedBet};
}

for (const physical of [false, true]) {
  const view = physical ? '3D scene click' : '2D native click';
  test(`${view}: a 1.2ms tap still wagers once after 4.28s of processing delay`, () => {
    const f = fixture(physical);
    f.fire('pointerdown', {timeStamp:138540.4});
    f.advance(4279.3);
    f.release(138541.6);
    assert.deepEqual(f.snapshot(), {bank:9975, bets:{main:25, ll:0, tri:0, bu:0},
      history:[{k:'main', v:25}], flips:0, on:false, skip:false});
  });

  test(`${view}: only a completed hold of at least 480ms flips`, () => {
    for (const duration of [479.9, 480, 1200]) {
      const f = fixture(physical);
      f.fire('pointerdown', {timeStamp:0});
      f.advance(5000);
      assert.equal(f.snapshot().flips, 0, 'A timer cannot flip before release');
      f.release(duration);
      assert.equal(f.snapshot().bank, duration < 480 ? 9975 : 10000);
      assert.equal(f.snapshot().flips, duration < 480 ? 0 : 1);
      assert.equal(f.snapshot().on, false);
    }
  });

  test(`${view}: missing or reversed timestamps cannot manufacture a hold`, () => {
    for (const [down, up] of [[undefined, undefined], [100, undefined], [undefined, 600], [500, 300]]) {
      const f = fixture(physical);
      f.fire('pointerdown', {timeStamp:down});
      f.advance(5000);
      f.release(up);
      assert.equal(f.snapshot().flips, 0);
      assert.equal(f.snapshot().bank, 9975);
    }
  });

  test(`${view}: a new press inside the prior hold's click guard still bets once`, () => {
    const f = fixture(physical);
    f.fire('pointerdown', {timeStamp:100});
    f.release(600);
    assert.equal(f.snapshot().bank, 10000);
    f.advance(20);
    f.fire('pointerdown', {timeStamp:620, pointerId:2});
    f.release(630, {pointerId:2});
    assert.equal(f.snapshot().bank, 9975);
    assert.equal(f.snapshot().flips, 1);
  });

  test(`${view}: a hold suppresses its click, then permits the next tap`, () => {
    const f = fixture(physical);
    f.fire('pointerdown', {timeStamp:100});
    f.release(600);
    assert.equal(f.snapshot().bank, 10000);
    assert.equal(f.snapshot().skip, true);
    f.advance(61);
    f.fire('pointerdown', {timeStamp:700, pointerId:2});
    f.release(701.2, {pointerId:2});
    assert.equal(f.snapshot().bank, 9975);
    assert.equal(f.snapshot().flips, 1);
    assert.equal(f.snapshot().skip, false);
  });
}

test('a canceled hold does not flip or spend and leaves the next gesture available', () => {
  const f = fixture();
  f.fire('pointerdown', {timeStamp:100});
  f.advance(5000);
  f.fire('pointercancel', {timeStamp:undefined});
  assert.equal(f.snapshot().bank, 10000);
  assert.equal(f.snapshot().flips, 0);
  assert.equal(f.snapshot().on, false);
  f.fire('pointerdown', {timeStamp:700, pointerId:2});
  f.release(701, {pointerId:2});
  assert.equal(f.snapshot().bank, 9975);
});

test('an unrelated pointer cannot release the active chip gesture', () => {
  const f = fixture();
  f.fire('pointerdown', {timeStamp:100});
  f.fire('pointerup', {timeStamp:600, pointerId:2});
  assert.equal(f.snapshot().on, true);
  assert.equal(f.snapshot().bank, 10000);
  f.release(101);
  assert.equal(f.snapshot().bank, 9975);
  assert.equal(f.snapshot().flips, 0);
});

test('a hold that becomes a drag places one chip without flipping or a duplicate click', () => {
  const f = fixture();
  f.fire('pointerdown', {timeStamp:100});
  f.advance(1000);
  f.fire('pointermove', {timeStamp:1100, clientX:120});
  f.release(1200, {clientX:120});
  f.chip.click();
  assert.equal(f.snapshot().bank, 9975);
  assert.deepEqual(f.snapshot().history, [{k:'main', v:25}]);
  assert.equal(f.snapshot().flips, 0);
  assert.equal(f.ghosts.length, 1);
  assert.equal(f.ghosts[0].removed, true);
});

test('canceling a wager drag preserves its accounting and removes its ghost', () => {
  const f = fixture();
  f.seedBet('main', 25);
  f.fire('pointerdown', {timeStamp:100, clientX:120});
  f.fire('pointermove', {timeStamp:200, clientX:400});
  f.fire('pointercancel', {timeStamp:1000, clientX:400});
  assert.equal(f.snapshot().bank, 9975);
  assert.equal(f.snapshot().bets.main, 25);
  assert.deepEqual(f.snapshot().history, [{k:'main', v:25}]);
  assert.equal(f.snapshot().flips, 0);
  assert.equal(f.ghosts[0].removed, true);
});

test('dragging a wager off the table refunds once, even if release is repeated', () => {
  const f = fixture();
  f.seedBet('main', 25);
  f.fire('pointerdown', {timeStamp:100, clientX:120});
  f.fire('pointermove', {timeStamp:200, clientX:400});
  f.release(1000, {clientX:400});
  f.release(1000, {clientX:400});
  assert.equal(f.snapshot().bank, 10000);
  assert.equal(f.snapshot().bets.main, 0);
  assert.deepEqual(f.snapshot().history, []);
  assert.equal(f.snapshot().flips, 0);
});

test('moving a wager between circles preserves the bank and its value', () => {
  const f = fixture();
  f.seedBet('main', 25);
  f.fire('pointerdown', {timeStamp:100, clientX:120});
  f.fire('pointermove', {timeStamp:200, clientX:220});
  f.release(1000, {clientX:220});
  assert.equal(f.snapshot().bank, 9975);
  assert.deepEqual(f.snapshot().bets, {main:0, ll:25, tri:0, bu:0});
  assert.deepEqual(f.snapshot().history, [{k:'ll', v:25}]);
  assert.equal(f.snapshot().flips, 0);
});

test('closing the betting window before release prevents both flip and wager', () => {
  const f = fixture();
  f.fire('pointerdown', {timeStamp:100});
  f.context.phase = 'player';
  f.release(1000);
  assert.equal(f.snapshot().bank, 10000);
  assert.equal(f.snapshot().flips, 0);
  assert.equal(f.snapshot().on, false);
});
