import React,{useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {SNOW_KEY,SNOW_EVENT,SNOW_DEFAULTS,christmasDay,snowEnabled,clamp,grain,snowDepth,addPowder,dustAfterShake,shakeMagnitude,shakeDetector,snowBridge,SCROLL_SETTLE_MS,notebookRoof,cornerPowder,snowSupport,snowRuns,driftDepth,releasedSnowCount} from "./christmasSnow.js";
export function useChristmasSnow(){const [enabled,setEnabled]=useState(snowEnabled);useEffect(()=>{const refresh=e=>{if(e.type!=="storage"||!e.key||e.key===SNOW_KEY)setEnabled(snowEnabled())};window.addEventListener(SNOW_EVENT,refresh);window.addEventListener("storage",refresh);return()=>{window.removeEventListener(SNOW_EVENT,refresh);window.removeEventListener("storage",refresh)}},[]);return enabled}
const SURFACES=".ft-daily-tool-row>button,.ft-daily-tool-row>.ft-adventure-split,.ft-daily-inline-date>button,[aria-label='Daily intentions and review']>button,[data-ft-snow-surface],.ft-daily-timed-card,.ft-daily-timed-sleep,.ft-watch-timed-bar,.ft-condensed-title,.ft-daily-location-stay,.ft-daily-journey,.ft-daily-early-button,.ft-daily-food-marker,.ft-school-day-card";
export default function ChristmasSnow({day,root,view}){
 const enabled=useChristmasSnow(),canvas=useRef(null);
 const active=enabled&&christmasDay(day);
 useEffect(()=>{
  if(!active||!root.current||!canvas.current)return;
  const scope=root.current.closest(".ft-calendar-page")||root.current;
  const el=canvas.current,ctx=el.getContext("2d");if(!ctx)return;
  const settings=SNOW_DEFAULTS,reduce=window.matchMedia("(prefers-reduced-motion: reduce)");
  const states=new WeakMap();let bars=[],flakes=[],w=0,h=0,dpr=1,raf=0,scan=0,dirty=true,last=0,carry=0,lastDraw=0,frame=0,serial=0;
  let clip={left:0,top:0,right:0,bottom:0};
  const moving=new Map(),roofParts=new Map();let roof=null,shakeUntil=0;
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
    const group=node.parentElement?.matches(".ft-daily-tool-row,[aria-label='Daily intentions and review']")?node.parentElement:null;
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
  function shake(e){
   if(document.hidden||reduce.matches)return;
   let magnitude=shakeMagnitude(e.acceleration);const a=e.accelerationIncludingGravity;
   if(a&&[a.x,a.y,a.z].every(Number.isFinite)){if(previousGravity)magnitude=Math.max(magnitude,Math.hypot(a.x-previousGravity.x,a.y-previousGravity.y,a.z-previousGravity.z));previousGravity={x:a.x,y:a.y,z:a.z}}
   if(!detect(magnitude,performance.now()))return;
   shakeUntil=performance.now()+650;
   for(const b of bars){
    const a=b.pile,shown=b.visible||a,spacing=b.width/(a.length-1);
    for(let i=0;i<a.length;i++){
     const x=i*spacing,d=depth(b,x,true),count=releasedSnowCount(shown[i],a[i]*.10,spacing);
     for(let j=0;j<count&&flakes.length<950;j++){
      const px=b.x+clamp(x+(Math.random()-.5)*spacing,0,b.width);
      flakes.push({x:px,y:b.y+support(b,x)-Math.random()*d,r:.65+Math.random()*1.75,v:10+Math.random()*65,vx:(Math.random()-.5)*115,shed:true,phase:Math.random()*6.28,alpha:.65+Math.random()*.35});
     }
    }
    dustAfterShake(a);if(b.visible)b.visible.set(a);b.dirty=true;b.drawnAt=-Infinity;
   }
  }
  function onScroll(e){
   const target=e.target;if(!(target instanceof Element)||!scope.contains(target))return;
   const now=performance.now();
   if(!moving.has(target)){
    for(const b of bars){if(!target.contains(b.node))continue;
     const mean=b.pile.reduce((sum,v)=>sum+v,0)/b.pile.length;
     if(mean>.5)for(let k=0;k<Math.min(7,Math.ceil(b.width/30))&&flakes.length<520;k++){
      const x=b.x+Math.random()*b.width;flakes.push({x,y:b.y-depth(b,x-b.x),r:.5+Math.random()*Math.min(2,mean*.3),v:40+Math.random()*70,vx:(Math.random()-.5)*35,shed:true,phase:Math.random()*6.28,alpha:.85});
     }
     b.pile.fill(0);b.visible?.fill(0);b.mean=0;b.dirty=true;b.drawnAt=0;
    }
    // Drop moving caps immediately; leave fixed header snow untouched.
    bars=bars.filter(b=>!target.contains(b.node));
    dirty=true;
   }
   moving.set(target,now+SCROLL_SETTLE_MS);
  }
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
  function drawBridges(){
   const row=bars.filter(b=>b.group&&b.mean>2.5).sort((a,b)=>a.y-b.y||a.x-b.x);
   for(let i=1;i<row.length;i++){
    const a=row[i-1],b=row[i],gate=snowBridge(a,b);if(gate<=0)continue;
    const ad=depth(a,a.width,true),bd=depth(b,0,true),gap=b.x-(a.x+a.width);
    const d=Math.min(ad,bd),reach=clamp((d-Math.max(1,gap*.35))/3,0,1);
    if(reach<=0)continue;
    const x=a.x+a.width,y=a.y+support(a,a.width),by=b.y+support(b,0),mid=x+gap/2;
    if(y<a.bounds.top||y>b.bounds.bottom)continue;
    const thickness=Math.min(d,gate+2)*reach;
    ctx.fillStyle="#eef5fa";ctx.beginPath();ctx.moveTo(x,y-ad);ctx.quadraticCurveTo(mid,(y+by)/2-thickness,b.x,by-bd);ctx.lineTo(b.x,by-bd+thickness);ctx.quadraticCurveTo(mid,(y+by)/2-thickness*.15,x,y-ad+thickness);ctx.closePath();ctx.fill();
   }
  }
  function draw(t){
   raf=requestAnimationFrame(draw);
   if(document.hidden||reduce.matches){if(frame){ctx.clearRect(0,0,el.width,el.height);frame=0}last=0;return}
   if(t-lastDraw<30)return;lastDraw=t;
   const dt=last?Math.min(.06,(t-last)/1000):.033;last=t;
   for(const [target,until] of moving)if(t>=until){moving.delete(target);dirty=true}
   if(dirty&&t-scan>=80){scan=t;scanBars()}
   carry+=dt*(18+settings.density*.5);while(carry>=1){spawn();carry--}
   for(const p of flakes){
    const prev=p.y;p.x+=(p.vx+Math.sin(t*.0016+p.phase)*9)*dt;if(p.shed)p.v+=dt*185;p.y+=p.v*dt;
    if(p.x<-5)p.x=w+4;if(p.x>w+5)p.x=-4;
    if(!p.shed&&t>=shakeUntil)for(const b of bars){
     if(p.x<b.x||p.x>b.x+b.width||b.y<b.bounds.top||b.y>b.bounds.bottom||p.x<b.bounds.left||p.x>b.bounds.right)continue;
     const i=clamp(Math.round((p.x-b.x)/b.width*(b.pile.length-1)),0,b.pile.length-1),surface=b.y+support(b,p.x-b.x)-depth(b,p.x-b.x);
     if(prev<surface&&p.y>=surface){const fill=b.pile[i]/b.cap;if(fill<1&&Math.random()<(.16+.45*b.y/Math.max(1,h))*clamp(1-fill*.72,.08,1)){addPowder(b.pile,i,p.r*.9,b.cap);b.dirty=true;p.dead=true;break}}
    }
   }
   flakes=flakes.filter(p=>!p.dead&&p.y<h+10);
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);frame++;
   ctx.save();ctx.beginPath();ctx.rect(clip.left,Math.max(0,clip.top-16),Math.max(0,clip.right-clip.left),Math.max(0,clip.bottom-clip.top+16));ctx.clip();
   for(const b of bars)paint(b,t);
   drawRoof();drawBridges();
   for(const b of bars){if(!b.layer.width||b.drawnAt<=0||b.y<b.bounds.top||b.y>b.bounds.bottom)continue;const c=b.bounds;ctx.save();ctx.beginPath();ctx.rect(c.left,Math.max(0,c.top-16),Math.max(0,c.right-c.left),Math.max(0,c.bottom-c.top+16));ctx.clip();ctx.drawImage(b.layer,b.x,b.y-26,b.layer.width/dpr,b.layer.height/dpr);ctx.restore()}
   ctx.restore();
   if(clip.bottom>clip.top&&clip.right>clip.left)for(const p of flakes){ctx.globalAlpha=p.alpha;ctx.fillStyle="#f4f9ff";ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;
  }
  fit();scanBars();for(let i=0;i<Math.min(180,h/4);i++)spawn(Math.random()*h);
  const observer=new MutationObserver(mark);observer.observe(scope,{childList:true,subtree:true,attributes:true,attributeFilter:["style","class"]});
  const resize=typeof ResizeObserver==="function"?new ResizeObserver(mark):null;resize?.observe(scope);
  window.addEventListener("resize",fit);window.addEventListener("scroll",onScroll,{capture:true,passive:true});window.addEventListener("devicemotion",shake,{passive:true});
  raf=requestAnimationFrame(draw);
  return()=>{cancelAnimationFrame(raf);observer.disconnect();resize?.disconnect();window.removeEventListener("resize",fit);window.removeEventListener("scroll",onScroll,true);window.removeEventListener("devicemotion",shake);flakes=[];bars=[]};
 },[active,day,root,view]);
 if(!active)return null;
 return createPortal(<canvas ref={canvas} aria-hidden="true" style={{position:"fixed",inset:0,width:"100vw",height:"100vh",zIndex:20,pointerEvents:"none",userSelect:"none"}}/>,document.body)
}
