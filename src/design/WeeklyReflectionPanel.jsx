import React,{useState,useEffect} from "react";
import {readReflections} from "./reflectionEngine.js";
import {localReviewDay,DAILY_REVIEW_FIELDS,DAILY_REVIEW_EVENT} from "./dailyReview.js";
import {weekStart,weeklyReflectionSummary} from "./weeklyReflectionSummary.js";
export default function WeeklyReflectionPanel({selectedDay=null,compact=false}){
 const [day,setDay]=useState(()=>localReviewDay()),[revision,setRevision]=useState(0);
 useEffect(()=>{const refresh=()=>setRevision(v=>v+1);window.addEventListener(DAILY_REVIEW_EVENT,refresh);window.addEventListener("storage",refresh);return()=>{window.removeEventListener(DAILY_REVIEW_EVENT,refresh);window.removeEventListener("storage",refresh)}},[]);
 const summary=weeklyReflectionSummary(readReflections(localStorage),selectedDay||day);
 const labels=Object.fromEntries(Object.values(DAILY_REVIEW_FIELDS).flat().map(([key,label])=>[key,label]));
 const move=delta=>{const date=new Date(weekStart(day)+"T12:00:00Z");date.setUTCDate(date.getUTCDate()+delta*7);setDay(date.toISOString().slice(0,10))};
 return <details onToggle={e=>{if(e.currentTarget.open)setRevision(v=>v+1)}}><summary>{compact?"Reflect on this week":"Weekly reflection"}</summary><div style={{display:"grid",gap:9,padding:8}} key={revision}>
 <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>{!selectedDay&&<button type="button" onClick={()=>move(-1)} aria-label="Previous week">‹</button>}<strong>Week of {summary.start}</strong>{!selectedDay&&<button type="button" onClick={()=>move(1)} aria-label="Next week">›</button>}{!selectedDay&&<button type="button" onClick={()=>setDay(localReviewDay())}>This week</button>}</div>
 <small>{summary.reviewDays} days with reflections · {summary.mornings} morning intentions · {summary.evenings} evening reviews</small>
 {summary.reviewDays===0?<p>No reflections recorded for this week. This is not a measure of how the week went.</p>:<><p>These are your own words, organised by theme. Similar words do not necessarily mean similar experiences.</p>{Object.entries(summary.byField).map(([field,entries])=><details key={field}><summary>{labels[field]||field} ({entries.length})</summary>{entries.map((entry,i)=><p key={entry.day+":"+i}><small>{entry.day}</small> — {entry.text}</p>)}</details>)}</>}
 </div></details>;
}
