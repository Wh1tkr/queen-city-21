#!/usr/bin/env python3
"""Observe native table-position gestures in an isolated real-WebGL game.

The camera oracle, paced touch transport, save snapshots and chip-ownership
observer are the accepted CAMERA-001 helpers. No camera mutation API is called.
"""
import argparse
import hashlib
import json
import math
import signal
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

from PIL import Image, ImageDraw, ImageStat
from playwright.sync_api import sync_playwright

from capture_world import local_route, source_hashes
from check_camera_look import CameraCheck, OBSERVER
from check_camera_room import RoomCheck
from check_world_realism import hashes, world_assets


OLD_SOURCE = "61539141ad1a93a59f282c537e06f5116704e63e"
POSITION_EVENTS = r"""(() => {
  window.__positionInput=[];
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel','keydown','keyup'])
    addEventListener(type,event=>__positionInput.push({type,trusted:event.isTrusted,
      id:event.pointerId??null,pointerType:event.pointerType??null,key:event.key??null,
      shift:event.shiftKey,x:event.clientX??null,y:event.clientY??null,
      time:event.timeStamp}),true);
})();"""

MOVE_PATH = r"""({dx,dy,scale,touch,chip}) => {
  const host=document.querySelector('#tableScene'),r=host.getBoundingClientRect();
  const width=host.clientWidth,height=host.clientHeight,m=Math.min(width,height);
  const rotated=document.documentElement.classList.contains('rot');
  const screen=(x,y)=>{let u=x/width,v=y/height;if(rotated)[u,v]=[1-v,u];
    return{x:r.x+u*r.width,y:r.y+v*r.height}};
  const safe=p=>{const hit=document.elementFromPoint(p.x,p.y);return p.x>3&&p.y>3&&
    p.x<innerWidth-3&&p.y<innerHeight-3&&hit&&!hit.closest(
      'button,a,select,input,textarea,.modal,.sinfo,footer,#rack,.bets,#sceneExploreControls,[role=button]')&&
    !QC21Scene.pick(p.x,p.y)};
  const candidates=[];
  if(chip){const el=document.querySelector('#rack [data-v="25"]'),a=QC21Scene.anchor(el);
    if(a)candidates.push([a.x*width/100,a.y*height/100]);}
  // A long rotated-tablet approach can start higher while retaining the same
  // native endpoint, viewport and UI-exclusion checks below.
  else for(const v of [.30,.40,.20,.50,.60,.15,.70,...(touch&&rotated&&dy>=.75?[.10]:[])])for(const u of [.5,.35,.65,.25,.75])
    candidates.push([u*width,v*height]);
  for(const [cx,cy] of candidates){
    const gap=touch?m*.20:0;
    const logicalStart=touch?[[cx-gap/2,cy],[cx+gap/2,cy]]:[[cx,cy]];
    const logicalEnd=logicalStart.map(([x,y])=>[cx+(x-cx)*scale+dx*m,cy+(y-cy)*scale+dy*m]);
    const start=logicalStart.map(p=>screen(...p)),end=logicalEnd.map(p=>screen(...p));
    if(!(chip?start.every(p=>p.x>3&&p.y>3&&p.x<innerWidth-3&&p.y<innerHeight-3):start.every(safe))||!end.every(safe))continue;
    return {start,end,logicalStart,logicalEnd,dx,dy,scale,logical:{width,height},rotated,
      chipPicked:chip?QC21Scene.pick(start[0].x,start[0].y)===document.querySelector('#rack [data-v="25"]'):null,
      host:{x:r.x,y:r.y,width:r.width,height:r.height},viewport:{width:innerWidth,height:innerHeight}};
  }
  return null;
}"""

LANDMARKS = r"""() => {
  const host=document.querySelector('#tableScene'),r=host.getBoundingClientRect();
  const rotated=document.documentElement.classList.contains('rot');
  const read=el=>{const a=QC21Scene.anchor(el);if(!a)return null;
    let u=a.x/100,v=a.y/100;if(rotated)[u,v]=[1-v,u];
    return {label:typeof el==='string'?el:el.getAttribute('aria-label'),world:a.world,
      rotation_degrees:typeof el==='string'?null:+el.dataset.r||0,
      logical:[a.x,a.y],screen:[r.x+u*r.width,r.y+v*r.height],inside:u>=0&&u<=1&&v>=0&&v<=1};};
  return {cards:[...document.querySelectorAll('#seats .card')].map(read),
    equipment:['shoe','discard'].map(read),rotated,
    host:{x:r.x,y:r.y,width:r.width,height:r.height},
    viewport:{width:innerWidth,height:innerHeight},logical:{width:host.clientWidth,height:host.clientHeight}};
}"""


def sha(content):
    return hashlib.sha256(content).hexdigest()


def difference(a, b):
    return max(abs(x-y) for x,y in zip(a,b))


