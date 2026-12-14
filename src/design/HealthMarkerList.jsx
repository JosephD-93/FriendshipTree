import {gestureHaptic} from "./haptics.js";
import React,{useEffect,useRef,useState} from "react";
import {GripVertical,Star,ArrowDownAZ} from "lucide-react";
import {markerPrefs,orderedMarkers,toggleMarker,moveMarker,resetMarkerOrder} from "./healthMarkerPreferences.js";
import "./HealthMarkerList.css";
export default function HealthMarkerList({items,preferences,onChange,renderMarker,renderEvidence,aligned=false,category="",disabled=false,emptyText="No measured markers yet."}){
 const [only,setOnly]=useState(false),[preview,setPreview]=useState(null),[notice,setNotice]=useState("");
 const root=useRef(null),drag=useRef(null),animation=useRef(null),current=useRef(null);
 const pref=markerPrefs(preview||preferences),favourites=new Set(pref.favourites),all=orderedMarkers(items,pref),visible=all.filter(r=>(!category||r.category===category)&&(!only||favourites.has(r.id)));
 const domRows=drag.current?orderedMarkers(items,drag.current.base).filter(r=>(!category||r.category===category)&&(!only||favourites.has(r.id))):visible;
 current.current={items,visible,preferences,disabled,onChange};
 const stopScroll=()=>{if(animation.current!=null)cancelAnimationFrame(animation.current);animation.current=null};
 useEffect(()=>()=>{stopScroll();drag.current=null},[]);
 const cancel=()=>{stopScroll();drag.current=null;setPreview(null)};
 const scrollHost=el=>{for(let p=el?.parentElement;p;p=p.parentElement){const s=getComputedStyle(p);if(/auto|scroll/.test(s.overflowY)&&p.scrollHeight>p.clientHeight+1)return p}return document.scrollingElement};
 const moveAt=y=>{
  const d=drag.current;if(!d||!root.current)return;
  const elements=[...root.current.querySelectorAll("[data-marker-row]")];
  const candidates=elements.filter(e=>e.getAttribute("data-marker-row")!==d.id);
  let target=null;for(const el of candidates){const rect=el.getBoundingClientRect();if(y>=rect.top&&y<=rect.bottom){target=el.getAttribute("data-marker-row");break}}
  if(target&&target!==d.target){gestureHaptic("tick");d.target=target;const next=moveMarker(d.base,current.current.items,d.visible,d.id,target);d.next=next;setPreview(next)}
 };
 const tick=()=>{
  const d=drag.current;if(!d){animation.current=null;return}
  const host=d.host,rect=host===document.scrollingElement?{top:0,bottom:window.innerHeight}:host?.getBoundingClientRect();
  if(rect&&host){const top=Math.max(0,rect.top),bottom=Math.min(window.innerHeight,rect.bottom),edge=45;let amount=0;if(d.y<top+edge)amount=-Math.min(16,Math.max(3,(top+edge-d.y)/3));else if(d.y>bottom-edge)amount=Math.min(16,Math.max(3,(d.y-bottom+edge)/3));if(amount){host.scrollTop+=amount;moveAt(d.y)}}
  animation.current=requestAnimationFrame(tick);
 };
 const start=(e,id)=>{
  if(disabled||e.button!==0||drag.current||visible.length<2)return;
  e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);
  drag.current={id,pointer:e.pointerId,base:markerPrefs(preferences),visible:visible.map(r=>r.id),target:null,next:null,y:e.clientY,host:scrollHost(root.current)};
  setPreview(markerPrefs(preferences));animation.current=requestAnimationFrame(tick);
 };
 const moving=e=>{if(drag.current?.pointer!==e.pointerId)return;e.preventDefault();drag.current.y=e.clientY;moveAt(e.clientY)};
 const finish=e=>{const d=drag.current;if(!d||d.pointer!==e.pointerId)return;const next=d.next;cancel();if(next&&!disabled){onChange(next);setNotice("Marker order updated")}};
 const keyboard=(e,id)=>{if(disabled||!["ArrowUp","ArrowDown"].includes(e.key))return;e.preventDefault();const index=visible.findIndex(r=>r.id===id),target=visible[index+(e.key==="ArrowUp"?-1:1)];if(target){onChange(moveMarker(preferences,items,visible.map(r=>r.id),id,target.id));setNotice("Marker order updated")}};
 return <div className="ft-health-markers" data-aligned={aligned?"true":undefined} ref={root}>
 <div className="ft-marker-toolbar"><button type="button" aria-pressed={!only} onClick={()=>{cancel();setOnly(false)}}>All measured ({all.filter(r=>!category||r.category===category).length})</button><button type="button" aria-pressed={only} onClick={()=>{cancel();setOnly(true)}}><Star size={15} fill={only?"currentColor":"none"}/> Favourites ({all.filter(r=>(!category||r.category===category)&&favourites.has(r.id)).length})</button><button type="button" disabled={disabled||!pref.order.length} title="Restore alphabetical order" aria-label="Restore alphabetical order" onClick={()=>{cancel();onChange(resetMarkerOrder(preferences));setNotice("Alphabetical order restored")}}><ArrowDownAZ size={18}/></button></div>
 <small>Star a marker to track it. Hold the six dots and drag, or use the up and down arrow keys on a focused handle.</small>
 {aligned&&visible.length>0&&<div className="ft-marker-column-head"><span/><div className="ft-aligned-marker-reading"><span>Marker</span><span>Reading</span><span>Trend</span><span>Reference range</span></div><span/><span/></div>}
 {!visible.length&&<small>{only?"No favourites yet. Star a measured marker in All measured.":emptyText}</small>}
 {domRows.map(r=><div key={r.id} style={{order:visible.findIndex(x=>x.id===r.id)+1}} data-marker-row={r.id} className="ft-marker-row" data-dragging={drag.current?.id===r.id?"true":undefined}>
 <button type="button" className="ft-marker-handle" aria-label={"Reorder "+r.label} title="Hold and drag; arrow keys move up or down" disabled={disabled||visible.length<2} onPointerDown={e=>start(e,r.id)} onPointerMove={moving} onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={e=>{if(drag.current?.pointer===e.pointerId)cancel()}} onKeyDown={e=>keyboard(e,r.id)}><GripVertical size={19}/></button>
 <div className="ft-marker-content">{renderMarker(r)}</div>
 <button type="button" className="ft-marker-star" aria-label={(favourites.has(r.id)?"Unfavourite ":"Favourite ")+r.label} aria-pressed={favourites.has(r.id)} disabled={disabled} onClick={()=>{onChange(toggleMarker(preferences,r.id));setNotice(favourites.has(r.id)?"Removed from favourites":"Added to favourites")}}><Star size={17} fill={favourites.has(r.id)?"currentColor":"none"}/></button>
 {aligned&&<div className="ft-marker-info">{renderEvidence?.(r)}</div>}
 </div>)}
 <span className="ft-marker-sr" role="status">{notice}</span>
 </div>;
}
