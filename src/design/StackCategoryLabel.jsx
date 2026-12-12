import React,{useLayoutEffect,useRef} from "react";
export function categoryLabelCenter(height,extent,visibleStart,visibleEnd){
 const half=Math.min(height,extent)/2,center=height/2;
 const low=Math.max(half,visibleStart+half),high=Math.min(height-half,visibleEnd-half);
 return low<=high?Math.max(low,Math.min(center,high)):Math.max(half,Math.min(height-half,(visibleStart+visibleEnd)/2));
}
export default function StackCategoryLabel({label,color,landscape=false}){
 const ref=useRef(null);
 useLayoutEffect(()=>{
  const el=ref.current,band=el?.parentElement,scroll=band?.closest(".ft-stacked-scroll");
  if(!el||!band||!scroll)return;
  let frame=0;
  const update=()=>{
   const b=band.getBoundingClientRect(),v=scroll.getBoundingClientRect();
   const extent=el.offsetWidth+12;
   // The rotated phone layout scrolls along screen X, while the rail's
   // local length remains its height. Clip to the real visible rail.
   const start=Math.max(0,landscape?v.left-b.left:v.top-b.top);
   const end=Math.min(band.clientHeight,landscape?v.right-b.left:v.bottom-b.top);
   el.style.visibility=end-start>=extent?"visible":"hidden";
   el.style.top=categoryLabelCenter(band.clientHeight,extent,start,end)+"px";
  };
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(update)};
  const resize=typeof ResizeObserver!=="undefined"?new ResizeObserver(schedule):null;
  resize?.observe(band);resize?.observe(scroll);resize?.observe(el);
  scroll.addEventListener("scroll",schedule,{passive:true});window.addEventListener("resize",schedule);
  update();
  return()=>{cancelAnimationFrame(frame);resize?.disconnect();scroll.removeEventListener("scroll",schedule);window.removeEventListener("resize",schedule)};
 },[label,landscape]);
 return <span ref={ref} style={{position:"absolute",visibility:"hidden",top:"50%",left:"50%",lineHeight:1.15,transform:"translate(-50%, -50%) rotate("+(landscape?90:-90)+"deg)",whiteSpace:"nowrap",fontSize:"var(--ft-ui-body,14px)",fontWeight:800,letterSpacing:".3px",color,pointerEvents:"none"}}>{label}</span>;
}
