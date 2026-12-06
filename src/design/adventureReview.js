import {dayPlaces} from "./adventureModel.js";
import {locationSuggestions,stageDetectedTask,stageDetectedEvent} from "./activityDetection.js";
import {weekMinutes,weekTime} from "./calendarWeek.js";
import {clumpLocationVisits,locationVisitDetails,normaliseLocationVisits} from "./locationHistory.js";
const overlaps=(a,b)=>Math.min(a.end,b.end)>Math.max(a.start,b.start);
const completed=(day,end,now)=>{const d=new Date(day+"T00:00:00");d.setMinutes(end);return +d<=now};
export function adventureReview({day,visits=[],places=[],templates=[],tasks=[],events=[],dismissed=[],now=Date.now()}){
 const all=dayPlaces(visits,places,day).filter(v=>Number.isFinite(v.start)&&Number.isFinite(v.end)&&v.end>v.start);
 const observed=normaliseLocationVisits(visits.filter(v=>v.day===day),places,true);
 const stops=clumpLocationVisits(all,observed).map(v=>({...v,id:[v.placeId,day,v.start,v.end].join(":")}));
 const candidates=locationSuggestions({historical:true,from:day,to:day,visits:stops,places,templates,tasks,events,dismissed,now});
 const records=[...tasks.filter(t=>!t.scrapped&&(t.done?t.completedDay:t.scheduledDay||t.preferred||t.assignedDay)===day).map(t=>({id:t.id,title:t.text,start:weekMinutes(t.time),end:weekMinutes(t.time)===null?null:weekMinutes(t.time)+Number(t.durationMinutes||30),confirmed:!!t.done,evidence:t.activityEvidence||[]})),...events.filter(e=>e.date===day&&e.plannerStatus!=="scrapped").map(e=>({id:e.id,title:e.title,start:weekMinutes(e.startTime),end:weekMinutes(e.endTime),confirmed:e.plannerStatus==="completed",evidence:e.activityEvidence||[]}))].filter(r=>r.start!==null&&r.end!==null&&r.end>r.start);
 return stops.map(v=>({...v,finished:completed(day,v.end,now),ambiguous:stops.some(s=>s.id!==v.id&&s.placeId!==v.placeId&&overlaps(s,v)),suggestions:candidates.filter(c=>c.sourceId===v.placeId&&overlaps(c,v)),logged:records.filter(r=>r.evidence.some(e=>e.source==="visit"&&e.sourceId===v.placeId&&e.day===day&&overlaps(e,v))),overlapping:records.filter(r=>overlaps(r,v)&&!r.evidence.some(e=>e.source==="visit"&&e.sourceId===v.placeId&&e.day===day&&overlaps(e,v)))}));
}
export function adventureCandidate(stop,{title,kind,start,end,template,color},now=Date.now()){
 const a=weekMinutes(start),b=weekMinutes(end),name=String(title||"").trim();
 if(!name||!["task","event"].includes(kind)||a===null||b===null||b<=a||a<stop.start||b>stop.end||!completed(stop.day,b,now))throw Error("Choose a name and a completed time range within this visit.");
 const t=template||{id:"adventure:"+kind+":"+stop.placeId+":"+name.toLowerCase(),kind,title:name,color,dimensionId:stop.dimensionId,durationMinutes:b-a};
 const id=[t.id,"visit",stop.placeId,stop.day,a,b].join(":");
 return {id,template:t,editedTitle:name,source:"visit",sourceId:stop.placeId,label:stop.name,day:stop.day,start:a,end:b,evidence:[{id,source:"visit",sourceId:stop.placeId,label:stop.name,day:stop.day,start:a,end:b,visitDetails:locationVisitDetails(stop)}]};
}
export function addAdventureTask(tasks,c){return stageDetectedTask(tasks,c);}
export function addAdventureEvent(events,c){return stageDetectedEvent(events,c);}

export function potentialLocationBlocks(input){
 return adventureReview(input).filter(v=>v.finished&&!v.logged.length).map(v=>({...v,title:v.suggestions.length===1?v.suggestions[0].template.title:v.name}));
}
