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

test('manor rain on the glass only ever runs downward', () => {
  // Pull the drop's slide curve out of the glass shader and step through one
  // cycle: it must never decrease (a drop never creeps back up the pane).
  const src = readFileSync(new URL('../haunted-manor.js', import.meta.url), 'utf8');
  const lines = src.match(/float sk=([^;]+);\s*float slide=([^;]+);/);
  assert.ok(lines, 'slide curve found');
  const glsl = {floor: Math.floor, fract: x => x - Math.floor(x), sin: Math.sin,
    smoothstep: (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }};
  const num = e => e.replace(/(\d)\.(?!\d)/g, '$1.0');
  const slide = new Function(...Object.keys(glsl), 's', `const sk=${num(lines[1])};return ${num(lines[2])};`).bind(null, ...Object.values(glsl));
  let prev = slide(0);
  for (let i = 1; i <= 2000; i++) { const v = slide(i / 2000); assert.ok(v >= prev - 1e-9, `moves up at s=${i / 2000}`); prev = v; }
  assert.ok(Math.abs(slide(.99999) - 1) < .01 && slide(0) === 0, 'covers the pane top to bottom');
});

test('manor far rain leans the same way as the near streaks', () => {
  const src = readFileSync(new URL('../haunted-manor.js', import.meta.url), 'utf8');
  // Near streaks fall along +x for positive wind, so the far sheets' column
  // coordinate must decrease toward the bottom of the sheet.
  assert.match(src, /vec3 dir=normalize\(vec3\(rainWind\*/);
  assert.match(src, /-\(1\.-vUv\.y\)\*rainWind\*/);
});

test('manor has more ghosts, some down the side walls and behind the player', () => {
  const {scene, manor} = build();
  const ghosts = [];
  scene.traverse(o => { if (o.isMesh && /manor-ghost/.test(o.material?.map?.name || '')) ghosts.push(o); });
  // Five in the hall and garden, six more in the room, the face at the
  // window and three that only the mirror shows.
  assert.ok(ghosts.length >= 15, 'ghost meshes ' + ghosts.length);
  // Walk the room clock through ten minutes and see where figures appear.
  const seen = {left: false, right: false, behind: false};
  for (let t = 0; t < 600; t += .5) {
    for (const step of manor.motions) step(t);
    for (const g of ghosts) {
      if (!g.visible || manor.mirror.only.includes(g)) continue;
      const p = g.getWorldPosition(new THREE.Vector3());
      if (p.x < -13) seen.left = true;
      if (p.x > 13) seen.right = true;
      if (p.z > 10) seen.behind = true;
    }
  }
  assert.deepEqual(seen, {left: true, right: true, behind: true});
  assert.equal(manor.mirror.only.length, 3, 'mirror-only figures');
  // Mirror-only figures stay hidden in the room itself.
  assert.ok(manor.mirror.only.every(g => !g.visible));
});

test('manor mirror reflects the live room and sconce light moves', () => {
  const {manor} = build();
  assert.equal(typeof manor.mirror.glass.onBeforeRender, 'function');
  assert.ok(manor.mirror.material.uniforms.tReflect.value, 'reflection texture');
  // The painted-in reflection used ctx.filter, which iPhone Safari ignores.
  assert.doesNotMatch(readFileSync(new URL('../haunted-manor.js', import.meta.url), 'utf8'), /\.filter\s*=/);
  const src = readFileSync(new URL('../haunted-manor.js', import.meta.url), 'utf8');
  assert.match(src, /float sway=.*roomTime|float t=roomTime/, 'wash animated by room time');
  assert.match(src, /fireLight\.position\.set\(/, 'fire light moves');
});
