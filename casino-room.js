/* Queen City 21 — Grand Casino interior.
 * A world-space room, built from shared geometry and instanced furnishings.
 * It owns no cards, controls or game state. All disposable resources are
 * registered through the renderer's keep() callback.
 */
(() => {
  'use strict';

  function build(THREE, options) {
    const {parent, keep, materials = {}, floorY = -5.5} = options;
    const group = new THREE.Group();
    group.name = 'grand-casino-interior';
    parent.add(group);
    const geometries = new Map(), batches = new Map(), lightAnchors = [], contacts = [];
    const transform = new THREE.Object3D();
    // The modelled bottle cabinet stays as the fallback until the
    // photographic back bar has decoded; the renderer swaps them.
    const legacyBar = new THREE.Group();
    legacyBar.name = 'casino-modelled-back-bar';
    group.add(legacyBar);
    let target = 'room';
    let seed = 41027;
    const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
    const mat = (name, values, physical = false) => materials[name] ||
      keep(new (physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)(values));
    const finish = {
      walnut: mat('walnut', {color:'#4a2d20', roughness:.46}),
      stone: mat('stone', {color:'#c8bead', roughness:.4}),
      plaster: mat('plaster', {color:'#d7cbb7', roughness:.91}),
      velvet: mat('velvet', {color:'#30463d', roughness:.97}),
      upholstery: mat('upholstery', {color:'#634737', roughness:.67}),
      brass: mat('brass', {color:'#ad8c58', roughness:.35, metalness:.75}),
      glass: mat('glass', {color:'#aab9be', roughness:.15, metalness:.1,
        transparent:true, opacity:.12, depthWrite:false}),
      dark: keep(new THREE.MeshStandardMaterial({color:'#171b1a', roughness:.56, metalness:.12})),
      recess: keep(new THREE.MeshStandardMaterial({color:'#201b16', roughness:.92})),
      mirror: keep(new THREE.MeshStandardMaterial({color:'#aab4ac', roughness:.22, metalness:.93})),
      shade: keep(new THREE.MeshStandardMaterial({color:'#eee0c7', roughness:.73,
        emissive:'#ffe0b0', emissiveIntensity:.26})),
      opal: keep(new THREE.MeshPhysicalMaterial({color:'#f3dcbc', roughness:.32, clearcoat:.6,
        clearcoatRoughness:.2, emissive:'#ffc98a', emissiveIntensity:.55})),
      seam: keep(new THREE.MeshStandardMaterial({color:'#a79573', roughness:.84})),
      label: keep(new THREE.MeshStandardMaterial({color:'#d5c9a9', roughness:.9})),
      bottleGreen: keep(new THREE.MeshPhysicalMaterial({color:'#244a36', roughness:.2,
        metalness:.02, clearcoat:.85, clearcoatRoughness:.16})),
      bottleAmber: keep(new THREE.MeshPhysicalMaterial({color:'#694323', roughness:.23,
        metalness:.02, clearcoat:.9, clearcoatRoughness:.18})),
      bottleSmoke: keep(new THREE.MeshPhysicalMaterial({color:'#3c4a46', roughness:.2,
        metalness:.02, clearcoat:.85, clearcoatRoughness:.14})),
      sky: materials.sky || keep(new THREE.MeshBasicMaterial({color:'#101c2a', side:THREE.BackSide})),
      skyline: keep(new THREE.MeshStandardMaterial({color:'#101b27', roughness:.97})),
      skylineFar: keep(new THREE.MeshStandardMaterial({color:'#1a2736', roughness:1})),
      windowWarm: keep(new THREE.MeshBasicMaterial({color:'#8a7654', toneMapped:true})),
      windowCool: keep(new THREE.MeshBasicMaterial({color:'#405a72', toneMapped:true})),
      cove: keep(new THREE.MeshStandardMaterial({color:'#e4d5b8', roughness:.66,
        emissive:'#ffdab0', emissiveIntensity:.42}))
    };
    // Cylindrical joinery uses its own axial UV finish. Applying the flat
    // panels' world projection across a flute can create visible striping.
    finish.walnutFluted=materials.walnutFluted||finish.walnut;
    finish.walnutVertical=materials.walnutVertical||finish.walnut;
    finish.slab=materials.slab||finish.stone;
    // The roof stays complete when the seated camera looks up. Keep its
    // finish separate so the front cutaway still applies to the wall plaster.
    finish.ceiling=keep(finish.plaster.clone());
    finish.ceiling.userData.keepRoomShell=true;
    for(const [name,source] of [['ceilingRib','plaster'],['ceilingTrim','brass'],['ceilingCove','cove']]) {
      finish[name]=keep(finish[source].clone());
      finish[name].userData.keepRoomShell=true;
    }

    function geometry(key, make) {
      if (!geometries.has(key)) geometries.set(key, keep(make()));
      return geometries.get(key);
    }
    function roundedBox(w, h, d, radius = .045) {
      const r = Math.min(radius, w*.21, h*.21, d*.21);
      // Keep the curved face outline; small edge breaks need only one bevel
      // segment. Explicitly larger furniture/counter bevels retain both.
      const bevelSegments = radius < .06 ? 1 : 2;
      const key = ['box',w,h,d,r,bevelSegments].join('/');
      return geometry(key, () => {
        const x = w*.5-r, y = h*.5-r, c = r*.45;
        const shape = new THREE.Shape();
        shape.moveTo(-x+c,-y);shape.lineTo(x-c,-y);
        shape.quadraticCurveTo(x,-y,x,-y+c);shape.lineTo(x,y-c);
        shape.quadraticCurveTo(x,y,x-c,y);shape.lineTo(-x+c,y);
        shape.quadraticCurveTo(-x,y,-x,y-c);shape.lineTo(-x,-y+c);
        shape.quadraticCurveTo(-x,-y,-x+c,-y);
        const geo = new THREE.ExtrudeGeometry(shape, {depth:d-2*r,
          bevelEnabled:true, bevelSize:r, bevelThickness:r, bevelSegments, curveSegments:3, steps:1});
        geo.translate(0,0,-d*.5+r);
        return geo;
      });
    }
    const unitBox = geometry('unit-box', () => new THREE.BoxGeometry());
    const unitColumn = geometry('unit-column', () => new THREE.CylinderGeometry(1,1,1,24));
    const fineColumn = geometry('fine-column', () => new THREE.CylinderGeometry(1,1,1,12));
    function add(geo, style, position, rotation = [0,0,0], scale = [1,1,1], shadow = false) {
      const material = typeof style === 'string' ? finish[style] : style;
      const key = `${geo.uuid}/${material.uuid}/${shadow}/${target}`;
      if (!batches.has(key)) batches.set(key, {geo, material, items:[], shadow, target});
      transform.position.set(...position);transform.rotation.set(...rotation);
      transform.scale.set(...scale);transform.updateMatrix();
      batches.get(key).items.push(transform.matrix.clone());
    }
    function box(w,h,d,style,x,y,z,ry=0,shadow=false,r=.045) {
      // Tiny edge breaks on non-shadow trim do not need a distinct extruded
      // mesh. Shared boxes keep their exact extents, placement and material.
      const smallest = Math.min(w,h,d), bevel = Math.min(r,smallest*.21);
      if(!shadow&&smallest<=.16&&bevel<=.02) {
        add(unitBox,style,[x,y,z],[0,ry,0],[w,h,d]);
        return;
      }
      add(roundedBox(w,h,d,r),style,[x,y,z],[0,ry,0],[1,1,1],shadow);
    }
    function rod(radius,height,style,x,y,z,rotation=[0,0,0],shadow=false) {
      add(radius<.08?fineColumn:unitColumn,style,[x,y,z],rotation,[radius,height,radius],shadow);
    }
    function profile(name,points,segments=32) {
      return geometry(name, () => new THREE.LatheGeometry(points.map(([x,y])=>new THREE.Vector2(x,y)),segments));
    }
    function ring(radius,tube,style,x,y,z,rotation=[Math.PI/2,0,0],shadow=false) {
      add(geometry(`ring/${radius}/${tube}`,()=>new THREE.TorusGeometry(radius,tube,6,48)),
        style,[x,y,z],rotation,[1,1,1],shadow);
    }
    function atWall(side, x, y, inset) {
      const a=side*Math.PI*.5, localZ=-21+inset;
      return [x*Math.cos(a)+localZ*Math.sin(a),y,localZ*Math.cos(a)-x*Math.sin(a)];
    }
    function panel(side,x,y,inset,w,h,d,style,shadow=false,r=.045) {
      const [px,py,pz]=atWall(side,x,y,inset);
      box(w,h,d,style,px,py,pz,side*Math.PI*.5,shadow,r);
    }
    function contact(x,z,width,depth,yaw=0) {
      contacts.push({x,z,width,depth,yaw});
    }
    // Fixed diffuse spill and crevice shading belong to the stationary room.
    // Shared stamps supply the soft transitions without more dynamic lights,
    // shadow maps or per-frame work. Their extents stay on solid joinery.
    const stampGeometry=geometry('wall-stamp',()=>new THREE.PlaneGeometry(1,1));
    function stampMaterial(color,opacity,glow=false){
      const w=32,h=64,pixels=new Uint8Array(w*h*4);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const nx=(x+.5)*2/w-1,ny=(y+.5)*2/h-1;
        const falloff=Math.pow(Math.max(0,1-nx*nx),glow?1.5:.25)*Math.pow(Math.max(0,1-ny*ny),glow?2:1.2);
        const i=(y*w+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=255;pixels[i+3]=Math.round(falloff*255);
      }
      const map=keep(new THREE.DataTexture(pixels,w,h,THREE.RGBAFormat));
      map.magFilter=map.minFilter=THREE.LinearFilter;map.needsUpdate=true;
      return keep(new THREE.MeshBasicMaterial({map,color,opacity,transparent:true,depthWrite:false,
        toneMapped:false,blending:glow?THREE.AdditiveBlending:THREE.NormalBlending}));
    }
    finish.wallGlow=stampMaterial('#ffd5a3',.16,true);
    finish.crevice=stampMaterial('#080604',.38);
    finish.shelfSpill=stampMaterial('#ffb466',.22,true);

    // Quiet exterior depth seen only through the glazed bays. The skyline is
    // layered outside the actual room; it never follows the play camera.
    const sky = new THREE.Mesh(geometry('night-sky',()=>new THREE.CylinderGeometry(42,42,55,64,1,true)),finish.sky);
    sky.position.y=9;sky.name='casino-night';group.add(sky);
    // A supplied panorama replaces the distant box city. Still consume its
    // seeded samples so selecting a different exterior never rearranges the
    // furnishings. The renderer owns asynchronous loading and map lifetime.
    const exterior=materials.sky?()=>{}:add;
    for(let side=0;side<4;side++) {
      const a=side*Math.PI*.5;
      for(let i=0;i<18;i++) {
        const localX=-31+i*3.55+(random()-.5), far=i%3===0;
        const width=1.6+random()*2.4, height=4+random()*12, depth=2+random()*2;
        const localZ=-29-(far?8:0)-random()*2;
        const place=(x,y,z)=>[x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a)];
        exterior(unitBox,far?'skylineFar':'skyline',place(localX,floorY+height*.5,localZ),[0,a,0],[width,height,depth]);
        // A recessed rooftop and narrow frames keep distant silhouettes from
        // being a ring of identical glowing blocks.
        if(i%4===0)exterior(unitBox,'skyline',place(localX,floorY+height+.35,localZ),[0,a,0],[width*.57,.7,depth*.63]);
        const rows=Math.floor(height/.72),cols=width>2.6?4:3;
        for(let row=0;row<rows;row++)for(let col=0;col<cols;col++) {
          if(random()<.68)continue;
          exterior(unitBox,(row+i)%4?'windowWarm':'windowCool',
            place(localX+(col-(cols-1)*.5)*width/(cols+1),floorY+.45+row*.72,localZ+depth*.5+.012),
            [0,a,0],[width/(cols+1)*.37,.21,.018]);
        }
      }
    }

    // Continuous room structure, with recessed panels, real wall thickness,
    // fine stepped cornices and separate glazing behind the stone reveals.
    const bayCenters=[-16.8,-8.4,0,8.4,16.8];
    // The backing covers the zoomed-out upward view beyond the front
    // cutaway. Its back face still disappears from the overhead Maker.
    add(geometry('ceiling',()=>new THREE.PlaneGeometry(48,48)),
      'ceiling',[0,13.6,0],[Math.PI/2,0,0]);
    // Shallow coffers follow half of each wall bay. The lowest fillet is
    // above the closest safe eye, and the open top preserves the Maker view.
    const moulding=geometry('ceiling-moulding',()=>{
      const geo=new THREE.BoxGeometry(),indices=[];
      for(const face of geo.groups)if(face.materialIndex!==2)
        for(let i=face.start;i<face.start+face.count;i++)indices.push(geo.index.array[i]);
      geo.setIndex(indices);geo.clearGroups();return geo;
    });
    for(let line=-5;line<=5;line++)for(const across of [false,true]) {
      const at=line*4.2;
      const strip=(offset,y,width,height,style)=>add(moulding,style,
        across?[0,y,at+offset]:[at+offset,y,0],
        [0,across?Math.PI/2:0,0],[width,height,42]);
      strip(0,13.5825,.34,.025,'ceilingRib');
      strip(0,13.5575,.18,.045,'ceilingRib');
      strip(0,13.526,.035,.012,'ceilingTrim');
      for(const offset of [-.195,.195])strip(offset,13.576,.04,.012,'ceilingCove');
    }
    for(let side=0;side<4;side++) {
      panel(side,0,floorY+.34,0,42.3,.68,.64,'stone');
      panel(side,0,floorY+1.75,-.03,42.3,2.2,.45,'walnut');
      panel(side,0,floorY+2.91,.2,42.25,.2,.53,'walnut');
      panel(side,0,floorY+3.04,.23,42.2,.055,.49,'brass');
      for(const [y,h,d,inset] of [[12.05,.55,.75,.1],[12.44,.17,.95,.22],[12.76,.28,1.18,.32],[13.09,.12,1.52,.45]])
        panel(side,0,y,inset,42.4,h,d,'plaster');
      panel(side,0,12.90,.61,42.32,.045,.15,'cove');
      panel(side,0,13.44,-.1,42.6,.53,2.4,'plaster');

      for(let bay=0;bay<bayCenters.length;bay++) {
        const x=bayCenters[bay], backBar=side===0&&Math.abs(x)<9;
        // Wainscot is built as a recessed panel inside four distinct rails.
        panel(side,x,floorY+1.76,.23,7.7,1.77,.08,'recess');
        panel(side,x,floorY+1.76,.31,7.34,1.43,.12,'walnut');
        for(const dx of [-3.77,3.77])panel(side,x+dx,floorY+1.76,.39,.09,1.63,.08,'walnutVertical');
        for(const y of [floorY+.98,floorY+2.53])panel(side,x,y,.39,7.6,.085,.08,'walnut');
        if(!backBar) {
          // Reveals frame a real opening; no opaque backing hides the city.
          for(const dx of [-3.68,3.68])panel(side,x+dx,4.73,-.16,.22,13.72,.66,'recess');
          for(const y of [-2.13,11.59])panel(side,x,y,-.16,7.76,.22,.66,'recess');
          panel(side,x,4.73,-.23,7.2,13.31,.035,'glass',false,.004);
          for(const dx of [-3.77,3.77])panel(side,x+dx,4.73,.09,.23,13.72,.46,'stone');
          for(const y of [-2.13,11.59])panel(side,x,y,.09,7.76,.23,.46,'stone');
          for(const dx of [-3.54,-1.18,1.18,3.54]) {
            panel(side,x+dx,4.71,.19,.09,13.47,.16,'dark');
            panel(side,x+dx+.052,4.71,.28,.018,13.46,.026,'brass',false,.002);
          }
          for(const y of [-1.99,2.84,8.15,11.39])panel(side,x,y,.2,7.15,.085,.16,'dark');
          panel(side,x,10.12,.2,7.13,.038,.13,'brass',false,.005);
          panel(side,x,-2.25,.39,7.92,.18,.9,'stone');
        } else panel(side,x,4.7,-.1,8.45,14.5,.48,'plaster');
      }

      for(let bay=0;bay<6;bay++) {
        const x=-21+bay*8.4;
        panel(side,x,3.38,.45,.94,17.13,.91,'stone');
        panel(side,x,3.38,1.01,.72,16.87,.14,'walnutVertical');
        // The flute rhythm catches changing light without a fake grain shader.
        for(let flute=-2;flute<=2;flute++) {
          const [px,py,pz]=atWall(side,x+flute*.127,3.37,1.115);
          rod(.041,16.33,'walnutFluted',px,py,pz);
        }
        for(const y of [floorY+.21,-2.46,11.74])panel(side,x,y,.63,1.23,.22,1.16,'stone');
        for(const y of [-2.29,11.9])panel(side,x,y,.73,1.17,.055,1.13,'brass');
        if(bay===0||bay===5)continue;
        const a=side*Math.PI*.5;
        panel(side,x,3.0,1.18,.43,2.14,.12,'brass');
        const p=atWall(side,x,3.07,1.46);
        rod(.165,1.76,'shade',...p);
        for(const dy of [-.94,.94])rod(.236,.115,'brass',p[0],p[1]+dy,p[2]);
        // Narrow protective ribs reveal the lamp's cylinder and milk glass.
        for(const dx of [-.12,.12]) {
          const q=atWall(side,x+dx,3.07,1.64);
          rod(.013,1.72,'brass',...q);
        }
        lightAnchors.push({kind:'sconce',position:atWall(side,x,3.05,1.95),
          color:'#ffdab0',intensity:10,distance:10});
        add(stampGeometry,'wallGlow',atWall(side,x,3.30,1.084),[0,a,0],[.70,5.2,1]);
      }
    }

    // The back bar is full-height joinery. Tapered bottles, recessed shelves
    // and reflected recesses share an architectural rhythm with the room.
    box(16.6,12.9,.55,'walnut',0,.88,-20.35,0,false,.09);
    target='legacy';
    box(16.12,12.35,.18,'recess',0,1.0,-19.99);
    for(const x of [-8.22,8.22])box(.43,13.27,.96,'walnutVertical',x,.99,-20.0);
    const shelfLevels=[.54,2.58,4.62];
    const bottleGeo=profile('bottle',[[0,0],[.143,0],[.161,.055],[.161,.59],[.151,.69],[.088,.79],[.067,.84],[.067,1.10],[.081,1.12],[.081,1.16],[0,1.16]],12);
    const decanterGeo=profile('decanter',[[0,0],[.19,0],[.22,.06],[.22,.47],[.19,.61],[.082,.72],[.075,.93],[.09,.96],[0,.96]],12);
    const labelGeo=geometry('bottle-label',()=>new THREE.CylinderGeometry(.162,.162,.30,12,1,true));
    for(let bay=-2;bay<=2;bay++) {
      const x=bay*3.17;
      box(2.87,8.5,.06,'mirror',x,2.94,-19.85,0,false,.006);
      for(const dx of [-1.52,1.52]) {
        box(.145,9.0,.48,'walnutVertical',x+dx,2.99,-19.67);
        box(.032,8.77,.025,'brass',x+dx,2.99,-19.41,0,false,.004);
      }
      for(let row=0;row<shelfLevels.length;row++) {
        const y=shelfLevels[row];
        box(3.04,.15,1.22,'walnut',x,y,-19.26,0,true,.025);
        box(2.98,.04,.055,'brass',x,y-.08,-18.65,0,false,.006);
        box(2.89,.04,.09,'cove',x,y+.095,-19.68,0,false,.006);
        add(stampGeometry,'crevice',[x,y-.18,-19.813],[0,0,0],[2.85,.28,1]);
        for(let k=0;k<7;k++) {
          const px=x+(k-3)*.386+(random()-.5)*.055;
          const h=.77+random()*.37, bulky=(k+row+bay+6)%5===0;
          const color=['bottleGreen','bottleAmber','bottleSmoke'][(k+row+bay+6)%3];
          const yaw=(random()-.5)*.6;
          add(bulky?decanterGeo:bottleGeo,color,[px,y+.085,-19.14],[0,yaw,0],[.82,h,.82],true);
          if(!bulky) {
            // Keep the label's facets aligned with its bottle so the thin
            // paper band stays outside the glazed surface at every angle.
            add(labelGeo,'label',[px,y+.085+h*.43,-19.14],[0,yaw,0],[.83,h,.83]);
            rod(.07,h*.075,'dark',px,y+.085+h*1.13,-19.14);
          } else rod(.071,h*.08,'brass',px,y+.085+h*.965,-19.14);
        }
      }
      box(3.04,.16,.75,'walnut',x,6.83,-19.52);
      box(2.89,.04,.09,'cove',x,6.72,-19.68,0,false,.006);
    }
    for(const [w,h,d,y,z,style] of [
      [17.03,.26,1.34,7.57,-20.04,'walnut'],[16.82,.062,1.38,7.75,-20.04,'brass'],
      [17.26,.27,1.52,7.93,-20.04,'walnut'],[16.93,.26,1.14,8.21,-20.11,'stone']])
      box(w,h,d,style,0,y,z,0,false,.03);
    target='room';
    // A shallow bar ceiling gives the pendants an architectural attachment.
    // Its framed frieze closes the space above the cabinet without a blank wall.
    box(17.9,.39,6.8,'plaster',0,13.40,-18.2);
    box(17.46,.16,6.37,'walnut',0,13.13,-18.2);
    target='legacy';
    for(let bay=-2;bay<=2;bay++) {
      box(2.91,2.73,.11,'walnut',bay*3.17,10.04,-20.54);
      box(2.68,2.49,.045,'plaster',bay*3.17,10.04,-20.45);
      for(const dx of [-1.31,1.31])box(.021,2.40,.016,'brass',bay*3.17+dx,10.04,-20.42,0,false,.002);
    }
    // Photographic back bar: one high-resolution elevation of real glass,
    // liquor and backlit onyx, framed by modelled walnut posts. It replaces
    // the cabinet above once decoded; until then the cabinet stays.
    target='photo';
    const photoBar=new THREE.Group();
    photoBar.name='casino-photo-back-bar';photoBar.visible=false;group.add(photoBar);
    const photoW=16.12,photoH=photoW*.75,photoBottom=.9;
    let photoPlane=null;
    if(materials.backBar) {
      photoPlane=new THREE.Mesh(geometry('photo-bar',()=>new THREE.PlaneGeometry(photoW,photoH)),materials.backBar);
      photoPlane.position.set(0,photoBottom+photoH*.5,-19.3);
      photoPlane.name='casino-photo-back-bar-image';photoPlane.raycast=()=>{};
      photoBar.add(photoPlane);
    }
    for(const x of [-8.27,8.27]) {
      box(.46,18.7,1.0,'walnutVertical',x,3.85,-19.25,0,true,.05);
      box(.05,18.4,.03,'brass',x+(x<0?.2:-.2),3.85,-18.74,0,false,.004);
    }
    box(16.7,.34,1.1,'walnut',0,13.0,-19.2,0,false,.04);
    box(16.4,.05,.06,'brass',0,12.8,-18.66,0,false,.006);
    box(16.4,.08,.42,'walnut',0,photoBottom-.02,-19.1,0,false,.01);
    // The lit shelves throw a warm band onto the back of the counter top.
    add(stampGeometry,'shelfSpill',[0,1.15,-16.9],[-Math.PI/2,0,0],[15.2,1.5,1]);
    target='room';

    // A stone counter with rounded arrises and a dark shadow gap, over a
    // continuous fluted front. The bar's proportions follow the table scale.
    box(15.85,6.05,1.73,'walnut',0,floorY+3.13,-16.59,0,true,.08);
    box(15.50,.31,1.81,'dark',0,floorY+.2,-16.59);
    box(16.15,.24,2.36,'slab',0,1.02,-16.41,0,true,.07);
    box(15.91,.085,2.13,'brass',0,.83,-16.42,0,false,.02);
    box(15.57,.045,.09,'cove',0,.745,-15.45,0,false,.008);
    for(const x of [-5.25,0,5.25]) {
      contact(x,-16.59,7.1,3.2);
      contact(x,-20.14,7.1,2.3);
    }
    for(let flute=-28;flute<=28;flute++)rod(.072,5.62,'walnutFluted',flute*.268,floorY+3.24,-15.66);
    add(stampGeometry,'crevice',[0,.47,-15.578],[0,0,0],[15.45,.42,1]);
    for(const x of [-7.82,7.82])box(.35,6.08,1.91,'stone',x,floorY+3.18,-16.51,0,true,.075);
    rod(.045,14.9,'brass',0,floorY+.84,-14.95,[0,0,Math.PI/2]);
    for(const x of [-6.8,-3.4,0,3.4,6.8]) {
      rod(.045,.58,'brass',x,floorY+.84,-15.20,[Math.PI/2,0,0]);
      rod(.16,.045,'brass',x,floorY+.84,-15.49,[Math.PI/2,0,0]);
    }

    // Pendants are hand-blown opal globes on a fine stem and brass gallery,
    // small enough that the bottles behind stay readable.
    const globe=geometry('pendant-globe',()=>new THREE.SphereGeometry(1,40,24));
    const gallery=profile('pendant-gallery',[[0,0],[.11,0],[.13,-.05],[.30,-.17],[.34,-.27],[.36,-.3],[0,-.3]],32);
    for(const x of [-5.05,0,5.05]) {
      rod(.018,6.95,'dark',x,9.6,-15.75);
      rod(.24,.09,'brass',x,13.08,-15.75);
      add(gallery,'brass',[x,6.13,-15.75]);
      add(globe,'opal',[x,5.45,-15.75],[0,0,0],[.6,.56,.6]);
      lightAnchors.push({kind:'pendant',position:[x,4.65,-15.75],color:'#ffddba',intensity:24,distance:15});
    }

    // Upholstered stools have a lathed seat, a curved shell back, tapered
    // pedestal and actual foot rail. Their legs touch the same floor plane.
    const stoolSeat=profile('stool-seat',[[0,-.17],[.79,-.17],[.87,-.11],[.9,0],[.88,.13],[.79,.2],[0,.2]],40);
    const stoolBase=profile('stool-base',[[0,0],[.72,0],[.81,.035],[.8,.105],[.57,.16],[.2,.28],[.105,.55],[.105,3.79],[.29,3.9],[0,3.9]],32);
    const stoolBack=geometry('stool-back',()=>{
      const s=new THREE.Shape();s.absarc(0,0,.94,.05,Math.PI-.05,false);
      s.absarc(0,0,.76,Math.PI-.05,.05,true);s.closePath();
      const g=new THREE.ExtrudeGeometry(s,{depth:1.27,bevelEnabled:true,bevelSize:.065,bevelThickness:.065,bevelSegments:2,curveSegments:14,steps:1});
      g.rotateX(-Math.PI/2);return g;
    });
    for(const x of [-5.8,-2.9,0,2.9,5.8]) {
      const z=-12.82, seatY=floorY+4.05;
      add(stoolBase,'dark',[x,floorY,z],[0,0,0],[1,1,1],true);
      add(stoolSeat,'upholstery',[x,seatY,z],[0,0,0],[1,1,1],true);
      add(stoolBack,'upholstery',[x,seatY+.10,z],[0,Math.PI,0],[1,1,1],true);
      ring(.57,.035,'brass',x,floorY+1.81,z);
      ring(.86,.018,'seam',x,seatY+.12,z);
      contact(x,z,2.3,2.0);
    }

    // Two conversational seating areas frame the table without entering its
    // footprint. The padded backs rise smoothly from the arms instead of
    // extruding one flat-topped profile around the whole chair.
    const chairArcStart=-.22,chairArcEnd=Math.PI+.22;
    const chairBackHeight=a=>1.68+1.06*(.5+.5*Math.cos((a-Math.PI/2)/(Math.PI/2+.22)*Math.PI));
    const chairShell=geometry('chair-shell',()=>{
      const profile=[[-.70,.012],[-1,.065],[-1,.89],[-.65,.972],[0,1],
        [.65,.972],[1,.89],[1,.065],[.70,.012],[0,0]],segments=40;
      const positions=[],uvs=[],indices=[],n=profile.length;
      for(let i=0;i<=segments;i++){
        const a=chairArcStart+(chairArcEnd-chairArcStart)*i/segments,h=chairBackHeight(a);
        for(const [radial,level] of profile){
          const r=1.61+radial*.17;
          positions.push(Math.cos(a)*r,h*level,-Math.sin(a)*r);
          uvs.push(i/segments,level);
        }
      }
      for(let i=0;i<segments;i++)for(let j=0;j<n;j++){
        const a=i*n+j,b=(i+1)*n+j,c=i*n+(j+1)%n,d=(i+1)*n+(j+1)%n;
        indices.push(a,c,b,c,d,b);
      }
      for(const end of [0,segments]){
        const a=end?chairArcEnd:chairArcStart,center=positions.length/3;
        positions.push(Math.cos(a)*1.61,chairBackHeight(a)*.5,-Math.sin(a)*1.61);uvs.push(end/segments,.5);
        for(let j=0;j<n;j++){
          const first=end*n+j,next=end*n+(j+1)%n;
          if(end)indices.push(center,first,next);else indices.push(center,next,first);
        }
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
      g.setIndex(indices);g.computeVertexNormals();return g;
    });
    const chairPiping=geometry('chair-piping',()=>{
      const p=[];for(let i=0;i<=40;i++){
        const a=chairArcStart+i/40*(chairArcEnd-chairArcStart);
        p.push(new THREE.Vector3(Math.cos(a)*1.635,chairBackHeight(a)-.018,-Math.sin(a)*1.635));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p),40,.017,5,false);
    });
    const coffeeBase=profile('coffee-base',[[0,0],[.72,0],[.83,.055],[.76,.15],[.32,.27],[.19,.47],[.14,2.52],[.45,2.65],[0,2.65]],32);
    function chair(x,z,yaw) {
      const local=(dx,y,dz)=>[x+dx*Math.cos(yaw)+dz*Math.sin(yaw),y,z+dz*Math.cos(yaw)-dx*Math.sin(yaw)];
      contact(x,z,4.3,4.5,yaw);
      add(chairShell,'velvet',local(0,floorY+2.21,0),[0,yaw,0],[1,1,1],true);
      add(chairPiping,'seam',local(0,floorY+2.21,0),[0,yaw,0]);
      add(roundedBox(2.88,.57,2.9,.18),'velvet',local(0,floorY+2.38,-.1),[0,yaw,0],[1,1,1],true);
      add(roundedBox(2.61,.2,2.64,.08),'walnut',local(0,floorY+1.99,-.05),[0,yaw,0],[1,1,1],true);
      for(const dx of [-1.08,1.08])for(const dz of [-.97,.97]) {
        const p=local(dx,floorY+1.05,dz);
        rod(.105,2.03,'walnutFluted',...p,[0,yaw,dx*.025],true);
        rod(.108,.21,'brass',...local(dx,floorY+.13,dz));
        const foot=local(dx,0,dz);contact(foot[0],foot[2],.52,.52);
      }
      add(roundedBox(1.3,1.15,.34,.13),'upholstery',local(.12,floorY+3.14,-.91),[-.21,yaw,-.12],[1,1,1],true);
    }
    for(const sign of [-1,1]) {
      const x=sign*15.3,z=1.1;
      chair(x,z-3.7,-sign*.16);
      chair(x,z+3.7,Math.PI+sign*.16);
      add(coffeeBase,'brass',[x,floorY,z],[0,0,0],[1,1,1],true);
      contact(x,z,2.65,2.35);
      rod(1.47,.19,'slab',x,floorY+2.78,z,[0,0,0],true);
      ring(1.43,.022,'brass',x,floorY+2.70,z);
      // A single ceramic vessel supplies a scale cue, without clutter.
      const vase=profile('vase',[[0,0],[.2,0],[.25,.09],[.29,.32],[.19,.6],[.14,.69],[.17,.72]],24);
      add(vase,'plaster',[x-.18,floorY+2.88,z-.1],[0,0,0],[1,1,1],true);
    }

    let instanceCount=0;
    for(const {geo, material, items, shadow, target:owner} of batches.values()) {
      const object=keep(new THREE.InstancedMesh(geo,material,items.length));
      items.forEach((matrix,i)=>object.setMatrixAt(i,matrix));
      object.castShadow=shadow;object.receiveShadow=true;
      object.name='casino-furnishing';(owner==='legacy'?legacyBar:owner==='photo'?photoBar:group).add(object);instanceCount+=items.length;
    }

    // One shared feathered texture grounds the furniture beyond the table's
    // shadow frustum. Floor patches cannot intercept game interaction.
    const size=64,pixels=new Uint8Array(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
      const radius=Math.hypot((x+.5)*2/size-1,(y+.5)*2/size-1);
      pixels[(y*size+x)*4+3]=Math.round(86*Math.pow(Math.max(0,1-radius*radius),2));
    }
    const contactMap=keep(new THREE.DataTexture(pixels,size,size,THREE.RGBAFormat));
    contactMap.magFilter=THREE.LinearFilter;contactMap.minFilter=THREE.LinearFilter;
    contactMap.needsUpdate=true;
    const contactMat=keep(new THREE.MeshBasicMaterial({map:contactMap,transparent:true,
      depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
    const contactMesh=keep(new THREE.InstancedMesh(
      geometry('contact-plane',()=>new THREE.PlaneGeometry(1,1)),contactMat,contacts.length));
    contacts.forEach(({x,z,width,depth,yaw},i)=>{
      transform.position.set(x,floorY+.022,z);transform.rotation.set(-Math.PI/2,0,yaw);
      transform.scale.set(width,depth,1);transform.updateMatrix();contactMesh.setMatrixAt(i,transform.matrix);
    });
    contactMesh.name='casino-contact-shading';contactMesh.userData.keepFloor=true;
    contactMesh.renderOrder=1;contactMesh.raycast=()=>{};group.add(contactMesh);
    return {group,lightAnchors,reflectionPosition:[0,2,-1],
      backBar:{photo:photoBar,plane:photoPlane,modelled:legacyBar,
        show(){if(!photoPlane)return;photoBar.visible=true;legacyBar.visible=false}},
      bounds:{min:[-21.5,floorY,-21.5],max:[21.5,13.8,21.5]},
      resourceInfo:{batches:batches.size+1,instances:instanceCount+contacts.length,geometries:geometries.size}};
  }

  window.QC21CasinoRoom = {build, version:'1.0.0'};
})();
