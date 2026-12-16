#!/usr/bin/env python3
"""Inspect trusted camera gestures and the actual rendered viewing direction.

The WebGL observer records uniforms used by visible framebuffer draws. It never
changes a matrix, calls the camera API, or substitutes input events in the DOM.
"""
import argparse
import hashlib
import io
import json
import math
import signal
import subprocess
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright
from PIL import Image, ImageStat

from capture_world import capture_canvas, local_route, source_hashes
from check_world_realism import WorldCheck, WORLDS, hashes, world_assets


OLD_SOURCE = "51bc4e348369bb9de01811eaeeaa8775b416665e"
OBSERVER = r"""(() => {
  const evidence=window.__cameraEvidence={draws:0,viewDraws:0,pointDraws:0,uploads:0,last:null,lastPointDraw:null,events:[],nativeEvents:[],active:[],programs:0};
  const contexts=new WeakMap(),locations=new WeakMap(),active=new Set();
  const context=gl=>{let s=contexts.get(gl);if(!s){s={program:null,framebuffer:null,programs:new WeakMap()};contexts.set(gl,s)}return s};
  const program=(gl,p)=>{const s=context(gl);let v=s.programs.get(p);if(!v){v={id:++evidence.programs};s.programs.set(p,v)}return v};
  for(const Constructor of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){
    if(!Constructor)continue;
    const proto=Constructor.prototype;
    const wrap=(name,after)=>{const original=proto[name];if(!original)return;
      proto[name]=function(...args){const result=Reflect.apply(original,this,args);after(this,args,result);return result}};
    wrap('getUniformLocation',(gl,[p,name],location)=>{if(location)locations.set(location,{program:p,name})});
    wrap('useProgram',(gl,[p])=>{context(gl).program=p});
    wrap('bindFramebuffer',(gl,[target,buffer])=>{
      if(target===gl.FRAMEBUFFER||target===gl.DRAW_FRAMEBUFFER)context(gl).framebuffer=buffer;
    });
    wrap('uniformMatrix4fv',(gl,[location,transpose,values,offset])=>{
      const entry=locations.get(location);
      if(!entry||transpose||!['viewMatrix','projectionMatrix'].includes(entry.name))return;
      const matrix=Array.from(values).slice(offset||0,(offset||0)+16);
      if(matrix.length!==16||!matrix.every(Number.isFinite))return;
      program(gl,entry.program)[entry.name]={matrix,upload:++evidence.uploads};
    });
    const draw=(gl,args,kind)=>{
      const s=context(gl);
      if(s.framebuffer!==null||!s.program||!gl.canvas.closest?.('#tableScene'))return;
      evidence.draws++;
      const p=program(gl,s.program),v=p.viewMatrix,projection=p.projectionMatrix;
      if(args[0]===gl.POINTS){
        const count=kind.startsWith('drawArrays')?args[2]:args[1];
        const instances=kind==='drawArraysInstanced'?args[3]:kind==='drawElementsInstanced'?args[4]:1;
        evidence.lastPointDraw={serial:++evidence.pointDraws,draw:evidence.draws,program:p.id,count,instances,
          kind,frameBefore:window.QC21Scene?.stats.frames??null,time:performance.now()};
      }
      if(!v||!projection)return;
      const m=v.matrix,forward=[-m[2],-m[6],-m[10]],length=Math.hypot(...forward);
      if(!Number.isFinite(length)||Math.abs(length-1)>.001)return;
      const f=forward.map(x=>x/length),t=[m[12],m[13],m[14]];
      const eye=[0,4,8].map(i=>-(m[i]*t[0]+m[i+1]*t[1]+m[i+2]*t[2]));
      evidence.last={serial:++evidence.viewDraws,draw:evidence.draws,program:p.id,
        viewUpload:v.upload,projectionUpload:projection.upload,view:m.slice(),projection:projection.matrix.slice(),
        forward:f,eye,pitch:Math.asin(Math.max(-1,Math.min(1,f[1])))*180/Math.PI,
        yaw:Math.atan2(-f[0],-f[2])*180/Math.PI,
        radius:Math.hypot(eye[0],eye[1]-.025,eye[2]),
        frameBefore:window.QC21Scene?.stats.frames??null,time:performance.now()};
    };
    for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])wrap(name,(gl,args)=>draw(gl,args,name));
  }
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture']){
    addEventListener(type,event=>{
      if(type==='pointerdown')active.add(event.pointerId);
      if(type==='pointerup'||type==='pointercancel')active.delete(event.pointerId);
      const ownership=window.__cameraOwnership;
      if((type==='pointerup'||type==='pointercancel')&&ownership?.active?.pointer===event.pointerId){
        ownership.releases.push({type,pointer:event.pointerId,trusted:event.isTrusted});ownership.active=null;
      }
      evidence.active=[...active];
      evidence.events.push({type,trusted:event.isTrusted,pointerType:event.pointerType,id:event.pointerId,
        primary:event.isPrimary,x:event.clientX,y:event.clientY,time:event.timeStamp,processed:performance.now(),
        target:{tag:event.target?.tagName,id:event.target?.id,classes:event.target?.className}});
    },true);
  }
  // Observe compatibility events before and after application listeners. This
  // never cancels, re-dispatches or substitutes an input event.
  for(const type of ['touchstart','touchend','touchcancel','mousedown','mouseup','click']){
    for(const capture of [true,false])addEventListener(type,event=>{
      evidence.nativeEvents.push({type,phase:capture?'capture':'bubble',trusted:event.isTrusted,
        defaultPrevented:event.defaultPrevented,cancelable:event.cancelable,time:event.timeStamp,
        processed:performance.now(),pointerType:event.pointerType||null,id:event.pointerId??null,
        x:event.clientX??null,y:event.clientY??null,
        touches:[...(event.changedTouches||[])].map(t=>({id:t.identifier,x:t.clientX,y:t.clientY})),
        target:{tag:event.target?.tagName,id:event.target?.id,button:event.target?.closest?.('button')?.id||null},
        menuOpen:document.querySelector('#m-menu')?.classList.contains('open')||false});
    },capture);
  }
})();"""

