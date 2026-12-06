import React,{useState} from "react";
import {onColour,contrastRatio} from "./appearance.js";
import "./LocationActivityCreator.css";
export const locationActivityTheme=p=>({"--lac-bg":p.frame,"--lac-field":p.surface,"--lac-text":contrastRatio(p.text,p.surface)>=4.5?p.text:onColour(p.surface),"--lac-muted":contrastRatio(p.muted,p.frame)>=4.5?p.muted:onColour(p.frame),"--lac-border":p.grid,"--lac-accent":p.accent,"--lac-on-accent":onColour(p.accent),colorScheme:contrastRatio("#FFFFFF",p.surface)>contrastRatio("#101820",p.surface)?"dark":"light"});
import {defaultLocationConditions,validateLocationConditions} from "./locationConditions.js";
import {readTemplates,saveTemplates} from "./eventTemplates.js";
import {saveLocationActivity,makeLocationActivity} from "./locationActivityCreator.js";
import {TEMPLATE_EVENT} from "./taskRoutines.js";
import {lifeSections} from "./lifeSections.js";
import {visitRule} from "./activityDetection.js";
import {getPlaces,writeLocations,PLACES_KEY} from "./locationHistory.js";
export default function LocationActivityCreator({place,palette,onCreated}){
 const [open,setOpen]=useState(false),[kind,setKind]=useState("task"),[title,setTitle]=useState(place.name||""),[duration,setDuration]=useState(Math.max(1,Math.min(1439,Math.round(place.stats?.average||30)))),[count,setCount]=useState(3),[section,setSection]=useState(place.dimensionId||""),[min,setMin]=useState(visitRule(place).minMinutes),[max,setMax]=useState(visitRule(place).maxMinutes??""),[error,setError]=useState(""),[conditions,setConditions]=useState(defaultLocationConditions),[revision,setRevision]=useState(0);
 const linked=(()=>{try{return readTemplates(localStorage)}catch{return []}})().filter(t=>t.detection?.placeId===place.id||(place.aliases||[]).includes(t.detection?.placeId));
 const changeConditions=(id,value)=>{try{const next=validateLocationConditions(value);saveTemplates(localStorage,readTemplates(localStorage).map(t=>t.id===id?{...t,locationCreatedAt:new Date().toISOString(),detection:{...t.detection,conditions:next}}:t));window.dispatchEvent(new Event(TEMPLATE_EVENT));setRevision(v=>v+1);setError("Activity rule updated.")}catch(e){setError(e.message)}};
 const save=()=>{try{
 if(!title.trim())throw Error("Enter an activity name.");
 if(!Number.isInteger(Number(min))||Number(min)<1||Number(min)>1439||max!==""&&(!Number.isInteger(Number(max))||Number(max)<Number(min)||Number(max)>1440))throw Error("Enter a valid visit duration range.");
 const id="template_location_"+(globalThis.crypto?.randomUUID?.()||Date.now()+"_"+Math.random().toString(36).slice(2));
 const all=getPlaces(localStorage),current=all.find(p=>p.id===place.id);
 if(current?.status!=="recognised")throw Error("Save the recognised place first.");
 const updated={...current,taskDetection:{...current.taskDetection,enabled:true}};
 const form={kind,title,durationMinutes:Number(duration),count,dimensionId:section||null,color:kind==="event"?palette.work:palette.routine,conditions:{...conditions,minMinutes:Number(min),maxMinutes:max===""?null:Number(max)}};
 makeLocationActivity(form,updated,id);
 const result=saveLocationActivity(localStorage,form,updated,id);
 writeLocations(PLACES_KEY,all.map(p=>p.id===updated.id?updated:p));
 window.dispatchEvent(new Event(TEMPLATE_EVENT));onCreated?.(result,updated);setOpen(false);setError("Created and linked "+result.template.title+".");
 }catch(e){setError(e.message||"Could not create activity")}};
 return <div className="ft-location-edit ft-location-activity-creator" style={locationActivityTheme(palette)}><button type="button" className="ft-lac-toggle" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?"Cancel creation":"+ Create task, routine or event"}</button>{open&&<><div className="ft-lac-field"><span>Activity type</span><div className="ft-lac-types" role="group" aria-label="Activity type">{["task","routine","event"].map(type=><button type="button" key={type} aria-pressed={kind===type} onClick={()=>setKind(type)}>{type[0].toUpperCase()+type.slice(1)}</button>)}</div></div><label>Activity name<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Gym"/></label><label>Life section<select value={section} onChange={e=>setSection(e.target.value)}><option value="">Unassigned</option>{lifeSections.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label><label>Usual duration (minutes)<input type="number" min="1" max="1439" value={duration} onChange={e=>setDuration(e.target.value)}/></label>{kind==="routine"&&<label>Target visits per week<input type="number" min="1" max="30" value={count} onChange={e=>setCount(e.target.value)}/></label>}<div className="ft-lac-visit-grid"><label>Minimum visit (min)<input type="number" min="1" max="1439" value={min} onChange={e=>setMin(e.target.value)}/></label><label>Maximum visit (min)<input type="number" min="1" max="1440" value={max} placeholder="No limit" onChange={e=>setMax(e.target.value)}/></label></div><small>These duration limits apply only to this activity, not the whole location.</small><LocationConditionFields value={conditions} onChange={setConditions} showDuration={false}/><button type="button" className="ft-lac-save" onClick={save}>Create and link {kind}</button></>}{linked.length>0&&<details key={revision}><summary>Existing activity rules ({linked.length})</summary>{linked.map(t=><ExistingRule key={t.id} template={t} place={place} onSave={changeConditions}/>)}</details>}{error&&<small role="status">{error}</small>}</div>
}

