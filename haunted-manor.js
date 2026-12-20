/* Queen City 21 — Haunted Manor.
 * A candlelit Victorian parlour during a thunderstorm. Lightning breaks
 * through a tall gothic window, rain runs down the glass, the curtains
 * stir with no draught, the portraits' eyes follow the player and ghosts
 * cross the hall, the garden and the room itself.
 * World space only: it owns no cards, controls or game state. Every
 * disposable resource is registered through the renderer's keep() callback,
 * and every moving part is driven by the renderer's one room clock.
 * The table stands at the origin; the window is behind the dealer (-Z).
 */
(() => {
  'use strict';

  // Eye centres (UV, v up), iris and lid-opening radii of the three
  // portraits, measured on the 768x1024 images in img/worlds.
  const EYES = {
    lady: [[.4079, .6181], [.5921, .6215]],
    gentleman: [[.4328, .7293], [.5930, .7279]],
    child: [[.4273, .6547], [.6151, .6602]]
  };
  const IRIS = [.0212, .0159], OPEN = [.046, .0145];

  function build(THREE, options) {
    const {parent, keep, materials = {}, floorY = -5.5, roomTime, emits = m => m,
      load, phone = false, onStrike = () => {}} = options;
    const group = new THREE.Group();
    group.name = 'haunted-manor';
    parent.add(group);
    const motions = [];
    let seed = 40213;
    const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
    const geo = g => keep(g);
    const std = values => keep(new THREE.MeshStandardMaterial(values));
    const basic = values => keep(new THREE.MeshBasicMaterial(values));
    const add = (m, to = group) => { to.add(m); return m; };
    const mesh = (g, m, to = group) => add(new THREE.Mesh(geo(g), m), to);
    const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
    const tex = (c, repeat, srgb = true) => {
      const t = keep(new THREE.CanvasTexture(c));
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
      if (repeat) t.repeat.set(...repeat);
      return t;
    };
    const image = path => load ? load(path) : null;
    // A slow, shared "storm" signal for the lightning, set in the strike motion.
    const flash = {value: 0};
    const time = roomTime || {value: 0};

    const ROOM = {back: -16, side: 17, front: 18, ceil: 14.5};
    const WIN = {x: 0, w: 8.4, sill: -3.3, spring: 5.6, apex: 10.6};
    const DOOR = {x: 12.2, w: 3.3, top: 3.4, spring: 1.75};

    const finish = {
      mahogany: materials.mahogany || std({color: '#3a1a10', roughness: .5}),
      darkWood: materials.darkWood || std({color: '#22120b', roughness: .6}),
      stone: materials.stone || std({color: '#8d877c', roughness: .78}),
      velvet: materials.velvet || std({color: '#4a0b14', roughness: .92}),
      brass: std({color: '#a8803f', roughness: .36, metalness: .85}),
      gilt: std({color: '#9a7434', roughness: .42, metalness: .8}),
      tarnish: std({color: '#5b4a33', roughness: .55, metalness: .7}),
      wax: std({color: '#efe4cc', roughness: .6, emissive: '#3a2410', emissiveIntensity: .35}),
      lacquer: std({color: '#07070a', roughness: .16, metalness: .05}),
      ivory: std({color: '#e7ddc6', roughness: .4}),
      plaster: std({color: '#2a2224', roughness: .95}),
      flame: emits(basic({color: '#ffd59a', toneMapped: false}), 1.4)
    };

    // ---- Wallpaper ------------------------------------------------------
    // Oxblood damask: a mirrored flourish printed in a slightly glossier
    // ink, aged with damp streaks and darkening toward the ceiling.
    const paper = (() => {
      const [c, x] = canvas(512, 1024);
      x.fillStyle = '#3c0f16'; x.fillRect(0, 0, 512, 1024);
      const motif = (cx, cy, s) => {
        x.save(); x.translate(cx, cy); x.scale(s, s);
        for (const side of [-1, 1]) {
          x.save(); x.scale(side, 1);
          x.beginPath(); x.moveTo(0, -120);
          x.bezierCurveTo(40, -100, 70, -60, 40, -20); x.bezierCurveTo(90, -40, 110, 10, 70, 40);
          x.bezierCurveTo(100, 70, 60, 120, 20, 100); x.bezierCurveTo(30, 130, 10, 150, 0, 160);
          x.lineTo(0, -120); x.fill();
          x.beginPath(); x.arc(46, 6, 10, 0, 6.283); x.fill();
          x.beginPath(); x.moveTo(8, -150); x.quadraticCurveTo(34, -170, 22, -196); x.quadraticCurveTo(4, -176, 8, -150); x.fill();
          x.restore();
        }
        x.restore();
      };
      x.fillStyle = '#2a070c';
      for (const [cx, cy] of [[128, 256], [384, 768], [384, -256], [128, 1280], [-128, 768], [640, 256]]) motif(cx, cy, .95);
      x.fillStyle = '#5a1a22';
      for (const [cx, cy] of [[128, 256], [384, 768], [384, -256], [128, 1280], [-128, 768], [640, 256]]) motif(cx, cy, .55);
      x.globalCompositeOperation = 'multiply';
      for (let i = 0; i < 26; i++) {
        const px = random() * 512, w = 6 + random() * 40, g = x.createLinearGradient(0, 0, 0, 1024);
        g.addColorStop(0, '#ffffff'); g.addColorStop(.2 + random() * .5, '#c9b9b3'); g.addColorStop(1, '#ffffff');
        x.fillStyle = g; x.globalAlpha = .25; x.fillRect(px, 0, w, 1024);
      }
      x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 9000; i++) { x.fillStyle = random() < .5 ? '#0000000d' : '#ffe0c008'; x.fillRect(random() * 512, random() * 1024, 2, 2); }
      return tex(c, [1, 1]);
    })();
    const wallMat = std({color: '#e0bcb2', map: paper, roughness: .86, bumpMap: paper, bumpScale: .004});
    wallMat.onBeforeCompile = shader => {
      // Grime pools near the ceiling and fades behind the dado.
      shader.vertexShader = 'varying float manorH;\n' + shader.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nmanorH=(modelMatrix*vec4(transformed,1.)).y;');
      shader.fragmentShader = 'varying float manorH;\n' + shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=mix(1.,.45,smoothstep(6.,14.5,manorH));');
    };
    wallMat.customProgramCacheKey = () => 'manor-wallpaper-v1';

    // ---- Walls ---------------------------------------------------------
    const arch = (shape, cx, w, bottom, spring, apex, reverse = false) => {
      // Pointed (equilateral-ish) gothic arch, traced as one closed path.
      const l = cx - w / 2, r = cx + w / 2, pts = [];
      pts.push([l, bottom], [r, bottom], [r, spring]);
      for (let i = 1; i <= 12; i++) { const t = i / 12; pts.push([r - (w / 2) * Math.sin(t * Math.PI / 2) ** .8, spring + (apex - spring) * Math.sin(t * Math.PI / 2)]); }
      for (let i = 11; i >= 0; i--) { const t = i / 12; pts.push([l + (w / 2) * Math.sin(t * Math.PI / 2) ** .8, spring + (apex - spring) * Math.sin(t * Math.PI / 2)]); }
      const list = reverse ? pts.reverse() : pts;
      shape.moveTo(...list[0]); for (const p of list.slice(1)) shape.lineTo(...p); shape.closePath();
      return shape;
    };
    const wallPiece = (width, holes, mat, uvScale = [1 / 4.2, 1 / 8.4]) => {
      const s = new THREE.Shape();
      s.moveTo(-width / 2, floorY); s.lineTo(width / 2, floorY); s.lineTo(width / 2, ROOM.ceil); s.lineTo(-width / 2, ROOM.ceil); s.closePath();
      for (const h of holes) s.holes.push(h);
      const g = new THREE.ShapeGeometry(s, 24), uv = g.attributes.uv, p = g.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * uvScale[0], p.getY(i) * uvScale[1]);
      return mesh(g, mat);
    };
    // Back wall: the window opening and the hall doorway.
    const winHole = arch(new THREE.Path(), WIN.x, WIN.w, WIN.sill, WIN.spring, WIN.apex);
    const doorHole = arch(new THREE.Path(), DOOR.x, DOOR.w, floorY, DOOR.top, DOOR.top + 1.9);
    const back = wallPiece(ROOM.side * 2, [winHole, doorHole], wallMat);
    back.position.z = ROOM.back;
    for (const side of [-1, 1]) {
      const w = wallPiece(ROOM.front - ROOM.back, [], wallMat);
      w.rotation.y = -side * Math.PI / 2; w.position.set(side * ROOM.side, 0, (ROOM.front + ROOM.back) / 2);
    }
    const front = wallPiece(ROOM.side * 2, [], wallMat); front.rotation.y = Math.PI; front.position.z = ROOM.front;
    // Ceiling: dark plaster with deep coffers.
    const ceiling = mesh(new THREE.PlaneGeometry(ROOM.side * 2, ROOM.front - ROOM.back), finish.plaster);
    ceiling.rotation.x = Math.PI / 2; ceiling.position.set(0, ROOM.ceil, (ROOM.front + ROOM.back) / 2);

    // Wall runs used for the dado, picture rail and cornice. Each run is a
    // straight length of wall [x0,z0]->[x1,z1] with the room on its +normal.
    const runs = [
      [[-ROOM.side, ROOM.back], [WIN.x - WIN.w / 2 - .9, ROOM.back]],
      [[WIN.x + WIN.w / 2 + .9, ROOM.back], [DOOR.x - DOOR.w / 2 - .5, ROOM.back]],
      [[DOOR.x + DOOR.w / 2 + .5, ROOM.back], [ROOM.side, ROOM.back]],
      [[ROOM.side, ROOM.back], [ROOM.side, ROOM.front]],
      [[-ROOM.side, ROOM.front], [-ROOM.side, ROOM.back]]
    ];
    const strip = (run, y, h, d, mat, inset = 0) => {
      const [[x0, z0], [x1, z1]] = run, len = Math.hypot(x1 - x0, z1 - z0);
      const m = mesh(new THREE.BoxGeometry(len, h, d), mat);
      const nx = (z1 - z0) / len, nz = -(x1 - x0) / len; // inward normal for this winding
      m.position.set((x0 + x1) / 2 + nx * (d / 2 + inset), y, (z0 + z1) / 2 + nz * (d / 2 + inset));
      m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
      return m;
    };
    const DADO = -1.7;
    for (const run of runs) {
      strip(run, (floorY + DADO) / 2, DADO - floorY, .16, finish.mahogany);
      strip(run, DADO + .08, .22, .3, finish.darkWood);
      strip(run, floorY + .3, .6, .26, finish.darkWood);
      strip(run, 9.2, .12, .14, finish.gilt);
      strip(run, ROOM.ceil - .45, .9, .5, finish.darkWood);
      strip(run, ROOM.ceil - 1.0, .22, .7, finish.gilt);
      // Raised fielded panels along the dado.
      const [[x0, z0], [x1, z1]] = run, len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2.3));
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n, px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
        const p = mesh(new THREE.BoxGeometry(len / n - .45, 2.2, .1), finish.darkWood);
        const nx = (z1 - z0) / len, nz = -(x1 - x0) / len;
        p.position.set(px + nx * .2, (floorY + DADO) / 2 + .1, pz + nz * .2); p.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
      }
    }
    // Coffered ceiling beams.
    for (let i = -3; i <= 3; i++) {
      const b = mesh(new THREE.BoxGeometry(.5, .6, ROOM.front - ROOM.back), finish.darkWood);
      b.position.set(i * 4.9, ROOM.ceil - .3, (ROOM.front + ROOM.back) / 2);
    }
    for (let k = 0; k < 7; k++) {
      const b = mesh(new THREE.BoxGeometry(ROOM.side * 2, .6, .5), finish.darkWood);
      b.position.set(0, ROOM.ceil - .3, ROOM.back + 2 + k * 5);
    }

    // ---- The storm outside ---------------------------------------------
    const outside = new THREE.Group(); outside.name = 'manor-garden'; add(outside);
    const garden = image('img/worlds/manor-garden.webp');
    const gardenMat = basic({map: garden, fog: false, color: '#ffffff'});
    gardenMat.onBeforeCompile = shader => {
      shader.uniforms.stormFlash = flash; shader.uniforms.roomTime = time;
      shader.fragmentShader = 'uniform float stormFlash,roomTime;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        {
          // Moonlit night, lifted and cooled by each lightning flash; the
          // sky (upper half) catches more of the flash than the garden.
          float sky = smoothstep(.42, .7, vMapUv.y);
          vec3 base = diffuseColor.rgb * .9;
          vec3 lit = diffuseColor.rgb * (1.4 + 1.6 * sky) + vec3(.06, .08, .14) * sky;
          diffuseColor.rgb = mix(base, lit, clamp(stormFlash, 0., 1.));
          // Drifting ground mist across the lower third.
          float mist = smoothstep(.12, .36, vMapUv.y) * (1. - smoothstep(.36, .5, vMapUv.y));
          float n = sin(vMapUv.x * 23. + roomTime * .21) * sin(vMapUv.x * 7.3 - roomTime * .13 + vMapUv.y * 30.);
          diffuseColor.rgb += vec3(.08, .09, .11) * mist * (.5 + .5 * n);
        }
      `);
    };
    gardenMat.customProgramCacheKey = () => 'manor-garden-v1';
    const GW = 92, GH = 46;
    const gardenPlane = mesh(new THREE.PlaneGeometry(GW, GH), gardenMat, outside);
    gardenPlane.position.set(0, 3.2, -46);
    // A dark sill-level bank so the view never shows a gap below the plane.
    mesh(new THREE.PlaneGeometry(GW, 30), basic({color: '#06080b', fog: false}), outside).position.set(0, -20, -46);

    // Lightning bolt: a branching stroke drawn once, re-placed per strike.
    const bolt = (() => {
      const [c, x] = canvas(256, 1024);
      const stroke = (px, py, angle, len, width, depth) => {
        let cx = px, cy = py;
        for (let i = 0; i < 14 && cy < 1024; i++) {
          const nx = cx + Math.sin(angle + (random() - .5) * 1.1) * len / 14 * 3.2, ny = cy + len / 14;
          for (const [w, col] of [[width * 6, '#4060ff22'], [width * 2.5, '#a0b8ff66'], [width, '#ffffff']]) {
            x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, cy); x.lineTo(nx, ny); x.stroke();
          }
          if (depth < 2 && random() < .22) stroke(nx, ny, angle + (random() < .5 ? -1 : 1) * (.5 + random() * .6), len * .5, width * .6, depth + 1);
          cx = nx; cy = ny;
        }
      };
      stroke(128, 0, 0, 1024, 3.2, 0);
      const m = basic({map: tex(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, opacity: 0});
      const b = mesh(new THREE.PlaneGeometry(4.5, 18), m, outside); b.position.set(-8, 11, -45);
      return b;
    })();

    // Falling rain between the glass and the garden.
    const rainMat = keep(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: {roomTime: time, stormFlash: flash},
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float roomTime,stormFlash;varying vec2 vUv;
        float h(float n){return fract(sin(n)*43758.5453);}
        void main(){
          float a=0.;
          for(int l=0;l<3;l++){
            float fl=float(l),cols=90.+fl*70.;
            vec2 p=vec2(vUv.x*cols+vUv.y*(2.+fl),vUv.y*(5.+fl*2.)+roomTime*(2.6+fl*.8));
            float id=floor(p.x),r=h(id*1.7+fl*9.);
            float y=fract(p.y+r*7.);
            float streak=smoothstep(.0,.06,y)*(1.-smoothstep(.06,.35,y));
            a+=streak*smoothstep(.5,.45,abs(fract(p.x)-.5)*2.-.4)*(.2+.25*r);
          }
          gl_FragColor=vec4(vec3(.62,.7,.85)*(1.+3.*stormFlash),a*.18);
        }`
    }));
    mesh(new THREE.PlaneGeometry(26, 24), rainMat, outside).position.set(0, 3, -24);

    // ---- The window -----------------------------------------------------
    // Stone surround, three lancets under tracery, leaded glass with rain
    // running down it and a deep sill.
    const surround = new THREE.Shape(); arch(surround, WIN.x, WIN.w + 1.4, WIN.sill - .5, WIN.spring, WIN.apex + .85);
    surround.holes.push(arch(new THREE.Path(), WIN.x, WIN.w, WIN.sill, WIN.spring, WIN.apex, true));
    const sg = new THREE.ExtrudeGeometry(surround, {depth: 1.1, bevelEnabled: true, bevelThickness: .08, bevelSize: .08, bevelSegments: 2, curveSegments: 4});
    mesh(sg, finish.stone).position.z = ROOM.back - .55;
    const sill = mesh(new THREE.BoxGeometry(WIN.w + 1.6, .32, 1.6), finish.stone); sill.position.set(WIN.x, WIN.sill - .3, ROOM.back + .3);
    // Mullions and transom.
    for (const dx of [-WIN.w / 6, WIN.w / 6]) {
      const m = mesh(new THREE.BoxGeometry(.32, WIN.spring - WIN.sill + 1.2, .55), finish.stone); m.position.set(WIN.x + dx, (WIN.sill + WIN.spring + 1.2) / 2, ROOM.back - .3);
    }
    const transom = mesh(new THREE.BoxGeometry(WIN.w, .28, .5), finish.stone); transom.position.set(WIN.x, 1.4, ROOM.back - .3);
    // Tracery: three small pointed arches and a roundel in the head.
    for (const dx of [-WIN.w / 3, 0, WIN.w / 3]) {
      const t = new THREE.Shape(); arch(t, WIN.x + dx, WIN.w / 3 + .02, WIN.spring + .4, WIN.spring + .55, WIN.spring + 2.2);
      t.holes.push(arch(new THREE.Path(), WIN.x + dx, WIN.w / 3 - .34, WIN.spring + .4, WIN.spring + .55, WIN.spring + 1.95, true));
      mesh(new THREE.ExtrudeGeometry(t, {depth: .4, bevelEnabled: false}), finish.stone).position.z = ROOM.back - .5;
    }
    const roundel = mesh(new THREE.TorusGeometry(1.05, .14, 8, 40), finish.stone); roundel.position.set(WIN.x, WIN.spring + 3.2, ROOM.back - .3);
    for (let i = 0; i < 4; i++) {
      const f = mesh(new THREE.TorusGeometry(.44, .09, 6, 24), finish.stone);
      f.position.set(WIN.x + Math.cos(i * Math.PI / 2) * .5, WIN.spring + 3.2 + Math.sin(i * Math.PI / 2) * .5, ROOM.back - .3);
    }
    // Leaded glass: lead cames as a diamond lattice, rain on the panes, and
    // a faint reflection of the candles until lightning blows it out.
    const glassMat = keep(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: {roomTime: time, stormFlash: flash},
      vertexShader: 'varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float roomTime,stormFlash;varying vec2 vUv;varying vec3 vP;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        void main(){
          vec2 p=vP.xy;
          // Diamond leading.
          vec2 d=vec2(p.x*1.6+p.y*.95,p.x*1.6-p.y*.95);
          vec2 f=abs(fract(d)-.5);
          float lead=1.-smoothstep(.0,.022,min(.5-f.x,.5-f.y));
          // Static beads on the glass.
          vec2 g=p*vec2(5.,4.);vec2 id=floor(g);vec2 q=fract(g)-.5;
          float r=h(id);
          float bead=smoothstep(.12,.0,length(q-vec2(r-.5,fract(r*7.)-.5)*.5))*step(.55,r);
          // Running drops: each column has a drop sliding down with a trail.
          vec2 c=vec2(p.x*3.2,p.y*.9);float col=floor(c.x),rc=h(vec2(col,3.));
          float y=fract(c.y*.35+roomTime*(.08+.12*rc)+rc*9.);
          float x=abs(fract(c.x)-.5-.25*sin(c.y*4.+rc*6.)*.3);
          float drop=smoothstep(.09,.0,x)*smoothstep(.0,.02,1.-y)*(1.-smoothstep(.02,.07,1.-y));
          float trail=smoothstep(.04,.0,x)*smoothstep(.0,.5,1.-y)*.35*step(.4,rc);
          float wet=bead+drop+trail;
          vec3 glass=vec3(.18,.22,.3)*(.25+wet)+vec3(.55,.65,.9)*wet*stormFlash*1.5;
          float a=.06+.35*wet+.12*stormFlash;
          vec3 colr=mix(glass,vec3(.05,.045,.04),lead);
          gl_FragColor=vec4(colr,max(a,lead*.95));
        }`
    }));
    const paneShape = arch(new THREE.Shape(), WIN.x, WIN.w, WIN.sill, WIN.spring, WIN.apex);
    mesh(new THREE.ShapeGeometry(paneShape, 16), glassMat).position.z = ROOM.back - .35;

    // Curtains: heavy velvet with deep pleats, a ragged hem and moth holes.
    // A vertex shader breathes them in a draught that is not there.
    const curtainAlpha = (() => {
      const [c, x] = canvas(256, 512); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 512);
      x.fillStyle = '#000';
      x.beginPath(); x.moveTo(0, 512);
      for (let px = 0; px <= 256; px += 8) x.lineTo(px, 470 + random() * 42 - (random() < .15 ? 50 * random() : 0));
      x.lineTo(256, 512); x.fill();
      for (let i = 0; i < 14; i++) { x.beginPath(); x.ellipse(random() * 256, 250 + random() * 220, 2 + random() * 7, 3 + random() * 12, random(), 0, 6.283); x.fill(); }
      return tex(c, null, false);
    })();
    const curtainMat = finish.velvet.clone(); keep(curtainMat);
    curtainMat.alphaMap = curtainAlpha; curtainMat.alphaTest = .5; curtainMat.side = THREE.DoubleSide;
    curtainMat.onBeforeCompile = shader => {
      shader.uniforms.roomTime = time;
      shader.vertexShader = 'uniform float roomTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        {
          float hang = clamp(1. - uv.y, 0., 1.);
          float pleat = sin(uv.x * 34.) * .22;
          float breathe = sin(roomTime * .55 + uv.x * 2.1) * .5 + sin(roomTime * .23 + 1.3) * .5;
          transformed.z += pleat + hang * hang * (.65 * breathe + .18 * sin(roomTime * 1.7 + uv.x * 9. + uv.y * 6.));
          transformed.x += hang * hang * .25 * sin(roomTime * .41 + uv.y * 3.);
        }
      `).replace('#include <beginnormal_vertex>', `
        #include <beginnormal_vertex>
        objectNormal = normalize(vec3(-cos(uv.x * 34.) * 7.48 * .22 * 0.12, 0., 1.));
      `);
    };
    curtainMat.customProgramCacheKey = () => 'manor-curtain-v1';
    const curtainGeo = new THREE.PlaneGeometry(3, ROOM.ceil - 1.2 - floorY, phone ? 40 : 64, phone ? 24 : 40);
    for (const side of [-1, 1]) {
      const c = mesh(curtainGeo, curtainMat);
      c.position.set(WIN.x + side * (WIN.w / 2 + 1.1), (ROOM.ceil - 1.2 + floorY) / 2, ROOM.back + .75);
    }
    // Pelmet and tasselled tie-backs.
    const pelmet = mesh(new THREE.BoxGeometry(WIN.w + 6.4, 1.3, .5), finish.darkWood); pelmet.position.set(WIN.x, ROOM.ceil - 1.9, ROOM.back + 1);
    const swag = mesh(new THREE.CylinderGeometry(.5, .5, WIN.w + 5.8, 16, 1, false, 0, Math.PI), curtainMat);
    swag.rotation.z = Math.PI / 2; swag.position.set(WIN.x, ROOM.ceil - 2.45, ROOM.back + 1.05);
    for (const side of [-1, 1]) {
      const t = mesh(new THREE.ConeGeometry(.22, .8, 10), finish.gilt); t.position.set(WIN.x + side * (WIN.w / 2 + 2.3), -.6, ROOM.back + 1.2);
    }

    // ---- Candles -------------------------------------------------------
    const flames = [], halos = [];
    const flameGeo = geo(new THREE.LatheGeometry([[0, -1], [.78, -.78], [1, -.35], [.57, .34], [0, 1.36]].map(([x, y]) => new THREE.Vector2(x, y)), 10));
    const candle = (x, y, z, h = .9, r = .09, to = group) => {
      const w = mesh(new THREE.CylinderGeometry(r * .92, r, h, 10), finish.wax, to); w.position.set(x, y + h / 2, z);
      // A run of drips down one side.
      const drip = mesh(new THREE.CylinderGeometry(r * .3, r * .22, h * .5, 6), finish.wax, to); drip.position.set(x + r * .85, y + h * .62, z);
      const f = add(new THREE.Mesh(flameGeo, finish.flame), to); f.position.set(x, y + h + .14, z);
      flames.push({f, x, y: y + h, z, p: random() * 6.283});
      halos.push([f, .9, 1.1]);
    };
    const candelabra = (x, y, z, arms = 3, scale = 1) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(scale); add(g);
      mesh(new THREE.CylinderGeometry(.08, .32, .3, 16), finish.brass, g).position.y = .15;
      mesh(new THREE.CylinderGeometry(.05, .07, 1.5, 10), finish.brass, g).position.y = 1;
      for (const y2 of [.55, 1.15]) mesh(new THREE.SphereGeometry(.1, 10, 8), finish.brass, g).position.y = y2;
      const sx = arms === 5 ? [-.9, -.45, 0, .45, .9] : [-.6, 0, .6];
      for (const dx of sx) {
        if (dx) {
          const a = mesh(new THREE.TorusGeometry(Math.abs(dx) / 2, .03, 6, 12, Math.PI), finish.brass, g);
          a.position.set(dx / 2, 1.75, 0); a.rotation.z = Math.PI;
        }
        mesh(new THREE.CylinderGeometry(.11, .06, .14, 10), finish.brass, g).position.set(dx, dx ? 1.82 : 1.82, 0);
        candle(dx, 1.88 - (dx ? 0 : -.1), 0, dx ? .55 + random() * .3 : .8, .065, g);
      }
      return g;
    };

    // ---- Portraits -----------------------------------------------------
    // Each painting's own irises sit in a small atlas. The shader paints
    // them back into the eye openings, shifted toward the viewer, so the
    // eyes slide under the painted lids and follow the player.
    const eyeAtlas = image('img/worlds/manor-eyes.webp');
    const portraits = [];
    const frameMat = finish.gilt;
    const portrait = (name, slot, x, y, z, w, turn) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = turn; add(g);
      const h = w * 4 / 3;
      // Carved gilt frame: four bevelled rails with an inner slip.
      const rails = [[0, h / 2 + .32, w + .9, .64], [0, -h / 2 - .32, w + .9, .64], [-w / 2 - .32, 0, .64, h], [w / 2 + .32, 0, .64, h]];
      for (const [fx, fy, fw, fh] of rails) mesh(new THREE.BoxGeometry(fw, fh, .3), frameMat, g).position.set(fx, fy, .1);
      for (const [fx, fy, fw, fh] of [[0, h / 2 + .05, w + .1, .1], [0, -h / 2 - .05, w + .1, .1], [-w / 2 - .05, 0, .1, h], [w / 2 + .05, 0, .1, h]])
        mesh(new THREE.BoxGeometry(fw, fh, .1), finish.tarnish, g).position.set(fx, fy, .2);
      for (const [cx, cy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        const k = mesh(new THREE.SphereGeometry(.26, 10, 8), frameMat, g); k.position.set(cx * (w / 2 + .32), cy * (h / 2 + .32), .22); k.scale.z = .5;
      }
      const look = new THREE.Vector2();
      const centers = EYES[name].map(([u, v]) => new THREE.Vector2(u, v));
      const mat = std({map: image('img/worlds/manor-portrait-' + name + '.webp'), roughness: .62, color: '#d8ccbc'});
      mat.onBeforeCompile = shader => {
        shader.uniforms.eyeAtlas = {value: eyeAtlas}; shader.uniforms.eyeLook = {value: look};
        shader.uniforms.eyeA = {value: centers[0]}; shader.uniforms.eyeB = {value: centers[1]};
        shader.uniforms.eyeSlot = {value: slot};
        shader.fragmentShader = 'uniform sampler2D eyeAtlas;uniform vec2 eyeLook,eyeA,eyeB;uniform float eyeSlot;\n' +
          shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          {
            vec2 iris = vec2(${IRIS[0]}, ${IRIS[1]}), open = vec2(${OPEN[0]}, ${OPEN[1]});
            for (int k = 0; k < 2; k++) {
              vec2 c = k == 0 ? eyeA : eyeB;
              vec2 q = (vMapUv - c) / open;
              float lid = 1. - smoothstep(.72, 1., length(q));
              vec2 r = vMapUv - c - eyeLook;
              float disc = 1. - smoothstep(.78, 1., length(r / iris));
              // The atlas holds 64 px around each original iris at 768 px
              // across the painting: 1/12 of the painting's width.
              vec2 a = r * vec2(768. / 64., 1024. / 64.) + .5;
              a.y = 1. - a.y;
              vec4 col = texture2D(eyeAtlas, vec2((eyeSlot * 2. + float(k) + a.x) / 6., 1. - a.y));
              diffuseColor.rgb = mix(diffuseColor.rgb, col.rgb * vec3(.85, .78, .7), disc * lid);
            }
          }
        `);
      };
      mat.customProgramCacheKey = () => 'manor-portrait-eyes-v1';
      const canvasMesh = mesh(new THREE.PlaneGeometry(w, h), mat, g); canvasMesh.position.z = .12;
      // A brass picture light over the frame.
      const lamp = mesh(new THREE.CylinderGeometry(.12, .12, w * .7, 12), finish.brass, g); lamp.rotation.z = Math.PI / 2; lamp.position.set(0, h / 2 + .8, .55);
      halos.push([x + Math.sin(turn) * .6, y + h / 2 + .3, z + Math.cos(turn) * .6, w * .9, .7]);
      portraits.push({g, look, centers, w, h, wander: random() * 9});
      return g;
    };
    portrait('lady', 0, -8.3, 3.4, ROOM.back + .25, 3.4, 0);
    portrait('gentleman', 1, 6.5, 3.4, ROOM.back + .25, 3.2, 0);
    portrait('child', 2, -ROOM.side + .25, 2.6, -6, 3, Math.PI / 2);

    // Consoles under the back portraits, each with a candelabra.
    for (const [x, arms] of [[-8.3, 5], [6.5, 3]]) {
      const top = mesh(new THREE.BoxGeometry(3.6, .16, 1.3), finish.mahogany); top.position.set(x, -1.9, ROOM.back + .85);
      const apron = mesh(new THREE.BoxGeometry(3.4, .5, 1.1), finish.darkWood); apron.position.set(x, -2.25, ROOM.back + .8);
      for (const dx of [-1.55, 1.55]) {
        const leg = mesh(new THREE.CylinderGeometry(.08, .05, 3.1, 8), finish.darkWood); leg.position.set(x + dx, -3.95, ROOM.back + 1.25);
        const leg2 = mesh(new THREE.CylinderGeometry(.08, .05, 3.1, 8), finish.darkWood); leg2.position.set(x + dx, -3.95, ROOM.back + .4);
      }
      candelabra(x, -1.82, ROOM.back + .85, arms, 1.05);
    }
    // Tall floor candelabras either side of the window.
    for (const side of [-1, 1]) {
      const sx = WIN.x + side * (WIN.w / 2 + 2.6), g = new THREE.Group(); g.position.set(sx, floorY, ROOM.back + 2.3); add(g);
      mesh(new THREE.CylinderGeometry(.12, .5, .35, 12), finish.brass, g).position.y = .18;
      mesh(new THREE.CylinderGeometry(.06, .09, 4.6, 10), finish.brass, g).position.y = 2.6;
      for (const y of [1.2, 2.5, 3.6]) mesh(new THREE.SphereGeometry(.13, 10, 8), finish.brass, g).position.y = y;
      candelabra(sx, floorY + 4.6, ROOM.back + 2.3, 3, 1.1);
    }

    // ---- Chandelier ------------------------------------------------------
    {
      const cg = new THREE.Group(); cg.position.set(0, ROOM.ceil - 3.4, -5.5); add(cg);
      const chain = mesh(new THREE.CylinderGeometry(.04, .04, 2.6, 6), finish.tarnish, cg); chain.position.y = 2.1;
      mesh(new THREE.SphereGeometry(.42, 16, 12), finish.brass, cg);
      mesh(new THREE.TorusGeometry(1.9, .06, 8, 48), finish.brass, cg).rotation.x = Math.PI / 2;
      mesh(new THREE.TorusGeometry(1.1, .05, 8, 36), finish.brass, cg).rotation.x = Math.PI / 2;
      const drops = keep(new THREE.InstancedMesh(geo(new THREE.OctahedronGeometry(.09, 0)), std({color: '#e9eef5', roughness: .05, metalness: .1, transparent: true, opacity: .75}), 48));
      const d = new THREE.Object3D();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, x = Math.cos(a) * 1.9, z = Math.sin(a) * 1.9;
        const arm = mesh(new THREE.CylinderGeometry(.035, .035, 1.95, 6), finish.brass, cg); arm.position.set(x / 2, .05, z / 2); arm.rotation.set(0, -a, Math.PI / 2);
        candle(x, .1, z, .55, .06, cg);
        for (let k = 0; k < 6; k++) {
          const b = (i + k / 6) * Math.PI / 4;
          d.position.set(Math.cos(b) * 1.92, -.3 - .25 * Math.sin(k / 6 * Math.PI), Math.sin(b) * 1.92); d.scale.set(1, 1.8, 1); d.updateMatrix(); drops.setMatrixAt(i * 6 + k, d.matrix);
        }
      }
      cg.add(drops);
      motions.push(t => { cg.rotation.z = .012 * Math.sin(t * .37); cg.rotation.x = .01 * Math.sin(t * .29 + 1); });
    }

    // ---- Grand piano -----------------------------------------------------
    const piano = (() => {
      const g = new THREE.Group(); g.position.set(-11.2, floorY, -10.6); g.rotation.y = .55; add(g);
      const s = new THREE.Shape();
      s.moveTo(-1.55, 0); s.lineTo(1.55, 0); s.lineTo(1.55, -1.6);
      s.bezierCurveTo(1.55, -3.4, .4, -3.6, .2, -4.6); s.bezierCurveTo(0, -5.6, -.3, -6.2, -1.2, -6.2);
      s.bezierCurveTo(-1.55, -6.2, -1.55, -5.8, -1.55, -5.4); s.lineTo(-1.55, 0);
      const bodyGeo = new THREE.ExtrudeGeometry(s, {depth: .95, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 2, curveSegments: 18});
      bodyGeo.rotateX(Math.PI / 2); bodyGeo.translate(0, 3.35, 0);
      mesh(bodyGeo, finish.lacquer, g);
      // Lid propped open over the strings.
      const lidGeo = new THREE.ShapeGeometry(s, 18); lidGeo.rotateX(Math.PI / 2);
      const hinge = new THREE.Group(); hinge.position.set(-1.55, 3.42, 0); g.add(hinge);
      const lid = mesh(lidGeo, finish.lacquer, hinge); lid.position.x = 1.55; hinge.rotation.z = .72;
      lid.material = keep(finish.lacquer.clone()); lid.material.side = THREE.DoubleSide;
      const prop = mesh(new THREE.CylinderGeometry(.03, .03, 2.1, 6), finish.darkWood, g); prop.position.set(1.1, 4.3, -2.6); prop.rotation.z = -.4;
      // Strings plate.
      const plate = mesh(new THREE.ShapeGeometry(s, 12), std({color: '#8a6a32', roughness: .45, metalness: .7}), g); plate.rotation.x = Math.PI / 2; plate.position.y = 3.3; plate.scale.set(.9, .9, 1);
      // Keyboard.
      const keys = keep(new THREE.InstancedMesh(geo(new THREE.BoxGeometry(.052, .06, .5)), finish.ivory, 52));
      const sharps = keep(new THREE.InstancedMesh(geo(new THREE.BoxGeometry(.03, .07, .3)), finish.lacquer, 36));
      const d = new THREE.Object3D(), whites = [], blacks = [];
      for (let i = 0; i < 52; i++) { d.position.set(-1.38 + i * .054, 2.95, .3); d.updateMatrix(); keys.setMatrixAt(i, d.matrix); whites.push(d.position.clone()); }
      for (let i = 0, n = 0; i < 51 && n < 36; i++) {
        if ([0, 1, 3, 4, 5].includes((i + 5) % 7)) { d.position.set(-1.38 + i * .054 + .027, 3.0, .2); d.updateMatrix(); sharps.setMatrixAt(n, d.matrix); blacks.push(d.position.clone()); n++; }
      }
      g.add(keys); g.add(sharps);
      const cheek = mesh(new THREE.BoxGeometry(3.2, .25, .7), finish.lacquer, g); cheek.position.set(0, 2.82, .3);
      const stand = mesh(new THREE.BoxGeometry(1.6, .7, .04), finish.lacquer, g); stand.position.set(0, 3.7, -.2); stand.rotation.x = -.25;
      for (const [lx, lz] of [[-1.3, .1], [1.3, .1], [-.6, -5.6]]) {
        const leg = mesh(new THREE.CylinderGeometry(.16, .11, 2.4, 10), finish.lacquer, g); leg.position.set(lx, 1.2, lz);
        mesh(new THREE.SphereGeometry(.13, 8, 6), finish.brass, g).position.set(lx, .08, lz);
      }
      const lyre = mesh(new THREE.BoxGeometry(.4, 1.6, .08), finish.lacquer, g); lyre.position.set(0, 1.4, -.2);
      const bench = mesh(new THREE.BoxGeometry(1.7, .2, .7), finish.velvet, g); bench.position.set(0, 1.8, 1.4);
      for (const bx of [-.7, .7]) for (const bz of [1.15, 1.65]) mesh(new THREE.CylinderGeometry(.05, .04, 1.7, 6), finish.lacquer, g).position.set(bx, .85, bz);
      // A single candlestick left burning on the closed end of the case.
      candle(.6, 3.4, -4.6, .7, .08, g);
      mesh(new THREE.CylinderGeometry(.18, .22, .08, 14), finish.brass, g).position.set(.6, 3.4, -4.6);
      // Sheet music.
      mesh(new THREE.PlaneGeometry(.9, .6), std({color: '#d8cdb0', roughness: .95}), g).position.set(0, 3.75, -.17);
      // Keys the piano presses by itself; driven by playTune().
      const pressed = new Float32Array(52);
      let tune = null;
      motions.push(t => {
        if (!tune) return;
        const local = t - tune.start;
        if (local > tune.notes.at(-1)[0] + 1) { tune = null; }
        for (let i = 0; i < 52; i++) pressed[i] = 0;
        if (tune) for (const [at, key] of tune.notes) if (local >= at && local < at + .32) pressed[key] = 1;
        for (let i = 0; i < 52; i++) { d.position.copy(whites[i]); d.position.y -= pressed[i] * .035; d.rotation.x = pressed[i] * .06; d.updateMatrix(); keys.setMatrixAt(i, d.matrix); }
        keys.instanceMatrix.needsUpdate = true;
      });
      return {group: g, play(at) {
        // A slow minor arpeggio, as if someone sat down for a moment.
        const notes = [[0, 23], [.35, 26], [.7, 30], [1.05, 33], [1.6, 30], [1.95, 26], [2.4, 21], [2.75, 25], [3.1, 28], [3.6, 23]];
        tune = {start: at, notes};
      }};
    })();

    // ---- Grandfather clock ---------------------------------------------
    {
      const g = new THREE.Group(); g.position.set(ROOM.side - .7, floorY, -10.5); g.rotation.y = -Math.PI / 2; add(g);
      mesh(new THREE.BoxGeometry(1.5, 1.4, .9), finish.mahogany, g).position.y = .7;
      mesh(new THREE.BoxGeometry(1.1, 3.8, .7), finish.mahogany, g).position.y = 3.3;
      mesh(new THREE.BoxGeometry(1.6, 2, 1), finish.mahogany, g).position.y = 6.2;
      const bonnet = mesh(new THREE.CylinderGeometry(.85, .85, .3, 24, 1, false, 0, Math.PI), finish.darkWood, g); bonnet.rotation.set(Math.PI / 2, 0, Math.PI / 2); bonnet.position.set(0, 7.2, 0);
      const [fc, fx] = canvas(256);
      fx.fillStyle = '#e8dcc0'; fx.beginPath(); fx.arc(128, 128, 126, 0, 6.283); fx.fill();
      fx.fillStyle = '#20160d'; fx.font = 'bold 26px serif'; fx.textAlign = 'center'; fx.textBaseline = 'middle';
      ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => {
        const a = i * Math.PI / 6; fx.save(); fx.translate(128 + Math.sin(a) * 98, 128 - Math.cos(a) * 98); fx.rotate(a); fx.fillText(n, 0, 0); fx.restore();
      });
      fx.strokeStyle = '#20160d'; fx.lineWidth = 2; fx.beginPath(); fx.arc(128, 128, 80, 0, 6.283); fx.stroke();
      const face = mesh(new THREE.CircleGeometry(.62, 32), std({map: tex(fc), roughness: .5}), g); face.position.set(0, 6.25, .51);
      const hand = (len, w) => { const h = new THREE.Group(); h.position.set(0, 6.25, .53); g.add(h); mesh(new THREE.BoxGeometry(w, len, .01), basic({color: '#0d0905'}), h).position.y = len / 2; return h; };
      const minute = hand(.5, .035), hour = hand(.32, .05);
      // The clock is stopped at thirteen minutes to midnight, and its
      // pendulum swings anyway.
      minute.rotation.z = -Math.PI * 2 * 47 / 60; hour.rotation.z = -Math.PI * 2 * (11 + 47 / 60) / 12;
      const glass = mesh(new THREE.PlaneGeometry(.7, 2.6), basic({color: '#1a1410', transparent: true, opacity: .45}), g); glass.position.set(0, 3.6, .36);
      const pend = new THREE.Group(); pend.position.set(0, 4.9, .2); g.add(pend);
      mesh(new THREE.CylinderGeometry(.02, .02, 2.3, 4), finish.brass, pend).position.y = -1.15;
      const bob = mesh(new THREE.CylinderGeometry(.24, .24, .05, 20), finish.brass, pend); bob.rotation.x = Math.PI / 2; bob.position.y = -2.3;
      motions.push(t => { pend.rotation.z = .2 * Math.sin(t * Math.PI / 1.1); });
    }

    // ---- The hall beyond the doorway ---------------------------------------
    {
      const frame = new THREE.Shape(); arch(frame, DOOR.x, DOOR.w + .9, floorY - .4, DOOR.top, DOOR.top + 2.35);
      frame.holes.push(arch(new THREE.Path(), DOOR.x, DOOR.w, floorY - .2, DOOR.top, DOOR.top + 1.9, true));
      mesh(new THREE.ExtrudeGeometry(frame, {depth: .5, bevelEnabled: true, bevelThickness: .06, bevelSize: .06, bevelSegments: 2}), finish.mahogany).position.z = ROOM.back - .2;
      const hallMat = std({color: '#2a1a1c', map: paper, roughness: .9});
      const hall = new THREE.Group(); add(hall);
      const z0 = ROOM.back - .3, depth = 12;
      const hf = mesh(new THREE.PlaneGeometry(14, depth), std({color: '#140c08', roughness: .35}), hall); hf.rotation.x = -Math.PI / 2; hf.position.set(DOOR.x, floorY + .01, z0 - depth / 2);
      const hb = mesh(new THREE.PlaneGeometry(14, 12), hallMat, hall); hb.position.set(DOOR.x, floorY + 6, z0 - depth);
      const hc = mesh(new THREE.PlaneGeometry(14, depth), finish.plaster, hall); hc.rotation.x = Math.PI / 2; hc.position.set(DOOR.x, floorY + 9, z0 - depth / 2);
      for (const side of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(depth, 12), hallMat, hall); w.rotation.y = -side * Math.PI / 2; w.position.set(DOOR.x + side * 7, floorY + 6, z0 - depth / 2); }
      // A cold sconce at the far end of the hall.
      const sconce = mesh(new THREE.SphereGeometry(.18, 10, 8), basic({color: '#a9c4ff', toneMapped: false}), hall); sconce.position.set(DOOR.x + .5, floorY + 5, z0 - depth + .3);
      halos.push([DOOR.x + .5, floorY + 5, z0 - depth + .4, 3, 3]);
      const coldLight = new THREE.PointLight('#8fb0ff', 9, 12, 2); coldLight.position.set(DOOR.x + .5, floorY + 4.6, z0 - depth + 1.2); hall.add(coldLight);
      // Runner rug down the hall.
      const runner = mesh(new THREE.PlaneGeometry(2, depth), std({color: '#4a1218', roughness: 1}), hall); runner.rotation.x = -Math.PI / 2; runner.position.set(DOOR.x, floorY + .02, z0 - depth / 2);
    }

    // ---- Ghosts ------------------------------------------------------------
    // Each ghost is an additive card that walks a path on its own schedule.
    // They are staggered so that something stirs every half minute or so.
    const ghostMats = {};
    const ghostMat = file => ghostMats[file] || (ghostMats[file] = (() => {
      const m = basic({map: image('img/worlds/' + file), transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, toneMapped: false, fog: false, opacity: 0, side: THREE.DoubleSide});
      m.onBeforeCompile = shader => {
        shader.uniforms.roomTime = time;
        // The figure floats: the hem and trailing shroud ripple in a slow
        // current while the head stays steady.
        shader.vertexShader = 'uniform float roomTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          float hem = pow(1. - uv.y, 1.6);
          transformed.x += hem * (.22 * sin(roomTime * 1.7 + uv.y * 7.) + .1 * sin(roomTime * 2.9 + uv.y * 13.));
          transformed.z += hem * .25 * sin(roomTime * 1.3 + uv.x * 5.);
          transformed.y += .06 * sin(roomTime * 2.2 + uv.x * 6.) * hem;
        `);
        shader.fragmentShader = 'uniform float roomTime;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          // Shimmer: the figure thins and thickens in slow bands.
          diffuseColor.rgb *= .8 + .35 * sin(vMapUv.y * 18. - roomTime * 2.1) * sin(vMapUv.x * 7. + roomTime * .7);
        `);
      };
      m.customProgramCacheKey = () => 'manor-ghost-v1';
      return m;
    })());
    const ghosts = [];
    // faces: +1 when the source picture walks to the right, -1 to the left.
    const ghost = (name, w, h, faces, path, period, offset, walk, peak = 1) => {
      const m = mesh(new THREE.PlaneGeometry(w, h), ghostMat('manor-ghost-' + name + '.webp').clone()); keep(m.material);
      m.renderOrder = 3; m.visible = false; m.userData.keepRoomShell = true;
      ghosts.push({m, path, period, offset, walk, peak, faces});
      return m;
    };
    // The lady in the garden, small and far, crossing behind the gravestones.
    ghost('lady', 2.4, 4.8, -1, t => [7 - 15 * t, -1.4, -34], 74, 20, 26, .8);
    // The lady again, crossing the hall beyond the door, life size.
    ghost('lady', 3.2, 6.4, -1, t => [DOOR.x + 4.5 - 9 * t, floorY + 3.6, ROOM.back - 4.5], 74, 58, 9, 1.1);
    // The butler carries his candelabra the other way down the hall.
    ghost('butler', 3, 6, -1, t => [DOOR.x - 4.5 + 9 * t, floorY + 3.5, ROOM.back - 6.5], 113, 12, 12, 1);
    // A little girl with her doll wanders along the back wall, past the piano.
    ghost('child', 1.9, 3.8, 1, t => [-14 + 10 * t, floorY + 2.3, -13.2], 97, 37, 12, .85);
    // A hooded wraith drifts high across the room behind the dealer.
    ghost('wraith', 6, 6, 1, t => [-16 + 32 * t, 5.2 + .8 * Math.sin(t * 6.28), -10 + 2 * Math.sin(t * 3.14)], 131, 88, 20, .55);
    // A face at the glass, shown by the lightning motion after some strikes.
    const face = mesh(new THREE.PlaneGeometry(3.4, 3.4), ghostMat('manor-ghost-face.webp').clone()); keep(face.material);
    face.position.set(WIN.x - 1.9, 3, ROOM.back - .5); face.visible = false; face.renderOrder = 3;
    const extra = {face};
    const ghostStep = t => {
      for (const s of ghosts) {
        const cycle = (t + s.offset) % s.period, k = cycle / s.walk;
        if (k > 1) { s.m.visible = false; continue; }
        const [x, y, z] = s.path(k), dir = Math.sign(s.path(Math.min(1, k + .01))[0] - s.path(Math.max(0, k - .01))[0]) || 1;
        // Hover: a slow rise and fall, a lean into the drift and a sway.
        const bob = .32 * Math.sin(t * 1.25 + s.offset) + .12 * Math.sin(t * 2.7 + s.offset * 2);
        s.m.position.set(x + .15 * Math.sin(t * .9 + s.offset), y + bob, z);
        s.m.rotation.z = -dir * .06 + .04 * Math.sin(t * 1.1 + s.offset);
        s.m.scale.x = dir === s.faces ? 1 : -1;
        const fade = Math.min(1, k * 6, (1 - k) * 6);
        s.m.material.opacity = s.peak * fade * (.75 + .25 * Math.sin(t * 3.1 + s.offset));
        s.m.visible = s.m.material.opacity > .01;
      }
    };
    motions.push(ghostStep);

    // ---- Lightning ----------------------------------------------------------
    // Strikes on an irregular but repeatable schedule from the room clock.
    const strikes = [];
    {
      let at = 4;
      for (let i = 0; i < 64; i++) { strikes.push({at, x: -22 + 44 * random(), pulses: 2 + (random() < .4)}); at += 9 + 16 * random(); }
    }
    const span = strikes.at(-1).at + 12;
    let lastStrike = -1;
    const stormLight = new THREE.DirectionalLight('#b6c6ff', 0); stormLight.position.set(0, 9, -30); add(stormLight);
    const stormTarget = new THREE.Object3D(); stormTarget.position.set(0, -3, 4); add(stormTarget); stormLight.target = stormTarget;
    motions.push(t => {
      const local = t % span;
      let f = 0, hit = -1;
      for (let i = 0; i < strikes.length; i++) {
        const s = strikes[i], d = local - s.at;
        if (d < 0) break;
        if (d < 1.4) {
          hit = i;
          for (let p = 0; p < s.pulses; p++) { const q = d - p * .16 - p * p * .05; if (q > 0) f = Math.max(f, Math.exp(-q * 9) * (p ? .75 : 1)); }
          f = Math.max(f, .15 * Math.exp(-d * 2.5));
        }
      }
      flash.value = f;
      stormLight.intensity = f * 4.2;
      bolt.material.opacity = f > .25 ? f : 0;
      if (hit >= 0) {
        bolt.position.x = strikes[hit].x; bolt.scale.x = strikes[hit].pulses === 3 ? -1 : 1;
        if (hit !== lastStrike) { lastStrike = hit; onStrike(strikes[hit]); }
      }
      // A face at the glass for a beat after every fourth strike.
      if (extra.face) {
        const s = hit >= 0 ? strikes[hit] : null, d = s ? local - s.at : 99;
        const show = s && hit % 4 === 1 && d < 1.3;
        extra.face.visible = !!show;
        if (show) extra.face.position.y = 3 + .25 * Math.sin(t * 1.6);
        if (show) extra.face.material.opacity = 1.0 * Math.min(1, d * 8) * Math.max(0, 1 - d / 1.3) * (.4 + .6 * f);
      }
    });

    // ---- Candle flicker -----------------------------------------------------
    let gutter = 0;
    motions.push(t => {
      // gutter (0..1) leans every flame over and shrinks it, as if a door
      // opened somewhere. Set by the renderer on a dealer bust.
      const g = Math.max(0, gutter - Math.max(0, t - gutterAt) * .6);
      for (const c of flames) {
        const h = (.14 + .028 * Math.sin(t * 7 + c.p * 5 + Math.sin(3 * t + c.p)) + .018 * Math.sin(t * 13 + c.p)) * (1 - .75 * g);
        const lean = .2 * Math.sin(t * 5.5 + c.p) + g * .9;
        c.f.position.set(c.x - h * Math.sin(lean) * .5, c.y + .02 + h, c.z);
        c.f.scale.set(.06 * (1 - .4 * g), h, .06 * (1 - .4 * g)); c.f.rotation.z = -lean;
      }
    });
    let gutterAt = -99;

    // Soft glow cards behind every flame and picture light.
    {
      const [c, x] = canvas(128), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (const [t, col] of [[0, '#fff3d0b0'], [.15, '#ffc47060'], [.45, '#f7902026'], [1, '#ff750000']]) gr.addColorStop(t, col);
      x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
      const m = basic({map: tex(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: .5});
      const inst = keep(new THREE.InstancedMesh(geo(new THREE.PlaneGeometry()), m, halos.length));
      const d = new THREE.Object3D(), world = new THREE.Vector3();
      group.updateMatrixWorld(true);
      // Entries are either a flame (placed by its world position, which
      // includes its candelabra or chandelier) or a fixed point.
      halos.forEach((entry, i) => {
        if (entry[0].isObject3D) { entry[0].getWorldPosition(world); world.y += .05; d.position.copy(world); d.scale.set(entry[1], entry[2], 1); }
        else { const [x0, y0, z0, w, h] = entry; d.position.set(x0, y0, z0); d.scale.set(w, h, 1); }
        d.updateMatrix(); inst.setMatrixAt(i, d.matrix);
      });
      add(inst);
    }

    // ---- Cobwebs -----------------------------------------------------------
    {
      const [c, x] = canvas(256);
      x.strokeStyle = '#e8e6ef'; x.lineWidth = 1;
      const spokes = 11;
      for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI / 2; x.globalAlpha = .7; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * 250, Math.sin(a) * 250); x.stroke(); }
      for (let r = 20; r < 240; r += 16 + r * .08) {
        x.globalAlpha = .45; x.beginPath();
        for (let i = 0; i <= spokes; i++) {
          const a = Math.min(i, spokes - 1) / (spokes - 1) * Math.PI / 2, rr = r + Math.sin(i * 3 + r) * 3;
          const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
          if (i) x.quadraticCurveTo(Math.cos(a - .07) * rr * .93, Math.sin(a - .07) * rr * .93, px, py); else x.moveTo(px, py);
        }
        x.stroke();
      }
      const m = basic({map: tex(c, null), transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .55, color: '#b9b4c2'});
      const web = (px, py, pz, s, ry, rz) => { const w = mesh(new THREE.PlaneGeometry(s, s), m); w.position.set(px, py, pz); w.rotation.set(0, ry, rz); };
      web(-ROOM.side + 1.2, ROOM.ceil - 2.3, ROOM.back + .1, 2.6, 0, Math.PI);
      web(ROOM.side - 1.2, ROOM.ceil - 2.3, ROOM.back + .1, 2.6, 0, -Math.PI / 2);
      web(WIN.x - WIN.w / 2 + .5, WIN.spring + 1.3, ROOM.back - .1, 1.8, 0, Math.PI);
      web(-11.2 + 1.3, floorY + 4.3, -12, 1.6, .55, -Math.PI / 2);
      web(-8.3 + 1.6, -.4, ROOM.back + 1, 1.3, 0, -Math.PI / 2);
      web(6.5 - 1.4, -.5, ROOM.back + 1, 1.2, 0, Math.PI);
    }

    // ---- Low mist on the floor ----------------------------------------------
    {
      const mistMat = keep(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: {roomTime: time, stormFlash: flash},
        vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `uniform float roomTime,stormFlash;varying vec2 vUv;
          float n(vec2 p){return sin(p.x)*sin(p.y);}
          void main(){
            vec2 p=vUv*vec2(9.,5.);
            float m=.5+.25*n(p+vec2(roomTime*.13,roomTime*.05))+.25*n(p*1.9-vec2(roomTime*.09,0.));
            float edge=smoothstep(0.,.25,vUv.x)*smoothstep(1.,.75,vUv.x)*smoothstep(0.,.3,vUv.y)*smoothstep(1.,.6,vUv.y);
            gl_FragColor=vec4(vec3(.55,.6,.72)*(1.+2.*stormFlash),m*edge*.1);
          }`
      }));
      const mist = mesh(new THREE.PlaneGeometry(30, 22), mistMat); mist.rotation.x = -Math.PI / 2; mist.position.set(0, floorY + .5, -4);
      mist.userData.keepRoomShell = true;
    }

    // ---- Camera-facing pieces ----------------------------------------------
    const camera = new THREE.Vector3(0, 9.8, 13.7), local = new THREE.Vector3(), inv = new THREE.Matrix4();
    function update(cameraPosition) {
      camera.copy(cameraPosition);
      const t = time.value;
      for (const p of portraits) {
        p.g.updateMatrixWorld();
        inv.copy(p.g.matrixWorld).invert();
        local.copy(camera).applyMatrix4(inv).normalize();
        // Eyes turn toward the viewer, with a slow uneasy wander.
        const wu = .2 * Math.sin(t * .23 + p.wander), wv = .15 * Math.sin(t * .31 + p.wander * 2);
        p.look.set(Math.max(-.6, Math.min(.6, local.x * 1.15 + wu)) * OPEN[0] * .62,
          Math.max(-.5, Math.min(.5, local.y * .9 + wv)) * OPEN[1] * .5);
      }
    }
    for (const step of motions) step(0);
    update(camera);
    return {group, motions, update, flash,
      gutter(at) { gutter = 1; gutterAt = at; },
      playPiano(at) { piano.play(at); },
      lightAnchors: [new THREE.Vector3(-8.3, .9, ROOM.back + 2.2), new THREE.Vector3(6.5, .6, ROOM.back + 2.2), new THREE.Vector3(0, ROOM.ceil - 3.6, -5.5)],
      bounds: {min: [-ROOM.side, floorY, ROOM.back - 50], max: [ROOM.side, ROOM.ceil, ROOM.front]}};
  }

  window.QC21Manor = {build, version: '1.0.0'};
})();
