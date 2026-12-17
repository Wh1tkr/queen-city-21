#!/usr/bin/env python3
"""Capture every Original 2D preset from an isolated checkout.

This records actual full-page browser output and geometry, not a simulated
render or a 3D fallback. Baseline observations are not candidate acceptance.
"""
import argparse
import base64
import hashlib
import json
import re
import signal
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import TimeoutError as PlaywrightTimeoutError, sync_playwright

from capture_world import local_route, source_hashes


PROFILES = {
    "desktop": {"width": 1440, "height": 900, "mobile": False, "dpr": 1},
    "laptop": {"width": 1366, "height": 768, "mobile": False, "dpr": 1},
    "phone": {"width": 390, "height": 844, "mobile": True, "dpr": 2},
    "small-phone": {"width": 320, "height": 568, "mobile": True, "dpr": 2},
    "short-phone": {"width": 390, "height": 667, "mobile": True, "dpr": 2},
    "phone-safe": {"width": 390, "height": 844, "mobile": True, "dpr": 2, "insets": [47, 0, 34, 0]},
    "landscape": {"width": 844, "height": 390, "mobile": True, "dpr": 2},
    "small-landscape": {"width": 568, "height": 320, "mobile": True, "dpr": 2},
    "tablet": {"width": 1024, "height": 768, "mobile": True, "dpr": 2},
    "wide": {"width": 1920, "height": 1080, "mobile": False, "dpr": 1},
}

GEOMETRY = r"""() => {
    const visible=el => !!el && el.getClientRects().length>0 &&
        getComputedStyle(el).visibility!=='hidden' && getComputedStyle(el).display!=='none' &&
        getComputedStyle(el).opacity!=='0';
    const rect=el => {
        const r=el.getBoundingClientRect();
        return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};
    };
    const identify=el => el.id ? '#'+el.id :
        el.matches('[data-a]') ? '[data-a="'+el.dataset.a+'"]' :
        el.matches('[data-k]') ? '[data-k="'+el.dataset.k+'"]' :
        el.matches('[data-v]') ? '[data-v="'+el.dataset.v+'"]' : el.className;
    const controls=[...document.querySelectorAll(
        '#bMenu,#tableGlance,#bDeal,#rack .chip,#seats .spot,#seats .sb,#acts button,'+
        '#bClear,#bUndo,#bX2,#bInsY,#bInsN,#nextHand')].filter(visible).map(el=>{
        const r=rect(el),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        const clipping=[];
        for(let parent=el.parentElement;parent&&parent!==document.body;parent=parent.parentElement){
            const s=getComputedStyle(parent),p=rect(parent);
            const x=['hidden','clip','auto','scroll'].includes(s.overflowX);
            const y=['hidden','clip','auto','scroll'].includes(s.overflowY);
            if((x&&(r.x<p.x-1||r.right>p.right+1))||(y&&(r.y<p.y-1||r.bottom>p.bottom+1)))
                clipping.push(identify(parent));
        }
        return {selector:identify(el),text:(el.innerText||el.getAttribute('aria-label')||'').trim(),...r,
            inside:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,
            reachable:hit===el||el.contains(hit),disabled:el.disabled,
            centreHit:hit?identify(hit):null,centreInfo:hit?.closest('[data-info]')?.dataset.info||null,
            actionable:!el.disabled&&(!el.matches('#seats .spot,#seats .sb')||__bj.phase==='betting'),
            touch44:r.width>=43.9&&r.height>=43.9,clipping,wallet:el.matches('#rack .chip')};
    });
    const labels=[...document.querySelectorAll(
        '#seats .lab,#seats .sa,#seats .amt,#table .res,.otag b,.otag .ob,#tableLimits,#dealerPolicy,#bank,#betv,'+
        '#tgtTxt,#tableGlance b,#tableGlance small,#shoeTxt,#discTxt')].filter(visible).map(el=>{
        let lines=[];
        const brokenWords=[],walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
        for(let node;(node=walker.nextNode());){
            if(!node.textContent.trim())continue;
            const range=document.createRange();range.selectNodeContents(node);
            for(const r of range.getClientRects())lines.push({x:r.x,y:r.y,right:r.right,bottom:r.bottom});
            if(el.matches('.res'))for(const word of node.textContent.matchAll(/\S+/g)){
                range.setStart(node,word.index);range.setEnd(node,word.index+word[0].length);
                const rows=[];
                for(const r of range.getClientRects())if(!rows.some(y=>Math.abs(y-r.y)<1))rows.push(r.y);
                if(rows.length>1)brokenWords.push(word[0]);
            }
        }
        const style=getComputedStyle(el),bounds=rect(el),rawLines=lines;
        const fullName=el.getAttribute('aria-label')||el.getAttribute('title')||el.closest('[title]')?.title||'';
        const intentionalEllipsis=el.matches('.otag b')&&style.textOverflow==='ellipsis'&&
            style.whiteSpace==='nowrap'&&['hidden','clip'].includes(style.overflowX)&&
            fullName.includes(el.textContent.trim());
        if(intentionalEllipsis)lines=lines.map(r=>({x:Math.max(r.x,bounds.x),y:Math.max(r.y,bounds.y),
            right:Math.min(r.right,bounds.right),bottom:Math.min(r.bottom,bounds.bottom)}));
        const clipping=[];
        for(let parent=el;parent&&parent!==document.body;parent=parent.parentElement){
            const s=getComputedStyle(parent),r=rect(parent);
            const x=['hidden','clip','auto','scroll'].includes(s.overflowX);
            const y=['hidden','clip','auto','scroll'].includes(s.overflowY);
            if(lines.some(line=>(x&&(line.x<r.x-1||line.right>r.right+1))||
                (y&&(line.y<r.y-1||line.bottom>r.bottom+1))))clipping.push(identify(parent));
        }
        return {selector:identify(el),text:el.textContent.trim(),...bounds,
            scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,lines,clipping,brokenWords,
            intentionalEllipsis,fullName:intentionalEllipsis?fullName:null,rawLines:intentionalEllipsis?rawLines:null,
            wagerAmount:el.matches('#seats .sa,#seats .amt'),
            fontSize:getComputedStyle(el).fontSize,
            textInsideViewport:lines.every(r=>r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1)};
    });
    const handGroups=[...document.querySelectorAll('#dhand,#seats .cards,.opp .cards')].filter(visible).map(el=>{
        const cards=[...el.querySelectorAll('.card')].filter(visible).map(card=>({label:card.getAttribute('aria-label'),...rect(card)}));
        return {selector:identify(el),owner:el.id==='dhand'?'dealer':el.closest('.opp')?.dataset.id||'me',cards,
            bounds:cards.length?{x:Math.min(...cards.map(r=>r.x)),y:Math.min(...cards.map(r=>r.y)),
                right:Math.max(...cards.map(r=>r.right)),bottom:Math.max(...cards.map(r=>r.bottom))}:null};
    });
    const parts={};
    for(const selector of ['#app','#table','.dz','#dhand','.mid','#srow','#seats','#rack','footer','#tableNav','#oL','#oR']){
        const el=document.querySelector(selector);if(visible(el))parts[selector]=rect(el);
    }
    let roundResult=null;
    const result=document.querySelector('#roundResult');
    if(visible(result)){
        const textRuns=[],walker=document.createTreeWalker(result,NodeFilter.SHOW_TEXT);
        for(let node;(node=walker.nextNode());){
            if(!node.textContent.trim()||!visible(node.parentElement))continue;
            const range=document.createRange();range.selectNodeContents(node);
            for(const r of range.getClientRects())if(r.width>0&&r.height>0)textRuns.push({
                text:node.textContent.trim(),x:r.x,y:r.y,right:r.right,bottom:r.bottom,
                fontSize:getComputedStyle(node.parentElement).fontSize});
        }
        roundResult={...rect(result),textRuns,accessibleLabel:result.getAttribute('aria-label'),title:result.title};
    }
    return {activeSurface:!document.querySelector('#home').hidden?'home':!document.querySelector('#train').hidden?'training':'table',
        viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},
        document:{width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight},
        classes:document.documentElement.className,controls,labels,parts,handGroups,roundResult,
        toast:document.querySelector('#toast.show')?{text:document.querySelector('#toast').textContent,...rect(document.querySelector('#toast'))}:null,
        cards:[...document.querySelectorAll('#dhand .card,#seats .card,.opp .card')].filter(visible)
            .map(el=>({label:el.getAttribute('aria-label'),...rect(el)}))};
}"""

