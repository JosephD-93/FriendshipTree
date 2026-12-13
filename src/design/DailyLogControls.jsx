import React,{useState} from "react";
import QuickLogDay from "./QuickLogDay.jsx";
import CronometerHistory from "./CronometerHistory.jsx";
import {available,openQuickLog} from "./quickLog.js";
export default function DailyLogControls({day,palette:p}){
 const [error,setError]=useState("");
 const button={background:p.surface,color:p.text,border:"1px solid "+p.grid,borderRadius:8,padding:"8px 12px",fontSize:13};
 const launch=kind=>{setError("");openQuickLog(kind,day).catch(e=>setError(e.message||"Unable to open logger"))};
 return <>{available()&&<div style={{display:"flex",gap:8}}><button type="button" style={button} onClick={()=>launch("meal")}>Log meal</button><button type="button" style={button} onClick={()=>launch("snack")}>Log snack</button></div>}{error&&<small role="alert">{error}</small>}<QuickLogDay day={day} palette={p} foodOnly defaultOpen/><CronometerHistory day={day} palette={p}/><QuickLogDay day={day} palette={p}/></>;
}
