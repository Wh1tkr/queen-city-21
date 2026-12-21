const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const daily = require('../daily.js');
const day = '2026-12-19';
const round = (actions,bet=25) => ({bet,actions});

test('the original page shuffle, burn and cut match the shared six-deck shoe', () => {
  const page = fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  const source = page.slice(page.indexOf('function seeded('),page.indexOf('/* The shoe ran dry'));
  const ranks = page.match(/const SUITS=.*?;/)[0];
  const table = vm.runInNewContext(ranks + `
    let SH,SID=0,shoe,pos,discN,cut,reshuffle,cutOut,rc,tensSeen;
    const TB={decks:6},newSH=()=>({}),trays=()=>{},$=()=>({classList:{remove(){}}});
    ${source}
    newShoe('qc21-challenge-2026-12-19');JSON.stringify({cards:shoe,cut,pos})`);
  assert.equal(daily.seed(day),'qc21-challenge-2026-12-19');
  assert.deepEqual({...daily.shoe(day),pos:daily.replay(day,[]).pos},JSON.parse(table));
  assert.deepEqual([daily.START,daily.HANDS,daily.MIN,daily.MAX],[1000,20,10,500]);
});

// Supply controlled shoes to exercise rare boundaries without adding a production override.
function run(sequence, rounds, cut=250) {
  const cards = ('2'+sequence).split('').map(r=>({r:r==='T'?'10':r,s:'S'}));
  const source = fs.readFileSync(path.join(__dirname,'../daily.js'),'utf8');
  const engine = vm.runInNewContext(source.replace('const {cards,cut} = shoe(day),',
    'const {cards,cut} = fixture,')+';QC21Daily',{fixture:{cards,cut}});
  return engine.replay(day,rounds);
}
function check(sequence,actions,chips,pos,bet=25) {
  const r=run(sequence,[round(actions,bet)]);
  assert.equal(r.ok,true,r.error);
  assert.equal(r.chips,chips);
  assert.equal(r.pos,pos);
  assert.equal(r.rounds[0].net,chips-1000);
  return r.rounds[0].result;
}

test('naturals, peek, even money, insurance and fractional bets',()=>{
  assert.equal(check('A6K9',[],1037.5,5),'bj');
  assert.equal(check('ATKA',[],1000,5),'push');
  assert.equal(check('9T7A',[],975,5),'lose');
  check('AAKT',['even-money'],1025,5);
  check('AAK8',['decline'],1037.5,5);
  check('9A7K',['insurance'],1000,5);
  check('9A79',['insurance','stand'],962.5,5);
  check('9A7K',['decline'],975,5);
});

test('split aces get one card, resplit tens left to right to four, DAS and double',()=>{
  check('A7ATK9',['split'],1050,7);
  check('T7QKJKT986',['split','split','split','stand','stand','stand','stand'],1050,11);
  check('87TK3',['double'],1050,6);
  check('878K3T9',['split','double','stand'],1050,8);
  check('T676K',['stand'],1025,6);
  check('9A76T',['decline','stand'],975,6);
  check('T666K',['hit'],975,6);
});

test('end at the cut, a stack below the minimum, or 20 rounds',()=>{
  const hand=round(['stand'],500);
  assert.equal(run('T79K',[hand],5).ended,'cut');
  const broke=run('976K976K',[hand,hand]);
  assert.equal(broke.chips,0);
  assert.equal(broke.ended,'broke');
  assert.equal(run('976K976K',[hand,hand,hand]).ok,false);
  const twenty=Array(20).fill(round(['stand']));
  assert.equal(run('T79K'.repeat(20),twenty).ended,'hands');
  assert.equal(run('T79K'.repeat(21),[...twenty,hand]).ok,false);
  assert.equal(run('T67K',[hand]).error,'shoe');
});

