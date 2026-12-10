import React,{useEffect,useState} from "react";
import RoutineLearningPanel from "./RoutineLearningPanel.jsx";
import LocationActivityCreator,{locationActivityTheme} from "./LocationActivityCreator.jsx";
import {LocationManagerButton,useLocationHistory} from "./LocationManager.jsx";
import {readTemplates} from "./eventTemplates.js";
import {TEMPLATE_EVENT} from "./taskRoutines.js";
import {visitRule,groupPendingLocationActivities,confirmPendingLocationActivities} from "./activityDetection.js";
import {weekMinutes,weekTime} from "./calendarWeek.js";
import {isLocationRecorderAvailable,startLocationRecorder,stopLocationRecorder,recorderStatus,collectLocationVisits} from "./locationRecorder.js";
const getTemplates=()=>{try{return readTemplates(localStorage)}catch{return []}};
export default function ActivityDetection({day,tasks,setTasks,events=[],setEvents,palette,embedded=false}){
 const [templates,setTemplates]=useState(getTemplates),[status,setStatus]=useState(""),[running,setRunning]=useState(false),[enabled,setEnabled]=useState(false),[permission,setPermission]=useState(null),[busy,setBusy]=useState(false);
 const available=isLocationRecorderAvailable();
 useEffect(()=>{const refresh=()=>setTemplates(getTemplates());window.addEventListener(TEMPLATE_EVENT,refresh);return()=>window.removeEventListener(TEMPLATE_EVENT,refresh)},[]);
 useEffect(()=>{let active=true;const refresh=()=>recorderStatus().then(v=>{if(active){setRunning(!!v.running);setEnabled(!!v.enabled);setPermission(v.permission)}}).catch(e=>{if(active)setStatus(e.message)});refresh();const timer=setInterval(refresh,3000);collectLocationVisits().catch(e=>{if(active)setStatus(e.message)});return()=>{active=false;clearInterval(timer)}},[]);
 const {places}=useLocationHistory();const [placeId,setPlaceId]=useState("");const recognised=places.filter(p=>p.status==="recognised"),chosen=recognised.find(p=>p.id===placeId);
 const linked=templates.filter(t=>(t.kind==="task"||t.locationTriggered)&&places.some(p=>p.status==="recognised"&&visitRule(p).enabled&&(p.id===t.detection?.placeId||(p.aliases||[]).includes(t.detection?.placeId))));
 const groups=groupPendingLocationActivities(tasks,templates);
 const pending=groups.flatMap(g=>g.tasks);
 const [excluded,setExcluded]=useState({});
 const confirmGroup=g=>{const ids=g.tasks.filter(t=>!excluded[t.id]).map(t=>t.id);if(!ids.length||!window.confirm("Confirm "+ids.length+" "+g.title+" activities on their recorded dates?"))return;setTasks(p=>confirmPendingLocationActivities(p,ids));setStatus("Confirmed "+ids.length+" "+g.title+" activities on their original dates.");};
 const btn={background:palette.surface,color:palette.text,border:"1px solid "+palette.grid,borderRadius:7,padding:"7px 9px"},label={fontSize:12,color:palette.muted};
 const toggle=async()=>{setBusy(true);setStatus("");try{if(enabled)await stopLocationRecorder();else await startLocationRecorder();const v=await recorderStatus();setRunning(!!v.running);setEnabled(!!v.enabled);setPermission(v.permission);}catch(e){setStatus(e.message||String(e))}finally{setBusy(false)}};
 return <section style={{color:palette.text,display:"grid",gap:10}}>
 <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}><strong style={{flex:1}}>Location recording</strong><button type="button" style={btn} disabled={!available||busy} onClick={toggle}>{enabled?"Stop recording":"Start recording"}</button></div>
 <small style={label}>{!available?"Requires the updated Android app.":running?"Recording in the background while the Android notification is active.":enabled?permission===false?"Recording enabled · precise location permission required.":"Recording enabled · waiting to resume.":"Off. Enable on the phone you carry with you."} Timestamped GPS samples are kept on this device for up to 30 days and used to estimate stays. Detected tasks are placed on the original day's timeline, unconfirmed.</small>
 <small style={label}>{linked.length} linked activities · {pending.length} detected activities awaiting confirmation</small>
 <small style={label}>Tap the corner tick on a calendar activity to confirm it, or tap its body to edit the name, date or times. Set visit duration and review historical activities in the location manager.</small>
 {groups.length>0&&<section style={{display:"grid",gap:8,borderTop:"1px solid "+palette.grid,paddingTop:8}}><strong>Bulk confirm recorded activities</strong><small style={label}>Review by activity type. Confirming uses the existing calendar dates, edited times and task records.</small>{groups.map(g=>{const selected=g.tasks.filter(t=>!excluded[t.id]);return <details key={g.key} style={{border:"1px solid "+palette.grid,borderRadius:8,padding:8}}><summary>{g.title} · {g.tasks.length} awaiting confirmation</summary><div style={{display:"grid",gap:8,marginTop:8}}><div style={{display:"flex",gap:6,flexWrap:"wrap"}}><button type="button" style={btn} onClick={()=>setExcluded(p=>({...p,...Object.fromEntries(g.tasks.map(t=>[t.id,false]))}))}>Select all</button><button type="button" style={btn} onClick={()=>setExcluded(p=>({...p,...Object.fromEntries(g.tasks.map(t=>[t.id,true]))}))}>Clear selection</button></div><div style={{maxHeight:260,overflowY:"auto",display:"grid",gap:5}}>{g.tasks.map(t=><label key={t.id} style={{display:"flex",alignItems:"center",gap:8}}><input type="checkbox" checked={!excluded[t.id]} onChange={e=>setExcluded(p=>({...p,[t.id]:!e.target.checked}))}/><span>{t.scheduledDay||t.preferred||t.assignedDay} · {t.time}–{weekTime(Math.min(1440,weekMinutes(t.time)+Number(t.durationMinutes)))}{t.text!==g.title?" · "+t.text:""}</span></label>)}</div><button type="button" style={btn} disabled={!selected.length} onClick={()=>confirmGroup(g)}>Confirm selected ({selected.length})</button></div></details>})}</section>}
 {!embedded&&<RoutineLearningPanel day={day} setEvents={setEvents} tasks={tasks} events={events} places={places} templates={templates}/>}
 <div className="ft-location-activity-picker" style={locationActivityTheme(palette)}><strong>Create activity from a location</strong><label>Recognised location<select value={placeId} onChange={e=>setPlaceId(e.target.value)}><option value="">Choose a location</option>{recognised.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>{chosen&&<LocationActivityCreator key={chosen.id} place={chosen} palette={palette}/>}</div>
 {!embedded&&<LocationManagerButton palette={palette} tasks={tasks} setTasks={setTasks} events={events} setEvents={setEvents}/> }
 {status&&<p role="status" style={label}>{status}</p>}</section>;
}
