import React from "react";
import {weekTime} from "./calendarWeek.js";
export default function LocationEvidenceDetails({evidence=[],palette}){
 const visits=evidence.filter(e=>e.source==="visit");
 if(!visits.length)return null;
 return <details style={{border:"1px solid "+palette.grid,borderRadius:8,padding:8,color:palette.text,fontSize:12}}><summary>Location evidence</summary>{visits.map((e,i)=>{const d=e.visitDetails;return <div key={e.id||i} style={{display:"grid",gap:5,marginTop:8}}><strong>{e.label||"Recorded location"}</strong>{e.day&&<span>{e.day}</span>}{Number.isFinite(d?.visitStart)&&Number.isFinite(d?.visitEnd)?<span>{weekTime(d.visitStart)}–{weekTime(d.visitEnd)} · {d.visitEnd-d.visitStart} min total</span>:Number.isFinite(e.start)&&Number.isFinite(e.end)?<span>{weekTime(e.start)}–{weekTime(e.end)}</span>:null}{d?<><span>Recorded time: {d.recordedMinutes} min</span><span>Estimated gaps: {d.estimatedGapMinutes} min</span><small>Original location records</small>{d.fragments?.map((f,j)=><span key={j}>{weekTime(f.start)}–{weekTime(f.end)} · {f.source==="device-location"?"Device recording":"Imported history"}</span>)}</>:<small>Detailed breakdown was not saved for this older activity.</small>}</div>})}</details>;
}