PATH = r"""({kind,amount}) => {
  const host=document.querySelector('#tableScene'),r=host.getBoundingClientRect();
  const width=host.clientWidth,height=host.clientHeight,rotated=document.documentElement.classList.contains('rot');
  const screen=(x,y)=>{let u=x/width,v=y/height;if(rotated)[u,v]=[1-v,u];return{x:r.x+u*r.width,y:r.y+v*r.height}};
  const safe=p=>{const hit=document.elementFromPoint(p.x,p.y);
    return p.x>=1&&p.y>=1&&p.x<innerWidth-1&&p.y<innerHeight-1&&hit&&
      !hit.closest('button,a,select,input,textarea,.modal,.sinfo,footer,#rack,.bets,#sceneExploreControls,[role=button]')&&
      !QC21Scene.pick(p.x,p.y)};
  const paths=[];
  if(kind==='vertical'){
    const delta=Math.min(width,height)*Math.abs(amount),start=(height-delta)/2,end=start+delta;
    for(const u of [.5,.35,.65,.25,.75])paths.push([screen(u*width,amount>0?start:end),screen(u*width,amount>0?end:start)]);
  }else{
    const delta=width*Math.abs(amount),start=(width-delta)/2,end=start+delta;
    for(const v of [.36,.46,.28,.56,.64])paths.push([screen(amount>0?end:start,v*height),screen(amount>0?start:end,v*height)]);
  }
  const chosen=paths.find(pair=>pair.every(safe));
  return {start:chosen?.[0],end:chosen?.[1],logical:{width,height},rotated,
    host:{x:r.x,y:r.y,width:r.width,height:r.height},tried:paths};
}"""


