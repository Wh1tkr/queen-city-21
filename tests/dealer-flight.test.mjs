import * as THREE from '../vendor/three.module.min.js';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const source=readFileSync('table-scene.js','utf8');
const body=source.split('}else if(ghost&&el.dealerFlight&&spots.has(el.dealerFlight.spot)){')[1].split('}else if(ghost){')[0];
const flight=new Function('THREE','el','spots','rolls','k','t','arc','m','CHIP_THICKNESS','CHIP_STEP','do{'+body+'}while(false)');
const tray=new THREE.Group();tray.position.set(0,0,-4.36);tray.scale.set(.79,.73,.84);
const rolls=Array.from({length:6},()=>({parent:tray,count:30}));
let n=0;
for(const paying of [false,true])for(let k=0;k<6;k++)for(let index=0;index<4;index++){
 const spot={classList:{contains:()=>paying}},el={dealerFlight:{spot,paying,index},style:{}},spots=new Map([[spot,{x:0,z:2.96,diameter:.718}]]),m={root:new THREE.Group()};
 let last=paying?-10:10;
 for(let i=0;i<=100;i++){
  const t=i/100;
  flight(THREE,el,spots,rolls,k,t,Math.sin(t*Math.PI),m,.086,.088);
  assert.equal(m.root.visible,i!==0&&i!==100);
  if(!m.root.visible)continue;
  const {x,y,z}=m.root.position;
  assert.ok(Number.isFinite(x+y+z)&&y>0);
  assert.ok(paying?z>last:z<last);last=z;
 }
 assert.ok(paying?last>2.8:last<-3.8);n++;
}
console.log(n,'paths passed');
