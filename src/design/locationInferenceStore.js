import {confirmedPlaceRanges} from "./confirmedLearning.js";
import {readAdventureEdits,ADVENTURE_EDITS_EVENT} from "./adventureEdits.js";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {getDays,getNativeDays,ADVENTURE_EVENT} from "./adventureStorage.js";
import {inferLocationStays,fitLocationShape} from "./locationInference.js";
import {getPlaces,readArray,INFERRED_VISITS_KEY,LOCATION_EVENT,STAY_REVIEW_KEY,writeLocations} from "./locationHistory.js";
let running=false,again=false,installed=false;
const cache=new Map();
const travel=registerPlugin("TravelEvidence");
async function motionIntervals(){try{return Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("TravelEvidence")?(await travel.status()).intervals||[]:[]}catch{return []}}
function confirmedEvidence(storage){
 const tasks=readArray(storage,"ft_planner_tasks").filter(t=>t.done&&!t.scrapped&&!t.learnedAutoCompleted),events=readArray(storage,"ft_cal_events").filter(e=>e.plannerStatus==="completed"&&!e.learnedAutoCompleted);
 const ranges=confirmedPlaceRanges({places:getPlaces(storage),reviews:readArray(storage,STAY_REVIEW_KEY),edits:readAdventureEdits(storage)});return [...[...tasks,...events].flatMap(e=>(e.activityEvidence||[]).filter(v=>v.source==="visit"&&v.sourceId&&v.day&&Number.isFinite(v.start)&&Number.isFinite(v.end))),...ranges.map(r=>({...r,sourceId:r.placeId}))];
}
function learnedPlaces(places,days,evidence){
 const byDay=new Map();for(const d of days)byDay.set(d.day,[...(byDay.get(d.day)||[]),...d.points]);
 return places.map(p=>{
  if(p.status!=="recognised"||!Number.isFinite(p.lat)||!Number.isFinite(p.lng))return p;
  const own=evidence.filter(e=>e.sourceId===p.id||(p.aliases||[]).includes(e.sourceId)),other=evidence.filter(e=>!own.includes(e));const fixes=own.flatMap(e=>(byDay.get(e.day)||[]).filter(v=>{const d=new Date(v.t),m=d.getHours()*60+d.getMinutes();return m>=e.start&&m<e.end&&!other.some(o=>o.day===e.day&&m>=o.start&&m<o.end)}));const points=[...new Map(fixes.sort((a,b)=>(Number(b.accuracy)||100)-(Number(a.accuracy)||100)).map(v=>[v.t,v])).values()].sort((a,b)=>a.t-b.t);
  const shape=fitLocationShape(p,points);return shape?{...p,shape}:p;
 });
}
export async function refreshLocationInference(){
 if(running){again=true;return}running=true;
 try{do{again=false;
  const imported=await getDays(),native=await getNativeDays(),places=learnedPlaces(getPlaces(localStorage),[...imported,...native],confirmedEvidence(localStorage)),signature=JSON.stringify(places.map(p=>[p.id,p.name,p.status,p.lat,p.lng,p.radius,p.shape,p.boundary,p.parentId]));
  const motion=await motionIntervals(),manual=readArray(localStorage,STAY_REVIEW_KEY);
  const previous=readArray(localStorage,INFERRED_VISITS_KEY),cutoff=Date.now()-30*86400000;
  const next=previous.filter(v=>v.source==="device-location"&&v.endMs<cutoff),keys=new Set();
  for(const [days,source] of [[imported,"inferred-route"],[native,"device-location"]]){
   for(const d of days){if(!d.points?.length)continue;const key=source+":"+d.day;keys.add(key);
    const from=d.points[0].t,to=d.points.at(-1).t;
    const dayMotion=motion.filter(m=>m.start<to&&m.end>from).map(m=>({...m,start:Math.max(from,m.start),end:Math.min(to,m.end)}));
    const reviews=manual.filter(r=>r.day===d.day).map(r=>{const start=new Date(d.day+"T00:00:00"),end=new Date(start);start.setMinutes(r.start);end.setMinutes(r.end);return {startMs:+start,endMs:+end}});
    // Historical corrections can change intermediate fixes without changing count or endpoints.
    const mark=signature+"|"+JSON.stringify(d.points.map(p=>[p.t,p.lat,p.lng,p.accuracy]))+"|"+JSON.stringify([dayMotion,reviews]);
    let item=cache.get(key);
    if(item?.mark!==mark){item={mark,visits:inferLocationStays(d.points,places,source,{motion:dayMotion,reviews})};cache.set(key,item)}
    // An ongoing stay is reviewable only after a short quiet period; do not
    // repeatedly stage a growing interval while the phone is still there.
    next.push(...item.visits.filter(v=>source!=="device-location"||v.endMs<d.points.at(-1).t||Date.now()-v.endMs>=5*60000));
   }
  }
  for(const k of cache.keys())if(!keys.has(k))cache.delete(k);
  const live=next.filter(v=>v.source==="device-location"),result=next.filter(v=>v.source==="device-location"||!live.some(n=>n.day===v.day&&n.placeId===v.placeId&&Math.min(n.end,v.end)-Math.max(n.start,v.start)>=.8*(v.end-v.start)));
  if(JSON.stringify(previous)!==JSON.stringify(result))writeLocations(INFERRED_VISITS_KEY,result);
 }while(again)}finally{running=false}
}
export function installLocationInference(){
 if(installed||typeof indexedDB==="undefined")return;installed=true;
 const refresh=()=>refreshLocationInference().catch(e=>console.warn("Location inference skipped",e));
 window.addEventListener(ADVENTURE_EVENT,refresh);window.addEventListener(LOCATION_EVENT,refresh);window.addEventListener(ADVENTURE_EDITS_EVENT,refresh);window.addEventListener("focus",refresh);window.addEventListener("ft-travel-settings-changed",refresh);
 setInterval(()=>{if(document.visibilityState!=="hidden")refresh()},60000);refresh();
}
