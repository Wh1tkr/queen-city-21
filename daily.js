/* Daily Challenge. The table deals its own hands. The rankings service replays the choices. */
(function(root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.QC21Daily = api;
})(typeof globalThis === 'object' ? globalThis : this, function() {
  'use strict';

  const START = 1000, HANDS = 20, MIN = 10, MAX = 500;
  const RULES = Object.freeze({name:'Daily Challenge', decks:6, h17:true, das:true, bjp:1.5,
    min:MIN, max:MAX, smax:0, edge:'about 0.65%', bu:'about 5.5%'});
  const seed = day => 'qc21-challenge-' + day;
  const validDay = day => typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) &&
    Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10) === day;
  const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const validCode = code => typeof code === 'string' && code.length === 6 && [...code].every(c => alphabet.includes(c));

  function seeded(str) {
    let h = 1779033703 ^ str.length;
    for (let i=0; i<str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i),3432918353);
      h = h<<13 | h>>>19;
    }
    let a = h>>>0;
    return n => {
      a = a+0x6D2B79F5|0;
      let t = Math.imul(a^a>>>15,1|a);
      t = t+Math.imul(t^t>>>7,61|t)^t;
      return Math.floor(((t^t>>>14)>>>0)/4294967296*n);
    };
  }

  function shoe(day) {
    const pick = seeded(seed(day)), cards = [];
    for (let d=0; d<RULES.decks; d++) for (const s of 'SHDC')
      for (const r of ['A','2','3','4','5','6','7','8','9','10','J','Q','K']) cards.push({r,s});
    for (let i=cards.length-1; i>0; i--) {
      const j = pick(i+1);
      [cards[i],cards[j]] = [cards[j],cards[i]];
    }
    return {cards, cut:Math.round(cards.length*(.72+pick(9)/100))};
  }

  const value = c => c.r === 'A' ? 11 : +c.r || 10;
  function total(cards) {
    let t = 0, aces = 0;
    for (const c of cards) { t += value(c); if (c.r === 'A') aces++; }
    while (t > 21 && aces) { t -= 10; aces--; }
    return {t, soft:aces > 0};
  }

  const choices = new Set(['insurance','decline','even-money','hit','stand','double','split']);
  function validRounds(rounds) {
    return Array.isArray(rounds) && rounds.length <= HANDS && rounds.every(r =>
      r && Number.isInteger(r.bet) && r.bet >= MIN && r.bet <= MAX &&
      Array.isArray(r.actions) && r.actions.length <= 64 && r.actions.every(a => choices.has(a)) &&
      Object.keys(r).length === 2);
  }

  function replay(day, rounds) {
    const fail = error => ({ok:false,error});
    if (!validDay(day) || !validRounds(rounds)) return fail('rounds');
    const {cards,cut} = shoe(day), results = [];
    let pos = 1, chips = START, ended = null; // one burn card
    function draw() {
      if (pos >= cards.length) throw new Error('shoe');
      return cards[pos++];
    }
    try {
      for (const {bet,actions} of rounds) {
        if (ended) return fail('ended');
        if (bet > chips) return fail('bet');
        const start = chips, from = pos;
        chips -= bet;
        const player = [draw()], dealer = [draw()];
        player.push(draw()); dealer.push(draw());
        const natural = total(player).t === 21, house = total(dealer).t === 21;
        let i = 0, even = false, insurance = 0;
        if (dealer[0].r === 'A') {
          const a = actions[i++];
          if (a === 'even-money' && natural) even = true;
          else if (a === 'insurance' && !natural && chips >= bet/2) {
            insurance = bet/2;
            chips -= insurance;
          } else if (a !== 'decline') return fail('insurance');
        }
        if (even) chips += bet*2;
        else if (house) chips += insurance*3 + (natural ? bet : 0);
        else if (natural) chips += bet*(1+RULES.bjp);
        else {
          const hands = [{cards:player,bet}];
          for (let k=0; k<hands.length; k++) {
            const hand = hands[k], cs = hand.cards;
            // A split sibling receives its next card only after the hand to its left finishes.
            if (cs.length === 1) cs.push(draw());
            while (!hand.aces && total(cs).t < 21) {
              const a = actions[i++];
              if (a === 'stand') break;
              if (a === 'hit') { cs.push(draw()); continue; }
              if (cs.length !== 2 || chips < bet) return fail('action');
              if (a === 'double') {
                chips -= bet; hand.bet *= 2; cs.push(draw()); break;
              }
              if (a !== 'split' || hands.length >= 4 || value(cs[0]) !== value(cs[1])) return fail('action');
              chips -= bet;
              hand.aces = cs[0].r === 'A';
              hands.splice(k+1,0,{cards:[cs.pop()],bet,aces:hand.aces});
              cs.push(draw());
            }
          }
          // With no live hands or side bets, the dealer only turns over the hole card.
          if (hands.some(h => total(h.cards).t <= 21)) {
            let d = total(dealer);
            while (d.t < 17 || (d.t === 17 && d.soft && RULES.h17)) {
              dealer.push(draw()); d = total(dealer);
            }
            for (const hand of hands) {
              const p = total(hand.cards).t;
              if (p <= 21) chips += hand.bet * (d.t > 21 || p > d.t ? 2 : p === d.t ? 1 : 0);
            }
          }
        }
        if (i !== actions.length) return fail('extra action');
        const net = chips-start;
        results.push({net, result:natural && net > 0 ? 'bj' : net > 0 ? 'win' : net < 0 ? 'lose' : 'push',
          cards:cards.slice(from,pos)});
        ended = results.length === HANDS ? 'hands' : pos >= cut ? 'cut' : chips < MIN ? 'broke' : null;
      }
    } catch (e) {
      if (e.message === 'shoe') return fail('shoe');
      throw e;
    }
    return {ok:true, error:null, chips, rounds:results, pos, ended};
  }
  /* ---------- Weekly challenge ----------
     A week runs Monday to Sunday by the date of each Daily Challenge, so every player's week
     (and the rankings service's) agrees from the day string alone. */
  const DAY_MS = 86400000, WEEK_BEST = 5, EPOCH = Date.parse('2026-01-05'); // a Monday
  const plusDays = (day, n) => new Date(Date.parse(day) + n*DAY_MS).toISOString().slice(0,10);
  function weekOf(day) {
    if (!validDay(day)) return null;
    return plusDays(day, -((new Date(Date.parse(day)).getUTCDay()+6) % 7));
  }
  const validWeek = week => validDay(week) && new Date(Date.parse(week)).getUTCDay() === 1;
  const weekDays = week => Array.from({length:7}, (_, i) => plusDays(week, i));
  // One goal a week, in a fixed rotation. kind 'round' goals count finished rounds at any table,
  // including Daily Challenge rounds; kind 'daily' goals count finished Daily Challenges dated in the week.
  const GOALS = Object.freeze([
    {id:'bj', kind:'round', target:3, title:'Get 3 blackjacks', detail:'Any table counts, Daily Challenge too.'},
    {id:'rounds', kind:'round', target:50, title:'Play 50 rounds', detail:'Solo, with friends or in the Daily Challenge.'},
    {id:'daily', kind:'daily', target:4, title:'Finish 4 Daily Challenges', detail:'Any four days from Monday to Sunday.'},
    {id:'doubles', kind:'round', target:3, title:'Win 3 doubled hands', detail:'Double down and win the hand.'},
    {id:'perfect', kind:'round', target:20, title:'Play 20 rounds by the book', detail:'Every decision in the round matches basic strategy.'},
    {id:'dailyUp', kind:'daily', target:2, title:'Beat $1,000 in 2 Daily Challenges', detail:'Finish with more than the $1,000 you start with.'},
    {id:'run', kind:'round', target:4, title:'Win 4 rounds in a row', detail:'A push keeps your run going. A loss starts it over.'},
    {id:'splits', kind:'round', target:2, title:'Win 2 split hands', detail:'Split a pair and win either hand.'}
  ].map(Object.freeze));
  function goalFor(week) {
    if (!validWeek(week)) return null;
    const n = Math.round((Date.parse(week) - EPOCH) / (7*DAY_MS));
    return GOALS[((n % GOALS.length) + GOALS.length) % GOALS.length];
  }
  const won = h => h && (h.result === 'win' || h.result === 'bj' || h.result === 'even');
  // How much one finished round (a hand-history entry) adds to a 'round' goal. 'run' is handled by the caller
  // through runStep, because it depends on the rounds before it.
  function roundCredit(goal, entry) {
    if (!goal || goal.kind !== 'round' || !entry || !Array.isArray(entry.hands)) return 0;
    const hands = entry.hands;
    switch (goal.id) {
      case 'rounds': return 1;
      case 'bj': return hands.filter(h => h && (h.result === 'bj' || h.result === 'even')).length;
      case 'doubles': return hands.filter(h => h && h.doubled && won(h)).length;
      case 'splits': return hands.length > 1 ? hands.filter(won).length : 0;
      case 'perfect': return Array.isArray(entry.decisions) && entry.decisions.length > 0 &&
        entry.decisions.every(d => d && typeof d.action === 'string' && d.action === d.best) ? 1 : 0;
      default: return 0;
    }
  }
  // Winning run: a round ahead adds one, a round that breaks even keeps the run, a round behind ends it.
  const runStep = (run, net) => net > 0 ? run + 1 : net < 0 ? 0 : run;
  // days: {day: {chips, ...}} finished Daily Challenges. Counts those dated in the week.
  function dailyCredit(goal, week, days) {
    if (!goal || goal.kind !== 'daily' || !validWeek(week) || !days || typeof days !== 'object') return 0;
    const inWeek = weekDays(week).map(d => days[d]).filter(r => r && Number.isFinite(r.chips));
    return goal.id === 'dailyUp' ? inWeek.filter(r => r.chips > START).length : inWeek.length;
  }
  // The weekly ranking adds a player's best five Daily Challenge results of the week, as chips won or lost.
  function weekScore(nets) {
    const list = (Array.isArray(nets) ? nets : []).filter(Number.isFinite).sort((a, b) => b - a);
    return {total: list.slice(0, WEEK_BEST).reduce((a, b) => a + b, 0), days: list.length, counted: Math.min(WEEK_BEST, list.length)};
  }

  return {START,HANDS,MIN,MAX,RULES,seed,shoe,replay,validDay,validRounds,validCode,CODE_ALPHABET:alphabet,
    WEEK_BEST,GOALS,weekOf,validWeek,weekDays,goalFor,roundCredit,runStep,dailyCredit,weekScore};
});
