import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import daily from '../../daily.js';

const base = process.env.QC21_SERVICE || 'http://127.0.0.1:8787';
const day = new Date().toISOString().slice(0,10), week = daily.weekOf(day);
const id = () => randomBytes(16).toString('hex');
async function request(path, token, body) {
  const headers = {'Content-Type':'application/json', Origin:'https://wh1tkr.github.io'};
  if (token) headers.Authorization = 'Bearer '+token;
  return fetch(base+path,{method:body?'POST':'GET',headers,body:body && JSON.stringify(body)});
}
const session = async () => (await (await request('/session',null,{})).json()).token;
function play(bet) {
  const rounds = [];
  while (rounds.length < daily.HANDS) {
    const hand = [[],['stand'],['decline'],['decline','stand']].map(actions=>({bet,actions}))
      .find(r=>daily.replay(day,[...rounds,r]).ok);
    rounds.push(hand);
    if (daily.replay(day,rounds).ended) break;
  }
  return rounds;
}
const board = (token, q) => request('/weekly/board?'+new URLSearchParams(q), token);

test('weekly board: token, week window, friends limit', async () => {
  const token = await session(), me = id();
  assert.equal((await board(null,{week,id:me})).status,401);
  assert.equal((await board(token,{week:'2026-01-06',id:me})).status,400);        // a Tuesday
  assert.equal((await board(token,{week:'2025-01-06',id:me})).status,400);        // too old
  assert.equal((await board(token,{week,id:'bad'})).status,400);
  assert.equal((await board(token,{week,id:me,friends:Array(51).fill('ABCDEF').join(',')})).status,400);
  const empty = await (await board(token,{week,id:me})).json();
  assert.equal(empty.week,week);
  assert.equal(empty.best,5);
  assert.equal(empty.me,null);
  assert.ok(daily.validCode(empty.code));
  const last = daily.weekOf(new Date(Date.parse(week)-86400000).toISOString().slice(0,10));
  assert.equal((await board(token,{week:last,id:me})).status,200);
});

test('verified daily scores add up on the weekly board, with names, friends and no ids', async () => {
  const token = await session(), a = id(), b = id(), c = id();
  const high = play(40), low = play(10);
  const net = r => daily.replay(day,r).chips - daily.START;
  const scoreA = await (await request('/daily/score',token,{day,id:a,name:'Ada',rounds:high})).json();
  await request('/daily/score',token,{day,id:b,name:'Bo',rounds:low});
  // A repeat daily submission must not count twice in the week.
  await request('/daily/score',token,{day,id:a,name:'Ada',rounds:low});
  const other = await (await board(token,{week,id:c})).json();
  const view = await (await board(token,{week,id:a,friends:[scoreA.code,other.code].join(',')})).json();
  assert.equal(view.code,scoreA.code);
  assert.deepEqual({total:view.me.total,days:view.me.days,name:view.me.name},{total:net(high),days:1,name:'Ada'});
  assert.deepEqual(view.friends[1],{code:other.code,played:false});
  assert.equal(view.friends[0].total,net(high));
  assert.ok(view.top.every((p,i)=>!('id' in p)&&!('code' in p)&&(!i||view.top[i-1].total>=p.total)));
  assert.ok(view.of>=2);
  const viewB = await (await board(token,{week,id:b})).json();
  assert.equal(viewB.me.total,net(low));
  assert.equal(viewB.me.rank>view.me.rank, net(low) < net(high));
});
