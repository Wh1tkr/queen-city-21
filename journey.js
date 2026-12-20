/* Player Journey: local, finite milestones. No wagers, payouts, or storage writes. */
(function(root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.QC21Journey = api;
})(typeof globalThis === 'object' ? globalThis : this, function() {
  'use strict';

  const VERSION = 1;
  const ROUND_LIMIT = 25;
  const HISTORY_LIMIT = 150;
  const MAX_TIME = 8640000000000000;
  const WORLD_IDS = ['casino', 'orbital', 'grove', 'abyss', 'volcanic', 'christmas', 'skyship', 'manor'];
  const LIMITS = {lessons:3, strategyCorrect:50, flashcardsLearned:5, workouts:1, savedDesigns:1};
  const RESULTS = ['win', 'lose', 'bust', 'push', 'bj', 'even'];
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const validTime = value => Number.isSafeInteger(value) && value > 0 && value <= MAX_TIME;
  const timestamp = value => validTime(value) ? value : Date.now();
  const future = value => record(value) && Number.isInteger(value.v) && value.v > VERSION;
  const count = (value, limit) => typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.min(limit, Math.floor(value)) : 0;
  const validId = value => typeof value === 'string' && /^[A-Za-z0-9._:-]{1,128}$/.test(value);
  const validCards = value => typeof value === 'string' && /^(?:[2-9TJQKA][CDHS]){2,32}$/.test(value);

  function freeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  }

  const GOALS = freeze([
    {id:'round1', metric:'rounds', target:1, points:50, title:'First round',
      detail:'Complete one round. Only finished, recorded rounds count.', action:'play', actionLabel:'Play a round'},
    {id:'round25', metric:'rounds', target:25, points:150, title:'Find your rhythm',
      detail:'Complete 25 recorded rounds, at any wager.', action:'play', actionLabel:'Play a round'},
    {id:'lesson1', metric:'lessons', target:1, points:100, title:'Learn the foundations',
      detail:'Finish one lesson in Training.', action:'lessons', actionLabel:'Open lessons'},
    {id:'lessons3', metric:'lessons', target:3, points:150, title:'Build your knowledge',
      detail:'Finish three different lessons.', action:'lessons', actionLabel:'Open lessons'},
    {id:'strategy10', metric:'strategyCorrect', target:10, points:100, title:'Practice the right play',
      detail:'Answer 10 strategy drill questions correctly.', action:'strategy', actionLabel:'Practice strategy'},
    {id:'strategy50', metric:'strategyCorrect', target:50, points:150, title:'Keep sharpening',
      detail:'Answer 50 strategy drill questions correctly.', action:'strategy', actionLabel:'Practice strategy'},
    {id:'flashcards5', metric:'flashcardsLearned', target:5, points:150, title:'Make it stick',
      detail:'Learn five flashcards by reaching box 3 or higher.', action:'flashcards', actionLabel:'Open flashcards'},
    {id:'workout1', metric:'workouts', target:1, points:150, title:'Complete a workout',
      detail:'Finish one Training workout.', action:'workout', actionLabel:'Start a workout'},
    {id:'worlds3', metric:'worlds', target:3, points:100, title:'Explore the worlds',
      detail:'Choose three different worlds in Tables & Worlds.', action:'maker', actionLabel:'Explore worlds'},
    {id:'design1', metric:'savedDesigns', target:1, points:100, title:'Make it yours',
      detail:'Save a named design in Tables & Worlds.', action:'maker', actionLabel:'Open Tables & Worlds'}
  ]);

  // These are additional curated combinations of existing visual options. The
  // patches deliberately omit world, theme, title, and every gameplay setting.
  const REWARDS = freeze([
    {id:'copper-lounge', name:'Copper Lounge', threshold:100,
      detail:'Deep teal, walnut, and warm copper with tailored ceramic chips.',
      look:{felt:'#164b47', rail:'#51382f', trim:'#d9ae83', texture:'linen', railMaterial:'wood',
        lighting:'spot', room:'amber', lightColor:'#efb773', intensity:40, stitch:true, stitchColor:'#b98b66',
        chipStyle:'ceramic', chipEdge:'fine', cardEdge:'ivory', equipment:'brass', metal:'copper',
        font:'classic', mark:'diamond', buttons:'wood', deck:'worn', back:'green', motion:false, reaction:false,
        chipColors:{1:'#eee5d8', 5:'#b95543', 25:'#2c7564', 100:'#293b3c', 500:'#735478', 1000:'#d6a564'}}},
    {id:'midnight-sapphire', name:'Midnight Sapphire', threshold:350,
      detail:'Sapphire felt, cool silver, and a restrained blue edge light.',
      look:{felt:'#152e4c', rail:'#18202c', trim:'#b8d5e8', texture:'hex', railMaterial:'carbon',
        lighting:'edge', room:'midnight', lightColor:'#7fb7ef', intensity:55, stitch:false, stitchColor:'#7c9fc1',
        chipStyle:'obsidian', chipEdge:'fine', cardEdge:'ink', equipment:'chrome', metal:'chrome',
        font:'modern', mark:'star', buttons:'glass', deck:'modern', back:'blue', motion:false, reaction:false,
        chipColors:{1:'#dbe8f0', 5:'#cc5d78', 25:'#4aa28d', 100:'#243e70', 500:'#7467b9', 1000:'#d8b476'}}},
    {id:'ivory-atelier', name:'Ivory Atelier', threshold:700,
      detail:'Charcoal green, pale stone, and ivory details under gallery light.',
      look:{felt:'#253b39', rail:'#736b61', trim:'#f1e7cc', texture:'marble', railMaterial:'stone',
        lighting:'spot', room:'gallery', lightColor:'#f3e0b5', intensity:45, stitch:true, stitchColor:'#c5b68d',
        chipStyle:'ceramic', chipEdge:'wide', cardEdge:'ivory', equipment:'brass', metal:'brass',
        font:'royal', mark:'spade', buttons:'metal', deck:'classic', back:'black', motion:false, reaction:false,
        chipColors:{1:'#f3ecda', 5:'#af5e58', 25:'#548678', 100:'#353e3e', 500:'#89708f', 1000:'#c8a76a'}}},
    {id:'violet-crown', name:'Violet Crown', threshold:1200,
      detail:'Rich violet, champagne trim, and a complete gilded chip palette.',
      look:{felt:'#392c50', rail:'#31243b', trim:'#e5caa0', texture:'diamond', railMaterial:'leather',
        lighting:'orbit', room:'aurora', lightColor:'#bd95ee', intensity:55, stitch:true, stitchColor:'#c6a67e',
        chipStyle:'gilded', chipEdge:'wide', cardEdge:'gold', equipment:'brass', metal:'brass',
        font:'royal', mark:'crown', buttons:'metal', deck:'gold', back:'gold', motion:false, reaction:false,
        chipColors:{1:'#f0e4d3', 5:'#bc5c7b', 25:'#438b78', 100:'#392d50', 500:'#9268bc', 1000:'#dcba76'}}}
  ]);
  const RANKS = freeze([
    {name:'Newcomer', min:0}, {name:'Explorer', min:100}, {name:'Student', min:350},
    {name:'Artisan', min:700}, {name:'Curator', min:1200}
  ]);
  freeze(WORLD_IDS);

  function empty() {
    return {v:VERSION, progress:{lessons:0, strategyCorrect:0, flashcardsLearned:0, workouts:0, savedDesigns:0},
      roundIds:[], worlds:[], earned:{}};
  }

  function unique(values, accepts, limit) {
    const output = [];
    if (!Array.isArray(values)) return output;
    for (const value of values) {
      if (accepts(value) && !output.includes(value)) output.push(value);
      if (output.length === limit) break;
    }
    return output;
  }

  function normalize(raw) {
    // An older client must preserve a newer Journey payload when saving again.
    // No updater mutates this object; the UI treats it as read-only.
    if (future(raw)) return raw;
    const state = empty();
    if (!record(raw) || raw.v !== VERSION) return state;
    if (record(raw.progress)) {
      for (const [key, limit] of Object.entries(LIMITS)) {
        if (own(raw.progress, key)) state.progress[key] = count(raw.progress[key], limit);
      }
    }
    state.roundIds = unique(raw.roundIds, validId, ROUND_LIMIT);
    state.worlds = unique(raw.worlds, value => WORLD_IDS.includes(value), WORLD_IDS.length);
    if (record(raw.earned)) {
      for (const goal of GOALS) {
        if (own(raw.earned, goal.id) && validTime(raw.earned[goal.id])) state.earned[goal.id] = raw.earned[goal.id];
      }
    }
    return state;
  }

  function progressFor(state, goal) {
    if (goal.metric === 'rounds') return Math.min(goal.target, state.roundIds.length);
    if (goal.metric === 'worlds') return Math.min(goal.target, state.worlds.length);
    return Math.min(goal.target, state.progress[goal.metric]);
  }

  function award(state, now) {
    const when = timestamp(now);
    for (const goal of GOALS) {
      if (!own(state.earned, goal.id) && progressFor(state, goal) >= goal.target) state.earned[goal.id] = when;
    }
    return state;
  }

  function completed(entry) {
    return record(entry) && validId(entry.id) && typeof entry.net === 'number' && Number.isFinite(entry.net)
      && validCards(entry.dealer) && Array.isArray(entry.hands) && entry.hands.length > 0 && entry.hands.length <= 4
      && entry.hands.every(hand => record(hand) && typeof hand.bet === 'number' && Number.isFinite(hand.bet)
        && hand.bet > 0 && validCards(hand.cards) && RESULTS.includes(hand.result));
  }

  function addRound(state, entry) {
    if (state.roundIds.length < ROUND_LIMIT && completed(entry) && !state.roundIds.includes(entry.id)) {
      state.roundIds.push(entry.id);
    }
  }

  function addWorlds(state, values) {
    if (Array.isArray(values)) state.worlds = unique([...state.worlds, ...values], value => WORLD_IDS.includes(value), WORLD_IDS.length);
  }

  function reconcile(raw, facts, now) {
    const state = normalize(raw);
    if (future(state)) return state;
    const input = record(facts) ? facts : {};
    for (const [key, limit] of Object.entries(LIMITS)) {
      if (own(input, key)) state.progress[key] = Math.max(state.progress[key], count(input[key], limit));
    }
    // History is only a bounded source of completed evidence, never a lifetime
    // count. stats.hands is intentionally not accepted: it increments at deal.
    if (Array.isArray(input.history)) {
      for (const entry of input.history.slice(0, HISTORY_LIMIT)) {
        if (state.roundIds.length === ROUND_LIMIT) break;
        addRound(state, entry);
      }
    }
    addWorlds(state, input.worlds);
    return award(state, now);
  }

  function recordRound(raw, entry, now) {
    const state = normalize(raw);
    if (future(state)) return state;
    addRound(state, entry);
    return award(state, now);
  }

  function visitWorld(raw, world, now) {
    const state = normalize(raw);
    if (future(state)) return state;
    addWorlds(state, [world]);
    return award(state, now);
  }

  function saveDesign(raw, now) {
    const state = normalize(raw);
    if (future(state)) return state;
    state.progress.savedDesigns = 1;
    return award(state, now);
  }

  function reward(id) {
    return REWARDS.find(item => item.id === id) || null;
  }

  function view(raw) {
    const unsupported = future(raw);
    const state = unsupported ? empty() : normalize(raw);
    const points = GOALS.reduce((total, goal) => total + (own(state.earned, goal.id) ? goal.points : 0), 0);
    let rankIndex = 0;
    RANKS.forEach((rank, index) => { if (points >= rank.min) rankIndex = index; });
    const rank = RANKS[rankIndex], next = RANKS[rankIndex + 1];
    const upcoming = REWARDS.find(item => points < item.threshold);
    return {
      points,
      rank:{name:rank.name, level:rankIndex + 1, min:rank.min, nextAt:next?.min ?? null, nextName:next?.name ?? null},
      nextReward:!unsupported && upcoming ? {id:upcoming.id, name:upcoming.name, threshold:upcoming.threshold} : null,
      goals:unsupported ? [] : GOALS.map(goal => {
        const complete = own(state.earned, goal.id);
        return {id:goal.id, title:goal.title, detail:goal.detail, target:goal.target, points:goal.points,
          action:goal.action, actionLabel:goal.actionLabel, complete,
          progress:complete ? goal.target : progressFor(state, goal), earnedAt:complete ? state.earned[goal.id] : null};
      }),
      rewards:unsupported ? [] : REWARDS.map(item => ({...item, earned:points >= item.threshold})),
      unsupported
    };
  }

  return Object.freeze({VERSION, ROUND_LIMIT, WORLD_IDS, GOALS, REWARDS, RANKS,
    normalize, reconcile, recordRound, visitWorld, saveDesign, reward, view});
});
