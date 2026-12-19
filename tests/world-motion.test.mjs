import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';

const source=readFileSync(new URL('../table-scene.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('  const roomTime='),source.indexOf('  function makeWorld()'));

test('ambient animation yields to gameplay and pauses without accumulating elapsed time',()=>{
  const check=new Function('assert',`
    let mounted=true,disposed=false,hidden=false,width=390,height=844,softwareGL=false;
    let tick=100,frame=0,frames=0,timer,raf;
    const state={},document={},performance={now:()=>tick},scene={},camera={},renderer={render(){}},draw=()=>renderer.render(scene,camera);
    const setTimeout=f=>{assert.ok(!timer);timer=f;return 1},clearTimeout=()=>{timer=null};
    const requestAnimationFrame=f=>{raf=f;return 1},cancelAnimationFrame=()=>{raf=null};
    function fire(){const run=timer;timer=null;run();const draw=raf;raf=null;draw()}
    ${code}
    motionPreference={matches:false};
    advanceRoom();tick+=50;advanceRoom();
    assert.equal(roomTime.value,.05);
    frame=1;fire();assert.equal(frames,0);
    frame=0;advanceRoom();fire();assert.equal(frames,1);
    for(const [object,key,pause] of [[state,'visible',false],[state,'preview',true],
        [motionPreference,'matches',true],[document,'hidden',true]]){
      const before=roomTime.value;
      object[key]=pause;fire();assert.ok(!timer&&!raf);
      tick+=20000;object[key]=!pause;advanceRoom();assert.equal(roomTime.value,before);
    }
    stopMotion();assert.ok(!timer&&!raf);
  `);
  check(assert);
});

test('ambient animation slows when idle, pauses after a long idle spell and wakes on activity',()=>{
  const check=new Function('assert',`
    let mounted=true,disposed=false,hidden=false,width=390,height=844,softwareGL=false;
    let tick=100,frame=0,frames=0,timer,raf,delay;
    const state={},document={},performance={now:()=>tick},scene={},camera={},renderer={render(){}},draw=()=>renderer.render(scene,camera);
    const setTimeout=(f,ms)=>{assert.ok(!timer);timer=f;delay=ms;return 1},clearTimeout=()=>{timer=null};
    const requestAnimationFrame=f=>{raf=f;return 1},cancelAnimationFrame=()=>{raf=null};
    function fire(){const run=timer;timer=null;run();const draw=raf;raf=null;draw()}
    ${code}
    motionPreference={matches:false};
    advanceRoom();assert.ok(delay<1000/20);
    tick+=ambientPace.slow+1;fire();assert.ok(timer);assert.ok(delay>1000/12&&delay<1000/8);
    const before=frames;tick+=ambientPace.pause;fire();
    assert.equal(frames,before+1);assert.ok(!timer&&!raf,'paused after the long idle spell');
    const held=roomTime.value;tick+=60000;
    ambientWake();assert.ok(timer,'activity restarts the room');assert.equal(roomTime.value,held,'no jump after a pause');
    assert.ok(delay<1000/20,'full pace again');
    stopMotion();
  `);
  check(assert);
});

test('fish follow curved paths and meteors wait between crossings',()=>{
  const run=new Function('THREE',`
    const keep=x=>x,scenery=new THREE.Group();
    function mesh(g,m,parent){const model=new THREE.Mesh(g,m);parent.add(model);return model}
    ${code}
    swimmingSchool();meteors();
    return t=>{motions.forEach(f=>f(t));return scenery.children};
  `)(THREE);
  const [school,streak]=run(.6);
  const before=school.instanceMatrix.array.slice();
  assert.ok(streak.visible);
  run(3);
  assert.ok(!streak.visible);
  for(let i=0;i<school.count;i++){
    const k=i*16+12,m=school.instanceMatrix.array;
    assert.ok(Math.hypot(m[k]-before[k],m[k+2]-before[k+2])>1);
    assert.ok(Math.hypot(m[k],m[k+2])>13);
  }
  // Local -X is the nose. Verify the tangent even in the reverse school.
  for(const t of [0,1,6,23,86]){
    run(t);
    const start=school.instanceMatrix.array.slice();
    run(t+.01);
    for(let i=0;i<school.count;i++){
      const k=i*16;
      const nose=new THREE.Vector3().fromArray(start,k).normalize().negate();
      const travel=new THREE.Vector3().fromArray(school.instanceMatrix.array,k+12)
        .sub(new THREE.Vector3().fromArray(start,k+12)).normalize();
      assert.ok(nose.dot(travel)>.999, 'fish '+i+' is sliding sideways');
    }
  }
  // UV .93 is the head. The varying trail must not change its speed.
  let last,step;
  for(let i=0;i<11;i++){
    run(i*.1);
    const head=streak.localToWorld(new THREE.Vector3(.43,0,0));
    if(last){
      const delta=head.clone().sub(last);
      assert.ok(delta.x>0 && delta.y<0);
      if(step)assert.ok(step.distanceTo(delta)<1e-6);
      step=delta;
    }
    last=head;
  }
  run(7.3);
  assert.ok(streak.visible);
});

test('ray stays outside the observation glass and the fire straddles the wood',()=>{
  const make=new Function('THREE',`
    const keep=x=>x,scenery=new THREE.Group();
    function mesh(g,m,parent){const model=new THREE.Mesh(g,m);parent.add(model);return model}
    ${source.slice(source.indexOf('  function rng('),source.indexOf('  function fabric('))}
    ${code}
    ${source.slice(source.indexOf('  function hearthWood('),source.indexOf('  function snowyPines('))}
    reefRay();hearthWood();logFire();
    return {scenery,move:motions[0]};
  `)(THREE);
  const [ray,coals,logs,sparks,...layers]=make.scenery.children;
  assert.ok(coals.isInstancedMesh && logs.isInstancedMesh && sparks.isPoints);
  const wood=new THREE.Box3().setFromObject(logs);
  assert.ok(layers.length>=2);
  for(const layer of layers){
    const bounds=new THREE.Box3().setFromObject(layer);
    assert.ok(bounds.intersectsBox(wood) && bounds.max.y>wood.max.y);
    assert.ok(layer.material.transparent && !layer.material.depthWrite);
  }
  for(let t=0;t<84;t+=.5){
    make.move(t);
    const centre=ray.position.clone();
    const forward=new THREE.Vector3(-1,0,0).applyQuaternion(ray.quaternion);
    make.move(t+.01);
    assert.ok(ray.position.clone().sub(centre).normalize().dot(forward)>.98);
    ray.updateMatrixWorld();
    const pos=ray.geometry.attributes.position;
    for(let i=0;i<pos.count;i+=11){
      const v=new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(ray.matrixWorld);
      assert.ok(Math.hypot(v.x,v.z)>16 && v.y>-7);
    }
  }
});
