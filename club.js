/* Club levels: a level that never ends, earned by playing and practising.
   Levels unlock new card faces, card backs, chip collections, dealer looks and
   avatar frames. Nothing here changes wagers, payouts, the shoe or the bankroll. */
(function(root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.QC21Club = api;
})(typeof globalThis === 'object' ? globalThis : this, function() {
  'use strict';

  const VERSION = 1;
  const ID_LIMIT = 200;            // more than the 150 rounds a device keeps, so a kept round never counts twice
  const XP_CAP = 1000000000;
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const future = value => record(value) && Number.isInteger(value.v) && value.v > VERSION;
  const whole = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.min(XP_CAP, Math.floor(value)) : 0;
  const validId = value => typeof value === 'string' && /^[A-Za-z0-9._:-]{1,128}$/.test(value);

  function freeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  }

  // Points for each kind of progress. Counters are read from the save, so a
  // reload, a second tab or an older build can never pay the same work twice.
  const EARN = freeze({
    round: 10,          // every finished round, solo, shared or Daily Challenge
    perfect: 5,         // a round where every decision matched the book
    strategy: 2,        // each correct strategy drill answer
    drill: 1,           // each correct count, true count or decks-left answer
    flashcard: 10,      // each flashcard learned (box 3 or higher)
    lesson: 50,         // each lesson finished
    mastered: 50,       // each lesson check passed with every answer right
    watched: 25,        // the guided "watch a full hand" walkthrough
    workout: 40,        // each Training workout finished
    shoe: 30,           // each coached practice shoe finished
    test: 250,          // the 60-hand shoe test passed
    daily: 100,         // each Daily Challenge finished
    weekly: 250         // each weekly goal completed
  });
  const COUNTERS = ['strategy', 'drill', 'flashcard', 'lesson', 'mastered', 'watched', 'workout', 'shoe', 'test', 'daily', 'weekly'];

  // Points needed to go from level n to n + 1: rises by 50 a level, then holds
  // at 1,000 from level 19 so the level keeps climbing at a steady pace.
  const STEP_CAP = 1000;
  const step = level => Math.min(STEP_CAP, 100 + 50 * (level - 1));

  function levelOf(xp) {
    let level = 1, floor = 0;
    const total = whole(xp);
    // Closed form past the rising part keeps this cheap at any level.
    while (level < 19 && total >= floor + step(level)) { floor += step(level); level++; }
    if (level === 19 && total >= floor) {
      const extra = Math.floor((total - floor) / STEP_CAP);
      level += extra; floor += extra * STEP_CAP;
    }
    return {level, floor, next: floor + step(level), into: total - floor, need: step(level)};
  }

  // Unlocks. kind: deck (card faces), back (card backs), chips (chip
  // collection), dealer (dealer look in Training), frame (avatar frame).
  const UNLOCKS = freeze([
    {level:2, kind:'frame', id:'bronze', name:'Bronze ring', detail:'A burnished bronze ring around your avatar.'},
    {level:3, kind:'back', id:'riverboat', name:'Riverboat', detail:'A paddle-wheel steamer in gold on navy.'},
    {level:4, kind:'dealer', id:'emerald', name:'Emerald waistcoat', detail:'A new dealer to teach you in Training.'},
    {level:5, kind:'deck', id:'four', name:'Four-colour', detail:'Clubs green and diamonds blue, so every suit reads at a glance.'},
    {level:6, kind:'chips', id:'deco', name:'Art deco', detail:'Sunburst inlays and stepped gold rings.'},
    {level:7, kind:'back', id:'peacock', name:'Peacock', detail:'Art nouveau feathers in teal and gold.'},
    {level:8, kind:'frame', id:'laurel', name:'Silver laurel', detail:'A silver laurel wreath around your avatar.'},
    {level:9, kind:'dealer', id:'tuxedo', name:'Tuxedo', detail:'A dealer in a classic black tuxedo.'},
    {level:10, kind:'deck', id:'bold4', name:'Four-colour bold', detail:'Big corner indexes in four colours, made for a phone.'},
    {level:12, kind:'back', id:'celestial', name:'Celestial', detail:'Sun, moon and constellations in silver and gold.'},
    {level:13, kind:'chips', id:'pearl', name:'Mother of pearl', detail:'Pearl inlays with a soft shimmer.'},
    {level:14, kind:'frame', id:'gold', name:'Gold crown', detail:'A gold ring topped with a small crown.'},
    {level:15, kind:'dealer', id:'riverboat', name:'Riverboat dealer', detail:'Striped shirt, vest, arm garters and a green visor.'},
    {level:16, kind:'back', id:'botanical', name:'Botanical', detail:'Fern and berry engraving on forest green.'},
    {level:18, kind:'back', id:'koi', name:'Koi', detail:'Two gold koi circling a lotus on crimson.'},
    {level:19, kind:'frame', id:'neon', name:'Neon', detail:'A glowing neon ring.'},
    {level:20, kind:'dealer', id:'evening', name:'Evening dealer', detail:'A silver-haired dealer in a burgundy evening blazer.'},
    {level:22, kind:'back', id:'glass', name:'Stained glass', detail:'A rose window in ruby, sapphire and amber.'},
    {level:25, kind:'frame', id:'ruby', name:'Ruby', detail:'A gold ring set with rubies.'},
    {level:30, kind:'frame', id:'sapphire', name:'Sapphire', detail:'A platinum ring set with sapphires.'},
    {level:35, kind:'frame', id:'emerald', name:'Emerald', detail:'A gold ring set with emeralds.'},
    {level:40, kind:'frame', id:'diamond', name:'Diamond', detail:'A platinum ring set with diamonds.'}
  ]);
  // Past level 40 every tenth level adds a laurel star to the frame badge, without end.
  const KINDS = freeze(['deck', 'back', 'chips', 'dealer', 'frame']);
  const LEVEL_TITLES = freeze([[1, 'Guest'], [5, 'Regular'], [10, 'Member'], [20, 'Insider'], [30, 'High roller'], [40, 'Legend']]);

  function title(level) {
    let name = LEVEL_TITLES[0][1];
    for (const [at, label] of LEVEL_TITLES) if (level >= at) name = label;
    return name;
  }

  function empty() {
    const seen = {};
    for (const key of COUNTERS) seen[key] = 0;
    return {v:VERSION, xp:0, ids:[], seen, shown:1};
  }

  function normalize(raw) {
    if (future(raw)) return raw;     // a newer build's save stays untouched
    const state = empty();
    if (!record(raw) || raw.v !== VERSION) return state;
    state.xp = whole(raw.xp);
    if (Array.isArray(raw.ids)) {
      for (const id of raw.ids) {
        if (validId(id) && !state.ids.includes(id)) state.ids.push(id);
        if (state.ids.length === ID_LIMIT) break;
      }
    }
    if (record(raw.seen)) for (const key of COUNTERS) if (own(raw.seen, key)) state.seen[key] = whole(raw.seen[key]);
    state.shown = Math.max(1, whole(raw.shown));
    return state;
  }

  const RESULTS = ['win', 'lose', 'bust', 'push', 'bj', 'even'];
  function completed(entry) {
    return record(entry) && validId(entry.id) && typeof entry.net === 'number' && Number.isFinite(entry.net) &&
      Array.isArray(entry.hands) && entry.hands.length > 0 && entry.hands.length <= 4 &&
      entry.hands.every(hand => record(hand) && RESULTS.includes(hand.result));
  }
  function perfect(entry) {
    return Array.isArray(entry.decisions) && entry.decisions.length > 0 &&
      entry.decisions.every(d => record(d) && typeof d.action === 'string' && d.action === d.best);
  }

  function addRound(state, entry) {
    if (!completed(entry) || state.ids.includes(entry.id)) return 0;
    state.ids.unshift(entry.id);
    if (state.ids.length > ID_LIMIT) state.ids.length = ID_LIMIT;
    const gain = EARN.round + (perfect(entry) ? EARN.perfect : 0);
    state.xp = Math.min(XP_CAP, state.xp + gain);
    return gain;
  }

  // facts: {history:[entries newest first], strategy, drill, flashcard, lesson,
  // mastered, watched, workout, shoe, test, daily, weekly} — all running totals.
  function reconcile(raw, facts) {
    const state = normalize(raw);
    if (future(state)) return state;
    const input = record(facts) ? facts : {};
    for (const key of COUNTERS) {
      if (!own(input, key)) continue;
      const now = whole(input[key]);
      // Only a new high pays. A counter that was reset pays again only past its old best.
      if (now > state.seen[key]) {
        state.xp = Math.min(XP_CAP, state.xp + (now - state.seen[key]) * EARN[key]);
        state.seen[key] = now;
      }
    }
    if (Array.isArray(input.history)) {
      // Oldest first, so the kept ids stay newest first.
      for (const entry of input.history.slice(0, 150).reverse()) addRound(state, entry);
    }
    return state;
  }

  function recordRound(raw, entry) {
    const state = normalize(raw);
    if (future(state)) return state;
    addRound(state, entry);
    return state;
  }

  function unlocked(raw, kind, id) {
    const item = UNLOCKS.find(u => u.kind === kind && u.id === id);
    if (!item) return true;          // not a Club item: always available
    if (future(raw)) return true;     // never take content away because of a newer save
    return levelOf(normalize(raw).xp).level >= item.level;
  }
  const item = (kind, id) => UNLOCKS.find(u => u.kind === kind && u.id === id) || null;

  // Unlocks reached since the level last shown to the player.
  function pending(raw) {
    if (future(raw)) return {from:1, to:1, items:[]};
    const state = normalize(raw), level = levelOf(state.xp).level;
    const from = Math.min(state.shown, level);
    return {from, to:level, items:UNLOCKS.filter(u => u.level > from && u.level <= level)};
  }
  function markShown(raw) {
    const state = normalize(raw);
    if (future(state)) return state;
    state.shown = levelOf(state.xp).level;
    return state;
  }

  function stars(level) { return level >= 50 ? Math.floor((level - 40) / 10) : 0; }

  function view(raw) {
    const unsupported = future(raw);
    const state = unsupported ? empty() : normalize(raw);
    const lv = levelOf(state.xp);
    const nextUnlock = unsupported ? null : UNLOCKS.find(u => u.level > lv.level) || null;
    return {
      unsupported,
      xp: state.xp, level: lv.level, title: title(lv.level), stars: stars(lv.level),
      into: lv.into, need: lv.need, toNext: lv.need - lv.into,
      nextUnlock: nextUnlock ? {...nextUnlock} : null,
      unlocks: UNLOCKS.map(u => ({...u, unlocked: unsupported || lv.level >= u.level}))
    };
  }

  return Object.freeze({VERSION, EARN, COUNTERS, UNLOCKS, KINDS, STEP_CAP, step, levelOf, title, stars,
    normalize, reconcile, recordRound, unlocked, item, pending, markShown, view});
});