function LocationConditionFields({value,onChange,showDuration=true}){
 const update=patch=>onChange({...value,...patch}),days=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
 return <div className="ft-lac-conditions"><strong>IF at this location…</strong>
 <label>Days of the week</label><div className="ft-lac-weekdays" role="group" aria-label="Days of the week">{[1,2,3,4,5,6,0].map(d=><button key={d} type="button" aria-pressed={value.weekdays.includes(d)} onClick={()=>update({weekdays:value.weekdays.includes(d)?value.weekdays.filter(x=>x!==d):[...value.weekdays,d]})}>{days[d]}</button>)}</div><small>{value.weekdays.length?"Only selected days":"Every day (none selected)"}</small>
 <div className="ft-lac-visit-grid"><label>From time<input type="time" value={value.startTime} onChange={e=>update({startTime:e.target.value})}/></label><label>Until time<input type="time" value={value.endTime} onChange={e=>update({endTime:e.target.value})}/></label></div>
 <div className="ft-lac-visit-grid"><label>From date (optional)<input type="date" value={value.fromDate} onChange={e=>update({fromDate:e.target.value})}/></label><label>Until date (optional)<input type="date" value={value.toDate} onChange={e=>update({toDate:e.target.value})}/></label></div>
 {showDuration&&<div className="ft-lac-visit-grid"><label>Minimum minutes<input type="number" min="1" max="1440" value={value.minMinutes} onChange={e=>update({minMinutes:e.target.value})}/></label><label>Maximum minutes<input type="number" min="1" max="1440" value={value.maxMinutes??""} placeholder="No limit" onChange={e=>update({maxMinutes:e.target.value})}/></label></div>}
 <strong>THEN</strong><label>Activity handling<select value={value.mode} onChange={e=>update({mode:e.target.value})}><option value="suggest">Suggest only — add manually</option><option value="automatic">Add automatically — awaiting confirmation</option><option value="off">Disabled — location only</option></select></label><small>All selected conditions must match. Only the time inside the selected window becomes the activity. Leave times or dates blank for no restriction.</small></div>
}
function ExistingRule({template,place,onSave}){
 const [value,setValue]=useState(()=>template.detection?.conditions||{...defaultLocationConditions(),...visitRule(place),mode:"automatic"});
 return <div className="ft-lac-existing-rule"><strong>{template.title}</strong><LocationConditionFields value={value} onChange={setValue}/><button type="button" onClick={()=>onSave(template.id,value)}>Save rule</button></div>
}
