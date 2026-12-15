#!/usr/bin/env python3
"""Check Casino and Lodge surfaces at the native maximum camera distance.

Runs only in an isolated browser fixture. Existing camera input and rendered-
matrix observers are reused; the additional observer reads the actual room
meshes and compiled floor shader without changing either.
"""
import argparse
import hashlib
import io
import json
import signal
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright

from capture_world import capture_canvas, local_route, source_hashes
from check_camera_look import CameraCheck, OBSERVER
from check_world_realism import hashes, world_assets


OLD_SOURCE = "940fd8d18dc5739a43b815317485fe6069fa2880"
OCCLUDED_LODGE_SOURCE = "59eb5cad735208ee80fac67ced04401068e4745a"
BACKGROUND = (7, 13, 17)  # The Casino's source clear color, #070d11.
BACKGROUND_TOLERANCE = 2
MAX_BACKGROUND_FRACTION = .005
COMPARISON_LIMITS = {"mean_absolute_rgb_difference": .5,
                     "fraction_pixels_with_channel_difference_above_8": .005}
WOOD_VISIBILITY_LIMITS = {"minimum_samples": 12, "inner_radius": 18.75,
    "outer_radius": 34.98, "patch_radius_pixels": 2,
    "minimum_median_red_minus_green": 8, "minimum_median_red_minus_blue": 12}

# Install before an explicit native switch into Casino. All wrappers call their original
# functions with identical arguments/this/return value. The live objects are
# retained only for readback after a normal rendered frame; no scene is built by
# the observer, and no camera, material, geometry or shader source is modified.
INSTALL_ROOM_OBSERVER = r"""() => {
  const builder=window.QC21CasinoRoom;
  if(!builder||typeof builder.build!=='function'||window.__roomCoverage)return false;
  const observed=window.__roomCoverage={calls:0,renderCalls:0,compiled:[]};
  const wrappedScenes=new WeakSet(),wrappedMaterials=new WeakSet();
  const inspect=scene=>{
    observed.floors=[];observed.ceilings=[];observed.groundLayers=[];
    scene.traverse(object=>{
      if(object.isMesh&&object.userData.keepFloor&&!Array.isArray(object.material))
        observed.groundLayers.push(object);
      if(object.isMesh&&object.userData.keepFloor&&
         Math.abs((object.geometry?.parameters?.height??0)-.45)<1e-8&&
         Math.abs(object.position.y+5.725)<1e-8)observed.floors.push(object);
      if(object.isMesh&&object.geometry?.type==='PlaneGeometry'&&
         !Array.isArray(object.material)&&object.material.userData.keepRoomShell)
        observed.ceilings.push(object);
    });
    for(const object of observed.groundLayers.filter(object=>observed.floors.includes(object)||
        object.geometry?.type==='RingGeometry')){
      const material=object.material;
      if(wrappedMaterials.has(material))continue;
      const compile=material.onBeforeCompile;wrappedMaterials.add(material);
      material.onBeforeCompile=function(...values){
        const returned=Reflect.apply(compile,this,values),shader=values[0];
        observed.compiled.push({material,shader});return returned;
      };
    }
  };
  const original=builder.build;
  builder.build=function(...args){
    const result=Reflect.apply(original,this,args),[THREE,options]=args;
    observed.calls++;observed.THREE=THREE;observed.scene=options.parent.parent;
    if(!wrappedScenes.has(observed.scene)){
      const scene=observed.scene,before=scene.onBeforeRender;wrappedScenes.add(scene);
      scene.onBeforeRender=function(...values){
        const returned=Reflect.apply(before,this,values);
        observed.renderCalls++;inspect(this);return returned;
      };
    }
    return result;
  };
  return true;
}"""

