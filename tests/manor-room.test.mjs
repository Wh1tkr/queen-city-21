// Haunted Manor geometry checks, built headless with stub canvases.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';

const ctx2d = new Proxy({}, {get: (t, k) => k in t ? t[k] : (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern'
  ? () => ({addColorStop() {}}) : k === 'measureText' ? () => ({width: 10}) : k === 'getImageData' ? (x, y, w, h) => ({data: new Uint8ClampedArray(w * h * 4)}) : () => {}),
  set: (t, k, v) => { t[k] = v; return true; }});
globalThis.document = {createElement: () => ({width: 1, height: 1, getContext: () => ctx2d, style: {}})};
globalThis.window = globalThis;
globalThis.Path2D = class { constructor() { return new Proxy(this, {get: () => () => {}}); } };
new Function(readFileSync(new URL('../haunted-manor.js', import.meta.url), 'utf8'))();

const build = (phone = false) => {
  const scene = new THREE.Scene(), kept = [];
  const manor = window.QC21Manor.build(THREE, {parent: scene, keep: r => (kept.push(r), r), roomTime: {value: 0}, phone,
    load: path => Object.assign(new THREE.Texture(), {name: path})});
  scene.updateMatrixWorld(true);
  return {scene, manor, kept};
};

test('manor wall trim stays inside the room', () => {
  const {scene} = build();
  const ROOM = {back: -16, side: 17, front: 18};
  const box = new THREE.Box3(), out = [];
  scene.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry?.parameters || o.geometry.type !== 'BoxGeometry') return;
    const {width, depth} = o.geometry.parameters;
    if (width < 2 || depth > .8) return; // wall runs only: long, thin boxes
    box.setFromObject(o);
    const c = box.getCenter(new THREE.Vector3());
    if (Math.abs(c.y) > 20) return;
    if (Math.abs(c.x) < 4.6 && c.z < ROOM.back + .5) return; // window tracery sits in the wall's depth
    if (c.z < ROOM.back - .01 || c.z > ROOM.front + .01 || Math.abs(c.x) > ROOM.side + .01) out.push(c.toArray().map(v => v.toFixed(2)).join(','));
  });
  assert.deepEqual(out, [], 'trim pieces outside the walls');
});

test('manor ghost copies keep their ripple shader', () => {
  // Material.clone() does not copy onBeforeCompile, so every ghost on
  // screen must carry its own shader hook and program key.
  const {scene} = build();
  const ghosts = [];
  scene.traverse(o => { if (o.isMesh && /manor-ghost/.test(o.material?.map?.name || '')) ghosts.push(o.material); });
  assert.ok(ghosts.length >= 6, 'ghost meshes found: ' + ghosts.length);
  for (const m of ghosts) {
    assert.notEqual(m.onBeforeCompile, THREE.Material.prototype.onBeforeCompile, m.map.name);
    assert.match(m.customProgramCacheKey(), /manor-ghost/, m.map.name);
  }
});

test('manor has a furnished wall behind the player', () => {
  const {scene} = build(true);
  const hearth = scene.getObjectByName('manor-hearth');
  assert.ok(hearth, 'hearth group');
  let meshes = 0;
  hearth.traverse(o => { if (o.isMesh) meshes++; });
  assert.ok(meshes > 30, 'hearth meshes ' + meshes);
});
