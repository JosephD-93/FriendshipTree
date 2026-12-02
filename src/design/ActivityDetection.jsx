import React,{useEffect,useState} from "react";
import {LocationManagerButton,useLocationHistory} from "./LocationManager.jsx";
import {readTemplates,saveTemplates,durationLabel} from "./eventTemplates.js";
import {TEMPLATE_EVENT} from "./taskRoutines.js";
import {weekTime,weekMinutes} from "./calendarWeek.js";
import {VISITS_KEY,DISMISSED_KEY,importTimelineVisits,detectActivities,confirmDetectedTask,awaitingSchedule} from "./activityDetection.js";
const read=key=>{try{const x=JSON.parse(localStorage.getItem(key));return Array.isArray(x)?x:[]}catch{return []}};
const getTemplates=()=>{try{return readTemplates(localStorage)}catch{return []}};
const sourceName={calendar:"Calendar plan",workout:"Health Connect workout",visit:"Google Maps visit"};
export default function ActivityDetection({day,today,events,healthData,tasks,setTasks,palette}){
 const [templates,setTemplates]=useState(getTemplates),[dismissed,setDismissed]=useState(()=>read(DISMISSED_KEY)),[selected,setSelected]=useState(""),[place,setPlace]=useState(""),[status,setStatus]=useState(""),[busy,setBusy]=useState(false),[times,setTimes]=useState({});
 useEffect(()=>{const refresh=()=>setTemplates(getTemplates());window.addEventListener(TEMPLATE_EVENT,refresh);return()=>window.removeEventListener(TEMPLATE_EVENT,refresh)},[]);
 const {visits,places}=useLocationHistory();const suggestions=detectActivities({templates,events,workouts:healthData?.workouts||[],visits,places,tasks,dismissed,day}),pending=awaitingSchedule(tasks,day,today);
 const persist=(key,value,set)=>{try{localStorage.setItem(key,JSON.stringify(value));set(value);return true}catch(e){setStatus(e.message||"Storage unavailable");return false}};
 const btn={background:palette.surface,color:palette.text,border:"1px solid "+palette.grid,borderRadius:7,padding:"7px 9px"},label={fontSize:12,color:palette.muted};
 const link=()=>{try{const all=readTemplates(localStorage),next=all.map(t=>t.id===selected?{...t,detection:{...t.detection,placeId:place}}:t);saveTemplates(localStorage,next);setTemplates(next);window.dispatchEvent(new Event(TEMPLATE_EVENT));setStatus("Location rule saved.")}catch(e){setStatus(e.message)}};
 return <section style={{background:palette.frame,color:palette.text,border:"1px solid "+palette.grid,borderRadius:10,padding:10,display:"grid",gap:10}}>
 {pending.length>0&&<details><summary>Awaiting scheduling ({pending.length}) · {durationLabel(pending.reduce((n,t)=>n+Number(t.durationMinutes),0))}</summary>{pending.map(t=><div key={t.id} style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap",marginTop:8}}><span style={{flex:1}}>{t.text} · {durationLabel(t.durationMinutes)}</span><input type="time" aria-label={"Start time for "+t.text} style={btn} value={times[t.id]||""} onChange={e=>setTimes(p=>({...p,[t.id]:e.target.value}))}/><button type="button" style={btn} disabled={weekMinutes(times[t.id])===null||weekMinutes(times[t.id])+Number(t.durationMinutes)>1439} onClick={()=>setTasks(p=>p.map(x=>x.id===t.id?{...x,time:times[t.id],scheduledDay:day}:x))}>Schedule</button></div>)}</details>}
 <details><summary>Activity detection ({suggestions.length})</summary><p style={label}>Matches your templates against connected calendar events, Health Connect workouts and imported Maps visits. Nothing is marked complete until you confirm.</p>
 {suggestions.map(c=><div key={c.id} style={{borderBottom:"1px solid "+palette.grid,padding:"8px 0",display:"grid",gap:5}}><strong>Possible {c.template.title}</strong><span>{weekTime(c.start)}–{weekTime(c.end)} · {durationLabel(c.end-c.start)}</span><small style={label}>{c.evidence.map(e=>sourceName[e.source]+": "+e.label).join(" · ")}</small>{c.source==="calendar"&&<small style={label}>Planned only — confirm only if you attended.</small>}<div style={{display:"flex",gap:6}}><button type="button" style={btn} onClick={()=>setTasks(p=>confirmDetectedTask(p,c))}>Confirm activity</button><button type="button" style={btn} onClick={()=>persist(DISMISSED_KEY,[...new Set([...dismissed,...c.evidence.map(e=>e.id)])],setDismissed)}>Dismiss</button></div></div>)}
 {!suggestions.length&&<small style={label}>No matches for this day. Set keywords in a saved task template, connect Calendar / Health Connect or import Maps visits.</small>}
 <LocationManagerButton palette={palette} tasks={tasks} setTasks={setTasks}/>
 {status&&<p role="status" style={label}>{status}</p>}</details></section>;
}
