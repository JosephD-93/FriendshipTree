import React,{useState} from "react";
import {onColour,contrastRatio} from "./appearance.js";
import "./LocationActivityCreator.css";
export const locationActivityTheme=p=>({"--lac-bg":p.frame,"--lac-field":p.surface,"--lac-text":contrastRatio(p.text,p.surface)>=4.5?p.text:onColour(p.surface),"--lac-muted":contrastRatio(p.muted,p.frame)>=4.5?p.muted:onColour(p.frame),"--lac-border":p.grid,"--lac-accent":p.accent,"--lac-on-accent":onColour(p.accent),colorScheme:contrastRatio("#FFFFFF",p.surface)>contrastRatio("#101820",p.surface)?"dark":"light"});
import {saveLocationActivity,makeLocationActivity} from "./locationActivityCreator.js";
import {TEMPLATE_EVENT} from "./taskRoutines.js";
import {lifeSections} from "./lifeSections.js";
import {visitRule} from "./activityDetection.js";
import {getPlaces,writeLocations,PLACES_KEY} from "./locationHistory.js";
export default function LocationActivityCreator({place,palette,onCreated}){
 const [open,setOpen]=useState(false),[kind,setKind]=useState("task"),[title,setTitle]=useState(place.name||""),[duration,setDuration]=useState(Math.max(1,Math.min(1439,Math.round(place.stats?.average||30)))),[count,setCount]=useState(3),[section,setSection]=useState(place.dimensionId||""),[min,setMin]=useState(visitRule(place).minMinutes),[max,setMax]=useState(visitRule(place).maxMinutes??""),[error,setError]=useState("");
 const save=()=>{try{
 if(!title.trim())throw Error("Enter an activity name.");
 if(!Number.isInteger(Number(min))||Number(min)<1||Number(min)>1439||max!==""&&(!Number.isInteger(Number(max))||Number(max)<Number(min)||Number(max)>1440))throw Error("Enter a valid visit duration range.");
 const id="template_location_"+(globalThis.crypto?.randomUUID?.()||Date.now()+"_"+Math.random().toString(36).slice(2));
 const all=getPlaces(localStorage),current=all.find(p=>p.id===place.id);
 if(current?.status!=="recognised")throw Error("Save the recognised place first.");
 const updated={...current,taskDetection:{enabled:true,minMinutes:Number(min),maxMinutes:max===""?null:Number(max)}};
 const form={kind,title,durationMinutes:Number(duration),count,dimensionId:section||null,color:kind==="event"?palette.work:palette.routine};
 makeLocationActivity(form,updated,id);
 const result=saveLocationActivity(localStorage,form,updated,id);
 writeLocations(PLACES_KEY,all.map(p=>p.id===updated.id?updated:p));
 window.dispatchEvent(new Event(TEMPLATE_EVENT));onCreated?.(result,updated);setOpen(false);setError("Created and linked "+result.template.title+".");
 }catch(e){setError(e.message||"Could not create activity")}};
 return <div className="ft-location-edit ft-location-activity-creator" style={locationActivityTheme(palette)}><button type="button" className="ft-lac-toggle" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?"Cancel creation":"+ Create task, routine or event"}</button>{open&&<><div className="ft-lac-field"><span>Activity type</span><div className="ft-lac-types" role="group" aria-label="Activity type">{["task","routine","event"].map(type=><button type="button" key={type} aria-pressed={kind===type} onClick={()=>setKind(type)}>{type[0].toUpperCase()+type.slice(1)}</button>)}</div></div><label>Activity name<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Gym"/></label><label>Life section<select value={section} onChange={e=>setSection(e.target.value)}><option value="">Unassigned</option>{lifeSections.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label><label>Usual duration (minutes)<input type="number" min="1" max="1439" value={duration} onChange={e=>setDuration(e.target.value)}/></label>{kind==="routine"&&<label>Target visits per week<input type="number" min="1" max="30" value={count} onChange={e=>setCount(e.target.value)}/></label>}<div className="ft-lac-visit-grid"><label>Minimum visit (min)<input type="number" min="1" max="1439" value={min} onChange={e=>setMin(e.target.value)}/></label><label>Maximum visit (min)<input type="number" min="1" max="1440" value={max} placeholder="No limit" onChange={e=>setMax(e.target.value)}/></label></div><small>Visit duration rules apply to this place. Future matches use the actual recorded times, awaiting confirmation. Historical visits can be reviewed separately.</small><button type="button" className="ft-lac-save" onClick={save}>Create and link {kind}</button></>}{error&&<small role="status">{error}</small>}</div>
}
