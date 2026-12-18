import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import daily from '../../daily.js';

const base = process.env.QC21_SERVICE || 'http://127.0.0.1:8787';
const day = new Date().toISOString().slice(0,10);
const id = () => randomBytes(16).toString('hex');
async function request(path, token, body) {
  const headers = {'Content-Type':'application/json', Origin:'https://wh1tkr.github.io'};
  if (token) headers.Authorization = 'Bearer '+token;
  return fetch(base+path,{method:body?'POST':'GET',headers,body:body && JSON.stringify(body)});
}
async function session() {
  return (await (await request('/session',null,{})).json()).token;
}
function play(bet) {
  const rounds = [];
  while (rounds.length < daily.HANDS) {
    // Stand on every hand, declining insurance or even money when asked.
    const hand = [[],['stand'],['decline'],['decline','stand']].map(actions=>({bet,actions}))
      .find(r=>daily.replay(day,[...rounds,r]).ok);
    assert.ok(hand);
    rounds.push(hand);
    if (daily.replay(day,rounds).ended) break;
  }
  return rounds;
}

test('Daily preflight, session, size limits and tampered scores',async()=>{
  const token=await session(), payload={day,id:id(),name:'Mia',rounds:play(10)};
  for (const path of ['/daily/score','/daily/board']) {
    const r=await fetch(base+path,{method:'OPTIONS',headers:{Origin:'https://wh1tkr.github.io'}});
    assert.equal(r.status,204);
    assert.match(r.headers.get('Access-Control-Allow-Headers'),/Authorization/);
    assert.match(r.headers.get('Access-Control-Allow-Methods'),/GET, POST/);
  }
  assert.equal((await request('/daily/score',null,payload)).status,401);
  assert.equal((await request('/daily/board',null)).status,401);
  for (const bad of [{chips:9999},{rounds:[]},{rounds:[...payload.rounds,{bet:10,actions:[]}]},
    {rounds:[{bet:10,actions:Array(65).fill('hit')}]},{rounds:[{bet:25,actions:['stand','hit']}]},
    {name:'x'.repeat(17)},{id:'bad'},{day:'2000-01-01'}])
    assert.equal((await request('/daily/score',token,{...payload,...bad})).status,400);
  assert.equal((await request('/daily/score',token,{...payload,name:'x'.repeat(17000)})).status,413);
  assert.equal((await request('/daily/board?day='+day+'&id='+payload.id+'&friends='+Array(51).fill('ABCDEF'),token)).status,400);
});

test('first score wins, ties stay in order, top ten and friend codes disclose no ids',async()=>{
  const token=await session(), rounds=play(19), chips=daily.replay(day,rounds).chips;
  const players=Array.from({length:11},()=>id());
  const submit=(i,game=rounds)=>request('/daily/score',token,{day,id:players[i],name:'Player '+i,rounds:game});
  const scores=[];
  for(let i=0;i<players.length;i++){
    const r=await submit(i);
    assert.equal(r.status,200);
    assert.ok(r.headers.get('Access-Control-Allow-Origin'));
    const score=await r.json();
    assert.equal(score.chips,chips);
    if(i)assert.equal(score.rank,scores[i-1].rank+1);
    scores.push(score);
  }
  const duplicate=await (await submit(0,play(31))).json();
  assert.deepEqual(duplicate,{...scores[0],of:scores.at(-1).of});
  assert.ok(scores.every(score=>daily.validCode(score.code)));
  // A copied id prefix must not reproduce a friend's code: codes are keyed with the service secret.
  const lookalike=players[0].slice(0,8)+id().slice(8);
  const other=await (await request('/daily/board?'+new URLSearchParams({day,id:lookalike}),token)).json();
  assert.ok(daily.validCode(other.code));
  assert.notEqual(other.code,scores[0].code);
  const friends=[scores[0].code,other.code];
  const board=await (await request('/daily/board?'+new URLSearchParams({day,id:players[10],friends}),token)).json();
  assert.equal(board.day,day);
  assert.equal(board.code,(await (await request('/daily/board?'+new URLSearchParams({day,id:players[10]}),token)).json()).code);
  assert.equal(board.of,scores.at(-1).of);
  assert.equal(board.top.length,10);
  assert.deepEqual(board.top.map(p=>p.rank),[1,2,3,4,5,6,7,8,9,10]);
  assert.ok(board.top.every((p,i)=>!('id' in p)&&(!i||board.top[i-1].chips>=p.chips)));
  assert.deepEqual(board.me,{rank:scores[10].rank,chips});
  assert.deepEqual(board.friends,[{code:friends[0],name:'Player 0',chips,rank:scores[0].rank},{code:friends[1],played:false}]);
});