test('reject malformed records, extra choices and illegal wagers or actions',()=>{
  for(const bad of [null,{},[null],[round([],9)],[round([],500.01)],[round([],10.5)],
    [round('stand')],[round(Array(65).fill('hit'))],[round(['surrender'])]])
    assert.equal(daily.replay(day,bad).ok,false);
  for(const [sequence,actions] of [['T79K',[]],['A7TK',['stand']],['9A7K',['stand']],
    ['9A7K',['even-money']],['AATK',['insurance']],['T79K',['stand','hit']],
    ['T79K',['split']],['A7ATK9',['split','hit']],['272K2',['hit','double']],
    ['T7QKJKT986',['split','split','split','split']]])
    assert.equal(run(sequence,[round(actions)]).ok,false);
  assert.equal(run('976K976K',[round(['stand'],500),round(['double'],500)]).ok,false);
  assert.equal(run('976K9A7K',[round(['stand'],500),round(['insurance'],500)]).ok,false);
  assert.equal(daily.validDay('2026-02-29'),false);
  assert.equal(daily.validCode('ZZZZZZ'),true);
  assert.equal(daily.validCode('ZZZZZI'),false);
  assert.equal('friendCode' in daily,false);
});

test('weeks run Monday to Sunday and each week has one rotating goal', () => {
  assert.equal(daily.weekOf('2026-12-21'), '2026-12-21');
  assert.equal(daily.weekOf('2026-12-27'), '2026-12-21');
  assert.equal(daily.weekOf('2026-12-28'), '2026-12-28');
  assert.equal(daily.weekOf('2027-01-01'), '2026-12-28');
  assert.equal(daily.weekOf('nope'), null);
  assert.ok(daily.validWeek('2026-12-21') && !daily.validWeek('2026-12-22'));
  assert.deepEqual(daily.weekDays('2026-12-28'), ['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03']);
  const ids = [];
  for (let i = 0, w = '2026-12-21'; i < daily.GOALS.length; i++, w = daily.weekDays(w)[6]) {
    ids.push(daily.goalFor(w).id);
    w = new Date(Date.parse(w) + 86400000).toISOString().slice(0, 10);
  }
  assert.equal(new Set(ids).size, daily.GOALS.length);
  assert.equal(daily.goalFor('2026-12-22'), null);
  assert.ok(daily.GOALS.every(g => ['round','daily'].includes(g.kind) && Number.isInteger(g.target) && g.target > 0));
});

test('weekly goal credits come from recorded rounds and finished challenges', () => {
  const goal = id => daily.GOALS.find(g => g.id === id);
  const entry = (hands, decisions = []) => ({id:'r1', net:0, hands, decisions});
  assert.equal(daily.roundCredit(goal('rounds'), entry([{result:'lose'}])), 1);
  assert.equal(daily.roundCredit(goal('bj'), entry([{result:'bj'}])), 1);
  assert.equal(daily.roundCredit(goal('bj'), entry([{result:'even'}])), 1);
  assert.equal(daily.roundCredit(goal('doubles'), entry([{result:'win', doubled:true}, {result:'lose', doubled:true}])), 1);
  assert.equal(daily.roundCredit(goal('splits'), entry([{result:'win'}, {result:'win'}])), 2);
  assert.equal(daily.roundCredit(goal('splits'), entry([{result:'win'}])), 0);
  assert.equal(daily.roundCredit(goal('perfect'), entry([{result:'win'}], [{action:'hit', best:'hit'}])), 1);
  assert.equal(daily.roundCredit(goal('perfect'), entry([{result:'win'}], [{action:'hit', best:'stand'}])), 0);
  assert.equal(daily.roundCredit(goal('perfect'), entry([{result:'bj'}], [])), 0);
  assert.equal(daily.roundCredit(goal('daily'), entry([{result:'win'}])), 0);
  let run = 0;
  for (const net of [10, 5, 0, 20, -5, 10]) run = daily.runStep(run, net);
  assert.equal(run, 1);
  const days = {'2026-12-21':{chips:1200}, '2026-12-23':{chips:900}, '2026-12-24':{chips:1001}, '2026-12-28':{chips:2000}, '2026-12-22':{ok:3}};
  assert.equal(daily.dailyCredit(goal('daily'), '2026-12-21', days), 3);
  assert.equal(daily.dailyCredit(goal('dailyUp'), '2026-12-21', days), 2);
  assert.deepEqual(daily.weekScore([300, -200, 50, 10, 0, -5, 40]), {total:400, days:7, counted:5});
  assert.deepEqual(daily.weekScore([]), {total:0, days:0, counted:0});
});
