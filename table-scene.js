/* Queen City 21 — physical table renderer.
 * Three.js r170 (MIT), shipped locally; no network service or game-state writes.
 * Gameplay remains in the accessible DOM. This canvas is only its physical set.
 */
(() => {
  'use strict';
  const scriptURL = document.currentScript?.src || new URL('table-scene.js', location.href).href;
  const libraryURL = new URL('./vendor/three.module.min.js', scriptURL).href;
  const DEN = [1, 5, 25, 100, 500, 1000];
  const DEFAULT_COLORS = ['#e8e1d1', '#b52e39', '#24765a', '#242b32', '#614082', '#d6a13c'];
  const cleanColor = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
  let THREE, renderer, scene, camera, host, table, railMat, woodMat, feltMat, trimMat, edgeMat;
  let roomMat, roomTexture, feltTexture, leatherTexture, woodTexture, environment, carbonTexture, stoneTexture, feltKind='baize';
  let key, rim, glow, stitchLines, roomKey='', frame = 0, resizeObserver, visibleObserver, mounted = false, disposed = false;
  let width = 0, height = 0, lastLook = '', phase = 'bet', mountPromise, rendered = false, frames = 0;
  let shoePile, shoeLip, discardPile, discardTop, rolls = [], looseStacks = [];
  let state = { look: {} }, cameraRest, chipMats = [], chipTextures = [], shadowDirty = true;
  let hidden = false, epoch = 0, lastBack='', backLoad=0, backTexture=null;
  const BACKS={red:'cards/linen-back-bridge.webp',classic:'cards/linen-back-classic.webp',blue:'cards/linen-back-blue.webp',black:'cards/linen-back-black.webp',green:'cards/linen-back-green.webp',worn:'cards/worn-back.webp',gold:'cards/gold-back.webp',modern:'cards/modern-back.webp'};
  const resources = new Set();
  const keep = value => (resources.add(value), value);
  function canvas(w, h = w) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    return [c, c.getContext('2d')];
  }
  function texture(c, repeat) {
    const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  function rng(seed) { return () => ((seed = Math.imul(1664525, seed) + 1013904223 | 0) >>> 0) / 4294967296; }
  function fabric(kind) {
    const [c, x] = canvas(256), noise = rng(kind === 'leather' ? 103 : 41), leather = kind === 'leather';
    x.fillStyle = leather ? '#999999' : '#b8b8b8'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 19000; i++) {
      const b = Math.floor(125 + noise() * 95); x.fillStyle = `rgba(${b},${b},${b},${leather ? .4 : kind === 'baize' ? .78 : .22})`;
      x.fillRect(noise() * 256, noise() * 256, leather ? 1.8 : kind === 'baize' ? 1.4 : .8, leather ? 1.5 : 2.2);
    }
    if(kind==='linen'){
      for(let i=0;i<256;i+=3){x.fillStyle=i%6?'#ffffff0b':'#0000000c';x.fillRect(i,0,1,256);x.fillRect(0,i,256,1);}
    }else if(kind==='diamond'){
      x.strokeStyle='#e9e9e929';x.lineWidth=.85;for(let i=-256;i<512;i+=48){x.beginPath();x.moveTo(i,0);x.lineTo(i+256,256);x.moveTo(i,0);x.lineTo(i-256,256);x.stroke();}
    }else if(kind==='hex'){
      x.strokeStyle='#e4e4e429';x.lineWidth=1;for(let row=-1;row<7;row++)for(let col=-1;col<7;col++){const cx=col*48+(row%2)*24,cy=row*41.57;x.beginPath();for(let n=0;n<=6;n++){const a=n*Math.PI/3+Math.PI/6;const px=cx+Math.cos(a)*27.7,py=cy+Math.sin(a)*27.7;n?x.lineTo(px,py):x.moveTo(px,py);}x.stroke();}
    }else if(kind==='topography'){
      x.strokeStyle='#e6e6e622';x.lineWidth=.85;for(let line=-6;line<28;line++){x.beginPath();for(let i=0;i<=256;i+=3){const y=line*12+Math.sin(i/43+line*.12)*13+Math.sin(i/23+line*.19)*5;i?x.lineTo(i,y):x.moveTo(i,y);}x.stroke();}
    }else if(kind==='velvet'){
      const g=x.createLinearGradient(0,0,256,256);g.addColorStop(0,'#ffffff08');g.addColorStop(.45,'#ffffff00');g.addColorStop(1,'#00000012');x.fillStyle=g;x.fillRect(0,0,256,256);
      x.strokeStyle='#ffffff05';for(let i=0;i<256;i+=2){x.beginPath();x.moveTo(i,0);x.lineTo(i+80,256);x.stroke();}
    }else if(kind==='marble'){
      x.strokeStyle='#f8f8f81b';for(let line=0;line<9;line++){x.lineWidth=line%3===0?3:1;x.beginPath();for(let i=0;i<=256;i+=4){const y=line*34+Math.sin(i/36+line)*18+Math.sin(i/13)*3;i?x.lineTo(i,y):x.moveTo(i,y);}x.stroke();}
    }
    return texture(c, leather ? [8, 2] : ['diamond','hex','topography','marble'].includes(kind) ? [3,3] : kind==='baize' ? [4,4] : [12,12]);
  }
  function carbon(){
    const [c,x]=canvas(128);x.fillStyle='#767a7d';x.fillRect(0,0,128,128);
    for(let row=0;row<16;row++)for(let col=0;col<16;col++){const px=col*8,py=row*8,g=(row+col)%2?x.createLinearGradient(px,py,px+8,py):x.createLinearGradient(px,py,px,py+8);g.addColorStop(0,'#44484a');g.addColorStop(.45,'#b9bdbe');g.addColorStop(1,'#666a6c');x.fillStyle=g;x.fillRect(px,py,7,7);}
    return texture(c,[18,3]);
  }
  function wood() {
    const [c, x] = canvas(512, 128), noise = rng(73);
    x.fillStyle = '#b69a80'; x.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 360; i++) {
      const y = noise() * 128; x.beginPath(); x.moveTo(0, y);
      x.bezierCurveTo(140, y + noise() * 12 - 6, 300, y + noise() * 12 - 6, 512, y + noise() * 3);
      x.strokeStyle = `rgba(45,25,12,${.04 + noise() * .12})`; x.lineWidth = .3 + noise() * 1.8; x.stroke();
    }
    return texture(c, [3, 2]);
  }
  function roomMap(color) {
    const [c, x] = canvas(1024, 512), noise = rng(52);
    let g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#070b0e'); g.addColorStop(.6, '#171b1b'); g.addColorStop(1, '#04080a'); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 9; i++) {
      const px = i * 132 + 31; g = x.createLinearGradient(px - 30, 0, px + 30, 0);
      g.addColorStop(0, '#0000'); g.addColorStop(.47, '#8a745820'); g.addColorStop(.52, '#ae8c5355'); g.addColorStop(1, '#0000');
      x.fillStyle = g; x.fillRect(px - 30, 0, 60, 512);
    }
    for (let i = 0; i < 32; i++) {
      const px = noise() * 1024, py = 125 + noise() * 330, radius = 4 + noise() * 19;
      g = x.createRadialGradient(px, py, 0, px, py, radius); g.addColorStop(0, color + '68'); g.addColorStop(.22, color + '30'); g.addColorStop(1, color + '00'); x.fillStyle = g; x.fillRect(px-radius,py-radius,radius*2,radius*2);
    }
    return texture(c);
  }
  function environmentMap() {
    const [c, x] = canvas(512, 256);
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#a3aaa8'); g.addColorStop(.45, '#282c2a'); g.addColorStop(1, '#080b0d'); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    x.fillStyle = '#ffe7b8'; x.fillRect(60, 40, 100, 28); x.fillStyle = '#dcecff'; x.fillRect(335, 43, 92, 52);
    const raw = texture(c); raw.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(renderer); const target = keep(pmrem.fromEquirectangular(raw));
    pmrem.dispose(); return target.texture;
  }
  function material(values) { return keep(new THREE.MeshStandardMaterial(values)); }
  function mesh(geometry, mat, parent = scene) { const m = new THREE.Mesh(keep(geometry), mat); parent.add(m); return m; }
  function box(w, h, d, mat, parent = scene, position = [0, 0, 0]) {
    const bevel=Math.min(w,h,d,.15)*.19,shape=new THREE.Shape();shape.moveTo(-w/2+bevel,-h/2+bevel);shape.lineTo(w/2-bevel,-h/2+bevel);shape.lineTo(w/2-bevel,h/2-bevel);shape.lineTo(-w/2+bevel,h/2-bevel);shape.closePath();
    const geo=new THREE.ExtrudeGeometry(shape,{depth:d-2*bevel,steps:1,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2});geo.translate(0,0,-d/2+bevel);
    const b = mesh(geo, mat, parent); b.position.set(...position); b.castShadow = b.receiveShadow = true; return b;
  }
  function oval(rx, rz, y, tube, mat, parent = table) {
    const points = []; for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2; points.push(new THREE.Vector3(Math.sin(a)*rx, y, Math.cos(a)*rz - .5)); }
    const curve = new THREE.CatmullRomCurve3(points, true);
    const m = mesh(new THREE.TubeGeometry(curve, 160, tube, 10, true), mat, parent); m.castShadow = m.receiveShadow = true; return m;
  }
  function disk(rx, rz, y, depth, mat, parent = table) {
    const m = mesh(new THREE.CylinderGeometry(1, 1, depth, 128), mat, parent); m.scale.set(rx, 1, rz); m.position.set(0, y, -.5); m.receiveShadow = true; return m;
  }
  function chipMap(value, color, edge = false) {
    const [c, x] = canvas(256, edge ? 32 : 256),L=state.look||{},style=L.chipStyle||'photo',edgeStyle=L.chipEdge||'classic',neon=style==='neon',gilt=style==='gilded',dark=style==='obsidian',stripe=gilt?'#d9bc7b':neon?'#dcfff8':'#eaddc3';
    if (edge) {
      x.fillStyle = color; x.fillRect(0, 0, 256, 32);
      const count=edgeStyle==='fine'?16:8,step=256/count;for(let i=0;edgeStyle!=='solid'&&i<count;i++){x.fillStyle=stripe;x.fillRect(i*step+step*.23,0,step*(edgeStyle==='wide'?.55:.34),32);x.fillStyle='#fff5';x.fillRect(i*step+step*.27,0,1,32);}if(gilt){x.fillStyle='#c9aa68';x.fillRect(0,0,256,2);x.fillRect(0,30,256,2);}
      x.fillStyle = '#0002'; for (let y = 5; y < 32; y += 7) x.fillRect(0, y, 256, 1);
    } else {
      x.fillStyle=dark?'#20262a':color;x.fillRect(0,0,256,256);
      x.strokeStyle=dark?color:stripe;x.lineWidth=19;const count=edgeStyle==='fine'?16:8;
      for(let i=0;edgeStyle!=='solid'&&i<count;i++){const a=i*Math.PI*2/count;x.beginPath();x.arc(128,128,118,a,a+(edgeStyle==='wide'?.52:.31)*(8/count));x.stroke();}
      if(gilt||neon){x.strokeStyle=gilt?'#e2c687':color;x.lineWidth=3;x.beginPath();x.arc(128,128,94,0,Math.PI*2);x.stroke();}
      x.beginPath(); x.arc(128, 128, 83, 0, Math.PI*2); x.fillStyle=dark?'#11181c':neon?'#e8f9f4':'#efe8d7';x.fill();
      x.strokeStyle = color; x.lineWidth = 3; x.beginPath(); x.arc(128, 128, 75, 0, Math.PI*2); x.stroke();
      x.fillStyle=dark?'#ecdfc4':'#21292b';x.font = `bold ${value >= 1000 ? 49 : 59}px Georgia`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(value >= 1000 ? '1,000' : String(value), 128, 132);
      x.font = '13px sans-serif'; x.fillText('QUEEN CITY', 128, 88); x.fillText('21', 128, 172);
    }
    return texture(c);
  }
  function chipMaterialSet(index, color) {
    const cap = chipMap(DEN[index], color), side = chipMap(DEN[index], color, true);
    chipTextures[index] = [cap, side];
    const mats = [material({ map: side, roughness:.61, metalness:.08 }), material({ map: cap, roughness:.65, metalness:.05 }), material({ map: cap, roughness:.65, metalness:.05 })];
    chipMats[index] = mats; return mats;
  }
  function cardStock() {
    const [c, x] = canvas(128, 256); x.fillStyle = '#e8dfcb'; x.fillRect(0,0,128,256);
    for (let y = 0; y < 256; y += 4) { x.fillStyle = y % 8 ? '#b0a38d' : '#f6f0e1'; x.fillRect(0,y,128,1); }
    return texture(c, [1,1]);
  }
  function makeEquipment() {
    const brass = trimMat, dark = material({ color:'#0c1214', roughness:.35, metalness:.3 });
    const well = material({ color:'#0b1112', roughness:.71, metalness:.15 });
    const tray = new THREE.Group(); tray.position.set(0, .12, -4.05); table.add(tray);
    box(3.7,.14,1.21,brass,tray,[0,.01,0]); box(3.6,.17,1.13,dark,tray,[0,.09,0]);
    const coinGeo = keep(new THREE.CylinderGeometry(.218,.218,.023,32)); const dummy = new THREE.Object3D();
    for (let k = 0; k < 6; k++) {
      const xp = (k - 2.5)*.574; box(.51,.11,.98,well,tray,[xp,.16,0]);
      box(.025,.2,1.05,brass,tray,[xp-.278,.19,0]);
      const count = 40; const coins = new THREE.InstancedMesh(coinGeo, chipMaterialSet(k, DEFAULT_COLORS[k]), count);
      for (let i = 0; i < count; i++) { dummy.position.set(xp,.34,.46-i*.025); dummy.rotation.set(Math.PI/2,0,0); dummy.updateMatrix(); coins.setMatrixAt(i,dummy.matrix); }
      coins.count = [32,28,21,24,17,10][k]; coins.castShadow = true; coins.receiveShadow = true; tray.add(coins); rolls.push(coins);
    }
    // Shoe: smoked acrylic side walls, stacked paper and a pitched presentation lip.
    const shoe = new THREE.Group(); shoe.position.set(2.72,.04,-3.7); shoe.rotation.y = -.28;shoe.scale.setScalar(.92);table.add(shoe);
    const acrylic = keep(new THREE.MeshPhysicalMaterial({color:'#6f8389',roughness:.13,metalness:.18,transparent:true,opacity:.3,depthWrite:false,clearcoat:1}));
    const paperEdge = material({color:'#cfc4ab',map:cardStock(),roughness:.82});
    box(.88,.22,1.82,dark,shoe,[0,.15,0]);shoePile=box(.63,.38,1.13,paperEdge,shoe,[0,.43,-.14]);
    box(.095,.48,1.73,dark,shoe,[-.41,.35,0]);box(.095,.48,1.73,dark,shoe,[.41,.35,0]);
    box(.042,.4,1.55,acrylic,shoe,[-.43,.68,-.06]);box(.042,.4,1.55,acrylic,shoe,[.43,.68,-.06]);box(.89,.76,.07,dark,shoe,[0,.43,-.85]);
    const hood=box(.9,.13,.6,dark,shoe,[0,.86,-.58]);hood.rotation.x=-.09;
    shoeLip=box(.64,.019,.24,material({color:'#79363c',roughness:.66}),shoe,[0,.28,.83]);shoeLip.rotation.x=-.18;
    box(.77,.035,.09,brass,shoe,[0,.22,.94]);
    // Discard stack and rounded clear receiver. This is furniture, not a second hand.
    const disc = new THREE.Group(); disc.position.set(-2.75,.04,-3.7); disc.rotation.y=.2; table.add(disc);
    box(.94,.09,1.28,brass,disc,[0,.04,0]); discardPile = box(.79,.6,1.1,paperEdge,disc,[0,.39,0]);
    box(.05,.73,1.29,acrylic,disc,[-.48,.38,0]); box(.05,.73,1.29,acrylic,disc,[.48,.38,0]); box(.98,.73,.05,acrylic,disc,[0,.38,-.65]);
    const [c,x] = canvas(128,180); x.fillStyle='#d5c49c';x.fillRect(0,0,128,180);x.fillStyle='#782b31';x.fillRect(7,7,114,166);x.strokeStyle='#e5cfa277';x.lineWidth=1;
    for(let a=-180;a<128;a+=9){x.beginPath();x.moveTo(a,0);x.lineTo(a+180,180);x.stroke();x.beginPath();x.moveTo(a+180,0);x.lineTo(a,180);x.stroke();}
    x.fillStyle='#dac89e';x.font='37px Georgia';x.textAlign='center';x.fillText('♠',64,101);
    discardTop = mesh(new THREE.PlaneGeometry(.77,1.08),material({map:texture(c),roughness:.63}),disc);discardTop.rotation.x=-Math.PI/2;discardTop.position.y=.694;shoeLip.material.map=discardTop.material.map;shoeLip.material.color.set('#d8c9ac');shoeLip.material.needsUpdate=true;
    // Visible loose float stacks make the depth apparent without touching wagers.
    const stackGeo = keep(new THREE.CylinderGeometry(.3,.3,.055,40));
    [[-2.72, -2.35, 1, 7],[-3.33,-2.18,2,11],[2.65,-2.18,3,8],[3.23,-2.32,5,5]].forEach(([x,z,k,n])=>{
      const stack = new THREE.InstancedMesh(stackGeo,chipMats[k],n);
      for(let i=0;i<n;i++){dummy.position.set(x+(i%3-1)*.009,.084+i*.057,z);dummy.rotation.set(0,i*.13,0);dummy.updateMatrix();stack.setMatrixAt(i,dummy.matrix);}
      stack.castShadow=true;stack.receiveShadow=true;table.add(stack);looseStacks.push({mesh:stack,index:k,max:n});
    });
  }
  function makeScene() {
    scene = new THREE.Scene();scene.background=roomTexture=roomMap('#e7b96e'); scene.fog = new THREE.Fog('#070d11', 32, 65);
    camera = new THREE.PerspectiveCamera(44, 1, .1, 100); scene.environment = environmentMap(); environment = scene.environment;
    table = new THREE.Group(); scene.add(table);
    feltKind='baize';feltTexture = fabric('baize');leatherTexture = fabric('leather');woodTexture = wood();carbonTexture=carbon();stoneTexture=fabric('marble');
    feltMat = material({color:'#126047',map:feltTexture,bumpMap:feltTexture,bumpScale:.035,roughness:.96,metalness:0});
    railMat = material({color:'#172326',map:leatherTexture,bumpMap:leatherTexture,bumpScale:.05,roughness:.47,metalness:.04});
    woodMat = material({color:'#543728',map:woodTexture,roughness:.38,metalness:.08});
    trimMat = material({color:'#c8a96a',roughness:.27,metalness:.76});
    edgeMat = material({color:'#d9bd82',emissive:'#b38940',emissiveIntensity:.32,roughness:.45,metalness:.5});
    disk(8.45,6.55,-.37,.62,woodMat); disk(8.13,6.23,-.035,.18,feltMat);
    oval(8.26,6.36,.14,.33,railMat); oval(7.92,6.02,.055,.027,trimMat); oval(8.38,6.48,-.21,.027,trimMat); oval(7.89,6.0,.061,.009,edgeMat);
    // Fine stitched seams on the cushion, actual three-dimensional segments.
    const seamPoints=[]; for(let i=0;i<210;i++){const a=i/210*Math.PI*2;for(const b of [a,a+.013])seamPoints.push(new THREE.Vector3(Math.sin(b)*8.27,.472,Math.cos(b)*6.37-.5));}
    const seam=keep(new THREE.BufferGeometry().setFromPoints(seamPoints));stitchLines=new THREE.LineSegments(seam,keep(new THREE.LineBasicMaterial({color:'#a98c5c',transparent:true,opacity:.48})));table.add(stitchLines);
    // Subtle curved limit line pressed into the baize; never an interactive target.
    const arc=[];for(let i=0;i<=80;i++){const a=-1.04+i/80*2.08;arc.push(new THREE.Vector3(Math.sin(a)*6.5,.064,Math.cos(a)*4.6-.8));}
    table.add(new THREE.Line(keep(new THREE.BufferGeometry().setFromPoints(arc)),keep(new THREE.LineBasicMaterial({color:'#cfb779',transparent:true,opacity:.26}))));
    makeEquipment();
    const hemisphere=new THREE.HemisphereLight('#c4dbe3','#12201d',1.2);scene.add(hemisphere);
    key=new THREE.DirectionalLight('#ffe8bd',3.1);key.position.set(-6,13,5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-10;key.shadow.camera.right=10;key.shadow.camera.top=9;key.shadow.camera.bottom=-9;key.shadow.camera.near=1;key.shadow.camera.far=32;key.shadow.normalBias=.035;key.shadow.bias=-.0002;key.shadow.radius=3;scene.add(key);
    rim=new THREE.DirectionalLight('#a2cbd9',1.7);rim.position.set(7,6,-8);scene.add(rim);
    glow=new THREE.PointLight('#e7b768',15,15,2);glow.position.set(-1.3,3.3,-.8);scene.add(glow);
    const fill=new THREE.DirectionalLight('#d2e4e1',.65);fill.position.set(0,4,9);scene.add(fill);
  }
  function paint() {
    frame = 0; if (!mounted || disposed || hidden || state.visible === false || document.hidden || !width || !height) return;
    try { if(shadowDirty){renderer.shadowMap.needsUpdate=true;shadowDirty=false;} renderer.render(scene,camera); frames++;
      if(!rendered){rendered=true;host.dataset.scene='ready';document.documentElement.classList.add('scene3d');host.dispatchEvent(new CustomEvent('qc21scene',{bubbles:true,detail:{ready:true,version:'1.0.0'}}));}
    }
    catch (_) { fail(); }
  }
  function requestPaint() { if(!frame && mounted && !disposed && state.visible !== false && !document.hidden) frame=requestAnimationFrame(paint); }
  function resize() {
    if(!host || !renderer || disposed) return;
    const w=Math.round(host.clientWidth),h=Math.round(host.clientHeight);if(!w||!h)return;
    const changed=w!==width||h!==height,dpr=Math.min(window.devicePixelRatio||1,1.5);
    if(changed&&rendered){rendered=false;host.dataset.scene='resizing';}
    width=w;height=h;if(renderer.getPixelRatio()!==dpr)renderer.setPixelRatio(dpr);if(changed)renderer.setSize(w,h,false);camera.aspect=w/h;
    const landscape=w>h*1.12;
    if(state.preview){
      // Studio borrows this same renderer. Fit the full furniture, rather than
      // opening a second WebGL context or pretending a flat thumbnail is live.
      table.scale.set(1,1,1);camera.fov=36;camera.updateProjectionMatrix();
      const target=new THREE.Vector3(0,.05,-.5),direction=new THREE.Vector3(0,.54,.842).normalize(),points=[];
      for(let i=0;i<48;i++){const a=i/48*Math.PI*2;points.push(new THREE.Vector3(Math.sin(a)*8.65,.5,Math.cos(a)*6.75-.5),new THREE.Vector3(Math.sin(a)*8.65,-.72,Math.cos(a)*6.75-.5));}
      points.push(new THREE.Vector3(3.3,1.2,-4.6),new THREE.Vector3(-3.3,1.2,-4.6));
      let low=8,high=65;
      for(let i=0;i<20;i++){const d=(low+high)/2;camera.position.copy(target).addScaledVector(direction,d);camera.lookAt(target);camera.updateMatrixWorld();const fits=points.every(p=>{const v=p.clone().project(camera);return Math.abs(v.x)<=.94&&Math.abs(v.y)<=.88});if(fits)high=d;else low=d;}
      camera.position.copy(target).addScaledVector(direction,high);camera.lookAt(target);camera.updateMatrixWorld();cameraRest=camera.position.clone();requestPaint();return;
    }
    camera.fov=landscape?45:44;
    // Portrait crops the sides of a broad casino table, as a seated player sees it.
    cameraRest=landscape?new THREE.Vector3(0,12.9,12.5):new THREE.Vector3(0,13.8,13.8);
    camera.position.copy(cameraRest);camera.lookAt(0,0,landscape?0:h<680?1.8:1.2);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    if(landscape){table.scale.set(1.02,1,.88);}else table.scale.set(1,1,1);
    requestPaint();
  }
  function update(next={}) {
    const wasPreview=!!state.preview;state={...state,...next};if(next.look)state.look={...next.look};phase=next.phase||phase;
    if(!mounted||disposed)return;
    if(wasPreview!==!!state.preview)resize();
    const L=state.look||{},keyString=JSON.stringify(L);
    if(keyString!==lastLook){
      lastLook=keyString;
      const felt=cleanColor(L.felt,'#14764a');feltMat.color.set(felt).multiplyScalar(.79);
      const nextTexture=['baize','velvet','linen','diamond','hex','topography','marble'].includes(L.texture)?L.texture:'baize';
      if(nextTexture!==feltKind){feltTexture.dispose();resources.delete(feltTexture);feltTexture=fabric(nextTexture);feltMat.map=feltMat.bumpMap=feltTexture;feltMat.needsUpdate=true;feltKind=nextTexture;}
      feltMat.roughness=L.texture==='marble'?.58:L.texture==='velvet'?.91:.97;feltMat.bumpScale=L.texture==='velvet'?.013:.032;
      const rail=cleanColor(L.rail,'#6b3a1a');woodMat.color.set(rail);railMat.color.set(rail).multiplyScalar(L.railMaterial==='wood'?.48:.37);
      railMat.map=railMat.bumpMap=L.railMaterial==='wood'?woodTexture:L.railMaterial==='carbon'?carbonTexture:L.railMaterial==='stone'?stoneTexture:L.railMaterial==='metal'?null:leatherTexture;
      railMat.bumpScale=L.railMaterial==='wood'?.045:L.railMaterial==='carbon'?.018:.035;
      if(L.railMaterial==='metal'||L.railMaterial==='stone'){railMat.color.set(rail).multiplyScalar(.64);railMat.metalness=L.railMaterial==='metal'?.77:.12;railMat.roughness=.29;}else{railMat.metalness=L.railMaterial==='carbon'?.24:.04;railMat.roughness=L.railMaterial==='suede'?.88:L.railMaterial==='wood'?.36:.47;}
      railMat.needsUpdate=true;
      const trim=cleanColor(L.trim,'#ecd28e');trimMat.color.set(trim).lerp(new THREE.Color('#b59f7a'),.24);edgeMat.color.set(trim);edgeMat.emissive.set(cleanColor(L.lightColor,trim));
      const strength=Math.max(0,Math.min(100,+L.intensity||35))/100;edgeMat.emissiveIntensity=L.lighting==='off'?.15:.18+strength*.8;
      glow.color.set(cleanColor(L.lightColor,'#e7b768'));glow.intensity=28+strength*36;
      rim.color.set(['aurora','ocean','midnight'].includes(L.room)?cleanColor(L.lightColor,'#a2cbd9'):'#a2cbd9');
      stitchLines.visible=!!L.stitch;stitchLines.material.color.set(cleanColor(L.stitchColor,'#a98c5c'));
      const nextRoom=(L.room||'classic')+'|'+cleanColor(L.lightColor,'#e7b96e');if(nextRoom!==roomKey){roomTexture.dispose();resources.delete(roomTexture);scene.background=roomTexture=roomMap(cleanColor(L.lightColor,'#e7b96e'));roomKey=nextRoom;}
      DEN.forEach((d,i)=>{const color=cleanColor(L.chipColors?.[d],DEFAULT_COLORS[i]);const appearance=color+'|'+L.chipStyle+'|'+L.chipEdge;if(chipMats[i][0].userData.color===appearance)return;chipMats[i][0].userData.color=appearance;
        const cap=chipMap(d,color),side=chipMap(d,color,true);chipTextures[i].forEach(t=>{t.dispose();resources.delete(t)});chipTextures[i]=[cap,side];chipMats[i][0].map=side;chipMats[i][1].map=chipMats[i][2].map=cap;chipMats[i].forEach((m,face)=>{m.roughness=L.chipStyle==='gilded'?.37:L.chipStyle==='obsidian'?.3:.65;m.metalness=L.chipStyle==='gilded'?.29:L.chipStyle==='obsidian'?.2:.05;m.emissive.set(color);m.emissiveIntensity=L.chipStyle==='neon'?(face ? .035 : .12):0;m.needsUpdate=true;});
      });
      const nextBack=BACKS[L.back]?L.back:'red';
      if(nextBack!==lastBack){lastBack=nextBack;const request=++backLoad,generation=epoch;
        new THREE.TextureLoader().load(new URL(BACKS[nextBack],scriptURL).href,t=>{
          if(disposed||request!==backLoad||generation!==epoch){t.dispose();return;}
          t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());keep(t);
          if(backTexture){backTexture.dispose();resources.delete(backTexture);}backTexture=t;
          discardTop.material.map=shoeLip.material.map=t;discardTop.material.color.set('#ffffff');shoeLip.material.color.set('#ffffff');discardTop.material.needsUpdate=shoeLip.material.needsUpdate=true;requestPaint();
        },undefined,()=>{});
      }
      shadowDirty=true;
    }
    const full=Math.max(1,Number(state.shoeTotal)||416);
    if(Number.isFinite(state.shoeRemaining)){const f=Math.max(0,Math.min(1,state.shoeRemaining/full));shoePile.scale.y=Math.max(.002,f);shoePile.position.y=.24+.19*f;shoePile.visible=shoeLip.visible=f>0;shadowDirty=true;}
    if(Number.isFinite(state.discarded)){const f=Math.max(0,Math.min(1,state.discarded/full));discardPile.scale.y=Math.max(.003,f);discardPile.position.y=.09+.3*f;discardTop.position.y=.094+.6*f;discardPile.visible=discardTop.visible=f>0;shadowDirty=true;}
    if(state.chipCounts){DEN.forEach((d,i)=>{const raw=Array.isArray(state.chipCounts)?state.chipCounts[i+2]:state.chipCounts[d];if(!Number.isFinite(raw))return;const total=Math.max(0,Math.min(40,Math.floor(raw))),loose=looseStacks.find(s=>s.index===i),reserve=loose?Math.min(loose.max,Math.floor(total/4)):0;if(loose)loose.mesh.count=reserve;rolls[i].count=total-reserve;});shadowDirty=true;}
    requestPaint();
  }
  function fail() {
    if(host)host.dataset.scene='fallback';document.documentElement.classList.remove('scene3d');
    if(frame)cancelAnimationFrame(frame);frame=0;mounted=false;rendered=false;
  }
  function visibility() { if(document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;}else requestPaint(); }
  async function mount(element) {
    if(mounted&&host===element)return true;if(mountPromise)return mountPromise;
    host=typeof element==='string'?document.querySelector(element):element;
    if(!host)return false;const generation=++epoch;disposed=false;hidden=false;host.setAttribute('aria-hidden','true');host.dataset.scene='loading';
    mountPromise=(async()=>{
      try {
        THREE=await import(libraryURL);if(disposed||generation!==epoch)return false;
        renderer=new THREE.WebGLRenderer({alpha:false,antialias:true,powerPreference:'low-power',failIfMajorPerformanceCaveat:false});
        renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
        renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
        renderer.domElement.style.cssText='display:block;width:100%;height:100%;pointer-events:none';renderer.domElement.setAttribute('aria-hidden','true');
        renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();fail()});
        renderer.domElement.addEventListener('webglcontextrestored',()=>{if(disposed)return;mounted=true;shadowDirty=true;rendered=false;paint()});
        host.appendChild(renderer.domElement);makeScene();mounted=true;width=height=0;resize();update(state);paint();
        if(!mounted)return false;
        resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);
        visibleObserver=new IntersectionObserver(entries=>{hidden=!entries[0]?.isIntersecting;if(!hidden)requestPaint()});visibleObserver.observe(host);
        document.addEventListener('visibilitychange',visibility);window.addEventListener('resize',resize,{passive:true});
        return true;
      }catch(_){if(generation!==epoch)return false;fail();if(renderer){renderer.dispose();renderer.domElement.remove()}return false;}
    })();
    return mountPromise;
  }
  function destroy(){
    epoch++;disposed=true;mounted=false;rendered=false;lastLook='';roomKey='';lastBack='';backTexture=null;rolls=[];looseStacks=[];chipMats=[];chipTextures=[];if(frame)cancelAnimationFrame(frame);frame=0;resizeObserver?.disconnect();visibleObserver?.disconnect();window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visibility);
    resources.forEach(r=>r.dispose?.());resources.clear();renderer?.dispose();renderer?.domElement.remove();document.documentElement.classList.remove('scene3d');if(host)host.dataset.scene='off';mountPromise=null;
  }
  window.QC21Scene={mount,update,resize,destroy,
    get ready(){return mounted&&rendered&&!disposed},get version(){return '1.0.0'},
    get stats(){return renderer?{frames,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures}:null},
    project(x,y,z){if(!camera||!THREE)return null;camera.updateMatrixWorld();const v=new THREE.Vector3(x,y,z).project(camera);return {x:(v.x+1)*50,y:(1-v.y)*50}},
    anchor(name){if(!camera||!THREE)return null;const object=name==='shoe'?shoeLip:name==='discard'?discardTop:null;if(!object)return null;object.updateWorldMatrix(true,false);camera.updateMatrixWorld();const point=object.getWorldPosition(new THREE.Vector3()),v=point.clone().project(camera);return{x:(v.x+1)*50,y:(1-v.y)*50,world:point.toArray()}},
    redraw:requestPaint
  };
})();
