import React,{useState,useEffect} from "react";
import {readReflections} from "./reflectionEngine.js";
import {localReviewDay,DAILY_REVIEW_FIELDS,DAILY_REVIEW_EVENT} from "./dailyReview.js";
import {monthlyReflectionSummary} from "./monthlyReflectionSummary.js";
export default function MonthlyReflectionPanel(){
 const [month,setMonth]=useState(()=>localReviewDay().slice(0,7)),[revision,setRevision]=useState(0);
 useEffect(()=>{const refresh=()=>setRevision(v=>v+1);window.addEventListener(DAILY_REVIEW_EVENT,refresh);window.addEventListener("storage",refresh);return()=>{window.removeEventListener(DAILY_REVIEW_EVENT,refresh);window.removeEventListener("storage",refresh)}},[]);
 const summary=monthlyReflectionSummary(readReflections(localStorage),month);
 const labels=Object.fromEntries(Object.values(DAILY_REVIEW_FIELDS).flat().map(([key,label])=>[key,label]));
 const move=delta=>{const [year,m]=month.split("-").map(Number),date=new Date(Date.UTC(year,m-1+delta,1));setMonth(date.toISOString().slice(0,7))};
 return <details onToggle={e=>{if(e.currentTarget.open)setRevision(v=>v+1)}}><summary>Monthly reflection</summary><div key={revision} style={{display:"grid",gap:9,padding:8}}>
 <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}><button type="button" onClick={()=>move(-1)} aria-label="Previous month">‹</button><strong>{new Date(month+"-01T12:00:00").toLocaleDateString(undefined,{month:"long",year:"numeric"})}</strong><button type="button" onClick={()=>move(1)} aria-label="Next month">›</button><button type="button" onClick={()=>setMonth(localReviewDay().slice(0,7))}>This month</button></div>
 <small>{summary.days} days with reflections · {summary.mornings} morning intentions · {summary.evenings} evening reviews</small>
 {summary.days===0?<p>No reflections recorded this month. Missing entries do not imply anything about how the month went.</p>:<><p>Your words grouped by prompt, without automatic ratings or interpretations.</p>{Object.entries(summary.fields).map(([field,entries])=><details key={field}><summary>{labels[field]||field} ({entries.length})</summary>{entries.map((entry,i)=><p key={entry.day+":"+i}><small>{entry.day}</small> — {entry.text}</p>)}</details>)}</>}
 </div></details>;
}