SURFACE_RAYS = r"""({pose,width,height,surface,world}) => {
  const observed=window.__roomCoverage,THREE=observed.THREE;
  const objects=surface==='floor'?observed.floors:observed.ceilings;
  const eye=new THREE.Vector3(...pose.eye),viewInverse=new THREE.Matrix4().fromArray(pose.view).invert();
  const projectionInverse=new THREE.Matrix4().fromArray(pose.projection).invert();
  const raycaster=new THREE.Raycaster(),samples=[],grid=13;
  const expectedNormal=new THREE.Vector3(-eye.x,0,-eye.z).normalize();
  const outside=world==='casino'?'max(abs(roomFloorXZ.x),abs(roomFloorXZ.y))>21.5':'dot(roomFloorXZ,roomFloorXZ)>625.';
  const predicate='if('+outside+'&&dot(roomFloorXZ,roomFloorCutNormal.xz)>0.)discard;';
  const snowPredicate='if(dot(lodgeSnowXZ,lodgeSnowXZ)<=1223.6004&&dot(lodgeSnowXZ,lodgeSnowCutNormal.xz)<=0.)discard;';
  const compiledFor=material=>observed.compiled.filter(row=>row.material===material).at(-1)?.shader;
  const shaders=objects.map(object=>{
    const shader=compiledFor(object.material),normal=shader?.uniforms?.roomFloorCutNormal?.value;
    return {material:object.material.uuid,compiled:!!shader,
      hasOuterDiscard:!!normal,normal:normal?[normal.x,normal.y,normal.z]:null,
      normalMatchesEye:!normal||normal.distanceTo(expectedNormal)<1e-7,
      knownPredicate:!normal||shader.fragmentShader.replace(/\s/g,'').includes(predicate),
      fragmentShader:shader?.fragmentShader??null,
      clippingPlanes:(object.material.clippingPlanes||[]).map(plane=>({normal:plane.normal.toArray(),constant:plane.constant}))};
  });
  const visible=object=>{
    for(let current=object;current;current=current.parent)if(!current.visible)return false;
    return object.material.visible!==false;
  };
  const groundLayers=world==='christmas'&&surface==='floor'?observed.groundLayers.filter(visible):[];
  const opaqueGround=groundLayers.filter(object=>!object.material.transparent&&object.material.colorWrite!==false);
  const snowLayers=groundLayers.filter(object=>object.geometry.type==='RingGeometry'&&
    object.geometry.parameters.innerRadius===18.7&&object.geometry.parameters.outerRadius===40);
  const snowShaders=snowLayers.map(object=>{
    const shader=compiledFor(object.material),normal=shader?.uniforms?.lodgeSnowCutNormal?.value;
    return {object:object.uuid,material:object.material.uuid,compiled:!!shader,
      hasViewerDiscard:!!normal,normal:normal?[normal.x,normal.y,normal.z]:null,
      normalMatchesEye:!normal||normal.distanceTo(expectedNormal)<1e-7,
      knownPredicate:!normal||shader.fragmentShader.replace(/\s/g,'').includes(snowPredicate),
      fragmentShader:shader?.fragmentShader??null,
      clippingPlanes:(object.material.clippingPlanes||[]).map(plane=>({normal:plane.normal.toArray(),constant:plane.constant}))};
  });
  const inShader=(hit,object)=>{
    const shader=compiledFor(object.material),normal=shader?.uniforms?.roomFloorCutNormal?.value;
    const snowNormal=shader?.uniforms?.lodgeSnowCutNormal?.value;
    if(snowNormal&&hit.point.x*hit.point.x+hit.point.z*hit.point.z<=1223.6004&&
        hit.point.x*snowNormal.x+hit.point.z*snowNormal.z<=0)return false;
    const original=world==='casino'?Math.max(Math.abs(hit.point.x),Math.abs(hit.point.z))<=21.5:
      hit.point.x*hit.point.x+hit.point.z*hit.point.z<=625;
    return !normal||original||
      hit.point.x*normal.x+hit.point.z*normal.z<=0;
  };
  for(let row=0;row<grid;row++)for(let column=0;column<grid;column++){
    const x=Math.max(1,Math.min(width-2,Math.round(column*(width-1)/(grid-1))));
    const y=Math.max(1,Math.min(height-2,Math.round(row*(height-1)/(grid-1))));
    const ndc=[2*(x+.5)/width-1,1-2*(y+.5)/height];
    const direction=new THREE.Vector3(...ndc,0).applyMatrix4(projectionInverse)
      .applyMatrix4(viewInverse).sub(eye).normalize();
    raycaster.set(eye,direction);
    const hits=raycaster.intersectObjects(objects,false);
    const accepted=hits.find(hit=>inShader(hit,hit.object));
    const layerHits=raycaster.intersectObjects(opaqueGround,false),front=layerHits.find(hit=>inShader(hit,hit.object));
    const radiusSquared=accepted?accepted.point.x**2+accepted.point.z**2:null;
    const visibilitySample=world==='christmas'&&surface==='floor'&&!!accepted&&
      radiusSquared>=18.75**2&&radiusSquared<=34.98**2&&
      accepted.point.x*expectedNormal.x+accepted.point.z*expectedNormal.z<=0;
    samples.push({x,y,ndc,direction:direction.toArray(),geometryHits:hits.length,
      covered:!!accepted,point:accepted?.point.toArray()??null,
      clippedHits:hits.filter(hit=>!inShader(hit,hit.object)).length,
      visibilitySample,frontmostIsWood:!!front&&observed.floors.includes(front.object),
      opaqueGroundHits:layerHits.map(hit=>({object:hit.object.uuid,geometry:hit.object.geometry.type,
        material:hit.object.material.uuid,distance:hit.distance,point:hit.point.toArray(),
        acceptedByShader:inShader(hit,hit.object),isWood:observed.floors.includes(hit.object)}))});
  }
  return {surface,builderCalls:observed.calls,renderCalls:observed.renderCalls,grid,expectedNormal:expectedNormal.toArray(),
    geometry:objects.map(object=>({type:object.geometry.type,parameters:object.geometry.parameters,
      matrixWorld:object.matrixWorld.toArray(),vertices:object.geometry.attributes.position.count,
      indices:object.geometry.index?.count??null,instances:object.isInstancedMesh?object.count:1,
      materialSide:object.material.side,keepFloor:!!object.userData.keepFloor,
      keepRoomShell:!!object.material.userData.keepRoomShell,visible:object.visible})),
    groundLayers:groundLayers.map(object=>({object:object.uuid,type:object.geometry.type,
      parameters:object.geometry.parameters,matrixWorld:object.matrixWorld.toArray(),
      material:object.material.uuid,materialSide:object.material.side,
      transparent:object.material.transparent,opacity:object.material.opacity,
      colorWrite:object.material.colorWrite,depthWrite:object.material.depthWrite,
      clippingPlanes:(object.material.clippingPlanes||[]).map(plane=>({normal:plane.normal.toArray(),constant:plane.constant})),
      consideredOpaque:opaqueGround.includes(object)})),
    snowShaders,shaders,samples};
}"""


