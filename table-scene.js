/* Queen City 21 — physical table renderer.
 * Three.js r170 (MIT), shipped locally; no network service or game-state writes.
 * The DOM owns controls and accessibility. Table pieces mirror game state.
 */
(() => {
  'use strict';
  const scriptURL = document.currentScript?.src || new URL('table-scene.js', location.href).href;
  const libraryURL = new URL('./vendor/three.module.min.js', scriptURL).href;
  const DEN = [1, 5, 25, 100, 500, 1000];
  const DEFAULT_COLORS = ['#e8e1d1', '#b52e39', '#24765a', '#242b32', '#614082', '#d6a13c'];
  const cleanColor = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
  let THREE, renderer, scene, camera, host, table, railMat, woodMat, feltMat, trimMat, edgeMat;
  let feltTexture, leatherTexture, woodTexture, environment, carbonTexture, stoneTexture, feltKind='baize';
  let key, rim, glow, stitchLines, frame = 0, resizeObserver, visibleObserver, mounted = false, disposed = false;
  let width = 0, height = 0, lastLook = '', phase = 'bet', mountPromise, rendered = false, frames = 0;
  let shoePile, shoeLip, discardPile, discardTop, rolls = [], looseStacks = [];
  let state = { look: {} }, chipMats = [], chipTextures = [], shadowDirty = true;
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
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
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
    const [c, x] = canvas(512, edge ? 64 : 512),L=state.look||{},style=L.chipStyle||'photo',edgeStyle=L.chipEdge||'classic',neon=style==='neon',gilt=style==='gilded',dark=style==='obsidian',stripe=gilt?'#d9bc7b':neon?'#dcfff8':'#eaddc3';
    x.scale(2,2);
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
      x.fillStyle=dark?'#ecdfc4':'#21292b';x.font = `bold ${value >= 1000 ? 56 : 74}px Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(value >= 1000 ? '1K' : String(value), 128, 132, 135);
      x.font = 'bold 13px sans-serif'; x.fillText('QUEEN CITY', 128, 86); x.fillText('21', 128, 176);
      x.strokeStyle=gilt?'#ecc077':'#e9dec4';x.lineWidth=2;x.beginPath();x.arc(128,128,97,0,Math.PI*2);x.stroke();
      for(let i=0;i<40;i++){
        const a=Math.PI*i/20;x.fillStyle=gilt?'#f7ce8b':'#fff9dc';
        x.beginPath();x.arc(128+Math.sin(a)*90,128+Math.cos(a)*90,i%5?1.55:2.7,0,Math.PI*2);x.fill();
      }
    }
    if(!edge){
      const relief=x.createRadialGradient(128,128,0,128,128,128);
      for(const [p,tone] of [[0,'#fff1'],[.62,'#0000'],[.65,'#0004'],[.68,'#fff1'],[.91,'#0000'],[.973,'#fff2'],[1,'#0006']])relief.addColorStop(p,tone);
      x.fillStyle=relief;x.fillRect(0,0,256,256);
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
  // Soft occlusion under the frame and objects. The directional shadow
  // handles parallax, these masks keep the foot of each object grounded.
  function pool(w,h,x,z,parent=table,opacity=.82){
    const [c,ctx]=canvas(128);
    ctx.shadowBlur=13;ctx.shadowColor='#000';ctx.fillStyle='#000';
    ctx.beginPath();ctx.roundRect(16,16,96,96,16);ctx.fill();
    const m=mesh(new THREE.PlaneGeometry(w*1.34,h*1.34),keep(new THREE.MeshBasicMaterial({map:texture(c),transparent:true,opacity,depthWrite:false})),parent);
    m.rotation.x=-Math.PI/2;m.position.set(x,.058,z);
  }
  function makeEquipment(){
    const lacquer=keep(new THREE.MeshPhysicalMaterial({color:'#0c1116',clearcoat:1,clearcoatRoughness:.14,metalness:.22,roughness:.26}));
    const well=material({color:'#0d0c0b',roughness:.84});
    const brass=trimMat,tray=new THREE.Group();table.add(tray);tray.position.set(0,0,-4.36);tray.scale.set(.86,.86,.89);
    pool(4.22,1.7,.03,.08,tray);
    box(4.12,.15,1.61,woodMat,tray,[0,.135,0]);
    box(4.13,.032,1.62,brass,tray,[0,.219,0]);
    box(4.06,.1,1.55,lacquer,tray,[0,.28,0]);
    box(3.94,.04,1.39,well,tray,[0,.331,0]);
    const coin=keep(new THREE.CylinderGeometry(.296,.296,.045,36)),dummy=new THREE.Object3D(),noise=rng(288);
    for(let k=0;k<6;k++){
      const xp=(k-2.5)*.65;
      if(k)box(.016,.075,1.38,brass,tray,[xp-.325,.365,0]);
      const coins=new THREE.InstancedMesh(coin,chipMaterialSet(k,DEFAULT_COLORS[k]),40);
      for(let i=0;i<40;i++){
        const front=i%3===0;
        const tier=front?Math.floor(i/3):i-Math.ceil(i/3);
        dummy.position.set(xp+.016*(noise()-.5),.37+tier*.047,front?.335:-.335);
        dummy.rotation.set(0,Math.PI/2+(noise()-.5)*.85,0);dummy.updateMatrix();coins.setMatrixAt(i,dummy.matrix);
      }
      coins.castShadow=coins.receiveShadow=true;tray.add(coins);rolls.push(coins);
    }
    const shoe=new THREE.Group();table.add(shoe);shoe.scale.setScalar(.84);shoe.position.set(2.68,0,-4.20);shoe.rotation.y=-.37;
    pool(1.19,2.15,0,.1,shoe);
    const stock=material({color:'#f9f2e5',map:cardStock(),roughness:.8});
    box(1.08,.16,2.04,lacquer,shoe,[0,.14,0]);box(1.09,.032,2.045,brass,shoe,[0,.226,0]);
    box(1.04,.08,2,lacquer,shoe,[0,.28,0]);
    shoePile=box(.83,.49,1.2,stock,shoe,[0,.56,-.24]);
    for(const side of [-1,1]){
      // Sloping cheek with a curved nose and a polished metal edge.
      const outline=new THREE.Shape();
      outline.moveTo(-.89,.3);outline.lineTo(.93,.3);outline.lineTo(.93,.85);outline.lineTo(.45,.85);outline.bezierCurveTo(-.45,.85,-.32,.39,-.89,.39);outline.closePath();
      const geo=new THREE.ExtrudeGeometry(outline,{depth:.068,bevelThickness:.018,bevelSize:.018,bevelSegments:3});
      const wall=mesh(geo,lacquer,shoe);wall.rotation.y=Math.PI/2;wall.position.x=side*.47-.034;wall.castShadow=true;
      const edge=outline.getPoints(15).slice(3).map(p=>new THREE.Vector3(side*.47,p.y+.02,-p.x));
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge),36,.011,6),brass,shoe);
    }
    box(1.06,.65,.1,lacquer,shoe,[0,.57,-.94]);
    box(1.08,.06,.54,brass,shoe,[0,.877,-.735]);box(1.1,.08,.55,lacquer,shoe,[0,.939,-.735]);
    shoeLip=mesh(new THREE.PlaneGeometry(.815,1.15),material({color:'#ffffff',roughness:.52}),shoe);
    box(.86,.055,.08,brass,shoe,[0,.35,.92]);
    const disc=new THREE.Group();table.add(disc);disc.scale.setScalar(.81);disc.position.set(-2.68,0,-4.20);disc.rotation.y=.32;
    pool(1.34,1.71,0,.08,disc);
    box(1.26,.14,1.65,lacquer,disc,[0,.134,0]);box(1.25,.03,1.64,brass,disc,[0,.21,0]);box(1.21,.06,1.59,well,disc,[0,.255,0]);
    const glass=keep(new THREE.MeshPhysicalMaterial({color:'#a4ced2',roughness:.1,metalness:.32,transparent:true,opacity:.34,depthWrite:false,clearcoat:1}));
    for(const side of [-1,1]){
      box(.065,.72,1.53,glass,disc,[side*.575,.65,0]);
      box(.025,.021,1.54,brass,disc,[side*.575,1.015,0]);
      box(.075,.73,.076,brass,disc,[side*.575,.65,-.75]);
    }
    box(1.14,.72,.056,glass,disc,[0,.65,-.75]);
    discardPile=box(1.04,.62,1.465,stock,disc,[0,.6,0]);
    discardTop=mesh(new THREE.PlaneGeometry(1.04,1.465),material({color:'#fff',roughness:.5}),disc);
    discardTop.rotation.x=-Math.PI/2;discardTop.position.y=.912;
  }
  function makeScene() {
    scene = new THREE.Scene();scene.background=new THREE.Color('#070d11'); scene.fog = new THREE.Fog('#070d11', 43, 82);
    camera = new THREE.PerspectiveCamera(44, 1, .1, 100); scene.environment = environmentMap(); environment = scene.environment;
    table = new THREE.Group(); scene.add(table);
    feltKind='baize';feltTexture = fabric('baize');leatherTexture = fabric('leather');woodTexture = wood();carbonTexture=carbon();stoneTexture=fabric('marble');
    feltMat = material({color:'#126047',map:feltTexture,bumpMap:feltTexture,bumpScale:.035,roughness:.96,metalness:0});
    railMat = material({color:'#172326',map:leatherTexture,bumpMap:leatherTexture,bumpScale:.05,roughness:.47,metalness:.04});
    woodMat = material({color:'#543728',map:woodTexture,roughness:.38,metalness:.08});
    trimMat = material({color:'#c8a96a',roughness:.27,metalness:.76});
    edgeMat = material({color:'#d9bd82',emissive:'#b38940',emissiveIntensity:.32,roughness:.45,metalness:.5});
    // Elliptic rail occlusion and overlapping pools of light in felt space.
    feltMat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec2 vBaize;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBaize=position.xz;');
      shader.fragmentShader='varying vec2 vBaize;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float d=length(vBaize);
        vec2 keyUV=(vBaize-vec2(-.095,.025))*vec2(2.7,1.57);
        float keyLight=exp(-dot(keyUV,keyUV)*1.55);
        float rail=1.-smoothstep(.835,.981,d);
        vec2 bounceUV=(vBaize-vec2(.25,-.45))*vec2(4.2,3.);
        vec3 tint=vec3(.12,.21,.23)+vec3(1.18,1.45,1.52)*keyLight+vec3(.13,.52,.72)*exp(-dot(bounceUV,bounceUV));
        outgoingLight*=tint*(.11+.89*rail);
        outgoingLight+=vec3(.06,.024,.005)*exp(-abs(d-.94)*90.);
        #include <opaque_fragment>`);
    };
    disk(8.45,6.55,-.37,.62,woodMat); disk(8.13,6.23,-.035,.18,feltMat);
    oval(8.26,6.36,.14,.37,railMat);
    oval(8.07,6.17,.451,.016,trimMat);
    oval(8.48,6.58,.437,.019,trimMat);
    oval(8.77,6.87,-.11,.21,woodMat);
    oval(8.96,7.06,-.08,.033,trimMat);
    oval(8.66,6.76,-.025,.04,edgeMat);
    oval(7.83,5.93,.058,.028,trimMat);
    oval(7.72,5.82,.057,.008,edgeMat); oval(7.92,6.02,.055,.027,trimMat); oval(8.38,6.48,-.21,.027,trimMat); oval(7.89,6.0,.061,.009,edgeMat);
    // Fine stitched seams on the cushion, actual three-dimensional segments.
    const seamPoints=[]; for(let i=0;i<210;i++){const a=i/210*Math.PI*2;for(const b of [a,a+.013])seamPoints.push(new THREE.Vector3(Math.sin(b)*8.27,.511,Math.cos(b)*6.37-.5));}
    const seam=keep(new THREE.BufferGeometry().setFromPoints(seamPoints));stitchLines=new THREE.LineSegments(seam,keep(new THREE.LineBasicMaterial({color:'#a98c5c',transparent:true,opacity:.48})));table.add(stitchLines);
    // Subtle curved limit line pressed into the baize; never an interactive target.
    const arc=[];for(let i=0;i<=80;i++){const a=-1.04+i/80*2.08;arc.push(new THREE.Vector3(Math.sin(a)*6.5,.064,Math.cos(a)*4.6-2.25));}
    table.add(new THREE.Line(keep(new THREE.BufferGeometry().setFromPoints(arc)),keep(new THREE.LineBasicMaterial({color:'#cfb779',transparent:true,opacity:.26}))));
    makeEquipment();
    const hemisphere=new THREE.HemisphereLight('#c4dbe3','#12201d',1.02);scene.add(hemisphere);
    key=new THREE.DirectionalLight('#ffdfbe',2.7);key.position.set(-6,10,1);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-10;key.shadow.camera.right=10;key.shadow.camera.top=9;key.shadow.camera.bottom=-9;key.shadow.camera.near=1;key.shadow.camera.far=32;key.shadow.normalBias=.035;key.shadow.bias=-.0002;key.shadow.radius=3;scene.add(key);
    rim=new THREE.DirectionalLight('#a2cbd9',1.24);rim.position.set(7,6,-8);scene.add(rim);
    glow=new THREE.PointLight('#e7b768',15,15,2);glow.position.set(-1.3,3.3,-.8);scene.add(glow);
    const fill=new THREE.DirectionalLight('#d2e4e1',.65);fill.position.set(0,4,9);scene.add(fill);
  }
  // Build the printed layer from the game's actual pip positions and symbols.
  // No private card identity is sampled while the dealer's card is down.
  let shadowGeo,cardShape,cardBody,cardEdge,coinShape,controlPlane,controlShade,disabledInk,restingInk,backMat,plate,linen,worn,soft,observer,layoutObserver,playing;
  const models=new Map();
  function cardPrint(el,deck){
    const [c,x]=canvas(600,840),modern=deck==='modern',aged=deck==='worn';
    x.scale(2,2);
    x.fillStyle=modern?'white':'#fffaf1';x.fillRect(0,0,300,420);
    const stock=aged?worn:linen;
    if(!modern&&stock.naturalWidth){x.globalAlpha=aged?.58:.78;x.drawImage(stock,0,0,300,420);x.globalAlpha=1}
    if(deck==='gold'){x.strokeStyle='#be9038';x.lineWidth=2;x.beginPath();x.roundRect(6,6,288,408,12);x.stroke()}
    x.scale(300/250,420/362);
    const svg=el.querySelector('.front svg'),ink=svg.getAttribute('fill');
    x.fillStyle=ink;
    const engraving=!modern&&plate.naturalWidth&&el.querySelector('.engraving');
    if(engraving){
      const i=Math.round(parseFloat(engraving.style.getPropertyValue('--plate-x'))*.03);
      const j=Math.round(parseFloat(engraving.style.getPropertyValue('--plate-y'))*.03);
      const w=plate.naturalWidth/4,h=plate.naturalHeight/4;
      x.globalCompositeOperation='multiply';x.drawImage(plate,i*w,j*h,w,h,47,54,156,254);x.globalCompositeOperation='source-over';
    }
    const draw=node=>{
      const n=key=>Number(node.getAttribute(key));
      x.save();
      if(node.hasAttribute('transform')){const [a,b]=node.getAttribute('transform').match(/[.0-9]+/g).slice(1).map(Number);x.translate(2*a,2*b);x.rotate(Math.PI)}
      switch(node.localName){
        case 'g':if(!(engraving&&node.classList.contains('underprint')))Array.from(node.children).forEach(draw);break;
        case 'text':{
          const big=node.classList.contains('mdc'),ten=node.classList.contains('ten');
          // A taller printed index stays readable at the shallow viewing
          // angle without stretching the card, engraving or field pips.
          const corner=node.classList.contains('ix');
          x.font=modern?'800 '+(big?120:ten?50:62)+'px system-ui':'bold '+(ten?51:56)+'px Georgia,serif';
          if(corner)x.scale(1,1.48);
          x.textAlign='center';x.fillText(node.textContent,n('x'),corner?52:n('y'),big?145:modern?72:48);break;
        }
        case 'use':{
          const index=n('width')===32;
          x.translate(n('x'),n('y')+(index?22:0));x.scale(n('width')/100,index?.42:n('height')/100);
          for(const path of document.querySelector(node.getAttribute('href')).children){
            if(path.localName==='circle'){x.beginPath();x.arc(+path.getAttribute('cx'),+path.getAttribute('cy'),+path.getAttribute('r'),0,2*Math.PI);x.fill()}
            else x.fill(new Path2D(path.getAttribute('d')));
          }break;
        }
      }
      x.restore();
    };
    draw(svg.querySelector(modern?'.md':'.cl'));
    return texture(c);
  }
  function setupModels(){
    playing=new THREE.Group();scene.add(playing);
    const shape=new THREE.Shape(),r=.054;
    shape.moveTo(-.5+r,-.7);shape.lineTo(.5-r,-.7);shape.quadraticCurveTo(.5,-.7,.5,-.7+r);
    shape.lineTo(.5,.7-r);shape.quadraticCurveTo(.5,.7,.5-r,.7);shape.lineTo(-.5+r,.7);
    shape.quadraticCurveTo(-.5,.7,-.5,.7-r);shape.lineTo(-.5,-.7+r);shape.quadraticCurveTo(-.5,-.7,-.5+r,-.7);
     shadowGeo=keep(new THREE.PlaneGeometry(1.24,1.74));cardShape=keep(new THREE.ShapeGeometry(shape,5));
    const uv=cardShape.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)+.5,uv.getY(i)/1.4+.5);
    cardBody=keep(new THREE.ExtrudeGeometry(shape,{depth:.013,bevelThickness:.003,bevelSize:.003,bevelSegments:2,curveSegments:5}));
    cardEdge=material({color:'#d9c9a8',roughness:.6});
    backMat=keep(new THREE.MeshBasicMaterial({toneMapped:false}));
    controlPlane=keep(new THREE.PlaneGeometry(1,1));
    controlShade=keep(new THREE.CircleGeometry(.958,48));
    disabledInk=keep(new THREE.MeshBasicMaterial({color:0x090c12,opacity:.58,transparent:true,depthWrite:false}));
    restingInk=keep(disabledInk.clone());restingInk.opacity=.24;
    coinShape=keep(new THREE.CylinderGeometry(.5,.5,.102,48));
    const [c,x]=canvas(128);x.shadowBlur=9;x.shadowColor='#000';x.fillStyle='#000';x.fillRect(13,13,102,102);
    soft=keep(new THREE.MeshBasicMaterial({map:texture(c),opacity:.63,transparent:true,depthWrite:false}));
    const load=file=>{const img=new Image();img.onload=requestPaint;img.src=new URL('cards/'+file+'.webp',scriptURL).href;return img};
    plate=load('court-engraving');linen=load('linen-stock');worn=load('worn-face');
    const root=document.getElementById('root'),field=document.getElementById('table');
    if(!root||!field)return;
    observer=new MutationObserver(entries=>{
      if(entries.some(e=>field.contains(e.target)||e.target===root||e.target.closest?.('#rack')))requestPaint();
    });
    observer.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['class','data-n','data-count','data-amount','disabled']});
    layoutObserver=new ResizeObserver(requestPaint);
    for(const s of ['#table','#srow','#dhand','.dz','#seats','#rack']){const el=document.querySelector(s);if(el)layoutObserver.observe(el)}
    field.addEventListener('scroll',requestPaint);
  }
  function dropModel(el,m){
    m.root.removeFromParent();
    for(const item of [m.face?.material.map,m.face?.material,m.shadow?.material])if(item){item.dispose();resources.delete(item)}
    (el.querySelector('.in')||el).style.removeProperty('opacity');models.delete(el);
  }
  function clearModels(){models.forEach((m,el)=>dropModel(el,m))}
  function addModel(el,isCard,k){
    const root=new THREE.Group(),m={root};playing.add(root);models.set(el,m);
    if(isCard){
      const leaf=new THREE.Group();root.add(leaf);m.leaf=leaf;
      mesh(cardBody,cardEdge,leaf);
      m.face=mesh(cardShape,keep(new THREE.MeshBasicMaterial({toneMapped:false})),leaf);m.face.position.z=.017;
      m.back=mesh(cardShape,backMat,leaf);m.back.rotation.y=Math.PI;m.back.position.z=-.004;
      m.shadow=mesh(shadowGeo,keep(soft.clone()),root);m.shadow.position.set(.035,-.05,-.003);
    }else m.coin=mesh(coinShape,chipMats[k],root);
    return m;
  }
  // Table coordinates are independent of the lens. The dealer, split hands,
  // shoe and bets stay put during orbit, zoom and camera toolbar changes.
  const hud=new Set();
  function clearHud(){
    for(const el of hud)for(const key of ['--qc-x','--qc-y','--qc-vis'])el.style.removeProperty(key);
    hud.clear();
  }
  function projectPoint(point){
    const v=point.clone().project(camera);
    return {x:(1+v.x)*width*.5,y:(1-v.y)*height*.5,inFront:v.z>=-1&&v.z<=1};
  }
  function tableLayout(){
    const seats=[...document.querySelectorAll('#seats .seat')];
    const guests=[...document.querySelectorAll('#srow .opp .seat')];
    const layout=new Map(),spots=new Map();
    // Account for the seated viewport on narrow devices, without rescaling
    // the cards when the player changes the viewing angle or distance.
    const span=width>height*1.12?8:Math.min(6.4,Math.max(4.2,width/height*10.7));
    const myWidth=span*(guests.length?.64:1);
    const hand=(el,center,z,slot,guest=false)=>{
      if(!el)return;
      const cards=el.querySelector('.cards');
      if(!cards)return;
      const dealer=cards.id==='dhand';
      const n=cards.children.length,extra=cards.querySelector('.side')?.35:0;
      // Reserve the opening pair from the first deal. The dealer's cards have
      // separate places on the felt; a hole card never lands through an upcard.
      const count=dealer?Math.max(2,n):n,step=dealer?1.12:.345;
      const size=Math.min(guest?.72:1.28,(slot-.09)/(1+step*Math.max(0,count-1)+extra));
      layout.set(cards,{center,z,slot,size,n,count,step,extra,dealer,guest,el});
      const bets=[...el.querySelectorAll('.bets .spot,.bets .sb')].filter(b=>b.offsetWidth);
      if(!bets.length)return;
      const pitch=Math.min(1.58,slot/bets.length);
      bets.forEach((b,i)=>{
        const main=b.classList.contains('spot'),x=center+(i-(bets.length-1)/2)*pitch;
        const ring=Math.min(main?.588:.54,pitch*.393,guest?.29:.6);
        const rz=guest?z+.97:2.93-.032*x*x;
        spots.set(b,{x,z:rz,ring,guest,diameter:ring*1.22});
      });
    };
    hand(document.querySelector('#dhand')?.parentElement,0,-1.63,span);
    seats.forEach((el,i)=>hand(el,(i-(seats.length-1)/2)*myWidth/seats.length,1.26,myWidth/seats.length));
    for(const id of ['oL','oR']){
      const side=[...document.querySelectorAll('#'+id+' .seat')];
      side.forEach((el,i)=>hand(el,(id==='oL'?-1:1)*(span*.405),.06+(i%2)*1.78,span*.19,true));
    }
    return {layout,spots};
  }
  // Large screens scale the root; sideways mode rotates it 90° as well.
  // Convert browser coordinates back to unscaled local table coordinates.
  function localPoint(x,y,rect=host.getBoundingClientRect()){
    const u=(x-rect.left)/rect.width,v=(y-rect.top)/rect.height;
    return document.documentElement.classList.contains('rot')?[v*width,(1-u)*height]:[u*width,v*height];
  }
  // A control remains a native button. Its artwork and hit volume live on
  // the table, independent of the current camera and the DOM's layout.
  const controls=new Map();
  function removeControl(button,item){
    item.root.removeFromParent();
    for(const resource of [item.ink.material.map,item.ink.material]){
      resources.delete(resource);resource.dispose();
    }
    controls.delete(button);
  }
  function makeControl(button,wallet){
    const root=new THREE.Group();playing.add(root);
    const [surface,ctx]=canvas(384,448);
    const ink=mesh(controlPlane,keep(new THREE.MeshBasicMaterial({
      map:texture(surface),transparent:true,depthWrite:false,toneMapped:false
    })),root);
    ink.rotation.x=-Math.PI/2;
    const coins=[];
    if(wallet){
      const set=chipMats[DEN.indexOf(+button.dataset.v)];
      for(let i=0;i<4;i++){
        const coin=mesh(coinShape,set,root);coin.rotation.y=Math.PI/2;
        coins.push(coin);
      }
    }
    const item={root,ink,ctx,coins,wallet};
    controls.set(button,item);return item;
  }
  function printControl(button,item,amount,focus){
    const {ctx:x,wallet,ink}=item;
    const selected=button.classList.contains('tgt'),hot=focus||button.classList.contains('hov');
    const trim=cleanColor(state.look?.trim,'#ecd28e');
    const key=[button.dataset.k,amount,selected,hot,trim].join('/');
    if(key===item.key)return;
    item.key=key;
    x.clearRect(0,0,384,448);
    const circle=(r,color,line=0)=>{
      x.beginPath();x.arc(192,182,r,0,Math.PI*2);
      if(line){x.lineWidth=line;x.strokeStyle=color;x.stroke()}
      else{x.fillStyle=color;x.fill()}
    };
    if(wallet){
      x.shadowBlur=20;x.shadowColor='#000';x.shadowOffsetY=8;
      circle(144,'#0008');x.shadowColor='transparent';
      if(hot)circle(169,'#fff',10);
    }else{
      const accent=hot?'#fff':selected?'#ffe28b':trim;
      circle(156,selected?'#49330680':'#04161757');
      circle(156,'#0005',13);circle(156,accent,selected||hot?10:5);
      if(selected||hot)circle(139,accent,3);
      const label={ll:'Lucky Lucky',main:'Main',bu:'Buster',tri:'TriLux'}[button.dataset.k];
      const text=(s,y,size,w,color)=>{
        x.save();x.translate(0,y);x.scale(1,amount?1.08:1.23);
        x.font='800 '+size+'px Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';
        x.lineJoin='round';x.lineWidth=7;x.strokeStyle='#07130fd9';x.strokeText(s,192,0,w);
        x.fillStyle=color;x.fillText(s,192,0,w);x.restore();
      };
      if(amount){
        text(label,342,59,button.dataset.k==='ll'?300:362,'#fff9e8');
        text(amount,411,68,364,accent);
      }else if(button.dataset.k==='ll'){
        text('Lucky',140,66,239,'#fff9e8');text('Lucky',221,66,239,'#fff9e8');
      }else text(label,182,button.dataset.k==='main'?81:69,249,selected?accent:'#fff9e8');
    }
    ink.material.map.needsUpdate=true;
  }
  function syncControls(spots){
    const live=new Set();
    function place(button,x,z,r,wallet){
      const item=controls.get(button)||makeControl(button,wallet);
      live.add(button);
      const {root,coins,ink}=item;
      root.position.set(x,.061,z);root.scale.setScalar(r);
      ink.scale.set(384/156,448/156,1);ink.position.z=42/156;
      const focus=button.matches(':focus-visible');
      let top=0;
      if(wallet){
        const n=1+Math.min(3,Number(button.dataset.n)||0);
        const flip=button.getAnimations().find(a=>a.animationName==='cflip'&&a.playState==='running');
        const u=flip?Math.min(1,flip.currentTime/765):0;
        if(flip)requestPaint();
        for(const [i,coin] of coins.entries()){
          coin.visible=i<n;coin.scale.setScalar(1.91);
          coin.position.y=.1+i*.198;
          coin.rotation.set(0,Math.PI/2+(i===n-1?0:.13*i),0);
          if(i===n-1&&u){
            coin.position.y+=7*u*(1-u);
            coin.rotation.x=u*4*Math.PI;
          }
        }
        top=n*.198;
        // A dark translucent wash over an unavailable denomination keeps
        // its face legible without mutating the dealer's shared materials.
        if(!item.shade){
          item.shade=mesh(controlShade,disabledInk,root);
          item.shade.rotation.x=-Math.PI/2;
        }
        item.shade.material=phase==='betting'?disabledInk:restingInk;
        item.shade.visible=phase!=='betting'||button.disabled;
        item.shade.position.y=top+.009;
      }
      const amount=wallet?'':button.dataset.amount||button.querySelector('.sa')?.textContent||'';
      printControl(button,item,amount,focus);
      item.point=new THREE.Vector3(x,.061+top*r,z);
      item.radius=r;item.height=top*r;
      item.hasAmount=!!amount;item.piles=[];
    }
    for(const [button,{x,z,ring,guest}] of spots)if(!guest)place(button,x,z,ring,false);
    // Keep occupied slots in the same physical place between rounds,
    // even while the DOM hides its betting controls for player actions.
    const buttons=[...document.querySelectorAll('#rack [data-v]')];
    const gap=Math.min(1.08,width/height*1.53);
    buttons.forEach((button,i)=>{
      if(phase!=='betting'&&button.dataset.count==='0')return;
      const x=(i-(buttons.length-1)/2)*gap;
      place(button,x,4.68-.045*x*x,.45*gap,true);
    });
    for(const [b,item] of controls)if(!live.has(b))removeControl(b,item);
  }
  function pick(clientX,clientY){
    if(!mounted||!rendered||hidden||state.preview||state.visible===false)return null;
    const [x,y]=localPoint(clientX,clientY);
    const ray=new THREE.Raycaster();
    ray.setFromCamera({x:x/width*2-1,y:1-y/height*2},camera);
    let best=Infinity,hit=null;
    for(const [button,item] of controls){
      const {point,radius,height:h}=item;
      if(!button.isConnected||!button.offsetWidth||item.wallet&&(phase!=='betting'||button.disabled))continue;
      // A tall wager may stand well above its printed circle.
      for(const coin of item.piles){
        const t=(coin.position.y-ray.ray.origin.y)/ray.ray.direction.y;
        if(t<=0||t>=best)continue;
        const p=ray.ray.at(t,new THREE.Vector3());
        if(Math.hypot(p.x-coin.position.x,p.z-coin.position.z)<=coin.scale.x*.54){
          best=t;hit=button;
        }
      }
      // Intersect top, centre and base of a short chip stack. A little
      // extra width gives touch targets a forgiving edge on narrow screens.
      for(const dy of h?[0,h/2,h]:[0]){
        const t=(point.y-dy-ray.ray.origin.y)/ray.ray.direction.y;
        if(t<=0||t>=best)continue;
        const p=ray.ray.at(t,new THREE.Vector3());
        const dx=(p.x-point.x)/radius,dz=(p.z-point.z)/radius;
        if(Math.hypot(dx,dz)<=(item.wallet?1.1:1.18)||
           item.hasAmount&&Math.abs(dx)<1.18&&dz>0&&dz<1.7){
          best=t;hit=button;
        }
      }
    }
    return hit;
  }
  function pinHud(layout){
    const rect=host.getBoundingClientRect(),labels=[];
    const occupied=new Set();
    const pin=(el,x,y,show=true)=>{
      if(!el)return;
      const r=el.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const applied=getComputedStyle(el).translate.split(' ').map(parseFloat);
      const [lx,ly]=localPoint(r.left+r.width/2,r.top+r.height/2,rect);
      const dx=x-lx+(applied[0]||0),dy=y-ly+(applied[1]||0);
      labels.push({el,dx,dy,show});occupied.add(el);
    };
    for(const [button,item] of controls){
      const p=projectPoint(item.point);pin(button,p.x,p.y,p.inFront);
    }
    const left=width>height*1.12?Math.max(10,parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--il'))||0):7;
    const right=width-(document.documentElement.classList.contains('land')?188+left:7);
    const top=height*(width>height*1.12?.145:.157),bottom=height*(width>height*1.12?.76:.65);
    const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
    for(const hand of layout.values()){
      const {center,z,slot,size,n,count,step,extra,el,dealer,guest}=hand;
      if(!n)continue;
      const handCenter=center+size*(n-count)*step*.5;
      const mid=projectPoint(new THREE.Vector3(handCenter,.10,z));
      const half=size*(1+step*(n-1)+extra)*.5;
      const corners=[];
      for(const x of [-half,half])for(const dz of [-.7,.7])corners.push(projectPoint(new THREE.Vector3(handCenter+x,.1,z+dz*size)));
      const minX=Math.min(...corners.map(v=>v.x)),maxX=Math.max(...corners.map(v=>v.x)),maxY=Math.max(...corners.map(v=>v.y));
      const total=el.querySelector('.tot'),result=el.querySelector('.res');
      const margin=(total?.offsetWidth||30)*.5+4;
      const beside=!guest&&slot>3.5&&maxX+margin*2<right;
      let tx=beside?maxX+margin:mid.x,ty=beside?mid.y:maxY+5;
      const visible=mid.inFront&&minX<right&&maxX>left&&mid.y>top-25&&mid.y<bottom+25;
      if(!visible){
        // Keep scores legible if a player deliberately looks away from a hand.
        tx=(left+right)*.5+(dealer?-42:42+center*33);
        ty=height*.34;
      }
      pin(total,clamp(tx,left+margin,right-margin),clamp(ty,top,bottom),visible||!guest);
      pin(result,mid.x,mid.y,visible);
    }
    for(const [id,object] of [['discTxt',discardTop],['shoeTxt',shoeLip]]){
      const el=document.getElementById(id);
      if(!el)continue;
      const p=projectPoint(object.parent.localToWorld(new THREE.Vector3(0,.08,1.22)));
      const margin=el.offsetWidth*.5+4;
      const shift=width>height*1.12?(id==='shoeTxt'?23:-23):0;
      pin(el,clamp(p.x+shift,left+margin,right-margin),p.y+9,p.inFront&&p.x>left-20&&p.x<right+20&&p.y>top&&p.y<bottom-28);
    }
    for(const el of hud)if(!occupied.has(el)){
      for(const key of ['--qc-x','--qc-y','--qc-vis'])el.style.removeProperty(key);
      hud.delete(el);
    }
    for(const {el,dx,dy,show} of labels){
      hud.add(el);
      const set=(key,value)=>{if(el.style.getPropertyValue(key)!==value)el.style.setProperty(key,value)};
      set('--qc-x',dx.toFixed(1)+'px');
      set('--qc-y',dy.toFixed(1)+'px');
      set('--qc-vis',show?'visible':'hidden');
    }
  }
  function placeCard(m,target,size,split,reduced,now){
    // A larger hand can need more room, and a split moves an existing card.
    // Slide from its last resting place instead of inventing another shoe flight.
    if(!m.rest){
      m.rest=target.clone();m.restFrom=target.clone();m.restTarget=target.clone();
      m.restScale=m.scaleFrom=m.scaleTarget=size;m.layoutStart=now-220;
    }else if(m.restTarget.distanceToSquared(target)>1e-10||m.scaleTarget!==size){
      m.restFrom.copy(m.rest);m.scaleFrom=m.restScale;
      m.restTarget.copy(target);m.scaleTarget=size;m.layoutStart=now;m.layoutSplit=split!==null;
    }
    const t=reduced?1:m.layoutSplit?(split??1):Math.min(1,(now-m.layoutStart)/220);
    const ease=m.layoutSplit?t:1-Math.pow(1-t,3);
    m.rest.lerpVectors(m.restFrom,m.restTarget,ease);
    m.restScale=m.scaleFrom+(m.scaleTarget-m.scaleFrom)*ease;
    m.root.position.copy(m.rest);m.root.scale.setScalar(m.restScale);
    return t<1;
  }
  function syncPieces(){
    if(state.preview||state.visible===false){clearModels();clearHud();controls.forEach((item,b)=>removeControl(b,item));rings.count=0;return false}
    const {layout,spots}=tableLayout(),marker=new THREE.Object3D();
    marker.rotation.x=-Math.PI/2;rings.count=0;
    syncControls(spots);
    for(const {x,z,ring,guest} of spots.values()){
      if(!guest)continue;
      if(rings.count>=48)break;
      marker.position.set(x,.06,z);marker.scale.setScalar(ring);
      marker.updateMatrix();rings.setMatrixAt(rings.count++,marker.matrix);
    }
    rings.instanceMatrix.needsUpdate=true;
    const active=new Set(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,now=performance.now();let moving=false;
    const progress=(el,kind)=>{
      if(reduced||!el)return null;
      const anim=el.getAnimations().find(a=>(!kind||a.id==='qc21-card-'+kind)&&
        (a.playState==='running'||a.pending||(kind==='collect'&&a.effect.getTiming().fill==='forwards')));
      if(!anim)return null;
      if(anim.playState==='running'||anim.pending)moving=true;
      return anim.effect.getComputedTiming().progress??0;
    };
    for(const el of document.querySelectorAll('#table .card,#table .chips .cx:not(.cchange),#root>.chip.ghost')){
      const isCard=el.classList.contains('card'),ghost=el.classList.contains('ghost');
      const k=DEN.findIndex(d=>el.classList.contains('c'+d));
      const hand=layout.get(el.parentElement),bet=spots.get(el.closest('.spot,.sb'));
      if(isCard?!hand:k<0||(!ghost&&!bet))continue;
      const down=el.classList.contains('down');
      if(isCard&&down&&!backTexture)continue;
      const m=models.get(el)||addModel(el,isCard,k);
      active.add(el);
      const collect=isCard?progress(el,'collect'):null;
      const t=isCard?(collect??progress(el,'deal')):progress(el),arc=t===null?0:Math.sin(t*Math.PI);
      if(isCard){
        const deck=state.look?.deck||'classic',signature=[deck,plate.naturalWidth,linen.naturalWidth,worn.naturalWidth,el.getAttribute('aria-label')].join('/');
        if(!down&&m.signature!==signature){
          const map=cardPrint(el,deck),old=m.face.material.map;
          if(old){old.dispose();resources.delete(old)}
          m.face.material.map=map;m.face.material.needsUpdate=true;m.signature=signature;
        }
        const flip=progress(el.querySelector('.in'),'reveal'),peek=progress(el,'peek'),split=progress(el,'split');
        const check=peek===null?0:Math.sin(peek*Math.PI),i=+el.style.getPropertyValue('--i');
        const side=el.classList.contains('side');
        const angle=((+el.dataset.r||0)+(side?90:0))*Math.PI/180;
        m.root.rotation.set(-Math.PI/2,0,-angle+.4*arc,'XYZ');
        const turn=flip!==null?1-flip:down?1:0;
        m.leaf.rotation.y=Math.PI*turn;
        m.leaf.rotation.x=.24*arc+.08*check;
        // Preserve the stock's clearance continuously while it turns over.
        // A peek only tips the existing face-down card in its own place.
        m.leaf.position.z=.53*Math.sin(turn*Math.PI)+.018*turn+.12*check;
        m.leaf.position.x=.4*Math.sin(turn*Math.PI);
        const {center,z,count,size,step,extra,dealer}=hand;
        const x=center+size*((i-(count-1)/2)*step+(side?.5:-.5)*extra);
        if(placeCard(m,new THREE.Vector3(x,.067+(dealer?0:i*.031),z),size,split,reduced,now))moving=true;
        let scale=m.restScale;
        if(t!==null){
          const target=(collect!==null?discardTop:shoeLip).getWorldPosition(new THREE.Vector3());
          const u=collect!==null?t:1-t;
          m.root.position.lerp(target,u);m.root.position.y+=arc*.91+.04*u;
          scale+=(.76-scale)*u;
        }
        m.root.scale.setScalar(scale);
        m.root.visible=collect===null||collect<1;
        m.shadow.visible=t===null;
        m.shadow.position.x=.035+m.leaf.position.x;
        m.shadow.scale.x=Math.max(.08,Math.abs(Math.cos(turn*Math.PI)));
        m.shadow.material.opacity=.63*(1-.78*Math.sin(turn*Math.PI)-.25*check);
      }else if(ghost){
        // The flight follows projected controls. Unproject at the
        // camera's focal distance so the first frame originates at the tap.
        const r=el.getBoundingClientRect(),b=host.getBoundingClientRect();
        const [lx,ly]=localPoint(r.x+r.width*.5,r.y+r.height*.5,b);
        const dest=new THREE.Vector3(lx/width*2-1,1-ly/height*2,0).unproject(camera);
        const ray=dest.sub(camera.position).normalize();
        m.root.position.copy(camera.position).addScaledVector(ray,distance*.55-arc);
        m.root.scale.setScalar(distance*.55*2*Math.tan(camera.fov*Math.PI/360)*el.offsetWidth/height);
        m.root.rotation.set(arc*.84,Math.PI/2+arc*4.1,.24*arc);
      }else{
        const pile=el.parentElement,k=Number(el.style.getPropertyValue('--k'))||0;
        const dx=(Number(el.style.getPropertyValue('--x'))||0)+(pile.closest('.paid')?(pile.classList.contains('p')?.44:-.44):0);
        progress(pile);
        m.root.position.set(bet.x+dx*bet.diameter,.063+(.052+k*.105)*bet.diameter,bet.z);
        m.root.rotation.set(0,Math.PI/2+Math.sin(k*9)*.19,0);
        m.root.scale.setScalar(bet.diameter);
        const control=controls.get(el.closest('.spot,.sb'));
        if(control)control.piles.push(m.root);
      }
      const ink=isCard?el.querySelector('.in'):el;if(ink.style.opacity!=='0')ink.style.opacity='0';
    }
    for(const [el,m] of models)if(!active.has(el))dropModel(el,m);
    pinHud(layout);
    return moving;
  }
  let exploring=false,yaw=0,pitch=.62,distance=15,gesture,inputHost;
  const pointers=new Map();
  function view(){
    if(!mounted||state.preview||!width||!height)return;
    const wide=width>height*1.12;
    const land=document.documentElement.classList.contains('land');
    const shortWide=land&&width-184>=height*1.12;
    camera.clearViewOffset();camera.fov=shortWide?33:wide?39:45;camera.updateProjectionMatrix();
    camera.setViewOffset(width,height,land?92:0,height*(shortWide?.05:land?.025:wide?.055:.075),width,height);
    const target=new THREE.Vector3(0,.025,0);
    camera.position.setFromSphericalCoords(distance,Math.PI/2-pitch,yaw).add(target);
    camera.lookAt(target);
    camera.updateMatrixWorld();requestPaint();
  }
  function zoomBy(factor){if(mounted&&!state.preview&&Number.isFinite(factor)&&factor>0){distance=Math.min(36,Math.max(5,distance*factor));view()}}
  function orbitBy(dx,dy){
    if(!mounted||state.preview||!Number.isFinite(dx)||!Number.isFinite(dy))return;
    yaw+=dx*Math.PI/180;pitch=Math.max(.19,Math.min(1.38,pitch+dy*Math.PI/180));view();
  }
  function resetView(){
    yaw=0;pitch=.62;distance=15;view();
  }
  function setExplore(value){
    exploring=!!value&&!state.preview&&mounted;cancelGrab();gesture=null;pointers.clear();
    requestPaint();return exploring;
  }
  let tap,grabId;
  function cancelGrab(){
    if(grabId!=null)window.qc21CancelGrab?.(grabId);
    grabId=null;tap=null;
  }
  function touch(e){
    if(!mounted||!rendered||disposed||hidden||state.preview||state.visible===false)return;
    if(document.documentElement.matches('.sig[data-g=play]')&&!exploring)return;
    if((e.type==='pointerdown'||e.type==='wheel')&&e.target.closest('button,a,select,input,textarea,.modal,.sinfo,footer,#rack,.bets,#sceneExploreControls,[role=button]'))return;
    const id=e.pointerId;
    if(e.type==='wheel'){e.preventDefault();cancelGrab();zoomBy(Math.exp(.0018*e.deltaY));return}
    if(e.type==='pointerdown'){
      if(e.button!==0)return;
      inputHost.setPointerCapture(id);
      if(pointers.size)cancelGrab();
      else{
        const button=pick(e.clientX,e.clientY);
        tap={id,button,x:e.clientX,y:e.clientY};
        if(button&&window.qc21Grab?.(e,button))grabId=id;
      }
    }else if(!pointers.has(id))return;
    if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>7)tap=null;
    if(e.type!=='pointerdown'&&e.type!=='pointermove'){
      const button=tap?.button;
      pointers.delete(id);gesture=null;tap=null;
      if(e.type!=='pointerup')cancelGrab();else grabId=null;
      if(e.type==='pointerup'&&phase==='betting'&&button&&!button.disabled&&button===pick(e.clientX,e.clientY))button.click();
      return;
    }
    pointers.set(id,localPoint(e.clientX,e.clientY));
    if(grabId!=null||tap&&e.type==='pointermove')return;
    const [[x,y],second]=pointers.values(),d=second?Math.hypot(second[0]-x,second[1]-y):0;
    if(gesture&&gesture.n===pointers.size){
      if(d&&gesture.d)zoomBy(gesture.d/d);
      else orbitBy((gesture.x-x)*180/width,(y-gesture.y)*95/height);
    }
    gesture={x,y,d,n:pointers.size};
  }
  function listen(on){
    if(on)inputHost=document.getElementById('app')||host;
    if(!inputHost)return;
    for(const type of ['focusin','focusout'])inputHost[on?'addEventListener':'removeEventListener'](type,requestPaint);
    for(const type of ['pointerdown','pointerup','pointermove','pointercancel','lostpointercapture','wheel'])inputHost[on?'addEventListener':'removeEventListener'](type,touch,{passive:false,capture:true});
    if(!on)inputHost=null;
  }
  const worlds=['casino','orbital','grove','abyss','volcanic','christmas'];
  const worldLights=['#ffc576','#70ceff','#78ffbf','#40ebff','#ff671e','#ffe1b9'];
  let globe,scenery,worldIndex=-1,worldResources,facade,brand,rings,panorama;
  function makeWorld(){
    // One equirectangular image around the camera. Face its centre toward
    // the dealer (-Z), with increasing longitude to the player's right.
    globe=mesh(new THREE.SphereGeometry(61,96,48),keep(new THREE.MeshBasicMaterial({side:THREE.BackSide,depthWrite:false,fog:false,toneMapped:false})));
    globe.scale.x=-1;globe.rotation.y=-Math.PI/2;globe.renderOrder=-30;
    globe.visible=false;
    // A narrow phone would see only ~22 degrees of the distant landscape.
    // Widen its perspective uniformly, leaving the play camera, foreground
    // geometry and the panorama's one-to-one orbital angles untouched.
    globe.material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
        // On a wide table the camera looks down toward the chips. Keep
        // the far horizon in the small strip of sky above the back rail.
        float wide = smoothstep(0.58, 1.55, aspect);
        gl_Position.xy *= mix(0.34, 0.56, wide);
        gl_Position.y -= wide * 0.42 * gl_Position.w;
      `);
    };

    facade=new THREE.Group();scene.add(facade);
    disk(8.87,6.97,-.49,.51,railMat);
    disk(8.84,6.94,-.78,.07,trimMat);
    disk(8.67,6.77,-.95,.27,woodMat);
    disk(7.95,6.05,-1.1,.055,edgeMat);
    disk(6.84,5.06,-1.68,1.12,railMat);
    disk(6.99,5.21,-2.26,.08,trimMat);
    disk(7.19,5.41,-2.41,.24,woodMat);
    // Keep the gold stamp fixed to the felt as the camera moves.
    const [stamp]=canvas(1024,256);
    const ink=texture(stamp);
    brand=mesh(new THREE.PlaneGeometry(4.4,1.1),keep(new THREE.MeshBasicMaterial({map:ink,depthWrite:false,transparent:true,opacity:.73})),facade);
    brand.rotation.x=-Math.PI/2;brand.position.set(0,.059,-.19);
    rings=new THREE.InstancedMesh(keep(new THREE.RingGeometry(.966,1,72)),trimMat,48);
    rings.frustumCulled=false;rings.count=0;facade.add(rings);
    const peg=keep(new THREE.CylinderGeometry(.057,.057,.16,12));
    const studs=new THREE.InstancedMesh(peg,trimMat,64),dummy=new THREE.Object3D();
    for(let i=0;i<64;i++){
      const a=i*Math.PI/32;
      dummy.position.set(8.83*Math.sin(a),-.51,6.94*Math.cos(a)-.5);dummy.rotation.set(Math.PI/2,0,-a);dummy.updateMatrix();studs.setMatrixAt(i,dummy.matrix);
    }
    table.add(studs);
  }
  function releasePanorama(){
    if(!panorama)return;
    panorama.onload=panorama.onerror=null;
    if(!panorama.complete)panorama.removeAttribute('src');
    panorama=null;
    const mat=globe.material;
    if(mat.map){resources.delete(mat.map);mat.map.dispose();mat.map=null}
    globe.visible=false;
    delete host.dataset.panorama;
  }
  function panoramaMap(image){
    // Overlap only the adjoining edges behind the player. Split this single
    // crossfade across U=0/1 so the front landmark stays at U=.5.
    const h=image.naturalHeight,half=Math.max(1,Math.round(image.naturalWidth/148));
    const band=2*half,w=image.naturalWidth-band;
    const [join,x]=canvas(band,h),[surface,ctx]=canvas(w,h);
    x.drawImage(image,0,0);
    const fade=x.createLinearGradient(0,0,band,0);
    fade.addColorStop(0,'transparent');fade.addColorStop(1,'black');
    x.globalCompositeOperation='destination-in';x.fillStyle=fade;x.fillRect(0,0,band,h);
    x.globalCompositeOperation='destination-over';x.drawImage(image,-w,0);
    ctx.drawImage(image,-half,0);
    ctx.drawImage(join,-half,0);ctx.drawImage(join,w-half,0);
    // Large screens magnify a small portion of the sphere. Restore a
    // little local contrast once at decode time, in source pixels. Bound
    // the correction to avoid bright halos along lights and silhouettes.
    if(!matchMedia('(pointer:coarse)').matches&&w*h<=2000000){
      const frame=ctx.getImageData(0,0,w,h),pixels=frame.data;
      const original=pixels.slice(),row=4*w;
      for(let i=row+4;i<pixels.length-row-4;i+=4){
        if(i%row===0||i%row===row-4)continue;
        for(let j=i;j<i+3;j++){
          const detail=original[j]-(original[j-4]+original[j+4]+original[j-row]+original[j+row])*.25;
          pixels[j]+=Math.max(-8,Math.min(8,detail*.5));
        }
      }
      ctx.putImageData(frame,0,0);
    }
    const map=texture(surface);
    map.wrapS=THREE.RepeatWrapping; // Filter across the rear seam at U=0/1.
    return map;
  }
  function loadPanorama(index){
    // Keep only the active room decoded. A late load must never replace
    // another world or repopulate a renderer destroyed by switching to 2D.
    releasePanorama();
    const image=panorama=new Image(),world=worlds[index];
    image.decoding='async';
    image.onload=()=>{
      if(image!==panorama||disposed)return;
      const map=panoramaMap(image);
      image.onload=image.onerror=null;
      image.removeAttribute('src');
      globe.material.map=map;globe.material.needsUpdate=true;globe.visible=true;
      host.dataset.panorama=world;
      requestPaint();
    };
    image.onerror=()=>{if(image===panorama)host.dataset.panorama='error'};
    image.src=new URL('img/worlds/'+world+'.png',scriptURL).href;
  }
  function buildWorld(index){
    worldIndex=index;
    if(scenery){
      scenery.removeFromParent();
      for(const item of worldResources){resources.delete(item);item.dispose()}
    }
    const old=new Set(resources);
    scenery=new THREE.Group();scene.add(scenery);
    const noise=rng(19+index),color=worldLights[index];
    const light=keep(new THREE.MeshBasicMaterial({color,toneMapped:false,fog:false}));
    const dark=material({color:['#372019','#131f36','#30251a','#082934','#281817','#61391c'][index],metalness:index===2?.04:.55,roughness:.4});
    const crystal=keep(new THREE.MeshPhysicalMaterial({color,roughness:.19,metalness:.42,clearcoat:1,emissive:color,emissiveIntensity:index===4?.35:.19,flatShading:true}));
    // Deck below the table and the surrounding architectural bays have
    // separate radii so lateral movement produces real occlusion and parallax.
    const deck=mesh(new THREE.CylinderGeometry(11.8,11.35,.45,96),dark,scenery);
    deck.position.y=-2.76;deck.receiveShadow=true;
    const ring=(r,y,thick,mat)=>{
      const t=mesh(new THREE.TorusGeometry(r,thick,8,112),mat,scenery);t.rotation.x=-Math.PI/2;t.position.y=y;return t;
    };
    ring(11.81,-2.59,.06,light);ring(10.8,-2.53,.027,trimMat);ring(9.95,-2.53,.023,trimMat);
    const batch=(geo,mat,count,fn)=>{
      const group=new THREE.InstancedMesh(keep(geo),mat,count),d=new THREE.Object3D();
      for(let i=0;i<count;i++){
        const a=(i+.5)/count*Math.PI*2;d.rotation.set(0,a,0);d.scale.setScalar(1);
        fn(d,a,i);d.updateMatrix();group.setMatrixAt(i,d.matrix);
      }
      scenery.add(group);return group;
    };
    if(index===0||index===1||index===3||index===5){
      // Bronze picture windows, segmented pressure hull or oceanarium ribs.
      const bays=index===0?16:index===1?10:12;
      const radius=39.8;
      for(let tier=0;tier<2;tier++){
        batch(new THREE.BoxGeometry(1,1,1),tier?light:dark,bays,(d,a)=>{
          const r=radius-tier*.65;
          d.position.set(Math.sin(a)*r,1,Math.cos(a)*r);
          d.scale.set(tier?.065:index===1?1.7:.83,33,tier?.08:1.27);
          if(index===1)d.rotation.x=.22;
        });
      }
      for(const y of [-11,11]){
        ring(radius,y,.67,dark);ring(radius-.68,y,.071,light);
      }
      if(index===0){
        ring(27,10.3,.16,trimMat);
      }else if(index===1){
        ring(14,-3,.06,light);ring(16,-3,.14,dark);
        batch(new THREE.BoxGeometry(.8,.13,1.4),crystal,48,(d,a)=>d.position.set(15*Math.sin(a),-3,15*Math.cos(a)));
      }else{
        const bubble=keep(new THREE.MeshPhysicalMaterial({color:'#b3f5ff',roughness:.08,metalness:.32,transparent:true,opacity:.28,depthWrite:false,clearcoat:1}));
        batch(new THREE.SphereGeometry(1,10,8),bubble,100,(d,a)=>{
          d.position.set(17*Math.sin(a),noise()*15-7,17*Math.cos(a));d.scale.setScalar(noise()**3*.23+.025);
        });
      }
    }else{
      const grove=index===2;
      batch(new THREE.DodecahedronGeometry(1,0),dark,80,(d,a)=>{
        const r=13+noise()*12;
        d.position.set(Math.sin(a)*r,-8.6-noise()*2,Math.cos(a)*r);d.scale.set(1.2+noise(),2+noise()*4,2.4);
      });
      batch(new THREE.OctahedronGeometry(1),crystal,94,(d,a,i)=>{
        const r=12.5+noise()*4,h=noise()**3*(grove?3.75:2.5)+.3;
        d.position.set(Math.sin(a)*r,-3.1,Math.cos(a)*r);d.scale.set(.17+.17*noise(),h,.34);d.rotation.x=noise()-.5;
      });
    }
    if(index===5){
      // Garland is kept separate from the scenery and tracks the player's
      // Christmas-light preference without affecting the other worlds.
      const garland=new THREE.Group();garland.name='festive';scenery.add(garland);
      const points=[];
      for(let i=0;i<29;i++)points.push(new THREE.Vector3((i-14)*.39,6.15+.22*Math.cos(i*Math.PI/7),-8.9));
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),70,.018,5),dark,garland);
      const lamps=['#ff5757','#fff0a0','#96ff96','#83cdff'].map(color=>keep(new THREE.MeshBasicMaterial({color,toneMapped:false})));
      const bulb=keep(new THREE.SphereGeometry(.082,10,8));
      points.forEach((p,i)=>{const m=mesh(bulb,lamps[i%4],garland);m.position.copy(p);m.scale.y=1.36});
    }
    const positions=[];
    for(let i=0;i<720;i++){
      const a=noise()*Math.PI*2,r=11.8+noise()*24;
      positions.push(r*Math.sin(a),noise()*25-10,r*Math.cos(a));
    }
    const geo=keep(new THREE.BufferGeometry());geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    scenery.add(new THREE.Points(geo,keep(new THREE.PointsMaterial({size:.044,color,transparent:true,opacity:.72,depthWrite:false}))));
    // Return lights along the rail respond to each surrounding environment.
    const side=new THREE.PointLight(color,index?65:18,13,2);
    side.position.set(4.9,2,-3.6);scenery.add(side);
    if(index&&index!==5){
      for(let i=0;i<2;i++){
        const s=i?1:-1;
        if(index===2||index===4){
          // Irregular cut quartz. A recessed darker core, coloured facets
          // and polished prism ridges give the clusters depth as we orbit.
          const mineral=index===2?'#29dcc5':'#58160f';
          const shell=keep(new THREE.MeshPhysicalMaterial({
            color:mineral,roughness:.125,metalness:index===2?.18:.62,clearcoat:1,
            transparent:true,opacity:index===2?.48:.8,depthWrite:false,
            emissive:index===2?'#006356':'#390903',emissiveIntensity:.46,flatShading:true
          }));
          const core=material({color:index===2?'#034538':'#190f12',roughness:.18,metalness:.52});
          const vein=keep(new THREE.LineBasicMaterial({color:index===2?'#a5ffec':'#ff702a',transparent:true,opacity:index===2?.51:.7}));
          for(let j=0;j<4;j++){
            const points=[new THREE.Vector2(.88,-1),new THREE.Vector2(1,.35+noise()*.32),new THREE.Vector2(.01,1)];
            const geo=new THREE.LatheGeometry(points,6);
            const shard=mesh(geo,shell,scenery);
            shard.position.set(s*(2.85+j*.31),.24,-7.8-noise()*.5);
            shard.scale.set(.16+.19*noise(),.62+noise()*1.08,.22+.15*noise());
            shard.rotation.set(.1*noise(),noise()*1.6,s*(.36-j*.21));
            const inside=mesh(geo,core,shard);inside.scale.set(.72,.91,.72);
            const edges=new THREE.LineSegments(keep(new THREE.EdgesGeometry(geo,25)),vein);shard.add(edges);
          }
        }else{
          const rib=mesh(new THREE.TorusGeometry(6.2,.105,10,44,1.16),dark,scenery);
          rib.rotation.z=i?0:Math.PI-1.16;rib.position.set(-s*2.5,-.63,-8.5);
          const strip=mesh(new THREE.TorusGeometry(6.06,.036,8,44,1.16),light,scenery);
          strip.rotation.copy(rib.rotation);strip.position.copy(rib.position);
        }
      }
    }
    worldResources=[...resources].filter(item=>!old.has(item));
    loadPanorama(index);
  }
  function presentWorld(){
    globe.position.copy(camera.position);
    const lights=scenery.getObjectByName('festive');
    if(lights)lights.visible=state.xmas!==false;
  }
  function paint() {
    frame = 0; if (!mounted || disposed || hidden || state.visible === false || document.hidden || !width || !height) return;
    try { presentWorld();const moving=syncPieces();if(moving)requestPaint();if(shadowDirty){renderer.shadowMap.needsUpdate=true;shadowDirty=false;} renderer.render(scene,camera); frames++;
      if(!rendered){rendered=true;requestPaint();host.dataset.scene='ready';document.documentElement.classList.add('scene3d');host.dispatchEvent(new CustomEvent('qc21scene',{bubbles:true,detail:{ready:true,version:'2.1.0'}}));}
    }
    catch (error) {console.warn(error);fail(); }
  }
  function requestPaint() { if(!frame && mounted && !disposed && state.visible !== false && !document.hidden) frame=requestAnimationFrame(paint); }
  function resize() {
    if(!host || !renderer || disposed) return;
    const w=Math.round(host.clientWidth),h=Math.round(host.clientHeight);if(!w||!h)return;
    const rect=host.getBoundingClientRect(),rot=document.documentElement.classList.contains('rot');
    const scale=(rot?rect.height:rect.width)/w||1;
    const compact=matchMedia('(pointer:coarse)').matches||Math.min(w,h)<550;
    const budget=compact?2800000:8400000;
    // Browser zoom-out can expose more CSS pixels than the physical display.
    // Honour that density instead of supersampling a large virtual viewport.
    const density=window.devicePixelRatio||1;
    const target=compact||density<1?density:Math.max(1.35,density);
    const dpr=Math.min(target*scale,Math.sqrt(budget/(w*h)));
    shadowDirty=true;const changed=w!==width||h!==height;
    if(changed&&rendered){rendered=false;host.dataset.scene='resizing';}
    width=w;height=h;if(renderer.getPixelRatio()!==dpr)renderer.setPixelRatio(dpr);if(changed)renderer.setSize(w,h,false);camera.aspect=w/h;

    camera.clearViewOffset();
    if(state.preview){
      // Studio borrows this same renderer. Fit the full furniture, rather than
      // opening a second WebGL context or pretending a flat thumbnail is live.
      table.scale.set(1,1,1);camera.fov=36;camera.updateProjectionMatrix();
      const target=new THREE.Vector3(0,.05,-.5),direction=new THREE.Vector3(0,.54,.842).normalize(),points=[];
      for(let i=0;i<48;i++){const a=i/48*Math.PI*2;points.push(new THREE.Vector3(Math.sin(a)*8.65,.5,Math.cos(a)*6.75-.5),new THREE.Vector3(Math.sin(a)*8.65,-.72,Math.cos(a)*6.75-.5));}
      points.push(new THREE.Vector3(3.3,1.2,-4.6),new THREE.Vector3(-3.3,1.2,-4.6));
      let low=8,high=65;
      for(let i=0;i<20;i++){const d=(low+high)/2;camera.position.copy(target).addScaledVector(direction,d);camera.lookAt(target);camera.updateMatrixWorld();const fits=points.every(p=>{const v=p.clone().project(camera);return Math.abs(v.x)<=.94&&Math.abs(v.y)<=.88});if(fits)high=d;else low=d;}
      camera.position.copy(target).addScaledVector(direction,high);camera.lookAt(target);camera.updateMatrixWorld();requestPaint();return;
    }
    view();
  }
  function update(next={}) {
    const wasPreview=!!state.preview;state={...state,...next};if(next.look)state.look={...next.look};phase=next.phase||phase;
    if(!mounted||disposed)return;
    if(wasPreview!==!!state.preview)resize();
    if(state.visible===false||state.preview){cancelGrab();pointers.clear();gesture=null;clearHud()}
    const L=state.look||{},keyString=JSON.stringify(L);
    if(keyString!==lastLook){
      lastLook=keyString;
      const felt=cleanColor(L.felt,'#14764a');feltMat.color.set(felt).multiplyScalar(1.08);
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
      glow.color.set(cleanColor(L.lightColor,'#e7b768'));glow.intensity=10+strength*18;
      rim.color.set(['aurora','ocean','midnight'].includes(L.room)?cleanColor(L.lightColor,'#a2cbd9'):'#a2cbd9');
      stitchLines.visible=!!L.stitch;stitchLines.material.color.set(cleanColor(L.stitchColor,'#a98c5c'));
      DEN.forEach((d,i)=>{const color=cleanColor(L.chipColors?.[d],DEFAULT_COLORS[i]);const appearance=color+'|'+L.chipStyle+'|'+L.chipEdge;if(chipMats[i][0].userData.color===appearance)return;chipMats[i][0].userData.color=appearance;
        const cap=chipMap(d,color),side=chipMap(d,color,true);chipTextures[i].forEach(t=>{t.dispose();resources.delete(t)});chipTextures[i]=[cap,side];chipMats[i][0].map=side;chipMats[i][1].map=chipMats[i][2].map=cap;chipMats[i].forEach((m,face)=>{m.roughness=L.chipStyle==='gilded'?.37:L.chipStyle==='obsidian'?.3:.65;m.metalness=L.chipStyle==='gilded'?.29:L.chipStyle==='obsidian'?.2:.05;m.emissive.set(color);m.emissiveIntensity=L.chipStyle==='neon'?(face ? .035 : .12):0;m.needsUpdate=true;});
      });
      const nextBack=BACKS[L.back]?L.back:'red';
      if(nextBack!==lastBack){lastBack=nextBack;const request=++backLoad,generation=epoch;
        new THREE.TextureLoader().load(new URL(BACKS[nextBack],scriptURL).href,t=>{
          if(disposed||request!==backLoad||generation!==epoch){t.dispose();return;}
          t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());keep(t);
          if(backTexture){backTexture.dispose();resources.delete(backTexture);}backTexture=t;backMat.map=t;backMat.needsUpdate=true;
          discardTop.material.map=shoeLip.material.map=t;discardTop.material.color.set('#ffffff');shoeLip.material.color.set('#ffffff');discardTop.material.needsUpdate=shoeLip.material.needsUpdate=true;requestPaint();
        },undefined,()=>{});
      }
      shadowDirty=true;
    }
    const nextWorld=Math.max(0,worlds.indexOf(L.world));
    if(worldIndex!==nextWorld){buildWorld(nextWorld);shadowDirty=true}
    const stamp=brand.material.map,ctx=stamp.image.getContext('2d');
    if(stamp.userData.name!==state.name||!stamp.userData.painted){
      ctx.clearRect(0,0,1024,256);ctx.fillStyle='#f8d79b';ctx.textAlign='center';ctx.font='bold 96px Georgia,serif';
      ctx.fillText(String(state.name||'Queen City 21').toUpperCase(),512,137,980);
      ctx.font='bold 26px system-ui';ctx.fillText('♦      B L A C K J A C K      ♦',512,209);
      stamp.needsUpdate=true;stamp.userData.name=state.name;stamp.userData.painted=true;
    }
    const full=Math.max(1,Number(state.shoeTotal)||416);
    if(Number.isFinite(state.shoeRemaining)){const f=Math.max(0,Math.min(1,state.shoeRemaining/full));shoePile.scale.y=Math.max(.002,.755*f);shoePile.position.y=.32+.185*f;shoeLip.rotation.x=-Math.PI/2+Math.asin(.405*f);shoeLip.position.set(0,.39+.33*f,.32);shoePile.visible=shoeLip.visible=f>0;shadowDirty=true;}
    if(Number.isFinite(state.discarded)){const f=Math.max(0,Math.min(1,state.discarded/full));discardPile.scale.y=Math.max(.003,f);discardPile.position.y=.287+.31*f;discardTop.position.y=.292+.62*f;discardPile.visible=discardTop.visible=f>0;shadowDirty=true;}
    if(state.chipCounts){DEN.forEach((d,i)=>{const raw=Array.isArray(state.chipCounts)?state.chipCounts[i+2]:state.chipCounts[d];if(!Number.isFinite(raw))return;const total=Math.max(0,Math.min(40,Math.floor(raw))),loose=looseStacks.find(s=>s.index===i),reserve=loose?Math.min(loose.max,Math.floor(total/4)):0;if(loose)loose.mesh.count=reserve;rolls[i].count=total-reserve;});shadowDirty=true;}
    requestPaint();
  }
  function fail() {
    clearModels();clearHud();if(host)host.dataset.scene='fallback';document.documentElement.classList.remove('scene3d');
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
        renderer=new THREE.WebGLRenderer({alpha:false,antialias:true,powerPreference:'default',failIfMajorPerformanceCaveat:false});
        renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
        renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
        renderer.domElement.style.cssText='display:block;width:100%;height:100%;pointer-events:none';renderer.domElement.setAttribute('aria-hidden','true');
        renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();fail()});
        renderer.domElement.addEventListener('webglcontextrestored',()=>{if(disposed||generation!==epoch)return;mounted=true;shadowDirty=true;rendered=false;paint()});
        host.appendChild(renderer.domElement);makeScene();makeWorld();setupModels();listen(true);mounted=true;width=height=0;resize();update(state);paint();
        if(!mounted)return false;
        resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);
        visibleObserver=new IntersectionObserver(entries=>{hidden=!entries[0]?.isIntersecting;if(!hidden)requestPaint()});visibleObserver.observe(host);
        document.addEventListener('visibilitychange',visibility);window.addEventListener('resize',resize,{passive:true});
        return true;
      }catch(error){console.warn(error);if(generation!==epoch)return false;fail();if(renderer){renderer.dispose();renderer.domElement.remove()}return false;}
    })();
    return mountPromise;
  }
  function destroy(){
    if(host)listen(false);observer?.disconnect();layoutObserver?.disconnect();document.querySelector('#table')?.removeEventListener('scroll',requestPaint);clearModels();clearHud();controls.clear();cancelGrab();pointers.clear();exploring=false;yaw=0;pitch=.62;distance=15;worldIndex=-1;scenery=null;worldResources=null;releasePanorama();
    epoch++;disposed=true;mounted=false;rendered=false;lastLook='';lastBack='';backTexture=null;rolls=[];looseStacks=[];chipMats=[];chipTextures=[];if(frame)cancelAnimationFrame(frame);frame=0;resizeObserver?.disconnect();visibleObserver?.disconnect();window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visibility);
    resources.forEach(r=>r.dispose?.());resources.clear();renderer?.dispose();renderer?.domElement.remove();document.documentElement.classList.remove('scene3d');if(host)host.dataset.scene='off';mountPromise=null;
  }
  window.QC21Scene={mount,update,resize,destroy,setExplore,resetView,orbitBy,zoomBy,get exploring(){return exploring},
    get ready(){return mounted&&rendered&&!disposed},get version(){return '2.1.0'},
    get stats(){return renderer?{models:models.size,frames,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures}:null},
    project(x,y,z){if(!camera||!THREE)return null;camera.updateMatrixWorld();const v=new THREE.Vector3(x,y,z).project(camera);return {x:(v.x+1)*50,y:(1-v.y)*50}},
    pick,
    anchor(name){if(!camera||!THREE)return null;
      const item=controls.get(name);
      if(item){const p=projectPoint(item.point);return {x:100*p.x/width,y:100*p.y/height,world:item.point.toArray()}}
      const object=name==='shoe'?shoeLip:name==='discard'?discardTop:models.get(name)?.root;if(!object)return null;object.updateWorldMatrix(true,false);camera.updateMatrixWorld();const point=object.getWorldPosition(new THREE.Vector3()),v=point.clone().project(camera);return{x:(v.x+1)*50,y:(1-v.y)*50,world:point.toArray()}},
    redraw:requestPaint
  };
})();
