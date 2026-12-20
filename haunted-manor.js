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
    let mirror = null;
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
    // How hard it is raining (0..1), the wind's slant and where the last
    // bolt struck, shared by the rain, the glass, the tree and the curtains.
    const weather = {amount: {value: .7}, wind: {value: .1}, flashX: {value: 0}};
    motions.push(t => {
      // Slow swells over half a minute or so, and short gusts that lean the
      // rain over and thicken it for a second or two.
      const swell = .6 + .2 * Math.sin(t * .13) + .12 * Math.sin(t * .051 + 1.3);
      const gust = Math.max(0, Math.sin(t * .37 + 2 * Math.sin(t * .11))) ** 8;
      weather.amount.value = Math.min(1, swell + .3 * gust);
      weather.wind.value = .1 + .45 * gust + .05 * Math.sin(t * .7);
    });

    const ROOM = {back: -16, side: 17, front: 18, ceil: 14.5};
    const WIN = {x: 0, w: 8.4, sill: -3.3, spring: 5.6, apex: 10.6};
    const DOOR = {x: 12.2, w: 3.3, top: 3.4, spring: 1.75};
    // The chimney breast on the wall behind the player.
    const CHIM = {w: 9.4, d: 1.3};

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
      [[ROOM.side, ROOM.front], [CHIM.w / 2, ROOM.front]],
      [[-CHIM.w / 2, ROOM.front], [-ROOM.side, ROOM.front]],
      [[-ROOM.side, ROOM.front], [-ROOM.side, ROOM.back]],
      // The three exposed faces of the chimney breast.
      [[CHIM.w / 2, ROOM.front], [CHIM.w / 2, ROOM.front - CHIM.d]],
      [[CHIM.w / 2, ROOM.front - CHIM.d], [-CHIM.w / 2, ROOM.front - CHIM.d], 'upper'],
      [[-CHIM.w / 2, ROOM.front - CHIM.d], [-CHIM.w / 2, ROOM.front]]
    ];
    const strip = (run, y, h, d, mat, inset = 0) => {
      const [[x0, z0], [x1, z1]] = run, len = Math.hypot(x1 - x0, z1 - z0);
      const m = mesh(new THREE.BoxGeometry(len, h, d), mat);
      const nx = -(z1 - z0) / len, nz = (x1 - x0) / len; // into the room for this winding
      m.position.set((x0 + x1) / 2 + nx * (d / 2 + inset), y, (z0 + z1) / 2 + nz * (d / 2 + inset));
      m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
      return m;
    };
    const DADO = -1.7;
    for (const run of runs) {
      strip(run, 9.2, .12, .14, finish.gilt);
      strip(run, ROOM.ceil - .45, .9, .5, finish.darkWood);
      strip(run, ROOM.ceil - 1.0, .22, .7, finish.gilt);
      // The fireplace face takes only the picture rail and cornice.
      if (run[2] === 'upper') continue;
      strip(run, (floorY + DADO) / 2, DADO - floorY, .16, finish.mahogany);
      strip(run, DADO + .08, .22, .3, finish.darkWood);
      strip(run, floorY + .3, .6, .26, finish.darkWood);
      // Raised fielded panels along the dado.
      const [[x0, z0], [x1, z1]] = run, len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2.3));
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n, px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
        const p = mesh(new THREE.BoxGeometry(len / n - .45, 2.2, .1), finish.darkWood);
        const nx = -(z1 - z0) / len, nz = (x1 - x0) / len;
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
          vec3 base = diffuseColor.rgb * vec3(.8, .84, .92);
          vec3 lit = diffuseColor.rgb * (1.4 + 1.6 * sky) + vec3(.06, .08, .14) * sky;
          diffuseColor.rgb = mix(base, lit, clamp(stormFlash, 0., 1.));
          // Drifting ground mist across the lower third.
          float mist = smoothstep(.12, .36, vMapUv.y) * (1. - smoothstep(.36, .5, vMapUv.y));
          float n = sin(vMapUv.x * 23. + roomTime * .21) * sin(vMapUv.x * 7.3 - roomTime * .13 + vMapUv.y * 30.);
          diffuseColor.rgb += vec3(.08, .09, .11) * mist * (.5 + .5 * n);
        }
      `);
    };
    gardenMat.customProgramCacheKey = () => 'manor-garden-v2';
    const GW = 92, GH = 46;
    const gardenPlane = mesh(new THREE.PlaneGeometry(GW, GH), gardenMat, outside);
    gardenPlane.position.set(0, 3.2, -46);
    // A dark bank below the picture so a steep view never shows a gap. It
    // sits just under the picture and a little behind it: at the same depth
    // the two fought and the bank blacked out the lower garden.
    mesh(new THREE.PlaneGeometry(GW, 30), basic({color: '#06080b', fog: false}), outside).position.set(0, 3.2 - GH / 2 - 14.9, -46.3);

    // Lightning bolts: three branching strokes drawn once; each strike
    // picks one and is placed at its own point on the horizon.
    const boltMaps = [0, 1, 2].map(() => {
      const [c, x] = canvas(256, 1024);
      const stroke = (px, py, angle, len, width, depth) => {
        let cx = px, cy = py;
        for (let i = 0; i < 14 && cy < 1024; i++) {
          const nx = cx + Math.sin(angle + (random() - .5) * 1.1) * len / 14 * 3.2, ny = cy + len / 14;
          for (const [w, col] of [[width * 6, '#4060ff22'], [width * 2.5, '#a0b8ff66'], [width, '#ffffff']]) {
            x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, cy); x.lineTo(nx, ny); x.stroke();
          }
          if (depth < 2 && random() < .26) stroke(nx, ny, angle + (random() < .5 ? -1 : 1) * (.5 + random() * .6), len * .5, width * .6, depth + 1);
          cx = nx; cy = ny;
        }
      };
      stroke(128 + (random() - .5) * 60, 0, (random() - .5) * .3, 1024, 3.2, 0);
      return tex(c);
    });
    const bolt = (() => {
      const m = basic({map: boltMaps[0], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, opacity: 0});
      const b = mesh(new THREE.PlaneGeometry(4.5, 18), m, outside); b.position.set(-8, 11, -45);
      return b;
    })();

    // ---- Rain -----------------------------------------------------------
    // Night rain is nearly invisible until something lights it from
    // behind, so every layer is faint by default and flares silver with
    // the lightning, most strongly on the side of the sky the bolt is in.
    // Three depths fall at their own scale: two fine sheets far out and a
    // near layer of individual streaks that shift against them as the
    // camera moves. Wind and the amount of rain swell and gust together.
    const rainUniforms = {roomTime: time, stormFlash: flash, rainAmount: weather.amount, rainWind: weather.wind, flashX: weather.flashX};
    const rainHead = `uniform float roomTime,stormFlash,rainAmount,rainWind,flashX;
      float h1(float n){return fract(sin(n)*43758.5453);}
      float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float lit(float wx){return .16+.14*rainAmount+stormFlash*(1.3+2.2*exp(-abs(wx-flashX)/12.));}`;
    const sheet = (z, w, h, cols, rows, speed, width, length, alpha) => {
      const m = keep(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, fog: false, uniforms: rainUniforms,
        vertexShader: 'varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: rainHead + `varying vec2 vUv;varying vec3 vW;
          void main(){
            float a=0.;
            for(int l=0;l<2;l++){
              float fl=float(l);
              // Slant with the wind: lower down a streak sits further downwind,
              // the same way the near streaks lean.
              float x=vUv.x*${cols.toFixed(1)}*(1.+fl*.37)-(1.-vUv.y)*rainWind*${(cols * h / w * .35).toFixed(2)}+fl*.5;
              float col=floor(x),rc=h1(col*1.37+fl*17.);
              float y=vUv.y*${rows.toFixed(1)}+roomTime*${speed.toFixed(3)}*(.8+.45*rc)+rc*13.;
              float row=floor(y),r=h2(vec2(col,row+fl*31.));
              // Gaps: only some cells hold a drop, more when it rains harder.
              float on=step(r,.25+.6*rainAmount);
              float cx=fract(x)-(.15+.7*h2(vec2(row,col*.71)));
              float len=${length.toFixed(3)}*(.6+.8*fract(r*7.3));
              float ly=fract(y);
              float streak=exp(-cx*cx/${(width * width).toFixed(5)})*smoothstep(0.,.04,ly)*(1.-smoothstep(.04,len,ly));
              a+=on*streak*(.45+.55*fract(r*3.7));
            }
            // A faint veil of spray that the lightning lights up.
            float veil=.025*rainAmount*(1.+3.*stormFlash);
            float edge=smoothstep(0.,.08,vUv.x)*(1.-smoothstep(.92,1.,vUv.x))*smoothstep(0.,.08,vUv.y)*(1.-smoothstep(.92,1.,vUv.y));
            gl_FragColor=vec4(vec3(.74,.8,.9),clamp((a*${alpha.toFixed(3)}*lit(vW.x)+veil)*edge,0.,1.));
          }`
      }));
      m.userData.keepRoomShell = true;
      const s = mesh(new THREE.PlaneGeometry(w, h), m, outside); s.position.set(0, 3, z);
      return s;
    };
    sheet(-40, 60, 40, 150, 5, 1.05, .05, .2, .55);
    sheet(-29, 40, 30, 95, 4, 1.15, .06, .24, .7);
    // Near streaks: thin camera-facing quads stretched along the fall.
    {
      const count = phone ? 230 : 380, seeds = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) seeds.set([-13 + 26 * random(), -17.1 - 12 * random(), 20 + 14 * random(), random()], i * 4);
      const g = geo(new THREE.PlaneGeometry(1, 1)); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
      const m = keep(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, fog: false, uniforms: rainUniforms,
        vertexShader: `uniform float roomTime,rainWind,rainAmount;attribute vec4 seed;varying vec2 vUv;varying float vA;varying float vX;
          void main(){
            vUv=uv;
            float top=15.,span=24.;
            float fall=mod(seed.w*span*7.+roomTime*seed.z,span);
            vec3 dir=normalize(vec3(rainWind*.45,-1.,0.));
            vec3 c=vec3(seed.x,top,seed.y)+dir*fall/abs(dir.y);
            vec4 w=modelMatrix*vec4(c,1.);
            vec3 view=normalize(cameraPosition-w.xyz),right=normalize(cross(dir,view));
            float len=.7+.9*fract(seed.w*13.7);
            vec3 p=w.xyz+dir*position.y*len+right*position.x*.05;
            vA=step(fract(seed.w*91.3),.35+.6*rainAmount)*(.5+.5*fract(seed.w*5.1));
            vX=w.x;
            gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
          }`,
        fragmentShader: rainHead + `varying vec2 vUv;varying float vA;varying float vX;
          void main(){
            float across=1.-abs(vUv.x-.5)*2.;
            float a=across*across*smoothstep(0.,.35,vUv.y)*(1.-smoothstep(.85,1.,vUv.y))*vA;
            gl_FragColor=vec4(vec3(.78,.84,.94),clamp(a*.32*lit(vX),0.,1.));
          }`
      }));
      m.userData.keepRoomShell = true;
      const drops = add(new THREE.InstancedMesh(g, m, count), outside); drops.frustumCulled = false;
    }

    // ---- What stands outside -------------------------------------------
    // Silhouettes in front of the garden picture give the view depth: an
    // old tree reaching across the top of the window and, further out, a
    // row of headstones and railings. They read as black shapes until the
    // lightning catches them.
    const silhouette = (w, h, draw, size, pos, sway, lift) => {
      const [c, x] = canvas(w, h); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineCap = 'round'; draw(x);
      const m = basic({color: '#05070b', alphaMap: tex(c, null, false), alphaTest: .45, fog: false, side: THREE.DoubleSide});
      m.onBeforeCompile = shader => {
        shader.uniforms.stormFlash = flash; shader.uniforms.roomTime = time; shader.uniforms.rainWind = weather.wind;
        shader.vertexShader = 'uniform float roomTime,rainWind;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          transformed.x += ${sway.toFixed(2)} * uv.y * uv.y * (rainWind * 1.4 + .25 * sin(roomTime * .9 + uv.x * 4.));
        `);
        shader.fragmentShader = 'uniform float stormFlash;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          diffuseColor.rgb += vec3(.32, .36, .46) * stormFlash * ${lift.toFixed(2)};
        `);
      };
      m.customProgramCacheKey = () => 'manor-silhouette-' + w + '-' + sway;
      const s = mesh(new THREE.PlaneGeometry(...size, sway ? 24 : 1, sway ? 12 : 1), m, outside); s.position.set(...pos);
      return s;
    };
    silhouette(1024, 512, x => {
      const limb = (px, py, a, len, wd, d) => {
        const nx = px + Math.cos(a) * len, ny = py + Math.sin(a) * len;
        x.lineWidth = wd; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo((px + nx) / 2 + (random() - .5) * len * .3, (py + ny) / 2 + (random() - .5) * len * .3, nx, ny); x.stroke();
        if (d < 6) for (let k = 0; k < 2 + (random() < .4); k++) limb(nx, ny, a + (random() - .5) * 1.3, len * (.6 + random() * .2), wd * .62, d + 1);
      };
      // Trunk off the left edge, the crown crossing the top of the glass.
      x.lineWidth = 46; x.beginPath(); x.moveTo(-20, 512); x.quadraticCurveTo(60, 300, 120, 120); x.stroke();
      limb(120, 120, -.25, 190, 26, 1); limb(110, 160, .2, 160, 20, 2); limb(118, 125, -1.1, 120, 18, 2);
      limb(1030, 40, Math.PI + .25, 170, 22, 2); limb(1030, 110, Math.PI - .15, 140, 16, 3);
    }, [34, 17], [-2, 9.8, -21.5], .6, .12);
    silhouette(1024, 256, x => {
      // Iron railings along the bottom, headstones behind them.
      const stone = (cx, w, h, kind) => {
        x.beginPath();
        if (kind === 0) { x.moveTo(cx - w / 2, 256); x.lineTo(cx - w / 2, 256 - h + w / 2); x.arc(cx, 256 - h + w / 2, w / 2, Math.PI, 0); x.lineTo(cx + w / 2, 256); }
        else if (kind === 1) { x.rect(cx - w * .12, 256 - h, w * .24, h); x.rect(cx - w * .45, 256 - h * .78, w * .9, w * .22); }
        else { x.moveTo(cx - w / 2, 256); x.lineTo(cx - w * .3, 256 - h * .8); x.lineTo(cx, 256 - h); x.lineTo(cx + w * .3, 256 - h * .8); x.lineTo(cx + w / 2, 256); }
        x.fill();
      };
      for (let i = 0; i < 9; i++) stone(60 + i * 112 + random() * 40, 34 + random() * 26, 70 + random() * 70, random() < .55 ? 0 : random() < .6 ? 1 : 2);
      x.fillRect(0, 196, 1024, 5); x.fillRect(0, 236, 1024, 5);
      for (let px = 4; px < 1024; px += 15) { x.fillRect(px, 178, 4, 78); x.beginPath(); x.moveTo(px - 3, 180); x.lineTo(px + 2, 166); x.lineTo(px + 7, 180); x.fill(); }
    }, [44, 11], [0, -4.6, -31], 0, .18);

    // Wet stone ledge outside the glass, with splashes.
    const ledge = mesh(new THREE.BoxGeometry(WIN.w + .6, .3, 1.1), std({color: '#3d3a35', roughness: .22, metalness: .1}));
    ledge.position.set(WIN.x, WIN.sill - .2, ROOM.back - 1.35);
    {
      const count = 26, seeds = new Float32Array(count * 2);
      for (let i = 0; i < count; i++) seeds.set([WIN.x + (random() - .5) * (WIN.w - .4), random()], i * 2);
      const g = geo(new THREE.PlaneGeometry(.5, .32)); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 2));
      const m = keep(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, fog: false, uniforms: rainUniforms,
        vertexShader: `uniform float roomTime,rainAmount;attribute vec2 seed;varying vec2 vUv;varying float vAge;varying float vOn;
          void main(){
            vUv=uv;float cyc=roomTime*(1.6+fract(seed.y*7.)*1.2)+seed.y*20.;
            vAge=fract(cyc);vOn=step(fract(sin(floor(cyc)*12.9+seed.y*78.)*437.5),.3+.6*rainAmount);
            vec3 p=position+vec3(seed.x+.3*(fract(floor(cyc)*.618+seed.y)-.5),${(WIN.sill + .16).toFixed(2)},${(ROOM.back - 1.25).toFixed(2)});
            gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
          }`,
        fragmentShader: rainHead + `varying vec2 vUv;varying float vAge;varying float vOn;
          void main(){
            // A crown that rises and opens, then two thrown droplets.
            vec2 q=(vUv-vec2(.5,0.))*vec2(2.,3.);
            float r=.15+.75*vAge;
            float crown=smoothstep(.12,0.,abs(length(q*vec2(1.,1.6))-r))*step(q.y,.55*(1.-vAge));
            vec2 d1=q-vec2(-.6*vAge,2.2*vAge-2.4*vAge*vAge),d2=q-vec2(.55*vAge,1.9*vAge-2.2*vAge*vAge);
            float drops=smoothstep(.09,0.,length(d1))+smoothstep(.08,0.,length(d2));
            float a=(crown+drops)*(1.-vAge)*vOn;
            gl_FragColor=vec4(vec3(.8,.85,.95),clamp(a*.55*lit(0.),0.,1.));
          }`
      }));
      m.userData.keepRoomShell = true;
      add(new THREE.InstancedMesh(g, m, count)).frustumCulled = false;
    }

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
    // Wet leaded glass. Drops cling, gather and run down in fits and
    // starts, leaving a trail of beads and a clear stripe through the
    // condensation. Each drop is a little lens: it shows the garden behind
    // it shifted and flipped, sampled straight from the garden picture
    // along the view ray, so it costs no extra render pass. A warm glint of
    // the candles sits on the drops until the lightning washes it out.
    const glassMat = keep(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: {roomTime: time, stormFlash: flash, rainAmount: weather.amount, garden: {value: garden},
        gardenPlane: {value: new THREE.Vector4(GW, GH, 3.2, -46)}},
      vertexShader: 'varying vec3 vP;varying vec3 vW;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `uniform float roomTime,stormFlash,rainAmount;uniform sampler2D garden;uniform vec4 gardenPlane;varying vec3 vP;varying vec3 vW;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        // One layer of running drops: returns lens offset (xy), drop mask (z) and trail mask (w).
        vec4 runs(vec2 p,float scale,float t,float seed){
          vec2 g=p*vec2(1.7,.42)*scale;
          float col=floor(g.x),rc=h(vec2(col,seed));
          // Stick-slip descent: the drop clings, then runs a short way, five
          // times on its way down. Always downward: the old wobble term
          // made drops creep back up the glass between runs.
          float s=fract(t*(.035+.05*rc)+rc*7.);
          float sk=s*5.;
          float slide=(floor(sk)+smoothstep(.55,1.,fract(sk)))/5.;
          float dropY=1.-slide;
          float lane=fract(g.y);
          vec2 q=vec2(fract(g.x)-.5-.18*sin(g.y*2.3+rc*6.),(fract(g.y*.25+rc)-dropY)*4.);
          q.x+=.06*sin(q.y*9.+rc*3.);
          vec2 e=q*vec2(1.,1.25);
          float r=.16+.08*rc;
          float d=length(e);
          float drop=smoothstep(r,r*.7,d)*step(.25,rc);
          vec2 lens=(e/r)*drop;
          // Beads left behind above the drop, fading with distance.
          float above=q.y;
          float trailLane=smoothstep(.07,0.,abs(q.x));
          float beads=smoothstep(.07,.02,length(vec2(q.x,fract(above*3.)-.5)*vec2(1.,.6)))*step(0.,above)*exp(-above*.9);
          float trail=trailLane*step(0.,above)*exp(-above*.7)*step(.25,rc);
          return vec4(lens,drop+beads*.7*step(.25,rc),trail);
        }
        void main(){
          vec2 p=vP.xy;
          // Diamond leading.
          vec2 dd=vec2(p.x*1.6+p.y*.95,p.x*1.6-p.y*.95);
          vec2 f=abs(fract(dd)-.5);
          float lead=1.-smoothstep(.0,.022,min(.5-f.x,.5-f.y));
          // Fine static beads that come and go.
          vec2 g=p*vec2(9.,7.);vec2 id=floor(g);vec2 cq=fract(g)-.5;
          float rb=h(id);
          vec2 bc=cq-vec2(rb-.5,fract(rb*7.)-.5)*.5;
          float br=.1+.08*fract(rb*13.);
          float life=sin(roomTime*.07+rb*30.)*.5+.5;
          float bead=smoothstep(br,br*.5,length(bc))*step(.45-.25*rainAmount,rb)*life;
          vec2 lens=bc/br*bead*.4;
          vec4 a1=runs(p,1.7,roomTime,3.),a2=runs(p+vec2(.37,1.3),2.4,roomTime*1.2,11.);
          float drop=max(a1.z,a2.z),trail=max(a1.w,a2.w);
          lens+=a1.xy+a2.xy;
          float wet=clamp(drop+bead,0.,1.);
          // Garden behind this point of glass, along the view ray, bent by the drop.
          vec3 ray=normalize(vW-cameraPosition);
          // A drop is a tiny lens: it flips and shrinks what lies behind it.
          ray.xy+=lens*.35;
          float tt=(gardenPlane.w-vW.z)/ray.z;
          vec3 hit=vW+ray*tt;
          // The picture is decoded to linear light; this material writes
          // display values, so encode it back (gamma 2.2 is close enough).
          vec3 behind=pow(texture2D(garden,vec2(hit.x/gardenPlane.x+.5,(hit.y-gardenPlane.z)/gardenPlane.y+.5)).rgb,vec3(1./2.2))*vec3(.8,.84,.92);
          behind=behind*(.95+1.6*stormFlash)+vec3(.05,.06,.09)*stormFlash;
          // Condensation thicker toward the bottom, wiped clear along trails.
          float mist=(.12+.1*smoothstep(4.,-3.,p.y))*(1.-.85*trail)*(.8+.2*sin(p.x*3.1+p.y*1.7));
          vec3 col=vec3(.16,.19,.25)*(1.+stormFlash*2.)*mist;
          float alpha=mist*.55;
          // Bright, flipped view inside each drop, a dark meniscus at its edge.
          float rim=smoothstep(.55,1.,length(lens));
          col=mix(col,behind*1.25*(1.-.75*rim),wet*.92);
          alpha=mix(alpha,.95,wet);
          // Candle glint on the near side of each drop, a cool rim from the sky.
          vec3 n=normalize(vec3(lens,1.));
          float warm=pow(max(dot(n,normalize(vec3(-.35,-.45,.82))),0.),60.)+.7*pow(max(dot(n,normalize(vec3(.4,-.4,.82))),0.),60.);
          col+=vec3(1.,.74,.42)*warm*wet*.8*(1.-stormFlash);
          col+=vec3(.6,.7,.95)*rim*wet*stormFlash*.9;
          col=mix(col,vec3(.05,.045,.04),lead);
          gl_FragColor=vec4(col,max(alpha,lead*.95));
        }`
    }));
    const paneShape = arch(new THREE.Shape(), WIN.x, WIN.w, WIN.sill, WIN.spring, WIN.apex);
    mesh(new THREE.ShapeGeometry(paneShape, 16), glassMat).position.z = ROOM.back - .35;

    // Lightning through the window: the leaded shape of the glass thrown
    // across the floor toward the table for the length of each flash.
    {
      const [c, x] = canvas(256, 512);
      x.fillStyle = '#000'; x.fillRect(0, 0, 256, 512);
      x.fillStyle = '#fff';
      const s = 256 / WIN.w, oy = WIN.apex;
      const lit = new Path2D();
      const pts = [];
      arch({moveTo: (a, b) => pts.push([a, b]), lineTo: (a, b) => pts.push([a, b]), closePath() {}}, WIN.x, WIN.w, WIN.sill, WIN.spring, WIN.apex);
      pts.forEach(([a, b], i) => lit[i ? 'lineTo' : 'moveTo']((a - WIN.x + WIN.w / 2) * s, (oy - b) * 512 / (WIN.apex - WIN.sill)));
      x.fill(lit);
      x.strokeStyle = '#000'; x.lineWidth = 3;
      for (let k = -20; k < 20; k++) { x.beginPath(); x.moveTo(k * 30, 0); x.lineTo(k * 30 + 300, 512); x.stroke(); x.beginPath(); x.moveTo(k * 30, 0); x.lineTo(k * 30 - 300, 512); x.stroke(); }
      x.lineWidth = 12; for (const u of [1 / 3, 2 / 3]) { x.beginPath(); x.moveTo(256 * u, 120); x.lineTo(256 * u, 512); x.stroke(); }
      x.beginPath(); x.moveTo(0, (oy - 1.4) * 512 / (WIN.apex - WIN.sill)); x.lineTo(256, (oy - 1.4) * 512 / (WIN.apex - WIN.sill)); x.stroke();
      const m = basic({map: tex(c, null), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: '#9fb6ff', opacity: 0, fog: false});
      const pool = mesh(new THREE.PlaneGeometry(7.5, 11), m); pool.rotation.set(-Math.PI / 2, 0, Math.PI);
      pool.position.set(WIN.x, floorY + .03, ROOM.back + 6.2);
      pool.userData.keepFloor = true;
      motions.push(() => { m.opacity = Math.min(.55, flash.value * .5); pool.visible = flash.value > .02; });
    }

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
      shader.uniforms.roomTime = time; shader.uniforms.rainWind = weather.wind;
      shader.vertexShader = 'uniform float roomTime,rainWind;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        {
          float hang = clamp(1. - uv.y, 0., 1.);
          float pleat = sin(uv.x * 34.) * .22;
          float breathe = sin(roomTime * .55 + uv.x * 2.1) * .5 + sin(roomTime * .23 + 1.3) * .5;
          transformed.z += pleat + hang * hang * (.65 * breathe + .18 * sin(roomTime * 1.7 + uv.x * 9. + uv.y * 6.));
          transformed.x += hang * hang * .25 * sin(roomTime * .41 + uv.y * 3.);
          // A draught through the old frame when the wind gusts.
          transformed.z += hang * hang * rainWind * .9 * (.6 + .4 * sin(roomTime * 3.1 + uv.x * 5.));
        }
      `).replace('#include <beginnormal_vertex>', `
        #include <beginnormal_vertex>
        objectNormal = normalize(vec3(-cos(uv.x * 34.) * 7.48 * .22 * 0.12, 0., 1.));
      `);
    };
    curtainMat.customProgramCacheKey = () => 'manor-curtain-v2';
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
      const hc = mesh(new THREE.PlaneGeometry(14, depth), finish.plaster, hall); hc.rotation.x = Math.PI / 2; hc.position.set(DOOR.x, floorY + 12, z0 - depth / 2);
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
    // Sizes are life size against the card table (felt about 0.9 m above
    // the floor, so about 5.5 units a metre). The figure fills about 73% of
    // its picture and its feet sit 86% of the way down, so the lady's
    // 12.4-unit card is a 1.65 m woman, the butler 1.78 m, the girl 1.2 m.
    // They are staggered so that something stirs every half minute or so.
    const ghostMats = {};
    // Material.clone() does not copy onBeforeCompile, so each copy is given
    // the ripple and shimmer again.
    const ghostCopy = file => {
      const src = ghostMat(file), m = keep(src.clone());
      m.onBeforeCompile = src.onBeforeCompile; m.customProgramCacheKey = src.customProgramCacheKey;
      // Ghosts are never cut away with the near walls: one drifting along
      // a side wall would otherwise vanish as the view turns toward it.
      m.userData.keepRoomShell = true;
      return m;
    };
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
      const m = mesh(new THREE.PlaneGeometry(w, h), ghostCopy('manor-ghost-' + name + '.webp'));
      m.renderOrder = 3; m.visible = false; m.userData.keepRoomShell = true;
      ghosts.push({m, path, period, offset, walk, peak, faces});
      return m;
    };
    // The lady in the garden, small and far, crossing behind the gravestones.
    ghost('lady', 6.2, 12.4, -1, t => [7 - 15 * t, 1.3, -34], 74, 20, 26, .8);
    // The lady again, crossing the hall beyond the door, life size.
    ghost('lady', 6.2, 12.4, -1, t => [DOOR.x + 4.5 - 9 * t, floorY + 4.8, ROOM.back - 4.5], 74, 58, 9, 1.1);
    // The butler carries his candelabra the other way down the hall.
    ghost('butler', 6.7, 13.4, -1, t => [DOOR.x - 4.5 + 9 * t, floorY + 5.1, ROOM.back - 6.5], 113, 12, 12, 1);
    // A little girl with her doll wanders along the back wall, past the piano.
    ghost('child', 4.6, 9.1, 1, t => [-14 + 10 * t, floorY + 3.6, -13.2], 97, 37, 12, .85);
    // A hooded wraith drifts high across the room behind the dealer.
    ghost('wraith', 9, 9, 1, t => [-16 + 32 * t, 5.2 + .8 * Math.sin(t * 6.28), -10 + 2 * Math.sin(t * 3.14)], 131, 88, 20, .55);
    // Inside the room, around and behind the player. Offsets are staggered
    // so that a figure is about somewhere most of the time.
    // The butler walks the length of the left wall, past the sconces.
    ghost('butler', 6.7, 13.4, -1, t => [-14.6, floorY + 5.1, 14 - 24 * t], 89, 30, 16, .8);
    // The lady glides down the right wall toward the fireplace.
    ghost('lady', 6.2, 12.4, -1, t => [14.6, floorY + 4.8, -9 + 23 * t], 83, 66, 17, .8);
    // The girl skips along the bookcases behind the player.
    ghost('child', 4.6, 9.1, 1, t => [-11 + 22 * t, floorY + 3.6, 15.6], 67, 44, 11, .75);
    // A wraith rises out of the hearth rug and fades into the ceiling.
    ghost('wraith', 9, 9, 1, t => [1.5 * Math.sin(t * 4), floorY + 3 + 12 * t, 12.5], 101, 15, 12, .5);
    if (!phone) {
      // One more drifts slowly over the table, high under the chandelier.
      ghost('wraith', 8, 8, -1, t => [13 - 26 * t, 9.5 + .6 * Math.sin(t * 9), 3 + 3 * Math.sin(t * 2)], 109, 60, 24, .4);
      // And the butler, far off among the gravestones.
      ghost('butler', 6.7, 13.4, 1, t => [-9 + 17 * t, 1.9, -37], 97, 5, 30, .7);
    }
    // A face at the glass, shown by the lightning motion after some strikes.
    const face = mesh(new THREE.PlaneGeometry(3.4, 3.4), ghostCopy('manor-ghost-face.webp'));
    face.position.set(WIN.x - 1.9, 3, ROOM.back - .5); face.visible = false; face.renderOrder = 3;
    const extra = {face};
    const ghostStep = t => {
      for (const s of ghosts) {
        const cycle = (t + s.offset) % s.period, k = cycle / s.walk;
        if (k > 1) { s.m.visible = false; continue; }
        const [x, y, z] = s.path(k), a = s.path(Math.min(1, k + .01)), b = s.path(Math.max(0, k - .01));
        // Each figure turns to face the viewer, so the ones down the side
        // walls are not seen edge-on, and faces the way it is moving
        // across the view.
        const turn = Math.atan2(camera.x - x, camera.z - z);
        s.m.rotation.y = turn;
        const dir = Math.sign((a[0] - b[0]) * Math.cos(turn) - (a[2] - b[2]) * Math.sin(turn)) || 1;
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

    // ---- The fireplace wall, behind the player -------------------------
    // A papered chimney breast with a carved stone surround, a low dying
    // fire, a mantel with a clock and candlesticks and a tarnished mirror
    // above; bookcases either side. Turning around from the seat shows the
    // wall from the floor to about mantel height, so the fire and mantel
    // carry it and the mirror is the reward for looking up.
    const hearth = new THREE.Group(); hearth.name = 'manor-hearth'; add(hearth);
    const FZ = ROOM.front - CHIM.d; // front face of the chimney breast
    const fireTop = floorY + 3.3, fireW = 3.4;
    {
      // Breast faces, papered to match the room, with the firebox cut out.
      const hole = arch(new THREE.Path(), 0, fireW, floorY, fireTop - .9, fireTop);
      const face = wallPiece(CHIM.w, [hole], wallMat); face.rotation.y = Math.PI; face.position.z = FZ;
      for (const side of [-1, 1]) {
        const s2 = wallPiece(CHIM.d, [], wallMat); s2.rotation.y = side * Math.PI / 2; s2.position.set(side * CHIM.w / 2, 0, ROOM.front - CHIM.d / 2);
      }
      // Sooty firebox: back, sides and a sloping throat.
      const soot = std({color: '#140d0a', roughness: 1});
      const back = mesh(new THREE.PlaneGeometry(fireW, fireTop - floorY), soot, hearth); back.rotation.y = Math.PI; back.position.set(0, (fireTop + floorY) / 2, ROOM.front - .25);
      for (const side of [-1, 1]) {
        const w2 = mesh(new THREE.PlaneGeometry(CHIM.d - .25, fireTop - floorY), soot, hearth);
        w2.rotation.y = side * Math.PI / 2; w2.position.set(-side * fireW / 2, (fireTop + floorY) / 2, ROOM.front - .25 - (CHIM.d - .25) / 2);
      }
      const throat = mesh(new THREE.PlaneGeometry(fireW, CHIM.d), soot, hearth); throat.rotation.x = Math.PI / 2; throat.position.set(0, fireTop - .45, ROOM.front - CHIM.d / 2);
      // Carved surround: a flat stone frame with an arched opening,
      // pilasters with capitals, and a mahogany mantel shelf on corbels.
      const outer = new THREE.Shape();
      outer.moveTo(-3.1, floorY); outer.lineTo(3.1, floorY); outer.lineTo(3.1, floorY + 4.6); outer.lineTo(-3.1, floorY + 4.6); outer.closePath();
      outer.holes.push(arch(new THREE.Path(), 0, fireW, floorY, fireTop - .9, fireTop, true));
      const surround = mesh(new THREE.ExtrudeGeometry(outer, {depth: .3, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 2, curveSegments: 6}), finish.stone, hearth);
      surround.rotation.y = Math.PI; surround.position.z = FZ - .02;
      for (const side of [-1, 1]) {
        const pil = mesh(new THREE.BoxGeometry(.55, 4.2, .28), finish.stone, hearth); pil.position.set(side * 2.75, floorY + 2.1, FZ - .42);
        const cap = mesh(new THREE.BoxGeometry(.8, .3, .42), finish.stone, hearth); cap.position.set(side * 2.75, floorY + 4.3, FZ - .45);
        const cor = mesh(new THREE.BoxGeometry(.4, .5, .5), finish.mahogany, hearth); cor.position.set(side * 2.75, floorY + 4.62, FZ - .5);
      }
      const shelf = mesh(new THREE.BoxGeometry(7.2, .24, 1.1), finish.mahogany, hearth); shelf.position.set(0, floorY + 4.98, FZ - .45);
      const lip = mesh(new THREE.BoxGeometry(7.3, .1, .1), finish.gilt, hearth); lip.position.set(0, floorY + 4.86, FZ - 1.02);
      // Keystone and a carved frieze panel above the opening.
      const key = mesh(new THREE.BoxGeometry(.55, .7, .3), finish.stone, hearth); key.position.set(0, fireTop + .2, FZ - .4);
      // Hearth slab in front.
      const slab = mesh(new THREE.BoxGeometry(7.4, .14, 2), finish.stone, hearth); slab.position.set(0, floorY + .07, FZ - 1);
      slab.userData.keepFloor = true;
      // Fender and fire irons in black iron.
      const iron = std({color: '#16130f', roughness: .45, metalness: .8});
      const fender = mesh(new THREE.BoxGeometry(4.6, .28, .08), iron, hearth); fender.position.set(0, floorY + .28, FZ - 1.75);
      for (const side of [-1, 1]) { const e = mesh(new THREE.BoxGeometry(.08, .28, 1.3), iron, hearth); e.position.set(side * 2.3, floorY + .28, FZ - 1.12); }
      const stand = new THREE.Group(); stand.position.set(-3.6, floorY + .14, FZ - 1.2); hearth.add(stand);
      mesh(new THREE.CylinderGeometry(.03, .03, 2.1, 6), iron, stand).position.y = 1.05;
      mesh(new THREE.CylinderGeometry(.22, .26, .06, 12), iron, stand).position.y = .03;
      for (const a of [-.25, 0, .25]) { const tool = mesh(new THREE.CylinderGeometry(.018, .018, 1.8, 5), iron, stand); tool.position.set(Math.sin(a) * .2, 1.05, Math.cos(a) * .08); tool.rotation.z = a * .3; }
      mesh(new THREE.TorusGeometry(.12, .02, 5, 12), finish.brass, stand).position.y = 2.12;

      // Iron grate, three charred logs and a bed of coals.
      const grate = new THREE.Group(); grate.position.set(0, floorY, ROOM.front - .85); hearth.add(grate);
      const bars = add(new THREE.InstancedMesh(geo(new THREE.BoxGeometry(.05, .7, .05)), iron, 9), grate);
      const d = new THREE.Object3D();
      for (let i = 0; i < 9; i++) { d.position.set(-1.2 + i * .3, .65, -.45); d.updateMatrix(); bars.setMatrixAt(i, d.matrix); }
      mesh(new THREE.BoxGeometry(2.7, .06, .9), iron, grate).position.y = .32;
      mesh(new THREE.BoxGeometry(2.7, .06, .06), iron, grate).position.set(0, 1, -.45);
      const charred = std({color: '#1b0f09', roughness: .95, emissive: '#5a1a04', emissiveIntensity: .25});
      for (const [x, y, z, rz, ry, len] of [[-.4, .55, .05, .08, .25, 2.1], [.45, .58, -.1, -.1, -.3, 2], [0, .85, -.05, .02, .05, 1.8]]) {
        const log = mesh(new THREE.CylinderGeometry(.16, .19, len, 9), charred, grate); log.position.set(x, y, z); log.rotation.set(0, ry, Math.PI / 2 + rz);
      }
      const coalMat = keep(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {roomTime: time},
        vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `uniform float roomTime;varying vec2 vUv;
          float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}
          void main(){
            vec2 g=vUv*vec2(16.,6.);vec2 id=floor(g),q=fract(g)-.5;
            float r=h(id),lump=smoothstep(.5,.15,length(q+vec2(r-.5,fract(r*9.)-.5)*.3));
            float pulse=.55+.45*sin(roomTime*(.7+r*1.3)+r*40.);
            float edge=smoothstep(0.,.2,vUv.x)*(1.-smoothstep(.8,1.,vUv.x))*smoothstep(0.,.25,vUv.y)*(1.-smoothstep(.75,1.,vUv.y));
            float a=lump*pulse*edge;
            gl_FragColor=vec4(mix(vec3(.55,.08,0.),vec3(1.,.45,.08),pulse*lump)*a*1.4,a);
          }`
      }));
      coalMat.userData.keepRoomShell = true;
      const coals = mesh(new THREE.PlaneGeometry(2.6, .9), coalMat, grate); coals.rotation.x = -Math.PI / 2; coals.position.y = .4;
      // Low flames licking up from the logs: crossed cards, one draw call.
      const flameCount = 5, seeds = new Float32Array(flameCount);
      for (let i = 0; i < flameCount; i++) seeds[i] = random() * 10;
      const fg = geo(new THREE.PlaneGeometry(1, 1)); fg.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 1));
      const fireMat = keep(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: {roomTime: time},
        vertexShader: 'attribute float seed;varying vec2 vUv;varying float vS;void main(){vUv=uv;vS=seed;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
        fragmentShader: `uniform float roomTime;varying vec2 vUv;varying float vS;
          void main(){
            float t=roomTime,y=vUv.y,x=(vUv.x-.5)*2.;
            float wob=(.16*sin(y*6.-t*5.3+vS)+.08*sin(y*13.-t*8.7+vS*2.))*y;
            float wdt=(1.-y)*(.55+.15*sin(t*4.1+vS*3.));
            float body=1.-smoothstep(wdt*.35,wdt,abs(x-wob));
            float lick=.6+.4*sin(y*9.-t*10.+vS*5.)*sin(x*4.+t*2.7+vS);
            float a=body*smoothstep(0.,.1,y)*(1.-smoothstep(.25,.95,y))*lick;
            vec3 c=mix(vec3(.9,.25,.03),vec3(1.,.78,.38),(1.-y)*(1.-abs(x-wob)/max(wdt,.01)));
            gl_FragColor=vec4(c*a*1.5,a);
          }`
      }));
      fireMat.userData.keepRoomShell = true;
      const fire = add(new THREE.InstancedMesh(fg, fireMat, flameCount), grate); fire.frustumCulled = false;
      for (let i = 0; i < flameCount; i++) {
        d.position.set(-.9 + i * .45, 1.35, -.05); d.rotation.set(0, (i % 2 ? .6 : -.6), 0); d.scale.set(1.1, 1.7 + random() * .6, 1); d.updateMatrix(); fire.setMatrixAt(i, d.matrix);
      }
      d.rotation.set(0, 0, 0);
      // The fire's own warm light, low and flickering, and its glow.
      const fireLight = new THREE.PointLight('#ff7a30', 24, 17, 2); fireLight.position.set(0, floorY + 1.3, FZ - 1.4); hearth.add(fireLight);
      // The light dances with the flames, so the shadows of the fire irons,
      // the fender and the mantel ornaments move on the hearth and walls.
      motions.push(t => {
        fireLight.intensity = 24 * (.85 + .1 * Math.sin(t * 9.1) + .07 * Math.sin(t * 15.7 + 1) + .05 * Math.sin(t * 3.3));
        fireLight.position.set(.45 * Math.sin(t * 2.3) + .2 * Math.sin(t * 6.1 + 1), floorY + 1.3 + .25 * Math.sin(t * 4.7) + .1 * Math.sin(t * 11.3), FZ - 1.4 + .15 * Math.sin(t * 3.1));
      });
      halos.push([0, floorY + 1.2, FZ - .3, 4.2, 2.6]);

      // Mantel: a bracket clock, two candlesticks, a pair of vases.
      const top = floorY + 5.1;
      const clock = new THREE.Group(); clock.position.set(0, top, FZ - .45); hearth.add(clock);
      mesh(new THREE.BoxGeometry(1, 1.25, .5), finish.mahogany, clock).position.y = .62;
      const dome = mesh(new THREE.SphereGeometry(.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), finish.mahogany, clock); dome.position.y = 1.25; dome.scale.set(1, .5, .5);
      const dial = mesh(new THREE.CircleGeometry(.34, 28), std({color: '#ddd2b4', roughness: .5}), clock); dial.position.set(0, .75, -.26); dial.rotation.y = Math.PI;
      mesh(new THREE.TorusGeometry(.36, .03, 6, 28), finish.brass, clock).position.set(0, .75, -.26);
      for (const [len, a] of [[.22, -.42], [.3, -2.6]]) {
        const hand = new THREE.Group(); hand.position.set(0, .75, -.28); hand.rotation.z = a; clock.add(hand);
        mesh(new THREE.BoxGeometry(.025, len, .01), basic({color: '#100b06'}), hand).position.y = len / 2;
      }
      for (const side of [-1, 1]) {
        candelabra(side * 2.55, top, FZ - .45, 3, .62);
        const vase = mesh(new THREE.LatheGeometry([[0, 0], [.16, .02], [.12, .18], [.2, .45], [.09, .7], [.12, .78]].map(([a, b]) => new THREE.Vector2(a, b)), 14), std({color: '#2a3b3a', roughness: .3, metalness: .15}), hearth);
        vase.position.set(side * 1.35, top, FZ - .4); vase.scale.setScalar(1.1);
      }

      // Overmantel mirror in a heavy gilt frame: a live mirror. Whenever
      // the glass is on screen the room is drawn again from the reflected
      // viewpoint (the same way a still pond or a shop window works in a
      // film), so the reflection moves with the viewer and shows the
      // candles, the storm and the ghosts as they happen. Old silvering:
      // a little soft and dim, foxed at the edges.
      const MW = 4.2, MH = 5.4, MY = top + .4 + MH / 2;
      const [mc, mx] = canvas(256, 512);
      mx.fillStyle = '#000'; mx.fillRect(0, 0, 256, 512);
      for (let i = 0; i < 90; i++) {
        const edge = random() < .7, r = 4 + random() * (random() < .2 ? 36 : 12);
        const px = edge ? (random() < .5 ? random() * 46 : 210 + random() * 46) : random() * 256;
        const py = edge && random() < .4 ? (random() < .5 ? random() * 40 : 472 + random() * 40) : random() * 512;
        const g2 = mx.createRadialGradient(px, py, 0, px, py, r); g2.addColorStop(0, '#ffffffaa'); g2.addColorStop(1, '#ffffff00');
        mx.fillStyle = g2; mx.fillRect(px - r, py - r, r * 2, r * 2);
      }
      const RW = phone ? 384 : 640, RH = Math.round(RW * MH / MW);
      const reflection = keep(new THREE.WebGLRenderTarget(RW, RH, {type: THREE.HalfFloatType}));
      const silver = keep(new THREE.ShaderMaterial({
        uniforms: {tReflect: {value: reflection.texture}, textureMatrix: {value: new THREE.Matrix4()}, live: {value: 0},
          texel: {value: new THREE.Vector2(1 / RW, 1 / RH)}, foxing: {value: tex(mc, null, false)}, roomTime: time},
        vertexShader: `uniform mat4 textureMatrix;varying vec4 vProj;varying vec2 vUv;
          void main(){vUv=uv;vProj=textureMatrix*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform sampler2D tReflect,foxing;uniform float live,roomTime;uniform vec2 texel;varying vec4 vProj;varying vec2 vUv;
          void main(){
            vec2 st=vProj.xy/vProj.w;
            // Old plate glass is not quite flat.
            st+=.0012*vec2(sin(vUv.y*21.+sin(vUv.x*7.)),sin(vUv.x*15.+vUv.y*4.));
            vec3 col=vec3(.02,.018,.02);
            if(live>.5){
              col=texture2D(tReflect,st).rgb*.52;
              col+=(texture2D(tReflect,st+texel*vec2(1.2,.6)).rgb+texture2D(tReflect,st-texel*vec2(1.2,.6)).rgb
                +texture2D(tReflect,st+texel*vec2(-.6,1.2)).rgb+texture2D(tReflect,st-texel*vec2(-.6,1.2)).rgb)*.12;
            }
            float fox=texture2D(foxing,vUv).r;
            col=col*vec3(.84,.81,.75)*(1.-.75*fox)+vec3(.03,.026,.022)*fox;
            vec2 e=min(vUv,1.-vUv);
            col*=smoothstep(0.,.08,min(e.x,e.y*1.3))*.3+.7;
            gl_FragColor=vec4(col,1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      }));
      const glass = mesh(new THREE.PlaneGeometry(MW, MH), silver, hearth); glass.rotation.y = Math.PI; glass.position.set(0, MY, FZ - .06);
      mirror = {glass, material: silver, only: []};
      {
        // Reflected camera with an oblique near plane on the glass, after
        // the three.js Reflector example.
        const plane = new THREE.Plane(), normal = new THREE.Vector3(), at = new THREE.Vector3(), eye = new THREE.Vector3();
        const turn = new THREE.Matrix4(), look = new THREE.Vector3(), view = new THREE.Vector3(), aim = new THREE.Vector3();
        const clip = new THREE.Vector4(), q = new THREE.Vector4(), virtual = new THREE.PerspectiveCamera();
        const bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
        let last = -1;
        glass.onBeforeRender = (renderer, scene, camera) => {
          // Not while a cube probe, a shadow or an effect pass is drawing.
          const current = renderer.getRenderTarget();
          if (scene.overrideMaterial || current?.isWebGLCubeRenderTarget || !camera.isPerspectiveCamera) return;
          // At most every other room frame on phones, every frame otherwise.
          const now = performance.now();
          if (now - last < (phone ? 70 : 30)) return;
          at.setFromMatrixPosition(glass.matrixWorld); eye.setFromMatrixPosition(camera.matrixWorld);
          turn.extractRotation(glass.matrixWorld); normal.set(0, 0, 1).applyMatrix4(turn);
          view.subVectors(at, eye);
          if (view.dot(normal) > 0) return;
          last = now;
          view.reflect(normal).negate().add(at);
          turn.extractRotation(camera.matrixWorld);
          look.set(0, 0, -1).applyMatrix4(turn).add(eye);
          aim.subVectors(at, look).reflect(normal).negate().add(at);
          virtual.position.copy(view);
          virtual.up.set(0, 1, 0).applyMatrix4(turn).reflect(normal);
          virtual.lookAt(aim); virtual.far = camera.far;
          virtual.updateMatrixWorld(); virtual.projectionMatrix.copy(camera.projectionMatrix);
          silver.uniforms.textureMatrix.value.copy(bias).multiply(virtual.projectionMatrix).multiply(virtual.matrixWorldInverse).multiply(glass.matrixWorld);
          plane.setFromNormalAndCoplanarPoint(normal, at).applyMatrix4(virtual.matrixWorldInverse);
          clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
          const p = virtual.projectionMatrix.elements;
          q.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
          clip.multiplyScalar(2 / clip.dot(q));
          p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1; p[14] = clip.w;
          const clipping = renderer.localClippingEnabled, shadows = renderer.shadowMap.autoUpdate, xr = renderer.xr.enabled;
          glass.visible = false; for (const g of mirror.only) g.visible = g.userData.want;
          renderer.localClippingEnabled = false; renderer.shadowMap.autoUpdate = false; renderer.xr.enabled = false;
          try {
            renderer.setRenderTarget(reflection);
            renderer.state.buffers.depth.setMask(true);
            if (renderer.autoClear === false) renderer.clear();
            renderer.render(scene, virtual);
          } finally {
            renderer.localClippingEnabled = clipping; renderer.shadowMap.autoUpdate = shadows; renderer.xr.enabled = xr;
            renderer.setRenderTarget(current);
            if (camera.viewport) renderer.state.viewport(camera.viewport);
            glass.visible = true; for (const g of mirror.only) g.visible = false;
          }
          silver.uniforms.live.value = 1;
        };
      }
      for (const [fx, fy, fw, fh] of [[0, MH / 2 + .28, MW + 1, .56], [0, -MH / 2 - .28, MW + 1, .56], [-MW / 2 - .28, 0, .56, MH], [MW / 2 + .28, 0, .56, MH]]) {
        mesh(new THREE.BoxGeometry(fw, fh, .3), finish.gilt, hearth).position.set(fx, MY + fy, FZ - .15);
      }
      const crest = mesh(new THREE.TorusGeometry(.6, .1, 6, 20, Math.PI), finish.gilt, hearth); crest.position.set(0, MY + MH / 2 + .55, FZ - .15);
      const urn = mesh(new THREE.SphereGeometry(.22, 10, 8), finish.gilt, hearth); urn.position.set(0, MY + MH / 2 + 1.25, FZ - .15);
      // Now and then someone stands across the room, behind the table,
      // though only the mirror shows them: these figures are drawn in the
      // reflection alone.
      for (const [name, w, h, every, offset, x0, z0, lift] of [['lady', 6.2, 12.4, 71, 23, 3, -9, -1.4], ['butler', 6.7, 13.4, 83, 51, -3.5, -10, -1.6], ['child', 4.6, 9.1, 97, 7, 1.5, -8, -.95]]) {
        const g = mesh(new THREE.PlaneGeometry(w, h), ghostCopy('manor-ghost-' + name + '.webp'), hearth);
        g.renderOrder = 3; g.visible = false; g.userData.want = false;
        mirror.only.push(g);
        motions.push(t => {
          const k = ((t + offset) % every) / 10;
          g.userData.want = k < 1;
          if (k < 1) {
            const fade = Math.min(1, k * 5, (1 - k) * 5);
            g.material.opacity = .95 * fade * (.8 + .2 * Math.sin(t * 2.3));
            g.position.set(x0 - Math.sign(x0) * .8 * k, floorY + h / 2 + lift + .15 * Math.sin(t * 1.3 + offset), z0);
          }
        });
      }

      // Bookcases either side of the breast, books in one draw call.
      const caseW = 6, caseH = 12.4, caseD = 1.3, shelves = [0, 1.95, 3.9, 5.85, 7.8, 9.75];
      const carcass = [];
      for (const side of [-1, 1]) {
        const cx = side * (CHIM.w / 2 + .25 + caseW / 2), cz = ROOM.front - caseD / 2;
        carcass.push([cx - caseW / 2, floorY + caseH / 2, cz, .22, caseH, caseD], [cx + caseW / 2, floorY + caseH / 2, cz, .22, caseH, caseD]);
        carcass.push([cx, floorY + .3, cz - .05, caseW + .1, .6, caseD + .1], [cx, floorY + caseH - .2, cz - .1, caseW + .5, .4, caseD + .3], [cx, floorY + caseH + .1, cz - .15, caseW + .7, .2, caseD + .4]);
        for (const y of shelves.slice(1)) carcass.push([cx, floorY + .6 + y, cz, caseW, .12, caseD]);
        const backboard = mesh(new THREE.PlaneGeometry(caseW, caseH), finish.darkWood); backboard.rotation.y = Math.PI; backboard.position.set(cx, floorY + caseH / 2, ROOM.front - .03);
      }
      const box = geo(new THREE.BoxGeometry(1, 1, 1));
      const parts = add(new THREE.InstancedMesh(box, finish.mahogany, carcass.length));
      carcass.forEach(([x, y, z, w, hh, dd], i) => { d.position.set(x, y, z); d.scale.set(w, hh, dd); d.updateMatrix(); parts.setMatrixAt(i, d.matrix); });
      // Spines: dark leathers with gilt bands, drawn once and tinted per book.
      const [bc, bx] = canvas(64, 256);
      bx.fillStyle = '#d8d0c4'; bx.fillRect(0, 0, 64, 256);
      bx.fillStyle = '#ffe3a0'; for (const y of [22, 30, 214, 222]) bx.fillRect(0, y, 64, 4);
      bx.fillRect(18, 90, 28, 40);
      for (let i = 0; i < 400; i++) { bx.fillStyle = random() < .5 ? '#00000018' : '#ffffff10'; bx.fillRect(random() * 64, random() * 256, 2, 3); }
      const bookMat = std({map: tex(bc, null), roughness: .75});
      const books = [], palette = ['#5a1a1a', '#1e3a2a', '#1c2745', '#4a3020', '#2a1c14', '#6b5236', '#3b1530', '#141414', '#56442a'];
      for (const side of [-1, 1]) {
        const cx = side * (CHIM.w / 2 + .25 + caseW / 2);
        shelves.forEach(y => {
          let x = cx - caseW / 2 + .2;
          const end = cx + caseW / 2 - .2;
          let gapAt = random() < .4 ? cx + (random() - .5) * 3 : 99;
          while (x < end - .12) {
            const w = .1 + random() * .13, hh = 1.05 + random() * .6, dd = .7 + random() * .3;
            if (Math.abs(x - gapAt) < .7) {
              // The gap holds a short stack of books lying flat.
              if (gapAt < 98) for (let k = 0; k < 3; k++) books.push([gapAt + (random() - .5) * .15, floorY + .72 + y + k * .13, ROOM.front - .65, .95 - k * .08, .12, .7, 0, palette[Math.floor(random() * palette.length)], true]);
              gapAt = 99; x += .2; continue;
            }
            if (x + w > end) break;
            const lean = x + w > end - .4 && random() < .5 ? -.28 : 0;
            books.push([x + w / 2, floorY + .66 + y + hh / 2, ROOM.front - .2 - dd / 2, w, hh, dd, lean, palette[Math.floor(random() * palette.length)]]);
            x += w + .01;
          }
        });
      }
      const bookInst = add(new THREE.InstancedMesh(box, bookMat, books.length));
      const color = new THREE.Color();
      books.forEach(([x, y, z, w, hh, dd, lean, col, flat], i) => {
        d.position.set(x, y, z); d.rotation.set(0, flat ? .1 * (random() - .5) : 0, lean); d.scale.set(w, hh, dd); d.updateMatrix(); bookInst.setMatrixAt(i, d.matrix);
        bookInst.setColorAt(i, color.set(col));
      });
      d.rotation.set(0, 0, 0);
      // A library ladder leaning on the right-hand case.
      const ladder = new THREE.Group(); ladder.position.set(CHIM.w / 2 + 4.4, floorY, ROOM.front - CHIM.d - 1.32); ladder.rotation.x = .12; hearth.add(ladder);
      for (const lx of [-.45, .45]) mesh(new THREE.BoxGeometry(.1, 11, .14), finish.darkWood, ladder).position.set(lx, 5.5, 0);
      const rungs = add(new THREE.InstancedMesh(box, finish.brass, 10), ladder);
      for (let i = 0; i < 10; i++) { d.position.set(0, .8 + i * 1.05, 0); d.scale.set(.9, .05, .05); d.updateMatrix(); rungs.setMatrixAt(i, d.matrix); }
      d.scale.set(1, 1, 1);
    }

    const sconceGutter = {value: 0};
    // ---- Sconces down the side walls ------------------------------------
    // Two brass candle sconces on each long wall, each throwing a pool of
    // warm light on the paper, so the walls stop falling to black.
    {
      const spots = [];
      for (const side of [-1, 1]) for (const z of [1.5, 11]) spots.push([side, z]);
      const d = new THREE.Object3D();
      const plate = add(new THREE.InstancedMesh(geo(new THREE.CylinderGeometry(.32, .32, .08, 16)), finish.brass, spots.length));
      const arm = add(new THREE.InstancedMesh(geo(new THREE.CylinderGeometry(.04, .04, .7, 8)), finish.brass, spots.length));
      const cup = add(new THREE.InstancedMesh(geo(new THREE.CylinderGeometry(.16, .07, .16, 12)), finish.brass, spots.length));
      // The wash is drawn by a shader, not a painted disc: a soft pool that
      // breathes with the flame, drifts as the flame sways, and the cup and
      // arm throw a fan of shadow down the paper that swings the other way.
      const washMat = keep(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: {roomTime: time, stormFlash: flash, gutterNow: sconceGutter},
        vertexShader: `varying vec2 vWall;varying float vPhase;
          void main(){
            // Wall metres from the flame (the plane is 7 wide, 8 tall and
            // centred .4 below the flame).
            vWall=vec2(position.x*7.,position.y*8.-.4);
            #ifdef USE_INSTANCING_COLOR
            vPhase=instanceColor.r*6.283;
            #else
            vPhase=0.;
            #endif
            vec4 p=vec4(position,1.);
            #ifdef USE_INSTANCING
            p=instanceMatrix*p;
            #endif
            gl_Position=projectionMatrix*modelViewMatrix*p;
          }`,
        fragmentShader: `uniform float roomTime,stormFlash,gutterNow;varying vec2 vWall;varying float vPhase;
          void main(){
            float t=roomTime,p=vPhase;
            // Same rhythm as the candle flames: height flicker and lean.
            float h=.14+.028*sin(t*7.+p*5.+sin(3.*t+p))+.018*sin(t*13.+p);
            float sway=.16*sin(t*1.9+p)+.07*sin(t*4.3+p*2.)+.04*sin(t*9.1+p*3.);
            float glow=(h/.14)*(1.-.6*gutterNow);
            vec2 f=vWall-vec2(sway*.35,0.);
            // A wide soft pool, taller than wide, brighter above the flame.
            float pool=exp(-dot(f*vec2(.62,.48),f*vec2(.62,.48))*1.6);
            pool+=.55*exp(-dot(f*vec2(1.7,1.4),f*vec2(1.7,1.4)));
            pool*=1.+.25*smoothstep(-.2,1.2,f.y);
            // Shadow fan below the cup: it widens with depth and swings
            // opposite the flame, further the lower it falls.
            float below=-vWall.y-.95;
            float w=.22+.42*max(below,0.);
            float cx=-sway*(1.2+1.6*max(below,0.));
            float fan=smoothstep(w,w*.45,abs(vWall.x-cx))*smoothstep(0.,.35,below)*exp(-max(below,0.)*.35);
            // The backplate's own small shadow just above the arm.
            float plate=smoothstep(.55,.25,length((vWall-vec2(-sway*.5,-.85))*vec2(1.,1.6)));
            float lit=pool*(1.-.82*fan)*(1.-.5*plate)*glow;
            float edge=smoothstep(3.5,2.4,abs(vWall.x))*smoothstep(4.4,3.,abs(vWall.y+.4));
            vec3 warm=mix(vec3(1.,.55,.22),vec3(1.,.8,.55),smoothstep(.3,1.,pool));
            gl_FragColor=vec4(warm*lit*edge*.42*(1.-.5*stormFlash),1.);
          }`
      }));
      const wash = add(new THREE.InstancedMesh(geo(new THREE.PlaneGeometry(1, 1)), washMat, spots.length));
      spots.forEach(([side, z], i) => {
        const wx0 = side * ROOM.side;
        d.rotation.set(0, 0, Math.PI / 2); d.position.set(wx0 - side * .04, 2.6, z); d.scale.set(1, 1, 1); d.updateMatrix(); plate.setMatrixAt(i, d.matrix);
        d.position.set(wx0 - side * .38, 2.55, z); d.updateMatrix(); arm.setMatrixAt(i, d.matrix);
        d.rotation.set(0, 0, 0); d.position.set(wx0 - side * .72, 2.62, z); d.updateMatrix(); cup.setMatrixAt(i, d.matrix);
        d.rotation.set(0, -side * Math.PI / 2, 0); d.position.set(wx0 - side * .03, 2.7 + .75 + .14 - .4, z); d.scale.set(7, 8, 1); d.updateMatrix(); wash.setMatrixAt(i, d.matrix); d.scale.set(1, 1, 1);
        candle(wx0 - side * .72, 2.7, z, .75, .07);
        wash.setColorAt(i, new THREE.Color(flames.at(-1).p / 6.283, 0, 0));
      });
    }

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
        bolt.material.map = boltMaps[hit % boltMaps.length];
        weather.flashX.value = strikes[hit].x;
        stormLight.position.x = strikes[hit].x * .6;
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
      sconceGutter.value = g;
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
      const m = basic({map: tex(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: .5, side: THREE.DoubleSide});
      // Each glow turns to face the viewer (so a sconce on a side wall is
      // not seen edge-on) and breathes with its own flame.
      m.onBeforeCompile = shader => {
        shader.uniforms.roomTime = time;
        shader.vertexShader = 'uniform float roomTime;\nvarying float vBreath;\n' + shader.vertexShader.replace('#include <project_vertex>', `
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
          mvPosition.xy += transformed.xy * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
          gl_Position = projectionMatrix * mvPosition;
          float seed = dot(instanceMatrix[3].xyz, vec3(1.7, 3.1, 2.3));
          vBreath = .82 + .12 * sin(roomTime * 7. + seed) + .07 * sin(roomTime * 13. + seed * 1.7);
        `);
        shader.fragmentShader = 'varying float vBreath;\n' + shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb *= vBreath;');
      };
      m.customProgramCacheKey = () => 'manor-halo-v2';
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
            float edge=smoothstep(0.,.25,vUv.x)*(1.-smoothstep(.75,1.,vUv.x))*smoothstep(0.,.3,vUv.y)*(1.-smoothstep(.6,1.,vUv.y));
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
    return {group, motions, update, flash, mirror,
      gutter(at) { gutter = 1; gutterAt = at; },
      playPiano(at) { piano.play(at); },
      lightAnchors: [new THREE.Vector3(-8.3, .9, ROOM.back + 2.2), new THREE.Vector3(6.5, .6, ROOM.back + 2.2), new THREE.Vector3(0, ROOM.ceil - 3.6, -5.5)],
      bounds: {min: [-ROOM.side, floorY, ROOM.back - 50], max: [ROOM.side, ROOM.ceil, ROOM.front]}};
  }

  window.QC21Manor = {build, version: '1.0.0'};
})();
