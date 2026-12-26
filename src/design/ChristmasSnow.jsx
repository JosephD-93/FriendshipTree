import React,{useEffect,useRef,useState} from "react";
import {useCalendarWeather} from "./calendarWeatherEffect.js";
import {createPortal} from "react-dom";
import {SNOW_KEY,SNOW_EVENT,SNOW_DEFAULTS,christmasDay,snowEnabled,clamp,grain,snowDepth,addPowder,shakeMagnitude,shakeDetector,SCROLL_SETTLE_MS,snowAccumulationGate,notebookRoof,cornerPowder,snowSupport,snowRuns,driftDepth,bridgeProfile,snowmanReactionFrame,snowmanBurialStrength,snowmanMound,snowAnimationClock,continuousBridgeProfile} from "./christmasSnow.js";
export function useChristmasSnow(){const [enabled,setEnabled]=useState(snowEnabled);useEffect(()=>{const refresh=e=>{if(e.type!=="storage"||!e.key||e.key===SNOW_KEY)setEnabled(snowEnabled())};window.addEventListener(SNOW_EVENT,refresh);window.addEventListener("storage",refresh);return()=>{window.removeEventListener(SNOW_EVENT,refresh);window.removeEventListener("storage",refresh)}},[]);return enabled}
// Portal and inline modal windows can both cover the calendar.
const MODALS='[role="dialog"],[aria-modal="true"],dialog[open],.ft-location-overlay,.ft-task-overlay,.ft-daily-actions-overlay,.ft-daily-sleep-overlay,.ft-cal-photo-overlay,[class*="-overlay"],[data-ft-snow-pause]';
function snowCovered(scope){
 for(const node of document.querySelectorAll(MODALS)){
  if(node===scope||node.contains(scope)||node.hidden||node.closest('[hidden],[aria-hidden="true"]'))continue;
  const box=node.getBoundingClientRect();if(box.width<24||box.height<24)continue;
  const style=getComputedStyle(node);if(style.display==="none"||style.visibility==="hidden"||Number(style.opacity)===0)continue;
  if(node.matches('[role="dialog"],[aria-modal="true"],dialog[open],[data-ft-snow-pause]'))return true;
  // Avoid pausing for small nonmodal decorative overlays.
  if(box.width>=window.innerWidth*.5&&box.height>=window.innerHeight*.4&&(style.position==="fixed"||style.position==="absolute")&&Number(style.zIndex)>=20)return true;
 }
 return false;
}
const SURFACES=".ft-daily-tool-row>button,.ft-daily-tool-row>.ft-adventure-split,.ft-daily-inline-date>button,[aria-label='Daily intentions and review']>button,[data-ft-snow-surface],.ft-daily-timed-card,.ft-daily-timed-sleep,.ft-watch-timed-bar,.ft-condensed-title,.ft-daily-location-stay,.ft-daily-journey,.ft-daily-early-button,.ft-daily-food-marker,.ft-school-day-card";
export default function ChristmasSnow({day,root,view}){
 const enabled=useChristmasSnow(),canvas=useRef(null);
 const weather=useCalendarWeather(),weatherKind=view==="daily"&&weather?.day===day?weather.kind:null;
 const active=enabled&&christmasDay(day)||weatherKind==="snow";
 const rain=!active&&(weatherKind==="rain"||weatherKind==="storm");
 useEffect(()=>{
  if(!active||!root.current||!canvas.current)return;
  const scope=root.current.closest(".ft-calendar-page")||root.current;
  const el=canvas.current,ctx=el.getContext("2d");if(!ctx)return;
  const settings=SNOW_DEFAULTS,reduce=window.matchMedia("(prefers-reduced-motion: reduce)");
  const states=new WeakMap();let bars=[],flakes=[],w=0,h=0,dpr=1,raf=0,scan=0,dirty=true,last=0,carry=0,lastDraw=0,frame=0,serial=0;
  let clip={left:0,top:0,right:0,bottom:0};
  const moving=new Map(),roofParts=new Map(),bridgeGrowth=new Map(),settling=snowAccumulationGate(),touchStarts=new Map(),clock=snowAnimationClock();let covered=false,modalDirty=true,modalChecked=-Infinity;let roof=null,manReaction=null,manCleared=null,manSnow=0,manReleased=false,manDustEmitted=0,accumulationMs=0,navRect=null,manX=0;
  const isMoving=node=>[...moving.keys()].some(target=>target.contains(node));
  const scrollBounds=node=>{const c={...clip};for(let p=node.parentElement;p&&p!==scope;p=p.parentElement){if(p.matches(".ft-calendar-scroll,.ft-daily-planner-timetable,.ft-daily-planner-options")){const r=p.getBoundingClientRect();c.left=Math.max(c.left,r.left);c.right=Math.min(c.right,r.right);c.top=Math.max(c.top,r.top);c.bottom=Math.min(c.bottom,r.bottom)}}return c};
  const mark=()=>{dirty=true};
  const fit=()=>{w=window.innerWidth;h=window.innerHeight;dpr=Math.min(1.5,window.devicePixelRatio||1);el.width=Math.ceil(w*dpr);el.height=Math.ceil(h*dpr);dirty=true};
  function radii(node,r){
   const s=getComputedStyle(node),limit=Math.min(r.width/2,r.height/2);
   const value=v=>{const p=v.split(" ")[0];return clamp(p.endsWith("%")?parseFloat(p)*r.width/100:parseFloat(p)||0,0,limit)};
   return [value(s.borderTopLeftRadius),value(s.borderTopRightRadius)];
  }
  function scanBars(){
   const rect=scope.getBoundingClientRect();if(!rect){bars=[];return}
   clip={left:Math.max(0,rect.left),top:Math.max(0,rect.top),right:Math.min(w,rect.right),bottom:Math.min(h,rect.bottom)};
   const next=[];
   const nav=document.querySelector(".ft-bottom-tabs");
   navRect=null;
   if(nav&&!window.matchMedia("(orientation: landscape)").matches){
    const n=nav.getBoundingClientRect(),tab=[...nav.querySelectorAll("button")].find(e=>e.textContent.trim()==="Calendar"||e.getAttribute("aria-label")==="Calendar");
    if(n.width>0&&n.height>0){navRect=n;const tr=tab?.getBoundingClientRect();manX=tr?(tr.left+tr.right)/2:n.left+n.width*.375;}
   }
   const tab=scope.querySelector(".ft-cal-tabs button[aria-current=page]");
   roof=tab?notebookRoof({left:clip.left,right:clip.right},tab.getBoundingClientRect()):null;
   if(roof)for(const segment of roof.segments){
    const n=Math.min(140,Math.max(4,Math.ceil(segment.width/3)+1));
    let b=roofParts.get(segment.part);
    if(!b||b.node!==tab||b.pile.length!==n){b={id:++serial,pile:new Float32Array(n),layer:document.createElement("canvas"),dirty:true,drawnAt:0};roofParts.set(segment.part,b)}
    if(Math.abs((b.width||0)-segment.width)>.5)b.dirty=true;
    Object.assign(b,{node:tab,group:null,bounds:clip,x:segment.x,y:segment.y,width:segment.width,cap:segment.part==="top"?13:11,roofPart:segment.part,leftRadius:segment.part==="top"?roof.radius:0,rightRadius:segment.part==="top"?roof.radius:0});next.push(b);
   }
   for(const node of scope.querySelectorAll(SURFACES)){
    if(isMoving(node))continue;
    const r=node.getBoundingClientRect(),bounds=scrollBounds(node);if(r.width<12||r.height<8||r.bottom<bounds.top||r.top>bounds.bottom||r.right<bounds.left||r.left>bounds.right)continue;
    let b=states.get(node);const n=Math.min(140,Math.max(4,Math.ceil(r.width/3)+1));
    if(!b||b.pile.length!==n){b={id:++serial,pile:new Float32Array(n),layer:document.createElement("canvas"),dirty:true,drawnAt:0};states.set(node,b)}
    const cap=Math.min(13,snowDepth(r.top-clip.top,Math.max(1,clip.bottom-clip.top),settings.bottom)*(node.matches(".ft-daily-tool-row>button,.ft-daily-tool-row>.ft-adventure-split,[aria-label='Daily intentions and review']>button,[data-ft-snow-surface]")?1.12:1));
    if(Math.abs((b.width||0)-r.width)>.5||Math.abs((b.cap||0)-cap)>.5)b.dirty=true;
    const group=node.parentElement?.matches(".ft-daily-tool-row,[aria-label='Daily intentions and review']")||node.matches(".ft-daily-timed-card,.ft-daily-timed-sleep,.ft-school-day-card,.ft-watch-timed-bar")?node.parentElement:null;
    const [leftRadius,rightRadius]=radii(node,r);
    if(b.leftRadius!==leftRadius||b.rightRadius!==rightRadius)b.dirty=true;
    Object.assign(b,{node,group,bounds,x:r.left,y:r.top,width:r.width,cap,leftRadius,rightRadius});next.push(b);
   }
   bars=next.sort((a,b)=>a.y-b.y).slice(0,80);dirty=false;
  }
  function support(b,x){return snowSupport(x,b.width,b.leftRadius,b.rightRadius)}
  function depth(b,x,visual=false){
   const a=visual&&b.visible?b.visible:b.pile,p=clamp(x/b.width*(a.length-1),0,a.length-1),i=Math.floor(p),f=p-i;
   const s=j=>(a[Math.max(0,j-1)]+2*a[j]+a[Math.min(a.length-1,j+1)])/4;
   const d=s(i)*(1-f)+s(Math.min(a.length-1,i+1))*f;
   if(b.roofPart==="left")return driftDepth(d,b.width-x);
   if(b.roofPart==="right")return driftDepth(d,x);
   return b.roofPart==="top"?cornerPowder(d,x,b.width):d;
  }
  // Rasterize only occupied runs. No full-width baseline or overhang is
  // painted before adjacent deposits actually grow together.
  function paint(b,t){
   if(!b.dirty||t-b.drawnAt<85)return;
   b.drawnAt=t;
   if(!b.visible)b.visible=new Float32Array(b.pile.length);
   let unsettled=false;
   for(let i=0;i<b.pile.length;i++){
    const delta=b.pile[i]-b.visible[i];
    b.visible[i]=Math.abs(delta)<.04?b.pile[i]:b.visible[i]+delta*.32;
    if(Math.abs(b.pile[i]-b.visible[i])>=.04)unsettled=true;
   }
   b.dirty=unsettled;
   const W=b.width,base=26;
   b.mean=b.visible.reduce((s,v)=>s+v,0)/b.visible.length;
   b.layer.width=Math.max(1,Math.ceil(W*dpr));b.layer.height=Math.ceil((base+Math.max(b.leftRadius||0,b.rightRadius||0)+3)*dpr);
   const g=b.layer.getContext("2d");g.setTransform(dpr,0,0,dpr,0,0);
   const n=Math.max(2,Math.ceil(W/1.25)),xs=Array.from({length:n+1},(_,i)=>i*W/n);
   const ds=xs.map(x=>depth(b,x,true));
   const grad=g.createLinearGradient(0,base-18,0,base+Math.max(b.leftRadius||0,b.rightRadius||0)+2);
   grad.addColorStop(0,"#fff");grad.addColorStop(.48,"#f5f9fd");grad.addColorStop(1,"#d9e6ef");g.fillStyle=grad;
   for(const [first,last] of snowRuns(ds)){
    const lo=Math.max(0,first-1),hi=Math.min(n,last+1);
    const points=[];
    for(let i=lo;i<=hi;i++){
     const x=xs[i],d=ds[i],edge=(i===lo&&lo<first)||(i===hi&&hi>last);
     const a=Math.min(1.7,d*.23)*settings.texture/100;
     points.push([x,base+support(b,x)-(edge?0:Math.max(0,d+a*(grain(i+b.id*997)-.35)))]);
    }
    g.beginPath();g.moveTo(xs[lo],base+support(b,xs[lo]));g.lineTo(...points[0]);
    for(let j=1;j<points.length;j++){const p=points[j-1],q=points[j];g.quadraticCurveTo(p[0],p[1],(p[0]+q[0])/2,(p[1]+q[1])/2)}
    g.lineTo(...points.at(-1));
    for(let i=hi;i>=lo;i--)g.lineTo(xs[i],base+support(b,xs[i]));
    g.closePath();g.fill();
   }
  }
  function spawn(y=-6){if(flakes.length>=520)return;flakes.push({x:Math.random()*w,y,r:(.22+Math.random()*.43)*settings.size,v:18+Math.random()*37,vx:(Math.random()-.5)*15,phase:Math.random()*6.28,alpha:.42+Math.random()*.53})}
  const detect=shakeDetector();let previousGravity=null;
  // Emit a volume-weighted shower from each occupied sample, shared by
  // scroll and shake. Subpixel amounts are sampled probabilistically.
  function shedSurfaces(list,retained,reason,now){
   const sources=[];let total=0;
   for(const b of list){
    const a=b.pile,shown=b.visible||a,spacing=b.width/(a.length-1);
    for(let i=0;i<a.length;i++){
     const x=i*spacing,d=depth(b,x,true),lost=Math.max(0,shown[i]-a[i]*retained)*spacing;
     if(lost<=0)continue;
     total+=lost;sources.push({b,x,d,lost,spacing});
    }
    for(let i=0;i<a.length;i++)a[i]*=retained;
    b.visible?.set(a);b.mean=a.reduce((sum,v)=>sum+v,0)/a.length;b.dirty=true;b.drawnAt=-Infinity;
   }
   // Preserve relative origin weights even when the particle budget is hit.
   const budget=Math.min(Math.max(0,1100-flakes.length),Math.round(total/3));
   let accumulated=0,emitted=0;
   for(const {b,x,d,lost,spacing} of sources){
    accumulated+=lost;
    const target=total?Math.round(budget*accumulated/total):0;
    while(emitted<target){
     const local=clamp(x+(Math.random()-.5)*spacing,0,b.width);
     flakes.push({x:b.x+local,y:b.y+support(b,x)-Math.random()*d,r:.55+Math.random()*1.8,v:22+Math.random()*65,vx:(Math.random()-.5)*(reason==="shake"?100:48),shed:true,phase:Math.random()*6.28,alpha:.7+Math.random()*.3});
     emitted++;
    }
   }
   if(total>0){settling.pause(now);bridgeGrowth.clear()}
   if(reason==="shake"&&total>0&&navRect){
    const strength=snowmanBurialStrength(total,accumulationMs);
    if(manReaction===null||manReleased){manReaction=now;manSnow=strength;manDustEmitted=0;}
    else manSnow=Math.max(manSnow,strength);
    manCleared=null;manReleased=false;
   }
   if(total>0)accumulationMs=0;
  }
  function shake(e){
   if(document.hidden||reduce.matches||covered||snowCovered(scope)){previousGravity=null;return}
   let magnitude=shakeMagnitude(e.acceleration);const a=e.accelerationIncludingGravity;
   if(a&&[a.x,a.y,a.z].every(Number.isFinite)){if(previousGravity)magnitude=Math.max(magnitude,Math.hypot(a.x-previousGravity.x,a.y-previousGravity.y,a.z-previousGravity.z));previousGravity={x:a.x,y:a.y,z:a.z}}
   const now=clock.now(performance.now());if(!detect(magnitude,now))return;
   settling.pause(now);shedSurfaces(bars,.10,"shake",now);
  }
  function onScroll(e){
   const target=e.target;if(covered||!(target instanceof Element)||!scope.contains(target))return;
   const now=clock.now(performance.now());
   settling.pause(now);
   if(!moving.has(target)){
    const affected=bars.filter(b=>target.contains(b.node));
    shedSurfaces(affected,0,"scroll",now);
    bars=bars.filter(b=>!target.contains(b.node));dirty=true;
   }
   moving.set(target,now+SCROLL_SETTLE_MS);
  }
  // Track touch through native panning, even when pointer events cancel.
  function touchStart(e){if(covered||!scope.contains(e.target))return;for(const p of e.changedTouches)touchStarts.set(p.identifier,{x:p.clientX,y:p.clientY})}
  function touchMove(e){if(covered)return;for(const p of e.changedTouches){const start=touchStarts.get(p.identifier);if(start&&Math.hypot(p.clientX-start.x,p.clientY-start.y)>4)settling.begin(p.identifier)}}
  function touchEnd(e){for(const p of e.changedTouches){touchStarts.delete(p.identifier);settling.end(p.identifier,clock.now(performance.now()))}}
  function clearTouches(){touchStarts.clear();settling.clear(clock.now(performance.now()))}
  // Grow the selected tab's vertical outline locally. The feet grow
  // upwards from the horizontal shoulders, rather than forming icicles.
  function drawRoof(){
   if(!roof)return;
   const {x,end,top,base,radius:r}=roof;
   const part=name=>bars.find(b=>b.roofPart===name);
   const crown=part("top"),left=part("left"),right=part("right");
   if(!crown)return;
   const height=Math.max(0,base-top-r);
   ctx.save();ctx.strokeStyle="#eaf2f8";ctx.lineCap="round";
   for(const [cx,shoulder,dist] of [[x,left,0],[end,right,crown.width]]){
    const upper=depth(crown,dist,true),lower=shoulder?depth(shoulder,shoulder===left?shoulder.width:0,true):0;
    if(upper>.35){
     ctx.lineWidth=Math.min(2.5,upper*.35);
     ctx.beginPath();ctx.moveTo(cx,top+r);ctx.lineTo(cx,top+r+height*clamp(upper/13,0,1));ctx.stroke();
    }
    if(lower>.35){
     const rise=Math.min(height,lower*1.15),inset=cx===x?-1:1;
     ctx.lineWidth=Math.min(3,lower*.35);ctx.beginPath();ctx.moveTo(cx+inset,base);ctx.lineTo(cx+inset,base-rise);ctx.stroke();
    }
   }
   ctx.restore();
  }
  function drawBridges(dt,t){
   const seen=new Set();
   const row=bars.filter(b=>b.group).sort((a,b)=>a.y-b.y||a.x-b.x);
   for(let i=1;i<row.length;i++){
    const a=row[i-1],b=row[i],x=a.x+a.width,gap=b.x-x;
    if(a.group!==b.group||Math.abs(a.y-b.y)>2||gap<=0||gap>12)continue;
    const ad=depth(a,a.width,true),bd=depth(b,0,true),y=a.y+support(a,a.width),by=b.y+support(b,0);
    if(y<a.bounds.top||y>b.bounds.bottom)continue;
    const at=y-ad,bt=by-bd,key=a.id+":"+b.id;
    const al=Math.min(a.width,a.rightRadius||0),bl=Math.min(b.width,b.leftRadius||0),ac=depth(a,a.width-al,true),bc=depth(b,bl,true);
    const prior=bridgeGrowth.get(key)||0;
    const p=continuousBridgeProfile(gap,ad,bd,at,bt,ac,bc,prior,settling.canSettle(t)?dt:0);
    seen.add(key);bridgeGrowth.set(key,p.age);
    ctx.fillStyle="#eef5fa";
    // Render the same half ellipses used by the overlap calculation.
    // Their visible outlines meet before any connecting snow is painted.
    function lip(px,top,d,reach,sign){
     if(d<=.35||reach<=0)return;
     ctx.beginPath();ctx.moveTo(px,top);
     for(let j=1;j<=16;j++){const angle=-Math.PI/2+Math.PI*j/16;ctx.lineTo(px+sign*Math.min(gap,reach*Math.cos(angle)),top+d/2+d/2*Math.sin(angle));}
     ctx.closePath();ctx.fill();
    }
    lip(x,at,ad,p.leftReach,1);lip(b.x,bt,bd,p.rightReach,-1);
    if(!p.joined)continue;
    // A rounded U begins thin and deep; extra powder raises the middle
    // toward the interpolated top line, while the underside stays rounded.
    const left=x-al*p.fill,right=b.x+bl*p.fill;
    const crownA=a.y+support(a,a.width-al)-ac,crownB=b.y+support(b,bl)-bc;
    const topA=at+(crownA-at)*p.fill,topB=bt+(crownB-bt)*p.fill;
    ctx.beginPath();ctx.moveTo(left,topA);
    for(let j=1;j<=24;j++){
     const u=j/24,arch=Math.sin(Math.PI*u),rough=(grain(j+a.id*113+b.id*17)-.5)*.6*arch*(1-p.fill);
     ctx.lineTo(left+(right-left)*u,topA+(topB-topA)*u+p.sag*arch+rough);
    }
    ctx.lineTo(right,topB+Math.max(1,bc*p.fill));
    ctx.lineTo(b.x,bt+p.thickness);
    for(let j=15;j>=0;j--){const u=j/16;ctx.lineTo(x+gap*u,at+(bt-at)*u+p.sag*Math.sin(Math.PI*u)+p.thickness)}
    ctx.lineTo(left,topA+Math.max(1,ac*p.fill));
    ctx.closePath();ctx.fill();
   }
   for(const key of bridgeGrowth.keys())if(!seen.has(key))bridgeGrowth.delete(key);
  }
  function drawSnowman(t){
   if(!navRect)return;
   const {left,right,top}=navRect,x=manX;
   // Persistent snowy ledge, with a little uneven powder along the navbar.
   ctx.fillStyle="#eef5fb";ctx.beginPath();ctx.moveTo(left,top);
   for(let px=left;px<=right;px+=2)ctx.lineTo(px,top-1.3-grain(Math.floor(px/3)+89)*1.7);
   ctx.lineTo(right,top);ctx.closePath();ctx.fill();
   if(manReaction!==null&&!manReleased){
    // Check after this frame's particle movement and removal. Ambient
    // snowfall and the snowman's own recovery powder never block recovery.
    if(flakes.some(p=>p.shed&&!p.manDust))manCleared=null;
    else if(manCleared===null)manCleared=t;
   }
   const elapsed=manReaction===null?Infinity:t-manReaction;
   const clearElapsed=manCleared===null?Infinity:t-manCleared;
   const {burial,shiver,blink,recovering,progress,done}=snowmanReactionFrame(elapsed,clearElapsed,manSnow);
   if((recovering||done)&&manReaction!==null){
    manReleased=true;
    // Release the mound's powder throughout the shake, not just at its start.
    const target=Math.round(100*manSnow*progress),mound=snowmanMound(Math.max(burial,manSnow*.16));
    while(manDustEmitted<target&&flakes.length<1100){
     manDustEmitted++;
     const direction=Math.random()*Math.PI*2,speed=35+Math.random()*110;
     flakes.push({x:x+shiver+(Math.random()-.5)*mound.reach*1.6,y:top-2-Math.random()*mound.height,r:.7+Math.random()*1.4,v:Math.sin(direction)*speed,vx:Math.cos(direction)*speed,shed:true,manDust:true,phase:Math.random()*6.28,alpha:.9});
    }
   }
   if(done){manReaction=null;manCleared=null;manSnow=0;manReleased=false;manDustEmitted=0;}
   ctx.save();ctx.translate(x+shiver,top-1);
   const ball=(cx,cy,r)=>{ctx.fillStyle="#f4f8fc";ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#b7cddd";ctx.lineWidth=.55;ctx.stroke()};
   ctx.strokeStyle="#95694a";ctx.lineWidth=1.4;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(-6,-15);ctx.lineTo(-15,-23);ctx.lineTo(-16,-27);ctx.moveTo(-15,-23);ctx.lineTo(-19,-23);ctx.moveTo(6,-15);ctx.lineTo(15,-23);ctx.lineTo(17,-27);ctx.moveTo(15,-23);ctx.lineTo(19,-22);ctx.stroke();
   ball(0,-9,9);ball(0,-19,7);ball(0,-29,6);
   ctx.fillStyle="#397c80";ctx.fillRect(-6,-24,12,2.7);ctx.fillRect(3,-24,2.8,7);
   ctx.fillStyle="#263c4b";for(const cy of [-15,-10,-5]){ctx.beginPath();ctx.arc(0,cy,1,0,Math.PI*2);ctx.fill()}
   // Paint the nose before the mound so it disappears beneath deep snow.
   ctx.fillStyle="#e99543";ctx.beginPath();ctx.moveTo(0,-29);ctx.lineTo(5,-27.7);ctx.lineTo(0,-27);ctx.closePath();ctx.fill();
   if(burial>0){
    const {reach,height}=snowmanMound(burial);ctx.fillStyle="#edf5fa";
    ctx.beginPath();ctx.moveTo(-reach,0);
    ctx.bezierCurveTo(-reach,-height*.24,-reach*.82,-height*.49,-reach*.66,-height*.68);
    ctx.bezierCurveTo(-reach*.46,-height*.94,-reach*.18,-height,reach*.02,-height);
    ctx.bezierCurveTo(reach*.29,-height*1.01,reach*.53,-height*.83,reach*.71,-height*.61);
    ctx.bezierCurveTo(reach*.86,-height*.43,reach*.99,-height*.19,reach,0);
    ctx.closePath();ctx.fill();
   }
   // Eyes stay visible through even the largest mound; all other features are covered.
   ctx.fillStyle="#263c4b";for(const ex of [-2.1,2.1]){ctx.beginPath();ctx.ellipse(ex,-30.5,blink?1.1:.85,blink?.22:1.1,0,0,Math.PI*2);ctx.fill()}
   ctx.restore();
  }
  function draw(realTime){
   raf=requestAnimationFrame(draw);
   if(modalDirty||realTime-modalChecked>=200){modalDirty=false;modalChecked=realTime;const next=snowCovered(scope);if(next!==covered){covered=next;previousGravity=null;clearTouches();if(!covered)dirty=true}}
   const t=clock.sample(realTime,covered||document.hidden||reduce.matches);
   // Keep the last rendered canvas exactly as it was. No particle, accumulation,
   // shake or snowman clock advances under a modal.
   if(covered||document.hidden||reduce.matches)return;
   if(t-lastDraw<30)return;lastDraw=t;
   const dt=last?Math.min(.06,(t-last)/1000):.033;last=t;
   for(const [target,until] of moving)if(t>=until){moving.delete(target);dirty=true}
   if(dirty&&t-scan>=80){scan=t;scanBars()}
   if(settling.canSettle(t))accumulationMs=Math.min(20000,accumulationMs+dt*1000);
   carry+=dt*(18+settings.density*.5);while(carry>=1){spawn();carry--}
   for(const p of flakes){
    const prev=p.y;p.x+=(p.vx+Math.sin(t*.0016+p.phase)*9)*dt;if(p.shed)p.v+=dt*185;p.y+=p.v*dt;
    if(p.x<-5)p.x=w+4;if(p.x>w+5)p.x=-4;
    if(!p.shed&&settling.canSettle(t))for(const b of bars){
     if(p.x<b.x||p.x>b.x+b.width||b.y<b.bounds.top||b.y>b.bounds.bottom||p.x<b.bounds.left||p.x>b.bounds.right)continue;
     const i=clamp(Math.round((p.x-b.x)/b.width*(b.pile.length-1)),0,b.pile.length-1),surface=b.y+support(b,p.x-b.x)-depth(b,p.x-b.x);
     if(prev<surface&&p.y>=surface){const fill=b.pile[i]/b.cap;if(fill<1&&Math.random()<(.16+.45*b.y/Math.max(1,h))*clamp(1-fill*.72,.08,1)){addPowder(b.pile,i,p.r*.9,b.cap);b.dirty=true;p.dead=true;break}}
    }
   }
   flakes=flakes.filter(p=>!p.dead&&p.y<h+10);
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);frame++;
   ctx.save();ctx.beginPath();ctx.rect(clip.left,Math.max(0,clip.top-16),Math.max(0,clip.right-clip.left),Math.max(0,clip.bottom-clip.top+16));ctx.clip();
   for(const b of bars)paint(b,t);
   drawRoof();drawBridges(dt,t);
   for(const b of bars){if(!b.layer.width||b.drawnAt<=0||b.y<b.bounds.top||b.y>b.bounds.bottom)continue;const c=b.bounds;ctx.save();ctx.beginPath();ctx.rect(c.left,Math.max(0,c.top-16),Math.max(0,c.right-c.left),Math.max(0,c.bottom-c.top+16));ctx.clip();ctx.drawImage(b.layer,b.x,b.y-26,b.layer.width/dpr,b.layer.height/dpr);ctx.restore()}
   ctx.restore();
   drawSnowman(t);
   if(clip.bottom>clip.top&&clip.right>clip.left)for(const p of flakes){ctx.globalAlpha=p.alpha;ctx.fillStyle="#f4f9ff";ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;
  }
  fit();scanBars();for(let i=0;i<Math.min(180,h/4);i++)spawn(Math.random()*h);
  const observer=new MutationObserver(mark);observer.observe(scope,{childList:true,subtree:true,attributes:true,attributeFilter:["style","class"]});
  const modalObserver=new MutationObserver(()=>{modalDirty=true});modalObserver.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden","aria-hidden","aria-modal","role","open"]});
  const resize=typeof ResizeObserver==="function"?new ResizeObserver(mark):null;resize?.observe(scope);
  window.addEventListener("resize",fit);window.addEventListener("scroll",onScroll,{capture:true,passive:true});window.addEventListener("devicemotion",shake,{passive:true});window.addEventListener("touchstart",touchStart,{capture:true,passive:true});window.addEventListener("touchmove",touchMove,{capture:true,passive:true});window.addEventListener("touchend",touchEnd,{capture:true,passive:true});window.addEventListener("touchcancel",touchEnd,{capture:true,passive:true});window.addEventListener("blur",clearTouches);
  raf=requestAnimationFrame(draw);
  return()=>{cancelAnimationFrame(raf);observer.disconnect();modalObserver.disconnect();resize?.disconnect();window.removeEventListener("resize",fit);window.removeEventListener("scroll",onScroll,true);window.removeEventListener("devicemotion",shake);window.removeEventListener("touchstart",touchStart,true);window.removeEventListener("touchmove",touchMove,true);window.removeEventListener("touchend",touchEnd,true);window.removeEventListener("touchcancel",touchEnd,true);window.removeEventListener("blur",clearTouches);flakes=[];bars=[]};
 },[active,day,root,view]);
 if(!active&&!rain)return null;
 if(rain)return createPortal(<div aria-hidden="true" className="ft-calendar-rain-effect"><style>{".ft-calendar-rain-effect{position:fixed;inset:0;pointer-events:none;z-index:10;overflow:hidden;opacity:.14}.ft-calendar-rain-effect i{position:absolute;top:-12vh;width:1px;height:12vh;background:linear-gradient(transparent,#9bbcf0);animation:ft-rain-drop 1.4s linear infinite}@keyframes ft-rain-drop{to{transform:translate(30px,115vh)}}@media(prefers-reduced-motion:reduce){.ft-calendar-rain-effect{display:none}}.ft-calendar-page:has([aria-modal=true])~.ft-calendar-rain-effect,body:has([aria-modal=true]) .ft-calendar-rain-effect{display:none}"}</style>{Array.from({length:18},(_,i)=><i key={i} style={{left:(i*37%100)+"%",animationDelay:-(i%7)*.23+"s",animationDuration:1.1+(i%5)*.17+"s"}}/>)}</div>,document.body);
 return createPortal(<canvas ref={canvas} aria-hidden="true" style={{position:"fixed",inset:0,width:"100vw",height:"100vh",zIndex:20,pointerEvents:"none",userSelect:"none"}}/>,document.body)
}