STATE = """() => ({bank:__bj.P.bank,bets:{...__bj.bets},phase:__bj.phase,pos:__bj.pos,
    hands:__bj.hands.map(h=>({cards:h.cards.map(c=>c.r+c.s),bet:h.bet,done:h.done})),
    dealer:__bj.dealer.cards.map(c=>c.r+c.s),history:localStorage.getItem('qc21-history-v1'),
    table:__bj.P.set.table,mode:__bj.P.set.tableView,theme:__bj.P.set.look.theme})"""

# Full-page evidence needs rendered images, including below the viewport, but
# not images inside closed panels or completely outside a clipped scrollport.
# Keep zero-size images eligible: a missing intrinsic size must not hide a load failure.
IMAGE_FACTS = r"""
const imageFacts = img => {
    const r=img.getBoundingClientRect(),style=getComputedStyle(img);
    let reason=img.getClientRects().length?'':'no layout',hiddenBy=null;
    let left=r.left,top=r.top,right=r.right,bottom=r.bottom;
    if(['hidden','collapse'].includes(style.visibility))reason='visibility '+style.visibility;
    for(let node=img;node;node=node.parentElement){
        const s=getComputedStyle(node),name=node.id?'#'+node.id:node.tagName.toLowerCase();
        if(s.display==='none'||s.contentVisibility==='hidden'||Number(s.opacity)===0){
            reason=s.display==='none'?'display none':s.contentVisibility==='hidden'?'content visibility hidden':'opacity zero';
            hiddenBy=name;break;
        }
        if(node===img||node===document.body||node===document.documentElement)continue;
        const p=node.getBoundingClientRect();
        if(['hidden','clip','auto','scroll'].includes(s.overflowX)){left=Math.max(left,p.left);right=Math.min(right,p.right);}
        if(['hidden','clip','auto','scroll'].includes(s.overflowY)){top=Math.max(top,p.top);bottom=Math.min(bottom,p.bottom);}
        if(r.width>0&&r.height>0&&(right<=left||bottom<=top)){reason='fully clipped';hiddenBy=name;break;}
    }
    return {index:[...document.images].indexOf(img),src:img.getAttribute('src'),currentSrc:img.currentSrc,
        loading:img.loading,decoding:img.decoding,complete:img.complete,naturalWidth:img.naturalWidth,
        naturalHeight:img.naturalHeight,visible:!reason,reason,hiddenBy,
        rect:{x:r.x,y:r.y,width:r.width,height:r.height}};
};
"""

VISIBLE_IMAGE_SETTLE = "async () => {" + IMAGE_FACTS + r"""
    const started=performance.now(),result={required:[],hidden_incomplete:[],errors:[],stage:'fonts'};
    let timer;
    const work=(async()=>{
        await document.fonts.ready;
        result.stage='decode';
        const images=[...document.images],required=images.filter(img=>imageFacts(img).visible);
        result.required=required.map(imageFacts);
        result.hidden_incomplete=images.filter(img=>!img.complete&&!imageFacts(img).visible).map(imageFacts);
        await Promise.all(required.map(img=>img.decode().catch(error=>{
            result.errors.push({image:imageFacts(img),error:String(error)});
        })));
        result.stage='first paint';
        await new Promise(done=>requestAnimationFrame(done));
        result.stage='second paint';
        await new Promise(done=>requestAnimationFrame(done));
        result.stage='verify';
        result.after=[...document.images].map(imageFacts).filter(img=>img.visible);
        for(const img of result.after)if(!img.complete||!img.naturalWidth||!img.naturalHeight)
            result.errors.push({image:img,error:'Rendered image is incomplete or has no decoded pixels'});
        return result.errors.length===0;
    })();
    // Software WebGL can spend longer than the image budget drawing the room.
    // Keep the two actual frame callbacks and all image checks mandatory.
    const budget=document.documentElement.classList.contains('scene3d')?60000:15000;
    try{
        result.ok=await Promise.race([work,new Promise(resolve=>{
            timer=setTimeout(()=>{result.timed_out=true;resolve(false);},budget);
        })]);
    }catch(error){result.ok=false;result.errors.push({error:String(error)});}
    finally{clearTimeout(timer);}
    result.elapsed_ms=Math.round(performance.now()-started);
    return result;
}"""

IMAGE_PROBE_START = "() => {" + IMAGE_FACTS + r"""
    const probe=window.__qc21ImageProbe={started:performance.now(),stage:'fonts',status:'pending',images:[]};
    probe.original=(async()=>{
        await document.fonts.ready;
        probe.stage='images';
        probe.images=[...document.images].filter(img=>!img.complete).map(img=>({img,status:'pending',before:imageFacts(img)}));
        // This is the former settle Promise, with observation only. Its catch
        // continues to swallow decode errors exactly as the original did.
        await Promise.all(probe.images.map(row=>row.img.decode().then(()=>{row.status='decoded';}).catch(error=>{
            row.status='rejected';row.error=String(error);
        })));
        probe.stage='frames';
        await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
        probe.status='fulfilled';probe.elapsed_ms=Math.round(performance.now()-probe.started);
    })().catch(error=>{probe.status='rejected';probe.error=String(error);});
    probe.observedPromise=probe.original;
    return {images:[...document.images].map(imageFacts),status:probe.status,stage:probe.stage};
}"""