def printed_regions(pixels, landmarks, pose):
    """Measure visible printed indexes, never an arbitrary white card center.

    The actual opening-pair anchor separation measures the card scale using
    tableLayout's .345 spacing. cardPrint places the rank at x=30/250 and
    y<=77/362. The interior box below contains that ink while excluding the
    card edge and the next card's overlap. New captures record the actual DOM
    rotation; legacy captures retain the source's bounded +/-1.3 degree range.
    """
    cards=landmarks["cards"]
    if len(cards)!=2 or any(card is None for card in cards):
        raise AssertionError("Printed-index oracle requires the actual opening pair")
    scale=(cards[1]["world"][0]-cards[0]["world"][0])/.345
    if abs(scale-1.28)>.0001 or any(abs(card["world"][2]-1.26)>.0001 for card in cards):
        raise AssertionError("Opening-pair anchors do not match the source card geometry")
    items=[item for item in cards+landmarks["equipment"] if item]
    points=[]
    for item in items:
        u,v=[value/100 for value in item["logical"]]
        if landmarks["rotated"]:u,v=1-v,u
        points.append(([u,v],item["screen"]))
    # Legacy reports predate explicit host bounds. Recover the same affine
    # mapping from their recorded logical and physical anchor coordinates.
    axes=[]
    for axis in range(2):
        low,high=min(points,key=lambda p:p[0][axis]),max(points,key=lambda p:p[0][axis])
        gain=(high[1][axis]-low[1][axis])/(high[0][axis]-low[0][axis])
        axes.append((gain,low[1][axis]-low[0][axis]*gain))
    residual=max(abs(point[1][axis]-(point[0][axis]*axes[axis][0]+axes[axis][1]))
                 for point in points for axis in range(2))
    if residual>.0001:raise AssertionError("Captured anchor coordinates disagree on the viewport mapping")
    matrix_identity=sha(json.dumps({key:pose[key] for key in ("view","projection")},sort_keys=True,separators=(",",":")).encode())
    rows=[]
    for card in cards:
        angle=math.radians(card.get("rotation_degrees",0));c,s=math.cos(angle),math.sin(angle)
        polygon=[]
        for x,y in ((-.46,.36),(-.25,.36),(-.25,.64),(-.46,.64)):
            world=[card["world"][0]+scale*(c*x+s*y),card["world"][1]+.017*scale,
                   card["world"][2]+scale*(s*x-c*y),1]
            view=[sum(world[k]*pose["view"][j+4*k] for k in range(4)) for j in range(4)]
            clip=[sum(view[k]*pose["projection"][j+4*k] for k in range(4)) for j in range(4)]
            u,v=(clip[0]/clip[3]+1)/2,(1-clip[1]/clip[3])/2
            if landmarks["rotated"]:u,v=1-v,u
            polygon.append([(u*axes[0][0]+axes[0][1])*pixels.width/landmarks["viewport"]["width"],
                            (v*axes[1][0]+axes[1][1])*pixels.height/landmarks["viewport"]["height"]])
        inside=all(0<=x<pixels.width and 0<=y<pixels.height for x,y in polygon)
        box=(max(0,math.floor(min(p[0] for p in polygon))),max(0,math.floor(min(p[1] for p in polygon))),
             min(pixels.width,math.ceil(max(p[0] for p in polygon))+1),min(pixels.height,math.ceil(max(p[1] for p in polygon))+1))
        patch=pixels.crop(box);mask=Image.new("L",patch.size)
        ImageDraw.Draw(mask).polygon([(x-box[0],y-box[1]) for x,y in polygon],fill=255)
        samples=[patch.getpixel((x,y)) for y in range(patch.height) for x in range(patch.width) if mask.getpixel((x,y))]
        if not samples:raise AssertionError("Projected printed region has no captured pixels")
        bright=sum(sum(rgb)/3>100 for rgb in samples)/len(samples)
        ink=sum(max(rgb)<120 or (min(rgb)<120 and max(rgb)-min(rgb)>25) for rgb in samples)/len(samples)
        stddev=ImageStat.Stat(patch,mask).stddev
        rows.append({"label":card["label"],"world_anchor":card["world"],"measured_scale":scale,
            "rotation_degrees":card.get("rotation_degrees"),
            "legacy_rotation_bound_degrees":None if "rotation_degrees" in card else [-1.3,1.3],
            "source_local_print_box":[-.46,.36,-.25,.64],"face_offset":.017,"projected_polygon":polygon,
            "matrix_sha256":matrix_identity,"viewport_mapping_residual":residual,"pixels":len(samples),
            "inside":inside,"bright_fraction":bright,"ink_fraction":ink,"stddev":stddev,
            "thresholds":{"bright_fraction_min_exclusive":.05,"ink_fraction_min_exclusive":.03,"stddev_max_min_exclusive":3},
            "passed":inside and bright>.05 and ink>.03 and max(stddev)>3})
    return rows


def audit_printed_report(report_path, output):
    raw=report_path.read_bytes();report=json.loads(raw);output.mkdir(parents=True,exist_ok=True)
    audit={"feature":"CAMERA-003","kind":"offline projected printed-index audit",
        "raw_report":{"file":str(report_path.resolve()),"sha256":sha(raw),"commit":report["commit"],
            "harness_commit":report["harness_commit"],"harness_sha256":report["harness_sha256"],
            "source_sha256":report["source_sha256"],"original_passed":report["passed"],
            "original_failure":report.get("failure"),"original_failed_checks":[c for c in report["checks"] if not c["passed"]]},
        "auditor_sha256":sha(Path(__file__).read_bytes()),"images":[],
        "scope":"Re-evaluates printed-card regions in immutable original PNGs using their captured matrices/anchors. It does not change raw reports or complete missing runtime gates."}
    for row in report["images"]:
        if not row.get("landmarks"):continue
        data=(report_path.parent/row["file"]).read_bytes()
        if sha(data)!=row["sha256"]:raise AssertionError("Original image hash mismatch: "+row["file"])
        pixels=Image.open(report_path.parent/row["file"]).convert("RGB")
        audit["images"].append({"name":row["name"],"file":row["file"],"sha256":sha(data),
            "pose":row["observed_pose"],"printed_regions":printed_regions(pixels,row["landmarks"],row["observed_pose"])})
    audit["passed"]=bool(audit["images"]) and all(region["passed"] for row in audit["images"] for region in row["printed_regions"])
    path=output/"printed-region-audit.json";path.write_text(json.dumps(audit,indent=2)+"\n")
    print(json.dumps({"file":str(path.resolve()),"sha256":sha(path.read_bytes()),"passed":audit["passed"]}),flush=True)
    if not audit["passed"]:raise AssertionError("Printed-region audit failed")


