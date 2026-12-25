import React,{useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {SNOW_KEY,SNOW_EVENT,SNOW_DEFAULTS,christmasDay,snowEnabled,clamp,grain,snowDepth,addPowder,dustAfterShake,shakeMagnitude,shakeDetector,snowBridge,SCROLL_SETTLE_MS,notebookRoof,cornerPowder,roofCling} from "./christmasSnow.js";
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
  const moving=new Map(),roofParts=new Map();let roof=null;
  const isMoving=node=>[...moving.keys()].some(target=>target.contains(node));
  const scrollBounds=node=>{const c={...clip};for(let p=node.parentElement;p&&p!==scope;p=p.parentElement){if(p.matches(".ft-calendar-scroll,.ft-daily-planner-timetable,.ft-daily-planner-options")){const r=p.getBoundingClientRect();c.left=Math.max(c.left,r.left);c.right=Math.min(c.right,r.right);c.top=Math.max(c.top,r.top);c.bottom=Math.min(c.bottom,r.bottom)}}return c};
  const mark=()=>{dirty=true};
  const fit=()=>{w=window.innerWidth;h=window.innerHeight;dpr=Math.min(1.5,window.devicePixelRatio||1);el.width=Math.ceil(w*dpr);el.height=Math.ceil(h*dpr);dirty=true};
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
    Object.assign(b,{node:tab,group:null,bounds:clip,x:segment.x,y:segment.y,width:segment.width,cap:segment.part==="top"?13:11,roofPart:segment.part});next.push(b);
   }
   for(const node of scope.querySelectorAll(SURFACES)){
    if(isMoving(node))continue;
    const r=node.getBoundingClientRect(),bounds=scrollBounds(node);if(r.width<12||r.height<8||r.bottom<bounds.top||r.top>bounds.bottom||r.right<bounds.left||r.left>bounds.right)continue;
    let b=states.get(node);const n=Math.min(140,Math.max(4,Math.ceil(r.width/3)+1));
    if(!b||b.pile.length!==n){b={id:++serial,pile:new Float32Array(n),layer:document.createElement("canvas"),dirty:true,drawnAt:0};states.set(node,b)}
    const cap=Math.min(13,snowDepth(r.top-clip.top,Math.max(1,clip.bottom-clip.top),settings.bottom)*(node.matches(".ft-daily-tool-row>button,.ft-daily-tool-row>.ft-adventure-split,[aria-label='Daily intentions and review']>button,[data-ft-snow-surface]")?1.12:1));
    if(Math.abs((b.width||0)-r.width)>.5||Math.abs((b.cap||0)-cap)>.5)b.dirty=true;
    const group=node.parentElement?.matches(".ft-daily-tool-row,[aria-label='Daily intentions and review']")?node.parentElement:null;
    Object.assign(b,{node,group,bounds,x:r.left,y:r.top,width:r.width,cap});next.push(b);
   }
   bars=next.sort((a,b)=>a.y-b.y).slice(0,80);dirty=false;
  }
  function depth(b,x){const a=b.pile,p=clamp(x/b.width*(a.length-1),0,a.length-1),i=Math.floor(p),f=p-i;const s=j=>(a[Math.max(0,j-1)]+2*a[j]+a[Math.min(a.length-1,j+1)])/4;return cornerPowder(s(i)*(1-f)+s(Math.min(a.length-1,i+1))*f,x,b.width)}
  // Cache each cap as a small raster. Rebuild at most four times/sec, not
  // every animation frame; fine-grain texture is a stable, inexpensive path.
  function paint(b,t){
   if(!b.dirty||t-b.drawnAt<250)return;
   b.drawnAt=t;b.dirty=false;
   const mean=b.pile.reduce((s,v)=>s+v,0)/b.pile.length,W=b.width,off=5,base=17;
   b.mean=mean;
   b.layer.width=Math.ceil((W+10)*dpr);b.layer.height=Math.ceil(37*dpr);
   const g=b.layer.getContext("2d");g.setTransform(dpr,0,0,dpr,0,0);if(mean<.18)return;
   const side=Math.min(settings.corner*b.cap/12,mean*1.7),over=Math.min(2.5,mean*.25);
   const points=[];let i=0;
   for(let x=0;x<=W;x+=1.5){const d=depth(b,x),a=Math.min(2.6,d*.27)*settings.texture/100,k=grain(i++ + b.id*997),peak=k>.76?1.2+k*.6:k*.65-.18;points.push([off+x,base-d-a*peak*Math.max(0,Math.min(1,x/5,(W-x)/5))])}
   g.beginPath();g.moveTo(off+2,base+side);
   g.bezierCurveTo(off-over-2,base+side+1,off-over-2,base-1,points[0][0],points[0][1]);
   for(let j=1;j<points.length;j++){const p=points[j-1],q=points[j];g.quadraticCurveTo(p[0],p[1],(p[0]+q[0])/2,(p[1]+q[1])/2)}
   g.quadraticCurveTo(...points.at(-1),off+W,base-depth(b,W));
   g.bezierCurveTo(off+W+over+2,base-1,off+W+over+2,base+side+1,off+W-2,base+side);
   g.quadraticCurveTo(off+W-5,base+side,off+W-6,base+2);g.lineTo(off+W-9,base+.7);g.lineTo(off+9,base+.7);
   g.quadraticCurveTo(off+5,base+1,off+5,base+3);g.quadraticCurveTo(off+4,base+side,off+2,base+side);g.closePath();
   const grad=g.createLinearGradient(0,base-mean-3,0,base+side+2);grad.addColorStop(0,"#fff");grad.addColorStop(.42,"#f5f9fd");grad.addColorStop(.78,"#e7eff5");grad.addColorStop(1,"#cddde9");g.fillStyle=grad;g.fill();g.save();g.clip();
   for(let j=0;j<Math.min(160,W);j++){const x=grain(j+b.id*711)*W,d=depth(b,x);if(d<.8)continue;const y=base-d+grain(j+291)*d,r=.17+grain(j+732)*.34;g.fillStyle=j%4===0?"rgba(143,170,189,.17)":"rgba(255,255,255,.64)";g.beginPath();g.moveTo(off+x,y-r);g.lineTo(off+x+r,y);g.lineTo(off+x,y+r*.7);g.lineTo(off+x-r*.7,y);g.closePath();g.fill()}
   g.restore();
  }
  function spawn(y=-6){if(flakes.length>=520)return;flakes.push({x:Math.random()*w,y,r:(.22+Math.random()*.43)*settings.size,v:18+Math.random()*37,vx:(Math.random()-.5)*15,phase:Math.random()*6.28,alpha:.42+Math.random()*.53})}
  const detect=shakeDetector();let previousGravity=null;
  function shake(e){
   if(document.hidden||reduce.matches)return;
   let magnitude=shakeMagnitude(e.acceleration);const a=e.accelerationIncludingGravity;
   if(a&&[a.x,a.y,a.z].every(Number.isFinite)){if(!magnitude&&previousGravity)magnitude=Math.hypot(a.x-previousGravity.x,a.y-previousGravity.y,a.z-previousGravity.z);previousGravity={x:a.x,y:a.y,z:a.z}}
   if(!detect(magnitude,performance.now()))return;
   for(const b of bars){const a=b.pile;for(let i=0;i<a.length;i+=5){if(a[i]>1.5&&flakes.length<520)flakes.push({x:b.x+i*b.width/(a.length-1),y:b.y-a[i],r:Math.min(2.8,a[i]*.28),v:35+Math.random()*60,vx:(Math.random()-.5)*90,shed:true,phase:Math.random()*6.28,alpha:.9})}dustAfterShake(a);b.dirty=true;b.drawnAt=-Infinity}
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
     b.pile.fill(0);b.mean=0;b.dirty=true;b.drawnAt=0;
    }
    // Drop moving caps immediately; leave fixed header snow untouched.
    bars=bars.filter(b=>!target.contains(b.node));
    dirty=true;
   }
   moving.set(target,now+SCROLL_SETTLE_MS);
  }
  // A single light underlay follows the selected page contour. Horizontal
  // deposition is still simulated by the three cached powder strips; no
  // extra particle system or continuous smoothing is needed for the sides.
  function drawRoof(){
   if(!roof)return;
   const parts=bars.filter(b=>b.roofPart),mean=Math.max(0,...parts.map(b=>b.mean||0));
   if(mean<.18)return;
   const {left,right,x,end,top,base,radius:r}=roof;
   const cling=roofCling(mean),turn=Math.min(4,r/2);
   ctx.save();ctx.lineJoin="round";ctx.lineCap="round";
   ctx.strokeStyle="#e5eef5";ctx.lineWidth=Math.max(.45,cling*2);
   ctx.beginPath();ctx.moveTo(left,base);
   if(x>left+turn){ctx.lineTo(x-turn,base);ctx.quadraticCurveTo(x,base,x,base-turn)}else ctx.lineTo(x,base);
   ctx.lineTo(x,top+r);ctx.quadraticCurveTo(x,top,x+r,top);
   ctx.lineTo(end-r,top);ctx.quadraticCurveTo(end,top,end,top+r);
   ctx.lineTo(end,base-turn);ctx.quadraticCurveTo(end,base,end+Math.min(turn,right-end),base);
   ctx.lineTo(right,base);ctx.stroke();
   // Extra powder at exposed corners and the feet of the raised tab.
   ctx.fillStyle="#f0f6fb";
   for(const [cx,cy] of [[x,top+r*.45],[end,top+r*.45],[x,base],[end,base]]){
    ctx.beginPath();ctx.ellipse(cx,cy,Math.max(.3,cling*1.25),Math.max(.3,cling*.85),0,0,Math.PI*2);ctx.fill();
   }
   ctx.restore();
  }
  function drawBridges(){
   const row=bars.filter(b=>b.group&&b.mean>2.5).sort((a,b)=>a.y-b.y||a.x-b.x);
   for(let i=1;i<row.length;i++){
    const a=row[i-1],b=row[i],depth=snowBridge(a,b);if(depth<=0)continue;
    const x=a.x+a.width,y=(a.y+b.y)/2,gap=b.x-x;
    if(y<a.bounds.top||y>b.bounds.bottom)continue;
    ctx.fillStyle="#eef5fa";ctx.beginPath();ctx.moveTo(x-3,y-depth);ctx.quadraticCurveTo(x+gap/2,y-depth*.78,b.x+3,y-depth);ctx.lineTo(b.x+3,y+1);ctx.quadraticCurveTo(x+gap/2,y+depth*.3,x-3,y+1);ctx.closePath();ctx.fill();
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
    if(!p.shed)for(const b of bars){
     if(p.x<b.x||p.x>b.x+b.width||b.y<b.bounds.top||b.y>b.bounds.bottom||p.x<b.bounds.left||p.x>b.bounds.right)continue;
     const i=clamp(Math.round((p.x-b.x)/b.width*(b.pile.length-1)),0,b.pile.length-1),surface=b.y-b.pile[i];
     if(prev<surface&&p.y>=surface){const fill=b.pile[i]/b.cap;if(fill<1&&Math.random()<(.16+.45*b.y/Math.max(1,h))*clamp(1-fill*.72,.08,1)){addPowder(b.pile,i,p.r*.9,b.cap);b.dirty=true;p.dead=true;break}}
    }
   }
   flakes=flakes.filter(p=>!p.dead&&p.y<h+10);
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);frame++;
   ctx.save();ctx.beginPath();ctx.rect(clip.left,Math.max(0,clip.top-16),Math.max(0,clip.right-clip.left),Math.max(0,clip.bottom-clip.top+16));ctx.clip();
   for(const b of bars)paint(b,t);
   drawRoof();drawBridges();
   for(const b of bars){if(!b.layer.width||b.drawnAt<=0||b.y<b.bounds.top||b.y>b.bounds.bottom)continue;const c=b.bounds;ctx.save();ctx.beginPath();ctx.rect(c.left,Math.max(0,c.top-16),Math.max(0,c.right-c.left),Math.max(0,c.bottom-c.top+16));ctx.clip();ctx.drawImage(b.layer,b.x-5,b.y-17,b.layer.width/dpr,b.layer.height/dpr);ctx.restore()}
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
