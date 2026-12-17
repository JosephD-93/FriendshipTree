import React,{useLayoutEffect,useRef,useState} from "react";
import {ACTIVITY_EVENT,activitySession} from "../services/privateActivities.js";
import {readReveal,saveReveal,normalizeReveal,mixPixel,revealNoise,flakeSpec} from "./privateRevealModel.js";
const contrast=rgb=>rgb[0]*.299+rgb[1]*.587+rgb[2]*.114>150?"#18201c":"#fff";
const rgb=(ctx,color)=>{ctx.fillStyle="#7b8280";ctx.fillStyle=color||"#7b8280";ctx.fillRect(0,0,1,1);return Array.from(ctx.getImageData(0,0,1,1).data.slice(0,3));};
const colour=rgb=>"rgb("+rgb.join(",")+")";
function raster(w,h,color,title,step){
 const source=document.createElement("canvas");source.width=w;source.height=h;const ctx=source.getContext("2d",{willReadFrequently:true});
 if(!ctx)return null;
 const base=rgb(ctx,color);ctx.fillStyle=colour(base);ctx.fillRect(0,0,w,h);
 ctx.fillStyle=contrast(base);ctx.font="700 "+Math.min(14,Math.max(10,h*.38))+"px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
 ctx.fillText(String(title||""),w/2,h/2,Math.max(1,w-12));
 const mini=document.createElement("canvas");mini.width=Math.ceil(w/step);mini.height=Math.ceil(h/step);
 const small=mini.getContext("2d",{willReadFrequently:true});if(!small)return null;small.drawImage(source,0,0,mini.width,mini.height);
 const data=small.getImageData(0,0,mini.width,mini.height).data;source.width=0;mini.width=0;return {data,base};
}
// The overlay exists only for a reveal. On lock, cancel and erase synchronously;
// no animation or retained private image may survive concealment.
export function PixelReveal({fromTitle,fromColor,toTitle,toColor,trigger,settings,preview=false}){
 const ref=useRef(null);
 useLayoutEffect(()=>{
  const canvas=ref.current;if(!canvas||!trigger||(!preview&&!activitySession()))return;
  if(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)return;
  const s=normalizeReveal(settings||readReveal(localStorage)),parent=canvas.parentElement;
  const w=Math.max(1,Math.round(parent.clientWidth)),h=Math.max(1,Math.round(parent.clientHeight));if(w<10||h<10)return;
  const tail=70,scale=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil((h+tail)*scale);
  const ctx=canvas.getContext("2d");if(!ctx)return;ctx.scale(scale,scale);
  const step=Math.max(s.size,Math.ceil(Math.sqrt(w*h/2200))),cols=Math.ceil(w/step),rows=Math.ceil(h/step);
  const old=raster(w,h,fromColor,fromTitle,step),next=raster(w,h,toColor,toTitle,step);if(!old||!next)return;
  const flakes=Array.from({length:s.count},(_,i)=>flakeSpec(i,s));let frame=0,start=null,stopped=false;
  const radius=Math.min(h/2,w/2,parseFloat(getComputedStyle(parent).borderTopLeftRadius)||8);
  const clear=()=>{if(stopped)return;stopped=true;cancelAnimationFrame(frame);ctx.clearRect(0,0,w,h+tail);canvas.style.visibility="hidden";old.data.fill(0);next.data.fill(0);};
  const lock=()=>{if(!preview&&!activitySession())clear()};const hide=()=>{if(document.hidden)clear()};
  window.addEventListener(ACTIVITY_EVENT,lock);document.addEventListener("visibilitychange",hide);
  canvas.style.visibility="visible";
  function draw(now){
   if(stopped||(!preview&&!activitySession())){clear();return;}
   if(start===null)start=now;
   const p=Math.min(1,(now-start)/s.duration);ctx.clearRect(0,0,w,h+tail);
   if(p>=1){clear();return;}
   ctx.save();ctx.beginPath();if(ctx.roundRect)ctx.roundRect(0,0,w,h,radius);else ctx.rect(0,0,w,h);ctx.clip();
   for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const i=y*cols+x,j=i*4,n=revealNoise(i);
    const t=Math.max(0,Math.min(1,(p-.10-n*.38)/.37));
    // Expose the final sharp DOM card one tile at a time towards the end.
    if(p>.64+n*.32)continue;
    const a=Array.from(old.data.slice(j,j+3)),b=Array.from(next.data.slice(j,j+3));
    ctx.fillStyle=colour(mixPixel(a,b,t));ctx.fillRect(x*step,y*step,step,step);
   }
   ctx.restore();
   for(const f of flakes){const age=(p-f.delay)*s.speed;if(age<0||age>.55)continue;const x=f.x*w+f.drift*age,y=f.y*h+age*age*230;ctx.save();ctx.globalAlpha=Math.min(1,age*16)*Math.max(0,1-age/.55);ctx.translate(x,y);ctx.rotate(age*f.spin);ctx.fillStyle=colour(old.base);ctx.fillRect(-f.size/2,-f.size/2,f.size,f.size);ctx.restore();}
   frame=requestAnimationFrame(draw);
  }
  draw(performance.now());
  return()=>{clear();window.removeEventListener(ACTIVITY_EVENT,lock);document.removeEventListener("visibilitychange",hide)};
 },[trigger,fromTitle,fromColor,toTitle,toColor,settings,preview]);
 return <canvas ref={ref} aria-hidden="true" className="ft-pixel-reveal"/>;
}
export function PixelRevealSettings(){
 const [settings,setSettings]=useState(()=>readReveal(localStorage)),[play,setPlay]=useState(0);
 const change=(k,v)=>{const next=normalizeReveal({...settings,[k]:v});setSettings(next);try{saveReveal(localStorage,next)}catch{}};
 return <details><summary>Pixel reveal animation</summary><small>Preview with example data. These controls only change appearance.</small>
 <div className="ft-pixel-preview" style={{background:play?"#bf4048":"#388b58",color:"#fff"}}><strong>{play?"Project deadline":"Personal admin"}</strong>{play>0&&<PixelReveal fromTitle="Personal admin" fromColor="#388b58" toTitle="Project deadline" toColor="#bf4048" trigger={play} settings={settings} preview/>}</div>
 <button type="button" onClick={()=>setPlay(v=>v+1)}>Preview reveal</button>
 <label>Flake sizes<select value={settings.variable?"variable":"uniform"} onChange={e=>change("variable",e.target.value==="variable")}><option value="variable">Varied</option><option value="uniform">Uniform squares</option></select></label>
 <label>Flake size · {settings.size}px<input type="range" min="2" max="9" step="1" value={settings.size} onChange={e=>change("size",+e.target.value)}/></label>
 <label>Flakes · {settings.count}<input type="range" min="0" max="80" step="4" value={settings.count} onChange={e=>change("count",+e.target.value)}/></label>
 <label>Duration · {settings.duration} ms<input type="range" min="400" max="1800" step="100" value={settings.duration} onChange={e=>change("duration",+e.target.value)}/></label>
 <label>Falling speed · {settings.speed.toFixed(1)}×<input type="range" min=".5" max="2" step=".1" value={settings.speed} onChange={e=>change("speed",+e.target.value)}/></label>
 </details>
}
