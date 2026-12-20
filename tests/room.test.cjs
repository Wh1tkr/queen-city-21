'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const section = (start,end) => html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const worlds = ['casino','orbital','grove','abyss','volcanic','christmas','skyship','manor'];

for(const stereo of [true,false])test('room activity alternates and shuts down on mute or world change, stereo='+stereo,async()=>{
  const set={look:{},tableView:'cinematic',ambience:true};
  const timers=new Set(),live=new Set();
  let starts=0,pans=0,listeners=0;const floor={},wind={},storm={},thunder={},offsets=[],windLoops=[],stormLoops=[];
  const param={setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
  const node=()=>({gain:{...param},frequency:{...param},Q:{},playbackRate:{},
    connect(dest){return dest},disconnect(){},start(t,offset){starts++;live.add(this);if(this.buffer===floor)offsets.push(offset);if(this.buffer===wind)windLoops.push([this.loop,this.loopStart,this.loopEnd,offset]);if(this.buffer===storm)stormLoops.push([this.loop,this.loopStart,this.loopEnd,offset])},stop(end){if(!end)live.delete(this)}});
  const ac={currentTime:1,createBuffer:()=>({getChannelData:()=>new Float32Array(10)}),
    createGain:node,createBiquadFilter:node,createOscillator:node,createBufferSource:node};
  if(stereo)ac.createStereoPanner=()=>({...node(),pan:{...param,linearRampToValueAtTime(){pans++}}});
  const sync=vm.runInNewContext(section('const extraCues=', 'const extraTracks=')+section('let soundscape=null','function updateAmbience')+'syncSoundscape',{
    ac,speaking:null,document:{hidden:false,addEventListener(){listeners++},removeEventListener(){listeners--}},extraTrack:async name=>({'skyship-wind':wind,'manor-storm':storm,'manor-thunder':thunder})[name]||floor,P:{set},effectBus:node(),soundUnlocked:true,wantsAmbience:()=>set.ambience,trackHeld:false,
    nativeTable:true,BUF:new Proxy({},{get:()=>({})}),setTimeout(fn){timers.add(fn);return fn},clearTimeout(fn){timers.delete(fn)}
  });
  for(const world of worlds){
    set.look.world=world;sync();sync();await Promise.resolve();
    // Skyship and the Manor add a recorded loop to the synthetic bed and swell.
    assert.equal(live.size,world==='skyship'||world==='manor'?3:2,world);
    // Only the Manor listens for lightning strikes, and only while it is open.
    assert.equal(listeners,world==='manor'?1:0,world);
    for(let i=0;i<12;i++){
      assert.equal(timers.size,1);
      const [tick]=timers;timers.delete(tick);
      const before=starts;tick();assert.ok(starts>before,world);
    }
  }
  assert.equal(pans,stereo?worlds.length*12:0);
  assert.equal(offsets.length,worlds.length*12);
  assert.equal(new Set(offsets).size,6);
  // One seamless 24 s period, read from inside the 30 s file.
  assert.deepEqual(windLoops,[[true,3,27,3]]);
  assert.deepEqual(stormLoops,[[true,3,27,3]]);
  set.ambience=false;sync();
  assert.equal(timers.size,0);assert.equal(live.size,0);assert.equal(listeners,0);
});

test('the dealer calls soft totals and outcomes without describing a hidden card',()=>{
  const calls=[],P={set:{totals:true}};
  const {total,finish}=vm.runInNewContext(
    section('function callTotal(h)','function loadSounds()')+';({total:callTotal,finish:callResult})',
    {P,dealerCall:k=>calls.push(k),hv:cards=>cards,decC:cards=>cards,alternateCall:k=>k,dBJ:()=>false,dealer:{cards:{t:18}}});
  total({cards:{t:17,soft:true}});
  total({cards:{t:17,soft:false}});
  total({cards:{t:21,soft:true}});
  finish({hands:[{result:'win',cards:{t:19}}]});
  finish({hands:[{result:'push'}]});
  finish({hands:[{result:'win'},{result:'lose'}]});
  assert.deepEqual(calls,['s17','p17','twentyone','byOne2','push']);
  // With hand totals hidden for practice, the dealer does not speak the count.
  P.set.totals=false;calls.length=0;
  total({cards:{t:16,soft:false}});
  total({cards:{t:21,soft:false}});
  assert.deepEqual(calls,['twentyone']);
});

test('fast play drops superseded calls and mute cancels pending speech',async()=>{
  const starts=[],pending=[];
  const node=()=>({connect(){return this},disconnect(){},gain:{setTargetAtTime(){}},playbackRate:{},
    start(when,offset){starts.push(Math.round(offset*1000))},stop(){}});
  const {say,stop,cues}=vm.runInNewContext(
    section('const dealerPacks=', 'function callTotal(')+
    ';dealerAudio={};({say:dealerCall,stop:quietDealer,cues:dealerCues})',
    {extraCues:{jessica:{}},jokeCues:{jessica:{}},soundscape:null,effectBus:{},effectsEnabled:()=>true,gameSessionActive:()=>true,atTable:()=>true,$:()=>null,
     ac:{currentTime:0,createBufferSource:node,createGain:node},P:{set:{dealerVoice:true,speed:1}},
     performance:{now:()=>0},sleep:()=>new Promise(resolve=>pending.push(resolve))});
  await Promise.all([say('p14'),say('p19')]);
  assert.deepEqual(starts,[cues.p19[0]]);
  const next=say('d17');
  await new Promise(resolve=>setImmediate(resolve));
  stop();
  pending.forEach(resolve=>resolve());
  await next;
  assert.equal(starts.length,1);
});

test('banter matches the outcome, rotates and leaves quiet hands between jokes',()=>{
  function room(d){
    const calls=[];
    const api=vm.runInNewContext(
      section('const callCounts=', 'function loadDealer(')+section('function callTotal(h)','function loadSounds()')+
      ';({finish:callResult,bust:callBust})',{dealerCall:k=>calls.push(k),dealer:{cards:{t:d}},
       dBJ:()=>false,hv:x=>x,decC:x=>x});
    return {calls,bust:api.bust,result:(result,t)=>api.finish({hands:[{result,cards:{t}}]})};
  }
  for (const [action,expected] of [
    [r=>r.bust(22),['overJoke','j22a','j22b']],[r=>r.result('push',17),['tieJoke','jp1','jp2','jp3']],
    [r=>r.result('win',18),['oneJoke']],[r=>r.result('win',20),['winJoke','jw1','jw2','jw3']],
    [r=>r.bust(24),['jb1','jb3','jb8']],[r=>r.result('lose',16),['jo1','jo2','jo3']]
  ]){
    const r=room(17);
    for(let i=0;i<45;i++)action(r);
    for(const key of expected)assert.ok(r.calls.includes(key),key);
  }
  // A 25 bust has its own line on alternate 25s; other totals never use it.
  const busts=room(17);
  for(let i=0;i<8;i++)busts.bust(25);
  assert.ok(busts.calls.includes('jb2'));
  const others=room(17);
  for(let i=0;i<30;i++)others.bust(24);
  assert.ok(!others.calls.includes('jb2'));
  // Losing by two or more keeps the plain call.
  const plain=room(17);
  for(let i=0;i<9;i++)plain.result('lose',15);
  assert.ok(plain.calls.every(k=>['loss','skip','loss2'].includes(k)));
  const table=room(20);
  table.result('win',21);
  table.result('push',20);
  table.result('push',20);
  table.bust(22);
  table.bust(23);
  table.bust(22);
  assert.deepEqual(table.calls,['beat20','push','tie20','dbust','dbust2','exact22']);
  const other=room(17);
  other.bust(24);
  other.result('lose',16);
  other.result('win',19);
  other.result('win',19);
  // Losing by one now takes a banter turn, so the next win gets the remark.
  assert.deepEqual(other.calls,['break5','loss','nice2','win']);
});

test('switching dealers while the first recording loads cannot replace the new voice',async()=>{
 const pending=[],P={set:{sound:false,dealerName:'unknown'}},select={};
 const code=section('const dealerPacks=', 'function canCall(')+
   section("$('#oDealerName').onchange=", "$('#bSetMaker').onclick=")+
   ';({load:loadDealer,active:selectedDealer,audio:()=>dealerAudio,points:()=>dealerCues})';
 const voice=vm.runInNewContext(code,{P,$:()=>select,save:()=>{},
  fetch:url=>new Promise(resolve=>pending.push(()=>resolve({ok:true,arrayBuffer:()=>url}))),
  window:{OfflineAudioContext:class{decodeAudioData(data,ok){ok(data)}}}});
 assert.equal(voice.active(),'jessica');
 const old=voice.load(),oldPoints=voice.points();
 select.onchange({target:{value:'roger'}});
 const fresh=voice.load();
 assert.notEqual(oldPoints,voice.points());
 pending[1]();
 assert.equal(await fresh,'snd/roger-v1.mp3');
 pending[0]();
 assert.equal(await old,null);
 assert.equal(voice.audio(),'snd/roger-v1.mp3');
});

test('settled main rounds drive streaks, comebacks and specific hand reactions',()=>{
 const api=()=>vm.runInNewContext(section('const callCounts=', 'function loadDealer(')+
  section('function callTotal(h)','function loadSounds()')+';sessionLine',
  {hv:x=>x,decC:x=>x,dBJ:()=>false});
 const win={result:'win',cards:{t:20}},loss={result:'lose',cards:{t:16}};
 const won={main:25,hands:[win]},lost={main:-25,net:60,hands:[loss]},tie={main:0,hands:[{result:'push'}]};
 const run=api();
 assert.deepEqual([lost,lost,lost,lost,lost,won,won,won,won,won].map(e=>run(e,18)),
  [undefined,undefined,'cold',undefined,'ice','back',undefined,'hot',undefined,'fire']);
 assert.deepEqual([tie,lost,lost,lost,won].map(e=>run(e,18)),[undefined,undefined,undefined,'jcold','jback']);
 const again=api();
 assert.equal(again({...won,id:'a'},18,10),undefined);
 assert.equal(again({...won,id:'a'},18,15),'skip');
 assert.equal(again(won,18,20),undefined);
 assert.equal(again(won,18,1800030),undefined);
 assert.equal(api()({...won,hands:[win,win]},18),'twins');
 assert.equal(api()({...won,hands:[{...win,doubled:true}]},18),'doubled');
 assert.equal(api()(lost,17),'narrow');
 const push=api();
 push(tie,18);assert.equal(push(tie,18),'tied');
 const split=api();
 assert.deepEqual([won,won,{main:0,hands:[win,loss]},won].map(e=>split(e,18)),Array(4).fill(undefined));
});
