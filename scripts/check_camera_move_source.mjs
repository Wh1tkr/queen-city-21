#!/usr/bin/env node
// Focused CAMERA-003 source/numeric proof. Requires Node.js, bundled Three.js,
// and the pinned baseline Git object below in the selected local checkout.
// No network request or automatic fetch is performed. Browser evidence is separate.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const baseline='869bceeb0d356938a073c791012ceafa4fb8e2f2';
const scriptPath=fileURLToPath(import.meta.url);
const usage=[
  'Usage: node scripts/check_camera_move_source.mjs --output DIRECTORY [--root PATH]',
  '',
  '--root defaults to the parent of this script directory.',
  '--output is required; movement-source-proof.json is written there after all checks pass.',
  'Prerequisite: the selected local Git checkout must contain baseline '+baseline+'.',
  'This command never fetches Git objects or makes network requests.'
].join('\n');
const options={root:resolve(dirname(scriptPath),'..')};
const args=process.argv.slice(2);
for(let i=0;i<args.length;i++){
  const arg=args[i];
  if(arg==='--help'||arg==='-h'){console.log(usage);process.exit(0)}
  if((arg!=='--root'&&arg!=='--output')||!args[i+1]||args[i+1].startsWith('--')){
    console.error('Invalid argument: '+arg+'\n\n'+usage);process.exit(2);
  }
  options[arg.slice(2)]=args[++i];
}
if(!options.output){console.error(usage);process.exit(2)}
const repo=resolve(options.root),directory=resolve(options.output);
const current=fs.readFileSync(repo+'/table-scene.js','utf8');
let previous;
try{previous=execFileSync('git',['show',baseline+':table-scene.js'],{
  cwd:repo,encoding:'utf8',stdio:['ignore','pipe','pipe'],
  env:{...process.env,GIT_NO_LAZY_FETCH:'1',GIT_TERMINAL_PROMPT:'0'}
})}
catch{
  console.error('Cannot read table-scene.js from pinned Git baseline '+baseline+'.\n'+
    'Run this proof in a local checkout containing that object; no automatic fetch is attempted.');
  process.exit(1);
}
const THREE=await import('data:text/javascript;base64,'+fs.readFileSync(repo+'/vendor/three.module.min.js').toString('base64'));
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const section=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const scope=s=>section(s,'  let exploring=false,','  function listen(on){');
const checks=[];
function check(name,ok,details){assert.ok(ok,name);checks.push({name,passed:true,...(details?{details}:{})})}
const close=(a,b)=>Math.abs(a-b)<1e-10;
const cameraEqual=(a,b)=>JSON.stringify(a.eye)===JSON.stringify(b.eye)&&JSON.stringify(a.matrix)===JSON.stringify(b.matrix)&&JSON.stringify(a.projection)===JSON.stringify(b.projection);

const normalized=current.replace(scope(current),scope(previous))
  .replace('pointers.clear();gesture=null;exploring=false;yaw=0;lookTilt=0;slideX=slideZ=0;','pointers.clear();exploring=false;yaw=0;lookTilt=0;')
  .replace('resetView,orbitBy,moveBy,zoomBy,','resetView,orbitBy,zoomBy,');
check('All source outside camera/input, destroy reset and API export is byte-identical',normalized===previous);

