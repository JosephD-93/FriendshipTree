import React,{useEffect,useState} from "react";
import {createPortal} from "react-dom";
import {MapPin,Route,X,Eye,EyeOff} from "lucide-react";
const KEY="ft_daily_travel_evidence_rail_local_v1",EVENT="ft-travel-evidence-rail";
const read=()=>{try{return localStorage.getItem(KEY)==="on"}catch{return false}};
export function setTravelEvidenceRail(on){try{localStorage.setItem(KEY,on?"on":"off");window.dispatchEvent(new Event(EVENT))}catch{}}
export function useTravelEvidenceRail(){const [on,setOn]=useState(read);useEffect(()=>{const refresh=()=>setOn(read());window.addEventListener(EVENT,refresh);window.addEventListener("storage",refresh);return()=>{window.removeEventListener(EVENT,refresh);window.removeEventListener("storage",refresh)}},[]);return on;}
export function TravelEvidenceRail({palette:p,height,at,recorded,inferred,gps,onOpen}){
 const rows=[...recorded,...inferred];const marks=[];let last=-Infinity;
 for(const m of gps){const y=at(m);if(y<0||y>=height||y-last<9)continue;marks.push({m,y});last=y;}
 return <button type="button" aria-label="Open location evidence" title="Location evidence · tap for readable details" onClick={onOpen} style={{height,width:"100%",position:"relative",background:p.frame,border:"none",borderLeft:"1px solid "+p.grid,padding:0,overflow:"hidden"}}>
 {marks.map(({m,y})=><span key={m} aria-hidden="true" style={{position:"absolute",top:y,left:2,width:3,height:3,borderRadius:"50%",background:p.muted}}/>)}
 {rows.map(v=>{const y=at(v.start),h=at(v.end)-y;return <span key={v.id} aria-hidden="true" style={{position:"absolute",top:y,height:Math.max(2,h),left:v.kind==="stay"?8:15,width:4,borderRadius:3,background:v.inferred?"transparent":p.accent,border:v.inferred?"1px dashed "+p.muted:"none",boxSizing:"border-box"}}/>})}
 </button>;
}
export function TravelEvidenceDialog({palette:p,axis,recorded,inferred,gps,onClose}){
 const show=useTravelEvidenceRail(),[filter,setFilter]=useState("all"),[gpsOpen,setGpsOpen]=useState(false);
 const rows=[...recorded,...inferred].sort((a,b)=>a.start-b.start||a.end-b.end).filter(v=>filter==="all"||v.kind===filter);
 const button={background:p.frame,color:p.text,border:"1px solid "+p.grid,borderRadius:8,padding:"8px",font:"inherit"};
 return createPortal(<div className="ft-daily-actions-overlay" onClick={onClose}><section role="dialog" aria-modal="true" aria-label="Location evidence" className="ft-daily-actions" style={{background:p.surface,color:p.text,border:"1px solid "+p.grid,borderRadius:14,padding:12,maxHeight:"85dvh",overflowY:"auto"}} onClick={e=>e.stopPropagation()}>
 <header className="ft-daily-actions-head"><strong>Location evidence</strong><button style={button} aria-label="Close evidence" onClick={onClose}><X size={18}/></button></header>
 <button style={{...button,display:"flex",gap:8,alignItems:"center"}} aria-pressed={show} onClick={()=>setTravelEvidenceRail(!show)}>{show?<Eye size={17}/>:<EyeOff size={17}/>} {show?"Hide":"Show"} compact timeline strip</button>
 <small style={{color:p.muted}}>Recorded evidence and estimated journeys are separate from planned flights. Hiding this strip does not delete any evidence.</small>
 <div style={{display:"flex",flexWrap:"wrap",gap:4}}>{[["all","All"],["stay","Stays"],["journey","Journeys"]].map(([id,label])=><button key={id} style={{...button,borderColor:filter===id?p.accent:p.grid}} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}</div>
 {rows.length===0&&<small>No matching intervals.</small>}
 {rows.map(v=><article key={v.id} style={{display:"grid",gap:4,border:"1px "+(v.inferred?"dashed":"solid")+" "+p.grid,borderRadius:9,padding:8}}><div style={{display:"flex",alignItems:"center",gap:6}}>{v.kind==="stay"?<MapPin size={16}/>:<Route size={16}/>}<strong style={{overflowWrap:"anywhere"}}>{v.title||"Unknown location"}</strong></div><small style={{color:p.muted}}>{v.inferred?"Estimated":"Recorded"} · {v.startStamp.time}–{v.endStamp.time} · {Math.round(v.end-v.start)} min{v.continuesFrom?" · from previous day":""}{v.continuesTo?" · continues":""}</small></article>)}
 <button style={button} aria-expanded={gpsOpen} onClick={()=>setGpsOpen(!gpsOpen)}>GPS observations · {gps.length} sampled 15-minute bins {gpsOpen?"−":"+"}</button>
 {gpsOpen&&<div style={{display:"flex",flexWrap:"wrap",gap:6}}>{gps.map(m=><span key={m} style={{...button,fontSize:11}}>{axis.stampAt(m).time}</span>)}</div>}
 </section></div>,document.body);
}