IMAGE_PROBE_SNAPSHOT = "() => {" + IMAGE_FACTS + r"""
    const p=window.__qc21ImageProbe;
    return {status:p.status,stage:p.stage,error:p.error,elapsed_ms:Math.round(performance.now()-p.started),
        same_original_promise:p.original===p.observedPromise,
        images:p.images.map(row=>({status:row.status,error:row.error,before:row.before,now:imageFacts(row.img)}))};
}"""

IMAGE_PROBE_PROMOTE = "() => {" + IMAGE_FACTS + r"""
    const promoted=[];
    for(const row of window.__qc21ImageProbe.images){
        const before=imageFacts(row.img);
        if(row.status==='pending'&&!before.visible&&before.loading==='lazy'){
            row.img.loading='eager';promoted.push({before,after:imageFacts(row.img)});
        }
    }
    return promoted;
}"""


def overlaps(a, b, tolerance=1):
    return min(a["right"], b["right"]) - max(a["x"], b["x"]) > tolerance and \
        min(a["bottom"], b["bottom"]) - max(a["y"], b["y"]) > tolerance


def geometry_violations(row, mobile):
    """Check measured live rectangles. Card overlap within one fanned hand is allowed."""
    g, violations = row["geometry"], []
    if g.get("activeSurface", "table") != "table":
        # Home deliberately overlays the inert table without hiding its DOM.
        # Its own navigation is measured by surface_capture instead.
        return violations
    width, height = g["viewport"]["width"], g["viewport"]["height"]
    for control in g["controls"]:
        if not control["inside"]:
            violations.append({"kind": "control-outside-viewport", "control": control})
        if control.get("clipping"):
            violations.append({"kind": "control-clipped", "control": control})
        if not control["reachable"] and not control["disabled"]:
            violations.append({"kind": "control-covered", "control": control})
        if control["actionable"] and control.get("centreInfo"):
            violations.append({"kind": "wager-centre-opens-paytable", "control": control})
        if mobile and control["actionable"] and not control["touch44"]:
            violations.append({"kind": "touch-target-under-44px", "control": control})
    for label in g["labels"]:
        if not label["textInsideViewport"]:
            violations.append({"kind": "text-outside-viewport", "label": label})
        if label["clipping"]:
            violations.append({"kind": "text-clipped", "label": label})
        if label.get("brokenWords"):
            violations.append({"kind": "result-word-wrap", "label": label})
        if label.get("wagerAmount"):
            for chip in g["controls"]:
                if chip.get("wallet") and any(overlaps(line, chip) for line in label["lines"]):
                    violations.append({"kind": "wager-text-overlaps-wallet", "label": label, "control": chip})
    for i, first in enumerate(g["labels"]):
        if not first["text"]:
            continue
        for second in g["labels"][i + 1:]:
            if second["text"] and any(overlaps(a, b) for a in first["lines"] for b in second["lines"]):
                violations.append({"kind": "labels-overlap", "first": first["text"], "second": second["text"]})
    groups = [hand for hand in g["handGroups"] if hand["bounds"]]
    if "land" not in g["classes"].split():
        dealer = next((hand for hand in groups if hand["owner"] == "dealer"), None)
        if dealer:
            for hand in groups:
                if hand["owner"] != "dealer" and dealer["bounds"]["bottom"] + 6 > hand["bounds"]["y"]:
                    violations.append({"kind": "dealer-row-clearance", "dealer": dealer, "hand": hand,
                                       "clearance": hand["bounds"]["y"] - dealer["bounds"]["bottom"]})
    for i, hand in enumerate(groups):
        r = hand["bounds"]
        if r["x"] < -1 or r["y"] < -1 or r["right"] > width + 1 or r["bottom"] > height + 1:
            violations.append({"kind": "cards-outside-viewport", "hand": hand})
        footer = g["parts"].get("footer")
        if footer and overlaps(r, footer):
            violations.append({"kind": "cards-overlap-footer", "hand": hand, "footer": footer})
        for other in groups[i + 1:]:
            if overlaps(r, other["bounds"]):
                violations.append({"kind": "hands-overlap", "first": hand, "second": other})
    result = g.get("roundResult")
    if result:
        region = g["parts"].get(".mid")
        for run in result["textRuns"]:
            if not region or run["x"] < region["x"] - 1 or run["y"] < region["y"] - 1 or \
                    run["right"] > region["right"] + 1 or run["bottom"] > region["bottom"] + 1:
                violations.append({"kind": "result-text-outside-reserved-region", "text": run, "region": region})
            for hand in groups:
                if overlaps(run, hand["bounds"]):
                    violations.append({"kind": "result-text-overlaps-hand", "text": run, "hand": hand})
            for control in g["controls"]:
                if control.get("wallet") and overlaps(run, control):
                    violations.append({"kind": "result-text-overlaps-wallet", "text": run, "control": control})
            for label in g["labels"]:
                if any(overlaps(run, line) for line in label["lines"]):
                    violations.append({"kind": "result-text-overlaps-label", "text": run, "label": label})
    toast = g.get("toast")
    if toast:
        if toast["x"] < -1 or toast["y"] < -1 or toast["right"] > width + 1 or toast["bottom"] > height + 1:
            violations.append({"kind": "native-toast-outside-viewport", "toast": toast})
        for hand in groups:
            if overlaps(toast, hand["bounds"]):
                violations.append({"kind": "native-toast-covers-cards", "toast": toast, "hand": hand})
        for control in g["controls"]:
            if overlaps(toast, control):
                violations.append({"kind": "native-toast-covers-control", "toast": toast, "control": control})
    if g["document"]["width"] > width + 1:
        violations.append({"kind": "horizontal-document-overflow", "document": g["document"]})
    return violations


def checkout_info(root):
    return {
        "commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip(),
        "build": re.search(r"const BUILD='([^']+)'", (root / "index.html").read_text())[1],
        "source_sha256": source_hashes(root),
    }


