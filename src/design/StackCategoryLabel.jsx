import React,{useLayoutEffect,useRef} from "react";
import {categoryLabelStickyTop,categoryLabelFontSize} from "./stackCategoryLabelModel.js";
export default function StackCategoryLabel({label,color,landscape=false,bodySize=14}){
 const ref=useRef(null),slotRef=useRef(null);
 useLayoutEffect(()=>{
  const el=ref.current,slot=slotRef.current,band=slot?.parentElement,scroll=band?.closest(".ft-stacked-scroll");
  if(!el||!slot||!band||!scroll)return;
  let frame=0;
  const measure=()=>{
   let size=categoryLabelFontSize(band.clientWidth,bodySize);
   el.style.fontSize=size+"px";
   // Measure only on layout changes, never during scrolling.
   while(size>10&&(el.offsetWidth+12>band.clientHeight||el.offsetHeight+8>band.clientWidth)){
    el.style.fontSize=--size+"px";
   }
   const extent=el.offsetWidth+12;
   slot.style.height=Math.min(extent,band.clientHeight)+"px";
   slot.style.top=categoryLabelStickyTop(scroll.clientHeight,extent)+"px";
   slot.style.visibility=extent<=band.clientHeight&&el.offsetHeight+8<=band.clientWidth?"visible":"hidden";
  };
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure)};
  const resize=typeof ResizeObserver!=="undefined"?new ResizeObserver(schedule):null;
  resize?.observe(band);resize?.observe(scroll);
  // Native sticky positioning moves the slot with the scroll compositor.
  // Intersection only affects paint, never position, size or scroll offset.
  const observer=typeof IntersectionObserver!=="undefined"?new IntersectionObserver(([entry])=>{
   el.style.opacity=entry.intersectionRatio>=.99?"1":"0";
  },{root:scroll,threshold:[0,.99,1]}):null;
  if(observer){el.style.opacity="0";observer.observe(el)}
  else el.style.opacity="1";
  measure();
  return()=>{cancelAnimationFrame(frame);resize?.disconnect();observer?.disconnect()};
 },[label,landscape,bodySize]);
 return <div ref={slotRef} style={{position:"sticky",top:0,height:0,width:"100%",visibility:"hidden",overflowAnchor:"none",pointerEvents:"none"}}><span ref={ref} style={{position:"absolute",top:"50%",left:"50%",lineHeight:1.1,transform:"translate(-50%, -50%) rotate("+(landscape?90:-90)+"deg)",whiteSpace:"nowrap",fontSize:"var(--ft-ui-body,14px)",fontWeight:900,letterSpacing:".2px",color,pointerEvents:"none",overflowAnchor:"none"}}>{label}</span></div>;
}
