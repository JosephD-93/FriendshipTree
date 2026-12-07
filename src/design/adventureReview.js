import {locationClearance} from "./locationBoundaries.js";
import {dayPlaces} from "./adventureModel.js";
import {locationSuggestions,stageDetectedTask,stageDetectedEvent} from "./activityDetection.js";
import {weekMinutes,weekTime} from "./calendarWeek.js";
import {clumpLocationVisits,locationVisitDetails,normaliseLocationVisits,unionVisits,distanceMetres} from "./locationHistory.js";
const overlaps=(a,b)=>Math.min(a.end,b.end)>Math.max(a.start,b.start);
const completed=(day,end,now)=>{const d=new Date(day+"T00:00:00");d.setMinutes(end);return +d<=now};
export function adventureReview({day,visits=[],places=[],templates=[],tasks=[],events=[],dismissed=[],now=Date.now()}){
 const all=dayPlaces(visits,places,day).filter(v=>Number.isFinite(v.start)&&Number.isFinite(v.end)&&v.end>v.start);
 const observed=normaliseLocationVisits(visits.filter(v=>v.day===day),places,true);
 const stops=clumpLocationVisits(all,observed).map(v=>({...v,id:[v.placeId,day,v.start,v.end].join(":")}));
 const candidates=locationSuggestions({historical:true,from:day,to:day,visits,places,templates,tasks,events,dismissed,now});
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

export function dailyLocationBlocks(input){
 return resolvedAdventureZones(adventureReview(input)).filter(v=>v.finished&&v.status==="recognised"&&!v.ambiguous&&!v.reviewOnly).map(v=>({...v,title:v.name}));
}
export function placeLocationBlocks(blocks,cut=0){
 const groups=[];let current=[],until=-1;
 for(const b of blocks.filter(b=>b.end>cut).sort((a,b)=>a.start-b.start||a.end-b.end)){
  if(current.length&&b.start>=until){groups.push(current);current=[];until=-1}
  current.push(b);until=Math.max(until,b.end);
 }
 if(current.length)groups.push(current);
 return groups.flatMap(group=>{const ends=[],items=group.map(b=>{let lane=ends.findIndex(e=>e<=b.start);if(lane<0)lane=ends.length;ends[lane]=b.end;return {...b,lane}});return items.map(b=>({...b,lanes:ends.length}))});
}

export function adventurePlaceMarkers(stops){
 const byPlace=new Map();
 for(const s of stops){if(!Number.isFinite(s.lat)||!Number.isFinite(s.lng))continue;
  if(!byPlace.has(s.placeId))byPlace.set(s.placeId,[]);byPlace.get(s.placeId).push(s)}
 const markers=[...byPlace.entries()].map(([id,rows])=>{
  const minutes=unionVisits(rows).reduce((sum,v)=>sum+v.end-v.start,0);
  return {...rows[0],id,stopIds:rows.map(v=>v.id),stats:{count:rows.length,minutes}};
 });
 const max=Math.max(1,...markers.map(m=>m.stats.minutes));
 return markers.map(m=>({...m,markerRadius:m.stats.minutes/max>=.65?9:m.stats.minutes/max>=.25?6:3.5})).sort((a,b)=>b.stats.minutes-a.stats.minutes);
}

// Prefer an explicit correction, or a recognised place supported by compatible
// weaker/unknown evidence. Never discard conflicting raw observations.
function chooseAdventurePlace(active){
 const unique=rows=>[...new Set(rows.map(s=>s.placeId))];
 const manual=active.filter(s=>s.manualReview&&s.status==="recognised");
 const manualIds=unique(manual);
 if(manualIds.length===1)return manualIds[0];
 if(manualIds.length>1)return null;
 const known=active.filter(s=>s.status==="recognised"&&!s.reviewOnly);
 const knownIds=unique(known);
 if(!knownIds.length)return null;
 const winner=knownIds.length===1?known.find(s=>s.placeId===knownIds[0]):known.find(s=>knownIds.every(id=>id===s.placeId||s.ancestorIds?.includes(id)));
 if(!winner)return null;
 const other=active.filter(s=>s.placeId!==winner.placeId);
 const compatible=other.every(s=>{
  if(s.status==="recognised")return !!winner.ancestorIds?.includes(s.placeId);
  const d=distanceMetres(winner,s);
  if(!Number.isFinite(d))return s.reviewOnly||!Number.isFinite(s.lat)||!Number.isFinite(s.lng);
  // A nearby unidentified estimate is consistent with indoor drift. A clearly
  // distant reading remains unresolved rather than hiding a possible journey.
  return winner.boundary?locationClearance(s,winner)>=-Math.min(75,(s.meanAccuracy||35)+15):d<=Math.max(75,Math.min(250,(winner.radius||75)+(s.meanAccuracy||35)));
 });
 return compatible?winner.placeId:null;
}
// Display a single chronological zone for each moment, retaining raw alternatives.
export function resolvedAdventureZones(stops){
 const boundaries=[...new Set(stops.flatMap(s=>[s.start,s.end]))].sort((a,b)=>a-b),out=[];
 for(let i=1;i<boundaries.length;i++){
  const start=boundaries[i-1],end=boundaries[i],active=stops.filter(s=>s.start<end&&s.end>start);
  if(!active.length)continue;
  const ids=[...new Set(active.map(s=>s.placeId))].sort(),winner=ids.length===1?ids[0]:chooseAdventurePlace(active),conflict=!winner;
  const key=winner||"conflict:"+ids.join("|"),prev=out.at(-1);
  if(prev&&prev.end===start&&prev.zoneKey===key&&prev.ambiguous===conflict){
   prev.end=end;prev.sources=[...new Map([...prev.sources,...active].map(s=>[s.id,s])).values()];prev.autoResolved=prev.autoResolved||ids.length>1&&!conflict;
  }else out.push({start,end,zoneKey:key,ambiguous:conflict,winner,autoResolved:ids.length>1&&!conflict,sources:active});
 }
 return out.map(zone=>{
  const {start,end,ambiguous,sources,winner,autoResolved}=zone,base=sources.find(s=>s.placeId===winner)||sources[0],chosenSources=sources.filter(s=>s.placeId===winner),fragments=sources.flatMap(s=>(s.fragments||[{start:s.start,end:s.end,placeId:s.placeId,source:s.source}]).map(f=>({...f,placeId:f.placeId||s.placeId,start:Math.max(start,f.start),end:Math.min(end,f.end)})).filter(f=>f.end>f.start));
  const unique=items=>[...new Map(items.map(x=>[x.id,x])).values()];
  const result={...base,start,end,startMs:undefined,endMs:undefined,fragments,ambiguous,autoResolved,finished:sources.every(s=>s.finished),id:[base.day,"zone",zone.zoneKey,start,end].join(":"),suggestions:ambiguous?[]:unique(chosenSources.flatMap(s=>s.suggestions||[])).filter(c=>c.start>=start&&c.end<=end),logged:ambiguous?[]:unique(chosenSources.flatMap(s=>s.logged||[])).filter(r=>overlaps(r,zone)),overlapping:unique(sources.flatMap(s=>s.overlapping||[])).filter(r=>overlaps(r,zone))};
  if(autoResolved)result.alternatives=[...new Map(sources.map(s=>[s.placeId,{id:s.placeId,name:s.name,status:s.status}])).values()];
  if(ambiguous)Object.assign(result,{placeId:zone.zoneKey,name:"Conflicting locations",label:"Conflicting locations",status:"unknown",lat:undefined,lng:undefined,reviewOnly:true,modelInferred:false,alternatives:[...new Map(sources.map(s=>[s.placeId,{id:s.placeId,name:s.name,status:s.status}])).values()]});
  return result;
 });
}
export function adventureTimelineRows(zones,end=1440){
 const rows=[];let cursor=0;
 for(const zone of zones){
  if(zone.start>=end)break;
  if(zone.start>cursor)rows.push({id:"gap:"+cursor+":"+zone.start,start:cursor,end:zone.start,gap:true});
  rows.push(zone);cursor=Math.max(cursor,zone.end);
 }
 if(cursor<end)rows.push({id:"gap:"+cursor+":"+end,start:cursor,end,gap:true});
 return rows;
}