class Capture:
    def __init__(self, args):
        self.args, self.root = args, args.root.resolve()
        self.profile = PROFILES[args.profile]
        self.started = time.monotonic()
        self.output = args.output.resolve()
        self.output.mkdir(parents=True, exist_ok=True)
        self.report = {
            "label": args.label, "profile": args.profile, "viewport": self.profile,
            "scope": "Isolated Original 2D checkout; real full-page browser captures. No production writes or physical-device claim.",
            "mode": "diagnostic only; hidden lazy images promoted to eager" if args.scope == "image-settle-probe" else
                    ("candidate design checks" if args.scope == "designs" else "candidate acceptance") if args.acceptance else "baseline observation",
            "scenario": args.scope, "checkout": checkout_info(self.root),
            "harness_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            "steps": [], "images": [], "page_errors": [], "console": [],
            "failed_local_responses": [], "blocked_external_requests": [], "geometry_violations": [],
            "checks": [], "passed": False,
        }
        self.save()

    defer_report = False

    def save(self):
        if self.defer_report:
            return
        self.report["elapsed_seconds"] = round(time.monotonic() - self.started, 3)
        target = self.output / (self.args.label + "-" + self.args.profile + ".json")
        temporary = target.with_suffix(".tmp")
        temporary.write_text(json.dumps(self.report, indent=2) + "\n")
        temporary.replace(target)

    def step(self, name, operation):
        row = {"name": name, "status": "started", "seconds": round(time.monotonic() - self.started, 3)}
        self.report["steps"].append(row)
        self.report["current_step"] = name
        self.save()  # The artifact identifies the blocking operation if the process is killed.
        try:
            result = operation()
        except Exception as error:
            row.update(status="failed", error=str(error))
            self.save()
            raise
        row["status"] = "passed"
        self.save()
        return result

    def tap(self, selector):
        locator = self.page.locator(selector).first
        return self.step("tap " + selector, locator.tap if self.profile["mobile"] else locator.click)

    def check(self, name, condition, details=None):
        self.report["checks"].append({"name": name, "passed": bool(condition), "details": details})
        self.save()
        assert condition, name + ": " + str(details)

    def classic(self):
        state = self.step("require Original 2D", lambda: self.page.evaluate("""() => ({
            mode:__bj.P.set.tableView,cinematic:document.documentElement.classList.contains('cinematic'),
            scene3d:document.documentElement.classList.contains('scene3d'),
            canvases:document.querySelectorAll('#tableScene canvas').length
        })"""))
        assert state == {"mode": "classic", "cinematic": False, "scene3d": False, "canvases": 0}, state

    def maker(self):
        self.tap("#bMenu")
        self.tap('[data-open="m-look"]')
        self.tap('[data-maker-view="classic"]')
        self.tap('[data-studio-jump="studioThemes"]')

    def preset(self, key):
        self.maker()
        self.tap('[data-studio-preset="' + key + '"]')
        self.tap("#studioDone")
        self.step("wait for preset " + key, lambda: self.page.wait_for_function(
            "key => __bj.P.set.look.theme===key && !document.querySelector('#m-look').classList.contains('open')", arg=key))
        self.classic()

    def capture(self, name, wait_toast=True, surface="table"):
        self.classic()
        if wait_toast:
            try:
                self.step("wait for native toast before " + name, lambda: self.page.wait_for_function(
                    "!document.querySelector('#toast')?.classList.contains('show')", timeout=8000))
            except PlaywrightTimeoutError:
                # Leave the real overlay intact and make this capture limitation
                # explicit. Never alter the DOM or styles to manufacture a clear image.
                self.report["steps"][-1]["status"] = "timed_out"
                self.report.setdefault("transient_wait_warnings", []).append(name)
                self.save()
        readiness = self.step("settle " + name, lambda: self.page.evaluate(VISIBLE_IMAGE_SETTLE))
        self.report.setdefault("image_readiness", []).append({"capture": name, **readiness})
        self.check("rendered images decoded before " + name, readiness["ok"], readiness)
        row = {"name": name, "state": self.step("state " + name, lambda: self.page.evaluate(STATE))}
        row["toast_visible"] = self.step("record native toast " + name, lambda: self.page.locator("#toast").evaluate(
            "el=>el.classList.contains('show')"))
        row["geometry"] = self.step("geometry " + name, lambda: self.page.evaluate(GEOMETRY))
        self.report["images"].append(row)
        filename = self.args.label + "-" + self.args.profile + "-" + name + ".png"
        png = self.step("full-page screenshot " + name, lambda: self.page.screenshot(
            path=self.output / filename, full_page=True, animations="disabled", timeout=15000))
        if name == "native-first-hand-badge":
            # WebKit can return the screenshot after the toast has expired.
            # Inspect the real PNG at the measured location, not a later DOM.
            badge = row["geometry"].get("toast") or {}
            self.check("first-hand badge text before capture",
                       row["toast_visible"] and "First hand" in badge.get("text", ""), badge)
            pixels = self.page.evaluate("""async ([data, rect, scale]) => {
                const img = new Image();
                img.src = "data:image/png;base64," + data;
                await img.decode();
                const canvas = document.createElement("canvas");
                const w = canvas.width = Math.round((rect.width - 12) * scale);
                const h = canvas.height = Math.round((rect.height - 6) * scale);
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, -Math.round((rect.x+6)*scale), -Math.round((rect.y+3)*scale));
                const rgba = ctx.getImageData(0,0,w,h).data;
                let paper=0, ink=0;
                for(let i=0;i<rgba.length;i+=4) {
                    const [r,g,b,a]=[rgba[i],rgba[i+1],rgba[i+2],rgba[i+3]];
                    if(a>240 && Math.abs(r-244)<14 && Math.abs(g-239)<14 && Math.abs(b-226)<14) paper++;
                    if(a>240 && r<90 && g<90 && b<90) ink++;
                }
                return {paper:paper/(w*h), ink:ink/(w*h)};
            }""", [base64.b64encode(png).decode("ascii"), badge, self.profile["dpr"]])
            self.check("native first-hand badge captured before expiry",
                       pixels["paper"] > 0.50 and pixels["ink"] > 0.015, pixels)
        row.update(screenshot=filename, sha256=hashlib.sha256(png).hexdigest(),
                   capture_kind="unmodified full page, all game UI included", expected_surface=surface)
        self.check("capture uses requested surface " + name, row["geometry"]["activeSurface"] == surface,
                   {"expected": surface, "actual": row["geometry"]["activeSurface"]})
        if self.args.acceptance:
            row["geometry_violations"] = geometry_violations(row, self.profile["mobile"])
            self.report["geometry_violations"].extend({"image": filename, **violation} for violation in row["geometry_violations"])
        self.save()
        print(json.dumps({"profile": self.args.profile, "image": filename, "phase": row["state"]["phase"]}), flush=True)
        return row

    def stage_shoe(self, sequence, extra=None):
        from test_table import edit_saved_game
        self.step("stage deterministic saved shoe", lambda: edit_saved_game(self.page, """({table},fixture) => {
            const cards=table.shoe.match(/../g);
            fixture.sequence.forEach((card,offset)=>{
                const to=table.pos+offset,from=cards.indexOf(card,to);
                if(from<0)throw Error('Fixture card missing: '+card);
                [cards[to],cards[from]]=[cards[from],cards[to]];
            });table.shoe=cards.join('');
            if(fixture.extra==='bots')table.bots.forEach((bot,i)=>{
                bot.st=0;bot.name=['AlexandriaWest','ChristopherN','MarianneSouth','MaximilianEast'][i];
            });
        }""", {"sequence": sequence, "extra": extra}))
        self.step("reload staged hand", lambda: self.page.reload(wait_until="domcontentloaded", timeout=20000))
        self.step("wait for restored game", lambda: self.page.wait_for_function(
            "!!window.__bj && window.QC21Session?.state==='active'"))
        self.tap("#hPlay")

    def deal(self):
        self.tap("#bDeal")
        self.step("wait for real active hand", lambda: self.page.wait_for_function(
            "__bj.phase==='player' && !__bj.busy && __bj.hands[0].cards.length===2"))

    def prepare_hand(self):
        self.tap('#seats [data-k="main"]')
        self.tap('#rack [data-v="25"]')
        self.step("require one actual $25 wager", lambda: self.page.wait_for_function(
            "__bj.bets.main===25 && __bj.P.bank===975"))
        self.stage_shoe(['8S', '9D', '8H', '7C', '2S', '3D', '4H', '5C', 'TS'])
        if not self.args.acceptance:
            self.deal()
            return
        # Writing the full growing JSON report around each browser operation can
        # outlast the real badge. Keep the game clock running and flush once.
        self.report["current_step"] = "deal and capture native first-hand badge"
        self.save()
        self.defer_report = True
        try:
            self.deal()
            self.step("require first native hand badge", lambda: self.page.wait_for_function(
                "document.querySelector('#toast.show')?.textContent.includes('First hand')", timeout=3000))
            self.capture("native-first-hand-badge", wait_toast=False)
        finally:
            self.defer_report = False
            self.save()

    def surface_capture(self, name, selector):
        row = self.capture(name, surface=name)
        controls = self.step("measure " + name + " navigation", lambda: self.page.locator(selector).evaluate_all("""els=>
            els.filter(el=>el.getClientRects().length).map(el=>{
                const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
                return {selector:el.id?'#'+el.id:el.textContent.trim(),x:r.x,y:r.y,width:r.width,height:r.height,
                    inside:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,
                    reachable:hit===el||el.contains(hit)};
            })"""))
        row["surface_controls"] = controls
        self.check(name + " has navigation controls", bool(controls), controls)
        for control in controls:
            if not control["inside"] or not control["reachable"]:
                self.report["geometry_violations"].append({"image": row["screenshot"], "kind": "surface-control-unreachable", "control": control})
        self.save()

    def home_and_training(self):
        before = self.step("record home state", lambda: self.page.evaluate(STATE))
        self.surface_capture("home", "#hPlay,#hStudio,#hTrain")
        self.tap("#hTrain")
        self.step("wait for Training", lambda: self.page.wait_for_function(
            "!document.querySelector('#train').hidden && document.querySelector('#home').hidden"))
        self.surface_capture("training", "#tBack,#tTabs button")
        self.tap("#tBack")
        self.step("wait for table after Training", lambda: self.page.wait_for_function(
            "document.querySelector('#train').hidden && !document.querySelector('#app').hidden"))
        after = self.step("record returned table state", lambda: self.page.evaluate(STATE))
        self.check("Home and Training preserve the game", after == before, after)

    def wait_turn(self, predicate="true"):
        self.step("wait for player decision " + predicate, lambda: self.page.wait_for_function(
            "__bj.phase==='player' && !__bj.busy && (" + predicate + ")"))

    def wait_betting(self, result_name=None):
        # keep:true intentionally preserves the settled cards. Continue through
        # its actual visible Next hand control instead of waiting forever for
        # an automatic collection the user's selected setting does not allow.
        self.step("wait for settlement or betting", lambda: self.page.wait_for_function("""() =>
            (__bj.phase==='betting'&&!__bj.busy)||
            (__bj.phase==='done'&&!document.querySelector('#nextHand').hidden)
        """, timeout=20000))
        if self.step("read Next hand availability", lambda: self.page.locator("#nextHand").is_visible()):
            count = len([row for row in self.report["images"] if row["name"].startswith("held-result-")]) + 1
            self.capture(result_name or "held-result-" + str(count))
            self.tap("#nextHand")
        self.step("wait for completed settlement", lambda: self.page.wait_for_function(
            "__bj.phase==='betting' && !__bj.busy", timeout=20000))

    def wager(self, key, denomination, count=1):
        before = self.step("record money before wager", lambda: self.page.evaluate(STATE))
        self.tap('#seats [data-k="' + key + '"]')
        selection = self.step("verify selected wager target " + key, lambda: self.page.evaluate("""key => ({
            key,selected:document.querySelector('#seats [data-k="'+key+'"]').getAttribute('aria-pressed'),
            openModals:[...document.querySelectorAll('.modal.open')].map(el=>el.id),
            appInert:document.querySelector('#app').inert
        })""", key))
        self.check("centre tap selects wager without opening paytable",
                   selection["selected"] == "true" and not selection["openModals"] and not selection["appInert"], selection)
        for _ in range(count):
            self.tap('#rack [data-v="' + str(denomination) + '"]')
        after = self.step("record money after wager", lambda: self.page.evaluate(STATE))
        expected = denomination * count
        self.check("actual wager increases only selected spot", after["bets"] == {
            k: v + (expected if k == key else 0) for k, v in before["bets"].items()}, after)
        self.check("actual wager spends exactly its amount", after["bank"] == before["bank"] - expected, after)

    def select_game_table(self, key):
        self.maker()
        self.tap('[data-studio-jump="studioRules"]')
        self.step("select game table " + key, lambda: self.page.locator("#oTable").select_option(key))
        self.tap("#studioDone")
        self.step("require selected table " + key, lambda: self.page.wait_for_function(
            "key=>__bj.P.set.table===key && __bj.phase==='betting' && !__bj.busy", arg=key))
        self.classic()

    def paytable_roundtrip(self):
        before = self.step("record game before info tap", lambda: self.page.evaluate(STATE))
        selected = self.step("record selected wager before info tap", lambda: self.page.locator(
            '#seats [data-k][aria-pressed="true"]').evaluate_all("els=>els.map(el=>el.dataset.k)"))
        self.tap('#seats .sinfo[data-info="ll"]')
        self.step("require real Lucky Lucky paytable", lambda: self.page.wait_for_function(
            "document.querySelector('#m-rules').classList.contains('open') && document.querySelector('#app').inert"))
        self.tap('#m-rules [data-close]')
        self.step("wait for table after paytable", lambda: self.page.wait_for_function(
            "!document.querySelector('.modal.open') && !document.querySelector('#app').inert"))
        after = self.step("record game after paytable", lambda: self.page.evaluate(STATE))
        restored = self.step("record selected wager after paytable", lambda: self.page.locator(
            '#seats [data-k][aria-pressed="true"]').evaluate_all("els=>els.map(el=>el.dataset.k)"))
        self.check("info paytable opens and closes without changing game or wager target",
                   after == before and restored == selected, {"state_unchanged": after == before,
                   "phase": before["phase"], "target_before": selected, "target_after": restored})
        self.classic()

    def acceptance(self):
        """Exercise real game handlers; saved-shoe edits only select test cards."""
        if self.args.profile == "phone":
            before = self.step("record orientation state", lambda: self.page.evaluate(STATE))
            for name, size in (("active-landscape", {"width": 844, "height": 390}),
                               ("active-returned-portrait", {"width": 390, "height": 844})):
                self.step("resize " + name, lambda size=size: self.page.set_viewport_size(size))
                row = self.capture(name)
                self.check("orientation preserves active game " + name, row["state"] == before, row["state"])
            for sideways in (True, False):
                self.tap("#bMenu")
                self.tap('[data-open="m-set"]')
                control = self.page.locator("#oRot")
                self.step("set Sideways " + str(sideways), control.check if sideways else control.uncheck)
                self.tap('#m-set [data-close]')
                self.step("wait for Sideways " + str(sideways), lambda sideways=sideways: self.page.wait_for_function(
                    "value=>document.documentElement.classList.contains('rot')===value", arg=sideways))
                row = self.capture("active-sideways" if sideways else "active-sideways-restored")
                self.check("Sideways preserves active game " + str(sideways), row["state"] == before, row["state"])

        self.preset("classic")
        self.tap('#acts [data-a="split"]')
        self.wait_turn("__bj.hands.length===2 && __bj.hands[0].cards.length===2")
        row = self.capture("split-first-hand")
        self.check("split spends one additional $25", row["state"]["bank"] == 950, row["state"])
        self.tap('#acts [data-a="hit"]')
        self.wait_turn("__bj.hands[0].cards.length===3")
        self.tap('#acts [data-a="stand"]')
        self.wait_turn("__bj.hands[0].done && __bj.hands[1].cards.length===2")
        self.tap('#acts [data-a="hit"]')
        self.wait_turn("__bj.hands[1].cards.length===3")
        self.capture("split-both-hands")
        self.tap('#acts [data-a="stand"]')
        self.wait_betting()
        bank = self.step("read split settlement", lambda: self.page.evaluate("__bj.P.bank"))
        self.check("split, hit and stand settle exactly once", bank == 1050, {"bank": bank})
        self.capture("split-settled")

        # Eight cards are dealt through visible Hit buttons, never drawn by a test helper.
        self.wager("main", 25)
        self.stage_shoe(['2S', '9D', '2H', '7C', '2D', '2C', '2S', '2H', '2D', '2C', '5S'])
        self.deal()
        for count in range(3, 9):
            self.tap('#acts [data-a="hit"]')
            self.wait_turn("__bj.hands[0].cards.length===" + str(count))
        self.capture("eight-card-hand")
        self.tap('#acts [data-a="stand"]')
        self.wait_betting()
        bank = self.step("read long-hand settlement", lambda: self.page.evaluate("__bj.P.bank"))
        self.check("eight-card hand settles exact $25 loss", bank == 1025, {"bank": bank})

        # Three genuine Split decisions produce the maximum four player hands.
        self.wager("main", 25)
        self.stage_shoe(['8S', '9D', '8H', '7C', '8D', '8C', '2S', '3H', '4D', '5C', 'TS'])
        self.deal()
        for count in range(2, 5):
            self.tap('#acts [data-a="split"]')
            self.wait_turn("__bj.hands.length===" + str(count) + " && __bj.hands[0].cards.length===2")
        self.capture("four-split-first-hand")
        for index in range(3):
            self.tap('#acts [data-a="stand"]')
            self.wait_turn("__bj.hands[" + str(index) + "].done && __bj.hands[" + str(index + 1) + "].cards.length===2")
        self.capture("four-split-last-hand")
        self.tap('#acts [data-a="stand"]')
        self.wait_betting()
        bank = self.step("read four-hand settlement", lambda: self.page.evaluate("__bj.P.bank"))
        self.check("four splits preserve exact accounting", bank == 1125, {"bank": bank})

        # Each rules preset is selected through Casino Maker and wagered at a valid amount.
        for key, amount in (("floor", 25), ("high", 100), ("custom", 25)):
            self.select_game_table(key)
            self.wager("main", amount)
            for side in ("ll", "bu", "tri"):
                self.wager(side, 5)
            self.capture("game-table-" + key + "-occupied")
            if key == "floor":
                self.paytable_roundtrip()
            money = self.step("record staged money", lambda: self.page.evaluate(STATE))
            self.tap("#bUndo")
            undone = self.step("read undo", lambda: self.page.evaluate(STATE))
            self.check("undo refunds one chip on " + key,
                       undone["bank"] == money["bank"] + 5 and undone["bets"]["tri"] == 0, undone)
            self.tap("#bClear")
            cleared = self.step("read clear", lambda: self.page.evaluate(STATE))
            self.check("clear refunds every remaining staged chip on " + key,
                       cleared["bank"] == money["bank"] + sum(money["bets"].values()) and not any(cleared["bets"].values()), cleared)

        self.large_amounts()
        self.multiple_players()
        if self.args.profile in ("small-landscape", "small-phone"):
            self.multiple_players_with_side_stakes()

    def large_amounts(self):
        from test_table import edit_saved_game
        self.select_game_table("high")
        self.step("prepare isolated large-bank fixture", lambda: edit_saved_game(self.page,
            "saved=>{saved.profile.bank=1000000;saved.table=null;}"))
        self.step("reload large-bank fixture", lambda: self.page.reload(wait_until="domcontentloaded"))
        self.step("wait for large-bank game", lambda: self.page.wait_for_function(
            "!!window.__bj && window.QC21Session?.state==='active'"))
        self.tap("#hPlay")
        self.wager("main", 1000, 5)
        for side in ("ll", "bu", "tri"):
            self.wager(side, 500)
        self.capture("large-bank-all-spots")
        self.stage_shoe(['7S', '7S', '7S', '9C', '2S', '3H', '5D', '6C', 'TS'])
        self.deal()
        row = self.capture("large-side-payouts")
        self.check("real suited sevens and TriLux payouts are exact", row["state"]["bank"] == 1102000, row["state"])
        self.tap('#acts [data-a="split"]')
        self.wait_turn("__bj.hands.length===2 && __bj.hands[0].cards.length===2")
        self.capture("large-side-payouts-split")
        self.tap('#acts [data-a="stand"]')
        self.wait_turn("__bj.hands[1].cards.length===2 && __bj.hands[0].done")
        self.tap('#acts [data-a="stand"]')
        self.wait_betting()

    def multiple_players(self):
        self.select_game_table("floor")
        self.tap("#bMenu")
        self.tap('[data-open="m-play"]')
        self.step("seat four computer players", lambda: self.page.locator("#oBots").select_option("4"))
        self.tap('#m-play [data-close]')
        self.step("wait for four seated players", lambda: self.page.wait_for_function(
            "__bj.PLS.length===5 && __bj.PLS.filter(p=>p.kind==='bot').every(p=>p.bets.main>0)"))
        self.wager("main", 25)
        self.stage_shoe(['TS', 'JS', '2S', 'QS', 'KS', '9D',
                         '9S', '8H', '2H', '7S', '6S', '7C',
                         '2D', '2C', '3H', '4H', 'TS', '5S'], extra="bots")
        self.step("wait for restored players to wager", lambda: self.page.wait_for_function(
            "__bj.PLS.length===5 && __bj.PLS.filter(p=>p.kind==='bot').every(p=>p.bets.main>0)"))
        self.capture("five-players-betting")
        self.deal()
        self.capture("five-players-active")
        for count in range(3, 7):
            self.tap('#acts [data-a="hit"]')
            self.wait_turn("__bj.hands[0].cards.length===" + str(count))
        self.capture("five-players-long-hand")
        self.tap('#acts [data-a="stand"]')
        self.wait_betting()
        self.check("all five players complete the round", self.step("read player count", lambda: self.page.evaluate(
            "__bj.PLS.length===5 && __bj.PLS.every(p=>p.hands.length===0)")))

    def multiple_players_with_side_stakes(self):
        """Retain the main-only round, then combine five players with all side wagers."""
        self.step("wait for five players before occupied-side round", lambda: self.page.wait_for_function(
            "__bj.phase==='betting' && !__bj.busy && __bj.PLS.length===5 && "
            "__bj.PLS.filter(p=>p.kind==='bot').every(p=>p.bets.main>0)"))
        before = self.step("record bank and journal before occupied-side round", lambda: self.page.evaluate(STATE))
        self.check("main-only five-player settlement has exact bank", before["bank"] == 1096975,
                   {"bank": before["bank"]})
        self.wager("main", 25)
        for side in ("ll", "bu", "tri"):
            self.wager(side, 5)
        # Own 2S/4H and dealer 9D lose both opening side bets. Four Hits reach
        # 15; the remaining computer player busts on TS and dealer draws 5S
        # to 21, so Main, Lucky Lucky, TriLux and Buster all settle as losses.
        self.stage_shoe(['TS', 'JS', '2S', 'QS', 'KS', '9D',
                         '9S', '8H', '4H', '7S', '6S', '7C',
                         '2D', '2C', '2H', '3H', 'TS', '5S'], extra="bots")
        self.step("wait for restored occupied-side players", lambda: self.page.wait_for_function(
            "__bj.PLS.length===5 && __bj.PLS.filter(p=>p.kind==='bot').every(p=>p.bets.main>0)"))
        self.capture("five-players-side-stakes-occupied")
        self.deal()
        self.capture("five-players-side-stakes-active")
        self.paytable_roundtrip()
        for count in range(3, 7):
            self.tap('#acts [data-a="hit"]')
            self.wait_turn("__bj.hands[0].cards.length===" + str(count))
        self.capture("five-players-side-stakes-long-hand")
        self.tap('#acts [data-a="stand"]')
        self.wait_betting(result_name="five-players-side-stakes-result")
        after = self.step("read occupied-side settlement", lambda: self.page.evaluate(STATE))
        history = json.loads(after["history"] or "[]")
        previous = json.loads(before["history"] or "[]")
        record = history[0] if history else {}
        expected = {"net": -40, "main": -25, "lucky": -5, "trilux": -5, "buster": -5,
                    "initial": 40, "risk": 40, "ll": 5, "tri": 5, "bu": 5, "dealer": "9D7C5S"}
        self.check("five players and all side stakes settle exactly once",
                   after["bank"] == 1096935 and after["bank"] == before["bank"] - 40 and
                   len(history) == len(previous) + 1 and all(record.get(k) == v for k, v in expected.items()),
                   {"bank_before": before["bank"], "bank_after": after["bank"],
                    "journal_growth": len(history) - len(previous),
                    "journal": {k: record.get(k) for k in expected}})
        self.check("occupied-side five-player round returns to betting", self.step(
            "read completed occupied-side players", lambda: self.page.evaluate(
                "__bj.phase==='betting' && __bj.PLS.length===5 && __bj.PLS.every(p=>p.hands.length===0)")))

    def image_settle_probe(self):
        self.classic()
        self.check("image diagnostic starts on native Home", self.page.locator("#home").is_visible())
        before = self.page.evaluate(STATE)
        probe = self.report["image_settle_probe"] = {
            "scope": "Diagnostic context only. The eager mutation is never used by candidate acceptance.",
            "started": self.step("start original all-image decode Promise", lambda: self.page.evaluate(IMAGE_PROBE_START)),
        }
        self.step("observe original image wait for two seconds", lambda: self.page.wait_for_timeout(2000))
        probe["pending"] = self.step("record pending image states", lambda: self.page.evaluate(IMAGE_PROBE_SNAPSHOT))
        pending = [row for row in probe["pending"]["images"] if row["status"] == "pending"]
        self.check("original all-image Promise remains pending at image decoding",
                   probe["pending"]["status"] == "pending" and probe["pending"]["stage"] == "images", probe["pending"])
        self.check("all unresolved decodes are hidden lazy images", bool(pending) and all(
            not row["now"]["visible"] and row["now"]["loading"] == "lazy" for row in pending), pending)
        probe["promoted"] = self.step("diagnostic only: promote pending hidden lazy images", lambda: self.page.evaluate(IMAGE_PROBE_PROMOTE))
        self.save()
        self.step("require the same original Promise to resolve", lambda: self.page.wait_for_function(
            "window.__qc21ImageProbe.status!=='pending'", timeout=12000))
        probe["resolved"] = self.step("record resolved image states", lambda: self.page.evaluate(IMAGE_PROBE_SNAPSHOT))
        resolved = probe["resolved"]
        self.check("eager transition resolves the original Promise with decoded pixels",
                   len(probe["promoted"]) == len(pending) and resolved["same_original_promise"] and
                   resolved["status"] == "fulfilled" and all(row["status"] == "decoded" and
                   row["now"]["complete"] and row["now"]["naturalWidth"] > 0 for row in resolved["images"]), resolved)
        self.check("image diagnostic preserves game state", self.page.evaluate(STATE) == before)

    def finish_checks(self):
        assert not self.report["page_errors"], self.report["page_errors"]
        assert not self.report["console"], self.report["console"]
        assert not self.report["failed_local_responses"], self.report["failed_local_responses"]
        self.report["checkout"]["source_unchanged"] = source_hashes(self.root) == self.report["checkout"]["source_sha256"]
        assert self.report["checkout"]["source_unchanged"], "Runtime changed during capture"
        if self.args.acceptance:
            self.check("all measured layout gates", not self.report["geometry_violations"], {
                "violation_count": len(self.report["geometry_violations"]),
                "kinds": sorted({v["kind"] for v in self.report["geometry_violations"]}),
            })
        self.report["passed"] = True
        self.save()

    def run(self, browser):
        p = self.profile
        context = self.step("create isolated context", lambda: browser.new_context(
            viewport={"width": p["width"], "height": p["height"]}, is_mobile=p["mobile"],
            has_touch=p["mobile"], device_scale_factor=p["dpr"], reduced_motion="reduce", service_workers="block"))
        context.set_default_timeout(12000)
        context.set_default_navigation_timeout(20000)
        context.route("**/*", local_route(self.root))
        context.add_init_script("""localStorage.setItem('qc21-share-rounds','off');
            if(!localStorage.getItem('bj-cincy'))localStorage.setItem('bj-cincy',JSON.stringify({bank:1000,set:{
                tableView:'classic',table:'floor',rot:false,sound:false,ambience:false,coach:false,speed:3,keep:true
            }}));""")
        if p.get("insets"):
            context.add_init_script("window.__ins=" + json.dumps(p["insets"]))
        try:
            self.page = self.step("create page", context.new_page)
            self.page.on("pageerror", lambda error: self.report["page_errors"].append(str(error)))
            self.page.on("console", lambda message: self.report["console"].append(
                {"type": message.type, "text": message.text}) if message.type in ("warning", "error") else None)
            self.page.on("response", lambda response: self.report["failed_local_responses"].append(
                {"url": response.url, "status": response.status}) if response.url.startswith("http://table.test") and response.status >= 400 else None)
            self.page.on("request", lambda request: self.report["blocked_external_requests"].append(
                request.url) if not request.url.startswith("http://table.test") else None)
            self.step("open checkout", lambda: self.page.goto("http://table.test", wait_until="domcontentloaded"))
            self.step("wait for game ownership", lambda: self.page.wait_for_function(
                "!!window.__bj && window.QC21Session?.state==='active'"))
            if self.args.scope == "image-settle-probe":
                self.image_settle_probe()
                self.finish_checks()
                return
            if self.args.acceptance and not p["mobile"]:
                self.home_and_training()
            else:
                self.tap("#hPlay")
            self.maker()
            presets = self.step("inventory visible 2D design presets", lambda: self.page.locator(
                "[data-studio-preset]:visible").evaluate_all(
                    "els=>els.map(el=>({key:el.dataset.studioPreset,name:el.querySelector('b').textContent}))"))
            assert len(presets) == 12, "The reviewed inventory has 12 Original 2D designs: " + str(presets)
            self.report["design_presets"] = presets
            if self.args.presets == "representative":
                presets = [preset for preset in presets if preset["key"] in ("classic", "royal", "christmas")]
            self.report["captured_design_presets"] = presets
            self.tap('[data-studio-jump="studioRules"]')
            self.report["game_table_presets"] = self.step("inventory game-table presets", lambda: self.page.evaluate("""() => ({
                options:[...document.querySelector('#oTable').options].map(o=>({key:o.value,name:o.textContent})),
                rules:__bj.TABLES
            })"""))
            self.tap("#studioDone")
            for preset in presets:
                self.preset(preset["key"])
                self.capture(preset["key"] + "-betting")
            self.prepare_hand()
            hand = self.step("record dealt hand", lambda: self.page.evaluate(STATE))
            for preset in presets:
                self.preset(preset["key"])
                row = self.capture(preset["key"] + "-active")
                for key in ("bank", "bets", "phase", "pos", "hands", "dealer", "history", "table", "mode"):
                    assert row["state"][key] == hand[key], f"Changing design altered {key}"
            if self.args.acceptance and self.args.scope != "designs":
                self.acceptance()
            self.finish_checks()
        except Exception:
            if hasattr(self, "page") and not self.page.is_closed():
                try:
                    self.report["failure_state"] = self.step("record failure state", lambda: self.page.evaluate(STATE))
                    self.report["failure_geometry"] = self.step("record failure geometry", lambda: self.page.evaluate(GEOMETRY))
                    filename = self.args.label + "-" + self.args.profile + "-failure.png"
                    png = self.step("capture failure page", lambda: self.page.screenshot(
                        path=self.output / filename, full_page=True, animations="disabled", timeout=5000))
                    self.report["failure_screenshot"] = {"file": filename, "sha256": hashlib.sha256(png).hexdigest()}
                except Exception as error:
                    self.report["failure_capture_error"] = str(error)
                self.save()
            raise
        finally:
            self.step("close context", context.close)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--label", default="baseline")
    parser.add_argument("--profile", choices=PROFILES, required=True)
    parser.add_argument("--browser", choices=("chromium", "webkit"), default="chromium")
    parser.add_argument("--acceptance", action="store_true", help="Require geometry gates and complete actual gameplay/stress checks")
    parser.add_argument("--presets", choices=("all", "representative"), default="all")
    parser.add_argument("--scope", choices=("all", "designs", "image-settle-probe"), default="all",
                        help="All includes gameplay; designs checks presets; image-settle-probe diagnoses hidden lazy image decoding only")
    parser.add_argument("--timeout", type=int, default=240, help="Whole-process deadline, including browser shutdown")
    args = parser.parse_args()
    if args.scope == "image-settle-probe" and args.acceptance:
        parser.error("The image-settle probe mutates loading attributes and cannot be candidate acceptance")
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tests"))
    capture = Capture(args)

    def deadline(signum, frame):
        raise TimeoutError("The 2D capture exceeded its whole-process deadline")

    signal.signal(signal.SIGALRM, deadline)
    signal.alarm(args.timeout)
    try:
        with sync_playwright() as playwright:
            engine = getattr(playwright, args.browser)
            browser = capture.step("launch " + args.browser, lambda: engine.launch(timeout=20000))
            capture.report["browser"] = {"engine": args.browser, "version": browser.version}
            try:
                capture.run(browser)
            finally:
                capture.step("close browser", browser.close)
    except Exception as error:
        capture.report["failure"] = str(error)
        capture.report["passed"] = False
        capture.save()
        raise
    finally:
        signal.alarm(0)


if __name__ == "__main__":
    main()
