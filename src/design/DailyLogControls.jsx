import React,{useState} from "react";
import {createPortal} from "react-dom";
import {Apple,Plus,X} from "lucide-react";
import QuickLogDay from "./QuickLogDay.jsx";
import CronometerHistory from "./CronometerHistory.jsx";
import {available,openQuickLog} from "./quickLog.js";
export default function DailyLogControls({day,palette:p}){
 const [open,setOpen]=useState(null),[error,setError]=useState("");
 const icon={display:"grid",placeItems:"center",width:34,height:34,border:0,background:"transparent",color:p.accent,borderRadius:8,padding:0};
 const button={background:p.surface,color:p.text,border:"1px solid "+p.grid,borderRadius:8,padding:"8px 12px",fontSize:13};
 const launch=kind=>{setError("");openQuickLog(kind,day).catch(e=>setError(e.message||"Unable to open logger"))};
 return <><div style={{display:"flex",justifyContent:"flex-end",alignItems:"center",gap:3,padding:"0 5px"}}><button type="button" style={icon} aria-label="Food log" title="Food log" onClick={()=>{setOpen("food");setError("")}}><Apple size={21}/></button><button type="button" style={icon} aria-label="Quick log" title="Quick log" onClick={()=>{setOpen("quick");setError("")}}><Plus size={23}/></button></div>
 {open&&createPortal(<div className="ft-daily-sleep-overlay" onClick={()=>setOpen(null)}><section role="dialog" aria-modal="true" aria-label={open==="food"?"Food log":"Quick log"} style={{background:p.surface,color:p.text,border:"1px solid "+p.grid,borderRadius:12,width:"min(100%,460px)",maxHeight:"85dvh",overflowY:"auto",boxSizing:"border-box",padding:10,display:"grid",gap:8}} onClick={e=>e.stopPropagation()}><header style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}><strong>{open==="food"?"Food log":"Quick log"}</strong><button type="button" style={icon} aria-label="Close log" onClick={()=>setOpen(null)}><X size={20}/></button></header>
 {open==="food"?<>{available()&&<div style={{display:"flex",gap:8}}><button style={button} onClick={()=>launch("meal")}>Log meal</button><button style={button} onClick={()=>launch("snack")}>Log snack</button></div>}{error&&<small role="alert">{error}</small>}<QuickLogDay day={day} palette={p} foodOnly defaultOpen/><CronometerHistory day={day} palette={p}/></>:<QuickLogDay day={day} palette={p} defaultOpen/>}
 </section></div>,document.body)}</>;
}
