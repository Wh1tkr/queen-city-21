/* Queen City 21 — Skyship Deck.
 * The open teak deck of a brass-and-canvas airship above a sunset cloud sea.
 * World space only: it owns no cards, controls or game state. Every
 * disposable resource is registered through the renderer's keep() callback,
 * and every moving part is driven by the renderer's one room clock.
 * The table stands at the origin; the bow points to the dealer (-Z).
 */
(() => {
  'use strict';

  function build(THREE, options) {
    const {parent, keep, materials = {}, floorY = -5.5, roomTime, emits = m => m,
      phone = false} = options;
    const group = new THREE.Group();
    group.name = 'skyship-deck';
    parent.add(group);
    const motions = [];
    let seed = 90731;
    const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
    const geo = g => keep(g);
    const std = (values, physical = false) => keep(new (physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)(values));
    // Nothing on the open deck stands between the seat and the table, so
    // the renderer's rear-wall cutaway never applies here.
    const add = (mesh, to = group) => { mesh.userData.keepFloor = true; to.add(mesh); return mesh; };
    const mesh = (g, m, to = group) => add(new THREE.Mesh(geo(g), m), to);

    const finish = {
      teak: materials.teak || std({color:'#9a6a43', roughness:.62}),
      hull: materials.hull || std({color:'#3a2418', roughness:.55}),
      brass: materials.brass || std({color:'#c89b55', roughness:.28, metalness:.92}),
      darkBrass: std({color:'#7b5a2e', roughness:.42, metalness:.85}),
      canvas: materials.canvas || std({color:'#e6d6b8', roughness:.9}),
      rope: std({color:'#9b7a52', roughness:.95}),
      leather: materials.leather || std({color:'#5a2e1c', roughness:.6}),
      glass: std({color:'#2b3a44', roughness:.08, metalness:.1}, true),
      flame: emits(keep(new THREE.MeshBasicMaterial({color:'#ffd08a', toneMapped:false})), 1.4),
      window: emits(keep(new THREE.MeshBasicMaterial({color:'#ffc27a', toneMapped:false})), .55)
    };

    // ---- Hull and deck -------------------------------------------------
    // Half-beam along the keel: a long parallel midship, a fine entry at
    // the bow behind the dealer and a rounded counter at the stern.
    const BOW = -27, STERN = 30, BEAM = 24, MID0 = -3, MID1 = 16;
    // The bow bulwark opens to a low toe rail ahead of the table, so the
    // seated view looks through the brass railing onto the cloud sea.
    const wallH = z => z >= -9 ? 2.1 : z <= -15 ? .5 : .5 + 1.6 * (z + 15) / 6;
    const half = z => {
      if (z < MID0) return BEAM * Math.sqrt(Math.max(0, 1 - ((z - MID0) / (BOW - MID0)) ** 2)) ** 1.15;
      if (z > MID1) return BEAM * Math.sqrt(Math.max(0, 1 - ((z - MID1) / (STERN - MID1)) ** 2));
      return BEAM;
    };
    const outline = [];
    for (let i = 0; i <= 96; i++) {
      const z = STERN - (STERN - BOW) * i / 96;
      outline.push([half(z), z]);
    }
    const loop = outline.concat(outline.slice(1, -1).reverse().map(([x, z]) => [-x, z]));
    const shape = new THREE.Shape(loop.map(([x, z]) => new THREE.Vector2(x, -z)));
    const deckGeo = new THREE.ShapeGeometry(shape, 4);
    deckGeo.rotateX(-Math.PI / 2);
    // Deck UVs in metres: planks run fore and aft.
    {
      const p = deckGeo.attributes.position, uv = deckGeo.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i) / 6.6, p.getX(i) / 6.6);
    }
    const deck = mesh(deckGeo, finish.teak);
    deck.position.y = floorY; deck.receiveShadow = true; deck.name = 'skyship-planks';

    // Hull below the deck: each frame is a half-ellipse down to the keel.
    {
      const rings = 64, around = 18, depth = 15, v = [], uv = [], idx = [];
      for (let i = 0; i <= rings; i++) {
        const z = STERN - (STERN - BOW) * i / rings, w = Math.max(.01, half(z));
        const keel = depth * Math.pow(Math.max(.05, w / BEAM), .6);
        for (let j = 0; j <= around; j++) {
          const a = Math.PI * j / around, x = -Math.cos(a) * w * (1 + .02 * Math.sin(a));
          v.push(x, floorY - .15 - Math.sin(a) * keel, z);
          uv.push(z / 7, j / around * 5);
        }
      }
      for (let i = 0; i < rings; i++) for (let j = 0; j < around; j++) {
        const a = i * (around + 1) + j, b = a + around + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      const hull = mesh(g, finish.hull); hull.material.side = THREE.DoubleSide;
      hull.name = 'skyship-hull';
    }

    // Bulwark: a low planked wall following the deck edge, then brass rail.
    const ring = (inset, y) => loop.map(([x, z]) => {
      const s = Math.max(.01, Math.abs(x)) , k = Math.max(0, s - inset) / s;
      return new THREE.Vector3(x * k, y, z + (z < MID0 ? inset * .8 : z > MID1 ? -inset * .8 : 0));
    });
    {
      const outer = ring(0, 0), inner = ring(.55, 0), v = [], uv = [], idx = [];
      let run = 0;
      for (let i = 0; i < loop.length; i++) {
        if (i) run += outer[i].distanceTo(outer[i - 1]);
        const h = wallH(outer[i].z);
        for (const [p, y] of [[outer[i], 0], [outer[i], h], [inner[i], h], [inner[i], 0]]) {
          v.push(p.x, floorY + y, p.z); uv.push(run / 7, y / 7);
        }
      }
      for (let i = 0; i < loop.length; i++) {
        const a = i * 4, b = ((i + 1) % loop.length) * 4;
        for (let j = 0; j < 3; j++) idx.push(a + j, b + j, a + j + 1, a + j + 1, b + j, b + j + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      const wall = mesh(g, finish.hull); wall.material.side = THREE.DoubleSide; wall.castShadow = true;
    }
    // Brass rails on stanchions, with a teak capping on the bulwark.
    const railPath = (inset, y) => new THREE.CatmullRomCurve3(ring(inset, floorY + y), true, 'centripetal');
    {
      const cap = ring(.27, 0).map(p => p.setY(floorY + wallH(p.z) + .05));
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cap, true, 'centripetal'), 420, .32, 6, true), finish.teak);
    }
    mesh(new THREE.TubeGeometry(railPath(.27, 5.6), 420, .17, 10, true), finish.brass);
    mesh(new THREE.TubeGeometry(railPath(.27, 3.9), 420, .09, 8, true), finish.brass);
    {
      const posts = [], path = railPath(.27, 0), count = phone ? 64 : 92;
      for (let i = 0; i < count; i++) posts.push(path.getPointAt(i / count));
      const g = new THREE.CylinderGeometry(.13, .16, 3.5, 10);
      const inst = add(new THREE.InstancedMesh(geo(g), finish.brass, posts.length));
      const m = new THREE.Object3D();
      posts.forEach((p, i) => { m.position.set(p.x, floorY + 3.85, p.z); m.updateMatrix(); inst.setMatrixAt(i, m.matrix); });
      inst.castShadow = true;
      const knob = add(new THREE.InstancedMesh(geo(new THREE.SphereGeometry(.24, 12, 8)), finish.brass, posts.length));
      posts.forEach((p, i) => { m.position.set(p.x, floorY + 5.65, p.z); m.updateMatrix(); knob.setMatrixAt(i, m.matrix); });
    }

    // Bow stem, bowsprit and a scrolled brass figurehead behind the dealer.
    {
      const stem = new THREE.CatmullRomCurve3([[0, floorY - 13, BOW + 6], [0, floorY - 4, BOW + .5],
        [0, floorY + 2.5, BOW - .6], [0, floorY + 6.8, BOW - 2.6], [0, floorY + 8.6, BOW - 6.3],
        [0, floorY + 8.1, BOW - 8.6], [0, floorY + 6.9, BOW - 8.9]].map(p => new THREE.Vector3(...p)));
      const scroll = mesh(new THREE.TubeGeometry(stem, 80, .62, 12), finish.brass);
      const r = scroll.geometry.attributes.position, c = new THREE.Vector3(), q = new THREE.Vector3();
      for (let i = 0; i <= 80; i++) {
        const t = i / 80, s = .5 + .9 * Math.sin(Math.PI * Math.min(1, t * 1.15));
        stem.getPointAt(t, c);
        for (let j = 0; j <= 12; j++) {
          const k = i * 13 + j; q.fromBufferAttribute(r, k).sub(c).multiplyScalar(s).add(c); r.setXYZ(k, q.x, q.y, q.z);
        }
      }
      scroll.geometry.computeVertexNormals();
      for (const side of [-1, 1]) {
        const leaf = new THREE.CatmullRomCurve3([[0, floorY + 2.4, BOW + .3], [side * 1.6, floorY + 3.7, BOW - 1.1],
          [side * 2.1, floorY + 5.6, BOW - 1.6], [side * 1.1, floorY + 6.2, BOW - 2.3], [side * .7, floorY + 5.2, BOW - 2.1]]
          .map(p => new THREE.Vector3(...p)));
        mesh(new THREE.TubeGeometry(leaf, 40, .2, 8), finish.brass);
      }
      const sprit = mesh(new THREE.CylinderGeometry(.22, .42, 22, 12), finish.teak);
      sprit.rotation.x = Math.PI / 2 - .28; sprit.position.set(0, floorY + 6.6, BOW - 9);
      const tip = mesh(new THREE.SphereGeometry(.5, 16, 12), finish.brass);
      tip.position.set(0, floorY + 9.6, BOW - 19.6);
    }

    // ---- Envelope ------------------------------------------------------
    // The gas envelope fills the sky overhead: a long ribbed canvas spindle
    // with brass hoops and longitudinal battens. Its underside is closed so
    // a look straight up never meets empty sky.
    const ENV = {y: 49, z: 0, rx: 31, ry: 22, rz: 60};
    const envR = z => Math.pow(Math.max(0, 1 - z * z), .36) * (1 - .14 * z) / 1.02;
    {
      const g = new THREE.SphereGeometry(1, phone ? 48 : 72, phone ? 28 : 40);
      g.rotateX(Math.PI / 2); // Pole axis fore and aft, so the gores run along the length.
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        // Spindle profile: fuller amidships, fine at both ends.
        // Cigar profile: a full, blunt nose forward (-z) and a long fine tail.
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const r0 = Math.hypot(x, y), r = envR(z), k = r0 > 1e-6 ? r / r0 : 0;
        p.setXYZ(i, x * k * ENV.rx, y * k * ENV.ry, z * ENV.rz);
      }
      g.computeVertexNormals();
      const skin = finish.canvas.clone(); keep(skin);
      skin.side = THREE.DoubleSide;
      // Gore seams: darker lines along the length and laced panel edges.
      skin.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          {
            vec2 g = vec2(vUvGore.x * 28., vUvGore.y * 18.);
            float seam = 1. - smoothstep(.0, .045, abs(fract(g.x) - .5) - .45);
            float lace = 1. - smoothstep(.0, .03, abs(fract(g.y) - .5) - .47);
            diffuseColor.rgb *= 1. - .22 * seam - .1 * lace;
            diffuseColor.rgb *= .93 + .07 * sin(g.x * 6.2832 + .4);
          }
        `).replace('#include <common>', '#include <common>\nvarying vec2 vUvGore;');
        shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvUvGore = uv;')
          .replace('#include <common>', '#include <common>\nvarying vec2 vUvGore;');
      };
      skin.customProgramCacheKey = () => 'skyship-envelope-gores-v1';
      const env = mesh(g, skin);
      env.position.set(0, ENV.y, ENV.z); env.name = 'skyship-envelope';
      env.castShadow = false;
      // Brass hoops around the envelope.
      for (let k = -3; k <= 3; k++) {
        const zz = k / 4.4, r = envR(zz) * 1.003;
        const hoop = mesh(new THREE.TorusGeometry(1, .0075, 6, 96), finish.darkBrass);
        hoop.scale.set(ENV.rx * r, ENV.ry * r, 24);
        hoop.position.set(0, ENV.y, ENV.z + zz * ENV.rz);
      }
      // A keel walkway under the envelope ties it to the rigging.
      const keelBeam = mesh(new THREE.BoxGeometry(2.2, 1.1, 70), finish.teak);
      keelBeam.position.set(0, ENV.y - ENV.ry * envR(0) + .9, ENV.z - 4);
    }
    // Rigging: paired shrouds from the deck edge to the envelope girdle.
    {
      const lines = [], count = phone ? 9 : 13;
      for (let i = 0; i < count; i++) {
        const z = MID0 - 18 + (MID1 + 12 - (MID0 - 18)) * i / (count - 1);
        for (const side of [-1, 1]) {
          const w = half(z) - .3, zz = (z - ENV.z) / ENV.rz, r = envR(zz);
          const top = new THREE.Vector3(side * ENV.rx * r * .78, ENV.y - ENV.ry * r * .62, z);
          lines.push([new THREE.Vector3(side * w, floorY + 5.6, z), top]);
          lines.push([new THREE.Vector3(side * (w - .4), floorY + 5.6, z + 1.6), top]);
        }
      }
      const unit = geo(new THREE.CylinderGeometry(.055, .055, 1, 5));
      unit.translate(0, .5, 0);
      const inst = add(new THREE.InstancedMesh(unit, finish.rope, lines.length));
      const m = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
      lines.forEach(([a, b], i) => {
        d.subVectors(b, a); m.position.copy(a); m.quaternion.setFromUnitVectors(up, d.clone().normalize());
        m.scale.set(1, d.length(), 1); m.updateMatrix(); inst.setMatrixAt(i, m.matrix);
      });
      // Deadeyes where the shrouds meet the rail.
      const eyes = add(new THREE.InstancedMesh(geo(new THREE.SphereGeometry(.26, 8, 6)), finish.darkBrass, lines.length));
      lines.forEach(([a], i) => { m.position.copy(a); m.quaternion.identity(); m.scale.set(1, .7, 1); m.updateMatrix(); eyes.setMatrixAt(i, m.matrix); });
    }

    // ---- Propellers ----------------------------------------------------
    const propellers = [];
    for (const side of [-1, 1]) {
      const pod = new THREE.Group(); add(pod);
      pod.position.set(side * (BEAM + 9), floorY + 9.5, -6);
      const arm = new THREE.CatmullRomCurve3([[side * (BEAM - .4), floorY + 4.5, -2], [side * (BEAM + 3), floorY + 8.2, -4],
        [side * (BEAM + 8.6), floorY + 9.3, -5.6]].map(p => new THREE.Vector3(...p)));
      mesh(new THREE.TubeGeometry(arm, 24, .55, 10), finish.brass);
      const strut = new THREE.CatmullRomCurve3([[side * (BEAM - .4), floorY + 1, -9], [side * (BEAM + 4), floorY + 5.5, -7.5],
        [side * (BEAM + 8.6), floorY + 8.8, -6.6]].map(p => new THREE.Vector3(...p)));
      mesh(new THREE.TubeGeometry(strut, 24, .3, 8), finish.darkBrass);
      const body = new THREE.LatheGeometry([[0, -5.2], [1.1, -4.6], [1.75, -2.6], [1.9, 0], [1.7, 2.6], [1.05, 4.4], [.4, 5.4], [0, 5.6]]
        .map(([r, y]) => new THREE.Vector2(r, y)), 24);
      body.rotateX(Math.PI / 2);
      const nacelle = mesh(body, finish.darkBrass, pod); nacelle.castShadow = true;
      for (const zz of [-2.6, 0, 2.6]) {
        const band = mesh(new THREE.TorusGeometry(zz ? 1.78 : 1.93, .08, 6, 32), finish.brass, pod);
        band.position.z = zz;
      }
      const hub = new THREE.Group(); hub.position.z = -5.9; pod.add(hub);
      mesh(new THREE.SphereGeometry(.7, 16, 12), finish.brass, hub).scale.z = 1.6;
      const blade = new THREE.BoxGeometry(1.15, 6.4, .14, 1, 8, 1);
      {
        const p = blade.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const y = p.getY(i), t = (y + 3.2) / 6.4, width = .55 + .75 * Math.sin(Math.PI * Math.min(1, t * 1.1));
          const twist = .5 - .32 * t, x = p.getX(i) * width, z = p.getZ(i);
          p.setXYZ(i, x * Math.cos(twist) - z * Math.sin(twist), y + 3.2, x * Math.sin(twist) + z * Math.cos(twist));
        }
        blade.computeVertexNormals();
      }
      const bladeGeo = geo(blade);
      for (let k = 0; k < 4; k++) {
        const b = add(new THREE.Mesh(bladeGeo, finish.brass), hub);
        b.rotation.z = k * Math.PI / 2;
      }
      // Faint motion blur disc: the eye reads a spinning airscrew as a haze.
      const disc = keep(new THREE.MeshBasicMaterial({color:'#e8c98d', transparent:true, opacity:.1, depthWrite:false,
        side:THREE.DoubleSide, toneMapped:false}));
      mesh(new THREE.CircleGeometry(6.6, 48), disc, hub).position.z = -.05;
      propellers.push({hub, side});
    }
    motions.push(t => { for (const {hub, side} of propellers) hub.rotation.z = side * t * 5.1; });

    // ---- Lanterns -------------------------------------------------------
    const lanterns = [];
    for (const [x, z] of [[-17.5, -11], [17.5, -11], [-21, 9], [21, 9]]) {
      const post = mesh(new THREE.CylinderGeometry(.22, .3, 9, 10), finish.brass);
      post.position.set(x, floorY + 4.5, z);
      const arm = mesh(new THREE.BoxGeometry(Math.abs(x) > 19 ? 2.2 : 1.8, .22, .22), finish.brass);
      arm.position.set(x - Math.sign(x) * .9, floorY + 9, z);
      const lamp = new THREE.Group(); lamp.position.set(x - Math.sign(x) * 1.7, floorY + 8.9, z); add(lamp);
      const cage = mesh(new THREE.CylinderGeometry(.55, .62, 1.6, 8, 1, true), finish.glass, lamp);
      cage.position.y = -1.3;
      mesh(new THREE.ConeGeometry(.78, .7, 8), finish.brass, lamp).position.y = -.25;
      mesh(new THREE.CylinderGeometry(.66, .55, .25, 8), finish.brass, lamp).position.y = -2.2;
      const flame = mesh(new THREE.SphereGeometry(.3, 10, 8), finish.flame, lamp);
      flame.position.y = -1.35; flame.scale.set(.8, 1.5, .8);
      for (let k = 0; k < 4; k++) {
        const bar = mesh(new THREE.BoxGeometry(.06, 1.6, .06), finish.brass, lamp);
        bar.position.set(.6 * Math.cos(k * Math.PI / 2 + .4), -1.3, .6 * Math.sin(k * Math.PI / 2 + .4));
      }
      lanterns.push({lamp, flame, phase: random() * 6.28});
    }
    motions.push(t => {
      for (const {lamp, flame, phase} of lanterns) {
        lamp.rotation.z = .045 * Math.sin(.9 * t + phase) + .02 * Math.sin(2.1 * t + phase);
        lamp.rotation.x = .03 * Math.sin(.7 * t + phase * 1.3);
        flame.scale.y = 1.5 + .18 * Math.sin(11 * t + phase) + .1 * Math.sin(17 * t + phase);
      }
    });

    // ---- Wheelhouse, wheel and bell at the stern ------------------------
    {
      const house = new THREE.Group(); house.position.set(0, floorY, 24); add(house);
      const walls = mesh(new THREE.BoxGeometry(22, 8.5, 8), finish.hull, house); walls.position.y = 4.25; walls.castShadow = true;
      const roof = mesh(new THREE.BoxGeometry(24, .6, 10), finish.teak, house); roof.position.y = 8.8;
      for (let i = -3; i <= 3; i++) {
        const pane = mesh(new THREE.PlaneGeometry(2.1, 3), finish.window, house);
        pane.position.set(i * 2.9, 5, -4.02); pane.rotation.y = Math.PI;
        const frame = mesh(new THREE.BoxGeometry(2.5, 3.4, .2), finish.brass, house);
        frame.position.set(i * 2.9, 5, -3.95); frame.scale.set(1, 1, .4);
      }
      const wheel = new THREE.Group(); wheel.position.set(0, 6.2, -6.6); house.add(wheel);
      mesh(new THREE.TorusGeometry(2.4, .16, 8, 40), finish.teak, wheel);
      mesh(new THREE.CylinderGeometry(.35, .35, .7, 16), finish.brass, wheel).rotation.x = Math.PI / 2;
      for (let k = 0; k < 8; k++) {
        const spoke = mesh(new THREE.CylinderGeometry(.08, .1, 6.2, 6), finish.teak, wheel);
        spoke.rotation.z = k * Math.PI / 4;
      }
      const pedestal = mesh(new THREE.BoxGeometry(1.2, 6, 1.2), finish.hull, house); pedestal.position.set(0, 3, -6.2);
      motions.push(t => { wheel.rotation.z = .12 * Math.sin(.23 * t) + .05 * Math.sin(.61 * t); });
      const bell = mesh(new THREE.LatheGeometry([[0, 0], [.55, .05], [.72, -.9], [.95, -1.6], [1.1, -1.75], [0, -1.75]]
        .map(([r, y]) => new THREE.Vector2(r, y)), 20), finish.brass, house);
      bell.position.set(9, 8.4, -6.5);
      const bellPost = mesh(new THREE.BoxGeometry(.35, 8.6, .35), finish.teak, house); bellPost.position.set(9, 4.3, -6.5);
    }

    // ---- Pennants -------------------------------------------------------
    // Bunting from the bowsprit up to the envelope's nose, and from each
    // forward shroud. Each flag flutters from its luff in the head wind.
    {
      const runs = [
        [new THREE.Vector3(0, floorY + 9.6, BOW - 19.6), new THREE.Vector3(0, ENV.y - 6, ENV.z - ENV.rz * .92)],
        [new THREE.Vector3(-half(MID0 - 18) + .6, floorY + 5.6, MID0 - 18), new THREE.Vector3(-8, ENV.y - ENV.ry * .9, -34)],
        [new THREE.Vector3(half(MID0 - 18) - .6, floorY + 5.6, MID0 - 18), new THREE.Vector3(8, ENV.y - ENV.ry * .9, -34)]
      ];
      const colors = ['#b3262d', '#24508f', '#d6a73a', '#2f7a4f', '#efe4cf'].map(c => new THREE.Color(c));
      const v = [], col = [], luff = [], ph = [], cord = [];
      runs.forEach(([a, b], r) => {
        const n = r ? 9 : 14;
        cord.push(a, b);
        for (let i = 0; i < n; i++) {
          const t = (i + .5) / n, p = a.clone().lerp(b, t);
          p.y -= Math.sin(Math.PI * t) * (r ? 1.6 : 2.8);
          const size = r ? 1.5 : 1.9, c = colors[(i + r) % colors.length], phase = random() * 6.28;
          // Triangle: hoist edge on the line, tip trailing aft (+Z).
          const pts = [[0, 0, 0], [0, -size * 1.05, 0], [0, -size * .5, size * 1.7]];
          for (const [x, y, z] of pts) { v.push(p.x + x, p.y + y, p.z + z); col.push(c.r, c.g, c.b); luff.push(z / (size * 1.7)); ph.push(phase); }
        }
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('luff', new THREE.Float32BufferAttribute(luff, 1));
      g.setAttribute('phase', new THREE.Float32BufferAttribute(ph, 1));
      g.computeVertexNormals();
      const cloth = std({vertexColors:true, roughness:.85, side:THREE.DoubleSide});
      cloth.onBeforeCompile = shader => {
        shader.uniforms.roomTime = roomTime;
        shader.vertexShader = 'uniform float roomTime;\nattribute float luff;\nattribute float phase;\n' +
          shader.vertexShader.replace('#include <begin_vertex>', `
            #include <begin_vertex>
            float w = sin(roomTime * 7.3 + phase + luff * 4.) + .45 * sin(roomTime * 12.1 + phase * 2.);
            transformed.x += luff * .55 * w;
            transformed.y += luff * .18 * sin(roomTime * 5.7 + phase);
          `);
      };
      cloth.customProgramCacheKey = () => 'skyship-pennant-v1';
      mesh(g, cloth).name = 'skyship-pennants';
      const lineGeo = new THREE.BufferGeometry().setFromPoints(cord);
      add(new THREE.LineSegments(geo(lineGeo), keep(new THREE.LineBasicMaterial({color:'#6e5a43'}))));
    }

    // ---- Cloud banks ----------------------------------------------------
    // Painted once into a few canvases: soft cumulus lit gold from the
    // sun's side, cool in the shade. They stream aft past the hull while
    // the distant panorama stays put, so the ship reads as under way.
    const cloudMaps = [];
    for (let k = 0; k < 3; k++) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 256;
      const x = c.getContext('2d');
      const puffs = 26 + k * 6;
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < puffs; i++) {
        const u = .12 + .76 * random(), hump = Math.sin(Math.PI * (u - .12) / .76);
        const r = (22 + 46 * random()) * (.55 + .6 * hump);
        const cx = u * 512, cy = 200 - hump * (60 + 50 * random()) + 22 * random();
        const g = x.createRadialGradient(cx - r * .25, cy - r * .35, r * .1, cx, cy, r);
        if (pass === 0) { g.addColorStop(0, 'rgba(120,128,150,.95)'); g.addColorStop(1, 'rgba(120,128,150,0)'); }
        else { g.addColorStop(0, 'rgba(255,226,180,.85)'); g.addColorStop(.55, 'rgba(236,196,160,.45)'); g.addColorStop(1, 'rgba(236,196,160,0)'); }
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy - (pass ? r * .22 : 0), r, 0, 6.2832); x.fill();
      }
      const fade = x.createLinearGradient(0, 0, 0, 256);
      fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(.82, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
      x.globalCompositeOperation = 'destination-in'; x.fillStyle = fade; x.fillRect(0, 0, 512, 256);
      const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace;
      cloudMaps.push(t);
    }
    const clouds = [], cloudGroup = new THREE.Group(); add(cloudGroup);
    const cloudGeo = geo(new THREE.PlaneGeometry(1, .5));
    const cloudMats = cloudMaps.map(map => keep(new THREE.MeshBasicMaterial({map, transparent:true, depthWrite:false,
      fog:false, toneMapped:false, opacity:.9, color:'#f4e8dc'})));
    const SPAN = 220, cloudCount = phone ? 10 : 18;
    for (let i = 0; i < cloudCount; i++) {
      const side = i % 2 ? 1 : -1, sprite = add(new THREE.Mesh(cloudGeo, cloudMats[i % 3]), cloudGroup);
      const x = side * (44 + 40 * random()), y = floorY - 16 - 22 * random(), w = 38 + 40 * random();
      sprite.scale.set(w, w, 1); sprite.renderOrder = -20;
      clouds.push({sprite, x, y, z0: random() * SPAN, speed: 3.2 + 2.4 * random()});
    }
    const camera = new THREE.Vector3();
    motions.push(t => {
      for (const c of clouds) {
        const z = ((c.z0 + t * c.speed) % SPAN) - SPAN * .62;
        c.sprite.position.set(c.x, c.y, z);
        const edge = Math.min(1, (SPAN * .38 - z) / 30, (z + SPAN * .62) / 30);
        c.sprite.material.opacity = .9;
        c.sprite.visible = edge > 0;
        c.sprite.scale.y = c.sprite.scale.x * (.5 * Math.max(0, Math.min(1, edge)) + .5 * (edge > 0));
        // Face the seat around the vertical axis only.
        c.sprite.rotation.y = Math.atan2(camera.x - c.x, camera.z - z);
      }
    });

    // ---- Birds ----------------------------------------------------------
    // A small flock crosses ahead of the bow every so often, wings beating
    // in the vertex shader so each bird costs one instance.
    {
      const n = phone ? 7 : 11;
      const bird = new THREE.BufferGeometry();
      const v = [0, 0, .5, 0, 0, -.6, -1.6, .1, .1, 0, 0, .5, 0, 0, -.6, 1.6, .1, .1];
      const wing = [0, 0, 1, 0, 0, 1];
      bird.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      bird.setAttribute('wing', new THREE.Float32BufferAttribute(wing, 1));
      bird.computeVertexNormals();
      const mat = keep(new THREE.MeshBasicMaterial({color:'#3b2f2b', side:THREE.DoubleSide, fog:false}));
      mat.onBeforeCompile = shader => {
        shader.uniforms.roomTime = roomTime;
        shader.vertexShader = 'uniform float roomTime;\nattribute float wing;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          float beat = roomTime * 9. + float(gl_InstanceID) * 1.7;
          transformed.y += wing * 1.1 * sin(beat);
          transformed.x *= 1. - wing * .25 * (.5 + .5 * cos(beat));
        `);
      };
      mat.customProgramCacheKey = () => 'skyship-bird-v1';
      const flock = add(new THREE.InstancedMesh(geo(bird), mat, n));
      flock.frustumCulled = false; flock.name = 'skyship-birds';
      const offsets = Array.from({length:n}, (_, i) => [(i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2.4, (random() - .5) * 2, Math.ceil(i / 2) * 2.2]);
      const m = new THREE.Object3D();
      motions.push(t => {
        const cycle = 46, k = t % cycle, pass = Math.floor(t / cycle);
        const run = k / 16;
        flock.visible = run < 1;
        if (!flock.visible) return;
        const dir = pass % 2 ? 1 : -1, x = dir * (-90 + 180 * run), z = -70 + 10 * Math.sin(pass * 2.3);
        const y = floorY + 12 + 6 * Math.sin(run * 3.1 + pass);
        offsets.forEach(([ox, oy, oz], i) => {
          m.position.set(x - dir * oz, y + oy + .4 * Math.sin(t * 1.3 + i), z + ox);
          m.rotation.set(0, dir > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
          m.scale.setScalar(1.4); m.updateMatrix(); flock.setMatrixAt(i, m.matrix);
        });
        flock.instanceMatrix.needsUpdate = true;
      });
    }

    // ---- A distant airship ---------------------------------------------
    {
      const far = new THREE.Group(); add(far);
      const hullMat = std({color:'#c9b28e', roughness:.8});
      const env = mesh(new THREE.SphereGeometry(1, 24, 12), hullMat, far); env.scale.set(2.2, 2.2, 7);
      const gondola = mesh(new THREE.BoxGeometry(1, .7, 3), std({color:'#4a3020', roughness:.7}), far); gondola.position.y = -2.6;
      far.scale.setScalar(1.6);
      motions.push(t => {
        const cycle = 140, run = (t + 60) % cycle / cycle;
        far.position.set(-95 + 190 * run, floorY + 6 + 3 * Math.sin(run * 6.28), -86);
        far.rotation.y = Math.PI / 2 + .06 * Math.sin(t * .2);
      });
    }

    function update(cameraPosition) { camera.copy(cameraPosition); }
    // Place every moving piece once now. The Tables & Worlds preview holds
    // still and never advances the clock, so clouds, birds and the distant
    // airship would otherwise sit at the origin, on top of the table.
    for (const step of motions) step(0);
    return {group, motions, update, clouds:cloudGroup,
      lightAnchors: lanterns.map(({lamp}) => lamp.position.clone().add(new THREE.Vector3(0, -1.3, 0))),
      bounds:{min:[-BEAM - 16, floorY - 15, BOW - 20], max:[BEAM + 16, ENV.y + ENV.ry, STERN]}};
  }

  window.QC21Skyship = {build, version:'1.0.0'};
})();
