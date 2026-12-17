'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const section = (start,end) => html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const worlds = ['casino','orbital','grove','abyss','volcanic','christmas'];

test('dealer reactions stay in 3D and follow the main hand, never a split or ordinary loss',()=>{
  const set={look:{}};
  let active=true;
  const remark=vm.runInNewContext(section('const dealerLines=', 'function showRoundResult')+'dealerRemark',
    {P:{set},document:{documentElement:{classList:{contains:key=>active&&key==='scene3d'}}}});
  const single={hands:[{}]};
  for(const verdict of ['Blackjack','Dealer busted with 24','Push at 18','Your 21 · Dealer 20']){
    const lines=worlds.map(world=>{
      set.look.world=world;
      assert.equal(remark({hands:[{},{}]},verdict),'');
      assert.equal(remark(single,'Your 17 · Dealer 18'),'');
      const text=remark(single,verdict);
      assert.ok(text.length>0&&text.length<40);
      return text;
    });
    assert.equal(new Set(lines).size,6);
  }
  active=false;
  assert.equal(remark(single,'Blackjack'),'');
});

for(const stereo of [true,false])test('room activity alternates and shuts down on mute or world change, stereo='+stereo,()=>{
  const set={look:{},tableView:'cinematic',ambience:true};
  const timers=new Set(),live=new Set();
  let starts=0,pans=0;
  const param={setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
  const node=()=>({gain:{...param},frequency:{...param},Q:{},playbackRate:{},
    connect(dest){return dest},disconnect(){},start(){starts++;live.add(this)},stop(end){if(!end)live.delete(this)}});
  const ac={currentTime:1,createBuffer:()=>({getChannelData:()=>new Float32Array(10)}),
    createGain:node,createBiquadFilter:node,createOscillator:node,createBufferSource:node};
  if(stereo)ac.createStereoPanner=()=>({...node(),pan:{...param,linearRampToValueAtTime(){pans++}}});
  const sync=vm.runInNewContext(section('let soundscape=null','function updateAmbience')+'syncSoundscape',{
    ac,P:{set},effectBus:node(),soundUnlocked:true,wantsAmbience:()=>set.ambience,trackHeld:false,
    nativeTable:true,BUF:new Proxy({},{get:()=>({})}),setTimeout(fn){timers.add(fn);return fn},clearTimeout(fn){timers.delete(fn)}
  });
  for(const world of worlds){
    set.look.world=world;sync();sync();
    assert.equal(live.size,2);
    for(let i=0;i<2;i++){
      assert.equal(timers.size,1);
      const [tick]=timers;timers.delete(tick);
      const before=starts;tick();assert.ok(starts>before,world);
    }
  }
  assert.equal(pans,stereo?12:0);
  set.ambience=false;sync();
  assert.equal(timers.size,0);assert.equal(live.size,0);
});