function create(source,profile={width:390,height:844,world:0}){
  const local=section(source,'  function localPoint(','  // A control remains');
  const setup=[
    'let mounted=true,rendered=true,disposed=false,hidden=false,width=profile.width,height=profile.height,worldIndex=profile.world,phase="playing";',
    'const state={preview:false,visible:true};',
    'const camera=new THREE.PerspectiveCamera(45,width/height,.1,100);',
    'const events={picks:0,grabs:[],cancels:[],clicks:0};let selected=null;',
    'const button={disabled:false,click(){events.clicks++}};',
    'const document={documentElement:{classList:{contains:name=>!!profile[name]},matches:()=>false}};',
    'const rect={left:0,top:0,width:profile.rot?height:width,height:profile.rot?width:height};',
    'const host={getBoundingClientRect:()=>rect};',
    'const requestPaint=()=>{};',
    'const pick=()=>{events.picks++;return selected};',
    'const window={qc21Grab:e=>{events.grabs.push(e.pointerId);return true},qc21CancelGrab:id=>events.cancels.push(id)};'
  ].join('\n');
  const tail=[
    'inputHost={setPointerCapture(){}};view();',
    'return {camera,view,zoomBy,orbitBy,resetView,setExplore,moveBy:typeof moveBy==="function"?moveBy:null,events,',
    'preview:v=>{state.preview=v},pickTarget:v=>{selected=v?button:null;phase="betting"},',
    'pose:()=>({eye:camera.position.toArray(),matrix:camera.matrixWorld.elements.slice(),projection:camera.projectionMatrix.elements.slice(),distance,homeDistance,yaw,lookTilt,slideX:typeof slideX==="number"?slideX:0,slideZ:typeof slideZ==="number"?slideZ:0,pointers:pointers.size}),',
    'send(type,id,x,y,options={}){const clientX=profile.rot?(1-y/height)*rect.width:x/width*rect.width,clientY=profile.rot?x/width*rect.height:y/height*rect.height;touch({type,pointerId:id,clientX,clientY,button:0,pointerType:options.mouse?"mouse":"touch",shiftKey:!!options.shift,target:{closest:()=>null},preventDefault(){}})}};'
  ].join('\n');
  return new Function('THREE','profile',setup+'\n'+local+scope(source)+'\n'+tail)(THREE,profile);
}

const profiles=[
  {name:'casino-phone',width:390,height:844,world:0},
  {name:'casino-desktop',width:1366,height:768,world:0},
  {name:'lodge-phone',width:390,height:844,world:5},
  {name:'lodge-desktop',width:1366,height:768,world:5},
  {name:'rotated-tablet',width:1024,height:768,world:0,land:true,rot:true}
];
for(const profile of profiles){
  const before=create(previous,profile),after=create(current,profile);
  assert.ok(cameraEqual(before.pose(),after.pose()));
  for(const api of [before,after]){api.orbitBy(37,-25);api.zoomBy(1.1)}
  assert.ok(cameraEqual(before.pose(),after.pose()));
  after.moveBy(.12,.4);before.resetView();after.resetView();
  assert.ok(cameraEqual(before.pose(),after.pose()));
}
check('Original seat, zero-slide look/zoom and Reset matrices are exactly preserved',true,{profiles:profiles.map(p=>p.name)});

const api=create(current),seat=api.pose();
api.moveBy(.1,.4);
let moved=api.pose();
const direction=api.camera.getWorldDirection(new THREE.Vector3());
const expectedDirection=new THREE.Vector3(0,.025,0).sub(api.camera.position).normalize();
check('moveBy uses the agreed sign and 12-unit normalized gain',close(moved.eye[0],-1.2)&&close(moved.eye[2],seat.eye[2]-4.8));
check('Slide preserves exact eye height and looks at the table center',moved.eye[1]===seat.eye[1]&&direction.dot(expectedDirection)>1-1e-12);
const radius=Math.hypot(moved.eye[0],moved.eye[2]);
api.orbitBy(90,0);moved=api.pose();
check('Yaw rotates the moved position without changing its height or radius',moved.eye[1]===seat.eye[1]&&close(Math.hypot(moved.eye[0],moved.eye[2]),radius));
const bounds=[];
for(const profile of profiles.slice(0,4)){
  for(const distance of [7,23]){
    const p=create(current,profile);p.setExplore(true);p.zoomBy(distance/p.pose().distance);
    const initial=p.pose();
    for(const [dx,dy] of [[100,100],[-100,-100],[100,-100],[-100,100]]){
      p.moveBy(dx,dy);const q=p.pose(),r=Math.hypot(initial.eye[0],initial.eye[2]);
      const forward=q.eye[0]*Math.sin(q.yaw)+q.eye[2]*Math.cos(q.yaw);
      assert.ok(Math.abs(q.slideX)<=3&&forward>=3-1e-10&&Math.hypot(q.eye[0],q.eye[2])<=r+1e-10&&q.eye[1]===initial.eye[1]);
    }
    bounds.push({profile:profile.name,distance,original_radius:Math.hypot(initial.eye[0],initial.eye[2])});
  }
}
check('Extreme moves stay within side, forward, old-radius and unchanged-height bounds',true,{poses:bounds});

