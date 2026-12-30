import React,{useRef,useState,useEffect} from "react";
import {gestureHaptic} from "./haptics.js";
export const QUICK_ADD_QUERY="ft:quick-add-query",QUICK_ADD_EVENT="ft:quick-add-event";
export const timedQuickAddKinds=["event","task","watch","food","photo","symptom","journal"];
export function snapQuickAddMinute(minute,cut=0){return Math.min(1425,Math.max(Math.ceil(cut/15)*15,Math.round(minute/15)*15))}
export function quickAddTime(minute){return String(Math.floor(minute/60)).padStart(2,"0")+":"+String(minute%60).padStart(2,"0")}
function findTarget(x,y){
 for(const element of document.elementsFromPoint(x,y)){
  const grid=element.closest("[data-ft-quick-add-grid]");
  if(!grid)continue;
  const detail={x,y,target:null};
  grid.dispatchEvent(new CustomEvent(QUICK_ADD_QUERY,{detail}));
  if(detail.target)return {...detail.target,grid};
 }
 return null;
}
export function useCalendarQuickAddDrag(onDrop){
 const gesture=useRef(null),suppress=useRef(false),[drag,setDrag]=useState(null);
 const clear=()=>{const g=gesture.current;if(g)clearTimeout(g.timer);gesture.current=null;setDrag(null)};
 useEffect(()=>{const cancel=()=>{if(document.hidden)clear()};document.addEventListener("visibilitychange",cancel);return()=>{clearTimeout(gesture.current?.timer);document.removeEventListener("visibilitychange",cancel)}},[]);
 const show=(g,x,y)=>{g.x=x;g.y=y;setDrag({kind:g.kind,x,y,target:findTarget(x,y)})};
 const activate=(g,x,y)=>{if(!g.active){g.active=true;suppress.current=true;gestureHaptic("activate")}show(g,x,y)};
 const handlers=kind=>!(timedQuickAddKinds.includes(kind)||kind.startsWith("food-preset:")||kind.startsWith("drink-preset:"))?{onPointerDown:()=>{suppress.current=false}}:{
  onPointerDown:e=>{if(e.button!==0||!e.isPrimary||gesture.current)return;e.stopPropagation();suppress.current=false;const g={kind,id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,active:false};gesture.current=g;e.currentTarget.setPointerCapture(e.pointerId);g.timer=setTimeout(()=>{if(gesture.current===g)activate(g,g.x,g.y)},350)},
  onPointerMove:e=>{const g=gesture.current;if(!g||g.id!==e.pointerId)return;e.stopPropagation();if(g.active||Math.hypot(e.clientX-g.startX,e.clientY-g.startY)>=8){clearTimeout(g.timer);activate(g,e.clientX,e.clientY)}},
  onPointerUp:e=>{const g=gesture.current;if(!g||g.id!==e.pointerId)return;e.stopPropagation();const moved=Math.hypot(e.clientX-g.startX,e.clientY-g.startY)>=8;const target=g.active?findTarget(e.clientX,e.clientY):null;const valid=g.active&&moved&&target;clear();if(valid)onDrop(kind,target);},
  onPointerCancel:()=>{suppress.current=true;clear()},
  onLostPointerCapture:()=>{if(gesture.current){suppress.current=true;clear()}},
  onContextMenu:e=>e.preventDefault()
 };
 const tap=action=>e=>{if(suppress.current){suppress.current=false;e.preventDefault();e.stopPropagation();return}action()};
 return {drag,handlers,tap};
}
