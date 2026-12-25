import React,{useLayoutEffect,useRef} from "react";
import {categoryLabelStickyTop} from "./stackCategoryLabelModel.js";
export default function ReconstructionStickyLabel({children,rotated=false}){
 const slotRef=useRef(null),contentRef=useRef(null);
 useLayoutEffect(()=>{
  const slot=slotRef.current,content=contentRef.current,bar=slot?.parentElement,scroll=bar?.closest(".ft-recon-scroll");
  if(!slot||!content||!bar||!scroll)return;
  let frame=0;
  const measure=()=>{
   if(rotated)content.style.maxWidth=Math.max(0,Math.min(130,bar.clientHeight-4))+"px";
   const extent=Math.min(bar.clientHeight,Math.max(1,(rotated?content.offsetWidth:content.offsetHeight)+4));
   slot.style.height=extent+"px";
   slot.style.top=categoryLabelStickyTop(scroll.clientHeight,extent)+"px";
  };
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure)};
  const resize=typeof ResizeObserver!=="undefined"?new ResizeObserver(schedule):null;
  resize?.observe(bar);resize?.observe(scroll);resize?.observe(content);
  measure();
  return()=>{cancelAnimationFrame(frame);resize?.disconnect()};
 },[rotated,children]);
 return <span ref={slotRef} className="ft-recon-sticky-slot" data-rotated={rotated}><span ref={contentRef} className="ft-recon-sticky-content">{children}</span></span>;
}
