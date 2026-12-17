import React,{useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {gestureHaptic} from "./haptics.js";
import {designVariables} from "./appearance.js";
const positions={now:1,plan:2,sort:3,whenever:4,shopping:5};
export default function TaskDragHandle({task,categories,palette,onAssign,Icon,Grip}){
 const [drag,setDrag]=useState(null),[picker,setPicker]=useState(false);
 const gesture=useRef(null),suppress=useRef(false),handle=useRef(null),panel=useRef(null);
 const allowed=id=>categories.some(c=>c.id===id);
 const clear=()=>{gesture.current=null;setDrag(null);setPicker(false)};
 const choose=id=>{if(allowed(id)){gestureHaptic("tick");onAssign(id)}clear()};
 const hit=(x,y)=>{for(const el of document.elementsFromPoint(x,y)){
   const id=el.closest("[data-task-drop]")?.dataset.taskDrop||el.closest("[data-task-section]")?.dataset.taskSection;
   if(allowed(id))return id;
  }return null};
 useEffect(()=>{const cancel=()=>{if(gesture.current)suppress.current=true;clear()};const hide=()=>{if(document.hidden)cancel()};window.addEventListener("blur",cancel);document.addEventListener("visibilitychange",hide);return()=>{window.removeEventListener("blur",cancel);document.removeEventListener("visibilitychange",hide)}},[]);
 useEffect(()=>{if(!picker)return;panel.current?.querySelector("button")?.focus();const escape=e=>{if(e.key==="Escape"){clear();handle.current?.focus()}};document.addEventListener("keydown",escape);return()=>document.removeEventListener("keydown",escape)},[picker]);
 const start=e=>{if(e.button!==0||!e.isPrimary||gesture.current)return;e.stopPropagation();suppress.current=false;gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY,active:false,hover:null};e.currentTarget.setPointerCapture(e.pointerId)};
 const move=e=>{const g=gesture.current;if(!g||g.id!==e.pointerId)return;e.stopPropagation();if(!g.active){if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<8)return;g.active=true;suppress.current=true;gestureHaptic("activate")}
  const target=hit(e.clientX,e.clientY);if(target!==g.hover){g.hover=target;if(target)gestureHaptic("tick")}setDrag({x:e.clientX,y:e.clientY,target});
 };
 const end=e=>{const g=gesture.current;if(!g||g.id!==e.pointerId)return;e.stopPropagation();if(g.active){suppress.current=true;const target=hit(e.clientX,e.clientY);if(target)choose(target);else clear()}else clear()};
 const cancel=()=>{if(gesture.current){suppress.current=true;clear()}};
 const theme={...designVariables(palette),"--task-bg":palette.frame,"--task-text":palette.text,"--task-grid":palette.grid,"--task-surface":palette.surface};
 const sorted=[...categories].sort((a,b)=>positions[a.id]-positions[b.id]);
 return <><button ref={handle} type="button" className="ft-task-drag-grip" aria-label={"Drag or choose category for "+task.text} title="Drag to a category, or tap to choose" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={cancel} onLostPointerCapture={cancel} onContextMenu={e=>e.preventDefault()} onClick={()=>{if(suppress.current){suppress.current=false;return}setPicker(v=>!v)}}><Grip size={19} strokeWidth={2.5}/></button>
 {(drag||picker)&&createPortal(<div className={"ft-task-drop-overlay"+(picker?" ft-task-drop-picker":"")} style={theme} onClick={e=>{if(picker&&e.target===e.currentTarget){clear();handle.current?.focus()}}}><div ref={panel} className="ft-task-drop-panel" role={picker?"dialog":undefined} aria-label="Choose task category"><div className="ft-task-drop-heading">{picker?"Move task to":"Drop into a category"}{picker&&<button type="button" onClick={()=>{clear();handle.current?.focus()}} aria-label="Cancel sorting">×</button>}</div><div className="ft-task-drop-grid">{sorted.map(c=><button type="button" key={c.id} data-task-drop={c.id} data-active={drag?.target===c.id||undefined} style={{"--drop-colour":c.color,gridArea:c.id}} onClick={()=>choose(c.id)}><Icon category={c.id} size={25}/><span>{c.label}</span></button>)}</div></div>{drag&&<div className="ft-task-drag-ghost" aria-hidden="true" style={{left:drag.x,top:drag.y}}><Grip size={16}/><span>{task.text}</span></div>}</div>,document.body)}</>;
}
