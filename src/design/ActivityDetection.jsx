import React,{useEffect,useState} from "react";
import {LocationManagerButton,useLocationHistory} from "./LocationManager.jsx";
import {readTemplates,durationLabel} from "./eventTemplates.js";
import {TEMPLATE_EVENT} from "./taskRoutines.js";
import {weekTime,weekMinutes} from "./calendarWeek.js";
import {confirmDetectedTask,awaitingSchedule} from "./activityDetection.js";
import {locationSuggestions,readLocationReviews,saveLocationReview} from "./locationTaskSuggestions.js";
const read=key=>{try{const x=JSON.parse(localStorage.getItem(key));return Array.isArray(x)?x:[]}catch{return []}};
const getTemplates=()=>{try{return readTemplates(localStorage)}catch{return []}};
const sourceName={calendar:"Calendar plan",workout:"Health Connect workout",visit:"Google Maps visit"};
export default function ActivityDetection({day,today,events,healthData,tasks,setTasks,palette,expanded=false}){
 const [templates,setTemplates]=useState(getTemplates),[reviews,setReviews]=useState(()=>readLocationReviews(localStorage)),[status,setStatus]=useState(""),[times,setTimes]=useState({});
 useEffect(()=>{const refresh=()=>setTemplates(getTemplates());window.addEventListener(TEMPLATE_EVENT,refresh);return()=>window.removeEventListener(TEMPLATE_EVENT,refresh)},[]);
 const {visits,places}=useLocationHistory();const suggestions=locationSuggestions({templates,visits,places,tasks,reviews,day}),pending=awaitingSchedule(tasks,day,today);
 const review=(id,decision)=>{try{setReviews(saveLocationReview(localStorage,id,decision));return true}catch(e){setStatus(e.message||"Storage unavailable");return false}};
 const confirm=c=>{const start=weekMinutes(times[c.id+":start"]??weekTime(c.start)),end=weekMinutes(times[c.id+":end"]??weekTime(c.end));if(start===null||end===null||end<=start){setStatus("Choose valid start and end times.");return}if(!review(c.id,"confirmed"))return;setTasks(p=>confirmDetectedTask(p,{...c,start,end}));};
 const btn={background:palette.surface,color:palette.text,border:"1px solid "+palette.grid,borderRadius:7,padding:"7px 9px"},label={fontSize:12,color:palette.muted};

 return <section style={{background:palette.frame,color:palette.text,border:"1px solid "+palette.grid,borderRadius:10,padding:10,display:"grid",gap:10}}>
 {pending.length>0&&<details><summary>Awaiting scheduling ({pending.length}) · {durationLabel(pending.reduce((n,t)=>n+Number(t.durationMinutes),0))}</summary>{pending.map(t=><div key={t.id} style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap",marginTop:8}}><span style={{flex:1}}>{t.text} · {durationLabel(t.durationMinutes)}</span><input type="time" aria-label={"Start time for "+t.text} style={btn} value={times[t.id]||""} onChange={e=>setTimes(p=>({...p,[t.id]:e.target.value}))}/><button type="button" style={btn} disabled={weekMinutes(times[t.id])===null||weekMinutes(times[t.id])+Number(t.durationMinutes)>1439} onClick={()=>setTasks(p=>p.map(x=>x.id===t.id?{...x,time:times[t.id],scheduledDay:day}:x))}>Schedule</button></div>)}</details>}
 <details open={expanded||undefined}><summary>Awaiting confirmation · Location ({suggestions.length})</summary>
 {suggestions.map(c=><div key={c.id} style={{borderBottom:"1px solid "+palette.grid,padding:"10px 0",display:"grid",gap:7}}>
 <strong>Possible {c.template.title}</strong><small style={label}>{c.place.name} · Recognised place · Estimated times (edit before confirming)</small>
 <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}><label>From <input type="time" style={btn} value={times[c.id+":start"]??weekTime(c.start)} onChange={e=>setTimes(p=>({...p,[c.id+":start"]:e.target.value}))}/></label><label>To <input type="time" style={btn} value={times[c.id+":end"]??weekTime(c.end)} onChange={e=>setTimes(p=>({...p,[c.id+":end"]:e.target.value}))}/></label></div>
 <div style={{display:"flex",gap:8}}><button type="button" style={btn} onClick={()=>confirm(c)}>Confirm activity</button><button type="button" style={btn} onClick={()=>review(c.id,"dismissed")}>Dismiss</button></div></div>)}
 {!suggestions.length&&<small style={label}>No location-based suggestions for this day. Link a task template to a recognised place and collect or import visits. Nothing is completed automatically.</small>}
 <LocationManagerButton palette={palette} tasks={tasks} setTasks={setTasks}/>
 {status&&<p role="status" style={label}>{status}</p>}</details></section>;
}