function downPair(p,vertical=false){
  if(vertical){p.send('pointerdown',1,195,300);p.send('pointerdown',2,195,500)}
  else{p.send('pointerdown',1,150,300);p.send('pointerdown',2,240,300)}
}
const touch=create(current);const touchSeat=touch.pose();downPair(touch);
touch.send('pointermove',1,150,520);touch.send('pointermove',2,240,520);
const touchMoved=touch.pose();
check('Parallel native-event-shaped pointer moves translate without changing final zoom or height',close(touchMoved.distance,touchSeat.distance)&&touchMoved.eye[1]===touchSeat.eye[1]&&close(touchMoved.eye[2],touchSeat.eye[2]-220*12/390));

const pinch=create(current);pinch.zoomBy(19/pinch.pose().distance);pinch.orbitBy(0,-180);
const pinchStart=pinch.pose();downPair(pinch,true);
pinch.send('pointermove',2,195,550);pinch.send('pointermove',1,195,250);
const pinchEnd=pinch.pose();
check('Interleaved centered vertical pinch has no position-offset or extreme-gaze drift',close(pinchEnd.slideX,0)&&close(pinchEnd.slideZ,0)&&pinchEnd.lookTilt===pinchStart.lookTilt&&close(pinchEnd.distance,19*200/300));
pinch.send('pointermove',1,195,300);pinch.send('pointermove',2,195,500);
check('Centered pinch round trip restores the exact original pose',cameraEqual(pinch.pose(),pinchStart));
const unanchored=create(current.replace('distance,lookTilt,scale:','distance,scale:').replace('        lookTilt=gesture.lookTilt;\n',''));
unanchored.zoomBy(19/unanchored.pose().distance);unanchored.orbitBy(0,-180);const unanchoredStart=unanchored.pose();downPair(unanchored,true);
unanchored.send('pointermove',2,195,550);unanchored.send('pointermove',1,195,250);
check('Focused negative control detects the omitted gaze anchor',Math.abs(unanchored.pose().lookTilt-unanchoredStart.lookTilt)>1e-3,{unanchored_gaze_drift_radians:unanchored.pose().lookTilt-unanchoredStart.lookTilt});

const order=[];
for(const reverse of [false,true]){
  const p=create(current);p.zoomBy(19/p.pose().distance);downPair(p,true);
  const points=[[1,225,420],[2,225,620]];
  for(const [id,x,y] of reverse?points.reverse():points)p.send('pointermove',id,x,y);
  order.push(p.pose());
}
check('Final anchored slide/pinch is independent of which finger event arrives first',cameraEqual(order[0],order[1])&&close(order[0].distance,19));

const shift=create(current);shift.pickTarget(true);const shiftSeat=shift.pose();
shift.send('pointerdown',7,195,300,{mouse:true,shift:true});
shift.send('pointermove',7,195,400,{mouse:true,shift:false});
shift.send('pointerup',7,195,400,{mouse:true,shift:false});
check('Shift at mouse-down locks movement and bypasses chip pick/grab/tap',shift.events.picks===0&&shift.events.grabs.length===0&&shift.events.clicks===0&&shift.pose().eye[2]<shiftSeat.eye[2]);