class CameraCheck(WorldCheck):
    def __init__(self, args):
        super().__init__(args)
        self.profile = dict(self.profile)
        if args.profile == "tablet":
            self.profile.update(width=768, height=1024)
        self.report.update(
            feature="CAMERA-001", viewport=self.profile, negative_control=args.negative_control, case_scope=args.scope,
            harness_commit=subprocess.check_output(["git","rev-parse","HEAD"],cwd=Path(__file__).resolve().parents[1],text=True).strip(),
            mode="expected old vertical-look failure" if args.negative_control else "candidate camera checks; visual review pending",
            harness_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            helper_sha256={name: hashlib.sha256((Path(__file__).parent / name).read_bytes()).hexdigest()
                           for name in ("check_world_realism.py", "check_chip_art.py", "capture_world.py", "check_table_2d.py")},
            camera_poses=[], gestures=[], vertical_contract=[],
            input_transport="One persistent CDP input session; raw50ms single taps and8-step/30ms touch motion with120ms stationary end dwell; desktop retains native mouse input.",
            oracle="Observation-only visible/default-framebuffer draw using that program's uploaded view/projection matrices; no camera mutation or stale-program substitute.",
            scope="Isolated software WebGL and trusted native camera input. Synthetic game state; no production data or physical-device performance claim.")
        self.save()

    def state(self):
        return self.page.evaluate("""() => {
          const save=JSON.parse(localStorage.getItem('qc21-save-v1'));
          if(!save?.profile||!save.table)throw Error('Missing committed save');
          return {game:{save,live:{profile:JSON.parse(JSON.stringify(__bj.P)),bets:{...__bj.bets},
            phase:__bj.phase,pos:__bj.pos,wallet:[...__bj.ME.chips],
            hands:__bj.hands.map(h=>({cards:h.cards,bet:h.bet,done:h.done})),dealer:__bj.dealer.cards}},
            appearance:{look:__bj.P.set.look,view:__bj.P.set.tableView,signals:__bj.P.set.sig,rotated:__bj.P.set.rot}};
        }""")

    def marker(self):
        return self.page.evaluate("({serial:__cameraEvidence.last?.serial||0,frames:QC21Scene.stats.frames,event:__cameraEvidence.events.length})")

    def native_touch_tap(self, x, y):
        self.input_session.send("Input.dispatchTouchEvent", {
            "type":"touchStart", "touchPoints":[{"x":x,"y":y}], "modifiers":0})
        self.page.wait_for_timeout(50)
        return self.input_session.send("Input.dispatchTouchEvent", {
            "type":"touchEnd", "touchPoints":[], "modifiers":0})

    def touch_motion(self, starts, ends):
        # This native path produced a trusted post-swipe click in the bounded
        # probe. Keep the same endpoints and finger identities, including pinch.
        for step in range(1, 9):
            self.page.wait_for_timeout(30)
            points = [{"x":a["x"]+(b["x"]-a["x"])*step/8,
                       "y":a["y"]+(b["y"]-a["y"])*step/8,"id":i+1}
                      for i,(a,b) in enumerate(zip(starts,ends))]
            self.input_session.send("Input.dispatchTouchEvent", {"type":"touchMove","touchPoints":points,"modifiers":0})
        self.page.wait_for_timeout(120)
        return self.input_session.send("Input.dispatchTouchEvent", {
            "type":"touchMove", "touchPoints":[{**p,"id":i+1} for i,p in enumerate(ends)], "modifiers":0})

    def capture(self, name, canvas=False):
        if self.args.world != "orbital" or name != "look-up":
            return super().capture(name, canvas=canvas)
        # Astral's true-up view is intentionally a sparse starfield. Retain the
        # generic standard-deviation gate for every other image, including all
        # indoor ceilings. These fixed thresholds precede the corrected render.
        assert canvas, "Astral true-up evidence must use the actual canvas"
        render = self.observe(name)
        self.step("wait for the native toast", lambda: self.page.wait_for_function("!document.querySelector('#toast.show')", timeout=9000))
        before = self.page.evaluate("({serial:__cameraEvidence.pointDraws,frames:QC21Scene.stats.frames})")
        path = self.output / (name + ".png")
        png, metadata = self.step("read actual canvas " + name, lambda: capture_canvas(self.page, path))
        draw = self.page.evaluate("({point:__cameraEvidence.lastPointDraw,view:__cameraEvidence.last,frames:QC21Scene.stats.frames})")
        pixels = Image.open(io.BytesIO(png)).convert("RGB")
        statistics = ImageStat.Stat(pixels)
        background = (2, 6, 17)  # buildWorld's source background, #020611.
        background_pixels = bright_pixels = 0
        quadrants = [0, 0, 0, 0]
        colors = pixels.getcolors(pixels.width * pixels.height)
        dominant_count, dominant = max(colors, key=lambda item: item[0])
        for index, rgb in enumerate(pixels.getdata()):
            if all(abs(a-b) <= 2 for a,b in zip(rgb, background)):
                background_pixels += 1
            if min(rgb) < 32:
                continue
            bright_pixels += 1
            x, y = index % pixels.width, index // pixels.width
            side = 0 if x < pixels.width*.45 else 1 if x >= pixels.width*.55 else None
            half = 0 if y < pixels.height*.45 else 1 if y >= pixels.height*.55 else None
            if side is not None and half is not None:
                quadrants[half*2+side] += 1
        metrics = {"kind": "source-specific sparse Astral true-up star coverage",
            "thresholds": {"background_rgb": list(background), "background_channel_tolerance": 2,
                "background_fraction_above": .9, "bright_minimum_each_channel": 32,
                "minimum_bright_pixels": 16, "minimum_bright_pixels_per_outer_quadrant": 1,
                "excluded_central_cross_fraction": .1, "minimum_nonzero_stddev": 0, "source_star_count": 4200},
            "dominant_rgb": dominant, "dominant_pixels": dominant_count,
            "background_fraction": background_pixels/(pixels.width*pixels.height),
            "bright_pixels": bright_pixels, "outer_quadrants_top_left_top_right_bottom_left_bottom_right": quadrants,
            "rgb_mean": statistics.mean, "rgb_stddev": statistics.stddev,
            "rgb_extrema": statistics.extrema, "generic_stddev_gate_passed": max(statistics.stddev) > 3,
            "point_draw_before": before, "actual_draw": draw}
        row = {"name": name, "file": path.name, "sha256": hashlib.sha256(png).hexdigest(),
            "capture": metadata, "pixel_size": {"width": pixels.width, "height": pixels.height},
            "renderer": render, "state": self.state(), "star_coverage": metrics}
        self.report["images"].append(row)
        self.save()
        point = draw["point"]
        self.check("Astral star geometry is submitted in a fresh actual visible camera frame", bool(point) and
                   point["count"] == 4200 and point["instances"] == 1 and point["serial"] > before["serial"] and
                   point["frameBefore"] >= before["frames"] and point["frameBefore"] >= draw["frames"]-1 and
                   point["frameBefore"] == draw["view"]["frameBefore"], metrics)
        self.check("Astral sky retains its source dark background", all(abs(a-b) <= 2 for a,b in zip(dominant, background)) and
                   metrics["background_fraction"] > .9, metrics)
        self.check("Astral bright stars span every outer image quadrant", bright_pixels >= 16 and all(q >= 1 for q in quadrants), metrics)
        self.check("Astral sky contains nonuniform rendered signal", max(statistics.stddev) > 0, metrics)
        print(json.dumps({"world": self.args.world, "profile": self.args.profile, "image": path.name}), flush=True)
        return row, pixels

    def install_menu_observer(self):
        result = self.page.evaluate("""() => {
          if(window.__cameraMenu)return {installed:true,reused:true};
          const button=document.querySelector('#bMenu'),menu=document.querySelector('#m-menu');
          if(!button||!menu||typeof button.onclick!=='function')return {installed:false};
          const snapshot=()=>({className:menu.className,open:menu.classList.contains('open'),hidden:menu.hidden});
          const state=window.__cameraMenu={calls:[],mutations:[]},original=button.onclick;
          button.onclick=function(...args){
            const row={trusted:args[0]?.isTrusted,type:args[0]?.type,time:performance.now(),before:snapshot()};
            state.calls.push(row);
            try{return Reflect.apply(original,this,args)}
            finally{row.after=snapshot();row.finished=performance.now()}
          };
          new MutationObserver(records=>{
            for(const record of records)state.mutations.push({time:performance.now(),oldClass:record.oldValue,...snapshot()});
          }).observe(menu,{attributes:true,attributeFilter:['class'],attributeOldValue:true});
          return {installed:true,reused:false};
        }""")
        self.check("menu observer forwards its existing native click handler", result["installed"], result)

    def tap(self, selector):
        if selector != "#bMenu":
            return super().tap(selector)
        before = self.page.evaluate("""() => ({pointer:__cameraEvidence.events.length,
          native:__cameraEvidence.nativeEvents.length,calls:__cameraMenu.calls.length,mutations:__cameraMenu.mutations.length})""")
        row = {"selector": selector, "before": before, "transport":
            "persistent-CDP raw touch tap,50ms,one activation" if self.profile["mobile"] else "native Playwright mouse.click"}
        self.report.setdefault("menu_activation_traces", []).append(row)
        try:
            result = super().tap(selector)
            self.step("native Menu activation opens its visible dialog", lambda: self.page.wait_for_function("""() => {
              const menu=document.querySelector('#m-menu'),r=menu.getBoundingClientRect(),s=getComputedStyle(menu);
              return menu.classList.contains('open')&&r.width>0&&r.height>0&&s.visibility==='visible'&&s.display!=='none';
            }""", timeout=3000))
            return result
        finally:
            row["after"] = self.page.evaluate("""before => ({
              pointers:__cameraEvidence.events.slice(before.pointer),native:__cameraEvidence.nativeEvents.slice(before.native),
              calls:__cameraMenu.calls.slice(before.calls),mutations:__cameraMenu.mutations.slice(before.mutations),
              current:{className:document.querySelector('#m-menu').className,
                open:document.querySelector('#m-menu').classList.contains('open'),
                exploring:QC21Scene.exploring,activePointers:__cameraEvidence.active}})""", before)
            self.save()

    def install_ownership_observer(self):
        result = self.page.evaluate("""() => {
          if(window.__cameraOwnership)return {installed:true,reused:true};
          if(typeof window.qc21Grab!=='function'||typeof window.qc21CancelGrab!=='function')return {installed:false};
          const state=window.__cameraOwnership={active:null,grabs:[],cancellations:[],releases:[]};
          const grab=window.qc21Grab,cancel=window.qc21CancelGrab;
          window.qc21Grab=function(...args){
            const returned=Reflect.apply(grab,this,args),event=args[0],button=args[1];
            const row={pointer:event?.pointerId,value:button?.dataset?.v??null,key:button?.dataset?.k??null,
              trusted:event?.isTrusted,returned};
            state.grabs.push(row);if(returned===true)state.active={pointer:row.pointer,value:row.value,key:row.key};
            return returned;
          };
          window.qc21CancelGrab=function(...args){
            const pointer=args[0],owned=state.active,returned=Reflect.apply(cancel,this,args);
            const matched=!!owned&&owned.pointer===pointer;
            state.cancellations.push({pointer,owned:owned?{...owned}:null,matched,returnType:typeof returned});
            if(matched)state.active=null;
            return returned;
          };
          return {installed:true,reused:false};
        }""")
        self.check("public chip ownership observer forwards existing functions", result["installed"], result)

    def pose(self, label, marker=None):
        if marker is not None:
            self.step("require a fresh visible matrix draw: " + label, lambda: self.page.wait_for_function("""before=>{
              const last=__cameraEvidence.last;
              return QC21Scene.ready&&QC21Scene.stats.frames>before.frames&&last&&last.serial>before.serial&&
                last.frameBefore>=before.frames;
            }""", arg=marker, timeout=45000))
        self.settle()
        row = self.page.evaluate("""label=>({label,...__cameraEvidence.last,frames:QC21Scene.stats.frames,
          visibleDraws:__cameraEvidence.draws,viewDraws:__cameraEvidence.viewDraws,
          logical:{width:document.querySelector('#tableScene').clientWidth,height:document.querySelector('#tableScene').clientHeight},
          rotated:document.documentElement.classList.contains('rot'),exploring:QC21Scene.exploring,
          phase:__bj.phase,bank:__bj.P.bank})""", label)
        self.check("observed pose comes from an actual visible WebGL draw", bool(row.get("view")) and
                   row["frameBefore"] >= row["frames"] - 1 and row["serial"] > 0, row)
        self.check("camera pose is finite and its eye remains above the room floor",
                   all(math.isfinite(x) for x in row["eye"] + row["forward"]) and row["eye"][1] > 0, row)
        self.report["camera_poses"].append(row)
        self.save()
        return row

    def event_check(self, label, marker, touch, canceled=False, fingers=1):
        result = self.page.evaluate("""start=>({events:__cameraEvidence.events.slice(start),active:__cameraEvidence.active,
          ownership:window.__cameraOwnership,ghosts:document.querySelectorAll('.chip.drag').length})""", marker["event"])
        events = result["events"]
        expected_type = "touch" if touch else "mouse"
        relevant = [e for e in events if e["pointerType"] == expected_type]
        self.check(label + " uses trusted browser pointer input", bool(relevant) and all(e["trusted"] for e in relevant), result)
        self.check(label + " includes the intended pointer sequence",
                   sum(e["type"] == "pointerdown" for e in relevant) >= fingers and
                   any(e["type"] == "pointermove" for e in relevant) and
                   any(e["type"] == ("pointercancel" if canceled else "pointerup") for e in relevant), result)
        self.check(label + " releases all pointers and chip ownership", not result["active"] and
                   result["ownership"]["active"] is None and result["ghosts"] == 0, result)
        return result

    def drag(self, label, kind, amount, expected, cancel=False):
        before = self.marker()
        path = self.page.evaluate(PATH, {"kind": kind, "amount": amount})
        self.check(label + " starts and ends on measured camera surface", bool(path.get("start")) and bool(path.get("end")), path)
        start, end = path["start"], path["end"]
        row = {"label": label, "path": path, "before": before, "cancel": cancel,
               "motion": {"steps":8,"step_interval_ms":30,"stationary_dwell_ms":120,"final_stationary_move":True} if self.profile["mobile"] else None}
        self.report["gestures"].append(row)
        self.save()
        if self.profile["mobile"]:
            session = self.input_session
            self.step(label + " touch start", lambda: session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{**start, "id": 1}], "modifiers":0}))
            self.step(label + " paced touch move and stationary end", lambda: self.touch_motion([start], [end]))
            self.step(label + " touch release", lambda: session.send("Input.dispatchTouchEvent", {"type": "touchCancel" if cancel else "touchEnd", "touchPoints": [], "modifiers":0}))
        else:
            self.step(label + " mouse drag", lambda: (self.page.mouse.move(**start), self.page.mouse.down(),
                                                      self.page.mouse.move(**end, steps=2), self.page.mouse.up()))
        row["events"] = self.event_check(label, before, self.profile["mobile"], cancel)
        row["after"] = self.pose(label, before)
        self.preserve(label, expected, appearance=True)
        return row["after"]

    def controls(self, open_controls):
        if open_controls:
            self.tap("#bMenu")
            self.tap("#bExplore3D")
        else:
            self.tap("#sceneBackToPlay")
        self.check("camera controls have the requested state", self.page.evaluate("QC21Scene.exploring") == open_controls)

    def layout(self):
        row = self.page.evaluate("""() => {
          const host=document.querySelector('#tableScene'),r=host.getBoundingClientRect(),rot=document.documentElement.classList.contains('rot');
          const controls=[...document.querySelectorAll('#rack .chip')].map(el=>{
            const a=QC21Scene.anchor(el);let u=a?.x/100,v=a?.y/100;if(rot)[u,v]=[1-v,u];
            const x=r.x+u*r.width,y=r.y+v*r.height;
            return {value:+el.dataset.v,disabled:el.disabled,anchor:a,inside:!!a&&x>=0&&y>=0&&x<innerWidth&&y<innerHeight,
              picked:!!a&&QC21Scene.pick(x,y)===el};
          });
          const ui=['#bMenu','#bDeal','#bClear','#bank'].map(selector=>{
            const el=document.querySelector(selector),b=el.getBoundingClientRect(),s=getComputedStyle(el),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
            return {selector,visible:b.width>0&&b.height>0&&s.display!=='none'&&s.visibility==='visible',
              inside:b.x>=-.5&&b.y>=-.5&&b.right<=innerWidth+.5&&b.bottom<=innerHeight+.5,
              hit:hit===el||el.contains(hit),bounds:{x:b.x,y:b.y,width:b.width,height:b.height}};
          });
          return {controls,ui,rotated:rot,bank:__bj.P.bank,phase:__bj.phase,documentWidth:document.documentElement.scrollWidth,
            viewport:{width:innerWidth,height:innerHeight},logical:{width:host.clientWidth,height:host.clientHeight}};
        }""")
        self.report.setdefault("seated_layouts", []).append(row)
        self.check("all six wallet denominations stay inside the restored view", [c["value"] for c in row["controls"]] == [1,5,25,100,500,1000]
                   and all(c["inside"] for c in row["controls"]), row)
        self.check("restored physical controls retain their exact enabled picking guards", all(
            c["disabled"] == (row["phase"] != "betting" or c["value"] > row["bank"]) and c["picked"] != c["disabled"]
            for c in row["controls"]), row)
        self.check("restored visible UI remains reachable", row["documentWidth"] <= row["viewport"]["width"]+1 and all(
            c["visible"] and c["inside"] and (c["selector"] == "#bank" or c["hit"]) for c in row["ui"]), row)

    def reset(self, home, expected, leave_open=False):
        if not self.page.evaluate("QC21Scene.exploring"):
            self.controls(True)
        before = self.marker()
        self.tap("#sceneResetView")
        reset = self.pose("native-reset", before)
        self.check("native Reset restores the current world's exact seated camera",
                   max(abs(a-b) for key in ("view", "projection") for a,b in zip(reset[key],home[key])) < .0001,
                   {"home": home, "reset": reset})
        self.preserve("native Reset", expected, appearance=True)
        if not leave_open:
            self.controls(False)
            self.preserve("camera controls closed", expected, appearance=True)
        return reset

    def vertical(self, label, direction, home, expected, capture=True):
        pose = self.drag(label, "vertical", direction * .78, expected)
        elevation_ok = pose["pitch"] >= 80 if direction > 0 else pose["pitch"] <= -80
        eye_ok = max(abs(a-b) for a,b in zip(pose["eye"],home["eye"])) < .002
        row = {"label": label, "direction": "up" if direction > 0 else "down", "pitch": pose["pitch"],
               "candidate_elevation_passed": elevation_ok, "candidate_fixed_eye_passed": eye_ok,
               "candidate_gate_passed": elevation_ok and eye_ok}
        self.report["vertical_contract"].append(row)
        if self.args.negative_control:
            self.check("pinned old source fails only the intended vertical-look contract", not row["candidate_gate_passed"], row)
            self.check("old source still aims downward at the table", pose["pitch"] < 0, pose["pitch"])
        else:
            self.check("native vertical drag reaches the requested true world elevation", elevation_ok, row)
            self.check("vertical look leaves the safe seated eye unchanged", eye_ok, row)
            self.check("gaze remains upright below the pole singularity", abs(pose["pitch"]) < 89, pose["pitch"])
        if capture:
            self.capture(label, canvas=True)
        return pose

    def pinch(self, home, expected):
        points = self.page.evaluate("""() => {
          const host=document.querySelector('#tableScene'),r=host.getBoundingClientRect(),rot=document.documentElement.classList.contains('rot');
          const screen=(u,v)=>{if(rot)[u,v]=[1-v,u];return{x:r.x+u*r.width,y:r.y+v*r.height}};
          const chip=document.querySelector('#rack [data-v="25"]'),anchor=QC21Scene.anchor(chip),first=screen(anchor.x/100,anchor.y/100);
          const safe=p=>p.x>5&&p.y>5&&p.x<innerWidth-5&&p.y<innerHeight-5&&
            !document.elementFromPoint(p.x,p.y)?.closest('button,a,select,input,textarea,.modal,.sinfo,footer,#sceneExploreControls,[role=button]');
          for(const uv of [[.25,.33],[.75,.33],[.5,.2]]){
            const second=screen(...uv);if(!safe(second)||QC21Scene.pick(second.x,second.y))continue;
            const mid={x:(first.x+second.x)/2,y:(first.y+second.y)/2};
            const end=[first,second].map(p=>({x:mid.x+(p.x-mid.x)*1.25,y:mid.y+(p.y-mid.y)*1.25}));
            if(end.every(safe))return {start:[first,second],end,chipPicked:QC21Scene.pick(first.x,first.y)===chip,disabled:chip.disabled};
          }return null;
        }""")
        self.check("pinch begins on an actual enabled $25 chip with a safe second finger", bool(points) and points["chipPicked"] and not points["disabled"], points)
        before = self.marker()
        session = self.input_session
        send = lambda kind, values: session.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{**p, "id": i+1} for i,p in enumerate(values)], "modifiers":0})
        self.step("reserve chip with first native finger", lambda: send("touchStart", points["start"][:1]))
        grab = self.page.evaluate("({last:__cameraOwnership.grabs.at(-1),active:__cameraOwnership.active,cancellations:__cameraOwnership.cancellations.length})")
        self.check("first finger reserves chip ownership", bool(grab["last"]) and bool(grab["active"]) and grab["last"]["returned"] is True and
                   grab["last"]["trusted"] is True and grab["last"]["value"] == "25" and
                   grab["active"]["pointer"] == grab["last"]["pointer"], grab)
        self.step("add second native finger", lambda: send("touchStart", points["start"]))
        canceled = self.page.evaluate("""start=>({active:__cameraOwnership.active,
          cancellations:__cameraOwnership.cancellations.slice(start),ghosts:document.querySelectorAll('.chip.drag').length})""", grab["cancellations"])
        self.check("second finger cancels the same owned chip pointer before camera pinch", canceled["active"] is None and
                   canceled["ghosts"] == 0 and any(c["matched"] and c["pointer"] == grab["last"]["pointer"]
                                                for c in canceled["cancellations"]), canceled)
        self.step("paced native pinch outward and stationary end", lambda: self.touch_motion(points["start"], points["end"]))
        self.step("release both fingers", lambda: send("touchEnd", []))
        events = self.event_check("two-finger pinch", before, True, fingers=2)
        zoom = self.pose("pinch-zoom-in", before)
        self.check("native pinch changes camera distance without changing gaze", zoom["radius"] < home["radius"] * .9 and
                   abs(zoom["pitch"]-home["pitch"]) < .01 and abs(zoom["yaw"]-home["yaw"]) < .01, zoom)
        self.preserve("pinch handoff and zoom", expected, appearance=True)
        self.report["gestures"].append({"label": "pinch", "points": points, "events": events, "after": zoom})
        before = self.marker()
        self.step("reverse pinch touchStart", lambda: send("touchStart", points["end"]))
        self.step("paced reverse pinch and stationary end", lambda: self.touch_motion(points["end"], points["start"]))
        self.step("reverse pinch touchEnd", lambda: send("touchEnd", []))
        self.event_check("reverse pinch", before, True, fingers=2)
        restored = self.pose("pinch-zoom-out", before)
        self.check("reverse pinch restores camera distance", abs(restored["radius"]-home["radius"]) < .01, restored)
        self.preserve("reverse pinch", expected, appearance=True)

    def setup(self):
        self.ready()
        self.install_ownership_observer()
        self.install_menu_observer()
        self.tap("#hPlay")
        self.observe("initial-seated")
        if self.args.scope in ("core", "touch-tail", "hand-tail"):
            from test_table import edit_saved_game
            self.step("prepare isolated active-hand shoe", lambda: edit_saved_game(self.page, """({table})=>{
              const cards=table.shoe.match(/../g);
              ['8S','9D','8H','7C','5S'].forEach((card,offset)=>{
                const to=table.pos+offset,from=cards.indexOf(card,to);if(from<0)throw Error('Fixture card absent');
                [cards[to],cards[from]]=[cards[from],cards[to]];
              });table.shoe=cards.join('');
            }"""))
            self.step("restore prepared isolated shoe", lambda: self.page.reload(wait_until="commit", timeout=150000))
            self.ready()
            self.install_ownership_observer()
            self.install_menu_observer()
            self.tap("#hPlay")
            self.canvas = None
            self.observe("fixture-restored")
        self.maker()
        self.choose_world(self.args.world)
        if (self.args.world == "christmas" and self.args.scope == "world") or (
                self.args.world == "casino" and self.args.profile == "phone" and self.args.scope == "core" and not self.args.negative_control):
            preview_state = self.state()
            self.capture("maker", canvas=True)
            self.preserve(self.args.world + " Maker capture", preview_state, appearance=True)
        self.close_maker()
        self.wager(25)
        self.observe("native-wager")
        self.layout()
        staged = self.state()
        self.check("native wager stages exactly $25 and $975", self.page.evaluate("__bj.bets.main===25&&__bj.P.bank===975"))
        self.report["staged_state"] = staged
        return staged

    def render_case(self, staged):
        home = self.pose("seated-home")
        if self.args.scope in ("touch-tail", "hand-tail"):
            self.reset(home, staged)
            if self.args.scope == "touch-tail":
                self.zoom_recovery(home, staged)
                self.reset(home, staged)
                self.prepared_hand()
            else:
                self.active_hand(home, staged)
            return
        self.capture("seated")
        up = self.vertical("look-up", 1, home, staged)
        self.controls(True)
        before = self.marker()
        self.controls(False)
        done = self.pose("Done-keeps-gaze", before)
        self.check("closing camera controls preserves the current gaze",
                   max(abs(a-b) for a,b in zip(done["view"],up["view"])) < .0001, {"up":up,"done":done})
        self.preserve("Done preserves the wager and appearance", staged, appearance=True)
        self.reset(home, staged)
        self.vertical("look-down", -1, home, staged)
        self.reset(home, staged)
        self.layout()
        if self.args.scope == "world":
            self.preserve("completed world look", staged, appearance=True)
            return

        yaws = [home["yaw"]]
        for index in range(4):
            pose = self.drag("horizontal-quarter-" + str(index+1), "horizontal", .5, staged)
            yaws.append(pose["yaw"])
            self.check("horizontal orbit keeps safe eye elevation", abs(pose["eye"][1]-home["eye"][1]) < .002, pose)
        turns = [(b-a+180)%360-180 for a,b in zip(yaws,yaws[1:])]
        self.report["horizontal_sweep"] = {"yaw_samples":yaws,"increments":turns,"total":sum(turns)}
        self.check("trusted horizontal gestures complete a full continuous sweep", all(85 < d < 95 for d in turns) and abs(sum(turns)-360) < 1,
                   self.report["horizontal_sweep"])
        self.reset(home, staged)
        self.zoom_recovery(home, staged)
        self.reset(home, staged)
        self.active_hand(home, staged)

    def zoom_recovery(self, home, staged):
        if self.profile["mobile"]:
            self.pinch(home, staged)
            self.drag("camera-pointer-cancel", "horizontal", .12, staged, cancel=True)
            self.drag("next-drag-after-cancel", "horizontal", -.08, staged)
        else:
            path = self.page.evaluate(PATH, {"kind":"horizontal","amount":.12})
            self.check("wheel starts over the actual camera surface", bool(path.get("start")), path)
            before = self.marker()
            self.page.mouse.move(**path["start"])
            self.page.mouse.wheel(0, -120)
            zoom = self.pose("native-wheel", before)
            self.check("native wheel zoom changes camera distance", zoom["radius"] < home["radius"]-.2, zoom)
            self.preserve("mouse wheel", staged, appearance=True)

    def prepared_hand(self):
        self.tap("#bDeal")
        self.step("wait for the prepared active hand", lambda: self.page.wait_for_function("__bj.phase==='player'&&!__bj.busy", timeout=45000))
        self.observe("active-hand")
        active = self.state()
        self.check("prepared active hand retains its exact $25 stake", self.page.evaluate("""__bj.P.bank===975&&__bj.hands.length===1&&
          __bj.hands[0].bet===25&&__bj.hands[0].cards.map(c=>c.r+c.s).join(',')==='8S,8H'&&
          __bj.dealer.cards.map(c=>c.r+c.s).join(',')==='9D,7C'"""))
        self.report["active_state"] = active
        self.save()
        return active

    def active_hand(self, home, staged):
        active = self.prepared_hand()
        # Dealt hands use the closer hand framing. Look and Reset contracts
        # during the hand are measured from that framing, not the betting seat.
        seat = home
        home = self.pose("hand-home")
        if not self.args.negative_control:
            self.check("dealt hand frames the cards closer than the betting seat",
                       home["radius"] < seat["radius"] - .5, {"betting": seat["radius"], "hand": home["radius"]})
        if self.args.profile == "tablet":
            self.check("saved hand signals remain enabled before camera controls", self.page.evaluate("__bj.P.set.sig===true"))
            self.controls(True)
            self.check("explicit camera mode exposes normal hand controls", self.page.locator('#acts [data-a="stand"]').is_visible())
        self.vertical("active-look-up", 1, home, active, capture=False)
        self.reset(home, active, leave_open=self.args.profile == "tablet")
        self.vertical("active-look-down", -1, home, active, capture=False)
        self.reset(home, active, leave_open=True)
        before = self.marker()
        self.page.keyboard.press("ArrowUp")
        key_pose = self.pose("native-ArrowUp", before)
        if not self.args.negative_control:
            self.check("ArrowUp raises the true gaze", key_pose["pitch"] > home["pitch"] + 7, key_pose)
        else:
            self.check("old ArrowUp reproduces fixed-target downward orbit", key_pose["pitch"] < home["pitch"]-7, key_pose)
        self.preserve("keyboard camera input", active, appearance=True)
        before = self.marker()
        self.page.keyboard.press("ArrowDown")
        down_key = self.pose("native-ArrowDown", before)
        self.check("ArrowDown reverses the same camera adjustment", abs(down_key["pitch"]-home["pitch"]) < .01, down_key)
        self.preserve("reverse keyboard camera input", active, appearance=True)
        self.reset(home, active)
        self.capture("reset-active-hand")
        self.preserve("final active hand is unchanged by every camera input", active, appearance=True)
        self.check("all six disabled wallet controls remain visible after Reset", self.page.evaluate("""() =>
          [...document.querySelectorAll('#rack .chip')].length===6&&[...document.querySelectorAll('#rack .chip')].every(el=>{
            const a=QC21Scene.anchor(el);return el.disabled&&a&&a.x>=0&&a.x<=100&&a.y>=0&&a.y<=100})"""))
        if self.args.profile == "tablet":
            self.check("Done restores signal mode without changing the saved preference", self.page.evaluate("__bj.P.set.sig===true&&!QC21Scene.exploring") and
                       not self.page.locator("#acts").is_visible())

    def run(self, browser):
        profile = self.profile
        context = browser.new_context(viewport={k:profile[k] for k in ("width","height")},
            is_mobile=profile["mobile"],has_touch=profile["mobile"],device_scale_factor=profile["dpr"],
            reduced_motion="reduce",service_workers="block")
        context.set_default_timeout(15000)
        serve = local_route(self.root)
        def route_local(route):
            url = route.request.url
            if url.startswith("blob:http://table.test/"):
                self.report["routed_local_blobs"] += 1
                return route.continue_()
            parsed = urlsplit(url)
            if parsed.netloc == "table.test":
                path = (self.root/(unquote(parsed.path).lstrip("/") or "index.html")).resolve()
                if path.is_relative_to(self.root) and path.is_file():
                    self.served.add(path)
                    self.served_initial.setdefault(str(path.relative_to(self.root)),hashlib.sha256(path.read_bytes()).hexdigest())
            return serve(route)
        context.route("**/*",route_local)
        seed={"bank":1000,"set":{"tableView":"cinematic","table":"floor","sound":False,"ambience":False,
            "coach":False,"speed":3,"keep":True,"sig":self.args.profile=="tablet","rot":self.args.profile=="tablet",
            "studioLooks":[],"look":{"world":self.args.world,"motion":False,"reaction":False}}}
        context.add_init_script(OBSERVER)
        context.add_init_script("localStorage.setItem('qc21-share-rounds','off');if(!localStorage.getItem('bj-cincy'))localStorage.setItem('bj-cincy',JSON.stringify("+json.dumps(seed)+"));")
        self.page=context.new_page()
        self.input_session=context.new_cdp_session(self.page) if profile["mobile"] else None
        self.page.on("pageerror",lambda e:self.report["page_errors"].append(str(e)))
        self.page.on("console",lambda m:self.report["console"].append({"type":m.type,"text":m.text}) if m.type in ("warning","error") else None)
        self.page.on("response",lambda r:self.report["failed_local_responses"].append({"url":r.url,"status":r.status}) if r.url.startswith("http://table.test") and r.status>=400 else None)
        self.page.on("requestfailed",lambda r:self.report["failed_requests"].append({"url":r.url,"error":r.failure}))
        try:
            if self.args.negative_control:
                self.check("negative source is the exact pinned published release",self.report["commit"]==OLD_SOURCE,self.report["commit"])
            self.step("open isolated camera fixture",lambda:self.page.goto("http://table.test",wait_until="commit",timeout=150000))
            staged=self.setup()
            self.render_case(staged)
            for key in ("page_errors","console","failed_local_responses","failed_requests"):
                self.check("no "+key.replace("_"," "),not self.report[key],self.report[key])
            self.report["source_unchanged"]=source_hashes(self.root)==self.report["source_sha256"] and world_assets(self.root)==self.report["world_asset_sha256"]
            self.check("runtime and world assets remain unchanged",self.report["source_unchanged"])
            self.report["served_asset_sha256"]=hashes(self.root,self.served)
            self.check("all requested source bytes retain their identity",self.report["served_asset_sha256"]==self.served_initial)
            if self.args.scope != "touch-tail":
                self.report["candidate_vertical_contract_passed"]=all(row["candidate_gate_passed"] for row in self.report["vertical_contract"])
                self.check("negative control differs only in its expected vertical contract",self.report["candidate_vertical_contract_passed"] != self.args.negative_control)
            else:
                self.report["candidate_vertical_contract_passed"]=None
                self.report["vertical_contract_scope"]="Not exercised by the tablet touch-recovery completion scope"
            self.report["passed"]=True
        except Exception as error:
            self.report.update(passed=False,failure=str(error),served_asset_sha256=hashes(self.root,self.served))
            self.save()
            for name,read in (("failure_state",self.state),("failure_oracle",lambda:self.page.evaluate("__cameraEvidence")),
                              ("failure_ownership",lambda:self.page.evaluate("window.__cameraOwnership")),
                              ("failure_menu",lambda:self.page.evaluate("window.__cameraMenu")),
                              ("failure_document",lambda:self.page.evaluate("({url:location.href,readyState:document.readyState,game:!!window.__bj,scene:document.querySelector('#tableScene')?.dataset.scene})"))):
                try:self.report[name]=read()
                except Exception as diagnostic:self.report.setdefault("diagnostic_errors",[]).append({"name":name,"error":str(diagnostic)})
                self.save()
            try:
                png=self.viewport_png();(self.output/"failure.png").write_bytes(png)
                self.report["failure_image_sha256"]=hashlib.sha256(png).hexdigest()
            except Exception as diagnostic:self.report["failure_capture_error"]=str(diagnostic)
            raise
        finally:
            self.save()
            context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output",type=Path,required=True)
    parser.add_argument("--profile",choices=("phone","tablet","desktop"),default="phone")
    parser.add_argument("--world",choices=WORLDS,default="casino")
    parser.add_argument("--scope",choices=("core","world","touch-tail","hand-tail"),default="core")
    parser.add_argument("--negative-control",action="store_true")
    parser.add_argument("--executable")
    parser.add_argument("--timeout",type=int,default=600)
    args=parser.parse_args()
    args.view,args.browser,args.styles,args.baseline="cinematic","chromium","photo",False
    args.label="old-negative" if args.negative_control else "candidate"
    if args.negative_control and (args.world!="casino" or args.profile!="phone" or args.scope!="core"):
        parser.error("The pinned negative is the Casino phone core case")
    if args.scope in ("touch-tail","hand-tail") and (args.world!="casino" or args.profile not in ("phone","tablet")):
        parser.error("Completion scopes require the Casino phone or tablet case")
    if args.scope=="touch-tail" and args.profile!="tablet":
        parser.error("The touch-recovery completion scope is tablet only")
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tests"))
    check=CameraCheck(args)
    def deadline(signum,frame):raise TimeoutError("Camera check exceeded its 600-second whole-process bound")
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
