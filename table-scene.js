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
  const CHIP_THICKNESS = .086, CHIP_STEP = .088;
  const cleanColor = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
  let THREE, renderer, scene, camera, host, table, railMat, woodMat, feltMat, trimMat, edgeMat;
  let feltTexture, leatherTexture, woodTexture, environment, environmentSource, environmentTarget, carbonTexture, stoneTexture, feltKind='baize';
  let key, rim, glow, hemisphere, fill, stitchLines, frame = 0, resizeObserver, visibleObserver, mounted = false, disposed = false;
  let casinoRoom, casinoReflection, casinoProbeDirty = false;
  let width = 0, height = 0, lastLook = '', phase = 'bet', mountPromise, rendered = false, frames = 0;
  let shoePile, shoeLip, discardPile, discardTop, equipmentMats, rolls = [], looseStacks = [];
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
    if(!environmentSource){
      const [c, x] = canvas(512, 256);
      const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#a3aaa8'); g.addColorStop(.45, '#282c2a'); g.addColorStop(1, '#080b0d'); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
      x.fillStyle = '#ffe7b8'; x.fillRect(60, 40, 100, 28); x.fillStyle = '#dcecff'; x.fillRect(335, 43, 92, 52);
      environmentSource=texture(c);environmentSource.mapping=THREE.EquirectangularReflectionMapping;
    }
    environmentSource.needsUpdate=true;
    const pmrem=new THREE.PMREMGenerator(renderer);let target;
    try{target=keep(pmrem.fromEquirectangular(environmentSource))}finally{pmrem.dispose()}
    if(environmentTarget){resources.delete(environmentTarget);environmentTarget.dispose()}
    environmentTarget=target;return target.texture;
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
    const art=window.QCChipArt,L=state.look||{};
    if(!art)throw new Error('Shared chip artwork is unavailable');
    // The shared artwork supplies pigment and printing. Room lighting,
    // beveled normals and real shadows supply depth in the 3D view.
    const options={color,style:L.chipStyle||'photo',edge:L.chipEdge||'classic',lighting:false};
    return texture(edge?art.edgeCanvas(value,options):art.faceCanvas(value,options));
  }
  function chipAppearance(color) {
    const L=state.look||{};
    return [color,L.chipStyle||'photo',L.chipEdge||'classic'].join('|');
  }
  function finishChip(mats) {
    const style=state.look?.chipStyle||'photo';
    const finishes={photo:[.82,.69,.01],ceramic:[.74,.63,0],gilded:[.78,.54,.045],obsidian:[.68,.51,.025],neon:[.78,.63,.01]};
    const [edgeRoughness,faceRoughness,metalness]=finishes[style]||finishes.photo;
    mats.forEach((m,face)=>{
      m.roughness=face?faceRoughness:edgeRoughness;
      m.metalness=metalness;
      // Even the fluorescent collection is printed pigment, not a light.
      m.emissive.set(0x000000);m.emissiveIntensity=0;m.needsUpdate=true;
    });
  }
  function chipMaterialSet(index, color) {
    const cap=chipMap(DEN[index],color),side=chipMap(DEN[index],color,true);
    chipTextures[index]=[cap,side];
    const mats=[material({map:side}),material({map:cap}),material({map:cap})];
    finishChip(mats);mats[0].userData.color=chipAppearance(color);
    chipMats[index]=mats;return mats;
  }
  function chipGeometry(radius, thickness, segments=64) {
    // One mesh, including softly rounded shoulders. Three material groups
    // keep the cylindrical insert band separate from the two printed faces.
    const geo=new THREE.BufferGeometry(),positions=[],normals=[],uvs=[],indices=[];
    const half=thickness/2,profile=[[.968,-1],[.986,-.92],[1,-.66],[1,.66],[.986,.92],[.968,1]];
    for(let row=0;row<profile.length;row++){
      const [r,y]=profile[row],before=profile[Math.max(0,row-1)],after=profile[Math.min(profile.length-1,row+1)];
      let nr=(after[1]-before[1])*half,ny=(before[0]-after[0])*radius;
      if(row===0){nr=0;ny=-1}else if(row===profile.length-1){nr=0;ny=1}
      const length=Math.hypot(nr,ny);nr/=length;ny/=length;
      for(let i=0;i<=segments;i++){
        const angle=i/segments*Math.PI*2,sin=Math.sin(angle),cos=Math.cos(angle);
        positions.push(sin*radius*r,y*half,cos*radius*r);
        normals.push(sin*nr,ny,cos*nr);
        // A cap's CanvasTexture angle is -theta. Reverse the band U so
        // inserts continue through the shoulder without changing direction.
        uvs.push(1-i/segments,(y+1)/2);
      }
    }
    for(let row=0;row<profile.length-1;row++)for(let i=0;i<segments;i++){
      const a=row*(segments+1)+i,b=a+1,d=a+segments+1,c=d+1;
      indices.push(a,b,d,b,c,d);
    }
    geo.addGroup(0,indices.length,0);
    for(const sign of [1,-1]){
      const start=indices.length;
      const ring=(fraction,orientation)=>{
        const first=positions.length/3;
        for(let i=0;i<=segments;i++){
          const angle=i/segments*Math.PI*2,sin=Math.sin(angle),cos=Math.cos(angle);
          positions.push(sin*radius*.968*fraction,sign*half,cos*radius*.968*fraction);
          normals.push(0,sign,0);uvs.push(.5+.5*cos*fraction,.5+.5*sin*fraction*orientation);
        }
        return first;
      };
      const disc=(fraction,orientation)=>{
        const center=positions.length/3;
        positions.push(0,sign*half,0);normals.push(0,sign,0);uvs.push(.5,.5);
        const edge=ring(fraction,orientation);
        for(let i=0;i<segments;i++){
          if(sign===1)indices.push(center,edge+i,edge+i+1);
          else indices.push(center,edge+i+1,edge+i);
        }
      };
      if(sign===-1){
        // Inserts pass straight through the chip, including asymmetric wide
        // pairs. Keep their angular mapping on both shoulders; only the inner
        // printed label changes orientation so its underside is readable.
        // The UV seam follows the shared artwork's circular inlay border.
        const inlay=160/256,inner=ring(inlay,1),outer=ring(1,1);
        for(let i=0;i<segments;i++)indices.push(inner+i,inner+i+1,outer+i,inner+i+1,outer+i+1,outer+i);
        disc(inlay,-1);
      }else disc(1,1);
      geo.addGroup(start,indices.length-start,sign===1?1:2);
    }
    geo.setIndex(indices);
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    geo.computeBoundingSphere();return geo;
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
  function finishEquipment(L){
    if(!equipmentMats)return;
    const finishes={
      brass:{body:'#705333',trim:'#d3ad69',base:'#594226',glass:'#d6c89f',roughness:.34,metalness:.76,clearcoat:.45,glassRoughness:.12,opacity:.32},
      chrome:{body:'#82939f',trim:'#d9e4eb',base:'#566773',glass:'#bed6de',roughness:.24,metalness:.88,clearcoat:.35,glassRoughness:.08,opacity:.30},
      smoke:{body:'#202a33',trim:'#647684',base:'#172029',glass:'#7a909c',roughness:.42,metalness:.68,clearcoat:.30,glassRoughness:.18,opacity:.42}
    };
    const finish=finishes[L.equipment],{body,trim,base,glass}=equipmentMats;
    // Original follows the current table colors and world roughness, just as
    // the formerly shared materials did. Other finishes stay on equipment.
    trim.copy(trimMat);base.copy(woodMat);
    body.color.set(finish?.body||'#0c1116');
    body.roughness=finish?.roughness??.26;body.metalness=finish?.metalness??.22;
    body.clearcoat=finish?.clearcoat??1;body.clearcoatRoughness=finish ? .18 : .14;
    glass.color.set(finish?.glass||'#a4ced2');
    glass.roughness=finish?.glassRoughness??.1;glass.opacity=finish?.opacity??.34;
    if(finish){
      trim.color.set(finish.trim);trim.roughness=Math.max(.18,finish.roughness-.06);trim.metalness=finish.metalness;
      base.map=null;base.color.set(finish.base);base.roughness=finish.roughness+.08;base.metalness=finish.metalness;
    }
    for(const mat of [body,trim,base,glass])mat.needsUpdate=true;
  }
  function makeEquipment(){
    const lacquer=keep(new THREE.MeshPhysicalMaterial({color:'#0c1116',clearcoat:1,clearcoatRoughness:.14,metalness:.22,roughness:.26}));
    const well=material({color:'#0d0c0b',roughness:.84});
    const brass=keep(trimMat.clone()),base=keep(woodMat.clone()),tray=new THREE.Group();table.add(tray);tray.position.set(0,0,-4.36);tray.scale.set(.86,.86,.89);
    pool(4.22,1.7,.03,.08,tray);
    box(4.12,.15,1.61,base,tray,[0,.135,0]);
    box(4.13,.032,1.62,brass,tray,[0,.219,0]);
    box(4.06,.1,1.55,lacquer,tray,[0,.28,0]);
    box(3.94,.04,1.39,well,tray,[0,.331,0]);
    const diameter=.592,coin=keep(chipGeometry(diameter/2,diameter*CHIP_THICKNESS,32)),dummy=new THREE.Object3D(),noise=rng(288);
    for(let k=0;k<6;k++){
      const xp=(k-2.5)*.65;
      if(k)box(.016,.075,1.38,brass,tray,[xp-.325,.365,0]);
      const color=cleanColor(state.look?.chipColors?.[DEN[k]],DEFAULT_COLORS[k]);
      const coins=new THREE.InstancedMesh(coin,chipMaterialSet(k,color),40);
      for(let i=0;i<40;i++){
        const front=i%3===0;
        const tier=front?Math.floor(i/3):i-Math.ceil(i/3);
        dummy.position.set(xp+.016*(noise()-.5),.352+diameter*(CHIP_THICKNESS/2+tier*CHIP_STEP),front?.335:-.335);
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
    equipmentMats={body:lacquer,trim:brass,base,glass};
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
    hemisphere=new THREE.HemisphereLight('#c4dbe3','#12201d',1.02);scene.add(hemisphere);
    key=new THREE.DirectionalLight('#ffdfbe',2.7);key.position.set(-6,10,1);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-10;key.shadow.camera.right=10;key.shadow.camera.top=9;key.shadow.camera.bottom=-9;key.shadow.camera.near=1;key.shadow.camera.far=32;key.shadow.normalBias=.035;key.shadow.bias=-.0002;key.shadow.radius=3;scene.add(key);
    rim=new THREE.DirectionalLight('#a2cbd9',1.24);rim.position.set(7,6,-8);scene.add(rim);
    glow=new THREE.PointLight('#e7b768',15,15,2);glow.position.set(-1.3,3.3,-.8);scene.add(glow);
    fill=new THREE.DirectionalLight('#d2e4e1',.65);fill.position.set(0,4,9);scene.add(fill);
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
    coinShape=keep(chipGeometry(.5,CHIP_THICKNESS));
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
    m.root.removeFromParent();if(m.coin)shadowDirty=true;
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
    }else{
      m.coin=mesh(coinShape,chipMats[k],root);m.coin.castShadow=m.coin.receiveShadow=true;shadowDirty=true;
    }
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
    item.root.removeFromParent();if(item.wallet)shadowDirty=true;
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
        coin.castShadow=coin.receiveShadow=true;shadowDirty=true;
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
    const compactAmount=worldIndex===0;
    const insetCaption=compactAmount&&width<=height*1.12&&!document.documentElement.classList.contains('land')&&['ll','tri'].includes(button.dataset.k);
    const key=[button.dataset.k,amount,selected,hot,trim,compactAmount,insetCaption].join('/');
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
      const text=(s,y,size,w,color,center=192)=>{
        x.save();x.translate(0,y);x.scale(1,amount?1.08:1.23);
        x.font='800 '+size+'px Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';
        x.lineJoin='round';x.lineWidth=7;x.strokeStyle='#07130fd9';x.strokeText(s,center,0,w);
        x.fillStyle=color;x.fillText(s,center,0,w);x.restore();
      };
      if(amount){
        // Keep the Casino amount above the wallet at its lower seated angle.
        // In portrait, move the two outer captions inward without changing
        // their circles or hit targets. Keep the text stroke inside its map.
        if(compactAmount)text(label+' '+amount,306,59,insetCaption?320:364,accent,insetCaption?(button.dataset.k==='ll'?220:164):192);
        else{
          text(label,342,59,button.dataset.k==='ll'?300:362,'#fff9e8');
          text(amount,411,68,364,accent);
        }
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
        if(flip||item.flipping!==!!flip){item.flipping=!!flip;shadowDirty=true;}
        if(item.count!==n){item.count=n;shadowDirty=true;}
        for(const [i,coin] of coins.entries()){
          coin.visible=i<n;coin.scale.setScalar(1.91);
          coin.position.y=(CHIP_THICKNESS/2+i*CHIP_STEP)*1.91;
          coin.rotation.set(0,Math.PI/2+(i===n-1?0:.13*i),0);
          if(i===n-1&&u){
            coin.position.y+=7*u*(1-u);
            coin.rotation.x=u*4*Math.PI;
          }
        }
        top=(CHIP_THICKNESS+(n-1)*CHIP_STEP)*1.91;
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
    if(state.preview)showSamples();else if(samples)samples.visible=false;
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
        shadowDirty=true;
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
        const placement=[bet.x,bet.z,bet.diameter,dx,k].join('/');
        if(placement!==m.chipPlacement){m.chipPlacement=placement;shadowDirty=true;}
        m.root.position.set(bet.x+dx*bet.diameter,.063+(CHIP_THICKNESS/2+k*CHIP_STEP)*bet.diameter,bet.z);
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
  let exploring=false,yaw=0,pitch=.62,distance=15,homeDistance=15,gesture,inputHost;
  const pointers=new Map();
  function view(){
    if(!mounted||state.preview||!width||!height)return;
    const wide=width>height*1.12;
    const land=document.documentElement.classList.contains('land');
    const casinoWide=worldIndex===0&&wide&&!land;
    const casinoPortrait=worldIndex===0&&!wide&&!land;
    const shortWide=land&&width-184>=height*1.12;
    const home=wide&&!land&&!casinoWide?16.8:15;
    if(distance===homeDistance)distance=home;
    homeDistance=home;
    camera.clearViewOffset();camera.fov=shortWide?33:casinoWide?45:wide?39:45;camera.updateProjectionMatrix();
    camera.setViewOffset(width,height,land?92:0,height*(shortWide?.05:land?.025:wide?.031:.075),width,height);
    const target=new THREE.Vector3(0,.025,0);
    const seatedPitch=Math.max(.22,pitch-(casinoWide?.17:casinoPortrait?.09:0));
    camera.position.setFromSphericalCoords(distance,Math.PI/2-seatedPitch,yaw).add(target);
    camera.lookAt(target);
    camera.updateMatrixWorld();requestPaint();
  }
  function zoomBy(factor){if(mounted&&!state.preview&&Number.isFinite(factor)&&factor>0){distance=Math.min(exploring?23:19,Math.max(exploring?7:11.8,distance*factor));view()}}
  function orbitBy(dx,dy){
    if(!mounted||state.preview||!Number.isFinite(dx)||!Number.isFinite(dy))return;
    yaw+=dx*Math.PI/180;pitch=Math.max(exploring?.22:.39,Math.min(exploring?1.38:1.07,pitch+dy*Math.PI/180));view();
  }
  function resetView(){
    yaw=0;pitch=.62;distance=homeDistance;view();
  }
  function setExplore(value){
    exploring=!!value&&!state.preview&&mounted;cancelGrab();gesture=null;pointers.clear();
    if(!exploring){distance=Math.max(11.8,Math.min(19,distance));pitch=Math.max(.39,Math.min(1.07,pitch));view()}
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
    if(e.type==='wheel'){
      e.preventDefault();cancelGrab();
      const delta=e.deltaY*(e.deltaMode===1?24:e.deltaMode===2?100:1);
      zoomBy(Math.exp(Math.max(-.112,Math.min(.112,.00075*delta))));return;
    }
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
    for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])host[on?'addEventListener':'removeEventListener'](type,turnPreview);
    for(const type of ['focusin','focusout'])inputHost[on?'addEventListener':'removeEventListener'](type,requestPaint);
    for(const type of ['pointerdown','pointerup','pointermove','pointercancel','lostpointercapture','wheel'])inputHost[on?'addEventListener':'removeEventListener'](type,touch,{passive:false,capture:true});
    if(!on)inputHost=null;
  }
  const worlds=['casino','orbital','grove','abyss','volcanic','christmas'];
  const worldLights=['#ffc576','#70ceff','#78ffbf','#40ebff','#ff671e','#ffe1b9'];
  let globe,scenery,worldIndex=-1,worldResources,facade,cabinet,brand,rings,panorama;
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
    cabinet=new THREE.Group();table.add(cabinet);
    disk(6.84,5.06,-1.68,1.12,railMat,cabinet);
    disk(6.99,5.21,-2.26,.08,trimMat,cabinet);
    disk(7.19,5.41,-2.41,.24,woodMat,cabinet);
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
  // Room geometry is batched by material and primitive. Keep the full room
  // fixed in world space while cutting away only the wall behind the player.
  let roomCut;
  // Load complete PBR sets as one material change. Keep the procedural
  // surface until all three maps have decoded, including offline startup.
  function scanSurface(mat,name,repeat,finish={}){
    const room=scenery,loader=new THREE.TextureLoader(),maps={};
    let pending=3;
    for(const [slot,suffix] of [['map','diff'],['normalMap','nor_gl'],['roughnessMap','rough']]){
      const url=new URL('img/materials/'+name+'_'+suffix+'_1k.jpg',scriptURL);
      const layer=keep(loader.load(url.href,t=>{
        if(room!==scenery||disposed||!resources.has(t))return;
        if(--pending)return;
        Object.assign(mat,maps);
        mat.color.set(finish.color||(name==='stone_wall'?'#dfc6af':'#926a55'));
        mat.normalScale.setScalar(finish.normal??(name==='stone_wall'?.76:.46));
        mat.roughness=finish.roughness??.9;mat.bumpMap=null;mat.needsUpdate=true;
        finish.onReady?.(mat);
        if(room===scenery&&worldIndex===0)casinoProbeDirty=true;
        requestPaint();
      }));
      if(slot==='map')layer.colorSpace=THREE.SRGBColorSpace;
      layer.wrapS=layer.wrapT=THREE.RepeatWrapping;layer.repeat.setScalar(repeat);
      layer.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      maps[slot]=layer;
    }
  }
  function casinoMaterials(){
    // Scanned albedo, surface normals and roughness remain separate. A
    // metre-scale projection keeps grain from stretching with the joinery.
    const walnut=keep(new THREE.MeshPhysicalMaterial({color:'#5f4937',roughness:.63,
      clearcoat:.18,clearcoatRoughness:.48,map:woodTexture}));
    const walnutFluted=keep(walnut.clone());
    walnutFluted.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vec2 fluteUV=vec2(uv.y,uv.x*.07);
        #ifdef USE_MAP
          vMapUv=fluteUV;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv=fluteUV;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv=fluteUV;
        #endif
      `);
    };
    walnutFluted.customProgramCacheKey=()=> 'casino-flute-grain';
    const stone=material({color:'#c5bba8',roughness:.68});
    const projectSurface=(mat,scale)=>{
      mat.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`
          #include <worldpos_vertex>
          vec4 roomPoint=vec4(transformed,1.0);
          #ifdef USE_INSTANCING
            roomPoint=instanceMatrix*roomPoint;
          #endif
          vec3 roomP=(modelMatrix*roomPoint).xyz;
          vec3 roomN=abs(inverseTransformDirection(transformedNormal,viewMatrix));
          vec2 roomUV=(roomN.y>.65?roomP.xz:(roomN.x>roomN.z?roomP.zy:roomP.xy))/${scale.toFixed(2)};
          #ifdef USE_MAP
            vMapUv=roomUV;
          #endif
          #ifdef USE_NORMALMAP
            vNormalMapUv=roomUV;
          #endif
          #ifdef USE_ROUGHNESSMAP
            vRoughnessMapUv=roomUV;
          #endif
        `);
      };
      mat.customProgramCacheKey=()=>`casino-surface-${scale}`;
    };
    projectSurface(walnut,10);projectSurface(stone,10.5);
    scanSurface(walnut,'dark_wood',1,{color:'#d2bc9f',normal:.12,roughness:.8,onReady:mat=>{
      walnutFluted.map=mat.map;walnutFluted.normalMap=mat.normalMap;walnutFluted.roughnessMap=mat.roughnessMap;
      walnutFluted.color.copy(mat.color);walnutFluted.normalScale.setScalar(.09);walnutFluted.roughness=.85;walnutFluted.needsUpdate=true;
    }});
    scanSurface(stone,'marble_01',1,{color:'#e5decd',normal:.18,roughness:.8});
    const textile=fabric('velvet'),hide=fabric('leather');
    return {walnut,walnutFluted,stone,
      plaster:material({color:'#c3b8a5',roughness:.96}),
      velvet:material({color:'#36473d',map:textile,bumpMap:textile,bumpScale:.016,roughness:.98}),
      upholstery:material({color:'#92735b',map:hide,bumpMap:hide,bumpScale:.018,roughness:.71}),
      brass:material({color:'#b8a17a',metalness:.82,roughness:.39}),
      glass:keep(new THREE.MeshPhysicalMaterial({color:'#91a3ad',metalness:.05,roughness:.17,
        transparent:true,opacity:.09,depthWrite:false,clearcoat:.6,clearcoatRoughness:.16}))};
  }
  function worldLighting(index){
    const casino=index===0,L=state.look||{},strength=Math.max(0,Math.min(100,+L.intensity||35))/100;
    // The casino's practical lights have warm sources and a cool window fill.
    // Other worlds retain their existing lighting and appearance controls.
    hemisphere.color.set(casino?'#d4dce0':'#c4dbe3');
    hemisphere.groundColor.set(casino?'#54483d':'#12201d');hemisphere.intensity=casino?.72:1.02;
    key.color.set(casino?'#ffe7ca':'#ffdfbe');key.intensity=casino?1.85:2.7;
    key.position.set(casino?-4:-6,casino?12:10,casino?3:1);
    rim.color.set(['aurora','ocean','midnight'].includes(L.room)?cleanColor(L.lightColor,'#a2cbd9'):casino?'#bbcedc':'#a2cbd9');
    rim.intensity=casino?.68:1.24;
    fill.color.set(casino?'#e1d8c7':'#d2e4e1');fill.intensity=casino?.46:.65;
    glow.color.set(cleanColor(L.lightColor,'#e7b768'));glow.intensity=casino?7+strength*9:10+strength*18;
    scene.environmentIntensity=casino?.65:1;
    renderer.toneMappingExposure=casino?1.02:.95;
    trimMat.roughness=casino?.38:.27;woodMat.roughness=casino?.52:.38;
    // Keep the one shadow map focused on the playable table. Room furniture
    // gets its own contact shading without another per-frame shadow render.
    shadowDirty=true;
  }
  function casinoProbe(){
    if(!casinoProbeDirty||worldIndex!==0||!casinoRoom)return;
    casinoProbeDirty=false;
    const room=scenery,probe=new THREE.Scene(),pmrem=new THREE.PMREMGenerator(renderer);
    const cube= new THREE.WebGLCubeRenderTarget(128,{type:THREE.HalfFloatType,
      generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
    probe.background=new THREE.Color('#10151b');probe.environment=environment;probe.environmentIntensity=.5;
    probe.add(new THREE.HemisphereLight('#d4dce0','#54483d',.72));
    const lamp=new THREE.DirectionalLight('#ffe7ca',1.85);lamp.position.set(-4,12,3);probe.add(lamp);
    const windowFill=new THREE.DirectionalLight('#bbcedc',.68);windowFill.position.set(7,6,-8);probe.add(windowFill);
    const clipping=renderer.localClippingEnabled,shadow=renderer.shadowMap.enabled;
    let target;
    try{
      // Capture the actual stationary room. Cards and chips stay outside this
      // capture, so a hidden dealer card can never enter the reflection map.
      renderer.localClippingEnabled=false;renderer.shadowMap.enabled=false;
      probe.add(room);room.position.set(0,-.5,.5);room.updateMatrixWorld(true);
      // Capture six independent faces before filtering. Direct fromScene
      // atlas capture produced invalid radiance with the table supports on
      // the tested software WebGL driver; the cube capture stays finite.
      new THREE.CubeCamera(.1,100,cube).update(renderer,probe);
      target=pmrem.fromCubemap(cube.texture);
    }finally{
      room.position.set(0,0,0);scene.add(room);room.updateMatrixWorld(true);
      renderer.localClippingEnabled=clipping;renderer.shadowMap.enabled=shadow;cube.dispose();pmrem.dispose();
    }
    if(casinoReflection){
      resources.delete(casinoReflection);worldResources=worldResources.filter(r=>r!==casinoReflection);casinoReflection.dispose();
    }
    casinoReflection=keep(target);worldResources.push(target);scene.environment=target.texture;
    shadowDirty=true;
  }
  function furnishing(parent){
    const foliage=worldIndex>=2&&worldIndex<=4;
    const geometry={
      block:new THREE.BoxGeometry(),column:new THREE.CylinderGeometry(1,1,1,foliage?7:16),
      cone:new THREE.ConeGeometry(1,1,9),orb:new THREE.SphereGeometry(1,foliage?7:10,foliage?4:7),
      rock:new THREE.DodecahedronGeometry(1,0)
    };
    const finish={
      matte:material({roughness:.83}),brass:material({roughness:.3,metalness:.64}),
      wood:material({roughness:.57,map:woodTexture}),
      lamp:keep(new THREE.MeshBasicMaterial({toneMapped:false})),
      glass:material({roughness:.18,metalness:.25})
    };
    // Break up polished or carved surfaces with object-space grain.
    finish.matte.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 grainP;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        grainP=(instanceMatrix*vec4(position,1.)).xyz;
      `);
      shader.fragmentShader='varying vec3 grainP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 p=fract(floor(grainP*48.)*.1031);
        p+=dot(p,p.yzx+33.33);
        diffuseColor.rgb*=.81+.32*fract((p.x+p.y)*p.z);
      `);
    };
    if(worldIndex===5&&parent===scenery){
      const grain=texture(turbulence(512,512,rng(8834)));
      const stone=material({map:grain,bumpMap:grain,bumpScale:.13,roughness:.92});
      // Continuous coordinates across the jambs, lintel and chimney.
      stone.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
          #include <uv_vertex>
          vec3 wall=(instanceMatrix*vec4(position,1.)).xyz;
          vec2 mUV=(abs(normal.z)>.5 ? wall.xy : abs(normal.x)>.5 ? wall.zy : wall.xz)*.105;
          vMapUv=mUV;
          #ifdef USE_NORMALMAP
            vNormalMapUv=mUV;
            vRoughnessMapUv=mUV;
          #endif
        `);
      };
      grain.wrapS=grain.wrapT=THREE.RepeatWrapping;
      scanSurface(stone,'stone_wall',1);
      finish.masonry=stone;
    }
    const groups=new Map(),dummy=new THREE.Object3D();
    function part(kind,paint,x,y,z,w,h,d,style='matte',rx=0,ry=0,rz=0){
      const key=kind+style;
      if(!groups.has(key))groups.set(key,{geo:geometry[kind],mat:finish[style],items:[]});
      dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.scale.set(w,h,d);dummy.updateMatrix();
      groups.get(key).items.push([dummy.matrix.clone(),new THREE.Color(paint)]);
    }
    function finishBatches(){
      for(const {geo,mat,items} of groups.values()){
        const m=keep(new THREE.InstancedMesh(keep(geo),mat,items.length));
        items.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color)});
        parent.add(m);
      }
    }
    return {part,finishBatches};
  }
  function roomFloor(index,random){
    const indoors=index===0||index===5;
    const [surface,ctx]=canvas(1024);
    const palette=['#36241b','#101b29','#112820','#102d38','#271717','#513224'];
    ctx.fillStyle=palette[index];ctx.fillRect(0,0,1024,1024);
    if(indoors){
      // Offset tongue-and-groove joints and individual heartwood streaks.
      for(let y=0;y<1024;y+=64){
        for(let x=-Math.floor(random()*440);x<1024;x+=512){
          ctx.fillStyle='rgba(228,136,60,'+random()*.12+')';ctx.fillRect(x,y,512,64);
          ctx.strokeStyle='#120806bc';ctx.lineWidth=2;ctx.strokeRect(x,y,512,64);
          ctx.strokeStyle='#f6ca7528';ctx.lineWidth=1;ctx.strokeRect(x+2,y+2,508,60);
          for(let j=0;j<92;j++){
            const py=y+random()*64;
            ctx.strokeStyle=random()<.5?'#16070028':'#dd945515';ctx.beginPath();
            ctx.moveTo(x,py);ctx.bezierCurveTo(x+160,py+random()*9,x+280,py-random()*8,x+510,py);ctx.stroke();
          }
        }
      }
    }else{
      ctx.strokeStyle=index===1?'#75c3e675':'#05090988';ctx.lineWidth=3;
      for(let y=0;y<1024;y+=256)for(let x=0;x<1024;x+=256){
        ctx.strokeRect(x,y,256,256);
        for(const i of [11,245])for(const j of [11,245]){
          ctx.fillStyle='#0008';ctx.beginPath();ctx.arc(x+i,y+j,4,0,Math.PI*2);ctx.fill();
        }
      }
    }
    for(let i=0;i<45000;i++){
      ctx.fillStyle=random()<.5?'#ffd9ab0e':'#0002';ctx.fillRect(random()*1024,random()*1024,2,2);
    }
    const floor=mesh(index===0?new THREE.BoxGeometry(43,.45,43):new THREE.CylinderGeometry(indoors?25:11.4,indoors?25:11.4,.45,128),
      material({map:texture(surface,indoors?[5,5]:[2,2]),roughness:.8}),scenery);
    if(indoors)scanSurface(floor.material,'wooden_floor_01',index===0?3:5,index===0?{color:'#b8aa95',normal:.2,roughness:.84}:{});
    floor.position.y=-5.725;floor.receiveShadow=true;floor.userData.keepFloor=true;
    // A full pedestal joins the cabinet to the floor, with contact shade.
    const supports=index===0?[[3.1,-3.29,4.34,woodMat],[3.94,-5.32,.055,trimMat],[4.05,-5.40,.16,woodMat]]:
      [[5.35,-3.72,2.52,railMat],[5.62,-4.93,.14,trimMat],[6.05,-5.21,.56,woodMat]];
    for(const [r,y,h,m] of supports){
      const support=disk(r,r*.78,y,h,m,scenery);support.castShadow=index===0;support.userData.keepFloor=true;
    }
    const [shade,s]=canvas(256),g=s.createRadialGradient(128,128,52,128,128,128);
    g.addColorStop(0,'#000e');g.addColorStop(.64,'#0009');g.addColorStop(1,'#0000');
    s.fillStyle=g;s.fillRect(0,0,256,256);
    const shadow=mesh(new THREE.PlaneGeometry(23,19),keep(new THREE.MeshBasicMaterial({map:texture(shade),transparent:true,depthWrite:false})),scenery);
    shadow.rotation.x=-Math.PI/2;shadow.position.set(0,-5.48,-.35);shadow.userData.keepFloor=true;
    if(indoors){
      const [rug,x]=canvas(1536),rose=index===5;
      x.translate(768,768);x.fillStyle=rose?'#5b1b1e':'#122b28';x.fillRect(-768,-768,1536,1536);
      for(const [r,w] of [[756,6],[741,3],[716,1],[683,4],[658,2],[605,1],[593,4]]){
        x.strokeStyle=rose?'#daae76':'#766c51';x.lineWidth=w;x.beginPath();x.arc(0,0,r,0,Math.PI*2);x.stroke();
      }
      for(let i=0;i<144;i++){
        x.rotate(Math.PI/72);x.strokeStyle=rose?'#d7b374b8':'#99896a85';x.lineWidth=2;
        x.beginPath();x.moveTo(0,686);x.lineTo(15,708);x.lineTo(0,735);x.lineTo(-15,708);x.closePath();x.stroke();
        x.fillStyle=rose?'#f1b77795':'#a58b6266';x.fillRect(-3,705,6,6);
        if(i%2)continue;
        x.beginPath();x.moveTo(-28,648);x.lineTo(0,616);x.lineTo(28,648);x.stroke();
      }
      const mat=material({map:texture(rug),roughness:1});
      const circle=mesh(new THREE.CircleGeometry(12,144),mat,scenery);
      circle.rotation.x=-Math.PI/2;circle.position.y=-5.495;circle.receiveShadow=true;circle.userData.keepFloor=true;
    }
  }
  // Bake multi-scale noise once per selected room. The same material is
  // shared by every block, with different offsets in the texture atlas.
  function turbulence(w,h,random){
    const [map,ctx]=canvas(w,h);
    ctx.fillStyle='black';ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    for(let size=8;size<=w;size*=2){
      const [tile,x]=canvas(size,Math.round(size*h/w));
      const data=x.createImageData(tile.width,tile.height);
      for(let i=0;i<data.data.length;i+=4){
        const v=random()*255;
        data.data[i]=data.data[i+1]=data.data[i+2]=v;data.data[i+3]=255;
      }
      x.putImageData(data,0,0);ctx.globalAlpha=.333*Math.pow(8/size,.5);
      ctx.drawImage(tile,0,0,w,h);
    }
    return map;
  }
  function flameTexture(random){
    const w=768,h=448,noise=turbulence(w,h,random);
    const [surface,ctx]=canvas(w,h),out=ctx.createImageData(w,h);
    const field=noise.getContext('2d').getImageData(0,0,w,h).data;
    const sample=(x,y)=>field[4*(Math.min(h-1,Math.max(0,y|0))*w+Math.min(w-1,Math.max(0,x|0)))]/255;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const dx=x/w-.5,level=y/h,i=(y*w+x)*4;
      const warp=sample(x,y)-.5;
      const gas=sample((x*2.5%w)*.13+x*.83+warp*117,y*.74+warp*48);
      const hot=level-.61+warp*.93+gas*.49-.94*dx*dx;
      out.data[i]=Math.max(0,hot+.22)*770;
      out.data[i+1]=Math.max(0,hot+.035)*537;
      out.data[i+2]=Math.max(0,hot-.28)*660;
      out.data[i+3]=Math.max(0,hot+.22)*830*Math.min(1,level*8)*Math.min(1,(.5-Math.abs(dx))*16);
    }
    ctx.putImageData(out,0,0);
    for(let i=0;i<190;i++){
      ctx.fillStyle=i%2?'#fff8a4':'#e97812';ctx.fillRect(random()*w,h-random()**2*h,.4+random()*1.7,1+random()*4);
    }
    return texture(surface);
  }
  function snowyPines(random){
    // Irregular, snow-dusted bough silhouettes standing behind the glazing.
    const [sheet,x]=canvas(512,1024);
    const stroke=(a,b,c,d,w,color)=>{
      x.strokeStyle=color;x.lineWidth=w;x.beginPath();x.moveTo(a,b);x.lineTo(c,d);x.stroke();
    };
    stroke(256,52,256,1024,13,'#0e1927');
    for(let i=0;i<240;i++){
      const y=937-i*3.8,b=(.43+random()*.52)*y*.27*(i%2?1:-1);
      const drop=Math.abs(b)*(.2+random()*.3)+10;
      stroke(256,y,256+b,y+drop,5,'#142734');
      for(let k=0;k<75;k++){
        const t=k/75,px=256+b*t,py=y+t*drop;
        const size=(1-t*.62)*(9+random()*y*.046);
        stroke(px,py,px+size*Math.sign(b),py+size*.78,3,'#142936');
        stroke(px,py,px+size*Math.sign(b),py-size*.49,2.8,random()<.32?'#7493ab':'#284859');
      }
    }
    const mat=keep(new THREE.MeshBasicMaterial({map:texture(sheet),alphaTest:.35,side:THREE.DoubleSide,toneMapped:false}));
    const trees=keep(new THREE.InstancedMesh(keep(new THREE.PlaneGeometry()),mat,126)),d=new THREE.Object3D();
    for(let i=0;i<trees.count;i++){
      const a=i*2.39996,r=19.95+random()*3.3,h=3.9+random()*9.5;
      d.position.set(Math.sin(a)*r,h*.5-5.7,Math.cos(a)*r);
      d.rotation.y=a;d.scale.set(h*(.29+random()*.23),h,1);d.updateMatrix();
      trees.setMatrixAt(i,d.matrix);trees.setColorAt(i,new THREE.Color().setScalar(.28+random()*.54));
    }
    scenery.add(trees);
    const flakes=[];
    for(let i=0;i<4400;i++){
      const a=random()*Math.PI*2,r=19.1+random()*2;
      flakes.push(Math.sin(a)*r,random()*13-5.4,Math.cos(a)*r);
    }
    const g=keep(new THREE.BufferGeometry());
    g.setAttribute('position',new THREE.Float32BufferAttribute(flakes,3));
    scenery.add(new THREE.Points(g,keep(new THREE.PointsMaterial({size:.055,color:'#b1cbdd',transparent:true,opacity:.69,depthWrite:false}))));
  }
  function glowBatch(parent,spots){
    const [surface,x]=canvas(128),gradient=x.createRadialGradient(64,64,0,64,64,64);
    for(const [t,c] of [[0,'#fff9dfae'],[.13,'#ffcb6e68'],[.42,'#fa922124'],[1,'#ff750000']])gradient.addColorStop(t,c);
    x.fillStyle=gradient;x.fillRect(0,0,128,128);
    const mat=keep(new THREE.MeshBasicMaterial({map:texture(surface),transparent:true,side:THREE.DoubleSide,
      blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,opacity:.71}));
    const halos=keep(new THREE.InstancedMesh(keep(new THREE.PlaneGeometry()),mat,spots.length));
    const dummy=new THREE.Object3D();
    spots.forEach(([x,y,z,w,h],i)=>{
      dummy.position.set(x,y,z);dummy.scale.set(w,h,1);dummy.updateMatrix();halos.setMatrixAt(i,dummy.matrix);
    });
    parent.add(halos);
  }
  function salon(index,random,part){
    const winter=index===5,brass='#c89954',walnut='#79412a';
    const wallRadius=18.5,bays=16,step=Math.PI*2/bays;
    // Glass looks into a night skyline or a snow-covered fir forest. These
    // silhouettes, individual windows and snowflakes are geometry at depth.
    const wall=mesh(new THREE.CylinderGeometry(24,24,24,128,1,true),
      keep(new THREE.MeshBasicMaterial({color:winter?'#243d54':'#0f1b35',side:THREE.BackSide})),scenery);
    if(winter)snowyPines(random);
    else for(let j=0;j<130;j++){
      const a=random()*Math.PI*2,r=20+random()*3.25;
      const px=Math.sin(a)*r,pz=Math.cos(a)*r,h=1+random()*9;
      {
        const w=.52+random()*1.4;
        part('block','#081322',px,h*.5-5.5,pz,w,h,.8,'matte',0,a);
        for(let k=0;k<h/.43;k++)for(let b=-1;b<=1;b++){
          if(random()<.47)continue;
          const dx=b*w*.28;
          part('block',random()<.45?'#c3884c':'#58748b',px-.42*Math.sin(a)+dx*Math.cos(a),k*.43-5.2,pz-.42*Math.cos(a)-dx*Math.sin(a),w*.17,.14,.03,'lamp',0,a);
        }
      }
    }
    for(let j=0;j<bays;j++){
      const a=j*step,r=wallRadius;
      function panel(dx,y,z,w,h,d,color,finish='wood'){
        part('block',color,dx*Math.cos(a)-z*Math.sin(a),y,-z*Math.cos(a)-dx*Math.sin(a),w,h,d,finish,0,a);
      }
      const width=2*r*Math.tan(step/2);
      panel(0,-4.32,r,width+.04,2.36,.35,walnut);
      for(const y of [-5.32,-3.29,4,4.47]){
        panel(0,y,r-.11,width+.11,.22,.46,walnut);
        panel(0,y+.12,r-.34,width+.08,.046,.045,brass,'brass');
      }
      for(let i=-2;i<=2;i++){
        const dx=i*1.37;
        panel(dx,-4.32,r-.2,1.24,1.66,.1,'#472116');
        panel(dx,-4.32,r-.26,1.06,1.49,.11,walnut);
      }
      for(const dx of [-width/2,0]){
        panel(dx,.35,r,.105,7.5,.16,walnut);
        panel(dx,.35,r-.1,.027,7.5,.026,brass,'brass');
      }
      panel(0,1.1,r,width,.09,.16,walnut);
      panel(width/2,.3,r-.1,.68,11.6,.78,winter?walnut:'#172828');
      for(const dx of [.17,-.17])panel(width/2+dx,.23,r-.5,.035,11.38,.034,brass,'brass');
      for(const y of [-4.8,-3,2.2,3.65])panel(width/2,y,r-.1,.94,.14,.94,brass,'brass');
      // Milk glass sconces and stepped brass fittings.
      panel(width/2,.2,r-.61,.36,1.36,.24,'#ffe0aa','lamp');
      for(const y of [-.52,.92])panel(width/2,y,r-.61,.5,.1,.36,brass,'brass');
    }
    if(winter)lodge(random,part);
    else cocktailBar(random,part);
  }
  function cocktailBar(random,part){
    const brass='#c8974a',halos=[];
    // A single back bar with backlit bottle shelves and fluted marble counter.
    const slab=(x,y,z,w,h,d,c,m='wood')=>part('block',c,x,y,z,w,h,d,m);
    slab(0,-1.77,-16.4,11.2,7.45,.45,'#311b11');
    for(let i=-2;i<=2;i++){
      const x=i*2.15;
      slab(x,-1,-16.14,2.04,4.62,.08,'#532817','matte');
      for(const dx of [-1,1])slab(x+dx,-1,-16,.06,4.9,.12,brass,'brass');
      for(let j=0;j<3;j++){
        const y=-2.99+j*1.39;
        slab(x,y,-15.71,2,.115,.76,'#6f3a21');
        slab(x,y+.07,-15.98,1.99,.064,.11,'#ffca68','lamp');
        for(let k=0;k<6;k++){
          const bx=x+(k-2.5)*.315,h=.38+random()*.57,w=.082+random()*.053;
          if(k===2)halos.push([x,y+.57,-15.21,2.31,1.26]);
          const c=['#3f704b','#962f19','#c3762d','#38858b','#1e352a'][Math.floor(random()*5)];
          part('column',c,bx,y+h/2+.08,-15.54,w,h,w,'glass');
          part('orb',c,bx,y+h+.07,-15.54,w,.097,w,'glass');
          part('column',c,bx,y+h+.172,-15.54,w*.42,.21,w*.42,'glass');
          part('column',brass,bx,y+h+.29,-15.54,w*.52,.067,w*.52,'brass');
          part('column',k%3?'#d5be8d':'#29201a',bx,y+h*.52,-15.54,w+.003,h*.38,w+.003);
          part('column',brass,bx,y+h*.655,-15.54,w+.006,.024,w+.006,'brass');
          part('column',k%3?'#552510':brass,bx,y+h*.495,-15.54,w+.005,.04,w+.005,'brass');
        }
      }
    }
    for(let i=0;i<3;i++)slab(0,1.3+.13*i,-16,11.45-.24*i,.11,.86,i===1?brass:'#432219',i===1?'brass':'wood');
    slab(0,-4.16,-12.92,12.5,2.68,1.6,'#30201a');
    for(let j=-44;j<=44;j++)part('column',j%4?'#754229':brass,j*.14,-4.21,-12.07,.061,2.52,.061,j%4?'wood':'brass');
    slab(0,-2.76,-12.9,12.95,.22,2.1,'#141b1b','glass');
    slab(0,-2.9,-11.91,12.89,.055,.06,'#f8ba66','lamp');
    for(const px of [-8.5,-5.3,5.3,8.5]){
      halos.push([px,.12,-12.4,3.46,3.2]);
      part('column',brass,px,3.1,-13.1,.03,7,.03,'brass');
      for(let j=0;j<3;j++){
        const r=.52-j*.13;
        part('column',brass,px,.51-j*.25,-13.1,r,.055,r,'brass');
        for(let k=0;k<20;k++){
          const a=k*Math.PI/10;
          part('column',k%3?'#e9c081':'#ffeaca',px+r*Math.sin(a),.39-j*.25,-13.1+r*Math.cos(a),.039,.24,.039,'lamp');
        }
      }
    }
    glowBatch(scenery,halos);
  }
  function lodge(random,part){
    const brass='#b58a48';
    const raised=(kind,color,x,y,z,...params)=>part(kind,color,x,y+2.62,z,...params);
    const stone=(x,y,w,h,z=-14.45,d=1.64)=>part('block','#ffffff',x,y,z,w,h,d,'masonry');
    stone(0,-4.08,10.4,2.84);
    stone(0,4.63,10.4,7.24);
    for(const x of [-4.08,4.08])stone(x,-.826,2.24,3.692);
    raised('block','#27130c',0,-3.51,-14.6,6.14,3.85,.78);
    raised('block','#130a06',0,-3.53,-14.03,6,3.88,.23);
    for(const x of [-3.1,3.1]){
      stone(x,-.95,.48,3.88,-13.7,1.43);
      raised('block','#4a3525',x,-3.55,-12.98,.48,3.89,.095,'brass');
    }
    stone(0,-2.63,10.91,.48,-13.17,3.31);
    raised('block','#66341c',0,-1.58,-13.75,11.52,.52,1.74,'wood');
    raised('block','#b38a56',0,-1.34,-12.86,11.44,.071,.075,'brass');
    // Layered tongues of fire, charred logs, and a warm pool on the hearth.
    const fire=mesh(new THREE.PlaneGeometry(5.62,3.28),keep(new THREE.MeshBasicMaterial({map:flameTexture(random),transparent:true,depthWrite:false,toneMapped:false})),scenery);
    fire.position.set(0,-.71,-13.71);
    const light=new THREE.PointLight('#ff7522',57,8,2);light.position.set(0,-.77,-12.53);scenery.add(light);
    for(let k=0;k<7;k++)raised('column','#301c13',(k%3-1)*1.22,-4.82+k*.066,-13.18+(k%2)*.25,.23,2.1,.23,'wood',0,k*.36,1.47);
    for(let i=0;i<44;i++){
      const px=i*.24-5.18,y=-1.25+.15*Math.cos(px*1.6);
      raised('rock','#173b2b',px,y,-12.85,.32,.21,.25,'matte',i);
      if(i%3===0)raised('orb',i%2?brass:'#941320',px,y-.07,-12.63,.131,.131,.131,'brass');
    }
    const treeX=7.7,treeZ=-11.4;
    part('column','#543021',treeX,-3.86,treeZ,.33,3.28,.33,'wood');
    const lights=new THREE.Group();lights.name='festive';scenery.add(lights);
    const bulbs=furnishing(lights),halos=[];
    for(let i=0;i<13;i++){
      const y=-4.74+i*.53,r=2.59-i*.17;
      part('cone','#103822',treeX,y+.4,treeZ,r*.85,2.07,r*.85);
      for(let j=0;j<27;j++){
        const a=j*2*Math.PI/27+random()*.2,dx=Math.sin(a),dz=Math.cos(a);
        const size=r*(.91+random()*.15);
        part('cone',j%2?'#1a492f':'#1f5639',treeX+dx*size*.64,y,treeZ+dz*size*.64,.36,size*.95,.37,'matte',1.95,a);
        const px=treeX+dx*size,py=y-.16,pz=treeZ+dz*size;
        if(j%4===0){
          part('orb',j%3?brass:'#b71922',px,py,pz,.136,.136,.136,'brass');
        }else if(j%2){
          halos.push([px,py+.11,pz+.098,.88,.88]);
          bulbs.part('orb',j%3?'#ffdf88':'#fff5cf',px,py+.11,pz,.052,.052,.052,'lamp');
        }
      }
    }
    bulbs.finishBatches();glowBatch(lights,halos);glowBatch(scenery,[[0,-.88,-12.1,11,7]]);
    for(let i=0;i<15;i++){
      const px=(i%2?1:-1)*(5.2+random()*4.3),pz=-10+random()*2.7,h=.5+random()*.96,w=.8+random()*.87;
      part('block',['#942118','#164836','#77301f','#e2bb79'][i%4],px,h*.5-5.48,pz,w,h,w*.71);
      part('block',brass,px,h*.5-5.48,pz,.15,h+.025,w*.71+.025,'brass');
      part('block',brass,px,h*.5-5.48,pz,w+.025,h+.025,.15,'brass');
    }
    // Shelved books fill the reading alcove opposite the decorated fir.
    part('block','#30190e',-8,-2,-12.45,5.08,6.86,.22,'wood');
    for(const px of [-10.45,-5.55])part('block','#482314',px,-2,-12,.21,6.97,1.05,'wood');
    for(let j=0;j<6;j++){
      part('block','#66351b',-8,-5+j*1.09,-12,4.8,.14,.91,'wood');
      for(let k=0;k<22;k++){
        const h=.56+random()*.38;
        part('block',['#783a22','#28382f','#654627','#381d13'][Math.floor(random()*4)],-10.24+k*.21,-4.93+j*1.09+h*.5,-12,.19,h,.63);
        for(const dy of [.11,h-.105,h-.175]){
          part('block',brass,-10.24+k*.21,-4.93+j*1.09+dy,-11.678,.17,.027,.022,'brass');
        }
      }
    }
  }
  function orbitalSky(random){
    // A single physical planet with a procedural ocean, continents, cloud
    // banks and a grazing atmospheric rim. No planet on a second sky layer.
    const planet=mesh(new THREE.SphereGeometry(13.8,128,80),keep(new THREE.ShaderMaterial({
      vertexShader:`
        varying vec3 normalV;
        varying vec3 eye;
        varying vec3 p;
        void main(){
          p=normalize(position);
          normalV=normalMatrix*normal;
          vec4 v=modelViewMatrix*vec4(position,1.);
          eye=-v.xyz;
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`
        varying vec3 normalV;
        varying vec3 eye;
        varying vec3 p;
        float hash(vec3 v){
          v=fract(v*.1031);v+=dot(v,v.yzx+33.33);
          return fract((v.x+v.y)*v.z);
        }
        float noise(vec3 v){
          vec3 b=floor(v),t=fract(v);
          t=t*t*(3.-2.*t);
          return mix(mix(mix(hash(b),hash(b+vec3(1,0,0)),t.x),
            mix(hash(b+vec3(0,1,0)),hash(b+vec3(1,1,0)),t.x),t.y),
            mix(mix(hash(b+vec3(0,0,1)),hash(b+vec3(1,0,1)),t.x),
            mix(hash(b+vec3(0,1,1)),hash(b+vec3(1)),t.x),t.y),t.z);
        }
        float fbm(vec3 v){
          float f=0.,a=.5;
          for(int i=0;i<6;i++){f+=noise(v)*a;v=v*2.18+11.;a*=.54;}
          return f;
        }
        void main(){
          vec3 q=normalize(p);
          float h=fbm(q*6.);
          float land=smoothstep(.54,.57,h);
          float cloud=fbm(q*vec3(15.,36.,15.)+4.*h);
          float rim=1.-max(0.,dot(normalize(normalV),normalize(eye)));
          float sun=max(0.,dot(q,normalize(vec3(-.87,.56,.31))));
          vec3 ocean=mix(vec3(.004,.028,.16),vec3(.01,.36,.56),smoothstep(.38,.56,h));
          vec3 terrain=mix(vec3(.032,.105,.056),vec3(.39,.31,.16),smoothstep(.55,.76,h));
          vec3 col=mix(ocean,terrain,land);
          col=mix(col,vec3(.95),smoothstep(.49,.74,cloud)*.89);
          col*=.035+sun;
          col+=vec3(.044,.39,1.)*pow(rim,3.)*(sun+.49);
          col+=vec3(.34,.71,1.)*pow(rim,12.);
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`
    })),scenery);
    planet.position.set(-6.2,-19.6,-31);
    const stars=[],tints=[];
    for(let i=0;i<8200;i++){
      const a=random()*Math.PI*2,y=random()*2-1,r=Math.sqrt(1-y*y),b=random()**2*.89+.095;
      stars.push(59*r*Math.cos(a),59*y,59*r*Math.sin(a));tints.push(b*.82,b*.91,b);
    }
    const geo=keep(new THREE.BufferGeometry());
    geo.setAttribute('position',new THREE.Float32BufferAttribute(stars,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
    scenery.add(new THREE.Points(geo,keep(new THREE.PointsMaterial({size:.075,vertexColors:true,toneMapped:false,fog:false}))));
  }
  // Irregular basalt, overgrown woodland stone or coral limestone. Per-vertex
  // displacement affects silhouettes and silhouette shadows. Local texture
  // and branching emissive fissures are evaluated at the actual pixel scale.
  function crags(reef,lava,random,part){
    const shape=keep(new THREE.IcosahedronGeometry(1,2)),pos=shape.attributes.position;
    const p=new THREE.Vector3();
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i);
      const r=.92+.13*Math.sin(p.x*7.2+p.z*8.9)*Math.cos(p.y*12.4-p.x*3.8);
      p.multiplyScalar(r);pos.setXYZ(i,p.x,p.y,p.z);
    }
    shape.computeVertexNormals();
    const stone=material({roughness:.89});
    stone.customProgramCacheKey=()=>lava?'basalt':reef?'limestone':'moss';
    stone.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 stoneP;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        stoneP=(instanceMatrix*vec4(position,1.)).xyz;
      `);
      shader.fragmentShader=`
        varying vec3 stoneP;
        float mineralHash(vec2 p){
          vec3 q=fract(vec3(p.xyx)*.1031);
          q+=dot(q,q.yzx+33.33);
          return fract((q.x+q.y)*q.z);
        }
        float mineral(vec2 p){
          vec2 i=floor(p),f=fract(p);
          f=f*f*(3.-2.*f);
          return mix(mix(mineralHash(i),mineralHash(i+vec2(1,0)),f.x),
                     mix(mineralHash(i+vec2(0,1)),mineralHash(i+1.),f.x),f.y);
        }
      `+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec2 uvStone=stoneP.xz+vec2(.72,1.47)*stoneP.y;
        float grain=mineral(uvStone*32.);
        float veins=mineral(uvStone*1.47+mineral(uvStone*4.6)*.45+grain*.052);
        float detail=mineral(uvStone*12.)*.36+grain*.2+veins*.68;
        diffuseColor.rgb*=.24+detail*1.63;
        diffuseColor.rgb*=smoothstep(-6.8,-1.,stoneP.y)*.84+.18;
        ${lava?`
          float seam=abs(veins-.47);
          float hot=pow(max(0.,1.-seam*14.),3.)*(1.-smoothstep(-4.4,-.9,stoneP.y));
          totalEmissiveRadiance+=vec3(1.85,.137,.003)*hot+vec3(.39,.022,.001)*exp(-seam*9.)*smoothstep(0.,5.,-stoneP.y);
        `:reef?`
          totalEmissiveRadiance+=vec3(.008,.26,.28)*pow(max(0.,1.-abs(veins-.58)*7.),3.)*.45;
        `:`
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.034,.129,.029)*detail,smoothstep(.43,.7,veins)*.87);
        `}
      `);
    };
    const rocks=keep(new THREE.InstancedMesh(shape,stone,166)),d=new THREE.Object3D();
    scenery.add(rocks);
    for(let i=0;i<rocks.count;i++){
      const a=random()*Math.PI*2,r=12+random()*7.5;
      const x=Math.sin(a)*r,z=Math.cos(a)*r;
      const h=.62+random()**2*(lava?4.8:3.5);
      d.position.set(x,-5.72,z);d.scale.set(1.24+random()*1.7,h,1.12+random()*1.48);
      d.rotation.set(.13+random()*.18,a,.05+random()*.22);
      d.updateMatrix();rocks.setMatrixAt(i,d.matrix);
      rocks.setColorAt(i,new THREE.Color(reef?'#12465a':lava?'#342229':'#26473b').multiplyScalar(.51+random()*.68));
      const base=-5.89+h*.75;
      if(reef&&i%5===0){
        const color=['#c8635c','#a3385b','#cf9063','#694c99'][i%4];
        // Each successive branch forks at a different angle and length.
        function branch(x,y,z,angle,length,depth){
          const dx=-Math.sin(angle)*length,dy=Math.cos(angle)*length;
          const w=.055*length+.011;
          part('column',color,x+dx*.5,y+dy*.5,z,w,length+.043,w,'matte',0,0,angle);
          if(depth===0)return;
          for(const sign of [-1,1]){
            branch(x+dx,y+dy,z+.03*sign,angle+sign*(.25+random()*.67),length*(.55+random()*.29),depth-1);
          }
        }
        for(let j=-1;j<=1;j++)branch(x,base,z,.83*j+random()*.27,.64+random()*.62,3);
      }
      if(!reef&&!lava&&i%3===0){
        for(let k=0;k<16;k++){
          const b=k*2.4,dy=.32+random()*.82,dx=.35+random()*.44;
          part('orb',k%3?'#376343':'#599049',x+Math.sin(b)*dx,base+dy*.53,z+Math.cos(b)*dx,.115,dy,.033,'matte',.78,b,.2);
        }
      }
    }
  }
  function wilds(index,random,part){
    const reef=index===3,lava=index===4;
    crags(reef,lava,random,part);
    if(reef){
      for(let i=0;i<48;i++){
        const a=i*.19,r=14.2+random()*4.4;
        const x=Math.sin(a)*r,z=Math.cos(a)*r,y=-2.2+Math.sin(a*3)*1.24+random()*3;
        const s=.39+random()*.58;
        const fish=(kind,color,dx,dy,dz,w,h,d,angle=0)=>{
          part(kind,color,x+s*(dx*Math.cos(a)+dz*Math.sin(a)),y+s*dy,z+s*(dz*Math.cos(a)-dx*Math.sin(a)),w*s,h*s,d*s,'glass',0,a,angle);
        };
        fish('orb','#3e97ae',0,0,0,.55,.195,.088);
        fish('orb','#c7b576',0,-.092,0,.425,.11,.074);
        fish('cone','#428499',.56,0,0,.197,.38,.046,Math.PI/2);
        fish('orb','#101621',-.298,.038,-.066,.039,.039,.021);
      }
    }
    if(!reef&&!lava){
      const glass=keep(new THREE.MeshPhysicalMaterial({color:'#45c3a3',metalness:.16,roughness:.17,clearcoat:1,emissive:0x06372f,flatShading:true}));
      const surface=keep(new THREE.LatheGeometry([new THREE.Vector2(.92,-1),new THREE.Vector2(1,.51),new THREE.Vector2(.001,1)],6));
      const points=keep(new THREE.InstancedMesh(surface,glass,109)),d=new THREE.Object3D();
      for(let i=0;i<109;i++){
        const a=i*.055+.27,r=11.8+random()*1.34,h=.34+random()**2*2.13;
        d.position.set(r*Math.sin(a),-4.06,r*Math.cos(a));d.scale.set(.13+random()*.21,h,.21);
        d.rotation.set(random()*.4,a,.56-random()*1.12);d.updateMatrix();points.setMatrixAt(i,d.matrix);
      }
      scenery.add(points);
    }
    const motes=[];
    for(let i=0;i<840;i++){
      const a=random()*Math.PI*2,r=11+random()*12;
      motes.push(Math.sin(a)*r,random()*13-5.4,Math.cos(a)*r);
    }
    const geo=keep(new THREE.BufferGeometry());
    geo.setAttribute('position',new THREE.Float32BufferAttribute(motes,3));
    scenery.add(new THREE.Points(geo,keep(new THREE.PointsMaterial({size:.057,color:worldLights[index],transparent:true,opacity:.72,depthWrite:false}))));
  }
  function buildWorld(index){
    worldIndex=index;
    scene.environment=environment;casinoRoom=null;casinoReflection=null;casinoProbeDirty=false;
    cabinet.visible=index!==0;
    if(scenery){
      scenery.removeFromParent();
      for(const item of worldResources){resources.delete(item);item.dispose()}
    }
    releasePanorama();
    const old=new Set(resources);
    scenery=new THREE.Group();scene.add(scenery);
    const random=rng(1951+index),color=worldLights[index];
    scene.background.set(index===1?'#020611':'#070d11');
    roomFloor(index,random);
    if(index===0){
      casinoRoom=window.QC21CasinoRoom.build(THREE,{parent:scenery,keep,materials:casinoMaterials(),texture,floorY:-5.5,requestPaint});
      for(const anchor of casinoRoom.lightAnchors.filter(a=>a.kind==='pendant').slice(0,3)){
        const lamp=new THREE.PointLight(anchor.color,20,15,2);lamp.position.set(...anchor.position);scenery.add(lamp);
      }
      casinoProbeDirty=true;
    }else{
      const {part,finishBatches}=furnishing(scenery);
      if(index===5)salon(index,random,part);
      else{
        if(index===1)orbitalSky(random);
        else wilds(index,random,part);
        for(const r of [10.8,11.25]){
          const rim=mesh(new THREE.TorusGeometry(r,.045,8,144),keep(new THREE.MeshBasicMaterial({color,toneMapped:false})),scenery);
          rim.rotation.x=Math.PI/2;rim.position.y=-5.47;
        }
      }
      finishBatches();
    }
    // Cutaway is confined to the room. Cards, rails, the felt and the
    // camera remain in their own coordinate system and are never clipped.
    roomCut=new THREE.Plane(new THREE.Vector3(0,0,-1),10.35);
    scenery.traverse(o=>{
      if(!o.material||o.userData.keepFloor)return;
      for(const mat of Array.isArray(o.material)?o.material:[o.material]){
        if(o.position.y>-5.49&&mat!==woodMat&&mat!==railMat&&mat!==trimMat&&!mat.isShaderMaterial)mat.clippingPlanes=[roomCut];
      }
    });
    if(index!==0){const side=new THREE.PointLight(color,55,13,2);side.position.set(4.9,2,-3.6);scenery.add(side)}
    worldResources=[...resources].filter(item=>!old.has(item));
    worldLighting(index);
    view();
    if(index>=2&&index<=4)loadPanorama(index);
    else host.dataset.panorama=worlds[index];
  }
  function presentWorld(){
    globe.position.copy(camera.position);
    roomCut.normal.set(-camera.position.x,0,-camera.position.z).normalize();
    const lights=scenery.getObjectByName('festive');
    if(lights)lights.visible=state.xmas!==false;
  }
  function paint() {
    frame = 0; if (!mounted || disposed || hidden || state.visible === false || document.hidden || !width || !height) return;
    try { presentWorld();casinoProbe();const moving=syncPieces();if(moving)requestPaint();if(shadowDirty){renderer.shadowMap.needsUpdate=true;shadowDirty=false;} renderer.render(scene,camera); frames++;
      if(!rendered){rendered=true;requestPaint();host.dataset.scene='ready';document.documentElement.classList.add('scene3d');host.dispatchEvent(new CustomEvent('qc21scene',{bubbles:true,detail:{ready:true,version:'2.2.0'}}));}
    }
    catch (error) {console.warn(error);fail(); }
  }
  function requestPaint() { if(!frame && mounted && !disposed && state.visible !== false && !document.hidden) frame=requestAnimationFrame(paint); }
  // Maker uses the same live materials on a separate set of display
  // pieces. It never reveals or moves a card from the current round.
  let samples,previewYaw=0,previewPitch=.61,previewDrag;
  function showSamples(){
    if(!samples){
      samples=new THREE.Group();scene.add(samples);
      for(let i=0;i<6;i++){
        const coin=mesh(coinShape,chipMats[i],samples);
        coin.scale.setScalar(1.13);coin.rotation.y=Math.PI/2;
        coin.castShadow=coin.receiveShadow=true;
        coin.position.set((i-2.5)*1.37,.061+CHIP_THICKNESS*1.13/2,3.83-.064*(i-2.5)**2);
      }
      for(let i=0;i<3;i++){
        const card=new THREE.Group();samples.add(card);
        card.scale.setScalar(1.61);card.rotation.set(-Math.PI/2,0,(i-1)*.083);
        card.position.set((i-1)*1.99,.067,1.44);
        mesh(cardBody,cardEdge,card);
        const face=mesh(cardShape,i===2?backMat:keep(new THREE.MeshBasicMaterial({toneMapped:false})),card);
        face.position.z=.017;
        if(i<2)face.name='sample'+i;
      }
    }
    samples.visible=true;
    const deck=state.look?.deck||'classic';
    for(let i=0;i<2;i++){
      const source=document.querySelector(i?'#studioCardB':'#studioCardA')?.parentElement;
      const face=samples.getObjectByName('sample'+i),mat=face.material;
      const key=[deck,plate.naturalWidth,linen.naturalWidth,worn.naturalWidth].join('/');
      if(source?.querySelector('.front svg')&&key!==face.userData.print){
        if(mat.map){resources.delete(mat.map);mat.map.dispose()}
        mat.map=cardPrint(source,deck);mat.needsUpdate=true;face.userData.print=key;
      }
    }
  }
  function previewCamera(){
    if(!width||!height||!camera)return;
    camera.clearViewOffset();
    const target=new THREE.Vector3(0,-.2,-.5);
    camera.position.setFromSphericalCoords(16.5,Math.PI/2-previewPitch,previewYaw).add(target);
    camera.lookAt(target);camera.updateMatrixWorld();
    // Fit the visible furniture by adjusting the lens, keeping the camera
    // inside the room even when the editor is very narrow.
    let extent=.01;
    const point=new THREE.Vector3();
    for(let i=0;i<56;i++){
      const a=i/56*Math.PI*2;
      for(const y of [-.84,.56]){
        point.set(Math.sin(a)*8.94,y,Math.cos(a)*7.08-.5).applyMatrix4(camera.matrixWorldInverse);
        extent=Math.max(extent,Math.abs(point.x)/(-point.z*camera.aspect*.96),Math.abs(point.y)/(-point.z*.91));
      }
    }
    camera.fov=Math.atan(extent)*360/Math.PI;camera.updateProjectionMatrix();requestPaint();
  }
  function turnPreview(e){
    if(!state.preview||!mounted||!e.isPrimary)return;
    if(e.type==='pointerdown'){
      if(e.button!==0)return;
      const [x,y]=localPoint(e.clientX,e.clientY);
      previewDrag={id:e.pointerId,x,y,yaw:previewYaw,pitch:previewPitch};
      host.setPointerCapture(e.pointerId);
    }else if(previewDrag?.id===e.pointerId){
      if(e.type!=='pointermove'){previewDrag=null;return}
      const [x,y]=localPoint(e.clientX,e.clientY);
      previewYaw=previewDrag.yaw+(previewDrag.x-x)*Math.PI/width;
      previewPitch=Math.max(.35,Math.min(1.15,previewDrag.pitch+(y-previewDrag.y)/height));
      previewCamera();
    }
  }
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
    if(state.preview){previewCamera();return}
    view();
  }
  function update(next={}) {
    const wasPreview=!!state.preview;state={...state,...next};if(next.look)state.look={...next.look};phase=next.phase||phase;
    if(!mounted||disposed)return;
    if(wasPreview!==!!state.preview){previewDrag=null;previewYaw=0;previewPitch=.61;shadowDirty=true;resize()}
    if(state.visible===false||state.preview){cancelGrab();pointers.clear();gesture=null;clearHud()}
    const L=state.look||{},keyString=JSON.stringify(L),lookChanged=keyString!==lastLook;
    if(lookChanged){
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
      DEN.forEach((d,i)=>{
        const color=cleanColor(L.chipColors?.[d],DEFAULT_COLORS[i]),appearance=chipAppearance(color);
        if(chipMats[i][0].userData.color===appearance)return;
        chipMats[i][0].userData.color=appearance;
        const cap=chipMap(d,color),side=chipMap(d,color,true);
        chipTextures[i].forEach(t=>{t.dispose();resources.delete(t)});chipTextures[i]=[cap,side];
        chipMats[i][0].map=side;chipMats[i][1].map=chipMats[i][2].map=cap;finishChip(chipMats[i]);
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
    else if(lookChanged)worldLighting(nextWorld);
    if(lookChanged)finishEquipment(L);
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
  function releaseLostGraphics(){
    // Three replaces its GPU managers on restoration. Discharge their old
    // disposal callbacks while this context is lost, retaining CPU data for
    // upload by the new managers. Otherwise later cleanup deletes old handles.
    const owned=new Set(resources);
    scene?.traverse(object=>{
      if(object.isInstancedMesh)owned.add(object);
      if(object.isLight&&object.shadow){
        for(const field of ['map','mapPass']){
          if(object.shadow[field])owned.add(object.shadow[field]);
          object.shadow[field]=null;
        }
      }
    });
    owned.forEach(resource=>resource.dispose?.());
    // Generated lighting targets must be rendered again; ordinary geometry,
    // material and image objects keep their existing ownership and contents.
    for(const target of [environmentTarget,casinoReflection])if(target){
      resources.delete(target);
      if(worldResources)worldResources=worldResources.filter(resource=>resource!==target);
    }
    environmentTarget=null;casinoReflection=null;environment=null;
    if(scene)scene.environment=null;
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
        renderer.localClippingEnabled=true;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
        renderer.domElement.style.cssText='display:block;width:100%;height:100%;pointer-events:none';renderer.domElement.setAttribute('aria-hidden','true');
        renderer.domElement.addEventListener('webglcontextlost',e=>{
          e.preventDefault();if(disposed||generation!==epoch)return;
          fail();releaseLostGraphics();
        });
        renderer.domElement.addEventListener('webglcontextrestored',()=>{
          if(disposed||generation!==epoch)return;
          try{
            scene.environment=environment=environmentMap();
            mounted=true;shadowDirty=true;casinoProbeDirty=worldIndex===0;rendered=false;paint();
          }catch(error){console.warn(error);fail()}
        });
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
    if(host)listen(false);observer?.disconnect();layoutObserver?.disconnect();document.querySelector('#table')?.removeEventListener('scroll',requestPaint);clearModels();clearHud();controls.clear();cancelGrab();pointers.clear();exploring=false;yaw=0;pitch=.62;distance=homeDistance=15;worldIndex=-1;scenery=null;worldResources=null;releasePanorama();
    samples=null;previewDrag=null;equipmentMats=null;casinoRoom=null;casinoReflection=null;casinoProbeDirty=false;environment=null;environmentSource=null;environmentTarget=null;epoch++;disposed=true;mounted=false;rendered=false;lastLook='';lastBack='';backTexture=null;rolls=[];looseStacks=[];chipMats=[];chipTextures=[];if(frame)cancelAnimationFrame(frame);frame=0;resizeObserver?.disconnect();visibleObserver?.disconnect();window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visibility);
    resources.forEach(r=>r.dispose?.());resources.clear();renderer?.dispose();renderer?.domElement.remove();document.documentElement.classList.remove('scene3d');if(host)host.dataset.scene='off';mountPromise=null;
  }
  window.QC21Scene={mount,update,resize,destroy,setExplore,resetView,orbitBy,zoomBy,get exploring(){return exploring},
    get ready(){return mounted&&rendered&&!disposed},get version(){return '2.2.0'},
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