class PositionCheck(CameraCheck):
    maker_checkpoint = RoomCheck.maker_checkpoint
    compare_pose = RoomCheck.compare_pose
    compare_pixels = RoomCheck.compare_pixels

    def __init__(self, args):
        super().__init__(args)
        self.report.update(feature="CAMERA-003",scenario="native-table-position",
            harness_sha256=sha(Path(__file__).read_bytes()),
            helper_sha256={name:sha((Path(__file__).parent/name).read_bytes()) for name in
                ("check_camera_look.py","check_camera_room.py","check_world_realism.py",
                 "check_chip_art.py","capture_world.py","check_table_2d.py")},
            mode="expected old centroid-translation failure" if args.negative_control else "candidate movement; visual review pending",
            movement_contract=[],position_bounds=[],landmarks=[],comparisons=[],
            expected_old_failure="The exact current release retains native pinch/look/gameplay/save behavior but does not translate its eye for the same constant-gap two-finger slide or improve the corresponding card framing.",
            thresholds={"gain":12,"moderate_slide_fraction":.3,"minimum_forward":3,
                "maximum_lateral":3,"eye_tolerance":.025,"minimum_card_span_ratio":1.1},
            scope="Casino native phone/rotated-tablet/desktop table positioning, useful gameplay, bounded close-up, Reset and Maker. No all-world/all-angle or physical-device performance certification.")
        self.report["completion_scope"]={
            "position":"Original complete position case; retained prefix reports can be composed with bounded tails.",
            "play-tail":"Same-run active-hand seated/Reset images, exact wallet and phase UI, native useful movement, Stand/Next and desktop modified keys. Completed input/Maker/max prefixes are separate evidence.",
            "maker-tail":"Same-run Maker comparison around native movement and Reset in a fresh betting fixture with no wager or active cards. Original prefix reports retain the completed active-hand Maker state checks.",
            "maximum-only":"Phone or rotated-tablet known active hand and native maximum approach image; original prefixes retain completed pinch/look/moderate framing checks.",
            "input-tail":"Rotated tablet known active hand, moved framing image, ordinary look/reversal, contact transitions/cancel and maximum approach image; Reset/gameplay/Maker tails are separate evidence.",
            "recovery-tail":"Rotated tablet known active hand, native contact transitions/cancellation and a fully released new pair with fresh rendered movement and strict save/ownership preservation. No image capture; earlier input-tail retains its completed moved image/look/contact prefix."
        }[args.scope]
        self.save()

    def send_touch(self, kind, points, ids=None):
        ids=ids or list(range(1,len(points)+1))
        return self.input_session.send("Input.dispatchTouchEvent",{"type":kind,
            "touchPoints":[{**point,"id":pointer} for point,pointer in zip(points,ids)],"modifiers":0})

    def bounds(self, label, pose):
        scale=(pose["eye"][1]-.025)/(self.home["eye"][1]-.025)
        radius=math.hypot(*self.home["eye"][::2])*scale
        row={"label":label,"eye":pose["eye"],"distance_from_height":15*scale,
             "horizontal_radius":math.hypot(*pose["eye"][::2]),"seated_horizontal_limit":radius,
             "pitch":pose["pitch"]}
        self.report["position_bounds"].append(row)
        self.check(label+" stays inside the existing seated room envelope",all(math.isfinite(v) for v in pose["eye"])
            and 0<pose["eye"][1]<13.6 and row["horizontal_radius"]<=radius+.025 and abs(pose["pitch"])<89,row)
        return row

    def slide(self, label, dx, dy, expected, scale=1, chip=False, cancel=False):
        before=self.pose(label+"-before")
        path=self.page.evaluate(MOVE_PATH,{"dx":dx,"dy":dy,"scale":scale,"touch":self.profile["mobile"],"chip":chip})
        self.check(label+" uses measured native camera endpoints",bool(path),path)
        if chip:self.check("Shift slide starts on an actual enabled chip",path["chipPicked"] and
                           not self.page.locator('#rack [data-v="25"]').is_disabled(),path)
        marker=self.marker();modifiers=self.page.evaluate("__positionInput.length")
        grabs=self.page.evaluate("__cameraOwnership.grabs.length")
        if self.profile["mobile"]:
            self.step(label+" native two-finger start",lambda:self.send_touch("touchStart",path["start"]))
            self.step(label+" paced native two-finger motion",lambda:self.touch_motion(path["start"],path["end"]))
            self.step(label+" native release",lambda:self.send_touch("touchCancel" if cancel else "touchEnd",[]))
        else:
            self.page.keyboard.down("Shift")
            try:
                self.step(label+" native Shift drag",lambda:(self.page.mouse.move(**path["start"][0]),
                    self.page.mouse.down(),self.page.mouse.move(**path["end"][0],steps=8),self.page.mouse.up()))
            finally:self.page.keyboard.up("Shift")
        events=self.event_check(label,marker,self.profile["mobile"],canceled=cancel,fingers=2 if self.profile["mobile"] else 1)
        after=self.pose(label,marker)
        native=self.page.evaluate("start=>__positionInput.slice(start)",modifiers)
        if not self.profile["mobile"]:
            self.check(label+" has trusted Shift at mouse-down",any(e["type"]=="pointerdown" and e["trusted"] and e["shift"] for e in native),native)
        if chip:self.check("Shift slide neither grabs nor clicks the physical chip",self.page.evaluate("__cameraOwnership.grabs.length")==grabs)
        zoom=(before["eye"][1]-.025)/(self.home["eye"][1]-.025)/scale
        radius=math.hypot(*self.home["eye"][::2])*zoom
        x=max(-3,min(3,before["eye"][0]-12*dx))
        previous_radius=math.hypot(*self.home["eye"][::2])*(before["eye"][1]-.025)/(self.home["eye"][1]-.025)
        inset=radius-math.sqrt(radius*radius-x*x)
        forward=radius-max(inset,min(radius-3,previous_radius-before["eye"][2]+12*dy))
        intended=[x,.025+(self.home["eye"][1]-.025)*zoom,forward]
        candidate=difference(after["eye"],intended)<.025
        row={"label":label,"path":path,"before":before,"after":after,"intended_eye":intended,
             "candidate_gate_passed":candidate,"events":events,"native_modifiers":native}
        self.report["movement_contract"].append(row)
        if self.args.negative_control:
            self.check("pinned old source reproduces only the missing parallel-finger translation",
                       not candidate and difference(after["eye"],before["eye"])<.025,row)
        else:self.check(label+" reaches the bounded eye position from the native gesture",candidate,row)
        self.bounds(label,after)
        self.preserve(label,expected,appearance=True)
        return after

    def landmarks(self, label, pose):
        row=self.page.evaluate(LANDMARKS);row["label"]=label;row["pose"]=pose
        for item in row["cards"]+row["equipment"]:
            if item is None:continue
            p=item["world"]+[1]
            view=[sum(p[k]*pose["view"][j+4*k] for k in range(4)) for j in range(4)]
            clip=[sum(view[k]*pose["projection"][j+4*k] for k in range(4)) for j in range(4)]
            projected=[50*(1+clip[0]/clip[3]),50*(1-clip[1]/clip[3])]
            item["observed_matrix_projection"]=projected
            self.check("actual card/equipment anchor matches the rendered matrix projection",difference(projected,item["logical"])<.002,item)
        self.report["landmarks"].append(row);self.save();return row

    def active_capture(self, name, pose):
        landmarks=self.landmarks(name,pose)
        row,pixels=self.capture(name)
        row["observed_pose"]=pose;row["landmarks"]=landmarks
        self.check("both actual player cards remain inside the useful gameplay view",len(landmarks["cards"])==2 and
                   all(card and card["inside"] for card in landmarks["cards"]),landmarks)
        patches=printed_regions(pixels,landmarks,pose)
        row["card_printed_regions"]=patches
        self.check("actual projected card indexes retain lit stock and visible printed ink",all(p["passed"] for p in patches),patches)
        self.save();return landmarks,pixels

    def capture(self, name, canvas=False):
        if not self.profile["mobile"]:self.page.mouse.move(1,1)
        return super().capture(name,canvas=canvas)

    def active_layout(self):
        row=self.page.evaluate("""() => {
          const host=document.querySelector('#tableScene'),r=host.getBoundingClientRect(),rot=document.documentElement.classList.contains('rot');
          const controls=[...document.querySelectorAll('#rack .chip')].map(el=>{
            const a=QC21Scene.anchor(el);let u=a?.x/100,v=a?.y/100;if(rot)[u,v]=[1-v,u];
            const x=r.x+u*r.width,y=r.y+v*r.height;
            return {value:+el.dataset.v,disabled:el.disabled,anchor:a,inside:!!a&&x>=0&&y>=0&&x<innerWidth&&y<innerHeight,
              picked:!!a&&QC21Scene.pick(x,y)===el};
          });
          const signals=!!__bj.P.set.sig&&!QC21Scene.exploring;
          const selectors=['#bMenu','#bank',...(signals?['#sigs','#bHint2']:
            ['#acts [data-a="hit"]','#acts [data-a="stand"]','#acts [data-a="double"]','#acts [data-a="split"]'])];
          const read=selector=>{const el=document.querySelector(selector),b=el.getBoundingClientRect(),s=getComputedStyle(el),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
            return {selector,visible:b.width>0&&b.height>0&&s.display!=='none'&&s.visibility==='visible',
              inside:b.x>=-.5&&b.y>=-.5&&b.right<=innerWidth+.5&&b.bottom<=innerHeight+.5,
              hit:hit===el||el.contains(hit),disabled:!!el.disabled,ariaDisabled:el.getAttribute('aria-disabled'),
              bounds:{x:b.x,y:b.y,width:b.width,height:b.height}};};
          return {controls,ui:selectors.map(read),bettingOnly:['#bDeal','#bClear'].map(read),signals,rotated:rot,
            bank:__bj.P.bank,phase:__bj.phase,busy:__bj.busy,documentWidth:document.documentElement.scrollWidth,
            viewport:{width:innerWidth,height:innerHeight},logical:{width:host.clientWidth,height:host.clientHeight}};
        }""")
        self.report.setdefault("active_layouts",[]).append(row)
        self.check("restored layout is the prepared active player phase",row["phase"]=="player" and not row["busy"],row)
        self.check("all six wallet denominations stay inside the restored view",[c["value"] for c in row["controls"]]==[1,5,25,100,500,1000]
                   and all(c["inside"] for c in row["controls"]),row)
        self.check("restored physical controls retain their exact enabled picking guards",all(
            c["disabled"]==(row["phase"]!="betting" or c["value"]>row["bank"]) and c["picked"]!=c["disabled"] for c in row["controls"]),row)
        self.check("betting-only Deal and Clear stay hidden during the active hand",all(not c["visible"] for c in row["bettingOnly"]),row)
        self.check("the current phase's visible UI remains reachable",row["documentWidth"]<=row["viewport"]["width"]+1 and all(
            c["visible"] and c["inside"] and (c["selector"] in ("#bank","#sigs") or c["hit"]) and
            not c["disabled"] and c["ariaDisabled"]!="true" for c in row["ui"]),row)

    def setup(self, include_prefix=True, warm_maker=True):
        from test_table import edit_saved_game
        self.ready();self.install_ownership_observer();self.install_menu_observer()
        self.tap("#hPlay");self.observe("initial-seat")
        self.step("prepare the isolated known active hand",lambda:edit_saved_game(self.page,"""({table})=>{
          const cards=table.shoe.match(/../g);['8S','9D','8H','7C','5S'].forEach((card,offset)=>{
            const to=table.pos+offset,from=cards.indexOf(card,to);if(from<0)throw Error('Fixture card absent');
            [cards[to],cards[from]]=[cards[from],cards[to]];});table.shoe=cards.join('');
        }"""))
        self.step("reload the prepared local fixture",lambda:self.page.reload(wait_until="commit",timeout=150000))
        self.ready();self.install_ownership_observer();self.install_menu_observer()
        self.tap("#hPlay");self.canvas=None;self.observe("prepared-seat")
        # Initialize the existing per-view appearance records through normal
        # Maker controls before taking any strict movement/save baseline.
        if warm_maker:self.maker();self.close_maker();self.observe("prepared-Maker-warmup")
        self.home=self.pose("default-seat")
        self.check("the initial exact seated distance is unchanged",abs(self.home["radius"]-15)<.002,self.home)
        self.check("viewport rotation matches the requested profile",self.home["rotated"]==(self.args.profile=="tablet"),self.home)
        # These movement contracts are defined from the seated betting view.
        # Hold it through the hand; check_hand_focus.py covers the close framing.
        self.page.evaluate("QC21Scene.handFocus=false")
        untouched=self.state()
        self.check("the isolated fixture begins with no settled round",untouched["game"]["save"]["history"]==[] and
                   all(untouched["game"]["live"]["profile"]["stats"][key]==0 for key in ("hands","lost","net")))
        if include_prefix:self.slide("moderate-position-before-wager",0,.3,untouched)
        self.wager(25);self.observe("native-wager-from-moved-view" if include_prefix else "native-staged-wager")
        self.check("native betting stages exactly $25 and $975",self.page.evaluate("__bj.bets.main===25&&__bj.P.bank===975"))
        staged=self.state();self.report["staged_state"]=staged
        if include_prefix:self.reset(self.home,staged)
        self.layout()
        return staged

    def contact_recovery(self, expected):
        # Chromium CreateWebTouchEvents consumes changed contacts: a listed
        # touchEnd id releases only that contact; an empty end releases all.
        # The trusted observed 3 -> 2 -> 1 counts below verify this native path.
        path=self.page.evaluate(MOVE_PATH,{"dx":0,"dy":.08,"scale":1,"touch":True,"chip":False})
        self.check("contact transitions have safe native endpoints",bool(path),path)
        start=path["start"];third={"x":(start[0]["x"]+start[1]["x"])/2,"y":(start[0]["y"]+start[1]["y"])/2}
        marker=self.marker();before=self.pose("contact-transition-before")
        self.send_touch("touchStart",start)
        self.send_touch("touchStart",[third],[3])
        self.check("three actual native contacts are present",self.page.evaluate("__cameraEvidence.active.length")==3)
        moved=[{**point,"x":point["x"]+8} for point in start+[third]]
        self.touch_motion(start+[third],moved)
        frozen=self.pose("third-contact-freeze")
        self.compare_pose("third contact freezes camera movement",before,frozen)
        self.send_touch("touchEnd",[moved[2]],[3])
        self.check("lifting the third finger leaves exactly two native contacts",self.page.evaluate("__cameraEvidence.active.length")==2)
        self.compare_pose("third-finger lift rebases without jumping",frozen,self.pose("three-to-two"))
        self.send_touch("touchEnd",[moved[1]],[2])
        self.check("lifting the second finger leaves exactly one native contact",self.page.evaluate("__cameraEvidence.active.length")==1)
        self.compare_pose("second-finger lift rebases without jumping",frozen,self.pose("two-to-one"))
        first={"x":moved[0]["x"],"y":moved[0]["y"]+1}
        self.send_touch("touchMove",[first])
        self.compare_pose("the remaining finger starts a fresh look baseline",frozen,self.pose("remaining-finger-baseline"))
        end={"x":first["x"]+8,"y":first["y"]+8}
        self.touch_motion([first],[end]);look=self.pose("remaining-finger-look")
        self.check("the remaining native finger resumes ordinary look",difference(look["view"],frozen["view"])>.001)
        self.send_touch("touchCancel",[])
        self.event_check("contact transition and cancellation",marker,True,canceled=True,fingers=3)
        self.preserve("contact transition and cancellation",expected,appearance=True)
        self.reset(self.home,expected,leave_open=True)
        self.slide("first-new-pair-after-cancel",0,.3,expected)

    def keyboard_reversal(self, expected, before):
        self.controls(True)
        marker=self.marker();start=self.page.evaluate("__positionInput.length")
        self.page.keyboard.press("Shift+ArrowUp");closer=self.pose("native-Shift-ArrowUp",marker)
        self.check("native Shift+Up moves .96 units toward the table",abs(closer["eye"][2]-(before["eye"][2]-.96))<.025 and
                   abs(closer["eye"][1]-before["eye"][1])<.025,closer)
        marker=self.marker();self.page.keyboard.press("Shift+ArrowDown")
        back=self.pose("native-Shift-ArrowDown",marker);self.compare_pose("native Shift+Down reverses movement",before,back)
        events=self.page.evaluate("start=>__positionInput.slice(start)",start)
        self.check("movement keyboard events are trusted and modified",all(any(e["type"]=="keydown" and e["key"]==key and e["shift"] and e["trusted"] for e in events) for key in ("ArrowUp","ArrowDown")),events)
        self.controls(False);self.compare_pose("Done retains a useful moved pose",back,self.pose("done-moved-pose"))
        self.preserve("native movement keys and Done",expected,appearance=True)

    def framing(self, baseline, useful):
        before_span=math.dist(*[card["screen"] for card in baseline["cards"]])
        after_span=math.dist(*[card["screen"] for card in useful["cards"]])
        useful_gate=after_span/before_span>=1.1
        self.report["useful_framing"]={"before_card_center_span":before_span,"after_card_center_span":after_span,
            "ratio":after_span/before_span,"candidate_gate_passed":useful_gate}
        self.check("the same physical cards retain their world positions",all(difference(a["world"],b["world"])<.0001 for a,b in zip(baseline["cards"],useful["cards"])))
        self.check("only the new movement improves actual card framing",useful_gate!=self.args.negative_control,self.report["useful_framing"])

    def ordinary_look(self, moved, active):
        look=self.drag("ordinary-one-finger-look","vertical",.08,active)
        self.check("ordinary one-finger look retains the positioned eye",difference(look["eye"],moved["eye"])<.002 and abs(look["pitch"]-moved["pitch"])>10,look)
        restored=self.drag("reverse-ordinary-look","vertical",-.08,active)
        self.compare_pose("ordinary look reverses independently of movement",moved,restored)

    def render_case(self, staged):
        if self.args.profile=="phone":
            self.pinch(self.home,staged);self.reset(self.home,staged)
        elif self.args.profile=="desktop":
            self.slide("Shift-drag-over-physical-chip",.08,.1,staged,chip=True);self.reset(self.home,staged)
        active=self.prepared_hand()
        active=self.maker_checkpoint("initial active-hand Maker",active)
        maker_before=self.pose("maker-before");_,maker_pixels=self.capture("maker-before",canvas=True)
        self.close_maker();self.compare_pose("Maker returns to the default seat",self.home,self.pose("seat-after-Maker"))
        baseline,seated_pixels=self.active_capture("seated",self.pose("active-home"))
        if self.args.profile=="tablet":self.controls(True)
        moved=self.slide("moderate-active-hand-position",0,.3,active)
        useful,_=self.active_capture("moved-active-hand",moved)
        self.framing(baseline,useful);self.ordinary_look(moved,active)
        if not self.args.negative_control:
            if self.args.profile=="tablet":self.contact_recovery(active)
            maximum=self.slide("bounded-maximum-approach",0,.6,active)
            self.check("maximum approach stops three units before the table center",abs(maximum["eye"][2]-3)<.025,maximum)
            self.active_capture("maximum-closeup",maximum)
        self.reset(self.home,active);self.active_layout()
        _,reset_pixels=self.capture("reset-active-hand");self.compare_pixels("active-hand Reset",seated_pixels,reset_pixels)
        active=self.maker_checkpoint("restored active-hand Maker",active)
        maker_after=self.pose("maker-after");self.compare_pose("Maker remains independent of gameplay positioning",maker_before,maker_after)
        _,maker_after_pixels=self.capture("maker-after",canvas=True);self.compare_pixels("Maker",maker_pixels,maker_after_pixels)
        self.close_maker();self.compare_pose("final Maker return",self.home,self.pose("returned-seat"))
        if self.args.profile=="tablet":self.controls(True)
        useful=self.slide("useful-position-for-native-play",0,.3,active)
        if self.args.profile=="desktop":self.keyboard_reversal(active,useful)
        self.play_round(active)

    def play_tail(self):
        self.setup(include_prefix=False,warm_maker=False)
        active=self.prepared_hand()
        baseline,seated_pixels=self.active_capture("seated",self.pose("active-home"))
        if self.args.profile=="tablet":self.controls(True)
        moved=self.slide("moderate-active-hand-position",0,.3,active)
        self.framing(baseline,self.landmarks("moved-active-hand",moved))
        self.reset(self.home,active);self.active_layout()
        _,reset_pixels=self.capture("reset-active-hand")
        self.compare_pixels("active-hand Reset",seated_pixels,reset_pixels)
        if self.args.profile=="tablet":self.controls(True)
        useful=self.slide("useful-position-for-native-play",0,.3,active)
        if self.args.profile=="desktop":self.keyboard_reversal(active,useful)
        self.play_round(active)

    def maker_tail(self):
        self.ready();self.install_ownership_observer();self.install_menu_observer()
        self.tap("#hPlay");self.observe("initial-betting-seat")
        self.maker()  # Native appearance-record warmup precedes strict baselines.
        maker_before=self.pose("maker-before");_,maker_pixels=self.capture("maker-before",canvas=True)
        self.close_maker();self.home=self.pose("default-seat")
        self.check("the initial exact seated distance is unchanged",abs(self.home["radius"]-15)<.002,self.home)
        self.check("viewport rotation matches the requested profile",self.home["rotated"]==(self.args.profile=="tablet"),self.home)
        before=self.state();self.report["maker_fixture_state"]=before
        self.check("Maker tail uses its precise untouched betting fixture",self.page.evaluate(
            "__bj.phase==='betting'&&!__bj.busy&&__bj.P.bank===1000&&__bj.bets.main===0&&__bj.hands.length===0"))
        self.slide("position-before-Maker-recovery",0,.3,before)
        self.reset(self.home,before)
        after=self.maker_checkpoint("restored betting-phase Maker",before)
        maker_after=self.pose("maker-after");self.compare_pose("Maker remains independent of gameplay positioning",maker_before,maker_after)
        _,pixels=self.capture("maker-after",canvas=True);self.compare_pixels("Maker",maker_pixels,pixels)
        self.close_maker();self.compare_pose("final Maker return",self.home,self.pose("returned-seat"))
        self.preserve("Maker tail return",after,appearance=True)
        self.report["final_game_state"]=self.state()

    def maximum_only(self):
        self.setup(include_prefix=False,warm_maker=False)
        active=self.prepared_hand()
        if self.args.profile=="tablet":
            self.check("saved hand signals remain enabled before camera controls",self.page.evaluate("__bj.P.set.sig===true"))
            self.controls(True)
            direct=self.page.evaluate(MOVE_PATH,{"dx":0,"dy":.78,"scale":1,"touch":True,"chip":False})
            self.report["maximum_approach_path"]={"direct_fraction":.78,"direct_safe_path":direct,
                "selected_fractions":[.78] if direct else [.3,.6]}
            if direct:maximum=self.slide("bounded-maximum-approach",0,.78,active)
            else:
                self.slide("moderate-position-before-maximum",0,.3,active)
                maximum=self.slide("bounded-maximum-approach",0,.6,active)
        else:maximum=self.slide("bounded-maximum-approach",0,.9,active)
        self.check("maximum approach stops three units before the table center",abs(maximum["eye"][2]-3)<.025,maximum)
        self.active_capture("maximum-closeup",maximum)
        self.preserve("maximum approach capture",active,appearance=True)

    def recovery_tail(self):
        self.setup(include_prefix=False,warm_maker=False)
        active=self.prepared_hand()
        self.check("saved hand signals remain enabled before camera controls",self.page.evaluate("__bj.P.set.sig===true"))
        self.controls(True)
        self.contact_recovery(active)
        self.preserve("fully released new pair after cancellation",active,appearance=True)

    def input_tail(self):
        self.setup(include_prefix=False,warm_maker=False)
        active=self.prepared_hand();baseline=self.landmarks("active-home",self.pose("active-home"))
        self.check("saved hand signals remain enabled before camera controls",self.page.evaluate("__bj.P.set.sig===true"))
        self.controls(True)
        moved=self.slide("moderate-active-hand-position",0,.3,active)
        useful,_=self.active_capture("moved-active-hand",moved)
        self.framing(baseline,useful);self.ordinary_look(moved,active)
        self.contact_recovery(active)
        maximum=self.slide("bounded-maximum-approach",0,.6,active)
        self.check("maximum approach stops three units before the table center",abs(maximum["eye"][2]-3)<.025,maximum)
        self.active_capture("maximum-closeup",maximum)
        self.preserve("input tail capture",active,appearance=True)

    def play_round(self, active):
        self.preserve("before deliberate native gameplay",active,appearance=True)
        self.tap('#acts [data-a="stand"]')
        self.step("wait for the native moved-view round to settle",lambda:self.page.wait_for_function(
            "__bj.phase==='done'&&!document.querySelector('#nextHand').hidden",timeout=45000))
        self.observe("native-Stand-from-moved-view")
        result=self.state();self.report["native_gameplay"]={"before":active,"after":result,"action":"trusted native Stand from moderate moved view"}
        self.check("native Stand resolves the prepared hand exactly once",self.page.evaluate("""__bj.P.bank===975&&
          __bj.hands.length===1&&__bj.hands[0].cards.map(c=>c.r+c.s).join(',')==='8S,8H'&&
          __bj.dealer.cards.map(c=>c.r+c.s).join(',')==='9D,7C,5S'&&__bj.hands[0].done&&
          __bj.P.stats.hands===1&&__bj.P.stats.lost===1&&__bj.P.stats.net===-25""") and
          result["game"]["live"]["pos"]==active["game"]["live"]["pos"]+1 and
          len(result["game"]["save"]["history"])==1,result)
        self.tap("#nextHand")
        self.step("return to native betting",lambda:self.page.wait_for_function("__bj.phase==='betting'&&!__bj.busy",timeout=30000))
        self.check("the played round returns to betting without another debit",self.page.evaluate("__bj.P.bank===975&&__bj.hands.length===0"))
        final=self.state();self.report["final_game_state"]=final
        self.check("Next preserves the single settled result, shoe position and history",
                   final["game"]["live"]["profile"]["stats"]==result["game"]["live"]["profile"]["stats"] and
                   final["game"]["save"]["history"]==result["game"]["save"]["history"] and
                   final["game"]["live"]["pos"]==result["game"]["live"]["pos"],final)

    def run(self, browser):
        profile=self.profile
        context=browser.new_context(viewport={k:profile[k] for k in ("width","height")},is_mobile=profile["mobile"],
            has_touch=profile["mobile"],device_scale_factor=profile["dpr"],reduced_motion="reduce",service_workers="block")
        context.set_default_timeout(15000);serve=local_route(self.root)
        def route_local(route):
            url=route.request.url
            if url.startswith("blob:http://table.test/"):
                self.report["routed_local_blobs"]+=1;return route.continue_()
            parsed=urlsplit(url)
            if parsed.netloc=="table.test":
                path=(self.root/(unquote(parsed.path).lstrip("/") or "index.html")).resolve()
                if path.is_relative_to(self.root) and path.is_file():
                    self.served.add(path);self.served_initial.setdefault(str(path.relative_to(self.root)),sha(path.read_bytes()))
            return serve(route)
        context.route("**/*",route_local)
        seed={"bank":1000,"set":{"tableView":"cinematic","table":"floor","sound":False,"ambience":False,
            "coach":False,"speed":3,"keep":True,"sig":self.args.profile=="tablet","rot":self.args.profile=="tablet",
            "studioLooks":[],"look":{"world":"casino","motion":False,"reaction":False}}}
        context.add_init_script(OBSERVER);context.add_init_script(POSITION_EVENTS)
        context.add_init_script("localStorage.setItem('qc21-share-rounds','off');if(!localStorage.getItem('bj-cincy'))localStorage.setItem('bj-cincy',JSON.stringify("+json.dumps(seed)+"));")
        self.page=context.new_page();self.input_session=context.new_cdp_session(self.page) if profile["mobile"] else None
        self.page.on("pageerror",lambda error:self.report["page_errors"].append(str(error)))
        self.page.on("console",lambda message:self.report["console"].append({"type":message.type,"text":message.text}) if message.type in ("warning","error") else None)
        self.page.on("response",lambda response:self.report["failed_local_responses"].append({"url":response.url,"status":response.status}) if response.url.startswith("http://table.test") and response.status>=400 else None)
        self.page.on("requestfailed",lambda request:self.report["failed_requests"].append({"url":request.url,"error":request.failure}))
        try:
            if self.args.negative_control:self.check("negative source is the exact current public release",self.report["commit"]==OLD_SOURCE,self.report["commit"])
            self.step("open the isolated movement fixture",lambda:self.page.goto("http://table.test",wait_until="commit",timeout=150000))
            if self.args.scope=="position":self.render_case(self.setup())
            else:getattr(self,self.args.scope.replace("-","_"))()
            for key in ("page_errors","console","failed_local_responses","failed_requests"):
                self.check("no "+key.replace("_"," "),not self.report[key],self.report[key])
            self.report["source_unchanged"]=source_hashes(self.root)==self.report["source_sha256"] and world_assets(self.root)==self.report["world_asset_sha256"]
            self.check("runtime and world assets remain unchanged",self.report["source_unchanged"])
            self.report["served_asset_sha256"]=hashes(self.root,self.served)
            self.check("every actually served byte retains its source identity",self.report["served_asset_sha256"]==self.served_initial)
            movement=bool(self.report["movement_contract"]) and all(row["candidate_gate_passed"] for row in self.report["movement_contract"])
            framing=self.report.get("useful_framing")
            self.report["candidate_movement_passed"]=movement and (framing is None or framing["candidate_gate_passed"])
            self.check("the native movement contract has this scope's expected candidate/control outcome",self.report["candidate_movement_passed"]!=self.args.negative_control)
            self.report["passed"]=True
        except Exception as error:
            self.report.update(passed=False,failure=str(error),served_asset_sha256=hashes(self.root,self.served));self.save()
            for name,read in (("failure_state",self.state),("failure_oracle",lambda:self.page.evaluate("__cameraEvidence")),
                              ("failure_position_input",lambda:self.page.evaluate("__positionInput"))):
                try:self.report[name]=read()
                except Exception as diagnostic:self.report.setdefault("diagnostic_errors",[]).append({"name":name,"error":str(diagnostic)})
            try:
                png=self.viewport_png();(self.output/"failure.png").write_bytes(png);self.report["failure_image_sha256"]=sha(png)
            except Exception as diagnostic:self.report["failure_capture_error"]=str(diagnostic)
            raise
        finally:self.save();context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output",type=Path,required=True)
    parser.add_argument("--profile",choices=("phone","tablet","desktop"),default="phone")
    parser.add_argument("--negative-control",action="store_true")
    parser.add_argument("--scope",choices=("position","play-tail","maker-tail","maximum-only","input-tail","recovery-tail"),default="position")
    parser.add_argument("--audit-printed-report",type=Path,help="Offline immutable-PNG printed-index audit; no browser is launched")
    parser.add_argument("--timeout",type=int,default=600)
    parser.add_argument("--executable")
    args=parser.parse_args()
    if args.audit_printed_report:
        audit_printed_report(args.audit_printed_report,args.output);return
    if not 0<args.timeout<=600:parser.error("The whole-case timeout must be 1–600 seconds")
    if args.negative_control and args.profile!="phone":parser.error("The pinned old control is phone only")
    if args.scope=="maximum-only" and (args.profile not in ("phone","tablet") or args.negative_control):parser.error("maximum-only is candidate phone or rotated tablet only")
    if args.scope in ("input-tail","recovery-tail") and (args.profile!="tablet" or args.negative_control):parser.error(args.scope+" is candidate rotated tablet only")
    args.world,args.view,args.browser,args.styles,args.baseline="casino","cinematic","chromium","photo",False
    args.label="old-position-negative" if args.negative_control else "candidate-position"
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tests"))
    check=PositionCheck(args)
    def deadline(signum,frame):raise TimeoutError("Camera movement exceeded its "+str(args.timeout)+"-second whole-case bound")
    signal.signal(signal.SIGALRM,deadline);signal.alarm(args.timeout)
    try:
        with sync_playwright() as playwright:
            launch={"args":["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]}
            if args.executable:launch["executable_path"]=args.executable
            browser=playwright.chromium.launch(**launch);check.report["browser"]={"engine":"chromium","version":browser.version}
            try:check.run(browser)
            finally:browser.close()
    finally:signal.alarm(0);check.save()


if __name__=="__main__":main()
