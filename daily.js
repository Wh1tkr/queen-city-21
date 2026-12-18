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
  // The id is already random. Give friends just its first 30 bits, in Crockford base32.
  function friendCode(id) {
    const bits = parseInt(id.slice(0,8),16) >>> 2;
    return [25,20,15,10,5,0].map(n => alphabet[(bits >>> n) & 31]).join('');
  }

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
  return {START,HANDS,MIN,MAX,RULES,seed,shoe,replay,validDay,validRounds,friendCode,validCode};
});