def sha(content):
    return hashlib.sha256(content).hexdigest()


class RoomCheck(CameraCheck):
    def __init__(self, args):
        super().__init__(args)
        self.report.update(
            feature="CAMERA-002", scenario="room-at-maximum-zoom",
            harness_sha256=sha(Path(__file__).read_bytes()),
            helper_sha256={name: sha((Path(__file__).parent/name).read_bytes()) for name in
                ("check_camera_look.py", "check_world_realism.py", "check_chip_art.py",
                 "capture_world.py", "check_table_2d.py")},
            negative_control_kind="Pinned enlarged Lodge floor occluded by snow" if args.occluded_lodge_control else
                "Current-production room footprint gap" if args.negative_control else None,
            occluded_lodge_control=args.occluded_lodge_control,
            mode="expected old Lodge wood-visibility failure" if args.occluded_lodge_control else
                "expected old floor coverage failure" if args.negative_control else "candidate room coverage; visual review pending",
            room_surfaces=[], comparisons=[],
            coverage_thresholds={"sample_grid": [13,13], "all_sampled_rays_must_hit": True,
                "background_rgb": list(BACKGROUND), "background_channel_tolerance": BACKGROUND_TOLERANCE,
                "maximum_background_fraction": MAX_BACKGROUND_FRACTION,
                "minimum_rgb_stddev": 3, "maximum_distance": 23},
            comparison_thresholds=COMPARISON_LIMITS,
            wood_visibility_thresholds=WOOD_VISIBILITY_LIMITS,
            expected_old_failure="At radius23, downward floor geometry misses at least one sampled ray and the same PNG exceeds0.5% clear-background pixels, including a missing-ray sample. Upward coverage is recorded under identical gates; it is not assumed to fail.",
            expected_occluded_lodge_failure="Pinned59eb5ca must retain all ordinary floor/background/native/save gates, while its near-side snow is the first opaque ground layer and at least one matching actual PNG patch lacks warm wood. Candidate Lodge requires every selected ray at radius18.75 through34.98 to reach wood first and every 5x5 median patch to meet the fixed warmth thresholds.",
            scope="Grand Casino native maximum-distance up/down or Lodge maximum-distance down at the recorded phone/desktop viewport, plus exact Reset and Maker camera restoration. No unrelated gameplay matrix, all-world/all-angle certification or physical-device performance claim.")
        self.save()

    def setup(self):
        self.ready()
        self.step("wait for the existing Casino builder",lambda:self.page.wait_for_function(
            "typeof window.QC21CasinoRoom?.build==='function'",timeout=30000))
        self.check("room observer forwards the existing builder without changing its result",
                   self.page.evaluate(INSTALL_ROOM_OBSERVER))
        self.install_ownership_observer()
        self.install_menu_observer()
        self.tap("#hPlay")
        self.observe("initial-seeded-lodge")
        self.check("the isolated initial world guarantees a native Casino switch",
                   self.page.evaluate("__bj.P.set.look.world==='christmas'"))
        self.maker()
        self.choose_world("casino")
        self.check("native Casino selection invoked the observed real builder",
                   self.page.evaluate("__roomCoverage.calls>=1&&!!__roomCoverage.scene?.isScene"))
        if self.args.world!="casino":
            self.choose_world(self.args.world)
        self.close_maker()
        self.wager(25)
        self.observe("native-wager")
        self.layout()
        staged=self.state()
        self.check("native wager stages exactly $25 and $975",
                   self.page.evaluate("__bj.bets.main===25&&__bj.P.bank===975"))
        self.report["staged_state"]=staged
        return staged

    def maker_checkpoint(self, label, before):
        # Selecting the already-current Maker mode has one existing save()
        # call. Require that exact revision advance and no payload/live change.
        expected=json.loads(json.dumps(before))
        expected["game"]["save"]["revision"]+=1
        self.maker()
        after=self.state()
        self.report.setdefault("maker_save_transitions",[]).append({"label":label,"before":before,"after":after,
            "allowed_change":"Exactly one revision increment from native current-view selection; every other committed/live field is unchanged"})
        self.check(label+" performs only the existing current-view save revision increment",after==expected,
                   None if after==expected else {"expected":expected,"after":after})
        return after

    def compare_pose(self, name, before, after):
        maximum=max(abs(a-b) for key in ("view","projection") for a,b in zip(before[key],after[key]))
        self.check(name+" restores the original view and projection", maximum<.0001,
                   {"maximum_matrix_difference":maximum,"before":before,"after":after})

    def compare_pixels(self, name, before, after):
        self.check(name+" keeps the same captured dimensions",before.size==after.size,
                   {"before":before.size,"after":after.size})
        difference=ImageChops.difference(before,after)
        means=ImageStat.Stat(difference).mean
        changed=sum(count for count,rgb in difference.getcolors(difference.width*difference.height) if max(rgb)>8)
        row={"label":name,"mean_absolute_rgb_difference":sum(means)/3,
             "fraction_pixels_with_channel_difference_above_8":changed/(difference.width*difference.height),
             "thresholds":COMPARISON_LIMITS}
        self.report["comparisons"].append(row)
        self.check(name+" preserves the captured composition within the fixed tolerance",
                   all(row[key]<=limit for key,limit in COMPARISON_LIMITS.items()),row)

    def capture(self, name, canvas=False):
        if not self.profile["mobile"]:
            self.page.mouse.move(1,1)
        return super().capture(name,canvas=canvas)

    def maximum_zoom(self, home, expected, label):
        if not self.page.evaluate("QC21Scene.exploring"):
            self.controls(True)
        home_distance=16.8 if self.args.world=="christmas" and self.args.profile=="desktop" else 15
        self.check(label+" begins at the unchanged seated distance",abs(home["radius"]-home_distance)<.001,home)
        current=home
        for index,distance in enumerate((home_distance*1.25,23),1):
            marker=self.marker()
            event_start=self.page.evaluate("__cameraEvidence.nativeEvents.length")
            self.tap("#sceneZoomOut")
            current=self.pose(label+"-zoom-out-"+str(index),marker)
            clicks=self.page.evaluate("""start=>__cameraEvidence.nativeEvents.slice(start).filter(event=>
              event.type==='click'&&event.phase==='capture'&&event.target.button==='sceneZoomOut')""",event_start)
            self.check(label+" Zoom out has exactly one trusted native activation",
                       len(clicks)==1 and clicks[0]["trusted"] is True,clicks)
            self.check(label+" Zoom out reaches its source-defined distance without changing gaze",
                       abs(current["radius"]-distance)<.002 and abs(current["pitch"]-home["pitch"])<.01 and
                       abs(current["yaw"]-home["yaw"])<.01,current)
            self.preserve(label+" native zoom",expected,appearance=True)
        return current

    def look_at_surface(self, surface, zoomed, expected):
        direction=1 if surface=="ceiling" else -1
        label="maximum-zoom-"+("up" if direction>0 else "down")
        pose=self.drag(label,"vertical",direction*.78,expected)
        elevation=pose["pitch"]>=80 if direction>0 else pose["pitch"]<=-80
        fixed=max(abs(a-b) for a,b in zip(pose["eye"],zoomed["eye"]))<.002
        row={"label":label,"direction":"up" if direction>0 else "down","pitch":pose["pitch"],
             "candidate_elevation_passed":elevation,"candidate_fixed_eye_passed":fixed,
             "candidate_gate_passed":elevation and fixed}
        self.report["vertical_contract"].append(row)
        self.check("native vertical input reaches the requested true elevation",elevation,row)
        self.check("vertical input preserves the maximum-distance eye",fixed and abs(pose["radius"]-23)<.002,pose)
        self.check("gaze remains upright below the pole singularity",abs(pose["pitch"])<89,pose)
        return self.capture_surface(label,surface,pose)

    def capture_surface(self, name, surface, intended_pose):
        render=self.observe(name)
        self.step("wait for the native toast",lambda:self.page.wait_for_function("!document.querySelector('#toast.show')",timeout=9000))
        marker=self.marker()
        path=self.output/(name+".png")
        png,metadata=self.step("read actual canvas "+name,lambda:capture_canvas(self.page,path))
        captured=self.pose(name+"-captured-draw",marker)
        self.compare_pose(name+" readback",intended_pose,captured)
        pixels=Image.open(io.BytesIO(png)).convert("RGB")
        coverage=self.page.evaluate(SURFACE_RAYS,{"pose":captured,"width":pixels.width,"height":pixels.height,
                                                "surface":surface,"world":self.args.world})
        for shader in coverage["shaders"]+coverage["snowShaders"]:
            fragment=shader.pop("fragmentShader")
            shader["fragment_sha256"]=sha(fragment.encode()) if fragment is not None else None
        statistics=ImageStat.Stat(pixels)
        matches=lambda rgb:all(abs(a-b)<=BACKGROUND_TOLERANCE for a,b in zip(rgb,BACKGROUND))
        background=sum(count for count,rgb in pixels.getcolors(pixels.width*pixels.height) if matches(rgb))
        for sample in coverage["samples"]:
            sample["rgb"]=list(pixels.getpixel((sample["x"],sample["y"])))
            sample["is_clear_background"]=matches(sample["rgb"])
            if sample["visibilitySample"]:
                x,y=sample["x"],sample["y"]
                bounds=[max(0,x-2),max(0,y-2),min(pixels.width,x+3),min(pixels.height,y+3)]
                median=ImageStat.Stat(pixels.crop(tuple(bounds))).median
                sample.update(patch_bounds=bounds,median_rgb=median,
                    warm_wood=median[0]-median[1]>=8 and median[0]-median[2]>=12)
        covered=sum(sample["covered"] for sample in coverage["samples"])
        missed_background=sum(not sample["covered"] and sample["is_clear_background"] for sample in coverage["samples"])
        coverage.update(captured_pose=captured,covered_samples=covered,sample_count=len(coverage["samples"]),
            clear_background_pixels=background,clear_background_fraction=background/(pixels.width*pixels.height),
            uncovered_samples_matching_background=missed_background,rgb_mean=statistics.mean,rgb_stddev=statistics.stddev)
        geometry_ok=covered==len(coverage["samples"])
        pixels_ok=coverage["clear_background_fraction"]<=MAX_BACKGROUND_FRACTION
        coverage.update(candidate_geometry_gate_passed=geometry_ok,candidate_pixel_gate_passed=pixels_ok,
                        candidate_room_gate_passed=geometry_ok and pixels_ok)
        if self.args.world=="christmas" and surface=="floor":
            selected=[sample for sample in coverage["samples"] if sample["visibilitySample"]]
            wood_count=sum(sample["frontmostIsWood"] for sample in selected)
            warm_count=sum(sample["warm_wood"] for sample in selected)
            matched_snow_failures=sum(not sample["frontmostIsWood"] and not sample["warm_wood"] and
                next((hit["geometry"] for hit in sample["opaqueGroundHits"] if hit["acceptedByShader"]),None)=="RingGeometry"
                for sample in selected)
            coverage["wood_visibility"]={"sample_count":len(selected),"frontmost_wood_count":wood_count,
                "warm_wood_count":warm_count,"matched_visible_snow_failures":matched_snow_failures,
                "thresholds":WOOD_VISIBILITY_LIMITS,
                "candidate_gate_passed":len(selected)>=12 and wood_count==len(selected) and warm_count==len(selected)}
        self.report["room_surfaces"].append(coverage)
        self.report["images"].append({"name":name,"file":path.name,"sha256":sha(png),"capture":metadata,
            "pixel_size":{"width":pixels.width,"height":pixels.height},"renderer":render,
            "state":self.state(),"captured_pose":captured,"surface":surface})
        self.save()
        self.check("surface geometry comes from the normal rendered room build",coverage["builderCalls"]>=1 and coverage["renderCalls"]>=1 and
                   len(coverage["geometry"])==1 and all(row["visible"] for row in coverage["geometry"]),coverage["geometry"])
        self.check("surface readback retains ordinary detail",max(statistics.stddev)>3,statistics.stddev)
        self.check("surface coverage accounts for every actual clipping rule",all(not row["clippingPlanes"] and
                   row["knownPredicate"] and row["normalMatchesEye"] for row in coverage["shaders"]),coverage["shaders"])
        if surface=="floor":
            self.check("floor coverage reads the normally compiled material",all(row["compiled"] for row in coverage["shaders"]))
            if not self.args.negative_control:
                self.check("candidate coverage observes the real added-floor discard uniform",
                           all(row["hasOuterDiscard"] for row in coverage["shaders"]))
        if self.args.world=="christmas" and surface=="floor":
            visibility=coverage["wood_visibility"]
            self.check("Lodge visibility covers at least twelve near-side samples beyond the original snow boundary",
                       visibility["sample_count"]>=12,visibility)
            self.check("Lodge ground layers contain no unaccounted ordinary clipping planes",
                       all(not layer["clippingPlanes"] for layer in coverage["groundLayers"]),coverage["groundLayers"])
            self.check("Lodge snow coverage reads its actual normally compiled material",
                       len(coverage["snowShaders"])==1 and all(row["compiled"] and row["normalMatchesEye"] and
                       row["knownPredicate"] and not row["clippingPlanes"] for row in coverage["snowShaders"]),coverage["snowShaders"])
            if self.args.occluded_lodge_control:
                self.check("pinned Lodge control retains uncut snow and reproduces only the visible wood occlusion",
                           all(not row["hasViewerDiscard"] for row in coverage["snowShaders"]) and
                           geometry_ok and pixels_ok and not visibility["candidate_gate_passed"] and
                           visibility["matched_visible_snow_failures"]>=1,visibility)
            else:
                self.check("candidate Lodge observes the real viewer-side snow discard uniform",
                           all(row["hasViewerDiscard"] for row in coverage["snowShaders"]))
                self.check("wood is the first opaque ground layer at every selected Lodge ray",
                           visibility["frontmost_wood_count"]==visibility["sample_count"],visibility)
                self.check("every selected actual Lodge PNG patch retains warm wood",
                           visibility["warm_wood_count"]==visibility["sample_count"],visibility)
        if self.args.negative_control:
            if surface=="floor":
                self.check("pinned old floor reproduces the exact geometry and pixel coverage failure",
                           not geometry_ok and not pixels_ok and missed_background>=1,
                           {key:coverage[key] for key in ("covered_samples","sample_count","clear_background_fraction","uncovered_samples_matching_background")})
            else:
                self.check("old ceiling either passes or reproduces only the same spatial gap",
                           geometry_ok and pixels_ok or not geometry_ok and not pixels_ok and missed_background>=1,
                           {key:coverage[key] for key in ("covered_samples","sample_count","clear_background_fraction","uncovered_samples_matching_background")})
        else:
            self.check("every sampled ray reaches the intended "+surface,geometry_ok,
                       {"covered":covered,"total":len(coverage["samples"])})
            self.check("the "+surface+" PNG has no material clear-background gap",pixels_ok,
                       {"fraction":coverage["clear_background_fraction"],"maximum":MAX_BACKGROUND_FRACTION})
        print(json.dumps({"profile":self.args.profile,"image":path.name,"surface_gate":coverage["candidate_room_gate_passed"]}),flush=True)
        return coverage

    def render_case(self, staged):
        home=self.pose("seated-home")
        # Current-view selection makes its one existing revision-only save.
        # After that checkpoint, camera work preserves the complete save.
        staged=self.maker_checkpoint("initial Maker comparison",staged)
        maker_before=self.pose("maker-before")
        _,maker_pixels=self.capture("maker-before",canvas=True)
        self.preserve("initial Maker comparison",staged,appearance=True)
        self.close_maker()
        self.compare_pose("return from initial Maker",home,self.pose("seat-after-maker"))
        _,seated_pixels=self.capture("seated")
        if self.args.world=="casino":
            zoomed=self.maximum_zoom(home,staged,"ceiling")
            self.look_at_surface("ceiling",zoomed,staged)
            self.reset(home,staged,leave_open=True)
        zoomed=self.maximum_zoom(home,staged,"floor")
        self.look_at_surface("floor",zoomed,staged)
        self.reset(home,staged)
        self.layout()
        _,reset_pixels=self.capture("reset-seated")
        self.compare_pixels("seated Reset",seated_pixels,reset_pixels)
        staged=self.maker_checkpoint("restored Maker comparison",staged)
        maker_after=self.pose("maker-after")
        self.compare_pose("Maker after maximum-distance look",maker_before,maker_after)
        _,maker_return_pixels=self.capture("maker-after",canvas=True)
        self.compare_pixels("Maker",maker_pixels,maker_return_pixels)
        self.preserve("Maker after maximum-distance look",staged,appearance=True)
        self.close_maker()
        self.compare_pose("final return to seat",home,self.pose("final-seated"))
        self.preserve("completed room-coverage case",staged,appearance=True)

    def run(self, browser):
        profile=self.profile
        context=browser.new_context(viewport={key:profile[key] for key in ("width","height")},
            is_mobile=profile["mobile"],has_touch=profile["mobile"],device_scale_factor=profile["dpr"],
            reduced_motion="reduce",service_workers="block")
        context.set_default_timeout(15000)
        serve=local_route(self.root)
        def route_local(route):
            url=route.request.url
            if url.startswith("blob:http://table.test/"):
                self.report["routed_local_blobs"]+=1
                return route.continue_()
            parsed=urlsplit(url)
            if parsed.netloc=="table.test":
                path=(self.root/(unquote(parsed.path).lstrip("/") or "index.html")).resolve()
                if path.is_relative_to(self.root) and path.is_file():
                    self.served.add(path)
                    self.served_initial.setdefault(str(path.relative_to(self.root)),sha(path.read_bytes()))
            return serve(route)
        context.route("**/*",route_local)
        seed={"bank":1000,"set":{"tableView":"cinematic","table":"floor","sound":False,"ambience":False,
            "coach":False,"speed":3,"keep":True,"sig":False,"rot":False,"studioLooks":[],
            "look":{"world":"christmas","motion":False,"reaction":False}}}
        context.add_init_script(OBSERVER)
        context.add_init_script("localStorage.setItem('qc21-share-rounds','off');if(!localStorage.getItem('bj-cincy'))localStorage.setItem('bj-cincy',JSON.stringify("+json.dumps(seed)+"));")
        self.page=context.new_page()
        self.input_session=context.new_cdp_session(self.page) if profile["mobile"] else None
        self.page.on("pageerror",lambda error:self.report["page_errors"].append(str(error)))
        self.page.on("console",lambda message:self.report["console"].append({"type":message.type,"text":message.text}) if message.type in ("warning","error") else None)
        self.page.on("response",lambda response:self.report["failed_local_responses"].append({"url":response.url,"status":response.status}) if response.url.startswith("http://table.test") and response.status>=400 else None)
        self.page.on("requestfailed",lambda request:self.report["failed_requests"].append({"url":request.url,"error":request.failure}))
        try:
            if self.args.negative_control:
                self.check("negative source is the exact CAMERA-001 public release",self.report["commit"]==OLD_SOURCE,self.report["commit"])
            if self.args.occluded_lodge_control:
                self.check("occluded Lodge source is the exact first CAMERA-002 candidate",
                           self.report["commit"]==OCCLUDED_LODGE_SOURCE,self.report["commit"])
            self.step("open isolated room fixture",lambda:self.page.goto("http://table.test",wait_until="commit",timeout=150000))
            staged=self.setup()
            self.render_case(staged)
            for key in ("page_errors","console","failed_local_responses","failed_requests"):
                self.check("no "+key.replace("_"," "),not self.report[key],self.report[key])
            self.report["source_unchanged"]=source_hashes(self.root)==self.report["source_sha256"] and world_assets(self.root)==self.report["world_asset_sha256"]
            self.check("runtime and world assets remain unchanged",self.report["source_unchanged"])
            self.report["served_asset_sha256"]=hashes(self.root,self.served)
            self.check("all requested source bytes retain their identity",self.report["served_asset_sha256"]==self.served_initial)
            expected_surfaces=2 if self.args.world=="casino" else 1
            self.report["candidate_vertical_contract_passed"]=len(self.report["vertical_contract"])==expected_surfaces and all(row["candidate_gate_passed"] for row in self.report["vertical_contract"])
            self.check("both sources retain the accepted native free-look behavior",self.report["candidate_vertical_contract_passed"])
            self.report["candidate_room_coverage_passed"]=len(self.report["room_surfaces"])==expected_surfaces and all(row["candidate_room_gate_passed"] for row in self.report["room_surfaces"])
            self.check("old-source distinction is limited to expected room coverage",
                       self.report["candidate_room_coverage_passed"] != self.args.negative_control)
            if self.args.world=="christmas":
                self.report["candidate_wood_visibility_passed"]=all(
                    row["wood_visibility"]["candidate_gate_passed"] for row in self.report["room_surfaces"])
                self.check("the occluded-Lodge distinction is limited to the explicit wood-visibility gate",
                           self.report["candidate_wood_visibility_passed"] != self.args.occluded_lodge_control)
            self.report["passed"]=True
        except Exception as error:
            self.report.update(passed=False,failure=str(error),served_asset_sha256=hashes(self.root,self.served))
            self.save()
            for name,read in (("failure_state",self.state),("failure_oracle",lambda:self.page.evaluate("__cameraEvidence"))):
                try:self.report[name]=read()
                except Exception as diagnostic:self.report.setdefault("diagnostic_errors",[]).append({"name":name,"error":str(diagnostic)})
            try:
                png=self.viewport_png();(self.output/"failure.png").write_bytes(png)
                self.report["failure_image_sha256"]=sha(png)
            except Exception as diagnostic:self.report["failure_capture_error"]=str(diagnostic)
            raise
        finally:
            self.save()
            context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output",type=Path,required=True)
    parser.add_argument("--profile",choices=("phone","desktop"),default="phone")
    parser.add_argument("--world",choices=("casino","christmas"),default="casino")
    parser.add_argument("--negative-control",action="store_true")
    parser.add_argument("--occluded-lodge-control",action="store_true")
    parser.add_argument("--executable")
    parser.add_argument("--timeout",type=int,default=600)
    args=parser.parse_args()
    if not 0<args.timeout<=600:parser.error("The whole-process bound must be1–600seconds")
    if args.negative_control and (args.profile!="phone" or args.world!="casino"):
        parser.error("The pinned old case is Casino phone only")
    if args.occluded_lodge_control and (args.negative_control or args.profile!="desktop" or args.world!="christmas"):
        parser.error("The pinned occluded Lodge case is desktop Christmas only and is separate from the old floor control")
    args.view,args.browser,args.styles,args.baseline="cinematic","chromium","photo",False
    args.scope="room"
    args.label="occluded-lodge-negative" if args.occluded_lodge_control else "old-room-negative" if args.negative_control else "candidate-room"
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tests"))
    check=RoomCheck(args)
    def deadline(signum,frame):raise TimeoutError("Room check exceeded its "+str(args.timeout)+"-second whole-process bound")
    signal.signal(signal.SIGALRM,deadline);signal.alarm(args.timeout)
    try:
        with sync_playwright() as playwright:
            launch={"args":["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]}
            if args.executable:launch["executable_path"]=args.executable
            browser=playwright.chromium.launch(**launch)
            check.report["browser"]={"engine":"chromium","version":browser.version}
            try:check.run(browser)
            finally:browser.close()
    finally:
        signal.alarm(0);check.save()


if __name__=="__main__":
    main()
