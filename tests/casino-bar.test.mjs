import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, statSync} from 'node:fs';
import vm from 'node:vm';
import * as THREE from '../vendor/three.module.min.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const window={};
vm.runInNewContext(read('casino-room.js'),{window,Math,Map,Set,Uint8Array});
const build=materials=>window.QC21CasinoRoom.build(THREE,{parent:new THREE.Group(),keep:x=>x,materials,floorY:-5.5});
const box=object=>new THREE.Box3().setFromObject(object);

test('the photographic back bar replaces the modelled cabinet only once shown',()=>{
  const photo=new THREE.MeshBasicMaterial();
  const room=build({backBar:photo});
  const {backBar}=room;
  assert.equal(backBar.photo.visible,false);
  assert.equal(backBar.modelled.visible,true);
  assert.ok(backBar.modelled.children.length>5,'modelled bottles stay as the fallback');
  backBar.show();
  assert.equal(backBar.photo.visible,true);
  assert.equal(backBar.modelled.visible,false);
  // The image keeps its 4:3 aspect, starts below the counter top and is
  // framed by the walnut posts, in front of the wall sconces.
  const plane=backBar.plane,{width,height}=plane.geometry.parameters;
  assert.equal(plane.material,photo);
  assert.ok(Math.abs(width/height-4/3)<1e-9);
  const b=box(plane);
  assert.ok(b.min.y<1.0&&b.max.y<13.1&&b.min.y>.5);
  assert.ok(Math.abs(b.min.z+19.3)<1e-6);
  const counter=room.group.children.filter(o=>o.isInstancedMesh);
  assert.ok(counter.length>10);
});

test('without the photograph material the room keeps its modelled bar',()=>{
  const {backBar}=build({});
  assert.equal(backBar.plane,null);
  backBar.show();
  assert.equal(backBar.modelled.visible,true);
});

test('three pendant lights keep their positions after the globe redesign',()=>{
  const pendants=build({}).lightAnchors.filter(a=>a.kind==='pendant');
  assert.deepEqual(JSON.parse(JSON.stringify(pendants.map(p=>p.position))),[[-5.05,4.65,-15.75],[0,4.65,-15.75],[5.05,4.65,-15.75]]);
});

test('the bartender track covers every frame of the clip and stays on the bar',()=>{
  const src=read('table-scene.js');
  const track=JSON.parse(src.match(/const barTrack=(\[[^\]]+\])/)[1]);
  // 151 frames at 24 fps: casino-bartender-v1.mp4 (see its provenance file).
  const provenance=JSON.parse(read('img/worlds/casino-bar.provenance.json'));
  assert.equal(track.length,provenance.bartender.runtime_asset.frames);
  assert.equal(statSync(new URL('../img/worlds/casino-bartender-v1.mp4',import.meta.url)).size,provenance.bartender.runtime_asset.bytes);
  assert.ok(track.every(x=>Number.isFinite(x)&&x>=0&&x<=960));
  // A walk, not a jump: no more than 30 px of the 960 px frame per frame.
  for(let i=1;i<track.length;i++)assert.ok(Math.abs(track[i]-track[i-1])<=30,`frame ${i}`);
  assert.ok(track[0]<80&&track.at(-1)>880,'enters at the left, leaves at the right');
});
