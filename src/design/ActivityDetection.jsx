import React,{useEffect,useState} from "react";
import {LocationManagerButton,useLocationHistory} from "./LocationManager.jsx";
import {readTemplates,durationLabel} from "./eventTemplates.js";
import {TEMPLATE_EVENT} from "./taskRoutines.js";
import {weekTime} from "./calendarWeek.js";
import {DISMISSED_KEY,liveLocationSuggestions,editLocationSuggestion,confirmDetectedTask} from "./activityDetection.js";
import {isLocationRecorderAvailable,startLocationRecorder,stopLocationRecorder,recorderRunning,collectLocationVisits} from "./locationRecorder.js";
const read=key=>{try{const x=JSON.parse(localStorage.getItem(key));return Array.isArray(x)?x:[]}catch{return []}};
const getTemplates=()=>{try{return readTemplates(localStorage)}catch{return []}};
export default function ActivityDetection({tasks,setTasks,palette}){
 const [templates,setTemplates]=useState(getTemplates),[dismissed,setDismissed]=useState(()=>read(DISMISSED_KEY)),[status,setStatus]=useState(""),[running,setRunning]=useState(false),[busy,setBusy]=useState(false),[edits,setEdits]=useState({});
 const available=isLocationRecorderAvailable();
 useEffect(()=>{const refresh=()=>setTemplates(getTemplates());window.addEventListener(TEMPLATE_EVENT,refresh);return()=>window.removeEventListener(TEMPLATE_EVENT,refresh)},[]);
 useEffect(()=>{let active=true;const refresh=()=>recorderRunning().then(v=>{if(active)setRunning(!!v)}).catch(e=>{if(active)setStatus(e.message)});refresh();const timer=setInterval(refresh,3000);collectLocationVisits().catch(e=>{if(active)setStatus(e.message)});return()=>{active=false;clearInterval(timer)}},[]);
 const {visits,places}=useLocationHistory();
 const suggestions=liveLocationSuggestions({templates,visits,places,tasks,dismissed});
 const linked=templates.filter(t=>t.kind==="task"&&places.some(p=>p.status==="recognised"&&(p.id===t.detection?.placeId||(p.aliases||[]).includes(t.detection?.placeId))));
 const btn={background:palette.surface,color:palette.text,border:"1px solid "+palette.grid,borderRadius:7,padding:"7px 9px"},label={fontSize:12,color:palette.muted};
 const toggle=async()=>{setBusy(true);setStatus("");try{if(running)await stopLocationRecorder();else await startLocationRecorder();setRunning(!!(await recorderRunning()));}catch(e){setStatus(e.message||String(e))}finally{setBusy(false)}};
 const dismiss=c=>{try{const next=[...new Set([...read(DISMISSED_KEY),...c.evidence.map(e=>e.id)])];localStorage.setItem(DISMISSED_KEY,JSON.stringify(next));setDismissed(next)}catch(e){setStatus(e.message)}};
 const confirm=c=>{try{const draft=edits[c.id];const next=draft?editLocationSuggestion(c,draft.title,draft.start,draft.end):c;setTasks(p=>confirmDetectedTask(p,next));setStatus("Activity recorded.");}catch(e){setStatus(e.message)}};
 return <section style={{color:palette.text,display:"grid",gap:10}}>
 <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}><strong style={{flex:1}}>Location recording</strong><button type="button" style={btn} disabled={!available||busy} onClick={toggle}>{running?"Stop recording":"Start recording"}</button></div>
 <small style={label}>{!available?"Requires the updated Android app.":running?"Recording in the background while the Android notification is active.":"Off. Enable on the phone you carry with you."} Only recognised places are recorded; visits never complete tasks automatically.</small>
 <small style={label}>{linked.length} linked task templates · minimum stay 10 minutes</small>
 <strong>Awaiting confirmation ({suggestions.length})</strong>
 {!suggestions.length&&<small style={label}>No completed matching visits awaiting review. Link a saved task template to a recognised place in the location manager.</small>}
 {suggestions.map(c=>{const draft=edits[c.id];return <div key={c.id} style={{borderBottom:"1px solid "+palette.grid,padding:"8px 0",display:"grid",gap:6}}><strong>Possible {c.template.title}</strong><span>{c.day} · {c.label}</span><small style={label}>Estimated {weekTime(c.start)}–{weekTime(c.end)} · {durationLabel(c.end-c.start)}</small>{draft&&<><label>Task name <input style={btn} value={draft.title} onChange={e=>setEdits(p=>({...p,[c.id]:{...draft,title:e.target.value}}))}/></label><div style={{display:"flex",gap:6,flexWrap:"wrap"}}><label>Arrival <input style={btn} type="time" value={draft.start} onChange={e=>setEdits(p=>({...p,[c.id]:{...draft,start:e.target.value}}))}/></label><label>Departure <input style={btn} type="time" value={draft.end} onChange={e=>setEdits(p=>({...p,[c.id]:{...draft,end:e.target.value}}))}/></label></div></>}<div style={{display:"flex",gap:6,flexWrap:"wrap"}}><button type="button" style={btn} onClick={()=>confirm(c)}>Confirm{draft?" edit":""}</button><button type="button" style={btn} onClick={()=>setEdits(p=>({...p,[c.id]:draft?null:{title:c.template.title,start:weekTime(c.start),end:weekTime(c.end)}}))}>{draft?"Cancel edit":"Edit"}</button><button type="button" style={btn} onClick={()=>dismiss(c)}>Dismiss</button></div></div>})}
 <LocationManagerButton palette={palette} tasks={tasks} setTasks={setTasks}/>
 {status&&<p role="status" style={label}>{status}</p>}</section>;
}
