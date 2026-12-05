import React,{useEffect,useState} from "react";
import {LocationManagerButton,useLocationHistory} from "./LocationManager.jsx";
import {readTemplates} from "./eventTemplates.js";
import {TEMPLATE_EVENT} from "./taskRoutines.js";
import {visitRule} from "./activityDetection.js";
import {isLocationRecorderAvailable,startLocationRecorder,stopLocationRecorder,recorderRunning,collectLocationVisits} from "./locationRecorder.js";
const getTemplates=()=>{try{return readTemplates(localStorage)}catch{return []}};
export default function ActivityDetection({tasks,setTasks,palette}){
 const [templates,setTemplates]=useState(getTemplates),[status,setStatus]=useState(""),[running,setRunning]=useState(false),[busy,setBusy]=useState(false);
 const available=isLocationRecorderAvailable();
 useEffect(()=>{const refresh=()=>setTemplates(getTemplates());window.addEventListener(TEMPLATE_EVENT,refresh);return()=>window.removeEventListener(TEMPLATE_EVENT,refresh)},[]);
 useEffect(()=>{let active=true;const refresh=()=>recorderRunning().then(v=>{if(active)setRunning(!!v)}).catch(e=>{if(active)setStatus(e.message)});refresh();const timer=setInterval(refresh,3000);collectLocationVisits().catch(e=>{if(active)setStatus(e.message)});return()=>{active=false;clearInterval(timer)}},[]);
 const {places}=useLocationHistory();
 const linked=templates.filter(t=>t.kind==="task"&&places.some(p=>p.status==="recognised"&&visitRule(p).enabled&&(p.id===t.detection?.placeId||(p.aliases||[]).includes(t.detection?.placeId))));
 const pending=tasks.filter(t=>t.locationDetected&&!t.done&&!t.scrapped);
 const btn={background:palette.surface,color:palette.text,border:"1px solid "+palette.grid,borderRadius:7,padding:"7px 9px"},label={fontSize:12,color:palette.muted};
 const toggle=async()=>{setBusy(true);setStatus("");try{if(running)await stopLocationRecorder();else await startLocationRecorder();setRunning(!!(await recorderRunning()));}catch(e){setStatus(e.message||String(e))}finally{setBusy(false)}};
 return <section style={{color:palette.text,display:"grid",gap:10}}>
 <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}><strong style={{flex:1}}>Location recording</strong><button type="button" style={btn} disabled={!available||busy} onClick={toggle}>{running?"Stop recording":"Start recording"}</button></div>
 <small style={label}>{!available?"Requires the updated Android app.":running?"Recording in the background while the Android notification is active.":"Off. Enable on the phone you carry with you."} Detected tasks are placed on the original day's timeline, unconfirmed.</small>
 <small style={label}>{linked.length} linked task templates · {pending.length} detected activities awaiting confirmation</small>
 <small style={label}>Tap the corner tick on a calendar activity to confirm it, or tap its body to edit the name, date or times. Set visit duration and review historical activities in the location manager.</small>
 <LocationManagerButton palette={palette} tasks={tasks} setTasks={setTasks}/>
 {status&&<p role="status" style={label}>{status}</p>}</section>;
}
