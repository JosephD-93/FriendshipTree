import React,{useState} from "react";
import {createPortal} from "react-dom";
import {X} from "lucide-react";
import {weekDates,weekTime} from "./calendarWeek.js";
import {photoLanes,photoMinute,sortedPhotos} from "./calendarPhotoModel.js";
import {displayPhoto} from "../services/photoThumbnails.js";
import "./CalendarPhotoView.css";
const thumb=p=>p.displayThumbnail||displayPhoto(p.dataUrl);
export default function CalendarPhotoView({day,photos,palette,mode="daily",condensed=false,onDay}){
 const [selected,setSelected]=useState(null);const theme={"--cp-bg":palette.frame,"--cp-surface":palette.surface,"--cp-text":palette.text,"--cp-muted":palette.muted,"--cp-grid":palette.grid,"--cp-accent":palette.accent};
 const tile=(p,style={})=><button key={p.key} className="ft-cal-photo-tile" type="button" style={style} onClick={()=>setSelected(p)} aria-label={"Open photo at "+weekTime(photoMinute(p))}><img src={thumb(p)} alt="" loading="lazy" decoding="async"/><small>{weekTime(photoMinute(p))}</small></button>;
 const list=(items)=> <div className="ft-cal-photo-list">{sortedPhotos(items).map(p=>tile(p))}{!items.length&&<small>No photos for this day.</small>}</div>;
 const days=mode==="weekly"?weekDates(day):[day];
 return <section className={"ft-cal-photo-view ft-cal-photo-"+mode} style={theme} aria-label="Photo calendar">
 {mode==="weekly"?<div className="ft-cal-photo-week">{days.map(d=><section key={d}><button type="button" className="ft-cal-photo-day-label" onClick={()=>onDay?.(d)}>{new Date(d+"T12:00:00").toLocaleDateString("en-GB",{weekday:"short",day:"numeric"})}</button>{list(photos[d]||[])}</section>)}</div>:<><header>{new Date(day+"T12:00:00").toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"})}</header>{condensed||mode==="timeline"?list(photos[day]||[]):(()=>{const lanes=photoLanes(photos[day]||[]);const height=Math.max(24*52,...lanes.map(c=>c.minute/60*52+104));const laneCount=Math.max(1,...lanes.map(c=>c.lane+1));return <div className="ft-cal-photo-axis"><div className="ft-cal-photo-hours" style={{height}}>{Array.from({length:25},(_,i)=><span key={i} style={{top:i*52}}>{i}</span>)}</div><div className="ft-cal-photo-scroll"><div className="ft-cal-photo-track" style={{height,minWidth:laneCount*112}}>{Array.from({length:25},(_,i)=><i key={i} style={{top:i*52}}/>)}{lanes.map(({photo,minute,lane})=>tile(photo,{position:"absolute",top:minute/60*52,left:lane*112+3,width:104,height:104}))}</div></div></div>})()}</>}
 {selected&&createPortal(<div className="ft-cal-photo-overlay" role="dialog" aria-modal="true" aria-label="Calendar photo" style={theme} onClick={()=>setSelected(null)}><button type="button" aria-label="Close photo" onClick={()=>setSelected(null)}><X/></button><img src={selected.dataUrl} alt="Journal photo" onClick={e=>e.stopPropagation()}/><span>{weekTime(photoMinute(selected))}</span></div>,document.body)}
 </section>
}

export function CalendarPhotoTile({photo,style={},className=""}){
 const [open,setOpen]=useState(false);const stamp=weekTime(photoMinute(photo));
 return <><button type="button" className={"ft-cal-photo-tile "+className} style={style} aria-label={"Open photo at "+stamp} onClick={e=>{e.stopPropagation();setOpen(true)}}><img src={thumb(photo)} alt="" loading="lazy" decoding="async"/><small>{stamp}</small></button>{open&&createPortal(<div className="ft-cal-photo-overlay" role="dialog" aria-modal="true" aria-label="Calendar photo" onClick={e=>{e.stopPropagation();setOpen(false)}}><button type="button" aria-label="Close photo" onClick={()=>setOpen(false)}><X/></button><img src={photo.dataUrl} alt="Journal photo" onClick={e=>e.stopPropagation()}/><span>{stamp}</span></div>,document.body)}</>
}
export function CalendarPhotoRail({photos=[],cut=0,scale=52/60,height,size=104,style={}}){
 const lanes=photoLanes(photos),count=Math.max(1,...lanes.map(c=>c.lane+1)),trackHeight=Math.max(height||0,...lanes.map(c=>(c.minute-cut)*scale+size));
 return <div className="ft-cal-photo-rail" style={{...style,height:trackHeight}}><div style={{position:"relative",height:trackHeight,minWidth:count*(size+6)}}>{lanes.map(({photo,minute,lane})=><CalendarPhotoTile key={photo.key} photo={photo} style={{position:"absolute",top:(minute-cut)*scale,left:lane*(size+6)+3,width:size,height:size}}/>)}</div></div>
}
export function CalendarPhotoStrip({photos=[]}){return <div className="ft-cal-photo-strip">{sortedPhotos(photos).map(photo=><CalendarPhotoTile key={photo.key} photo={photo}/>)}</div>}
