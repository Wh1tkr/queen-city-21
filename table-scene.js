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
  let casinoRoom, casinoReflection, casinoProbeDirty = false, skyship = null, manor = null;
  let width = 0, height = 0, lastLook = '', phase = 'bet', mountPromise, rendered = false, frames = 0;
  let shoePile, shoeLip, discardPile, discardTop, equipmentMats, rolls = [], looseStacks = [];
  let state = { look: {} }, chipMats = [], chipTextures = [], shadowDirty = true;
  let softwareGL = false, hidden = false, epoch = 0, lastBack='', backLoad=0, backTexture=null;
  // Ambient occlusion (N8AO) adds soft contact shadows where objects meet.
  // It loads after the first frame and is off on software rasterizers
  // unless a check turns it on; null follows that automatic choice.
  const postURL = new URL('./vendor/qc21-post.js', scriptURL).href;
  // Grove and Lodge trees are grown by EZ-Tree (MIT) in vendor/qc21-trees.js,
  // fetched once when one of those worlds opens. Its own bark and leaf images
  // are not shipped; the game supplies CC0 bark and drawn leaf sprays.
  const treesURL = new URL('./vendor/qc21-trees.js', scriptURL).href;
  let treeModule = null, treeLoading = null, lodgeSheetPines = null;
  let post = null, postModule = null, aoWanted = null, bloomWanted = true, postLoading = null, gpuKnown = false;
  const BACKS={red:'cards/linen-back-bridge.webp',classic:'cards/linen-back-classic.webp',blue:'cards/linen-back-blue.webp',black:'cards/linen-back-black.webp',green:'cards/linen-back-green.webp',worn:'cards/worn-back.webp',gold:'cards/gold-back.webp',modern:'cards/modern-back.webp',riverboat:'cards/back-riverboat.webp',peacock:'cards/back-peacock.webp',celestial:'cards/back-celestial.webp',botanical:'cards/back-botanical.webp',koi:'cards/back-koi.webp',glass:'cards/back-glass.webp'};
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
  // Light sources mark themselves for the bloom pass (buildPost) with an
  // alpha above 1 in the half-float scene image. Every other surface keeps
  // alpha 1, so white cards, chips and felt never bloom. Additive glows add
  // to alpha already. Without the post chain the alpha is simply unused.
  function emits(mat,amount=1){
    mat.blending=THREE.CustomBlending;
    if(mat.transparent){
      // Colour blends exactly as before; the source alpha adds to the mask.
      mat.blendSrc=THREE.SrcAlphaFactor;mat.blendDst=THREE.OneMinusSrcAlphaFactor;
      mat.blendSrcAlpha=THREE.OneFactor;mat.blendDstAlpha=THREE.OneFactor;
    }else{
      mat.blendSrc=mat.blendSrcAlpha=THREE.OneFactor;mat.blendDst=mat.blendDstAlpha=THREE.ZeroFactor;
      mat.opacity=1+amount;
    }
    return mat;
  }
  function fabric(kind, base) {
    const [c, x] = canvas(base ? 1024 : 256), noise = rng(kind === 'leather' ? 103 : 41), leather = kind === 'leather';
    if (base) { x.drawImage(base, 0, 0, 1024, 1024); x.scale(4, 4); }
    else {
      x.fillStyle = leather ? '#999999' : '#b8b8b8'; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 19000; i++) {
        const b = Math.floor(125 + noise() * 95); x.fillStyle = `rgba(${b},${b},${b},${leather ? .4 : kind === 'baize' ? .78 : .22})`;
        x.fillRect(noise() * 256, noise() * 256, leather ? 1.8 : kind === 'baize' ? 1.4 : .8, leather ? 1.5 : 2.2);
      }
    }
    if(base&&(kind==='linen'||kind==='velvet')){
      // The photographed weave already carries these.
    }else if(kind==='linen'){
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
    return texture(c, base ? SCAN[kind][3] : leather ? [8, 2] : ['diamond','hex','topography','marble'].includes(kind) ? [3,3] : kind==='baize' ? [4,4] : [12,12]);
  }
  // Photographed cloth, leather and wood for the table (Poly Haven, CC0;
  // img/materials/table/README.md). Greyscale albedo keeps the player's
  // chosen colours; the procedural surfaces stay until the photographs decode.
  // [file stem, albedo size, roughness map, repeat, normal strength]
  const SCAN={baize:['caban','1k',false,[3,3],1.4],diamond:['caban','1k',false,[3,3],1.4],hex:['caban','1k',false,[3,3],1.4],
    topography:['caban','1k',false,[3,3],1.4],velvet:['velour_velvet','512',false,[4,4],.8],linen:['rough_linen','512',false,[5,5],.9],
    leather:['leather_white','1k',true,[10,2],.7],suede:['scuba_suede','512',false,[10,2],.6],wood:['wood_table_001','1k',true,[3,2],.6]};
  const scanImages=new Map();
  function scanImage(file){
    if(!scanImages.has(file))scanImages.set(file,new Promise((done,fail)=>{
      const image=new Image();image.onload=()=>done(image);image.onerror=fail;
      image.src=new URL('img/materials/table/'+file,scriptURL).href;
    }));
    return scanImages.get(file);
  }
  function tableScan(kind){
    const [name,size,rough]=SCAN[kind];
    const files=[name+(kind==='wood'?'_tint_1k':'_grey_'+size)+'.webp',name+'_nor_gl_1k.webp'];
    if(rough)files.push(name+'_rough_512.webp');
    return Promise.all(files.map(scanImage));
  }
  function scanTexture(image,repeat,color,rotate){
    const t=keep(new THREE.Texture(image));if(color)t.colorSpace=THREE.SRGBColorSpace;
    t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...repeat);
    // The wood photograph's grain runs vertically; the table's runs along u.
    if(rotate){t.center.set(.5,.5);t.rotation=Math.PI/2;}
    t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t;
  }
  const dropTexture=t=>{if(t){t.dispose();resources.delete(t);}};
  let feltLoad=0,feltNormal=null,railLoad=0,railScan=null,tableWood=null;
  let railScans={};
  function scanFelt(kind){
    const request=++feltLoad,generation=epoch;
    if(feltNormal&&feltMat.normalMap!==feltNormal)feltNormal=null;
    if(!SCAN[kind])return;
    tableScan(kind).then(([grey,normal])=>{
      if(disposed||request!==feltLoad||generation!==epoch||feltKind!==kind)return;
      const next=fabric(kind,grey);dropTexture(feltTexture);dropTexture(feltNormal);
      feltTexture=next;feltNormal=scanTexture(normal,SCAN[kind][3]);
      feltMat.map=feltTexture;feltMat.bumpMap=null;feltMat.normalMap=feltNormal;
      feltMat.normalScale.setScalar(SCAN[kind][4]);feltMat.needsUpdate=true;requestPaint();
    },()=>{});
  }
  function railSet(kind){
    if(railScans[kind])return Promise.resolve(railScans[kind]);
    const generation=epoch,rotate=kind==='wood';
    return tableScan(kind).then(([map,normal,rough])=>{
      if(disposed||generation!==epoch)return null;
      const repeat=SCAN[kind][3];
      return railScans[kind]={map:scanTexture(map,repeat,true,rotate),normalMap:scanTexture(normal,repeat,false,rotate),
        roughnessMap:rough?scanTexture(rough,repeat,false,rotate):null,normal:SCAN[kind][4]};
    },()=>null);
  }
  function applyScan(mat,set){
    mat.map=set.map;mat.bumpMap=null;mat.normalMap=set.normalMap;mat.roughnessMap=set.roughnessMap;
    mat.normalScale.setScalar(set.normal);mat.needsUpdate=true;
  }
  function scanRail(material){
    const kind=material==='wood'?'wood':material==='suede'?'suede':['carbon','stone','metal'].includes(material)?null:'leather';
    const request=++railLoad;railScan=kind;
    if(!kind){railMat.normalMap=railMat.roughnessMap=null;return;}
    railSet(kind).then(set=>{
      if(!set||request!==railLoad||railScan!==kind)return;
      applyScan(railMat,set);requestPaint();
    });
  }
  function scanWood(){
    railSet('wood').then(set=>{if(set){applyScan(woodMat,set);tableWood=set;requestPaint();}});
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
  // Rail centrelines in table space, starting at the player's seat. The
  // dealer, chip rack and all active hands stay on the same horizontal plane.
  function tableOutline(world){
    const half=(points,rounds)=>{
      const path=points.concat(points.slice(1,-1).reverse().map(([x,z])=>[-x,z]));
      // Round the join between straight runs without rounding the whole slab.
      let p=path;
      for(let pass=0;pass<rounds;pass++){
        p=p.flatMap(([x,z],i)=>{
          const [a,b]=p[(i+1)%p.length];
          return [[.83*x+.17*a,.83*z+.17*b],[.17*x+.83*a,.17*z+.83*b]];
        });
      }
      // Each subdivision moves the first vertex. Rotate the loop back to
      // the crossing at the player's seat before spacing the inlays.
      const first=p.findIndex(([x,z],i)=>x>0&&z>0&&p[(i+p.length-1)%p.length][0]<=0);
      const [u,v]=p[(first+p.length-1)%p.length],[x,z]=p[first];
      const loop=p.slice(first).concat(p.slice(0,first));
      if(Math.abs(u)<1e-8)loop.pop();
      return [[0,v-u*(z-v)/(x-u)],...loop];
    };
    const wave=fn=>Array.from({length:256},(_,i)=>fn(2*Math.PI*i/256));
    switch(world){
      case 'casino': // Straight dealer bank and broad, horseshoe-shaped bow.
        return half([[0,6.81],[2.4,6.57],[4.64,5.53],[6.63,3.92],[7.89,1.99],
          [8.13,.26],[8.13,-4.88],[7.81,-5.66],[6.96,-5.92],[0,-5.92]],3);
      case 'orbital': // Recessed pilot seat, swept wings, clipped shoulders.
        return half([[0,6.48],[1.26,6.48],[2.23,6.94],[4.63,6.12],[8.06,2.3],
          [8.06,.94],[7.31,.29],[7.31,-2.31],[5.43,-5.59],[3.57,-6.07],
          [1.62,-6.07],[1.17,-5.72],[0,-5.72]],1);
      case 'grove': // Asymmetric burl with flowing lobes and a natural waist.
        return wave(a=>{
          const r=1+.081*Math.sin(5*a+.18)+.047*Math.sin(8*a+.4)+.028*Math.cos(13*a);
          return [7.5*Math.sin(a)*r,6.54*Math.cos(a)*(1+.034*Math.sin(6*a-.36)+.023*Math.cos(9*a))];
        });
      case 'abyss': // A fan shell, broad across the player side, narrow at the hinge.
        return wave(a=>{
          const s=Math.sin(a),c=Math.cos(a),r=1+.055*Math.cos(10*a)+.011*Math.cos(20*a);
          return [7.13*s*(1+.255*c)*r,6.23*c*r+.79*Math.pow(Math.max(0,c),6)*(1-.5*Math.cos(10*a))];
        });
      case 'volcanic': // Broken basalt facets and a projecting central keystone.
        return half([[0,7.02],[1.8,6.31],[3.09,6.38],[6.65,3.41],[8.56,.14],
          [6.76,-3.55],[4.18,-5.94],[1.68,-5.94],[0,-6.59]],1);
      case 'christmas': // Wide farmhouse top with clipped timber corners.
        return half([[0,6.64],[5.24,6.64],[6.49,5.39],[6.49,-4.84],
          [5.24,-6],[0,-6]],1);
      case 'skyship': // A navigator's chart table: a soft oval, fuller at the seats.
        return wave(a=>{
          const c=Math.cos(a),s=Math.sin(a),k=Math.pow(Math.abs(s),2.6);
          return [7.55*Math.sign(s)*Math.pow(Math.abs(s),.86),6.3*c*(1+.035*Math.max(0,c))-.02*k];
        });
      case 'manor': // A Victorian card table: a serpentine oval with carved lobes.
        return wave(a=>{
          const s=Math.sin(a),c=Math.cos(a),r=1+.03*Math.cos(6*a)+.012*Math.cos(12*a);
          return [7.42*s*r,6.32*c*r];
        });
    }
  }

  let frameGroup,perimeter,printMaterial;
  function buildFrame(index){
    frameGroup?.removeFromParent();
    const body=frameGroup=new THREE.Group();
    table.add(body);
    const world=worlds[index],path=tableOutline(world);
    const points=path.map(([x,z])=>new THREE.Vector2(x,z));
    points.push(points[0]);
    const length=[0];
    for(let i=1;i<points.length;i++)length.push(length[i-1]+points[i].distanceTo(points[i-1]));
    const total=length.at(-1);
    function at(t){
      const d=((t%1)+1)%1*total;
      let lo=0,hi=points.length-1;
      while(hi-lo>1){const mid=(lo+hi)>>1;if(length[mid]<=d)lo=mid;else hi=mid}
      return points[lo].clone().lerp(points[hi],(d-length[lo])/(length[hi]-length[lo]));
    }
    perimeter={at,total};
    // Preserve sharp corners, but subdivide long flats for the print and seams.
    const rim=[];
    for(let i=0;i<points.length-1;i++){
      const n=Math.ceil((length[i+1]-length[i])/.19);
      for(let j=0;j<n;j++)rim.push(points[i].clone().lerp(points[i+1],j/n));
    }
    rim.push(rim[0]);
    const run=[0];
    for(let i=1;i<rim.length;i++)run.push(run.at(-1)+rim[i].distanceTo(rim[i-1]));
    // Cross-section swept along the actual perimeter. Scale about the centre
    // so returns in the stone and the shell cannot invert an offset corner.
    const edge=(p,d,h)=>[p.x*(1+d/8.1),h,p.y*(1+d/6.28)-.5];
    function surface(rows,mat,cap=false){
      const v=[],uv=[],indices=[],falloff=[],stride=rows.length;
      for(let i=0;i<rim.length;i++){
        const p=rim[i];
        for(let j=0;j<stride;j++){
          const [d,h]=rows[j],k=i*stride+j;
          if(cap){
            const u=p.x*d,z=p.y*d;
            v.push(u,h,z-.5);falloff.push(d);
            if(mat===printMaterial){
              // Only the printed perimeter follows the outline. Preserve
              // the centre art's proportions beside the card lanes.
              const ellipse=Math.hypot(p.x/7.79,p.y/5.9);
              const blend=Math.max(0,(d-.64)/.32);
              const scale=1+blend*(1/(.96*ellipse)-1);
              uv.push(.5+u*scale/16,.5-z*scale/12);
            }else uv.push(.5+u/16.26,.5-z/12.46);
          }else{
            v.push(...edge(p,d,h));uv.push(run[i]/total*8,j/(stride-1));
          }
          if(i&&j)indices.push(k-stride-1,k-stride,k,k-stride-1,k,k-1);
        }
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      if(mat===feltMat)g.setAttribute("rimDistance",new THREE.Float32BufferAttribute(falloff,1));
      g.setIndex(indices);g.computeVertexNormals();
      // The UV seam needs two vertices, but one shared lighting normal.
      const normals=g.getAttribute('normal'),normal=new THREE.Vector3(),other=new THREE.Vector3();
      for(let j=0;j<stride;j++){
        const k=normals.count-stride+j;
        normal.fromBufferAttribute(normals,j).add(other.fromBufferAttribute(normals,k)).normalize();
        for(const i of [j,k])normals.setXYZ(i,normal.x,normal.y,normal.z);
      }
      const m=mesh(g,mat,body);
      m.castShadow=!cap;m.receiveShadow=mat!==printMaterial;
      return m;
    }
    const top=(mat,y)=>surface([0,.64,.73,.83,.91,.96].map(r=>[r,y]),mat,true);
    top(feltMat,.055).name='playing-surface';
    top(printMaterial,.056).renderOrder=-1;
    const band=(r,y,width,depth,mat)=>surface([[r-width,y],[r,y],[r,y-depth],[r-width,y-depth]],mat);
    const roll=(r,h,w,height,mat)=>surface(Array.from({length:17},(_,j)=>{
      const a=Math.PI-j*Math.PI/8;return [r+w*Math.cos(a),h+height*Math.sin(a)];
    }),mat);
    const beam=(w,h,mat)=>surface([[-w,.052],[-w+.08,h-.08],[-w+.16,h],[w-.12,h],
      [w,h-.09],[w,-.12],[-w,-.12],[-w,.052]],mat);
    // Solid apron and underside, with a different reveal for each construction.
    const depth=[1.01,.64,1.26,.89,1.38,.96,1.08,1.12][index];
    const outer=[.56,.63,.69,.51,.51,.55,.6,.6][index];
    surface([[-.48,.051],[outer-.06,.051],[outer,-.025],[outer,-depth+.1],
      [outer-.09,-depth],[-5.9,-depth],[-6.26,-depth]],woodMat);
    const bottom=surface([[.32,-depth],[0,-depth]],woodMat,true);
    bottom.name='underside';
    const seam=[];
    for(let i=0;i<230;i++)for(const t of [i/230,(i+.51)/230])
      seam.push(new THREE.Vector3(...edge(at(t),0,.512)));
    stitchLines=new THREE.LineSegments(keep(new THREE.BufferGeometry().setFromPoints(seam)),
      keep(new THREE.LineBasicMaterial({color:'#a98c5c',transparent:true,opacity:.48})));
    body.add(stitchLines);
    const post=(x,z,top,bottom,y1,y2,mat,n=28)=>{
      const m=mesh(new THREE.CylinderGeometry(top,bottom,y1-y2,n),mat,body);
      m.position.set(x,(y1+y2)/2,z-.5);m.castShadow=m.receiveShadow=true;return m;
    };
    const bar=(x,y,z,w,h,d,mat,tilt=0)=>{
      const m=box(w,h,d,mat,body,[x,y,z-.5]);m.rotation.z=tilt;return m;
    };
    switch(world){
      case 'casino':
        roll(0,.14,.405,.37,railMat);
        for(const r of [-.24,.24])roll(r,.44,.018,.018,trimMat);
        band(.58,-.13,.16,.52,railMat);band(.62,-.66,.15,.067,trimMat);
        band(.53,-.9,.17,.09,trimMat);
        for(const side of [-1,1]){
          const x=side*3.75;
          post(x,0,1.85,1.42,-.98,-1.65,woodMat);
          post(x,0,1.5,1.5,-1.61,-1.81,trimMat);
          post(x,0,1.3,1.52,-1.81,-4.99,woodMat,16);
          post(x,0,1.58,1.74,-4.88,-5.06,trimMat);
          post(x,0,1.76,1.99,-5.06,-5.5,woodMat);
        }
        break;
      case 'orbital':
        beam(.42,.51,railMat);
        band(.665,.075,.26,.096,trimMat);band(.68,-.22,.06,.115,edgeMat);
        band(.44,-.62,.48,.21,railMat);
        for(const side of [-1,1]){
          bar(side*3.31,-2.8,0,1.25,5.3,5.4,railMat,-side*.46);
          bar(side*3.31,-2.8,2.72,.17,5.1,.09,edgeMat,-side*.46);
        }
        post(0,0,3.94,4.55,-4.96,-5.39,railMat,8);
        post(0,0,4.55,4.55,-5.39,-5.5,edgeMat,8);
        break;
      case 'grove': {
        roll(0,.23,.34,.28,woodMat);
        roll(.42,.07,.27,.23,woodMat);
        roll(.63,-.32,.105,.32,railMat);roll(.59,-.88,.13,.27,woodMat);
        post(0,0,3.66,1.54,-1.19,-3.31,woodMat,13);
        post(0,0,1.54,2.71,-3.31,-5.5,woodMat,13);
        for(let j=0;j<8;j++){
          const a=j*Math.PI/4,s=Math.sin(a),c=Math.cos(a);
          const root=new THREE.CatmullRomCurve3([[4.9,-1.12],[2.98,-2.13],[1.61,-3.48],[2.62,-4.94],[4.87+.47*Math.cos(3*a),-5.57]]
            .map(([r,y])=>new THREE.Vector3(r*s,y,r*c-.5)));
          // Flare the root into the trunk, tapering to a tip below the floor.
          const tube=new THREE.TubeGeometry(root,20,.47,8);
          const pos=tube.attributes.position,v=new THREE.Vector3();
          for(let ring=0;ring<=20;ring++){
            const t=ring/20,center=root.getPointAt(t);
            const radius=1.15-.32*Math.sin(t*2*Math.PI)-1.12*Math.pow(t,3);
            for(let j=0;j<=8;j++){
              const k=ring*9+j;
              v.fromBufferAttribute(pos,k).sub(center).multiplyScalar(radius).add(center);
              pos.setXYZ(k,v.x,v.y,v.z);
            }
          }
          tube.computeVertexNormals();
          mesh(tube,woodMat,body).castShadow=true;
        }
        break;
      }
      case 'abyss':
        roll(0,.21,.36,.3,railMat);roll(.39,.08,.14,.14,trimMat);
        roll(.49,-.21,.16,.16,edgeMat);roll(.43,-.6,.16,.23,railMat);
        post(0,0,5.63,3.75,-.84,-1.68,trimMat);
        post(0,0,3.75,3.75,-1.67,-5.12,railMat);
        for(const y of [-1.72,-4.98])post(0,0,3.86,3.86,y,y-.13,edgeMat);
        for(let j=0;j<12;j++){
          const a=j*Math.PI/6;
          post(3.74*Math.sin(a),3.74*Math.cos(a),.14,.14,-1.6,-5.16,trimMat,10);
        }
        post(0,0,3.82,4.76,-5.08,-5.5,trimMat);
        break;
      case 'volcanic':
        surface([[-.5,.05],[-.25,.51],[.16,.51],[.57,.19],[.48,-.16]],railMat);
        band(.57,-.22,.12,.09,edgeMat);
        surface([[.48,-.33],[.74,-.59],[.38,-1.23]],railMat);
        for(let j=0;j<9;j++){
          const a=j*2*Math.PI/9,r=j%2?3.23:3.79;
          post(r*Math.sin(a),r*Math.cos(a),1.66,1.31,-1.2,-5.5,railMat,6);
        }
        post(0,0,2.63,2.7,-1.23,-5.5,woodMat,7);
        break;
      case 'christmas':
        beam(.5,.51,woodMat);
        roll(-.36,.46,.093,.07,railMat);roll(.34,.46,.093,.07,railMat);
        band(.59,-.39,.09,.14,trimMat);
        for(const side of [-1,1]){
          const x=side*4.84;
          bar(x,-1.18,0,1.06,.63,9.59,woodMat);
          bar(x,-5.21,0,1.16,.58,9.34,woodMat);
          for(const k of [-1,1]){
            const beam=bar(x,-3.21,0,.71,.77,9,woodMat);
            beam.rotation.x=k*.44;
          }
        }
        bar(0,-3.21,0,11.48,.61,.68,woodMat);
        break;
      case 'skyship':
        // Leather-padded rail over a riveted brass band, standing on a
        // ship's binnacle: a brass column with a flared teak foot.
        roll(0,.16,.39,.35,railMat);
        band(.6,-.15,.12,.3,trimMat);band(.56,-.5,.14,.36,woodMat);band(.6,-.88,.08,.07,trimMat);
        post(0,0,2.6,1.7,-.95,-1.45,woodMat,32);
        post(0,0,1.72,1.72,-1.45,-1.62,trimMat,32);
        post(0,0,1.18,1.32,-1.62,-4.72,trimMat,32);
        for(const y of [-2.2,-3.3,-4.4])post(0,0,1.4,1.4,y,y-.14,trimMat,32);
        post(0,0,1.55,3.35,-4.72,-5.3,woodMat,32);
        post(0,0,3.45,3.45,-5.3,-5.5,trimMat,32);
        for(let j=0;j<4;j++){
          const a=Math.PI/4+j*Math.PI/2,s=Math.sin(a),c=Math.cos(a);
          const brace=bar(2.05*s,-2.8,2.05*c,.16,3.1,.16,trimMat);
          brace.rotation.set(-c*.52,0,s*.52);
        }
        break;
      case 'manor': {
        // Mahogany rail over a carved, gilt-beaded apron, standing on four
        // cabriole legs that end in ball-and-claw feet.
        roll(0,.15,.4,.36,railMat);
        roll(.43,.02,.05,.05,trimMat);
        band(.6,-.1,.14,.5,woodMat);band(.62,-.62,.1,.06,trimMat);band(.58,-.72,.14,.3,woodMat);
        for(let j=0;j<4;j++){
          const a=Math.PI/4+j*Math.PI/2,s=Math.sin(a),c=Math.cos(a);
          // Knee swells out, ankle tucks in, foot steps out again.
          const leg=new THREE.CatmullRomCurve3([[4.3,-.9],[4.95,-1.9],[4.55,-3.2],[3.95,-4.5],[4.15,-5.15]]
            .map(([r,y])=>new THREE.Vector3(r*s*1.12,y,r*c*.92-.5)));
          const tube=new THREE.TubeGeometry(leg,24,.4,12);
          const pos=tube.attributes.position,v=new THREE.Vector3();
          for(let ring=0;ring<=24;ring++){
            const t=ring/24,center=leg.getPointAt(t),radius=1.25-.55*t+.35*Math.exp(-Math.pow((t-.22)/.12,2));
            for(let k=0;k<=12;k++){const i=ring*13+k;v.fromBufferAttribute(pos,i).sub(center).multiplyScalar(radius).add(center);pos.setXYZ(i,v.x,v.y,v.z);}
          }
          tube.computeVertexNormals();
          mesh(tube,woodMat,body).castShadow=true;
          const foot=mesh(new THREE.SphereGeometry(.42,16,12),trimMat,body);foot.position.set(4.15*s*1.12,-5.17,4.15*c*.92-.5);foot.scale.y=.8;foot.castShadow=true;
          for(let k=0;k<3;k++){
            const claw=mesh(new THREE.ConeGeometry(.12,.55,8),woodMat,body),b=a+(k-1)*.7;
            claw.position.set(4.15*s*1.12+.3*Math.sin(b),-5.3,4.15*c*.92-.5+.3*Math.cos(b));claw.rotation.set(Math.cos(b)*1.1,0,-Math.sin(b)*1.1);
          }
        }
        // A turned central pedestal with a gilt collar steadies the top.
        post(0,0,1.6,.9,-.95,-1.6,woodMat,24);
        post(0,0,.95,.95,-1.6,-1.75,trimMat,24);
        post(0,0,.7,1.1,-1.75,-3.4,woodMat,24);
        break;
      }
    }
    roll(-.47,.063,.033,.014,trimMat);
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
    const finishes={photo:[.82,.69,.01],ceramic:[.74,.63,0],gilded:[.78,.54,.045],obsidian:[.68,.51,.025],neon:[.78,.63,.01],deco:[.76,.52,.05],pearl:[.6,.42,.02],grove:[.8,.66,.01],tide:[.55,.38,.02],skyship:[.74,.6,.03],manor:[.7,.58,.035],ember:[.72,.58,.04],lodge:[.76,.64,.01]};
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
    const brass=keep(trimMat.clone()),base=keep(woodMat.clone()),tray=new THREE.Group();table.add(tray);tray.position.set(0,0,-4.36);tray.scale.set(.79,.73,.84);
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
    railScans={};feltNormal=null;tableWood=null;railScan=null;scanFelt('baize');scanWood();
    trimMat = material({color:'#c8a96a',roughness:.27,metalness:.76});
    edgeMat = material({color:'#d9bd82',emissive:'#b38940',emissiveIntensity:.32,roughness:.45,metalness:.5});
    // Perimeter occlusion and overlapping pools of light in felt space.
    feltMat.onBeforeCompile=shader=>{
      shader.vertexShader='attribute float rimDistance; varying float radius; varying vec2 vBaize;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nradius=rimDistance;vBaize=vec2(position.x/8.13,(position.z+.5)/6.23);');
      shader.fragmentShader='varying float radius; varying vec2 vBaize;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float d=radius;
        vec2 keyUV=(vBaize-vec2(-.095,.025))*vec2(2.7,1.57);
        float keyLight=exp(-dot(keyUV,keyUV)*1.55);
        float rail=1.-smoothstep(.80,.98,d);
        vec2 bounceUV=(vBaize-vec2(.25,-.45))*vec2(4.2,3.);
        vec3 tint=vec3(.12,.21,.23)+vec3(1.18,1.45,1.52)*keyLight+vec3(.13,.52,.72)*exp(-dot(bounceUV,bounceUV));
        outgoingLight*=tint*(.11+.89*rail);
        #include <opaque_fragment>`);
    };
    makeInlays();
    makeEquipment();
    hemisphere=new THREE.HemisphereLight('#c4dbe3','#12201d',1.02);scene.add(hemisphere);
    key=new THREE.DirectionalLight('#ffdfbe',2.7);key.position.set(-6,10,1);key.castShadow=true;{const sm=softwareGL||matchMedia('(pointer:coarse)').matches?1024:2048;key.shadow.mapSize.set(sm,sm);}key.shadow.camera.left=-10;key.shadow.camera.right=10;key.shadow.camera.top=9;key.shadow.camera.bottom=-9;key.shadow.camera.near=1;key.shadow.camera.far=32;key.shadow.normalBias=.035;key.shadow.bias=-.0002;key.shadow.radius=3;scene.add(key);
    rim=new THREE.DirectionalLight('#a2cbd9',1.24);rim.position.set(7,6,-8);scene.add(rim);
    glow=new THREE.PointLight('#e7b768',15,15,2);glow.position.set(-1.3,3.3,-.8);scene.add(glow);
    fill=new THREE.DirectionalLight('#d2e4e1',.65);fill.position.set(0,4,9);scene.add(fill);
  }
  // Build the printed layer from the game's actual pip positions and symbols.
  // No private card identity is sampled while the dealer's card is down.
  let shadowGeo,cardShape,cardBody,cardEdge,coinShape,controlPlane,controlShade,disabledInk,restingInk,backMat,plate,linen,worn,soft,observer,layoutObserver,playing;
  const models=new Map();
  function cardPrint(el,deck){
    const [c,x]=canvas(600,840),modern=deck==='modern'||deck==='bold4',aged=deck==='worn',four=deck==='four'||deck==='bold4';
    x.scale(2,2);
    x.fillStyle=modern?'white':'#fffaf1';x.fillRect(0,0,300,420);
    const stock=aged?worn:linen;
    if(!modern&&stock.naturalWidth){x.globalAlpha=aged?.58:.78;x.drawImage(stock,0,0,300,420);x.globalAlpha=1}
    if(deck==='gold'){x.strokeStyle='#be9038';x.lineWidth=2;x.beginPath();x.roundRect(6,6,288,408,12);x.stroke()}
    x.scale(300/250,420/362);
    const svg=el.querySelector('.front svg'),suit=el.dataset.suit,ink=four&&suit==='♣'?'#1c7a3e':four&&suit==='♦'?'#1f5fb4':svg.getAttribute('fill');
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
    restingInk=keep(disabledInk.clone());restingInk.opacity=.10;
    coinShape=keep(chipGeometry(.5,CHIP_THICKNESS));
    const [c,x]=canvas(128);x.shadowBlur=9;x.shadowColor='#000';x.fillStyle='#000';x.fillRect(13,13,102,102);
    soft=keep(new THREE.MeshBasicMaterial({map:texture(c),opacity:.63,transparent:true,depthWrite:false}));
    // One of each playing piece, shown only while the player is away from the
    // table, keeps the shaders for bets, chips and cards built and ready. The
    // real pieces come and go, and take their shaders with them.
    standIns=new THREE.Group();standIns.name='stand-ins';standIns.visible=false;scene.add(standIns);
    const print=texture(canvas(4)[0]);
    mesh(cardShape,keep(new THREE.MeshBasicMaterial({map:print,toneMapped:false})),standIns);
    mesh(cardShape,keep(new THREE.MeshBasicMaterial({toneMapped:false})),standIns);
    mesh(controlPlane,keep(new THREE.MeshBasicMaterial({map:print,transparent:true,depthWrite:false,toneMapped:false})),standIns);
    mesh(cardBody,cardEdge,standIns);mesh(cardShape,backMat,standIns);mesh(shadowGeo,soft,standIns);
    mesh(controlShade,disabledInk,standIns);mesh(controlShade,restingInk,standIns);
    mesh(coinShape,chipMats[0],standIns).receiveShadow=true;
    standIns.position.y=.5;
    const load=file=>{const img=new Image();img.onload=requestPaint;img.src=new URL('cards/'+file+'.webp',scriptURL).href;return img};
    plate=load('court-engraving');linen=load('linen-stock');worn=load('worn-face');
    const root=document.getElementById('root'),field=document.getElementById('table');
    if(!root||!field)return;
    observer=new MutationObserver(entries=>{
      if(entries.some(e=>field.contains(e.target)||e.target===root||e.target.closest?.('#rack')))requestPaint();
    });
    observer.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['class','data-n','data-count','data-amount','disabled']});
    layoutObserver=new ResizeObserver(requestPaint);
    for(const s of ['#table','#oL','#oR','#srow','#dhand','.dz','#seats','#rack']){const el=document.querySelector(s);if(el)layoutObserver.observe(el)}
    field.addEventListener('scroll',requestPaint);
  }
  function dropModel(el,m){
    m.root.removeFromParent();if(m.coin&&m.coin.castShadow)shadowDirty=true;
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
      m.coin=mesh(coinShape,chipMats[k],root);m.coin.receiveShadow=true;
      m.coin.castShadow=!el.classList.contains('ghost');
      if(m.coin.castShadow)shadowDirty=true;
    }
    return m;
  }
  // Table coordinates are independent of the lens. The dealer, split hands,
  // shoe and bets stay put during orbit, zoom and camera toolbar changes.
  const hud=new Set();
  let standIns=null;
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
    const shared=!!document.querySelector('#srow .opp');
    const layout=new Map(),spots=new Map(),splitSides=[];
    // Account for the seated viewport on narrow devices, without rescaling
    // the cards when the player changes the viewing angle or distance.
    const span=width>height*1.12?8:Math.min(6.4,Math.max(4.2,width/height*10.7));
    const myWidth=span*(shared?.79:1);
    const hand=(el,center,z,slot,betCenter=center)=>{
      if(!el)return;
      const cards=el.querySelector('.cards');
      if(!cards)return;
      const dealer=cards.id==='dhand';
      const n=cards.children.length,extra=cards.querySelector('.side')?.35:0;
      // Reserve the opening pair from the first deal. The dealer's cards have
      // separate places on the felt; a hole card never lands through an upcard.
      const count=dealer?Math.max(2,n):n,step=dealer?1.12:.345;
      const space=shared?Math.min(slot,span*.51/(dealer?1:seats.length)):slot;
      const size=Math.min(dealer?1.14:1.28,(space-.09)/(1+step*Math.max(0,count-1)+extra));
      layout.set(cards,{center,z,slot,size,n,count,step,extra,dealer,el});
      const split=!dealer&&seats.length>1;
      const bets=[...el.querySelectorAll('.bets .spot,.bets .sb')].filter(b=>{
        if(!b.offsetWidth)return false;
        if(!split||b.classList.contains('spot'))return true;
        if(b.classList.contains('has'))splitSides.push(b);
        return false;
      });
      if(!bets.length)return;
      const pitch=Math.min(1.58,slot/bets.length);
      bets.forEach((b,i)=>{
        const main=b.classList.contains('spot'),x=betCenter+(i-(bets.length-1)/2)*pitch;
        const ring=Math.min(main?.588:.54,pitch*.38);
        const rz=2.96-.032*x*x;
        spots.set(b,{x,z:rz,ring,diameter:ring*1.22});
      });
    };
    hand(document.querySelector('#dhand')?.parentElement,0,-1.63,span);
    const cardSpan=shared?span*.51:myWidth;
    seats.forEach((el,i)=>{
      const offset=(i-(seats.length-1)/2)/seats.length;
      hand(el,offset*cardSpan,1.26,myWidth/seats.length,offset*myWidth);
    });
    // Side wagers belong to the round. Give each split hand the same Main
    // circle, and keep occupied side wagers together between dealer and player.
    // The .has marker also retains settled side-bet results until the clear.
    const sidePitch=Math.min(.95,myWidth/3),sideRing=Math.min(.28,myWidth/10);
    splitSides.forEach((b,i)=>spots.set(b,{x:(i-(splitSides.length-1)/2)*sidePitch,z:-.12,
      ring:sideRing,diameter:sideRing*1.22}));
    brand.visible=!splitSides.length;
    // Remote seats own their complete hand in one screen-space panel.
    // Only the local player and dealer consume physical felt space.
    brand.scale.setScalar(shared?.72:1);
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
    const compactAmount=worldIndex===0||button.dataset.k==='main';
    const insetCaption=compactAmount&&width<=height*1.12&&!document.documentElement.classList.contains('land')&&['ll','tri'].includes(button.dataset.k);
    // Settled side bets read at a glance: wins in bright mint, losses in a
    // muted rose, matching the 2D receipt colours.
    const sa=button.querySelector?.('.sa'),outcome=sa?.classList.contains('w')?'win':sa?.classList.contains('l')?'loss':'';
    const key=[worldIndex,button.dataset.k,amount,selected,hot,trim,compactAmount,insetCaption,outcome].join('/');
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
      // Printed silhouettes keep the same chip centres and hit radii.
      x.save();x.translate(192,182);x.lineJoin='round';
      const rim=(r)=>{
        x.beginPath();
        const sides=[8,6,48,64,12,64,16,12][worldIndex];
        for(let j=0;j<sides;j++){
          const a=2*Math.PI*(j+(worldIndex===0?.5:0))/sides;
          const size=r*(worldIndex===2?1+.042*Math.cos(8*a):worldIndex===4&&j%2?.88:1);
          x.lineTo(Math.cos(a)*size,Math.sin(a)*size);
        }
        x.closePath();
      };
      rim(155);x.fillStyle=selected?'#49330699':'#04161780';x.fill();
      x.strokeStyle='#0006';x.lineWidth=14;x.stroke();
      x.strokeStyle=x.fillStyle=accent;x.lineWidth=selected||hot?10:5;x.stroke();
      x.lineWidth=4;rim(171);
      if(worldIndex===5)x.setLineDash([15,8]);
      if(worldIndex===1)x.setLineDash([62,18,8,18]);
      x.stroke();x.setLineDash([]);
      for(let i=0;i<8;i++){
        x.rotate(Math.PI/4);
        if(worldIndex===3){x.beginPath();x.arc(0,-163,8,0,Math.PI*2);x.fill()}
        if(worldIndex===5){
          x.save();x.translate(0,-161);x.rotate(.72);x.fillStyle=i%2?'#c3373c':accent;x.fillRect(-8,-8,16,16);x.restore()
        }
      }
      if(selected||hot){rim(139);x.lineWidth=3;x.stroke()}
      x.restore();
      const label={ll:'Lucky Lucky',main:'Main',bu:'Buster',tri:'TriLux'}[button.dataset.k];
      const text=(s,y,size,w,color,center=192)=>{
        x.save();x.translate(0,y);x.scale(1,amount?1.08:1.23);
        x.font='800 '+size+'px Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';
        x.lineJoin='round';x.lineWidth=7;x.strokeStyle='#07130fd9';x.strokeText(s,center,0,w);
        x.fillStyle=color;x.fillText(s,center,0,w);x.restore();
      };
      const tone=outcome==='win'?'#8ff0b0':outcome==='loss'?'#f0a59c':accent;
      if(amount){
        // Cut a window in both ring strokes so the wager caption stays
        // legible even on the lower Casino viewing angle.
        x.clearRect(0,278,384,170);
        // In portrait, move the two outer captions inward without changing
        // their circles or hit targets. Keep the text stroke inside its map.
        if(compactAmount)text(label+' '+amount,318,64,insetCaption?320:364,tone,insetCaption?(button.dataset.k==='ll'?220:164):192);
        else{
          text(label,342,59,button.dataset.k==='ll'?300:362,'#fff9e8');
          text(amount,411,68,364,tone);
        }
      }else if(button.dataset.k==='ll'){
        text('Lucky',140,66,239,'#fff9e8');text('Lucky',221,66,239,'#fff9e8');
      }else text(label,182,button.dataset.k==='main'?81:72,256,selected?accent:'#fff9e8');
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
    // In a portrait hand the closer camera crops the outer side-bet circles.
    // Empty ones are inert until betting reopens, so they step aside rather
    // than show as clipped fragments at the screen edges.
    const portraitHand=phase!=='betting'&&phase!=='bet'&&width<=height*1.12&&!document.documentElement.classList.contains('land');
    for(const [button,{x,z,ring}] of spots){
      if(portraitHand&&button.classList.contains('sb')&&!button.classList.contains('has')&&!(button.dataset.amount||button.querySelector('.sa')?.textContent))continue;
      place(button,x,z,ring,false);
    }
    // Keep every denomination selector in place throughout a hand, including
    // empty stacks the dealer can exchange for when betting reopens.
    const buttons=[...document.querySelectorAll('#rack [data-v]')];
    // During a hand the inert wallet draws in as the camera nears the cards,
    // so all six denominations stay in view at roughly their betting size.
    const gap=Math.min(1.08,width/height*1.53),tuck=walletTuck(framed);
    buttons.forEach((button,i)=>{
      const x=(i-(buttons.length-1)/2)*gap;
      place(button,x*tuck,4.68-.045*x*x-walletDraw(framed),.45*gap*tuck,true);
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
    // Keep each side together through camera motion and seat changes. Measure
    // actual content (including splits) before moving either side of the HUD.
    const panels=[...document.querySelectorAll('#srow .oside:not(:empty)')];
    const fieldWidth=right-left;
    const panelWidth=Math.max(66,Math.min(148,fieldWidth*.216));
    const seatBounds=[];
    const nav=document.querySelector('#tableNav');
    const navEnd=nav?nav.offsetTop+nav.offsetHeight+5:54;
    for(const side of panels){
      const edge=side.id==='oL'?left:right-panelWidth;
      const set=(key,value)=>{if(side.style.getPropertyValue(key)!==value)side.style.setProperty(key,value)};
      set('--seat-width',panelWidth.toFixed(1)+'px');
      const wide=fieldWidth>height*1.1;
      const start=Math.max(navEnd,height*(wide?.16:.17));
      let end=height*(wide?.80:.56);
      // Reserve the projected betting arc, including the chip radius. The
      // camera can be moved well above the default seated eye position.
      for(const item of controls.values()){
        const p=projectPoint(item.point),v=item.point.clone();
        v.x+=item.radius;
        const radius=Math.max(18,Math.abs(projectPoint(v).x-p.x));
        if(!p.inFront||p.x+radius<edge||p.x-radius>edge+panelWidth||p.y<start)continue;
        end=Math.min(end,p.y-radius-7);
      }
      const count=side.children.length;
      end=Math.max(start+count*44+5,end);
      set('--side-height',Math.floor(end-start)+'px');
      const h=side.offsetHeight;
      const y=wide?(start+end)/2:clamp(height*.425,start+h/2,end-h/2);
      seatBounds.push({left:edge,right:edge+panelWidth,top:y-h/2,bottom:y+h/2});
      pin(side,edge+panelWidth/2,y);
    }
    for(const hand of layout.values()){
      const {center,z,slot,size,n,count,step,extra,el,dealer}=hand;
      if(!n)continue;
      const handCenter=center+size*(n-count)*step*.5;
      const mid=projectPoint(new THREE.Vector3(handCenter,.10,z));
      const half=size*(1+step*(n-1)+extra)*.5;
      const corners=[];
      for(const x of [-half,half])for(const dz of [-.7,.7])corners.push(projectPoint(new THREE.Vector3(handCenter+x,.1,z+dz*size)));
      const minX=Math.min(...corners.map(v=>v.x)),maxX=Math.max(...corners.map(v=>v.x)),maxY=Math.max(...corners.map(v=>v.y));
      const total=el.querySelector('.tot'),result=el.querySelector('.res');
      const margin=(total?.offsetWidth||30)*.5+4;
      const beside=(!panels.length||dealer&&maxX+margin*2<right-panelWidth)&&slot>3.5&&maxX+margin*2<right;
      let tx=beside?maxX+margin:mid.x,ty=beside?mid.y:dealer?Math.min(...corners.map(v=>v.y))-8:maxY+6;
      const visible=mid.inFront&&minX<right&&maxX>left&&mid.y>top-25&&mid.y<bottom+25;
      if(!visible){
        // Keep scores legible if a player deliberately looks away from a hand.
        tx=(left+right)*.5+(dealer?-42:42+center*33);
        ty=height*.34;
      }
      pin(total,clamp(tx,left+margin,right-margin),clamp(ty,top,bottom),!result?.textContent);
      pin(result,mid.x,maxY+8,visible);
    }
    for(const [id,object] of [['discTxt',discardTop],['shoeTxt',shoeLip]]){
      const el=document.getElementById(id);
      if(!el)continue;
      const p=projectPoint(object.parent.localToWorld(new THREE.Vector3(0,.08,1.22)));
      const margin=el.offsetWidth*.5+4;
      const shift=width>height*1.12?(id==='shoeTxt'?23:-23):0;
      const x=clamp(p.x+shift,left+margin,right-margin);
      let y=p.y+9;
      for(const seat of seatBounds){
        if(x+margin>seat.left&&x-margin<seat.right&&y>seat.top-12&&y<seat.bottom+12)y=seat.top-12;
      }
      pin(el,x,y,p.inFront&&p.x>left-20&&p.x<right+20&&p.y>top&&p.y<bottom-28&&y>navEnd);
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
    if(state.preview){brand.visible=true;brand.scale.setScalar(1);showSamples()}else if(samples)samples.visible=false;
    if(state.preview||state.visible===false){clearModels();clearHud();controls.forEach((item,b)=>removeControl(b,item));return false}
    const {layout,spots}=tableLayout();
    syncControls(spots);
    keepInView(layout,spots);
    const active=new Set(),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,now=performance.now();let moving=false;
    const progress=(el,kind)=>{
      if(reduced||!el)return null;
      const anim=el.getAnimations().find(a=>(!kind||a.id==='qc21-card-'+kind)&&
        (a.playState==='running'||a.pending||(kind==='collect'&&a.effect.getTiming().fill==='forwards')));
      if(!anim)return null;
      if(anim.playState==='running'||anim.pending)moving=true;
      return anim.effect.getComputedTiming().progress??0;
    };
    // Keep each profit chip out of the resting pile until its flight lands.
    const pieces=document.querySelectorAll('#table .card,#table .chips .cx:not(.cchange),#root>.chip.ghost');
    const incoming=new Map();
    for(const el of pieces){
      const flight=el.dealerFlight;
      if(flight?.paying&&spots.has(flight.spot)){
        incoming.set(flight.spot,Math.min(incoming.get(flight.spot)??Infinity,flight.index));
      }
    }
    for(const el of pieces){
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
        // Lift the leading edge, then let the stock slide flat for the last part of the deal.
        const sweeping=collect!==null;
        const lift=sweeping?arc:arc*(1-t);
        m.root.rotation.set(-Math.PI/2,0,-angle+(sweeping?-.18:.24)*arc,'XYZ');
        const turn=flip!==null?1-flip:down?1:0;
        m.leaf.rotation.y=Math.PI*turn;
        m.leaf.rotation.x=.12*lift+.10*check;
        // Preserve the stock's clearance continuously while it turns over.
        // A peek only tips the existing face-down card in its own place.
        m.leaf.position.z=.54*Math.sin(turn*Math.PI)+.018*turn+.14*check;
        m.leaf.position.x=.48*Math.sin(turn*Math.PI);
        const {center,z,count,size,step,extra,dealer}=hand;
        const x=center+size*((i-(count-1)/2)*step+(side?.5:-.5)*extra);
        if(placeCard(m,new THREE.Vector3(x,.067+(dealer?0:i*.031),z),size,split,reduced,now))moving=true;
        let scale=m.restScale;
        if(t!==null){
          const target=(collect!==null?discardTop:shoeLip).getWorldPosition(new THREE.Vector3());
          const u=sweeping?t*t*(3-2*t):1-t;
          m.root.position.lerp(target,u);
          m.root.position.x+=(sweeping?-.34:.26)*arc;
          m.root.position.y+=(sweeping?.32+.035*i:.46)*lift+.04*u;
          scale+=(.76-scale)*u;
        }
        m.root.scale.setScalar(scale);
        m.root.visible=collect===null||collect<1;
        m.shadow.visible=t===null;
        m.shadow.position.x=.035+m.leaf.position.x;
        m.shadow.scale.x=Math.max(.08,Math.abs(Math.cos(turn*Math.PI)));
        m.shadow.material.opacity=.63*(1-.78*Math.sin(turn*Math.PI)-.25*check);
      }else if(ghost&&el.dealerFlight&&spots.has(el.dealerFlight.spot)){
        // The DOM flight owns timing. Use the matching tray column and live
        // felt position so camera movements cannot detach the chip.
        const {spot,paying,index}=el.dealerFlight;
        const dest=spots.get(spot),roll=rolls[k];
        const at=t??1,u=paying?at:1-at;
        m.root.visible=t!==null&&at>0&&at<1;
        const top=Math.ceil(roll.count/3);
        const tray=roll.parent.localToWorld(new THREE.Vector3((k-2.5)*.65,.39+.592*CHIP_STEP*top,.335));
        const size=dest.diameter;
        m.root.position.set(dest.x+(paying&&spot.classList.contains('paid')?.44:0)*size,.063+size*(CHIP_THICKNESS/2+index*CHIP_STEP),dest.z);
        m.root.position.lerp(tray,1-u);
        m.root.position.y+=arc*(.58+.055*index);
        m.root.position.x+=arc*(paying?.22:-.22);
        m.root.rotation.set(.13*arc,Math.PI/2+u*.68+index*.17,-.08*arc);
        m.root.scale.setScalar(.47+(size-.47)*u);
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
        const pending=pile.classList.contains('p')?incoming.get(pile.parentElement):undefined;
        const show=pending===undefined||k<pending;
        if(m.root.visible!==show){m.root.visible=show;shadowDirty=true;}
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
  let exploring=false,yaw=0,lookTilt=0,distance=15,homeDistance=15,slideX=0,slideZ=0,gesture,inputHost;
  // Hand focus: once cards are dealt, the seated view eases closer to the
  // dealer and player cards so their indexes stay readable. Betting keeps
  // the full room view. Look, move and zoom apply on top of the framing,
  // so they never jump, and Reset returns to the framing for the phase.
  // The closest framing is reduced until every card row and occupied
  // wager stays on screen, so narrow phones never lose a side bet.
  let focus=0,focusFrom=0,focusStart=0,focusFit=1,framed=0,fitKey='',keepPoints=[],walletFloor=0;
  const walletTuck=f=>1-.5*f,walletDraw=f=>1.05*f,walletLow=.97;
  const focusMs=520,FOCUS={near:.42,pitch:.15,z:-.2};
  function keepInView(layout,spots){
    const points=[];
    for(const h of layout.values()){
      const half=h.size*(1+h.step*Math.max(0,h.count-1)+h.extra)/2,deep=h.size*.75;
      points.push([h.center-half,h.z-deep],[h.center+half,h.z-deep],[h.center-half,h.z+deep],[h.center+half,h.z+deep]);
    }
    // Side-bet results ("Lucky Lucky Lost") run wider than the circle.
    for(const [el,b] of spots)if(el.classList.contains('spot')||el.classList.contains('has')){
      const reach=b.ring*(el.classList.contains('sb')?1.3:.6);
      points.push([b.x-reach,b.z],[b.x+reach,b.z],[b.x,b.z+b.ring*1.5]);
    }
    // Every wallet denomination stays on screen during play (CHIP-003). The
    // inert chips may sit low, near the action bar, but never leave view.
    const rack=document.querySelectorAll('#rack [data-v]').length,gap=Math.min(1.08,width/height*1.53);
    for(let i=0;i<rack;i++){const x=(i-(rack-1)/2)*gap;points.push([x,4.68-.045*x*x,1],[x,4.68-.045*x*x+.45*gap,1])}
    // The inert wallet stays above the action bar and its rail labels, so
    // Bankroll, Coach hint and Table rules never print over the chips.
    const bar=document.querySelector('footer')?.getBoundingClientRect(),stage=renderer?.domElement.getBoundingClientRect();
    walletFloor=bar&&stage&&bar.width>width*.6&&bar.top>stage.top+height*.5?bar.top-stage.top-4:0;
    const key=width+'x'+height+':'+worldIndex+':'+Math.round(walletFloor)+':'+points.map(p=>p.map(v=>+v.toFixed(2)).join(',')).join(';');
    if(key===fitKey)return;
    fitKey=key;keepPoints=points;
    focusFit=fitFocus();
    view();
  }
  function fitFocus(){
    if(!keepPoints.length||!width||!height)return 1;
    const land=document.documentElement.classList.contains('land');
    const top=height*(land?.14:width>height*1.12?.08:.12),bottom=height*(land?.96:.86),edge=2;
    // A point already past a margin in the room view may stay where it
    // was, but the closer framing never pushes it further out.
    const at=f=>{place(f,0,0,0,0,homeDistance);const tuck=walletTuck(f);
      return keepPoints.map(([x,z,w])=>projectPoint(new THREE.Vector3(w?x*tuck:x,.03,w?z-walletDraw(f):z)))};
    const base=at(0);
    const fits=f=>at(f).every((p,i)=>{const b=base[i],low=keepPoints[i][2]?(walletFloor?Math.min(walletFloor,height*walletLow):height*walletLow):bottom;
      return p.x>=Math.min(edge,b.x)-.5&&p.x<=Math.max(width-edge,b.x)+.5&&p.y>=Math.min(top,b.y)-.5&&p.y<=Math.max(low,b.y)+.5});
    let lo=0,hi=1;
    if(fits(1))lo=1;
    else for(let i=0;i<7;i++){const mid=(lo+hi)/2;if(fits(mid))lo=mid;else hi=mid}
    return lo;
  }
  let handFocusOn=true;
  function focusGoal(){
    return handFocusOn&&phase!=='betting'&&phase!=='bet'&&!state.preview?1:0;
  }
  function stepFocus(now){
    const goal=focusGoal();
    if(focus===goal){focusStart=0;return false}
    const still=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if(!focusStart){focusStart=now;focusFrom=focus}
    const t=still?1:Math.min(1,(now-focusStart)/focusMs);
    const eased=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
    focus=t>=1?goal:focusFrom+(goal-focusFrom)*eased;
    if(t>=1)focusStart=0;
    view(false);return focus!==goal;
  }
  // Keep the eye below the room ceiling. Beyond the safe orbit, widen
  // the lens to continue the same apparent change in table size.
  const orbitLimit=22;
  function zoomLimit(){return Math.min(54,Math.max(32,23*height/width))}
  function clampZoom(value){return Math.min(zoomLimit(),Math.max(exploring?7:11.8,value))}
  const pointers=new Map();
  function view(schedule=true){
    if(!mounted||state.preview||!width||!height)return;
    const wide=width>height*1.12,land=document.documentElement.classList.contains('land');
    const home=wide&&!land&&!(worldIndex===0&&wide&&!land)?16.8:15;
    if(distance===homeDistance)distance=home;
    homeDistance=home;
    distance=Math.min(distance,zoomLimit());
    const eased=focus*focus*(3-2*focus);
    if(framed!==eased*focusFit){framed=eased*focusFit;shadowDirty=true}
    ({slideX,slideZ,lookTilt}=place(framed,yaw,lookTilt,slideX,slideZ,distance));
    if(schedule)requestPaint();
  }
  // Positions the camera for a framing and returns the clamped look and
  // slide values. The live view keeps them; the focus fit only probes.
  function place(f,yaw,lookTilt,slideX,slideZ,distance){
    const wide=width>height*1.12;
    const land=document.documentElement.classList.contains('land');
    const casinoWide=worldIndex===0&&wide&&!land;
    const casinoPortrait=worldIndex===0&&!wide&&!land;
    const shortWide=land&&width-184>=height*1.12;
    const seatOrbit=Math.min(distance,orbitLimit),orbit=seatOrbit*(1-f*FOCUS.near);
    const baseFov=shortWide?33:casinoWide?45:wide?39:45;
    camera.clearViewOffset();
    camera.fov=distance<=orbitLimit?baseFov:Math.atan(Math.tan(baseFov*Math.PI/360)*distance/seatOrbit)*360/Math.PI;
    camera.updateProjectionMatrix();
    camera.setViewOffset(width,height,land?92:0,height*(shortWide?.05:land?.025:wide?.031:height>width*1.95?.046:.075),width,height);
    // Ease toward the cards: nearer orbit, steeper pitch, target between
    // the dealer row (z -1.63) and the player row (z 1.26).
    const target=new THREE.Vector3(0,.025,f*FOCUS.z);
    // Slide toward/over the felt at the existing eye height. Keep the
    // entire position inside the seated orbit and on its side of the table.
    const seatedPitch=.62-(casinoWide?.17:casinoPortrait?.09:0)+f*FOCUS.pitch;
    const radius=orbit*Math.cos(seatedPitch);
    slideX=Math.max(-3,Math.min(3,slideX));
    const inset=slideX?radius-Math.sqrt(radius*radius-slideX*slideX):0;
    slideZ=Math.max(inset,Math.min(radius-3,slideZ));
    camera.position.setFromSphericalCoords(orbit,Math.PI/2-seatedPitch,yaw).add(target);
    if(slideX||slideZ){
      camera.position.x+=Math.cos(yaw)*slideX-Math.sin(yaw)*slideZ;
      camera.position.z-=Math.sin(yaw)*slideX+Math.cos(yaw)*slideZ;
    }
    const pitch=slideX||slideZ?Math.atan2(camera.position.y-target.y,Math.hypot(camera.position.x-target.x,camera.position.z-target.z)):seatedPitch;
    const limit=Math.PI/2-.025;
    lookTilt=Math.max(pitch-limit,Math.min(pitch+limit,lookTilt));
    camera.lookAt(target);
    if(lookTilt)camera.rotateX(lookTilt);
    camera.updateMatrixWorld();
    return {slideX,slideZ,lookTilt};
  }
  function zoomBy(factor){if(mounted&&!state.preview&&Number.isFinite(factor)&&factor>0){distance=clampZoom(distance*factor);view()}}
  function orbitBy(dx,dy){
    if(!mounted||state.preview||!Number.isFinite(dx)||!Number.isFinite(dy))return;
    yaw+=dx*Math.PI/180;lookTilt+=dy*Math.PI/180;view();
  }
  function moveBy(dx,dy){
    if(!mounted||state.preview||!Number.isFinite(dx)||!Number.isFinite(dy))return;
    slideX-=dx*12;slideZ+=dy*12;view();
  }
  function resetView(){
    cancelGrab();gesture=null;pointers.clear();
    yaw=0;lookTilt=0;slideX=slideZ=0;distance=homeDistance;view();
  }
  function setExplore(value){
    exploring=!!value&&!state.preview&&mounted;cancelGrab();gesture=null;pointers.clear();
    if(!exploring){distance=clampZoom(distance);view()}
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
    if((e.type==='pointerdown'||e.type==='wheel')&&e.target.closest('.opp,button,a,select,input,textarea,.modal,.sinfo,footer,#rack,.bets,#sceneExploreControls,[role=button]'))return;
    const id=e.pointerId;
    if(e.type==='wheel'){
      e.preventDefault();cancelGrab();
      const delta=e.deltaY*(e.deltaMode===1?24:e.deltaMode===2?100:1);
      zoomBy(Math.exp(Math.max(-.112,Math.min(.112,.00075*delta))));return;
    }
    const moving=e.type==='pointerdown'?e.pointerType==='mouse'&&e.shiftKey:pointers.get(id)?.[2];
    if(e.type==='pointerdown'){
      if(e.button!==0)return;
      inputHost.setPointerCapture(id);
      if(pointers.size||moving)cancelGrab();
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
    pointers.set(id,[...localPoint(e.clientX,e.clientY),moving]);
    if(grabId!=null||tap&&e.type==='pointermove')return;
    if(pointers.size>2){gesture=null;return;}
    const [first,second]=pointers.values();
    const x=second?(first[0]+second[0])/2:first[0],y=second?(first[1]+second[1])/2:first[1];
    const d=second?Math.hypot(second[0]-first[0],second[1]-first[1]):0;
    if(second||first[2]){
      // Recompute from one gesture anchor: browsers deliver each finger's
      // move separately, so incremental pinch/slide clamps would drift.
      if(!gesture||gesture.n!==pointers.size){
        gesture={x,y,d,n:pointers.size,slideX,slideZ,distance,lookTilt,scale:12/Math.min(width,height)};
      }else{
        slideX=gesture.slideX-(x-gesture.x)*gesture.scale;
        slideZ=gesture.slideZ+(y-gesture.y)*gesture.scale;
        lookTilt=gesture.lookTilt;
        if(d&&gesture.d)distance=clampZoom(gesture.distance*gesture.d/d);
        view();
      }
      return;
    }
    if(gesture&&gesture.n===pointers.size){
      orbitBy((gesture.x-x)*180/width,(y-gesture.y)*180/Math.min(width,height));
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
  const worlds=['casino','orbital','grove','abyss','volcanic','christmas','skyship','manor'];
  // Panorama area covered by each world's sharp front image: 144 degrees
  // around the dealer's side (U .3-.7 of the seam-trimmed panorama) and rows
  // 133-710 of the 887-pixel source, upscaled 4x.
  const PLATE={u0:.3,du:.4,t0:133/887,t1:710/887};
  const worldLights=['#ffc576','#70ceff','#78ffbf','#40ebff','#ff671e','#ffe1b9'];
  let festiveLights,globe,frontPlate,scenery,worldIndex=-1,worldResources,facade,brand,panorama;
  // A single dye layer below the logo and wager planes. Units match the
  // physical table, including the half-unit offset of the oval's centre.
  let dye,railInlays;
  function makeInlays(){
    dye=texture(canvas(2048,1536)[0]);
    printMaterial=keep(new THREE.MeshBasicMaterial({
      map:dye,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
    }));
    // Low-profile metalwork set into the crest of the cushion.
    railInlays=makeRailKit();
  }
  // Fit reusable components to the tangent of the actual cushion. The
  // surfaces between them remain the player's chosen leather, wood or metal.
  function makeRailKit(){
    const batch=(geo,mat,limit)=>{
      const m=keep(new THREE.InstancedMesh(keep(geo),mat,limit));
      table.add(m);return m;
    };
    return {
      panel:batch(new THREE.BoxGeometry(),material({roughness:.39,metalness:.54}),256),
      lens:batch(new THREE.SphereGeometry(1,12,8),material({roughness:.24,metalness:.26}),224),
      cut:batch(new THREE.OctahedronGeometry(1),material({roughness:.31,metalness:.34}),320),
      strip:batch(new THREE.BoxGeometry(),edgeMat,192)
    };
  }
  function fitRail(world,trim,light){
    const kit=railInlays,pose=new THREE.Object3D(),color=new THREE.Color();
    for(const batch of Object.values(kit))batch.count=0;
    const count={casino:32,orbital:24,grove:40,abyss:28,volcanic:36,christmas:32,skyship:36,manor:30}[world];
    for(let i=0;i<count;i++){
      const span=perimeter.total/count,t=i/count;

      function set(batch,d,h,r,w,y,z,tint,turn=0,lean=0){
        const u=t+d/perimeter.total,point=perimeter.at(u);
        const axis=perimeter.at(u+.08/count).sub(perimeter.at(u-.08/count)).normalize();
        const angle=Math.atan2(-axis.y,axis.x);
        pose.position.set(point.x-r*axis.y,h,point.y-.5+r*axis.x);
        pose.rotation.set(0,angle+turn,lean,'YXZ');pose.scale.set(w,y,z);pose.updateMatrix();
        batch.setMatrixAt(batch.count,pose.matrix);
        if(tint)batch.setColorAt(batch.count,color.set(tint));
        batch.count++;
      }
      switch(world){
        case 'casino':
          // Fluted brass clasps with a polished onyx cabochon.
          for(let j=-2;j<=2;j++)set(kit.panel,j*.084,.505,0,.076,.052,.39-.09*Math.abs(j),trim);
          set(kit.lens,0,.534,0,.119,.043,.137,'#40161b');
          set(kit.strip,span*.5,.51,0,span*.61,.016,.021);break;
        case 'orbital':
          set(kit.panel,0,.501,0,span*.87,.068,.36,'#324959');
          set(kit.panel,0,.537,0,span*.69,.012,.13,'#060d16');
          set(kit.strip,0,.548,0,span*.58,.014,.038);
          for(const k of [-1,1])set(kit.panel,k*span*.389,.539,0,.04,.02,.26,trim);
          break;
        case 'grove':
          for(let j=-2;j<=2;j++){
            const side=j%2?1:-1;
            set(kit.cut,j*span*.18,.509,side*.074,span*.19,.047,.092,j%2?'#387055':'#69934b',side*.37);
          }
          set(kit.lens,0,.542,0,.069,.064,.069,trim);break;
        case 'abyss':
          // Brass porthole collars, blue enamel and a pearl chain.
          set(kit.lens,0,.489,0,.215,.064,.215,trim);
          set(kit.lens,0,.525,0,.158,.055,.158,'#166790');
          for(let j=-2;j<=2;j++)set(kit.lens,span*(.5+j*.10),.516,.07*Math.sin(j),.051,.048,.051,'#efe8d1');
          break;
        case 'volcanic':
          set(kit.strip,0,.51,0,span*.98,.02,.105);
          for(let j=-2;j<=2;j++){
            const k=j%2?1:-1;
            set(kit.cut,j*span*.18,.504,k*.073,span*.165,.071,.152,k>0?'#48262c':'#241d29',k*.46,k*.21);
          }
          set(kit.cut,0,.548,0,.091,.067,.123,light);break;
        case 'christmas':
          set(kit.panel,0,.502,0,span*.97,.04,.245,'#781925');
          for(const k of [-1,1]){
            set(kit.strip,k*.13,.527,0,.025,.02,.32);
            set(kit.cut,k*.25,.545,0,.245,.042,.133,'#236143',k*.31);
          }
          for(const k of [-1,0,1])set(kit.lens,k*.094,.568,k?-.025:.063,.065,.064,.065,'#d1252d');
          break;
        case 'skyship':
          // Domed brass rivets either side of a polished hull plate.
          set(kit.strip,0,.512,0,span*.96,.018,.07,'#6b4a2c');
          for(const k of [-1,1])set(kit.lens,k*span*.32,.53,0,.06,.05,.06,trim);
          set(kit.lens,0,.536,0,.1,.05,.1,trim);
          break;
        case 'manor':
          // Gilt beading with a carved rosette at each panel.
          set(kit.strip,0,.512,0,span*.94,.016,.05,trim);
          set(kit.cut,0,.53,0,.11,.05,.11,trim,Math.PI/4);
          set(kit.lens,0,.556,0,.05,.04,.05,'#5a1220');
      }
    }
    for(const batch of Object.values(kit)){
      batch.visible=batch.count>0;
      batch.instanceMatrix.needsUpdate=true;
      if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
      batch.computeBoundingSphere();
    }
  }
  function dressTable(world,trim,light){
    const c=dye.image,x=c.getContext('2d'),tau=Math.PI*2;
    const key=[world,trim,light].join('/');
    if(dye.userData.finish===key)return;
    dye.userData.finish=key;
    x.clearRect(0,0,c.width,c.height);
    x.save();x.translate(1024,768);x.scale(128,128);
    x.lineJoin=x.lineCap='round';
    x.strokeStyle=x.fillStyle=trim;
    const line=(points,w=.022)=>{
      x.lineWidth=w;x.beginPath();x.moveTo(...points[0]);
      for(const p of points.slice(1))x.lineTo(...p);
      x.stroke();
    };
    const ring=(a,b,w=.018)=>{
      x.beginPath();x.ellipse(0,0,a,b,0,0,tau);x.lineWidth=w;x.stroke();
    };
    const dot=(a,b,r)=>{x.beginPath();x.arc(a,b,r,0,tau);x.fill()};
    function motif(){
      switch(world){
        case 'casino': // stepped Deco fan
          for(let j=-3;j<=3;j++){
            x.save();x.rotate(j*.31);
            const h=.5-.055*Math.abs(j);
            line([[0,.22],[-.056,-h+.08],[0,-h],[.056,-h+.08],[0,.22]],.025);
            x.restore();
          }
          line([[-.34,.22],[0,.37],[.34,.22]],.04);break;
        case 'orbital': // ringed planet with a satellite
          ring(.29,.29,.035);x.rotate(-.44);ring(.55,.105,.026);
          dot(.42,-.24,.05);dot(-.35,.27,.025);break;
        case 'grove': // alternating lanceolate leaves
          line([[-.49,.16],[.49,-.16]],.026);
          for(let j=-2;j<=2;j++){
            x.save();x.translate(j*.16,-j*.053);x.scale(1,j%2?1:-1);
            x.beginPath();x.moveTo(0,0);x.quadraticCurveTo(-.1,-.21,.12,-.35);
            x.quadraticCurveTo(.2,-.12,0,0);x.fill();x.restore();
          }
          break;
        case 'abyss': // scallop shell and pearl
          for(let j=-3;j<=3;j++){
            x.save();x.translate(0,.29);x.rotate(j*.3);
            const h=.7-j*j*.024;
            x.beginPath();x.moveTo(0,-.09);x.quadraticCurveTo(-.18,-h-.16,0,-h);
            x.quadraticCurveTo(.18,-h-.16,0,-.09);x.lineWidth=.024;x.stroke();x.restore();
          }
          dot(0,.32,.072);break;
        case 'volcanic': // split obsidian crystal
          line([[0,-.52],[.31,-.09],[0,.47],[-.31,-.09],[0,-.52]],.044);
          line([[.02,-.36],[-.11,.02],[.08,-.05],[-.025,.32]],.062);
          for(const s of [-1,1])line([[s*.32,-.33],[s*.49,-.1],[s*.26,.29]],.032);
          break;
        case 'christmas':
          for(let j=0;j<6;j++){
            x.rotate(tau/6);line([[0,0],[0,-.48]],.044);
            line([[-.13,-.36],[0,-.23],[.13,-.36]],.04);
          }
          break;
        case 'skyship': // eight-point compass rose
          ring(.17,.17,.026);
          for(let j=0;j<8;j++){
            const r=j%2?.3:.52;
            x.save();x.rotate(j*tau/8);
            x.beginPath();x.moveTo(0,-r);x.lineTo(.075,-.07);x.lineTo(0,0);x.closePath();x.fill();
            line([[0,-r],[-.075,-.07],[0,0]],.02);x.restore();
          }
          break;
        case 'manor': // a skeleton key under a gothic arch
          line([[-.3,.42],[-.3,-.1],[-.17,-.36],[0,-.5],[.17,-.36],[.3,-.1],[.3,.42]],.026);
          ring(.09,.09,.03);x.save();x.translate(0,-.18);ring(.07,.07,.024);x.restore();
          line([[0,-.09],[0,.34]],.034);line([[0,.24],[.1,.24]],.03);line([[0,.32],[.08,.32]],.03);
      }
    }
    const count={casino:40,orbital:24,grove:48,abyss:36,volcanic:32,christmas:40,skyship:32,manor:30}[world];
    x.globalAlpha=.39;ring(7.54,5.65,.03);ring(6.87,5.04);
    x.strokeStyle=light;ring(6.96,5.12,.024);x.strokeStyle=trim;
    for(let i=0;i<count;i++){
      const a=tau*i/count,s=Math.sin(a),b=Math.cos(a);
      x.save();x.translate(7.24*s,5.38*b);x.rotate(Math.atan2(-5.38*s,7.24*b));
      x.scale(.59,.59);
      if(world==='orbital'&&i%3){
        for(let j=-5;j<=5;j++)line([[j*.19,-.24],[j*.19,j%5?-.06:.23]],.046);
      }else motif();
      x.restore();
    }
    // Screen-printed landscapes on the flanks. Origin is the logotype,
    // positive y points towards the player. No raised objects on the baize.
    fitRail(world,trim,light);
    x.save();x.translate(0,.31);
    const random=rng(8129);
    function pigment(color,alpha){x.strokeStyle=x.fillStyle=color;x.globalAlpha=alpha}
    function fill(points){
      x.beginPath();x.moveTo(...points[0]);for(const p of points.slice(1))x.lineTo(...p);x.closePath();x.fill();
    }
    function halo(u,v,size,color,opacity){
      const g=x.createRadialGradient(u,v,0,u,v,size);
      g.addColorStop(0,color);g.addColorStop(1,color+'00');
      pigment(g,opacity);dot(u,v,size);
    }
    function gem(u,v,r){fill([[u,v-r],[u+r*.63,v],[u,v+r],[u-r*.63,v]])}
    function leaf(u,v,turn,size,color){
      x.save();x.translate(u,v);x.rotate(turn);x.scale(size,size);
      pigment(color,.68);x.beginPath();x.moveTo(0,0);
      x.bezierCurveTo(.23,-.42,.53,-.19,.78,0);
      x.bezierCurveTo(.47,.04,.37,.38,0,0);x.fill();
      pigment(trim,.61);line([[0,0],[.58,-.015]],.018);x.restore();
    }
    for(const side of [-1,1]){
      x.save();x.scale(side,1);
      switch(world){
        case 'casino': {
          // Stepped sunburst marquetry, with alternating satin and foil rays.
          for(let i=0;i<4;i++){
            const d=i*.105;
            pigment(trim,i===0?.76:.4);
            line([[.19,-.56-d],[1.84,-.56-d],[2.16+d,-.24],[2.16+d,.24],
                  [1.84,.56+d],[.19,.56+d]],i===0?.034:.016);
          }
          for(const k of [-1,1]){
            x.save();x.scale(1,k);
            for(let j=0;j<8;j++){
              const u=.05+j*.16,h=1.79-j*.109;
              pigment(trim,.17);fill([[u,.96],[u,h],[u+.105,h-.072],[u+.105,.96]]);
              pigment(trim,.64);line([[u,.96],[u,h],[u+.105,h-.072],[u+.105,.96]],.017);
            }
            pigment(trim,.81);gem(0,.72,.165);
            x.restore();
          }
          x.translate(2.59,0);
          for(let j=-7;j<=7;j++){
            x.save();x.rotate(j*.193);
            const l=1.94+.56*Math.cos(j*.84);
            pigment(j%2?trim:'#94642c',j%2?.23:.35);
            fill([[.16,0],[l,-l*.092],[l+.19,0],[l,l*.092]]);
            pigment(trim,.68);line([[.22,0],[l+.19,0]],.019);
            gem(l-.13,0,.097);x.restore();
          }
          pigment(trim,.88);gem(0,0,.48);pigment('#281927',.94);gem(0,0,.37);
          pigment(trim,.86);gem(0,0,.22);break;
        }
        case 'orbital': {
          // Instrument scales, orbital tracks, and a shaded crescent planet.
          halo(3,-.08,2.42,'#2472ba',.55);
          for(let j=0;j<145;j++){
            pigment(j%3?trim:'#a8beff',.22+random()*.57);
            dot(1.92+random()*3.24,random()*4.65-2.26,.009+random()**6*.03);
          }
          x.translate(2.36,-.04);x.scale(.72,.82);
          if(side<0){
            // Seven navigation stars joined by hairline silver stitching.
            const stars=[[-.76,-.65],[-.44,-.18],[-.34,.38],[.19,.66],[.58,.17],[.39,-.34],[-.44,-.18]];
            pigment(trim,.66);line(stars,.028);
            for(const [a,b] of stars.slice(0,-1)){
              halo(a,b,.26,'#7bdfff',.85);
              pigment('#e8fcff',.93);gem(a,b,.144);dot(a,b,.057);
              line([[a-.12,b],[a+.12,b]],.018);
            }
            pigment(light,.51);
            for(let i=0;i<60;i++){
              x.rotate(tau/60);
              line([[0,1.12],[0,i%5?1.18:1.31]],.018);
            }
            break;
          }
          x.rotate(-.49);
          pigment(light,.56);ring(1.86,.59,.018);ring(2.09,.79,.014);
          for(let i=0;i<80;i++){
            x.rotate(tau/80);
            if(i>22&&i<37)continue;
            line([[0,-1.14],[0,i%5?-1.2:-1.31]],i%5?.012:.028);
          }
          const g=x.createRadialGradient(-.52,-.59,.01,0,0,.88);
          g.addColorStop(0,'#9af6ff');g.addColorStop(.38,'#447fa6');g.addColorStop(.83,'#122442');g.addColorStop(1,'#080f22');
          pigment(g,.87);dot(0,0,.88);
          pigment(trim,.77);ring(.88,.88,.021);
          for(let i=0;i<4;i++){
            x.beginPath();x.ellipse(0,0,1.6+i*.086,.23+i*.057,0,0,Math.PI);
            x.lineWidth=i===1?.056:.019;x.stroke();
          }
          dot(1.39,-.77,.12);break;
        }
        case 'grove': {
          // Two arching copper beeches, illuminated from between their roots.
          x.translate(-.38,0);halo(2.72,-.5,1.93,'#53a778',.42);
          for(let i=0;i<6;i++){
            const u=2.43+.115*i;
            pigment(i%2?trim:'#93612f',.54);
            x.beginPath();x.moveTo(1.41+i*.17,1.57+Math.sin(i*1.9)*.21);
            x.bezierCurveTo(4.51,1.22,u-1.19,-.82,u+.43,-1.74);
            x.lineWidth=i%2?.034:.12;x.stroke();
          }
          for(let i=0;i<9;i++){
            const u=1.73+i*.39,v=-1.12-.74*Math.sin(.46*i);
            pigment(trim,.51);line([[2.69,-.27],[u*.56+1.22,v*.87],[u,v]],.026);
            for(let j=-1;j<=1;j++)leaf(u,v,j*1.14-1.57,.6+random()*.6,['#8bd06b','#3c9368','#b5c564'][i%3]);
            leaf(3.16+i*.28,1.23-.48*Math.sin(i*.76),i*.4-2,.79,'#79a561');
          }
          for(let i=0;i<34;i++){
            const u=1.89+random()*3.84,v=random()*3.6-1.83;
            halo(u,v,.13,'#d1ff77',.51);pigment('#fff8ab',.85);dot(u,v,.022);
          }
          break;
        }
        case 'abyss': {
          // Compass roses framed by currents and air bubbles.
          halo(2.81,0,2.23,'#0789a7',.55);
          for(const k of [-1,1]){
            x.save();x.scale(1,k);
            for(let j=0;j<5;j++){
              pigment(j===1?trim:light,j===1?.54:.26);
              x.beginPath();x.moveTo(0,.78+j*.086);
              x.bezierCurveTo(2.7,.42+j*.2,2.89,2.76-j*.19,5.79,.15+j*.37);
              x.lineWidth=j===1?.052:.022;x.stroke();
            }
            for(let j=0;j<18;j++){
              const u=1.86+random()*3.78,v=.63+random()*1.53;
              x.save();x.translate(u,v);pigment(trim,.47);const r=.02+random()**2*.104;ring(r,r,.016);dot(-r*.32,-r*.45,.014);x.restore();
            }
            x.restore();
          }
          x.translate(2.29,0);x.scale(.66,.78);pigment('#062e40',.75);dot(0,0,.94);
          pigment(trim,.69);ring(.95,.95,.036);ring(.71,.71,.012);
          for(let j=0;j<48;j++){
            x.rotate(tau/48);line([[0,-.89],[0,j%3?-.84:-.76]],.022);
          }
          for(let j=0;j<8;j++){
            x.rotate(tau/8);const l=j%2?1.18:.61;
            pigment(trim,.86);fill([[0,0],[.13,-.14],[0,-l]]);
            pigment('#399eaf',.81);fill([[0,0],[-.13,-.14],[0,-l]]);
          }
          pigment(trim,.94);dot(0,0,.092);break;
        }
        case 'volcanic': {
          // Basalt shards divided by hot, branching faults.
          for(let j=0;j<17;j++){
            const u=2.67+random()*2.87,v=random()*3.7-1.86;
            pigment(j%2?'#100e19':'#81402f',.42);fill([[u-.57,v+.3],[u,v-.66],[u+.27,v+.21],[u,v+.57]]);
          }
          for(const k of [-1,1]){
            const fork=[[1.75,k*.93],[1.48,k*1.11],[1.57,k*1.35],[1.18,k*1.61],[1.23,k*1.69],[.74,k*1.94]];
            for(const [w,col,alpha] of [[.12,'#fb3f06',.18],[.029,'#ff9843',.83]]){
              pigment(col,alpha);line(fork,w);line([[1.57,k*1.35],[1.86,k*1.58],[1.9,k*2.02]],w*.56);
            }
            for(let i=0;i<27;i++){
              const u=.8+random()*2.76,v=k*(.84+random()*1.3);
              pigment('#ff9f3b',random()*.75);gem(u,v,.012+random()*.036);
            }
            const crack=[[.02,k*.64],[.42,k*.77],[.55,k*.66],[.76,k*.73],[1.32,k*.63],[1.75,k*.93],[2.26,k*.65],[2.55,k*.18],
              [3.07,k*.49],[3.53,k*.33],[4.22,k*1.22],[5.46,k*.8]];
            for(const pts of [crack,[[2.26,k*.65],[2.78,k*1.32],[3.23,k*1.17],[3.57,k*1.85],[4.61,k*2.02]]]){
              for(const [w,col,opacity] of [[.3,'#b62110',.12],[.14,'#ec3518',.31],[.06,'#ff650e',.77],[.017,'#ffdf88',.95]]){
                pigment(col,opacity);line(pts,w);
              }
            }
          }
          halo(2.64,0,1.15,'#ff4507',.57);
          pigment('#ffae57',.96);gem(2.65,0,.72);
          pigment('#321423',.91);gem(2.65,0,.63);
          x.translate(2.65,0);pigment(light,.91);motif();break;
        }
        case 'christmas': {
          // Woven tartan ribbon, fir boughs and clusters of red holly berries.
          for(const k of [-1,1]){
            const v=k*.97;
            pigment('#991f27',.72);line([[0,v],[5.94,v]],.41);
            for(let j=0;j<29;j++){
              const u=.11+j*.2; pigment(j%2?'#191a16':trim,j%2?.44:.68);
              line([[u,v-.2],[u,v+.2]],j%2?.091:.018);
            }
            pigment(trim,.66);
            for(const d of [-.21,-.15,.15,.21])line([[0,v+d],[5.94,v+d]],.019);
            for(let j=0;j<6;j++){
              const u=1.28+j*.68;
              x.save();x.translate(u,k*1.52);x.scale(.42,.42);motif();x.restore();
            }
          }
          for(let j=-2;j<=2;j++){
            x.save();x.translate(2.07,0);x.rotate(j*.51);
            for(let i=0;i<20;i++){
              const u=.06+i*.06;
              pigment(i%2?'#79a76d':'#41815c',.92);
              line([[u+.34,-.19],[u,0],[u+.34,.19]],.041);
            }
            x.restore();
          }
          for(const [u,v] of [[2.15,.05],[2.41,-.17],[2.52,.12]]){
            pigment('#c82e35',.97);dot(u,v,.173);pigment('#ffe6be',.86);dot(u-.05,v-.07,.041);
          }
          break;
        }
        case 'skyship': {
          // Engraved cloud banks, a dotted flight course and a small airship
          // under way, with a compass rose at the end of each flank.
          for(const k of [-1,1]){
            pigment(trim,.5);x.lineWidth=.024;
            for(let j=0;j<5;j++){
              const u=.75+j*1.08,v=k*(1.12+.1*Math.sin(j*1.7));
              x.beginPath();
              for(let b=-1;b<=1;b++){const r=.15+.05*(b===0);x.moveTo(u+b*.24+r,v);x.arc(u+b*.24,v,r,0,Math.PI,true);}
              x.stroke();
            }
            pigment(light,.55);x.setLineDash([.06,.09]);line([[.3,k*.6],[2.1,k*.45],[3.3,k*.62],[5.5,k*.5]],.026);x.setLineDash([]);
          }
          x.save();x.translate(2.7,0);
          pigment(trim,.78);x.beginPath();x.ellipse(0,-.08,.98,.33,0,0,tau);x.fill();
          pigment('#2b1d14',.55);for(let j=-3;j<=3;j++)line([[j*.24,-.36+Math.abs(j)*.03],[j*.24,.2-Math.abs(j)*.03]],.014);
          pigment(trim,.78);line([[-.38,.22],[-.3,.4],[.3,.4],[.38,.22]],.03);fill([[-.3,.4],[.3,.4],[.26,.52],[-.26,.52]]);
          for(const k of [-1,1]){line([[k*.55,.18],[k*.75,.36]],.025);x.save();x.translate(k*.79,.39);x.rotate(.5);x.scale(1,.25);dot(0,0,.16);x.restore();}
          x.restore();
          x.save();x.translate(4.75,0);x.scale(1.35,1.35);pigment(light,.82);motif();x.restore();
          break;
        }
        case 'manor': {
          // Engraved gothic tracery, a candle in a holder, bats under a
          // crescent moon and a raven perched on a skull at the end.
          pigment(trim,.55);x.lineWidth=.022;
          for(let j=0;j<4;j++){
            const u=.9+j*.95;
            x.beginPath();x.moveTo(u-.32,.55);x.lineTo(u-.32,-.2);x.quadraticCurveTo(u-.3,-.52,u,-.68);x.quadraticCurveTo(u+.3,-.52,u+.32,-.2);x.lineTo(u+.32,.55);x.stroke();
            x.beginPath();x.arc(u,-.18,.14,0,tau);x.stroke();
          }
          pigment(light,.75);x.save();x.translate(2.35,.05);
          x.fillRect(-.07,-.3,.14,.5);fill([[-.22,.2],[.22,.2],[.15,.3],[-.15,.3]]);
          x.beginPath();x.moveTo(0,-.62);x.quadraticCurveTo(.1,-.42,0,-.34);x.quadraticCurveTo(-.1,-.42,0,-.62);x.fill();x.restore();
          pigment(trim,.8);x.beginPath();x.arc(3.4,-.35,.24,0,tau);x.fill();pigment('#000',.0);
          x.save();x.globalCompositeOperation='destination-out';x.globalAlpha=1;x.beginPath();x.arc(3.49,-.4,.22,0,tau);x.fill();x.restore();
          pigment(trim,.75);
          for(const [u,v,k] of [[3.0,.25,.8],[3.65,.15,.6],[3.35,.45,.5]]){
            x.save();x.translate(u,v);x.scale(k,k);
            x.beginPath();x.moveTo(0,0);x.quadraticCurveTo(-.12,-.12,-.3,-.05);x.quadraticCurveTo(-.22,0,-.24,.06);x.quadraticCurveTo(-.12,.0,0,.06);
            x.quadraticCurveTo(.12,0,.24,.06);x.quadraticCurveTo(.22,0,.3,-.05);x.quadraticCurveTo(.12,-.12,0,0);x.fill();x.restore();
          }
          x.save();x.translate(4.75,0);x.scale(1.3,1.3);pigment(trim,.82);motif();x.restore();
          break;
        }
      }
      x.restore();
    }
    if(world==='orbital'){
      // Fade the instrument ticks and orbits before the lettering, including
      // long custom casino names and the close view during a hand.
      const knockout=x.createLinearGradient(-1.94,0,1.94,0);
      knockout.addColorStop(0,'transparent');knockout.addColorStop(.063,'black');
      knockout.addColorStop(.937,'black');knockout.addColorStop(1,'transparent');
      x.globalCompositeOperation='destination-out';pigment(knockout,1);
      x.fillRect(-1.94,-.35,3.88,.8);
    }
    x.restore();
    x.restore();dye.needsUpdate=true;
  }
  // One clock for the current room. Ambient-only frames never read the DOM,
  // resync cards, or compete with the full-rate input/dealing paint queue.
  const roomTime={value:0},roomKind={value:-1},motions=[];
  let motionTimer=0,motionFrame=0,lastMotion=0,motionPreference;
  // Battery: the room moves at full pace while someone is playing, slows
  // after a quiet spell and holds still once the table has been left idle.
  // Any touch, key or game step wakes it again.
  const ambientPace={slow:45000,pause:180000},ambientInputs=['pointerdown','keydown','wheel'];
  let lastActivity=performance.now();
  function ambientWake(){
    const slept=performance.now()-lastActivity>ambientPace.pause;
    lastActivity=performance.now();
    if(slept&&!motionTimer&&!motionFrame&&roomActive())advanceRoom();
  }
  function stopMotion(){
    clearTimeout(motionTimer);cancelAnimationFrame(motionFrame);
    motionTimer=motionFrame=lastMotion=0;
  }
  function roomActive(){
    return mounted&&!disposed&&!hidden&&!document.hidden&&state.visible!==false&&
      !state.preview&&!motionPreference?.matches&&width&&height;
  }
  function motionChange(){stopMotion();requestPaint()}
  function advanceRoom(){
    if(!roomActive()){stopMotion();return}
    const now=performance.now();
    if(lastMotion)roomTime.value+=Math.min(.25,(now-lastMotion)/1000);
    lastMotion=now;
    for(const move of motions)move(roomTime.value);
    const idle=now-lastActivity;
    if(idle>ambientPace.pause){lastMotion=0;return}
    if(!motionTimer&&!motionFrame){
      motionTimer=setTimeout(()=>{
        motionTimer=0;
        motionFrame=requestAnimationFrame(()=>{
          motionFrame=0;
          if(!roomActive()){stopMotion();return}
          if(frame)return;
          try{advanceRoom();draw();frames++}
          catch(error){console.warn(error);fail()}
        });
      },softwareGL?180:idle>ambientPace.slow?1000/10-8:1000/24-8);
    }
  }
  const flowNoise=`
      float flowHash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1073,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float flowField(vec2 p){
        vec2 cell=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(flowHash(cell),flowHash(cell+vec2(1.,0.)),f.x),
                   mix(flowHash(cell+vec2(0.,1.)),flowHash(cell+1.),f.x),f.y);
      }
  `;
  function flowingLandscape(shader){
    shader.uniforms.roomTime=roomTime;shader.uniforms.roomKind=roomKind;
    shader.fragmentShader=`
      uniform float roomTime,roomKind,plateFade;
      uniform vec4 plateRect;
      ${flowNoise}
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      #ifdef USE_MAP
        // Work in original panorama coordinates before the rear seam blend.
        vec2 globeUv=plateRect.xy+vMapUv*plateRect.zw;
        vec2 p=vec2((globeUv.x-.5)*.9865+.5,1.-globeUv.y);
        vec2 rim=min(vMapUv,1.-vMapUv)/vec2(.07,.09);
        diffuseColor.a*=mix(1.,smoothstep(0.,1.,min(rim.x,rim.y)),plateFade);
        float t=roomTime;
        vec3 c=diffuseColor.rgb;
        if(roomKind==2. && p.x<.24){
          float drop=p.y-.285;
          float u=p.x-.105-.15*drop+.042*exp(-max(0.,drop)*21.);
          float mask=(1.-smoothstep(.048,.078,abs(u)))*smoothstep(.278,.33,p.y)*(1.-smoothstep(.54,.58,p.y));
          float water=smoothstep(.015,.14,c.b)*smoothstep(-.015,.025,c.b-c.r);
          // sqrt(distance) gives a fall time that accelerates down the cliff.
          float travel=32.*sqrt(max(.004,drop+.019))-6.8*t;
          vec2 sheet=vec2(487.*u,travel);
          float ribbons=flowField(sheet)+.57*flowField(sheet*vec2(2.7,2.1))+.26*flowField(sheet*4.3);
          float foam=1.-smoothstep(.01,.076,length((p-vec2(.151,.555))*vec2(1.,2.6)));
          float mist=flowField(p*vec2(129.,148.)+vec2(-.6,1.8)*t);
          float billow=flowField(p*vec2(62.,94.)+vec2(-.44,.88)*t+mist);
          diffuseColor.rgb=mix(c,vec3(.56,.67,.73),.36*foam*billow*billow);
          diffuseColor.rgb+=water*(mask*vec3(.23,.26,.28)*(ribbons-.69)+foam*vec3(.14,.17,.19)*mist);
        }else if(roomKind==3.){
          float glints=sin(148.*p.x+14.*p.y+t+sin(p.y*56.+t))*sin(p.y*84.-1.4*t+sin(86.*p.x));
          diffuseColor.rgb*=1.+.085*glints+.075*sin(58.*p.x+9.*p.y+.85*t);
        }else if(roomKind==6.){
          // Skyship: the cloud sea below the horizon drifts and its gold
          // tops catch the light; the sky above stays still.
          float sea=smoothstep(.5,.62,p.y);
          float drift=flowField(p*vec2(70.,46.)+vec2(.035*t,.012*t));
          float glow=smoothstep(.45,.9,c.r)*smoothstep(.05,.3,c.r-c.b);
          diffuseColor.rgb*=1.+sea*(.07*(drift-.5)+.06*glow*sin(4.*drift*6.2832+.6*t));
        }else if(roomKind==4.){
          float hot=smoothstep(.14,.61,c.r-c.b)*smoothstep(.21,.57,p.y);
          float cooled=flowField(p*vec2(190.,78.)-vec2(0.,1.6*t));
          float flow=2.*flowField(p*vec2(460.,177.)-vec2(0.,3.63*t)+cooled)-1.;
          diffuseColor.rgb+=hot*vec3(.25,.12,.018)*(.12+.62*flow+.8*cooled);
        }
      #endif
    `);
  }
  // Each point follows its own wind/current, fading through the wrap.
  function drift(geometry,kind,color,size){
    const mat=keep(new THREE.PointsMaterial({size,color,transparent:true,depthWrite:false,toneMapped:false}));
    if(kind==='spark'||kind==='firefly')emits(mat);
    mat.customProgramCacheKey=()=> 'drift-'+kind;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.roomTime=roomTime;
      const snow=kind==='snow',spark=kind==='spark',bug=kind==='firefly';
      shader.vertexShader='uniform float roomTime; varying float lightness;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        // Phase and speed must be independent, or the particles bunch
        // together once per cycle. +Y is up in every room.
        float seed=fract(sin(position.x*34.3+position.z*17.)*153.13);
        float phase=fract(dot(position,vec3(2.43,5.17,1.79)));
        float t=roomTime*(.74+seed*.53);
        float h=fract(phase+t*${snow?'.048':spark?'.27':'.084'});
        transformed.x+=${snow?'.36*sin(.56*roomTime)+.22*sin(.97*t+phase*6.28)':'.35*sin(t*.95+phase*6.28)+.16*sin(t*1.3)'};
        transformed.z+=.21*cos(phase*6.28+t*.83);
        ${snow?'transformed.y=19.6-25.*h;':spark?'transformed.y+=4.5*h;':bug?'transformed.y+=.52*sin(phase*6.28+t*1.4);':'transformed.y+=8.*h-2.;'}
        lightness=${bug?'.22+.78*pow(.5+.5*sin(3.*t+seed*103.),3.)':'smoothstep(0.,.13,h)*(1.-smoothstep(.69,1.,h))'};
      `);
      if(snow)shader.vertexShader=shader.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = size*(.72+.66*seed);');
      shader.fragmentShader='varying float lightness;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float radius=length(gl_PointCoord-.5);
        diffuseColor.a*=lightness*${kind==='bubble'?'(.25+.6*smoothstep(.18,.35,radius))':'1.'}*(1.-smoothstep(.29,.5,radius));
        #include <opaque_fragment>
      `);
    };
    const cloud=new THREE.Points(geometry,mat);cloud.frustumCulled=false;scenery.add(cloud);
  }
  function swimmingSchool(){
    // A continuous spindle body narrows to the tail joint, then fans out.
    // Bend the spine toward the tail while the eyes stay on the rigid head.
    const vertices=[],colors=[],indices=[],sides=12;
    const rings=[[-.63,.02,.018],[-.53,.136,.076],[-.32,.213,.122],[0,.208,.11],[.26,.141,.073],[.48,.04,.022],[.71,.212,.012]];
    for(const [i,[x,h,d]] of rings.entries()){
      for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides,y=Math.cos(a),z=Math.sin(a),k=i*sides+j,b=i*sides+(j+1)%sides;
        vertices.push(x+(i===6?Math.abs(y)*.09:0),h*y,d*z);
        const tint=new THREE.Color(i===6?'#efa75a':i===1&&Math.abs(y-.5)<.1?'#051929':y<-.1?'#aedfe0':i===2||i===4?'#1d5364':'#4babc3');
        colors.push(tint.r,tint.g,tint.b);
        if(i)indices.push(k-sides,b-sides,k,b-sides,b,k);
      }
    }
    // Dorsal, pelvic and paired pectoral fins flex with the same spine.
    function fin(a,b,c){
      const k=vertices.length/3;
      vertices.push(...a,...b,...c);indices.push(k,k+1,k+2);
      colors.push(.045,.19,.26,.17,.36,.43,.43,.55,.49);
    }
    fin([-.32,.17,0],[.27,.1,0],[.04,.327,0]);
    fin([-.12,-.17,0],[.22,-.11,0],[.2,-.27,0]);
    for(const d of [-1,1])fin([-.34,.05,d*.11],[-.19,-.06,d*.1],[.08,-.08,d*.23]);
    const geo=keep(new THREE.BufferGeometry());
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);
    const mat=keep(new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}));
    mat.onBeforeCompile=shader=>{
      shader.uniforms.roomTime=roomTime;
      shader.vertexShader='uniform float roomTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float bend=max(position.x+.26,0.);
        float id=float(gl_InstanceID);
        float swimRate=7.3+.85*sin(id*2.37);
        float kick=swimRate*roomTime+.75*sin(1.57*roomTime+id)-4.6*position.x+id*1.7;
        float sweep=.21*bend*sin(kick);
        transformed.z+=bend*sweep;
        transformed.x-=bend*sweep*sweep*.5;
        float light=.84+.18*sin(instanceMatrix[3].x*1.3+roomTime*1.1+position.x*3.);
        vColor*=mix(vec3(.67,.88,1.),vec3(1.,.93,.72),.5+.5*sin(id*37.))*light;
        vColor+=vec3(.25,.43,.49)*pow(max(0.,sin(kick*.5+id)+position.y-.18),9.)*.32;
      `);
    };
    const school=keep(new THREE.InstancedMesh(geo,mat,30)),pose=new THREE.Object3D();
    school.frustumCulled=false;scenery.add(school);
    function swim(t){
      for(let i=0;i<school.count;i++){
        const j=i%10,group=Math.floor(i/10),dir=group===1?-1:1;
        const a=group*2.1+dir*(.064*t+(j%5-2)*.106+.024*Math.sin(t*.75+i));
        const r=15.6+1.33*Math.sin(i*7)+.54*Math.sin(.56*t+i);
        pose.position.set(-r*Math.sin(a),-.56+1.24*Math.sin(i*4.4)+.46*Math.sin(t*.82+i)+group*.75,-r*Math.cos(a));
        // The nose is local -X. Orient it along the tangent of the actual
        // path, including depth changes and the counter-swimming school.
        const tangent=r*dir*(.064+.018*Math.cos(t*.75+i));
        const radial=.54*.56*Math.cos(.56*t+i),rise=.46*.82*Math.cos(t*.82+i);
        const heading=a+Math.atan2(-radial,tangent);
        pose.rotation.set(.09*Math.sin(i+t),heading,-Math.atan2(rise,Math.hypot(tangent,radial)),'YXZ');
        pose.scale.setScalar(.69+.21*Math.cos(i*17));pose.updateMatrix();school.setMatrixAt(i,pose.matrix);
      }
      school.instanceMatrix.needsUpdate=true;
    }
    swim(0);motions.push(swim);
  }
  function reefRay(){
    // Build both skins of a swept pectoral disc. Span runs along local Z,
    // with the nose at -X, like the schooling fish. Tips lag the shoulders.
    const positions=[],colors=[],faces=[],span=48,chord=22;
    for(const side of [1,-1]){
      const start=positions.length/3;
      for(let i=0;i<=span;i++){
        const z=i*2/span-1,r=Math.abs(z);
        const front=-1.08+.97*r**1.7-.09*Math.exp(-((r-.28)**2)/.018);
        const back=1.32-1.72*r+.42*r**3;
        for(let j=0;j<=chord;j++){
          const f=j/chord,x=front+(back-front)*f;
          const thick=(.095*(1-r)+.245*Math.exp(-r*r*19))*Math.sin(Math.PI*f)**.62;
          positions.push(x,side*thick-.11*f*r,2.58*z);
          const shoulder=Math.exp(-(((r-.255-.13*f)/.087)**2+((f-.235)/.18)**2));
          const tint=side>0?new THREE.Color('#11364b').lerp(new THREE.Color('#a6d4d8'),shoulder):
            new THREE.Color('#86babe').lerp(new THREE.Color('#274f66'),r**3);
          colors.push(tint.r,tint.g,tint.b);
          const k=start+i*(chord+1)+j,b=k+chord+1;
          if(i<span&&j<chord)faces.push(k,b,k+1,b,b+1,k+1);
        }
      }
    }
    // Paired rolled feeding fins, eyes, dorsal fin and a tapered whip tail.
    function tube(points,tint){
      const color=new THREE.Color(tint),start=positions.length/3;
      points.forEach(([x,y,z,h,w],i)=>{
        for(let j=0;j<10;j++){
          const a=j*Math.PI/5,k=start+i*10+j,b=start+i*10+(j+1)%10;
          positions.push(x,y+h*Math.sin(a),z+w*Math.cos(a));colors.push(color.r,color.g,color.b);
          if(i)faces.push(k-10,b-10,k,b-10,b,k);
        }
      });
    }
    for(const s of [-1,1]){
      tube([[-1.53,.06,s*.37,0,0],[-1.31,-.026,s*.46,.08,.073],[-1.04,0,s*.5,.124,.12],[-.69,0,s*.47,.08,.11]],'#20465a');
      tube([[-1.115,.06,s*.63,0,0],[-1,.068,s*.63,.069,.074],[-.85,.064,s*.63,0,0]],'#071e2a');
    }
    tube([[.52,.1,0,.06,.073],[.96,.17,0,.173,.043],[1.11,.06,0,0,0]],'#183549');
    tube(Array.from({length:23},(_,i)=>[1.02+i*.117,.016,0,.042*(1-i/22),.042*(1-i/22)]),'#153242');
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(faces);
    const mat=keep(new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}));
    mat.onBeforeCompile=shader=>{
      shader.uniforms.roomTime=roomTime;
      shader.vertexShader='uniform float roomTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float span=abs(position.z)/2.58;
        float wing=max(0.,span-.17);
        float beat=roomTime*1.86+.18*sin(.62*roomTime)-span*1.88-.78*position.x;
        float angle=.77*sin(beat)*wing;
        transformed.y+=2.58*wing*sin(angle);
        transformed.z*=1.-wing*(1.-cos(angle));
        float tail=max(0.,position.x-1.14);
        transformed.z+=.046*tail*tail*sin(1.47*roomTime-1.9*tail);
        transformed.y+=.027*tail*tail*sin(1.18*roomTime-1.25*tail);
        vColor*=.89+.15*sin(7.*position.x+4.*position.z+1.6*roomTime)+.12*cos(beat);
      `);
    };
    const ray=mesh(geo,mat,scenery);ray.frustumCulled=false;
    function glide(t){
      const a=.27-.076*t,bank=.17+.15*Math.sin(.51*t);
      ray.position.set(-19.9*Math.sin(a),-3.12+.43*Math.sin(.51*t)+.095*Math.cos(1.86*t),-19.9*Math.cos(a));
      ray.rotation.set(bank,a+Math.PI,-.14*Math.cos(.51*t),'YXZ');
    }
    glide(0);motions.push(glide);
  }
  function meteors(){
    const mat=keep(new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{fade:{value:0}},
      vertexShader:`
        varying vec2 v;
        void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader:`
        varying vec2 v;
        uniform float fade;
        void main(){
          float d=abs(v.y-.5);
          float head=length((v-vec2(.93,.5))*vec2(5.,1.));
          float tail=pow(v.x,1.5)*(1.-smoothstep(.92,.96,v.x));
          float light=tail*(exp(-d*24.)+.22*exp(-d*9.))+1.6*exp(-head*10.);
          gl_FragColor=vec4(vec3(.69,.9,1.)*light,fade);
        }
      `
    }));
    const streak=mesh(new THREE.PlaneGeometry(1,1),mat,scenery);
    streak.visible=false;streak.rotation.z=-.32;
    motions.push(t=>{
      const cycle=(t+.2)/6.7,f=(cycle%1)*5;
      streak.visible=f<1;
      if(!streak.visible)return;
      const offset=[0,-6,4,1][Math.floor(cycle)%4];
      // Keep the luminous head at UV .93 moving at constant speed as
      // the tail grows behind it and burns away.
      const length=5.8*Math.sin(Math.PI*f),tail=.43*length;
      streak.position.set(-7.7+f*17+offset-tail*Math.cos(.32),-2.18-(17*f)*Math.tan(.32)+tail*Math.sin(.32),-23);
      streak.scale.set(length,1.08,1);
      mat.uniforms.fade.value=Math.min(1,f*5,(1-f)*4);
    });
  }
  function barCandles(){
    const holder=keep(new THREE.CylinderGeometry(.23,.2,.34,16)),wick=keep(new THREE.LatheGeometry(
      [[0,-1],[.78,-.78],[1,-.35],[.57,.34],[0,1.36]].map(([x,y])=>new THREE.Vector2(x,y)),12));
    const amber=keep(new THREE.MeshBasicMaterial({color:'#c47b38'})),gold=emits(keep(new THREE.MeshBasicMaterial({color:'#fff3bb',toneMapped:false})),1.2);
    const places=[-5.5,-2.1,2.1,5.5];
    glowBatch(scenery,places.map(x=>[x,1.6,-15.89,1.33,1.55]));
    for(const x of places){
      mesh(holder,amber,scenery).position.set(x,1.31,-16);
      const flame=mesh(wick,gold,scenery);
      function flicker(t){
        const h=.128+.024*Math.sin(t*7+x*5+Math.sin(3*t+x))+.016*Math.sin(t*13+x);
        flame.position.set(x-h*Math.sin(.23*Math.sin(6*t+x)),1.48+h,-16);
        flame.scale.set(.069,h,.069);flame.rotation.z=.23*Math.sin(t*6+x);
      }
      flicker(0);motions.push(flicker);
    }
  }
  // The panorama globe and its sharp front plate share one shader. rect maps
  // the mesh's own UVs back to the full panorama, so animated water, glints
  // and lava stay registered across both.
  // 1 while the reflection probe captures the panorama with a plain cube camera.
  const backdropProbe={value:0};
  function backdropShader(rect,fade){
    return shader=>{
      shader.uniforms.plateRect={value:new THREE.Vector4(...rect)};shader.uniforms.plateFade={value:fade};
      shader.uniforms.backdropProbe=backdropProbe;
      flowingLandscape(shader);
      // Bright warm parts of the painted backdrop (lava, sunset, fire) join
      // the bloom mask; see emits(). The sharp front plate keeps the mask
      // of the globe beneath it (its alpha blends by MAX).
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        #include <opaque_fragment>
        if(plateFade<.5)gl_FragColor.a=1.+.9*smoothstep(.5,.95,gl_FragColor.r)*smoothstep(.12,.45,gl_FragColor.r-gl_FragColor.b);
      `);
      shader.vertexShader='uniform float backdropProbe;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        if(backdropProbe < .5){
        float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
        // On a wide table the camera looks down toward the chips. Keep
        // the far horizon in the small strip of sky above the back rail.
        float wide = smoothstep(0.58, 1.55, aspect);
        gl_Position.xy *= mix(0.34, 0.56, wide);
        gl_Position.y -= wide * 0.42 * gl_Position.w;
        }
      `);
    };
  }
  function makeWorld(){
    // One equirectangular image around the camera. Face its centre toward
    // the dealer (-Z), with increasing longitude to the player's right.
    globe=mesh(new THREE.SphereGeometry(61,96,48),keep(new THREE.MeshBasicMaterial({side:THREE.BackSide,depthWrite:false,fog:false,toneMapped:false})));
    globe.scale.x=-1;globe.rotation.y=-Math.PI/2;globe.renderOrder=-30;emits(globe.material,0);
    globe.visible=false;
    // A narrow phone would see only ~22 degrees of the distant landscape.
    // Widen its perspective uniformly, leaving the play camera, foreground
    // geometry and the panorama's one-to-one orbital angles untouched.
    globe.material.onBeforeCompile=backdropShader([0,0,1,1],0);
    // A sharper copy of the part of the panorama in front of the seat. Each
    // world's base image has about 5 pixels per degree, so the backdrop
    // behind the dealer looked soft or blocky. This partial sphere sits just
    // inside the globe on the same directions and fades out at its edges.
    frontPlate=mesh(new THREE.SphereGeometry(60.8,72,48,PLATE.u0*2*Math.PI,PLATE.du*2*Math.PI,PLATE.t0*Math.PI,(PLATE.t1-PLATE.t0)*Math.PI),
      keep(new THREE.MeshBasicMaterial({side:THREE.BackSide,depthWrite:false,fog:false,toneMapped:false})),globe);
    // Drawn in the opaque pass straight after the globe, like the globe
    // itself: as a transparent object it would be depth-tested over scenery
    // farther than its radius (the Skyship bow and clouds).
    frontPlate.renderOrder=-29;frontPlate.visible=false;
    Object.assign(frontPlate.material,{blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
      blendEquationAlpha:THREE.MaxEquation});
    frontPlate.material.onBeforeCompile=backdropShader([PLATE.u0,1-PLATE.t1,PLATE.du,PLATE.t1-PLATE.t0],1);

    facade=new THREE.Group();scene.add(facade);
    // Keep the gold stamp fixed to the felt as the camera moves.
    const [stamp]=canvas(1024,256);
    const ink=texture(stamp);
    brand=mesh(new THREE.PlaneGeometry(4.4,1.1),keep(new THREE.MeshBasicMaterial({map:ink,depthWrite:false,transparent:true,opacity:.73})),facade);
    brand.rotation.x=-Math.PI/2;brand.position.set(0,.059,-.19);

  }
  function releasePanorama(){
    if(!panorama)return;
    panorama.onload=panorama.onerror=null;
    if(!panorama.complete)panorama.removeAttribute('src');
    panorama=null;
    const mat=globe.material;
    if(mat.map){resources.delete(mat.map);mat.map.dispose();mat.map=null}
    globe.visible=false;
    const sharp=frontPlate.material;
    if(sharp.map){resources.delete(sharp.map);sharp.map.dispose();sharp.map=null}
    frontPlate.visible=false;delete host.dataset.backdrop;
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
      globe.material.map=map;globe.material.needsUpdate=true;globe.visible=true;frontPlate.visible=!!frontPlate.material.map;
      casinoProbeDirty=true;
      host.dataset.panorama=world;
      requestPaint();
    };
    // Grove, Ocean and Volcanic have a 2x panorama (img/worlds/<world>-hd.webp)
    // so the sides and back stay sharp too; the original is the fallback.
    const hd=['grove','abyss','volcanic','skyship'].includes(world),original=new URL('img/worlds/'+world+'.png',scriptURL).href;
    image.onerror=()=>{
      if(image!==panorama)return;
      if(image.src!==original){image.src=original;return;}
      host.dataset.panorama='error';
    };
    image.src=hd?new URL('img/worlds/'+world+'-hd.webp',scriptURL).href:original;
    // The sharp front image is optional: the full panorama already covers
    // these directions, so a failed or late load only keeps the softer view.
    const front=new Image();front.decoding='async';
    front.onload=()=>{
      if(image!==panorama||disposed)return;
      const map=keep(new THREE.Texture(front));
      map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());map.needsUpdate=true;
      frontPlate.material.map=map;frontPlate.material.needsUpdate=true;frontPlate.visible=globe.visible;
      host.dataset.backdrop='sharp';casinoProbeDirty=true;
      requestPaint();
    };
    front.src=new URL('img/worlds/'+world+'-front.webp',scriptURL).href;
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
      const url=new URL('img/materials/'+name+'_'+suffix+'_1k.'+(finish.ext||'jpg'),scriptURL);
      const layer=keep(loader.load(url.href,t=>{
        if(room!==scenery||disposed||!resources.has(t))return;
        if(--pending)return;
        Object.assign(mat,maps);
        mat.color.set(finish.color||(name==='stone_wall'?'#dfc6af':'#926a55'));
        mat.normalScale.setScalar(finish.normal??(name==='stone_wall'?.76:.46));
        mat.roughness=finish.roughness??.9;mat.bumpMap=null;mat.bumpScale=1;mat.needsUpdate=true;
        finish.onReady?.(mat);
        if(room===scenery)casinoProbeDirty=true;
        requestPaint();
      }));
      if(slot==='map')layer.colorSpace=THREE.SRGBColorSpace;
      layer.wrapS=layer.wrapT=THREE.RepeatWrapping;
      if(Array.isArray(repeat))layer.repeat.set(...repeat);else layer.repeat.setScalar(repeat);
      // Tube UVs run along the length; a quarter turn sets bark upright.
      if(finish.rotate){layer.center.set(.5,.5);layer.rotation=finish.rotate;}
      layer.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      maps[slot]=layer;
    }
  }
  function skyshipMaterials(){
    // Teak deck planks, dark oiled hull, brass fittings and a linen envelope.
    const teak=material({color:'#a8794f',roughness:.72}),hull=material({color:'#4a2e1f',roughness:.58});
    scanSurface(teak,'wood_planks',.62,{color:'#cdb299',normal:.75,roughness:.86,ext:'webp'});
    scanSurface(hull,'dark_wood',1,{color:'#9c7458',normal:.45,roughness:.55});
    const linen=keep(new THREE.TextureLoader().load(new URL('img/materials/table/rough_linen_grey_512.webp',scriptURL).href,()=>{casinoProbeDirty=true;requestPaint()}));
    linen.colorSpace=THREE.SRGBColorSpace;linen.wrapS=linen.wrapT=THREE.RepeatWrapping;linen.repeat.set(36,18);
    const canvas=material({color:'#f1e2c6',roughness:.93,map:linen});
    const brass=material({color:'#c99c58',roughness:.3,metalness:.9});
    return {teak,hull,canvas,brass};
  }
  function manorImage(path){
    const room=scenery,t=keep(new THREE.TextureLoader().load(new URL(path,scriptURL).href,()=>{
      if(room===scenery&&!disposed){casinoProbeDirty=true;requestPaint();}
    }));
    t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  function manorMaterials(){
    // Scanned mahogany and stone; the velvet is the table's own scan, dyed oxblood.
    const mahogany=material({color:'#5a2414',roughness:.48}),darkWood=material({color:'#2c140b',roughness:.55});
    scanSurface(mahogany,'dark_wood',1.4,{color:'#a05a3c',normal:.45,roughness:.5});
    scanSurface(darkWood,'dark_wood',1,{color:'#5e3424',normal:.4,roughness:.6});
    const stone=material({color:'#7f796f',roughness:.8});
    scanSurface(stone,'stone_wall',1.6,{color:'#9a9284',normal:.7,roughness:.92});
    const nap=keep(new THREE.TextureLoader().load(new URL('img/materials/table/velour_velvet_grey_512.webp',scriptURL).href,()=>requestPaint()));
    nap.colorSpace=THREE.SRGBColorSpace;nap.wrapS=nap.wrapT=THREE.RepeatWrapping;nap.repeat.set(3,6);
    const velvet=keep(new THREE.MeshPhysicalMaterial({color:'#6a1220',roughness:.9,map:nap,sheen:1,sheenRoughness:.45,sheenColor:new THREE.Color('#d0607a')}));
    return {mahogany,darkWood,stone,velvet};
  }
  function casinoMaterials(){
    // Scanned albedo, surface normals and roughness remain separate. A
    // metre-scale projection keeps grain from stretching with the joinery.
    const walnut=keep(new THREE.MeshPhysicalMaterial({color:'#5f4937',roughness:.63,
      clearcoat:.18,clearcoatRoughness:.48,map:woodTexture}));
    const walnutFluted=keep(walnut.clone()),walnutVertical=keep(walnut.clone());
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
    const projectSurface=(mat,scale,vertical=false)=>{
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
          ${vertical?'roomUV=roomUV.yx;':''}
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
      mat.customProgramCacheKey=()=>`casino-surface-${scale}-${vertical}`;
    };
    projectSurface(walnut,10);projectSurface(walnutVertical,10,true);projectSurface(stone,10.5);
    scanSurface(walnut,'dark_wood',1,{color:'#d2bc9f',normal:.12,roughness:.8,onReady:mat=>{
      for(const joinery of [walnutFluted,walnutVertical]){
        joinery.map=mat.map;joinery.normalMap=mat.normalMap;joinery.roughnessMap=mat.roughnessMap;
        joinery.color.copy(mat.color);joinery.normalScale.setScalar(.09);joinery.roughness=.85;joinery.needsUpdate=true;
      }
    }});
    scanSurface(stone,'marble_01',1,{color:'#e5decd',normal:.18,roughness:.8});
    // Countertops are continuous slabs. The architectural scan includes
    // grout lines, so it stays on the room's stonework instead of the bar.
    const slab=keep(new THREE.MeshPhysicalMaterial({color:'#d3cabb',map:stoneTexture,
      roughness:.48,clearcoat:.16,clearcoatRoughness:.44}));
    projectSurface(slab,8);
    // Only the view beyond the modeled glazing is an image. Its texture is
    // owned by this room, and a late load cannot revive a disposed world.
    const room=scenery,sky=keep(new THREE.MeshBasicMaterial({color:'#101b29',
      side:THREE.BackSide,fog:false,toneMapped:false}));
    sky.onBeforeCompile=shader=>{
      shader.uniforms.roomTime=roomTime;
      shader.fragmentShader='uniform float roomTime;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        #ifdef USE_MAP
          vec2 cell=floor(vMapUv*vec2(230.,94.));
          float phase=dot(cell,vec2(73.33,13.49));
          float windowLight=smoothstep(.15,.62,diffuseColor.r)*step(vMapUv.y,.66);
          diffuseColor.rgb*=1.+windowLight*.34*sin(.75*roomTime+phase);
          float flight=fract(vMapUv.x-roomTime*.005);
          vec2 delta=vec2(fract(3.*flight)-.5,vMapUv.y-.695-.024*sin(vMapUv.x*18.85));
          float beacon=exp(-length(delta*vec2(450.,270.)));
          diffuseColor.rgb+=beacon*vec3(1.,.53,.29)*(.65+.65*pow(.5+.5*cos(roomTime*5.),10.));
        #endif
      `);
    };
    const city=keep(new THREE.TextureLoader().load(new URL('img/worlds/casino-exterior-v3.webp',scriptURL).href,t=>{
      if(room!==scenery||disposed||!resources.has(t))return;
      sky.map=t;sky.color.set('#c5ccd6');sky.needsUpdate=true;casinoProbeDirty=true;requestPaint();
    }));
    city.colorSpace=THREE.SRGBColorSpace;city.wrapS=THREE.RepeatWrapping;
    city.offset.x=.5; // The photographic join sits behind the solid back-bar wall.
    city.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const textile=fabric('velvet'),hide=fabric('leather');
    const backBar=casinoBackBar(room);
    return {walnut,walnutFluted,walnutVertical,stone,slab,sky,backBar,
      plaster:material({color:'#c3b8a5',roughness:.96}),
      velvet:keep(new THREE.MeshPhysicalMaterial({color:'#4a5c4c',map:textile,bumpMap:textile,bumpScale:.012,
        roughness:.94,sheen:.42,sheenRoughness:.8,sheenColor:'#a3ac93'})),
      upholstery:keep(new THREE.MeshPhysicalMaterial({color:'#987a61',map:hide,bumpMap:hide,bumpScale:.012,
        roughness:.75,clearcoat:.07,clearcoatRoughness:.7})),
      brass:material({color:'#b8a17a',metalness:.82,roughness:.39}),
      glass:keep(new THREE.MeshPhysicalMaterial({color:'#91a3ad',metalness:.05,roughness:.17,
        transparent:true,opacity:.09,depthWrite:false,clearcoat:.6,clearcoatRoughness:.16}))};
  }
  // The Grand Casino back bar is a photographic elevation (GPT Image 2.6,
  // see img/worlds/casino-bar-sources.json). The image is already lit, so it
  // uses an unlit material; the shader adds what a still cannot: highlights
  // in the cut glass that catch the light as the view moves, and the bar
  // candles' flicker on the glassware nearest the counter.
  function casinoBackBar(room){
    const material=keep(new THREE.MeshBasicMaterial({color:'#e2dbd2'}));
    material.onBeforeCompile=shader=>{
      shader.uniforms.roomTime=roomTime;
      shader.vertexShader='varying vec3 vBarWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vBarWorld=(modelMatrix*vec4(transformed,1.)).xyz;
      `);
      shader.fragmentShader='uniform float roomTime;\nvarying vec3 vBarWorld;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        {
          vec3 base=diffuseColor.rgb;
          float lum=dot(base,vec3(.2126,.7152,.0722));
          // Glints: only the brightest specular pixels, each small cell with
          // its own phase, swept by time and by where the viewer sits.
          vec2 cell=floor(vMapUv*vec2(240.,180.));
          float phase=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
          vec3 toEye=normalize(cameraPosition-vBarWorld);
          float sweep=sin(roomTime*(.55+.5*phase)+phase*6.2832+toEye.x*9.+toEye.y*6.);
          float glint=smoothstep(.34,.8,lum)*pow(max(sweep,0.),14.);
          base+=base*glint*.85;
          // Candle flicker, matching the counter candles' flame heights.
          float flick=0.;
          for(int i=0;i<4;i++){
            float x=i==0?-5.5:i==1?-2.1:i==2?2.1:5.5;
            float t=roomTime;
            float h=.024*sin(t*7.+x*5.+sin(3.*t+x))+.016*sin(t*13.+x);
            vec2 d=vBarWorld.xy-vec2(x,1.5);
            flick+=exp(-dot(d,d)*.35)*(.55+h*9.);
          }
          base*=1.+flick*vec3(.22,.13,.05);
          diffuseColor.rgb=base;
        }
      `);
    };
    material.customProgramCacheKey=()=>'casino-back-bar-v1';
    const photo=keep(new THREE.TextureLoader().load(new URL('img/worlds/casino-back-bar-v1.webp',scriptURL).href,t=>{
      if(room!==scenery||disposed||!resources.has(t)||!casinoRoom)return;
      material.map=t;material.needsUpdate=true;casinoRoom.backBar?.show();
      casinoProbeDirty=true;requestPaint();
    }));
    photo.colorSpace=THREE.SRGBColorSpace;
    photo.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return material;
  }
  // A bartender occasionally walks the length of the back bar. The clip is
  // a Veo 3.1 shot of that same bar; the person was cut out (alpha packed
  // under the colour), scaled to true human size and placed behind the
  // counter, so only head and shoulders show above it. barTrack holds the
  // person's centre in the 960 px source frame for each of its 24 fps frames.
  function shadowBlot(){
    const [c,x]=canvas(64,128),g=x.createRadialGradient(32,60,4,32,60,60);
    g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.55,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');
    x.save();x.scale(1,1.9);x.fillStyle=g;x.fillRect(0,0,64,128);x.restore();
    return c;
  }
  let barVideoStop=null,barStaffInfo=null;
  const barTrack=[25,25,25,25,25,25,25,25,24,26,33,41,51,41,33,38,44,50,56,65,70,77,83,91,103,112,121,129,145,158,171,182,193,206,216,230,239,245,252,258,263,268,271,276,279,283,285,288,290,292,295,296,298,299,301,302,302,303,303,303,304,304,304,301,300,300,301,301,301,301,302,302,304,304,304,303,303,303,303,304,304,305,313,313,315,318,320,325,328,333,339,344,352,362,372,383,396,410,427,443,459,477,496,512,526,540,555,570,583,601,616,630,642,656,668,685,703,718,735,752,770,789,809,826,843,867,882,890,896,901,906,912,918,919,923,926,926,926,926,926,926,926,926,926,926,926,926,926,926,926,926];
  function barStaff(){
    const room=casinoRoom?.backBar;
    if(!room?.plane||typeof document==='undefined')return;
    const video=document.createElement('video');
    video.muted=true;video.defaultMuted=true;video.playsInline=true;video.loop=false;
    video.setAttribute('playsinline','');video.setAttribute('muted','');video.preload='auto';
    // The clip waits until the room has been on screen for a few seconds, so
    // it never competes with the pictures the table itself needs.
    let clipTimer=0;
    const loadClip=()=>{
      clipTimer=setTimeout(()=>{
        if(state.visible===false||!rendered||warming)return loadClip();
        video.src=new URL('img/worlds/casino-bartender-v1.mp4',scriptURL).href;
      },4000);
    };
    loadClip();
    const clip=keep(new THREE.VideoTexture(video));
    clip.colorSpace=THREE.NoColorSpace;clip.minFilter=clip.magFilter=THREE.LinearFilter;clip.generateMipmaps=false;
    const material=keep(new THREE.MeshBasicMaterial({map:clip,transparent:true,depthWrite:false,color:'#f2d9bd'}));
    material.onBeforeCompile=shader=>{
      shader.vertexShader='varying float vStaffX;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vStaffX=(modelMatrix*vec4(transformed,1.)).x;
      `);
      shader.fragmentShader='varying float vStaffX;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        vec3 staff=texture2D(map,vec2(vMapUv.x,.5+vMapUv.y*.5)).rgb;
        float cover=texture2D(map,vec2(vMapUv.x,vMapUv.y*.5)).g;
        cover*=1.-smoothstep(7.85,8.05,abs(vStaffX));
        diffuseColor=vec4(pow(staff,vec3(2.2))*diffuse,cover*opacity);
        if(diffuseColor.a<.01)discard;
      `);
    };
    material.customProgramCacheKey=()=>'casino-bartender-v1';
    // Source window 400x600 px of a 960x720 frame that spans the 16.12 wide
    // photograph; 0.48 brings a 1.8 m person to scale with the counter.
    const W=16.12,scale=.48,width=400/960*W*scale,height=600/720*W*.75*scale;
    const person=new THREE.Mesh(keep(new THREE.PlaneGeometry(width,height)),material);
    person.name='casino-bartender';person.visible=false;person.raycast=()=>{};person.renderOrder=2;
    room.photo.add(person);
    // He stands a hand's breadth in front of the shelves: a soft shadow on
    // the glass behind him keeps him in the room rather than on it.
    const shade=new THREE.Mesh(keep(new THREE.PlaneGeometry(width*.62,height*.92)),
      keep(new THREE.MeshBasicMaterial({map:texture(shadowBlot()),color:'#000',transparent:true,opacity:.34,depthWrite:false})));
    shade.name='casino-bartender-shadow';shade.raycast=()=>{};shade.renderOrder=1;person.add(shade);
    shade.position.set(-.15,-.1,-.85);
    let playing=false,nextAt=7,unlocked=false,held=false;
    const unlock=()=>{
      if(unlocked||!video.src)return;unlocked=true;
      video.play().then(()=>{if(!playing)video.pause()}).catch(()=>{unlocked=false});
    };
    window.addEventListener('pointerdown',unlock,{passive:true});
    // Not a GPU resource: context loss must not end the clip, only leaving
    // the world or the scene does.
    barVideoStop=()=>{
      clearTimeout(clipTimer);window.removeEventListener('pointerdown',unlock);playing=false;barVideoStop=barStaffInfo=null;
      video.pause();video.removeAttribute('src');video.load();
    };
    barStaffInfo=()=>({photo:room.photo.visible,playing,visible:person.visible,time:video.currentTime,
      ready:video.readyState,nextAt,x:person.position.x,
      // Inspection only: freeze the walk at a time in seconds.
      hold(seconds){held=true;playing=true;person.visible=true;video.pause();video.currentTime=seconds;
        video.addEventListener('seeked',()=>{place();clip.needsUpdate=true;requestPaint()},{once:true})}});
    function place(){
      const i=Math.max(0,Math.min(barTrack.length-1,Math.floor(video.currentTime*24)));
      person.position.set((barTrack[i]/960-.5)*W,.45+height*.5,-18.4);
    }
    motions.push(t=>{
      if(!room.photo.visible)return;
      if(held)return;
      if(playing){
        if(video.ended||video.currentTime>=video.duration-.05){
          playing=false;person.visible=false;nextAt=t+28+Math.random()*24;return;
        }
        if(video.paused)video.play().catch(()=>{});
        place();return;
      }
      // Only while someone is at the table: a slowed, idle room would
      // show the clip at ten frames a second.
      if(t<nextAt||performance.now()-lastActivity>ambientPace.slow||video.readyState<2)return;
      video.currentTime=0;place();
      video.play().then(()=>{playing=true;person.visible=true;requestPaint()})
        .catch(()=>{nextAt=t+20});
      nextAt=t+20;
    });
  }
  function worldLighting(index){
    const L=state.look||{},strength=Math.max(0,Math.min(100,Number.isFinite(+L.intensity)?+L.intensity:35))/100;
    // Sources agree with each setting: lounge pendants and windows, station
    // practicals, canopy, observatory, lava bounce, or hearth and winter sky.
    // Neutral front fill keeps printed denominations and card suits readable.
    const profiles=[
      {sky:'#d8dfe4',ground:'#65564a',ambient:1.02,key:'#ffe9d1',power:1.85,pos:[-4,12,3],rim:'#bacfe2',back:.68,fill:'#e5ddd0',front:.72,env:.76,exposure:1.02},
      {sky:'#d7e1ed',ground:'#28333f',ambient:.96,key:'#edf2f5',power:2.35,pos:[-5,11,2],rim:'#a4c5e2',back:.74,fill:'#d9e0e6',front:.74,env:.78,exposure:.96},
      {sky:'#dce4d7',ground:'#404333',ambient:1.08,key:'#ffe5bc',power:2.35,pos:[-7,13,-4],rim:'#b8cbbb',back:.72,fill:'#dde0d1',front:.8,env:.79,exposure:.98},
      {sky:'#c4dce5',ground:'#263d47',ambient:1.02,key:'#edf0e9',power:2.35,pos:[-4,12,1],rim:'#86baca',back:.8,fill:'#d9e5e5',front:.76,env:.76,exposure:.97},
      {sky:'#b6bdcf',ground:'#55403c',ambient:.96,key:'#ffe1c1',power:2.25,pos:[-5,11,2],rim:'#c99d86',back:.67,fill:'#d8d8dd',front:.74,env:.68,exposure:.97},
      {sky:'#cad6e1',ground:'#615044',ambient:1.04,key:'#ffe1bb',power:2.25,pos:[-6,11,2],rim:'#b2c8df',back:.74,fill:'#e2d9ca',front:.74,env:.73,exposure:.99},
      // Golden hour: the low sun stands off the starboard bow, the cloud
      // sea below bounces a cool lilac back up under the envelope.
      {sky:'#f3d6b6',ground:'#6d5a66',ambient:1.06,key:'#ffd09a',power:2.6,pos:[11,7,-4],rim:'#ffbf8c',back:.8,fill:'#e9dccb',front:.74,env:.84,exposure:1.0},
      // Haunted Manor: candlelight overhead, cold storm light at the window
      // behind the dealer; the front fill keeps cards readable.
      {sky:'#a7a6c4',ground:'#4a2a26',ambient:1.05,key:'#ffcf9a',power:2.05,pos:[-3,12,2],rim:'#8ea4d8',back:.85,fill:'#e2d6c8',front:.74,env:.58,exposure:.96}
    ],p=profiles[index]||profiles[0];
    hemisphere.color.set(p.sky);hemisphere.groundColor.set(p.ground);hemisphere.intensity=p.ambient;
    key.color.set(p.key);key.intensity=p.power;key.position.set(...p.pos);
    rim.color.set(p.rim);
    if(['aurora','ocean','midnight'].includes(L.room))rim.color.lerp(new THREE.Color(cleanColor(L.lightColor,p.rim)),.24);
    rim.intensity=p.back;fill.color.set(p.fill);fill.intensity=p.front;
    glow.color.set(cleanColor(L.lightColor,'#e7b768'));glow.intensity=7+strength*11;
    scene.environmentIntensity=p.env;renderer.toneMappingExposure=p.exposure;
    trimMat.roughness=index===0?.38:.34;woodMat.roughness=index===0?.52:.48;
    if(scenery){
      const rig=[hemisphere.color.getHex(),hemisphere.groundColor.getHex(),hemisphere.intensity,
        key.color.getHex(),key.intensity,...key.position.toArray(),rim.color.getHex(),rim.intensity,
        fill.color.getHex(),fill.intensity].join('/');
      if(scenery.userData.reflectionRig!==rig){scenery.userData.reflectionRig=rig;casinoProbeDirty=true;}
    }
    // Keep the one shadow map focused on the playable table. Room furniture
    // gets its own contact shading without another per-frame shadow render.
    shadowDirty=true;
  }
  // plan: only start the capture's shaders; the capture itself comes later.
  function casinoProbe(plan){
    // Every world reflects its own stationary scenery and panorama (it was
    // Casino only; the other five reflected one painted grey gradient).
    if(!casinoProbeDirty||!scenery)return;
    casinoProbeDirty=false;
    const room=scenery,probe=new THREE.Scene(),pmrem=new THREE.PMREMGenerator(renderer);
    const sky=globe.visible&&!!globe.material.map,skyAt=globe.position.clone();
    const cube= new THREE.WebGLCubeRenderTarget(128,{type:THREE.HalfFloatType,
      generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
    probe.background=new THREE.Color('#10151b');probe.environment=environment;probe.environmentIntensity=.5;
    probe.add(new THREE.HemisphereLight(hemisphere.color,hemisphere.groundColor,hemisphere.intensity));
    const lamp=new THREE.DirectionalLight(key.color,key.intensity);lamp.position.copy(key.position);probe.add(lamp);
    const windowFill=new THREE.DirectionalLight(rim.color,rim.intensity);windowFill.position.copy(rim.position);probe.add(windowFill);
    const frontFill=new THREE.DirectionalLight(fill.color,fill.intensity);frontFill.position.copy(fill.position);probe.add(frontFill);
    const clipping=renderer.localClippingEnabled,shadow=renderer.shadowMap.enabled;
    let target;
    try{
      // Capture the actual stationary room. Cards and chips stay outside this
      // capture, so a hidden dealer card can never enter the reflection map.
      renderer.localClippingEnabled=false;renderer.shadowMap.enabled=false;
      probe.add(room);room.position.set(0,-.5,.5);room.updateMatrixWorld(true);
      if(sky){probe.add(globe);globe.position.set(0,0,0);globe.updateMatrixWorld(true);backdropProbe.value=1;}
      // Capture six independent faces before filtering. Direct fromScene
      // atlas capture produced invalid radiance with the table supports on
      // the tested software WebGL driver; the cube capture stays finite.
      new THREE.CubeCamera(.1,100,cube).update(renderer,probe);
      if(plan)casinoProbeDirty=true;
      else target=pmrem.fromCubemap(cube.texture);
    }finally{
      room.position.set(0,0,0);scene.add(room);room.updateMatrixWorld(true);
      if(sky){scene.add(globe);globe.position.copy(skyAt);globe.updateMatrixWorld(true);backdropProbe.value=0;}
      renderer.localClippingEnabled=clipping;renderer.shadowMap.enabled=shadow;cube.dispose();pmrem.dispose();
    }
    if(!target)return;
    if(casinoReflection){
      resources.delete(casinoReflection);worldResources=worldResources.filter(r=>r!==casinoReflection);casinoReflection.dispose();
    }
    casinoReflection=keep(target);worldResources.push(target);scene.environment=target.texture;
    shadowDirty=true;
  }
  function furnishing(parent){
    const foliage=worldIndex>=2&&worldIndex<=4;
    const geometry={
      block:new THREE.BoxGeometry(),column:new THREE.CylinderGeometry(.88,1,1,foliage?9:16),
      cone:new THREE.ConeGeometry(1,1,11),orb:new THREE.SphereGeometry(1,10,6),
      rock:new THREE.DodecahedronGeometry(1,0)
    };
    const finish={
      matte:material({roughness:.91}),brass:material({roughness:.4,metalness:.64}),
      wood:material({roughness:.57,map:woodTexture}),
      coated:material({roughness:.68,metalness:.12}),
      lamp:emits(keep(new THREE.MeshBasicMaterial({toneMapped:false})),.7),
      glass:material({roughness:.48,metalness:.02})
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
        diffuseColor.rgb*=.94+.12*fract((p.x+p.y)*p.z);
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
  function worldGroundHeight(index,x,z){
    const r=Math.hypot(x,z);
    if(index===3)return -7.6+.32*Math.sin(x*.17)*Math.cos(z*.13)-Math.max(0,r-19)*.14;
    const transition=THREE.MathUtils.smoothstep(r,10.5,17);
    const ridge=(index===4?.85:.64)*Math.sin(x*.21+.8)*Math.cos(z*.17-.4)+.34*Math.sin((x+z)*.27);
    // The playable clearing is level. Low banks then fall away into the
    // distant landscape, instead of ending in an exposed circular plinth.
    return -5.5+transition*(.25+ridge)-3.8*THREE.MathUtils.smoothstep(r,22,32);
  }
  function terrainGeometry(index,radius=31){
    const segments=112,rings=18,positions=[0,worldGroundHeight(index,0,0),0],uvs=[.5,.5],indices=[];
    for(let ring=1;ring<=rings;ring++){
      const distance=radius*ring/rings,edge=THREE.MathUtils.smoothstep(distance,10.5,radius);
      for(let i=0;i<=segments;i++){
        const a=i/segments*Math.PI*2,r=distance+edge*(1.3*Math.sin(a*3+.4)+.7*Math.cos(a*7));
        const x=Math.sin(a)*r,z=Math.cos(a)*r;
        positions.push(x,worldGroundHeight(index,x,z),z);uvs.push(.5+x/(radius*2.2),.5+z/(radius*2.2));
      }
    }
    for(let i=0;i<segments;i++)indices.push(0,1+i,2+i);
    for(let ring=1;ring<rings;ring++)for(let i=0;i<segments;i++){
      const a=1+(ring-1)*(segments+1)+i,b=a+1,c=a+segments+1,d=c+1;
      indices.push(a,c,d,a,d,b);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geo.setIndex(indices);geo.computeVertexNormals();
    return geo;
  }
  function roomFloor(index,random){
    const indoors=index===0||index===5||index===7,natural=index===2||index===4;
    const [surface,ctx]=canvas(1024);
    const palette=['#36241b','#48515a','#353c2d','#727b7c','#303136','#513224','#000','#2a1712'];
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
    }else if(natural){
      // Ground continues beyond the clearing; broad mottling and fine grit
      // belong to soil or basalt, without an architectural tile grid.
      for(let i=0;i<95;i++){
        const x=random()*1024,y=random()*1024,r=35+random()*150;
        const patch=ctx.createRadialGradient(x,y,0,x,y,r);
        patch.addColorStop(0,index===2?(i%3?'#74705035':'#111d1648'):(i%3?'#77767820':'#0e111530'));
        patch.addColorStop(1,'#0000');ctx.fillStyle=patch;ctx.fillRect(x-r,y-r,r*2,r*2);
      }
      if(index===2)for(let i=0;i<650;i++){
        const x=random()*1024,y=random()*1024;
        ctx.strokeStyle=i%2?'#92906c18':'#161e1670';ctx.lineWidth=.6+random()*1.4;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+random()*21-10,y+random()*9-4);ctx.stroke();
      }
    }else{
      // Dry, constructed decks: coated station panels or observatory stone.
      // Joints have depth and restrained edge wear, with no luminous grid.
      const panelH=index===1?256:512,panelW=512;
      for(let row=0,y=0;y<1024;y+=panelH,row++)for(let x=-((row%2)*256);x<1024;x+=panelW){
        ctx.fillStyle='rgba(236,239,229,'+(.025+random()*.07)+')';ctx.fillRect(x+3,y+3,panelW-6,panelH-6);
        ctx.strokeStyle=index===1?'#1921299c':'#3743468c';ctx.lineWidth=3;ctx.strokeRect(x,y,panelW,panelH);
        ctx.strokeStyle='#e3e8dd24';ctx.lineWidth=1;ctx.strokeRect(x+3,y+3,panelW-6,panelH-6);
        if(index===1){
          ctx.fillStyle='#20282c85';ctx.fillRect(x+panelW-26,y+15,11,3);
          ctx.fillRect(x+15,y+panelH-18,11,3);
        }
      }
    }
    for(let i=0;i<45000;i++){
      ctx.fillStyle=random()<.5?'#ffd9ab0e':'#0002';ctx.fillRect(random()*1024,random()*1024,2,2);
    }
    const radius=index===0?25:index===1||index===3||index===5||index===7?35:11.4;
    const ground=texture(surface,natural?undefined:indoors?[5,5]:[2,2]);
    if(index===1||index===3){
      // Cover the near-down view at maximum zoom without enlarging or
      // shifting the existing world-space panel pattern.
      const scale=radius/11.4;
      ground.repeat.set(2*scale,2*scale);ground.offset.set(1-scale,1-scale);
    }
    const floorGeometry=natural?terrainGeometry(index):index===0?new THREE.BoxGeometry(72,.45,72):new THREE.CylinderGeometry(radius,radius,.45,96);
    if(indoors){
      // Keep both the procedural grain and every scanned map at their
      // original world scale and phase as the backing extends underfoot.
      const uv=floorGeometry.attributes.uv,normal=floorGeometry.attributes.normal,scale=index===0?72/43:35/25;
      for(let i=0;i<uv.count;i++){
        const cap=Math.abs(normal.getY(i))>.5,u=uv.getX(i),v=uv.getY(i);
        uv.setXY(i,index===0||cap?(u-.5)*scale+.5:u*scale,(v-.5)*(cap?scale:1)+.5);
      }
    }
    const floor=mesh(floorGeometry,
      material({map:ground,bumpMap:ground,bumpScale:natural?.038:.012,roughness:natural?.97:index===1?.77:.83}),scenery);
    if(index===1||index===3){
      // The added floor stays beneath the viewer; the original deck is
      // complete, and the far-side planet or reef keeps its open view.
      floor.material.onBeforeCompile=shader=>{
        shader.uniforms.deckCutNormal={value:roomCut.normal};
        shader.vertexShader='varying vec2 deckWorldXZ;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',`
          #include <worldpos_vertex>
          deckWorldXZ=(modelMatrix*vec4(transformed,1.)).xz;
        `);
        shader.fragmentShader='uniform vec3 deckCutNormal;\nvarying vec2 deckWorldXZ;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          if(dot(deckWorldXZ,deckWorldXZ)>129.96&&dot(deckWorldXZ,deckCutNormal.xz)>0.)discard;
        `);
      };
      floor.material.customProgramCacheKey=()=> 'viewer-side-deck-v1';
    }
    if(indoors){
      // This scan's dark roughness values previously made the floor look
      // wet. Preserve its variation inside a satin, rather than mirror, range.
      floor.material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          #ifdef USE_ROUGHNESSMAP
            roughnessFactor=.58+.36*roughnessFactor;
          #endif
        `);
        // Retain the complete room floor. Only its added far-side
        // backing is cut away, keeping the window views open.
        const outside=index===0?'max(abs(roomFloorXZ.x),abs(roomFloorXZ.y))>21.5':'dot(roomFloorXZ,roomFloorXZ)>625.';
        shader.uniforms.roomFloorCutNormal={value:roomCut.normal};
        shader.vertexShader='varying vec2 roomFloorXZ;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',`
          #include <worldpos_vertex>
          roomFloorXZ=(modelMatrix*vec4(transformed,1.)).xz;
        `);
        shader.fragmentShader='uniform vec3 roomFloorCutNormal;\nvarying vec2 roomFloorXZ;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          if(${outside}&&dot(roomFloorXZ,roomFloorCutNormal.xz)>0.)discard;
        `);
      };
      floor.material.customProgramCacheKey=()=>index===0?'satin-viewer-side-casino-floor-v1':'satin-viewer-side-lodge-floor-v1';
      scanSurface(floor.material,'wooden_floor_01',index===0?3:5,index===0?{color:'#b8aa95',normal:.2,roughness:.84}:{normal:.24,roughness:.88});
    }
    if(natural){
      // Scanned soil or volcanic gravel repeats about every 4 m. A broad
      // grey-centred mottle, read at the terrain's own UVs, breaks up the
      // repeat so the ground has no visible tile pattern.
      const [blot,b]=canvas(512),macro=rng(index*977+31);
      b.fillStyle='#808080';b.fillRect(0,0,512,512);
      for(let i=0;i<140;i++){
        const x=macro()*512,y=macro()*512,r=18+macro()*90,patch=b.createRadialGradient(x,y,0,x,y,r);
        patch.addColorStop(0,i%3?'#2a2a2a40':'#e0e0e038');patch.addColorStop(1,'#80808000');
        b.fillStyle=patch;b.fillRect(x-r,y-r,r*2,r*2);
      }
      const mottle=keep(new THREE.CanvasTexture(blot));
      floor.material.customProgramCacheKey=()=>'scanned-ground-v1';
      floor.material.onBeforeCompile=shader=>{
        shader.uniforms.groundMottle={value:mottle};
        shader.vertexShader='varying vec2 groundUv;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
          #include <uv_vertex>
          groundUv=uv;
        `);
        shader.fragmentShader='uniform sampler2D groundMottle;\nvarying vec2 groundUv;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          diffuseColor.rgb*=.35+1.3*texture2D(groundMottle,groundUv).r;
        `);
      };
      scanSurface(floor.material,index===2?'brown_mud_leaves_01':'rock_ground',17,
        index===2?{color:'#7f8470',normal:.9,roughness:.96,ext:'webp'}:{color:'#4a4342',normal:1,roughness:.95,ext:'webp'});
    }
    floor.position.y=natural?0:-5.725;floor.receiveShadow=true;floor.userData.keepFloor=true;
    const [shade,s]=canvas(256),g=s.createRadialGradient(128,128,52,128,128,128);
    g.addColorStop(0,'#000e');g.addColorStop(.64,'#0009');g.addColorStop(1,'#0000');
    s.fillStyle=g;s.fillRect(0,0,256,256);
    const shadow=mesh(new THREE.PlaneGeometry(23,19),keep(new THREE.MeshBasicMaterial({map:texture(shade),transparent:true,depthWrite:false})),scenery);
    shadow.rotation.x=-Math.PI/2;shadow.position.set(0,-5.48,-.35);shadow.userData.keepFloor=true;
    if(indoors){
      const [rug,x]=canvas(1536),rose=index===5||index===7;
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
  function hearthWood(){
    // The hearth surface is at -2.39. Chunks of hot charcoal fill the
    // gaps below split wood. Cracks follow each log's local grain.
    const random=rng(87242),pose=new THREE.Object3D();
    function charred(geometry,count,log){
      const mat=emits(keep(new THREE.MeshBasicMaterial({toneMapped:false})),.9);
      mat.customProgramCacheKey=()=>log?'split-bark':'banked-coal';
      mat.onBeforeCompile=shader=>{
        shader.uniforms.roomTime=roomTime;
        shader.vertexShader='varying vec3 grain,localN; varying float piece;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          grain=position;localN=normal;piece=float(gl_InstanceID);
        `);
        shader.fragmentShader=`uniform float roomTime; varying vec3 grain,localN; varying float piece; ${flowNoise}\n`+
          shader.fragmentShader.replace('#include <map_fragment>',`
          vec2 p=vec2(grain.x+.63*grain.z,grain.y)+piece*2.71;
          float rough=flowField(p*vec2(7.,4.));
          float ash=flowField(p*vec2(30.,17.)+rough*3.);
          float split=flowField(p*vec2(4.,8.)+ash*.5);
          float seam=1.-smoothstep(.01,.066,abs(rough+.16*ash-.56));
          float glow=.75+.25*sin(2.6*roomTime+4.3*piece+3.*rough);
          float hot=${log?'seam*pow(split,2.)*(.5+.5*ash)+.08*ash*ash*abs(localN.x)':'smoothstep(.34,.77,split+ash*.23)*(.21+.82*seam)*(.64+.36*sin(piece*16.))'};
          vec3 bark=vec3(.034,.017,.012)*(.23+ash*ash)*(.4+.6*abs(localN.z));
          diffuseColor.rgb=bark+glow*vec3(1.65*hot,.24*hot*hot,.009*hot);
        `);
      };
      const batch=keep(new THREE.InstancedMesh(keep(geometry),mat,count));
      scenery.add(batch);return batch;
    }
    const coals=charred(new THREE.DodecahedronGeometry(1),104,false);
    for(let i=0;i<coals.count;i++){
      pose.position.set((i%26-12.5)*.16,-2.37+random()*.106,-13.62+Math.floor(i/26)*.255);
      pose.rotation.set(random(),random()*6,random());
      pose.scale.set(.105+random()*.1,.082+random()*.094,.135);
      pose.updateMatrix();coals.setMatrixAt(i,pose.matrix);
    }
    const pile=[[-.93,-2.1,-13.44,2.27,.04,.13],[1.03,-2.12,-13.43,2.04,-.06,-.11],
      [-1.02,-2.14,-12.99,1.86,.19,-.074],[.92,-2.14,-12.94,2.05,-.19,.1],
      [-.64,-1.79,-13.19,1.87,-.29,.105],[.86,-1.85,-13.19,1.45,.39,.15]];
    const logs=charred(new THREE.CylinderGeometry(.94,1,1,11),pile.length,true);
    pile.forEach(([x,y,z,length,yaw,tilt],i)=>{
      pose.position.set(x,y,z);pose.rotation.set(0,yaw,Math.PI/2+tilt,'YXZ');
      pose.scale.set(.183,length,.18);pose.updateMatrix();logs.setMatrixAt(i,pose.matrix);
    });
    const ash=keep(new THREE.BufferGeometry()),seeds=[];
    for(let i=0;i<41;i++)seeds.push((random()-.5)*3.35,random(),-13.42+random()*.74);
    ash.setAttribute('position',new THREE.Float32BufferAttribute(seeds,3));
    const sparks=emits(keep(new THREE.PointsMaterial({color:'#ffad42',size:.048,transparent:true,depthWrite:false,toneMapped:false})));
    sparks.onBeforeCompile=shader=>{
      shader.uniforms.roomTime=roomTime;
      shader.vertexShader='uniform float roomTime; varying float hot;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float phase=fract(position.y+roomTime*(.55+.21*sin(position.x*11.)));
        transformed.y=-2.07+phase*(1.8+.71*cos(position.x*32.));
        transformed.x+=.13*phase*sin(roomTime*6.+position.y*81.);
        hot=smoothstep(.04,.14,phase)*(1.-smoothstep(.42,.97,phase));
      `);
      shader.fragmentShader='varying float hot;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        diffuseColor.a*=hot;
        #include <opaque_fragment>
      `);
    };
    const embers=new THREE.Points(ash,sparks);embers.renderOrder=4;scenery.add(embers);
  }
  function logFire(){
    // Three fuel beds at different depths. Fast wisps rise through slower
    // eddies, with the visible flame front narrowing as the gas cools.
    for(const layer of [0,1,2]){
      const mat=emits(keep(new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false})));
      mat.onBeforeCompile=shader=>{
        shader.uniforms.roomTime=roomTime;
        shader.uniforms.bed={value:layer};
        shader.vertexShader='varying vec2 hearth;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          hearth=uv;
        `);
        shader.fragmentShader=`uniform float roomTime,bed; varying vec2 hearth; ${flowNoise}
`+
          shader.fragmentShader.replace('#include <map_fragment>',`
          vec2 p=hearth;
          float t=roomTime*(1.84+.32*bed)+bed*37.;
          float y=p.y*(1.+bed*.28);
          vec2 q=vec2(p.x*15.,y*3.1-t);
          float gust=flowField(q*.58+vec2(0.,-.25*t))-.5;
          q.x+=gust*(.77+2.1*y)+.28*sin(y*9.-t*2.+p.x*11.);
          float gas=flowField(q);
          float curls=flowField(q*2.15+gas*1.93);
          float fine=flowField(q*5.4+curls*2.1);
          float wisp=flowField(q*vec2(9.,6.8)+fine*3.8+gas*4.);
          float fringe=flowField(q*vec2(2.,1.1)+vec2(1.4*gas+.46*fine,t*.16));
          float base=abs(p.x-.5);
          float channel=sin(31.*p.x+bed*4.+gust*5.+y*2.);
          float heat=-.013+.66*gas+.28*curls+.12*fine+.04*wisp+.16*fringe-y-2.13*base*base+.09*channel;
          float fuel=smoothstep(.0,.115,heat)*smoothstep(.0,.07,p.y)*(1.-smoothstep(.61,.9,p.y))
            *(1.-smoothstep(.28,.484,base));
          vec3 fire=mix(vec3(.42,.017,.001),vec3(1.,.29,.006),smoothstep(.0,.19,heat));
          fire=mix(fire,vec3(1.,.93,.45),smoothstep(.18,.64,heat));
          fire+=vec3(.35,.21,.05)*exp(-abs(heat-.12)*23.);
          diffuseColor=vec4(fire,fuel*(.96-.14*bed));
        `);
      };
      const fire=mesh(new THREE.PlaneGeometry(4.86,2.92),mat,scenery);
      fire.position.set(0,-.94,-13.61+layer*.24);
      fire.renderOrder=layer;
    }
  }
  function snowyPines(random){
    // Three separate silhouettes and uneven depth prevent a repeated cutout
    // wall. The tree sheets sit beyond the physical Lodge window frames.
    const d=new THREE.Object3D();
    const snow=texture(turbulence(256,256,random));
    const clearing=mesh(new THREE.RingGeometry(18.7,40,96),material({color:'#8b9ca1',map:snow,roughness:1}),scenery);
    clearing.rotation.x=-Math.PI/2;clearing.position.y=-5.485;clearing.userData.keepFloor=true;
    // The room cutaway keeps timber beneath the viewer. This inset stays
    // inside every edge of that backing; far and outer snow remain outside.
    clearing.material.onBeforeCompile=shader=>{
      shader.uniforms.lodgeSnowCutNormal={value:roomCut.normal};
      shader.vertexShader='varying vec2 lodgeSnowXZ;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',`
        #include <worldpos_vertex>
        lodgeSnowXZ=(modelMatrix*vec4(transformed,1.)).xz;
      `);
      shader.fragmentShader='uniform vec3 lodgeSnowCutNormal;\nvarying vec2 lodgeSnowXZ;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        if(dot(lodgeSnowXZ,lodgeSnowXZ)<=1223.6004&&dot(lodgeSnowXZ,lodgeSnowCutNormal.xz)<=0.)discard;
      `);
    };
    clearing.material.customProgramCacheKey=()=> 'viewer-side-lodge-snow-v1';
    for(let variant=0;variant<3;variant++){
      const [sheet,x]=canvas(256,768);
      const stroke=(a,b,c,d,w,color)=>{
        x.strokeStyle=color;x.lineWidth=w;x.beginPath();x.moveTo(a,b);x.lineTo(c,d);x.stroke();
      };
      const lean=(variant-1)*9;stroke(128+lean,30,128,768,8,'#14252a');
      for(let i=0;i<138;i++){
        const y=714-i*4.91,side=i%2?1:-1,b=(.65+random()*.35)*y*.16*side;
        const trunk=128+lean*(1-y/768),drop=Math.abs(b)*(.2+random()*.28)+5;
        const tuft=8+random()*y*.025;
        x.fillStyle=i%3?'#213b3d':'#2d4546';x.beginPath();x.moveTo(trunk,y-3);
        x.quadraticCurveTo(trunk+b*.47,y-drop*.12,trunk+b,y+drop);
        x.lineTo(trunk+b*.84,y+drop+tuft);x.lineTo(trunk+b*.43,y+drop*.48+tuft*.8);x.lineTo(trunk,y+tuft*.65);x.fill();
        stroke(trunk,y,trunk+b,y+drop,3.2,'#273d3f');
        for(let k=0;k<26;k++){
          const t=k/26,px=trunk+b*t,py=y+t*t*drop,size=(1-t*.55)*(5+random()*y*.026);
          stroke(px,py,px+size*side,py+size*.65,1.7,'#294549');
          stroke(px,py,px+size*side,py-size*.34,1.5,random()<.13?'#94a4a5':'#3b5759');
        }
      }
      const mat=keep(new THREE.MeshBasicMaterial({map:texture(sheet),alphaTest:.33,side:THREE.DoubleSide,toneMapped:false}));
      mat.onBeforeCompile=shader=>{
        shader.uniforms.roomTime=roomTime;
        shader.vertexShader='uniform float roomTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          float gust=.56*roomTime-.042*instanceMatrix[3].x;
          float crown=uv.y*uv.y;
          transformed.x+=crown*(.013*sin(gust)+.005*sin(gust*2.3+instanceMatrix[3].z));
        `);
      };
      const trees=keep(new THREE.InstancedMesh(keep(new THREE.PlaneGeometry()),mat,36));
      if(!variant)lodgeSheetPines=trees;
      for(let i=0;i<trees.count;i++){
        const a=i*2.39996+variant*1.71,r=20+variant*4+random()*6,h=7.5+random()*9.5-variant*.65;
        d.position.set(Math.sin(a)*r,h*.5-5.7,Math.cos(a)*r);d.rotation.y=a;
        d.scale.set(h*(.37+random()*.14),h,1);d.updateMatrix();trees.setMatrixAt(i,d.matrix);
        trees.setColorAt(i,new THREE.Color().setScalar(.74-variant*.13+random()*.22));
      }
      scenery.add(trees);
    }
    // Start above the roof so the top of the windows has no snow line.
    const flakes=[],flakeRng=rng(41873);
    for(let i=0;i<2600;i++){
      const a=flakeRng()*Math.PI*2,r=19.5+flakeRng()*10;
      flakes.push(Math.sin(a)*r,flakeRng()*25-5.4,Math.cos(a)*r);
    }
    const g=keep(new THREE.BufferGeometry());
    g.setAttribute('position',new THREE.Float32BufferAttribute(flakes,3));
    drift(g,'snow','#dbeaff',.184);
  }
  function glowBatch(parent,spots){
    const [surface,x]=canvas(128),gradient=x.createRadialGradient(64,64,0,64,64,64);
    for(const [t,c] of [[0,'#fff9dfae'],[.13,'#ffcb6e68'],[.42,'#fa922124'],[1,'#ff750000']])gradient.addColorStop(t,c);
    x.fillStyle=gradient;x.fillRect(0,0,128,128);
    const mat=keep(new THREE.MeshBasicMaterial({map:texture(surface),transparent:true,side:THREE.DoubleSide,
      blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,opacity:.49}));
    const halos=keep(new THREE.InstancedMesh(keep(new THREE.PlaneGeometry()),mat,spots.length));
    const dummy=new THREE.Object3D();
    spots.forEach(([x,y,z,w,h],i)=>{
      dummy.position.set(x,y,z);dummy.scale.set(w,h,1);dummy.updateMatrix();halos.setMatrixAt(i,dummy.matrix);
    });
    parent.add(halos);
  }
  function lodgeRoof(radius,bays){
    // A complete downward-facing shell closes the newly reachable upper
    // view. Its finish is private: the window posts keep their cutaway.
    // Existing room lights point toward the table. A restrained baked fill
    // keeps the downward wood legible without changing that lighting rig.
    const timber=material({color:'#89694b',map:woodTexture,roughness:.91,
      emissive:'#b99a7a',emissiveMap:woodTexture,emissiveIntensity:.38});
    timber.userData.keepRoomShell=true;
    const beamTimber=keep(timber.clone());beamTimber.color.set('#705039');beamTimber.emissiveIntensity=.22;
    const roof=mesh(new THREE.CircleGeometry(20,64),timber,scenery);
    roof.name='lodge-roof';roof.rotation.x=Math.PI/2;roof.position.y=14.4;
    const step=Math.PI*2/bays,dx=radius*Math.tan(step/2),z=radius-.1,posts=[];
    for(let j=0;j<bays;j++){
      const a=j*step;
      posts.push(new THREE.Vector3(dx*Math.cos(a)-z*Math.sin(a),14.16,-z*Math.cos(a)-dx*Math.sin(a)));
    }
    // Only the underside and sides of the joinery are modeled. The absent
    // top faces preserve the roof's open back from an overhead Maker view.
    const beamGeometry=new THREE.BoxGeometry(),indices=[];
    for(const group of beamGeometry.groups)if(group.materialIndex!==2){
      for(let i=group.start;i<group.start+group.count;i++)indices.push(beamGeometry.index.array[i]);
    }
    beamGeometry.setIndex(indices);beamGeometry.clearGroups();
    const beams=keep(new THREE.InstancedMesh(keep(beamGeometry),beamTimber,bays*3));
    beams.name='lodge-roof-beams';
    const dummy=new THREE.Object3D(),direction=new THREE.Vector3(),center=new THREE.Vector3(),tint=new THREE.Color('#b9a28d');
    const beam=(from,to,i)=>{
      direction.subVectors(to,from);dummy.position.copy(from).add(to).multiplyScalar(.5);
      dummy.rotation.set(0,Math.atan2(direction.x,direction.z),0);dummy.scale.set(.38,.4,direction.length()+.06);dummy.updateMatrix();
      beams.setMatrixAt(i,dummy.matrix);beams.setColorAt(i,tint);
    };
    const tie=point=>new THREE.Vector3(point.x,0,point.z).setLength(12.2).setY(14.1);
    posts.forEach((post,i)=>{
      center.copy(post);const inner=.65/Math.hypot(post.x,post.z);center.x*=inner;center.z*=inner;
      beam(center,post,i);beam(post,posts[(i+1)%bays],bays+i);
      beam(tie(post),tie(posts[(i+1)%bays]),bays*2+i);
    });
    scenery.add(beams);
  }
  function salon(index,random,part){
    const winter=index===5,brass='#c89954',walnut='#79412a';
    const wallRadius=18.5,bays=16,step=Math.PI*2/bays;
    // Glass looks into a night skyline or a snow-covered fir forest. These
    // silhouettes, individual windows and snowflakes are geometry at depth.
    const wall=mesh(new THREE.CylinderGeometry(winter?40:24,winter?40:24,30,96,1,!winter),
      keep(new THREE.MeshBasicMaterial({color:winter?'#243d54':'#0f1b35',side:THREE.BackSide})),scenery);
    if(winter){wall.material.userData.keepRoomShell=true;snowyPines(random);grownTrees(5)}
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
      if(winter)panel(width/2,10.13,r-.1,.68,8.22,.78,walnut);
      for(const dx of [.17,-.17])panel(width/2+dx,.23,r-.5,.035,11.38,.034,brass,'brass');
      for(const y of [-4.8,-3,2.2,3.65])panel(width/2,y,r-.1,.94,.14,.94,brass,'brass');
      // Milk glass sconces and stepped brass fittings.
      panel(width/2,.2,r-.61,.36,1.36,.24,'#ffe0aa','lamp');
      for(const y of [-.52,.92])panel(width/2,y,r-.61,.5,.1,.36,brass,'brass');
    }
    if(winter){lodgeRoof(wallRadius,bays);lodge(random,part)}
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
    hearthWood();logFire();
    for(let i=0;i<44;i++){
      const px=i*.24-5.18,y=-1.25+.15*Math.cos(px*1.6);
      raised('rock','#173b2b',px,y,-12.85,.32,.21,.25,'matte',i);
      if(i%3===0)raised('orb',i%2?brass:'#941320',px,y-.07,-12.63,.131,.131,.131,'brass');
    }
    const treeX=7.7,treeZ=-11.4;
    part('column','#543b29',treeX,-1.75,treeZ,.2,7.5,.2,'wood');
    const lights=festiveLights=new THREE.Group();lights.name='festive';scenery.add(lights);
    const bulbs=furnishing(lights),halos=[];
    for(let i=0;i<12;i++){
      const y=-4.69+i*.6,r=2.5*(1-i/13.5),branches=18-Math.floor(i*.65);
      part('cone','#1b3928',treeX+Math.sin(i*1.7)*.07,y+.35,treeZ,r*.68,1.6,r*.68);
      for(let j=0;j<branches;j++){
        const a=j*2.39996+i*.73+(random()-.5)*.22,dx=Math.sin(a),dz=Math.cos(a);
        const size=r*(.73+random()*.34),drop=(random()-.5)*.17;
        part('cone',j%3?'#264b33':'#365b3f',treeX+dx*size*.57,y+drop,treeZ+dz*size*.57,
          .21+size*.055,size*.95,.25,'matte',0,a-Math.PI/2,-1.83);
        const px=treeX+dx*size,py=y-.16+drop,pz=treeZ+dz*size;
        if(j%4===0){
          part('orb',j%3?brass:'#b71922',px,py,pz,.136,.136,.136,'brass');
        }else if(j%2){
          halos.push([px,py+.11,pz+.098,.46,.46]);
          bulbs.part('orb',j%3?'#ffdf88':'#fff5cf',px,py+.11,pz,.052,.052,.052,'lamp');
        }
      }
    }
    bulbs.finishBatches();glowBatch(lights,halos);glowBatch(scenery,[[0,-1.22,-13.05,5.5,3.1]]);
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
    observationFrame(false);
    const planet=mesh(new THREE.SphereGeometry(13.8,96,64),keep(new THREE.ShaderMaterial({
      uniforms:{roomTime},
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
        uniform float roomTime;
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
          // Differential cloud drift over the surface and a stationary sun.
          float wind=roomTime*(.0025+.0014*cos(11.*q.y));
          vec3 air=q;
          air.xz=mat2(cos(wind),sin(wind),-sin(wind),cos(wind))*q.xz;
          float cloud=fbm(air*vec3(15.,36.,15.)+4.*h);
          float rim=1.-max(0.,dot(normalize(normalV),normalize(eye)));
          vec3 surface=q;
          float spin=.009*roomTime;
          surface.xz=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*q.xz;
          float sun=max(0.,dot(surface,normalize(vec3(-.87,.56,.31))));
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
    meteors();motions.push(t=>planet.rotation.y=t*.009);
    planet.position.set(-6.2,-19.6,-31);
    const stars=[],tints=[];
    for(let i=0;i<4200;i++){
      const a=random()*Math.PI*2,y=random()*2-1,r=Math.sqrt(1-y*y),b=random()**2*.89+.095;
      stars.push(59*r*Math.cos(a),59*y,59*r*Math.sin(a));tints.push(b*.82,b*.91,b);
    }
    const geo=keep(new THREE.BufferGeometry());
    geo.setAttribute('position',new THREE.Float32BufferAttribute(stars,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
    const starMaterial=keep(new THREE.PointsMaterial({size:.075,vertexColors:true,toneMapped:false,fog:false}));
    // Distant sky surrounds the room; only its foreground frame is cut away.
    starMaterial.userData.keepRoomShell=true;
    scenery.add(new THREE.Points(geo,starMaterial));
  }
  function observationBatch(name,geometry,mat,items){
    const ends=new Float32Array(items.length*4);
    const batch=keep(new THREE.InstancedMesh(keep(geometry),mat,items.length));
    items.forEach((item,i)=>{
      batch.setMatrixAt(i,item.matrix);batch.setColorAt(i,item.color);ends.set(item.ends,i*4);
    });
    geometry.setAttribute('bayEnds',new THREE.InstancedBufferAttribute(ends,4));
    // Bind after buildWorld installs the current plane. Its normal is changed
    // in place by the ordinary camera update; no frame callback or allocation.
    mat.onBeforeCompile=shader=>{
      shader.uniforms.bayCutNormal={value:roomCut.normal};
      shader.uniforms.bayCutDistance={value:roomCut.constant};
      shader.vertexShader=`attribute vec4 bayEnds;
        uniform vec3 bayCutNormal;
        uniform float bayCutDistance;
      `+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        float bayClearance=min(dot(bayEnds.xy,bayCutNormal.xz),
          dot(bayEnds.zw,bayCutNormal.xz))+bayCutDistance;
        if(bayClearance<0.)gl_Position=vec4(2.,2.,2.,1.);
      `);
    };
    mat.customProgramCacheKey=()=> 'observation-whole-bays-v1';
    batch.name='observation-'+name;batch.userData.wholeBayCutaway=true;scenery.add(batch);
  }
  // Dry decks retain all twelve bays. The camera cutaway omits complete
  // members at their supports, so no clipped wedge or floating beam remains.
  function observationFrame(reef){
    const bays=12,step=Math.PI*2/bays,r=11.35,top=reef?4.6:5.7;
    const width=2*r*Math.sin(step/2),mid=r*Math.cos(step/2);
    const paint=reef?'#9caaa7':'#c1c8ca',dark=reef?'#35494c':'#303940';
    const coated=[],lamps=[],panes=[],dummy=new THREE.Object3D();
    const supports=Array.from({length:bays},(_,i)=>{
      const a=(i+.5)*step;return {a,x:Math.sin(a)*r,z:Math.cos(a)*r};
    });
    function part(items,color,x,y,z,w,h,d,a,from,to=from){
      dummy.position.set(x,y,z);dummy.rotation.set(0,a,0,'YXZ');dummy.scale.set(w,h,d);dummy.updateMatrix();
      items.push({matrix:dummy.matrix.clone(),color:new THREE.Color(color),ends:[from.x,from.z,to.x,to.z]});
    }
    for(let i=0;i<bays;i++){
      const from=supports[i],to=supports[(i+1)%bays],a=from.a,b=a+step*.5;
      const x=Math.sin(b)*mid,z=Math.cos(b)*mid;
      part(coated,paint,from.x,(top-5.5)/2,from.z,.24,top+5.5,.38,a,from);
      part(coated,dark,from.x,-4.8,from.z,.46,1.4,.57,a,from);
      for(const [y,h,d,c] of [[-5.35,.26,.57,dark],[-3.83,.18,.3,paint],[top,.3,.51,paint]]){
        part(coated,c,x,y,z,width+.08,h,d,b,from,to);
      }
      if(!reef){
        part(coated,'#78868d',x,-4.58,z,width-.34,1.28,.15,b,from,to);
        for(const offset of [-1,1])part(coated,'#232d35',x+offset*.8*Math.cos(b),-4.57,
          z-offset*.8*Math.sin(b),.025,.84,.17,b,from,to);
      }
      if(i%3===1)part(lamps,reef?'#d8e6df':'#e2e8e9',from.x,top-.8,from.z-.025,.12,.58,.41,a,from);
      part(panes,'#ffffff',x,(top-3.83)/2,z,width-.24,top+3.83-.22,1,b,from,to);
    }
    observationBatch('frame',new THREE.BoxGeometry(),material({roughness:.68,metalness:.12}),coated);
    observationBatch('lamps',new THREE.BoxGeometry(),emits(keep(new THREE.MeshBasicMaterial({toneMapped:false})),.7),lamps);
    // One transparent glazing batch follows the same complete-bay visibility.
    observationBatch('glass',new THREE.PlaneGeometry(),material({color:reef?'#9fbfc2':'#b8c7d0',roughness:.26,metalness:.1,
      transparent:true,opacity:reef?.045:.026,depthWrite:false,side:THREE.DoubleSide}),panes);
  }
  function plantedBanks(reef,lava){
    // Unequal clusters deliberately leave open ground between them.
    return (reef?[[.35,17.2],[1.22,18.9],[2.65,16.3],[3.6,19.2],[4.45,16],[5.7,19.5]]:
      lava?[[.15,18.2],[1.26,15.6],[2.35,20],[3.52,17],[4.42,15.9],[5.6,20.2]]:
      [[.34,17.8],[1.44,16.6],[2.5,20.2],[3.42,15.8],[4.24,19.1],[5.55,17.5]])
      .map(([a,r])=>({x:Math.sin(a)*r,z:Math.cos(a)*r,a}));
  }
  function leafletShape(kelp){
    const vertices=[],indices=[];
    if(kelp){
      for(let i=0;i<=14;i++){
        const t=i/14,cx=Math.sin(t*5.8)*.16+t*.28,cz=Math.sin(t*3.2)*.13,w=Math.sin(Math.PI*t)*.12+.012;
        vertices.push(cx-w,t*2.7,cz,cx+w,t*2.7,cz+.035*Math.sin(t*8));
        if(i<14){const n=i*2;indices.push(n,n+1,n+2,n+1,n+3,n+2);}
      }
    }else{
      // A curved rachis and tapered paired pinnae make a fern recognizable
      // even at the seated camera's small projected size.
      for(let i=0;i<11;i++){
        const t=.08+i*.077,z=t*1.55,y=Math.sin(t*2.1)*.87,w=(1-t)*.36+.035;
        for(const s of [-1,1]){
          const n=vertices.length/3;
          vertices.push(0,y,z,s*w*.62,y+.015,z-.03,s*w,y-.055,z+.16,0,y+.05,z+.115);
          indices.push(n,n+1,n+2,n,n+2,n+3);
        }
      }
      for(let i=0;i<=12;i++){
        const t=i/12;vertices.push(-.014,Math.sin(t*2.1)*.87,t*1.55,.014,Math.sin(t*2.1)*.87,t*1.55);
        if(i<12){const n=88+i*2;indices.push(n,n+1,n+2,n+1,n+3,n+2);}
      }
    }
    const shape=keep(new THREE.BufferGeometry());
    shape.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));shape.setIndex(indices);shape.computeVertexNormals();
    return shape;
  }
  function bankPlants(reef,random,banks){
    const count=reef?94:132,shape=leafletShape(reef),mat=material({roughness:.93,side:THREE.DoubleSide});
    const plants=keep(new THREE.InstancedMesh(shape,mat,count)),d=new THREE.Object3D();
    for(let i=0;i<count;i++){
      const bank=banks[Math.floor(i/(reef?16:22))%banks.length],clump=Math.floor(i/(reef?4:6));
      const a=clump*2.39996,r=.6+(clump%4)*.66;
      const x=bank.x+Math.sin(a)*r,z=bank.z+Math.cos(a)*r,inset=Math.min(1,20.2/Math.hypot(x,z));
      d.position.set(x*inset,worldGroundHeight(reef?3:2,x*inset,z*inset)+.015,z*inset);
      d.rotation.set(reef?random()*.14:0,i*2.39996+(random()-.5)*.4,(random()-.5)*.16);
      const size=reef?.72+random()*.66:.9+random()*.72;
      d.scale.set(size,size*(reef?1.05+random()*.75:(i%11===0?1.75:1.1)),size);d.updateMatrix();plants.setMatrixAt(i,d.matrix);
      plants.setColorAt(i,new THREE.Color(reef?(i%3?'#315953':'#666d40'):(i%3?'#335d35':'#56723b')).multiplyScalar(.8+random()*.35));
    }
    scenery.add(plants);
    if(reef)return;
    // A few broad, partly buried roots connect the banks to the woodland.
    const bark=material({color:'#403c2c',roughness:.96,map:woodTexture});
    scanSurface(bark,'bark_brown_02',[1,2],{color:'#6f6656',normal:1,roughness:.96,rotate:Math.PI/2,ext:'webp'});
    for(let variant=0;variant<2;variant++){
      const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-2.2,-.16,0),new THREE.Vector3(-.7,.42,.2),
        new THREE.Vector3(.6,.24,-.13),new THREE.Vector3(2.3,-.21,.32+variant*.3)]);
      const geo=keep(new THREE.TubeGeometry(curve,12,.16+variant*.07,6,false));
      const roots=keep(new THREE.InstancedMesh(geo,bark,9));
      for(let i=0;i<roots.count;i++){
        const bank=banks[(i+variant)%banks.length],x=bank.x+(random()-.5)*2,z=bank.z+(random()-.5)*2,inset=Math.min(1,19.7/Math.hypot(x,z));
        const px=x*inset,pz=z*inset,a=bank.a+i*.83;
        const slope=(worldGroundHeight(2,px+Math.cos(a),pz-Math.sin(a))-worldGroundHeight(2,px-Math.cos(a),pz+Math.sin(a)))/2;
        d.position.set(px,worldGroundHeight(2,px,pz)+.1,pz);
        d.rotation.set(0,a,Math.atan(slope),'YXZ');d.scale.setScalar(.8+random()*.45);d.updateMatrix();roots.setMatrixAt(i,d.matrix);
      }
      scenery.add(roots);
    }
    woodlandForms(random);grownTrees(2);
  }
  // A drawn spray of needles or leaves on a transparent sheet. Quads from
  // EZ-Tree grow upward from the twig at the bottom centre of the sheet.
  function leafSpray(kind,random){
    const [sheet,x]=canvas(256,256);x.lineCap='round';
    if(kind==='broad'){
      x.strokeStyle='#4a4027';x.lineWidth=5;x.beginPath();x.moveTo(128,256);x.quadraticCurveTo(122,150,134,40);x.stroke();
      for(let i=0;i<13;i++){
        const t=.18+i*.062,side=i%2?1:-1,px=128+side*(18+random()*26)*(1-t*.4),py=256-t*230;
        x.save();x.translate(px,py);x.rotate(side*(.5+random()*.5)-.15);
        const g=x.createLinearGradient(0,-34,0,34),hue=[['#5f7a2e','#2f4a1d'],['#6f8a35','#36531f'],['#4d6a28','#26401a']][i%3];
        g.addColorStop(0,hue[0]);g.addColorStop(1,hue[1]);x.fillStyle=g;
        x.beginPath();x.ellipse(0,0,15+random()*6,30+random()*8,0,0,Math.PI*2);x.fill();
        x.strokeStyle='#2a3a1680';x.lineWidth=1.5;x.beginPath();x.moveTo(0,30);x.lineTo(0,-28);x.stroke();x.restore();
      }
    }else{
      const snow=kind==='snow';
      x.strokeStyle='#3b2f22';x.lineWidth=4;x.beginPath();x.moveTo(128,256);x.lineTo(128,18);x.stroke();
      for(let i=0;i<150;i++){
        const t=random(),y=250-t*228,side=random()<.5?-1:1,len=(46-t*28)*(.7+random()*.5);
        x.strokeStyle=['#1f3a2c','#2a4a35','#183026','#33553c'][i%4];x.lineWidth=2+random()*1.6;
        x.beginPath();x.moveTo(128,y);x.lineTo(128+side*len,y-len*(.35+random()*.3));x.stroke();
      }
      if(snow)for(let i=0;i<22;i++){
        const t=random(),y=244-t*220,len=(40-t*24)*(.5+random()*.6),side=random()<.5?-1:1;
        x.strokeStyle=i%3?'#e6eef2':'#c7d4dc';x.lineWidth=3+random()*3;
        x.beginPath();x.moveTo(128+side*len*.15,y-4);x.lineTo(128+side*len*.85,y-len*.42-4);x.stroke();
      }
    }
    const t=texture(sheet);t.generateMipmaps=true;return t;
  }
  function grownTrees(index){
    const room=scenery;
    const grow=()=>{
      if(room!==scenery||disposed||worldIndex!==index||!treeModule)return;
      const before=new Set(resources),{Tree,TreePreset}=treeModule,random=rng(7311+index),d=new THREE.Object3D();
      const lodge=index===5,mats=[];
      const bark=material({color:lodge?'#4a3a2c':'#7d7462',roughness:.95});
      scanSurface(bark,'bark_brown_02',[1,1],{color:lodge?'#6a5a4a':'#a39c8c',normal:1,roughness:.95,ext:'webp'});
      const leafMap=leafSpray(lodge?'snow':'broad',random);
      const leaves=material({map:leafMap,alphaTest:.42,side:THREE.DoubleSide,roughness:.86,
        // Night outside the Lodge: a little self light keeps the needles
        // near the old painted forest instead of turning black.
        emissive:lodge?'#203236':'#000000',emissiveMap:lodge?leafMap:null,emissiveIntensity:lodge?.55:0});
      leaves.customProgramCacheKey=()=>'grown-leaves-v1';
      leaves.onBeforeCompile=shader=>{
        shader.uniforms.roomTime=roomTime;
        shader.vertexShader='uniform float roomTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          float leafGust=roomTime*1.1+instanceMatrix[3].x*.31+position.y*.07;
          transformed.xz+=uv.y*vec2(sin(leafGust),cos(leafGust*.8))*.16;
        `);
      };
      mats.push(bark,leaves);
      const shape=(name,seed,edit)=>{
        const json=structuredClone(TreePreset[name]);json.seed=seed;json.bark.textured=false;edit(json);
        const tree=new Tree();tree.loadFromJson(json);
        tree.branchesMesh.material.dispose();tree.leavesMesh.material.dispose();
        return [keep(tree.branchesMesh.geometry),keep(tree.leavesMesh.geometry)];
      };
      const lighter=j=>{j.branch.sections={0:10,1:6,2:4,3:3};j.branch.segments={0:7,1:4,2:3,3:3};
        j.leaves.count=Math.round(j.leaves.count*.5);j.leaves.size*=1.45;};
      const plant=(geos,spots,tint)=>{
        const [wood,leaf]=geos,trunks=keep(new THREE.InstancedMesh(wood,bark,spots.length)),crowns=keep(new THREE.InstancedMesh(leaf,leaves,spots.length));
        spots.forEach(([px,pz,scale,narrow=1],i)=>{
          d.position.set(px,(lodge?-5.6:worldGroundHeight(2,px,pz)-.12),pz);d.rotation.set(0,random()*Math.PI*2,0);d.scale.set(scale*narrow,scale,scale*narrow);d.updateMatrix();
          trunks.setMatrixAt(i,d.matrix);crowns.setMatrixAt(i,d.matrix);
          crowns.setColorAt(i,new THREE.Color(tint).multiplyScalar(.82+random()*.3));
        });
        trunks.castShadow=crowns.castShadow=!lodge;trunks.receiveShadow=crowns.receiveShadow=true;
        scenery.add(trunks,crowns);
      };
      if(lodge){
        // Grown pines replace the nearest ring of painted sheets in place.
        const pine=j=>{j.branch.sections={0:10,1:4,2:3,3:3};j.branch.segments={0:6,1:3,2:3,3:3};j.branch.children[0]=64;j.leaves.count=22;j.leaves.size=2.7;};
        const sheets=lodgeSheetPines,m=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),sc=new THREE.Vector3(),groups=[[],[],[]];
        for(let i=0;sheets&&i<sheets.count;i++){sheets.getMatrixAt(i,m);m.decompose(p,q,sc);groups[i%3].push([p.x,p.z,sc.y/50,.5]);}
        groups.forEach((spots,v)=>spots.length&&plant(shape('Pine Medium',13977+v*101,pine),spots,'#ffffff'));
        if(sheets)sheets.visible=false;
      }else{
        plant(shape('Ash Medium',4100,lighter),[[-18.2,-2.5,.2],[4.8,-18.6,.19],[16.8,6.5,.18]],'#ffffff');
        plant(shape('Oak Medium',5200,lighter),[[18.4,-5.2,.22],[-12.9,-16.1,.2],[-17.4,8.2,.21]],'#f2f6e6');
        const bushes=[];for(let i=0;i<9;i++){const a=-2.2+i*.55+random()*.2,r=14.5+random()*3.5;bushes.push([Math.sin(a)*r,-Math.cos(a)*r,.065+random()*.03]);}
        plant(shape('Bush 2',6300,j=>{j.leaves.size*=1.3;}),bushes,'#e8f0dc');
      }
      for(const mat of mats)mat.clippingPlanes=[roomCut];
      worldResources.push(...[...resources].filter(r=>!before.has(r)));
      shadowDirty=true;requestPaint();
    };
    if(treeModule)return void queueMicrotask(grow);
    treeLoading??=import(treesURL).then(m=>treeModule=m);
    treeLoading.then(grow,error=>{treeLoading=null;console.warn('QC21 trees',error)});
  }
  function woodlandForms(random){
    const [sheet,x]=canvas(256,512);x.fillStyle='#75644e';x.fillRect(0,0,256,512);
    for(let i=0;i<540;i++){
      const px=random()*256,y=random()*512,length=22+random()*180;
      x.strokeStyle=i%3?'#2b2a2080':'#b9a38364';x.lineWidth=.5+random()*2.4;x.beginPath();x.moveTo(px,y);
      x.bezierCurveTo(px+random()*7-3,y+length*.3,px+random()*10-5,y+length*.7,px+random()*7-3,y+length);x.stroke();
    }
    const bark=texture(sheet),wood=material({color:'#b0a58e',map:bark,bumpMap:bark,bumpScale:.13,roughness:.97});
    // Photographed bark replaces the drawn sheet once its maps decode.
    scanSurface(wood,'bark_brown_02',[2,4],{color:'#a39c8c',normal:1,roughness:.95,rotate:Math.PI/2,ext:'webp'});
    function tapered(curve,radius,segments){
      const source=new THREE.TubeGeometry(curve,segments,radius,10,false),p=source.attributes.position,uv=source.attributes.uv;
      const positions=Array.from(p.array),uvs=Array.from(uv.array),indices=Array.from(source.index.array),v=new THREE.Vector3();
      for(let i=0;i<p.count;i++){
        const t=uv.getX(i),center=curve.getPointAt(t),scale=.2+.8*Math.pow(1-t,.72);
        v.fromBufferAttribute(p,i).sub(center).multiplyScalar(scale).add(center);
        positions[i*3]=v.x;positions[i*3+1]=v.y;positions[i*3+2]=v.z;
      }
      for(const end of [0,1]){
        const center=curve.getPointAt(end),base=positions.length/3,ring=end*segments*11;
        positions.push(center.x,center.y,center.z);uvs.push(.5,end);
        for(let j=0;j<10;j++)end?indices.push(base,ring+j+1,ring+j):indices.push(base,ring+j,ring+j+1);
      }
      source.dispose();
      const shape=keep(new THREE.BufferGeometry());shape.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      shape.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));shape.setIndex(indices);shape.computeVertexNormals();return shape;
    }
    const trunkCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(-.35,5,.22),new THREE.Vector3(.46,10,-.3),new THREE.Vector3(.75,16,.6)]);
    const forkCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(.6,1.8,.12),new THREE.Vector3(2.2,4.1,-.25),new THREE.Vector3(2.9,5.2,.2)]);
    const trunks=keep(new THREE.InstancedMesh(tapered(trunkCurve,1.02,22),wood,3));
    const forks=keep(new THREE.InstancedMesh(tapered(forkCurve,.39,14),wood,6)),d=new THREE.Object3D(),f=new THREE.Object3D();
    const anchors=[[-14.5,-11.5,1.02,1.07],[13.1,-12.8,.88,1.19],[-8.7,-20.3,.7,.78]];
    anchors.forEach(([x,z,w,h],i)=>{
      d.position.set(x,worldGroundHeight(2,x,z)-.18,z);d.rotation.set(0,i*1.71+.4,0);d.scale.set(w,h,w);d.updateMatrix();trunks.setMatrixAt(i,d.matrix);
      for(let j=0;j<2;j++){
        const join=trunkCurve.getPointAt(.34+j*.19).applyMatrix4(d.matrix);f.position.copy(join);f.rotation.set(0,i*1.71+(j?2.6:-.8),0);
        f.scale.set(w,h*.9,w);f.updateMatrix();forks.setMatrixAt(i*2+j,f.matrix);
      }
    });
    scenery.add(trunks,forks);
  }
  // Three shared rounded silhouettes form low irregular banks. Surface grain
  // is restrained; emissive lava exists only in separate connected channels.
  function crags(reef,lava,random,part){
    const stone=material({roughness:lava?.96:.94}),banks=plantedBanks(reef,lava);
    stone.customProgramCacheKey=()=>lava?'basalt-bank-v2':reef?'limestone-bank-v2':'moss-bank-v2';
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
        float veins=mineral(uvStone*1.47+mineral(uvStone*4.6)*.2);
        float detail=mineral(uvStone*12.)*.22+grain*.12+veins*.2;
        diffuseColor.rgb*=.67+detail*.72;
        diffuseColor.rgb*=.72+smoothstep(-5.7,-3.,stoneP.y)*.28;
        ${!lava&&!reef?`
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.095,.15,.067),smoothstep(.48,.72,veins)*.36);
        `:``}
        ${lava?`
          diffuseColor.rgb*=.89+.11*sin(stoneP.y*18.+veins*2.);
        `:``}
      `);
    };
    const d=new THREE.Object3D(),p=new THREE.Vector3();
    for(let variant=0;variant<3;variant++){
      const shape=keep(new THREE.SphereGeometry(1,12,8)),pos=shape.attributes.position;
      for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i);const amount=.9+.12*Math.sin(p.x*4.2+variant*2.1)*Math.cos(p.z*5.1-p.y*3.3);
        p.multiplyScalar(amount);if(lava)p.y=Math.round(p.y*10)/10;pos.setXYZ(i,p.x,p.y,p.z);
      }
      shape.computeVertexNormals();
      const rocks=keep(new THREE.InstancedMesh(shape,stone,reef?18:20));scenery.add(rocks);
      for(let i=0;i<rocks.count;i++){
        const bank=banks[(i+variant*2)%banks.length],a=i*2.39996+variant,r=.5+(i%4)*.82;
        const x=bank.x+Math.sin(a)*r,z=bank.z+Math.cos(a)*r,h=.46+random()**2*(lava?2.1:1.6);
        const inset=Math.min(1,20/Math.hypot(x,z));
        d.position.set(x*inset,worldGroundHeight(reef?3:lava?4:2,x*inset,z*inset)+h*.25,z*inset);d.scale.set(1.1+random()*1.45,h,.85+random()*1.35);
        d.rotation.set((random()-.5)*.17,a,(random()-.5)*.13);d.updateMatrix();rocks.setMatrixAt(i,d.matrix);
        rocks.setColorAt(i,new THREE.Color(reef?'#687b78':lava?'#353236':'#515b46').multiplyScalar(.75+random()*.38));
      }
    }
    if(!lava)bankPlants(reef,random,banks);
    if(reef){
      for(let i=0;i<12;i++){
        const bank=banks[i%banks.length],x=bank.x+Math.sin(i*2.4)*2.2,z=bank.z+Math.cos(i*2.4)*2.2;
        const color=['#aa7067','#855c73','#bc9676','#5f7681'][i%4];
        function branch(x,y,z,yaw,tilt,length,depth){
          const dx=Math.sin(tilt)*Math.cos(yaw)*length,dy=Math.cos(tilt)*length,dz=-Math.sin(tilt)*Math.sin(yaw)*length;
          const w=.075*length+.018;
          part('column',color,x+dx*.5,y+dy*.5,z+dz*.5,w,length+.05,w,'matte',0,yaw,-tilt);
          if(!depth)return;
          for(const sign of [-1,1])branch(x+dx,y+dy,z+dz,yaw+sign*.43,tilt+sign*(.28+random()*.3),length*(.62+random()*.12),depth-1);
        }
        for(let stem=-1;stem<=1;stem++)branch(x,worldGroundHeight(3,x,z)+.04,z,i*.8,stem*.45,1+random()*.7,2);
      }
    }
  }
  function lavaChannels(random){
    const crust=material({color:'#171619',roughness:.98}),heat=material({color:'#332321',roughness:.92,
      emissive:'#ffffff',emissiveIntensity:.86,vertexColors:true});emits(heat,1);
    motions.push(t=>heat.emissiveIntensity=.88+.17*Math.sin(t*2.1));
    heat.customProgramCacheKey=()=> 'fractured-local-heat-v3';
    heat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance*=vColor;
      `);
    };
    const paths=[[[11.7,-9.3],[14,-10.6],[16,-10],[18,-12],[21,-12.8]],
      [[-12.5,-8.7],[-14.8,-9.8],[-15.5,-12.8],[-18,-14],[-20.4,-16.1]],
      [[-14.8,-9.8],[-17,-8.4],[-19.2,-9.1],[-22,-7.9]]]
      .map(path=>path.map(([x,z])=>{const inset=Math.min(1,22/Math.hypot(x,z));return[x*inset,z*inset]})
        .reduce((points,p)=>{const previous=points.at(-1);if(previous&&Math.hypot(p[0]-previous[0],p[1]-previous[1])<.6)points[points.length-1]=p;else points.push(p);return points},[]));
    const fractures=paths.map(path=>{
      const points=[];
      for(let i=0;i<path.length-1;i++){
        const [x,z]=path[i],[endX,endZ]=path[i+1],dx=endX-x,dz=endZ-z,length=Math.hypot(dx,dz),steps=Math.max(1,Math.round(length/.7));
        for(let j=0;j<steps;j++){
          const t=j/steps,shift=j?(random()-.5)*Math.min(.42,length/steps*.5):0;
          points.push({x:x+dx*t-dz/length*shift,z:z+dz*t+dx/length*shift,
            width:.12+random()*.14,core:.018+random()*.067,hot:random()**2});
        }
      }
      const [x,z]=path.at(-1);points.push({x,z,width:.055,core:.005,hot:.04});return points;
    });
    for(const hot of [false,true]){
      const positions=[],indices=[],colors=[];
      fractures.forEach(path=>{
        const base=positions.length/3;
        for(let j=0;j<path.length;j++){
          const p=path[j],before=path[Math.max(0,j-1)],after=path[Math.min(path.length-1,j+1)];
          const dx=after.x-before.x,dz=after.z-before.z,length=Math.hypot(dx,dz),w=hot?p.core:p.width;
          for(const sign of [-1,1]){
            const x=p.x-sign*dz/length*w,z=p.z+sign*dx/length*w;
            positions.push(x,worldGroundHeight(4,x,z)+(hot?.058:.047),z);
            if(hot){
              const color=new THREE.Color('#76260f').lerp(new THREE.Color('#dc621b'),p.hot);
              if(p.hot>.85)color.lerp(new THREE.Color('#f6a344'),(p.hot-.85)*4);
              colors.push(color.r,color.g,color.b);
            }
          }
          if(j<path.length-1){const n=base+j*2;indices.push(n,n+1,n+2,n+1,n+3,n+2);}
        }
      });
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();
      if(hot)geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      mesh(geo,hot?heat:crust,scenery);
    }
    const embers=[];
    const sparks=rng(312);
    for(let i=0;i<90;i++)embers.push(sparks()*18-9,-5.1+sparks()*2,-11-sparks()*7);
    for(let i=0;i<74;i++){
      const path=paths[i%paths.length],point=path[Math.floor(random()*path.length)];
      const x=point[0]+(random()-.5)*1.8,z=point[1]+(random()-.5)*1.8;
      embers.push(x,worldGroundHeight(4,x,z)+.3+random()**2*3.4,z);
    }
    const geo=keep(new THREE.BufferGeometry());geo.setAttribute('position',new THREE.Float32BufferAttribute(embers,3));
    drift(geo,'spark','#ffad55',.123);
  }
  function wilds(index,random,part){
    const reef=index===3,lava=index===4;
    crags(reef,lava,random,part);
    if(reef){
      // The reef rests on a seabed below the dry observatory deck.
      const sand=texture(turbulence(512,512,random));
      const bed=mesh(terrainGeometry(3),material({color:'#617e79',map:sand,bumpMap:sand,bumpScale:.065,roughness:.97}),scenery);
      bed.receiveShadow=true;bed.userData.keepFloor=true;
      observationFrame(true);
      swimmingSchool();reefRay();
    }
    if(!reef&&!lava){
      const glass=keep(new THREE.MeshPhysicalMaterial({color:'#73978a',metalness:.02,roughness:.32,clearcoat:.35,flatShading:true}));
      const surface=keep(new THREE.LatheGeometry([new THREE.Vector2(.92,-1),new THREE.Vector2(1,.51),new THREE.Vector2(.001,1)],6));
      const points=keep(new THREE.InstancedMesh(surface,glass,15)),d=new THREE.Object3D(),banks=plantedBanks(false,false);
      for(let i=0;i<points.count;i++){
        const bank=banks[[1,3,5][Math.floor(i/5)]],a=i*2.39996,h=.19+random()**2*.62;
        const x=bank.x+Math.sin(a)*.65,z=bank.z+Math.cos(a)*.65;
        d.position.set(x,worldGroundHeight(2,x,z)+h-.05,z);d.scale.set(.1+random()*.12,h,.14);
        d.rotation.set(random()*.3,a,.3-random()*.6);d.updateMatrix();points.setMatrixAt(i,d.matrix);
      }
      scenery.add(points);
    }
    if(lava){lavaChannels(random);return;}
    const motes=[];
    // Keep some particles in the forward viewing arc beyond the back rail.
    const near=rng(index+71);
    for(let i=0;i<64;i++)motes.push(near()*23-11.5,near()*6-4,-10-near()*6);
    for(let i=0;i<(reef?126:94);i++){
      const a=random()*Math.PI*2,r=14+random()*9;
      const x=Math.sin(a)*r,z=Math.cos(a)*r;motes.push(x,worldGroundHeight(index,x,z)+.8+random()*6.5,z);
    }
    const geo=keep(new THREE.BufferGeometry());
    geo.setAttribute('position',new THREE.Float32BufferAttribute(motes,3));
    drift(geo,reef?'bubble':'firefly',reef?'#abedf9':'#fff48c',reef?.135:.187);
  }
  function buildWorld(index){
    warming=drawDue=true;textureQueue=null;worldAsked=performance.now();
    stopMotion();barVideoStop?.();motions.length=0;roomTime.value=0;roomKind.value=index;
    festiveLights=null;worldIndex=index;
    scene.environment=environment;casinoRoom=null;casinoReflection=null;casinoProbeDirty=false;
    if(scenery){
      scenery.removeFromParent();
      for(const item of worldResources){resources.delete(item);item.dispose()}
    }
    releasePanorama();
    const old=new Set(resources);
    buildFrame(index);
    scenery=new THREE.Group();scene.add(scenery);
    const random=rng(1951+index);
    scene.background.set(index===1?'#020611':index===6?'#e0a679':index===7?'#05070b':'#070d11');
    // Open sky needs a warm, distant haze; every enclosed room keeps the dark one.
    scene.fog.color.set(index===6?'#e2ab84':'#070d11');scene.fog.near=index===6?75:43;scene.fog.far=index===6?175:82;
    // The Skyship's distant sister ship cruises about 100 units out.
    camera.far=index===6?230:index===7?130:100;camera.updateProjectionMatrix();
    globe.rotation.x=globe.rotation.z=0;skyship=null;manor=null;
    if(index!==6)roomFloor(index,random);
    if(index===6){
      skyship=window.QC21Skyship.build(THREE,{parent:scenery,keep,materials:skyshipMaterials(),roomTime,emits,
        floorY:-5.5,phone:softwareGL||matchMedia('(pointer:coarse)').matches});
      motions.push(...skyship.motions);
      for(const anchor of skyship.lightAnchors.slice(0,2)){
        const lamp=new THREE.PointLight('#ffc27a',14,16,2);lamp.position.copy(anchor);scenery.add(lamp);
      }
      // The ship rides a long, slow swell: the horizon sways, the deck stays put.
      motions.push(t=>{globe.rotation.z=.0065*Math.sin(.19*t)+.002*Math.sin(.47*t);globe.rotation.x=.004*Math.sin(.13*t+1.2);});
    }else if(index===7){
      manor=window.QC21Manor.build(THREE,{parent:scenery,keep,materials:manorMaterials(),roomTime,emits,floorY:-5.5,
        phone:softwareGL||matchMedia('(pointer:coarse)').matches,load:manorImage,
        onStrike:strike=>host.dispatchEvent(new CustomEvent('qc21-thunder',{bubbles:true,detail:{at:strike.at,big:strike.pulses>2}}))});
      motions.push(...manor.motions);
      // Two candlelit consoles and the chandelier flicker independently.
      manor.lightAnchors.forEach((anchor,i)=>{
        const lamp=new THREE.PointLight('#ffb066',i===2?16:12,i===2?20:14,2);lamp.position.copy(anchor);scenery.add(lamp);
        // The light sways with the flames, so shading in the room shifts.
        const home=lamp.position.clone();
        motions.push(t=>{lamp.intensity=(i===2?16:12)*(1+.09*Math.sin(7.3*t+i*2)+.05*Math.sin(13.1*t+i)+.04*Math.sin(2.1*t+i*4));
          lamp.position.set(home.x+.22*Math.sin(1.9*t+i*3)+.08*Math.sin(5.3*t+i),home.y+.1*Math.sin(4.1*t+i*2),home.z+.18*Math.sin(2.6*t+i*5));});
      });
    }else if(index===0){
      barCandles();
      casinoRoom=window.QC21CasinoRoom.build(THREE,{parent:scenery,keep,materials:casinoMaterials(),texture,floorY:-5.5,requestPaint});
      barStaff();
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
      }
      finishBatches();
    }
    // Cutaway is confined to the room. Cards, rails, the felt and the
    // camera remain in their own coordinate system and are never clipped.
    roomCut=new THREE.Plane(new THREE.Vector3(0,0,-1),10.35);
    scenery.traverse(o=>{
      if(!o.material||o.userData.keepFloor||o.userData.wholeBayCutaway)return;
      for(const mat of Array.isArray(o.material)?o.material:[o.material]){
        if(mat.userData.keepRoomShell)continue;
        if(o.position.y>-5.49&&mat!==woodMat&&mat!==railMat&&mat!==trimMat&&!mat.isShaderMaterial)mat.clippingPlanes=[roomCut];
      }
    });
    if(index!==0){
      const practicals={
        1:{color:'#d3e3ec',power:24,position:[5,2,-6],reach:16},
        2:{color:'#d7d7a4',power:18,position:[-9,5,-7],reach:18},
        3:{color:'#a5cfdb',power:23,position:[5,5,-8],reach:19},
        4:{color:'#ff884e',power:32,position:[-9,-3,-7],reach:17},
        5:{color:'#ffbd79',power:45,position:[0,-.65,-13],reach:22},
        6:{color:'#ffcf96',power:20,position:[10,6,-8],reach:22},
        7:{color:'#ffb066',power:22,position:[-6,0,-11],reach:18}
      },p=practicals[index];
      const side=new THREE.PointLight(p.color,p.power,p.reach,2);side.position.set(...p.position);scenery.add(side);
      if(index===5||index===4||index===7)motions.push(t=>{
        const beat=index===5?5.77:index===7?6.4:1.36;
        side.intensity=p.power*(1+.052*Math.sin(beat*t+Math.sin(1.43*t))+.024*Math.sin(beat*t*2.71));
      });
    }
    worldResources=[...resources].filter(item=>!old.has(item));
    worldLighting(index);casinoProbeDirty=true;
    view();
    if(index>=2&&index<=4||index===6)loadPanorama(index);
    else host.dataset.panorama=worlds[index];
  }
  function presentWorld(){
    globe.position.copy(camera.position);
    skyship?.update(camera.position);
    manor?.update(camera.position);
    roomCut.normal.set(-camera.position.x,0,-camera.position.z).normalize();
    const lights=festiveLights;
    if(lights)lights.visible=state.xmas!==false;
  }
  function paint() {
    frame = 0; if (!mounted || disposed || document.hidden || !width || !height) return;
    const away=hidden||state.visible===false;
    try {
      standIns.visible=away;
      // The composer has its own shader variants; prepare those, not the plain ones.
      if(away&&aoEnabled()&&!post&&postLoading)return;
      if(post!==warmedPost){warmedPost=post;warming=drawDue=true;}
      if((away||!rendered||warming||casinoProbeDirty)&&!prepare(away))return;
      if(away&&!drawDue)return settled();
      if(stepFocus(performance.now()))requestPaint();presentWorld();advanceRoom();casinoProbe();const moving=syncPieces();if(moving)requestPaint();if(shadowDirty){renderer.shadowMap.needsUpdate=true;shadowDirty=false;} draw(); frames++;drawDue=false;settled();if(away)return;
      if(!rendered){rendered=true;host.dataset.scene='ready';document.documentElement.classList.add('scene3d');host.dispatchEvent(new CustomEvent('qc21scene',{bubbles:true,detail:{ready:true,version:'2.2.0'}}));}
    }
    catch (error) {console.warn(error);fail(); }
  }
  function requestPaint() { if(!frame && mounted && !disposed && !document.hidden) frame=requestAnimationFrame(paint); }
  // ---- Getting ready without freezing ----
  // The first frame of a room needs about a hundred shader programs and its
  // textures. Built inside one frame they stopped the page for seconds, and
  // only once the player had tapped Take a seat. prepare() does the same work
  // in short steps, on the home screen where there is time for it, and says
  // true when a full frame can be drawn without waiting.
  let warming=true,drawDue=true,textureQueue=null,warmedPost=null,warmSince=0,prepared=false,worldAsked=0,seatAsked=0;
  let warmedTextures=new WeakMap();
  const timing={home:0,seat:0,world:0};
  function prepare(away){
    // Home stays smooth; a waiting player gets bigger steps. At the table a
    // software renderer gains nothing from small ones and only finishes later.
    const start=performance.now(),slice=away?10:softwareGL?1500:48;
    warmSince=warmSince||start;
    const again=()=>{
      if(!frame)frame=requestAnimationFrame(paint);
      // A world change keeps the old picture up; say why after a moment.
      if(!away&&rendered&&start-warmSince>350)host.dataset.preparing='true';
      return false;
    };
    // Never hold the table back for good: after 20 s on screen draw anyway.
    if(!away&&start-warmSince>20000){warming=false;warmSince=0;textureQueue=null;return true}
    const gl=renderer.getContext(),parallel=!!gl.getExtension('KHR_parallel_shader_compile');
    let waiting=0,started=0;
    const spent=()=>started>0&&performance.now()-start>slice;
    const hold=program=>{
      if(program?.qc21Ready)return true;
      if(spent()){waiting++;return true}
      if(!program){started++;drawDue=true;return false}
      if(!program.isReady()){waiting++;return true}
      // Without parallel compiling, asking for the link status is what makes
      // the browser finish this one program, so it counts against the step.
      if(!parallel){gl.getProgramParameter(program.program,gl.LINK_STATUS);started++}
      program.qc21Ready=true;return true;
    };
    // Walks a render without drawing or clearing, so the last picture stays.
    const rehearse=render=>{
      const clear=renderer.clear;
      renderer.qc21Hold=hold;renderer.clear=()=>{};
      try{render()}finally{renderer.qc21Hold=null;renderer.clear=clear}
      return waiting>0;
    };
    if(casinoProbeDirty){
      warming=true;
      if(rehearse(()=>casinoProbe(true)))return again();
    }
    if(!textureQueue){
      const seen=new Set();textureQueue=[];
      scene.traverse(object=>{
        for(const material of [].concat(object.material||[]))for(const key in material){
          const map=material[key];
          if(!map?.isTexture||!map.image||map.isRenderTargetTexture||map.isVideoTexture||seen.has(map)||warmedTextures.get(map)===map.version)continue;
          seen.add(map);textureQueue.push(map);
        }
      });
    }
    while(textureQueue.length){
      const map=textureQueue.pop();warmedTextures.set(map,map.version);renderer.initTexture(map);
      if(performance.now()-start>slice)return again();
    }
    textureQueue=null;
    if(casinoProbeDirty){casinoProbe();return again()}
    presentWorld();syncPieces();renderer.shadowMap.needsUpdate=true;
    if(rehearse(draw))return again();
    warming=false;warmSince=0;shadowDirty=true;return true;
  }
  // Records how long the player waited, for the Settings version line.
  function settled(){
    const now=performance.now(),away=hidden||state.visible===false;
    let changed=!prepared;
    if(!prepared)timing.home=Math.round(now);
    prepared=true;
    if(!away&&seatAsked){timing.seat=Math.max(1,Math.round(now-seatAsked));seatAsked=0;changed=true}
    if(!away&&worldAsked&&rendered){timing.world=Math.max(1,Math.round(now-worldAsked));changed=true}
    worldAsked=0;delete host.dataset.preparing;
    if(changed)host.dispatchEvent(new CustomEvent('qc21prepared',{bubbles:true,detail:{...timing}}));
  }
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
    if(!perimeter)return;
    for(let i=0;i<128;i++){
      const p=perimeter.at(i/128);
      for(const y of [-1.38,.66]){
        point.set(p.x*1.10,y,p.y*1.12-.5).applyMatrix4(camera.matrixWorldInverse);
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
      // Maker is outside #app. Suppress native mouse selection and drag
      // handling there too, including a second drag at the same position.
      if(e.cancelable)e.preventDefault();
      previewDrag={id:e.pointerId,x,y,yaw:previewYaw,pitch:previewPitch};
      host.setPointerCapture(e.pointerId);
    }else if(previewDrag?.id===e.pointerId){
      // A release may arrive beyond the last delivered move, especially on
      // a busy frame. Only a real release supplies a final position.
      if(e.type!=='pointermove'&&e.type!=='pointerup'){previewDrag=null;return}
      const [x,y]=localPoint(e.clientX,e.clientY);
      previewYaw=previewDrag.yaw+(previewDrag.x-x)*Math.PI/width;
      previewPitch=Math.max(.35,Math.min(1.15,previewDrag.pitch+(y-previewDrag.y)/height));
      if(e.type==='pointerup')previewDrag=null;
      previewCamera();
    }
  }
  function resize() {
    if(!host || !renderer || disposed) return;
    const w=Math.round(host.clientWidth),h=Math.round(host.clientHeight);if(!w||!h)return;
    const rect=host.getBoundingClientRect(),rot=document.documentElement.classList.contains('rot');
    const scale=(rot?rect.height:rect.width)/w||1;
    const compact=matchMedia('(pointer:coarse)').matches||Math.min(w,h)<550;
    // Bound fill cost on CPU rasterizers only. Keep physical GPUs at the
    // original phone/desktop density, including native Retina displays.
    // Tablets are touch devices too, but a 2.8M budget drew an iPad Pro at
    // about 1.4x instead of its native 2x. Phones keep their original budget.
    const tablet=compact&&Math.min(w,h)>=600;
    const budget=softwareGL?1000000:tablet?5600000:compact?2800000:8400000;
    // Browser zoom-out can expose more CSS pixels than the physical display.
    // Honour that density instead of supersampling a large virtual viewport.
    const density=window.devicePixelRatio||1;
    const target=compact||density<1?density:Math.max(1.35,density);
    const dpr=Math.min(target*scale,Math.sqrt(budget/(w*h)));
    const changed=w!==width||h!==height;
    if(changed)shadowDirty=true;
    if(changed&&rendered){rendered=false;host.dataset.scene='resizing';}
    // Update size and density together to avoid allocating an intermediate
    // framebuffer when rotating a phone or switching into Maker.
    if(changed||renderer.getPixelRatio()!==dpr){
      renderer.setDrawingBufferSize(w,h,dpr);
      if(post){post.composer.setPixelRatio(dpr);post.composer.setSize(w,h);}
    }
    width=w;height=h;camera.aspect=w/h;

    camera.clearViewOffset();
    if(state.preview){previewCamera();return}
    view();
  }
  function update(next={}) {
    const wasPreview=!!state.preview,wasAway=state.visible===false;state={...state,...next};if(next.look)state.look={...next.look};
    if(next.phase&&next.phase!==phase)ambientWake();phase=next.phase||phase;
    if(state.visible===false)seatAsked=0;else if(wasAway&&!state.preview)seatAsked=performance.now();
    if(!mounted||disposed)return;
    if(focusGoal()!==focus)requestPaint();
    if(wasPreview!==!!state.preview){previewDrag=null;previewYaw=0;previewPitch=.61;shadowDirty=warming=true;resize()}
    if(state.visible===false||state.preview){stopMotion();cancelGrab();pointers.clear();gesture=null;clearHud()}
    const L=state.look||{},keyString=JSON.stringify(L),lookChanged=keyString!==lastLook;
    if(lookChanged){
      lastLook=keyString;warming=true;
      const felt=cleanColor(L.felt,'#14764a');feltMat.color.set(felt).multiplyScalar(1.08);
      const nextTexture=['baize','velvet','linen','diamond','hex','topography','marble'].includes(L.texture)?L.texture:'baize';
      if(nextTexture!==feltKind){dropTexture(feltTexture);dropTexture(feltNormal);feltNormal=null;feltTexture=fabric(nextTexture);feltMat.map=feltMat.bumpMap=feltTexture;feltMat.normalMap=null;feltMat.needsUpdate=true;feltKind=nextTexture;scanFelt(nextTexture);}
      feltMat.roughness=L.texture==='marble'?.58:L.texture==='velvet'?.91:.97;feltMat.bumpScale=L.texture==='velvet'?.013:.032;
      const rail=cleanColor(L.rail,'#6b3a1a');woodMat.color.set(rail);railMat.color.set(rail).multiplyScalar(L.railMaterial==='wood'?.48:.37);
      railMat.map=railMat.bumpMap=L.railMaterial==='wood'?woodTexture:L.railMaterial==='carbon'?carbonTexture:L.railMaterial==='stone'?stoneTexture:L.railMaterial==='metal'?null:leatherTexture;
      railMat.bumpScale=L.railMaterial==='wood'?.045:L.railMaterial==='carbon'?.018:.035;
      if(L.railMaterial==='metal'||L.railMaterial==='stone'){railMat.color.set(rail).multiplyScalar(.64);railMat.metalness=L.railMaterial==='metal'?.77:.12;railMat.roughness=.29;}else{railMat.metalness=L.railMaterial==='carbon'?.24:.04;railMat.roughness=L.railMaterial==='suede'?.88:L.railMaterial==='wood'?.36:.47;}
      railMat.normalMap=railMat.roughnessMap=null;railMat.needsUpdate=true;scanRail(L.railMaterial);
      const trim=cleanColor(L.trim,'#ecd28e');trimMat.color.set(trim).lerp(new THREE.Color('#b59f7a'),.24);edgeMat.color.set(trim);edgeMat.emissive.set(cleanColor(L.lightColor,trim));
      const strength=Math.max(0,Math.min(100,+L.intensity||35))/100;edgeMat.emissiveIntensity=L.lighting==='off'?.15:.18+strength*.8;
      glow.color.set(cleanColor(L.lightColor,'#e7b768'));glow.intensity=10+strength*18;
      rim.color.set(['aurora','ocean','midnight'].includes(L.room)?cleanColor(L.lightColor,'#a2cbd9'):'#a2cbd9');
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
    if(worldIndex!==nextWorld){buildWorld(nextWorld);if(state.preview)previewCamera();shadowDirty=true}
    else if(lookChanged)worldLighting(nextWorld);
    if(lookChanged){
      stitchLines.visible=!!L.stitch;stitchLines.material.color.set(cleanColor(L.stitchColor,'#a98c5c'));
      finishEquipment(L);
      dressTable(worlds[nextWorld],cleanColor(L.trim,'#ecd28e'),cleanColor(L.lightColor,'#efcd90'));
    }
    const stamp=brand.material.map,ctx=stamp.image.getContext('2d');
    const titleKey=[state.name,nextWorld,L.trim].join('|');
    if(stamp.userData.titleKey!==titleKey){
      ctx.clearRect(0,0,1024,256);
      ctx.fillStyle=cleanColor(L.trim,'#f8d79b');ctx.textAlign='center';
      ctx.font=['bold 96px Georgia','bold 98px monospace','italic bold 104px Georgia',
        'bold 88px Arial','900 103px Georgia','italic bold 101px Georgia','italic 900 98px Georgia','italic bold 100px Georgia'];
      ctx.fillText(String(state.name||'Queen City 21').toUpperCase(),512,137,910);
      ctx.font='bold 46px system-ui';
      ctx.fillText(['GRAND CASINO','ASTRAL STATION','EVERDAWN GROVE','OCEAN OBSERVATORY','EMBER CITADEL','CHRISTMAS LODGE','SKYSHIP DECK','HAUNTED MANOR'][nextWorld].split('').join(' '),512,209,840);
      stamp.needsUpdate=true;stamp.userData.titleKey=titleKey;
    }
    const full=Math.max(1,Number(state.shoeTotal)||416);
    if(Number.isFinite(state.shoeRemaining)&&shoePile.userData.fill!==state.shoeRemaining/full){shoePile.userData.fill=state.shoeRemaining/full;const f=Math.max(0,Math.min(1,state.shoeRemaining/full));shoePile.scale.y=Math.max(.002,.755*f);shoePile.position.y=.32+.185*f;shoeLip.rotation.x=-Math.PI/2+Math.asin(.405*f);shoeLip.position.set(0,.39+.33*f,.32);shoePile.visible=shoeLip.visible=f>0;shadowDirty=true;}
    if(Number.isFinite(state.discarded)&&discardPile.userData.fill!==state.discarded/full){discardPile.userData.fill=state.discarded/full;const f=Math.max(0,Math.min(1,state.discarded/full));discardPile.scale.y=Math.max(.003,f);discardPile.position.y=.287+.31*f;discardTop.position.y=.292+.62*f;discardPile.visible=discardTop.visible=f>0;shadowDirty=true;}
    if(state.chipCounts){DEN.forEach((d,i)=>{const raw=Array.isArray(state.chipCounts)?state.chipCounts[i+2]:state.chipCounts[d];if(!Number.isFinite(raw))return;const total=Math.max(0,Math.min(40,Math.floor(raw))),loose=looseStacks.find(s=>s.index===i),reserve=loose?Math.min(loose.max,Math.floor(total/4)):0;if(rolls[i].count!==total-reserve||loose&&loose.mesh.count!==reserve){
        if(loose)loose.mesh.count=reserve;
        rolls[i].count=total-reserve;shadowDirty=true;
      }
    });}
    requestPaint();
  }
  function aoEnabled(){return aoWanted??(gpuKnown&&!softwareGL)}
  function disposePost(){
    if(!post)return;
    for(const pass of post.composer.passes)pass.dispose?.();
    post.composer.dispose();post=null;
  }
  function buildPost(){
    disposePost();
    if(!postModule||!renderer||!scene||!camera||disposed)return;
    const {EffectComposer,N8AOPass,OutputPass,SMAAPass,UnrealBloomPass}=postModule;
    const compact=matchMedia('(pointer:coarse)').matches||Math.min(width,height)<550;
    const composer=new EffectComposer(renderer),dpr=renderer.getPixelRatio();
    composer.setPixelRatio(dpr);
    const ao=new N8AOPass(scene,camera,Math.max(1,width*dpr),Math.max(1,height*dpr));
    // Tone mapping and sRGB happen once, in OutputPass. Phones use the
    // author's mobile setting: few samples at half resolution.
    ao.configuration.gammaCorrection=false;
    ao.setQualityMode(compact?'Performance':'Medium');
    ao.configuration.halfRes=compact;
    ao.configuration.aoRadius=.9;ao.configuration.distanceFalloff=1;ao.configuration.intensity=2.2;
    // Materials tone map themselves, as on screen, so toneMapped:false
    // fire, lamps and lava keep their look; OutputPass then only converts
    // to sRGB. Three applies per-material tone mapping to XR targets only.
    const output=new OutputPass(),toScreen=output.render.bind(output);
    output.render=(r,...rest)=>{const tone=r.toneMapping;r.toneMapping=THREE.NoToneMapping;try{toScreen(r,...rest)}finally{r.toneMapping=tone}};
    composer.addPass(ao);
    // Glow only where a light source marked the scene image (emits()):
    // brightness alone would also bloom white cards and chips.
    let bloom=null;
    if(UnrealBloomPass){
      bloom=new UnrealBloomPass(new THREE.Vector2(Math.max(1,width*dpr),Math.max(1,height*dpr)),.62,.55,0);
      bloom.highPassUniforms.tBeauty={value:null};
      bloom.materialHighPassFilter.fragmentShader=`uniform sampler2D tBeauty; varying vec2 vUv;
        void main(){vec4 s=texture2D(tBeauty,vUv);gl_FragColor=vec4(s.rgb*clamp(s.a-1.,0.,2.),1.);}`;
      bloom.materialHighPassFilter.needsUpdate=true;
      bloom.enabled=bloomWanted;composer.addPass(bloom);
    }
    composer.addPass(output);
    // Hardware MSAA does not apply inside the composer; SMAA restores
    // smooth edges on the final image.
    composer.addPass(new SMAAPass(Math.max(1,width*dpr),Math.max(1,height*dpr)));
    composer.setSize(Math.max(1,width),Math.max(1,height));
    post={composer,ao,bloom};
  }
  function loadPost(){
    if(!aoEnabled()||post||!renderer)return;
    const generation=epoch;
    postLoading=postLoading||import(postURL).then(m=>postModule=m);
    postLoading.then(()=>{
      if(disposed||generation!==epoch||!renderer||post||!aoEnabled())return;
      try{buildPost();requestPaint();}catch(error){console.warn(error);disposePost();aoWanted=false;}
    },error=>{console.warn(error);postLoading=null;});
  }
  function draw(){
    if(post&&aoEnabled()){
      const beauty=post.ao.beautyRenderTarget;
      if(beauty){beauty.isXRRenderTarget=true;beauty.texture.colorSpace=THREE.LinearSRGBColorSpace;}
      if(post.bloom)post.bloom.highPassUniforms.tBeauty.value=beauty?.texture||null;
      try{post.composer.render();return}
      catch(error){console.warn(error);disposePost();aoWanted=false;}
    }
    renderer.render(scene,camera);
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
  function visibility() { if(document.hidden){stopMotion();if(frame)cancelAnimationFrame(frame);frame=0;}else requestPaint(); }
  async function mount(element) {
    if(mounted&&host===element)return true;if(mountPromise)return mountPromise;
    motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
    host=typeof element==='string'?document.querySelector(element):element;
    if(!host)return false;const generation=++epoch;disposed=false;hidden=false;host.setAttribute('aria-hidden','true');host.dataset.scene='loading';
    mountPromise=(async()=>{
      try {
        THREE=await import(libraryURL);if(disposed||generation!==epoch)return false;
        // A bump-mapped surface seen edge-on can make a zero-length normal.
        // normalize(0) is NaN, and one NaN texel in the reflection probe
        // blurred the whole Ocean reflection to black. Fall back to the
        // unbumped normal there.
        const bumpFix='\n// qc21-normal-guard\nif(!(dot(normal,normal)>.25))normal=nonPerturbedNormal;';
        if(!THREE.ShaderChunk.normal_fragment_maps.includes('qc21-normal-guard'))THREE.ShaderChunk.normal_fragment_maps+=bumpFix;
        renderer=new THREE.WebGLRenderer({alpha:false,antialias:true,powerPreference:'default',failIfMajorPerformanceCaveat:false});
        const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
        const gpu=info?String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)||''):'';
        softwareGL=/swiftshader|llvmpipe|softpipe|software rasterizer/i.test(gpu);
        // Ambient occlusion starts by itself only on a GPU that names itself;
        // a hidden or generic renderer name (WebKit on Linux CI) keeps it off.
        gpuKnown=!!gpu&&!/^(webkit webgl|unknown|)$/i.test(gpu.trim());
        renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
        renderer.localClippingEnabled=true;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
        renderer.domElement.style.cssText='display:block;width:100%;height:100%;pointer-events:none';renderer.domElement.setAttribute('aria-hidden','true');
        renderer.domElement.addEventListener('webglcontextlost',e=>{
          e.preventDefault();if(disposed||generation!==epoch)return;
          disposePost();fail();releaseLostGraphics();
        });
        renderer.domElement.addEventListener('webglcontextrestored',()=>{
          if(disposed||generation!==epoch)return;
          try{
            scene.environment=environment=environmentMap();
            warmedTextures=new WeakMap();textureQueue=null;warming=drawDue=true;
            mounted=true;shadowDirty=true;casinoProbeDirty=worldIndex===0;rendered=false;paint();loadPost();
          }catch(error){console.warn(error);fail()}
        });
        host.appendChild(renderer.domElement);makeScene();makeWorld();setupModels();listen(true);mounted=true;width=height=0;resize();update(state);
        if(frame)cancelAnimationFrame(frame);paint();
        if(!mounted)return false;
        resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);loadPost();
        visibleObserver=new IntersectionObserver(entries=>{hidden=!entries[0]?.isIntersecting;motionChange()});visibleObserver.observe(host);
        motionPreference.addEventListener('change',motionChange);
        for(const type of ambientInputs)window.addEventListener(type,ambientWake,{passive:true,capture:true});
        motionChange();
        document.addEventListener('visibilitychange',visibility);window.addEventListener('resize',resize,{passive:true});
        return true;
      }catch(error){console.warn(error);if(generation!==epoch)return false;fail();if(renderer){renderer.dispose();renderer.domElement.remove()}return false;}
    })();
    return mountPromise;
  }
  function destroy(){
    stopMotion();motions.length=0;motionPreference?.removeEventListener('change',motionChange);motionPreference=null;
    for(const type of ambientInputs)window.removeEventListener(type,ambientWake,{capture:true});
    if(host)listen(false);observer?.disconnect();layoutObserver?.disconnect();document.querySelector('#table')?.removeEventListener('scroll',requestPaint);clearModels();clearHud();controls.clear();cancelGrab();pointers.clear();gesture=null;exploring=false;yaw=0;lookTilt=0;slideX=slideZ=0;distance=homeDistance=15;worldIndex=-1;barVideoStop?.();frameGroup=perimeter=null;festiveLights=null;scenery=null;worldResources=null;releasePanorama();
    samples=null;previewDrag=null;equipmentMats=null;casinoRoom=null;skyship=null;manor=null;casinoReflection=null;casinoProbeDirty=false;prepared=false;warming=drawDue=true;textureQueue=null;warmedPost=null;warmSince=seatAsked=worldAsked=0;environment=null;environmentSource=null;environmentTarget=null;epoch++;disposed=true;mounted=false;rendered=false;lastLook='';lastBack='';backTexture=null;rolls=[];looseStacks=[];chipMats=[];chipTextures=[];if(frame)cancelAnimationFrame(frame);frame=0;resizeObserver?.disconnect();visibleObserver?.disconnect();window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visibility);
    disposePost();resources.forEach(r=>r.dispose?.());resources.clear();renderer?.dispose();renderer?.domElement.remove();document.documentElement.classList.remove('scene3d');if(host)host.dataset.scene='off';mountPromise=null;
  }
  window.QC21Scene={mount,update,resize,destroy,setExplore,resetView,orbitBy,moveBy,zoomBy,get exploring(){return exploring},get barStaff(){return barStaffInfo?.()||null},
    get ready(){return mounted&&rendered&&!disposed},get prepared(){return mounted&&prepared&&!disposed},get timing(){return {...timing}},get version(){return '2.2.0'},
    // Geometry checks for the seated look/move contracts can hold the
    // betting framing; check_hand_focus.py covers the close framing.
    get handFocus(){return handFocusOn},
    set handFocus(value){handFocusOn=!!value;focusStart=0;requestPaint()},
    // Ambient occlusion: true or false forces it, null returns to automatic.
    get ao(){return{enabled:aoEnabled(),active:!!post,bloom:!!post?.bloom,quality:post?{samples:post.ao.configuration.aoSamples,halfRes:post.ao.configuration.halfRes}:null}},
    get bloom(){return{enabled:bloomWanted,active:!!post?.bloom?.enabled}},
    set bloom(value){bloomWanted=value!==false;if(post?.bloom)post.bloom.enabled=bloomWanted;requestPaint()},
    set ao(value){aoWanted=value===null||value===undefined?null:!!value;if(aoEnabled())loadPost();requestPaint()},
    get ambient(){return{...ambientPace,idle:Math.round(performance.now()-lastActivity),running:!!(motionTimer||motionFrame)}},
    set ambient(value){for(const key of ['slow','pause'])if(Number.isFinite(value?.[key]))ambientPace[key]=Math.max(0,value[key]);ambientWake()},
    get stats(){return renderer?{models:models.size,frames,softwareGL,pixels:renderer.domElement.width*renderer.domElement.height,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,handFocus:focus,handFocusFit:focusFit}:null},
    project(x,y,z){if(!camera||!THREE)return null;camera.updateMatrixWorld();const v=new THREE.Vector3(x,y,z).project(camera);return {x:(v.x+1)*50,y:(1-v.y)*50}},
    pick,
    anchor(name){if(!camera||!THREE)return null;
      const item=controls.get(name);
      if(item){const p=projectPoint(item.point);return {x:100*p.x/width,y:100*p.y/height,world:item.point.toArray()}}
      const object=name==='shoe'?shoeLip:name==='discard'?discardTop:models.get(name)?.root;if(!object)return null;object.updateWorldMatrix(true,false);camera.updateMatrixWorld();const point=object.getWorldPosition(new THREE.Vector3()),v=point.clone().project(camera);return{x:(v.x+1)*50,y:(1-v.y)*50,world:point.toArray()}},
    redraw:requestPaint
  };
})();
