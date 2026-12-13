import React,{useLayoutEffect,useRef} from "react";
import {categoryLabelCenter,categoryLabelVisible,categoryLabelFontSize} from "./stackCategoryLabelModel.js";
export {categoryLabelCenter} from "./stackCategoryLabelModel.js";
export default function StackCategoryLabel({label,color,landscape=false}){
 const ref=useRef(null);
 useLayoutEffect(()=>{
  const el=ref.current,band=el?.parentElement,scroll=band?.closest(".ft-stacked-scroll");
  if(!el||!band||!scroll)return;
  let frame=0;
  const update=()=>{
   const b=band.getBoundingClientRect(),v=scroll.getBoundingClientRect();
   const body=parseFloat(getComputedStyle(band).getPropertyValue("--ft-ui-body"))||14;
   let size=categoryLabelFontSize(band.clientWidth,body);
   el.style.fontSize=size+"px";
   // Fit long titles to the full rail, not the currently visible sliver.
   // This avoids the font jumping in size as the user scrolls.
   while(size>10&&(el.offsetWidth+12>band.clientHeight||el.offsetHeight+8>band.clientWidth)){
    el.style.fontSize=--size+"px";
   }
   const extent=el.offsetWidth+12;
   // A -90 degree rotation maps the local vertical axis to screen X.
   // Keep the unclipped viewport edges so its centre stays the target.
   const start=landscape?v.left-b.left:v.top-b.top;
   const end=landscape?v.right-b.left:v.bottom-b.top;
   el.style.visibility=categoryLabelVisible(band.clientHeight,extent,start,end)&&el.offsetHeight+8<=band.clientWidth?"visible":"hidden";
   el.style.top=categoryLabelCenter(band.clientHeight,extent,start,end)+"px";
  };
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(update)};
  const resize=typeof ResizeObserver!=="undefined"?new ResizeObserver(schedule):null;
  resize?.observe(band);resize?.observe(scroll);
  scroll.addEventListener("scroll",schedule,{passive:true});window.addEventListener("resize",schedule);
  update();
  return()=>{cancelAnimationFrame(frame);resize?.disconnect();scroll.removeEventListener("scroll",schedule);window.removeEventListener("resize",schedule)};
 },[label,landscape,color]);
 return <span ref={ref} style={{position:"absolute",visibility:"hidden",top:"50%",left:"50%",lineHeight:1.1,transform:"translate(-50%, -50%) rotate("+(landscape?90:-90)+"deg)",whiteSpace:"nowrap",fontSize:"var(--ft-ui-body,14px)",fontWeight:900,letterSpacing:".2px",color,pointerEvents:"none"}}>{label}</span>;
}
