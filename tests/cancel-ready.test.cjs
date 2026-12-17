const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const source = readFileSync('index.html','utf8');
const handler = source.slice(source.indexOf('function hostRecv('), source.indexOf('/* The dealer\'s own record'));
const makeHost = new Function('NET','PLS','bcastSeats', `
  const phase='betting', busy=false;
  function oppNote(p,n){ p.note=n; }
  function checkReady(){}
  function markTarget(){}
  function renderPlay(){}
  ${handler}
  return hostRecv;
`);

test('only the latest Ready can be cancelled and every roster keeps the wager intact', () => {
  const guest={id:'a',bank:2470,funds:2500,bets:{main:25,ll:5,tri:0,bu:0},note:'Ready'};
  const link={peer:guest.id};
  const net={host:true, conns:new Map([[guest.id,link]]),pend:[],
    ready:new Map([[guest.id,{rid:'current',bets:guest.bets,bank:guest.bank}]])};
  const rosters=[];
  const receive=makeHost(net,[guest],()=>rosters.push([guest.bank,guest.bets.main,guest.bets.ll,guest.note]));
  const cancel={t:'unready',rid:'current'};
  receive({...link},cancel);
  receive(link,{...cancel,rid:'previous'});
  assert.equal(net.ready.size,1);
  receive(link,cancel);
  receive(link,cancel);
  assert.equal(net.ready.size,0);
  assert.deepEqual(rosters,[[2470,25,5,'']]);
  assert.equal(guest.bank+guest.bets.main+guest.bets.ll,guest.funds);
});
