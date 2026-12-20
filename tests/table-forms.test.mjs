import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';

const src=readFileSync(new URL('../table-scene.js',import.meta.url),'utf8');
const worlds=['casino','orbital','grove','abyss','volcanic','christmas','skyship','manor'];
// Use the real geometry without room art, shaders, or a browser GPU.
const make=new Function('THREE','worlds',`
  const table=new THREE.Group(),keep=x=>x;
  const woodMat={},railMat={},feltMat={},edgeMat={},trimMat={};
  let stitchLines;
  ${src.slice(src.indexOf('  function mesh('),src.indexOf('  function chipMap('))}
  printMaterial={};
  return i=>{buildFrame(i);return {table,frameGroup,perimeter}};
`)(THREE,worlds);

test('eight distinct physical tops and supports with no leftover frames',()=>{
  const contours=new Set(),bases=new Set();
  for(const [i,world] of worlds.entries()){
    const {table,frameGroup,perimeter}=make(i);
    assert.equal(table.children.length,1,world);
    const g=frameGroup.getObjectByName('playing-surface').geometry;
    const pos=g.attributes.position;
    const pts=[];
    for(let k=0;k<pos.count;k++){
      assert.ok(Math.abs(pos.getY(k)-.055)<1e-6,world);
      if(g.attributes.rimDistance.getX(k)>.95)pts.push([pos.getX(k),pos.getZ(k)+.5]);
    }
    // A spoke fan must be strictly ordered around the centre. A fold here
    // would overlap triangles and invert part of the rail or the felt.
    for(let k=1;k<pts.length;k++){
      const [x,z]=pts[k-1],[u,v]=pts[k];
      assert.ok(u*z-x*v>0,world+' reversed edge '+k);
    }
    contours.add(Array.from({length:24},(_,j)=>perimeter.at(j/24).toArray().map(n=>n.toFixed(1))).join());
    const supports=frameGroup.children.filter(m=>new THREE.Box3().setFromObject(m).min.y < -3);
    assert.ok(supports.length>=2,world);
    assert.ok(supports.some(m=>new THREE.Box3().setFromObject(m).min.y<=-5.49),world);
    bases.add(supports.map(m=>m.geometry.type).join());
    for(const x of [-2.7,-1.62,-.54,.54,1.62,2.7]){
      const z=5.18-.045*x*x;
      const clearance=Math.min(...pts.map(([a,b])=>Math.hypot(a-x,b-z)));
      assert.ok(clearance>.56,world+' chip '+x+' clearance '+clearance);
    }
  }
  assert.equal(contours.size,worlds.length);
  assert.equal(bases.size,worlds.length);
});