const chip=create(current);chip.pickTarget(true);
chip.send('pointerdown',21,150,300);chip.send('pointerdown',22,240,300);
chip.send('pointermove',21,150,400);chip.send('pointermove',22,240,400);
chip.send('pointerup',22,240,400);chip.send('pointerup',21,150,400);
check('Second contact cancels the original chip pointer and never completes a tap',JSON.stringify(chip.events.grabs)==='[21]'&&JSON.stringify(chip.events.cancels)==='[21]'&&chip.events.clicks===0);

const transition=create(current);downPair(transition);transition.send('pointermove',1,150,350);transition.send('pointermove',2,240,350);
transition.send('pointerdown',3,195,450);const paused=transition.pose();
transition.send('pointermove',1,150,370);transition.send('pointermove',2,240,370);transition.send('pointermove',3,195,470);
check('Three contacts freeze the transform',cameraEqual(transition.pose(),paused));
transition.send('pointerup',3,195,470);const pairRebase=transition.pose();transition.send('pointermove',1,150,380);
check('Returning from three to two contacts establishes a fresh baseline',cameraEqual(transition.pose(),pairRebase));
transition.send('pointerup',2,240,370);const singleRebase=transition.pose();transition.send('pointermove',1,160,390);
check('Returning from two to one contact establishes a fresh baseline',cameraEqual(transition.pose(),singleRebase));

const reset=create(current),resetSeat=reset.pose();downPair(reset);reset.send('pointermove',1,150,400);reset.send('pointermove',2,240,400);reset.resetView();
reset.send('pointermove',1,150,500);reset.send('pointermove',2,240,500);
check('Reset clears held-pointer anchors and restores the exact seat',cameraEqual(reset.pose(),resetSeat)&&reset.pose().pointers===0);

const done=create(current);done.setExplore(true);done.moveBy(.1,.4);const beforeDone=done.pose();done.setExplore(false);
check('Done retains moved framing within the normal zoom range',cameraEqual(done.pose(),beforeDone));
done.setExplore(true);done.zoomBy(23/done.pose().distance);done.setExplore(false);
check('Done retains the existing normal-play distance clamp',done.pose().distance===19);

const maker=create(current);maker.moveBy(.1,.4);const beforeMaker=maker.pose();maker.preview(true);maker.moveBy(.3,.3);maker.orbitBy(45,25);maker.zoomBy(1.2);
check('Gameplay camera APIs cannot change the stored pose while Maker preview is active',cameraEqual(maker.pose(),beforeMaker));

const rotated=create(current,profiles[4]),plain=create(current,{...profiles[4],rot:false});
for(const p of [rotated,plain]){p.send('pointerdown',1,300,300);p.send('pointerdown',2,400,300);p.send('pointermove',1,320,440);p.send('pointermove',2,420,440)}
const rotationDelta=['eye','matrix','projection'].map(key=>({key,maximum:Math.max(...rotated.pose()[key].map((v,i)=>Math.abs(v-plain.pose()[key][i])))}));
check('Production localPoint agrees across rotation within floating-point round-trip tolerance',rotationDelta.every(row=>row.maximum<1e-12),{tolerance:1e-12,maximum_errors:rotationDelta});

const receipt={feature:'CAMERA-003',recorded_at_utc:new Date().toISOString(),baseline_ref:baseline,source_sha256:sha(current),baseline_source_sha256:sha(previous),proof_script_sha256:sha(fs.readFileSync(scriptPath)),assertions_passed:checks.length,assertions_failed:0,checks,scope:'Production camera/input functions executed with bundled Three.js and minimal event/DOM stubs; exact source and numeric identities, not a browser or gameplay integration result.',limitations:['Native trusted-input ownership, actual visible cards/buttons, saved-game equality and rendered visual acceptance remain the focused browser gates.','Bounds preserve the existing horizontal eye envelope and height; this receipt does not certify every world at every oblique gaze.']};
fs.mkdirSync(directory,{recursive:true});
const output=join(directory,'movement-source-proof.json');fs.writeFileSync(output,JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify({output,sha256:sha(fs.readFileSync(output)),checks:checks.length,source_sha256:sha(current),default_profiles:profiles.length,bound_poses:bounds.length}));
