import {calendarDateKey,weekMinutes} from "./calendarWeek.js";
import {journalWorkoutCards,publicExerciseEvent} from "./workoutJournal.js";
import {dailyFoodEntries,consumptionMinute} from "./dailyFoodEntries.js";
import {photoTimestamp} from "./calendarPhotoModel.js";
export const publicJournalItem=r=>!!r&&!r.private&&!r.isPrivate&&!r.privateActivity&&!r.privateActivityId&&!r.hidden&&!r.camouflaged&&!r.secret&&!r.scrapped&&(!r.visibility||["public","visible","normal"].includes(r.visibility));
const minute=t=>{const d=new Date(t);return d.getHours()*60+d.getMinutes()};
const overlap=(a,b)=>Math.max(0,Math.min(a.end,b.end)-Math.max(a.start,b.start));
const unique=(rows,key)=>[...new Map(rows.map(r=>[key(r),r])).values()];
const complete=(r,now)=>Number.isFinite(r.startMs)&&Number.isFinite(r.endMs)&&r.endMs<=now;
export function matchedWorkoutSuggestions({day,events=[],workouts=[],now=Date.now()}){
 const eligible=events.filter(e=>publicExerciseEvent(e)&&publicJournalItem(e)&&e.date===day&&e.id!=null&&!e.device&&!String(e.id).startsWith("task:"));
 const matched=journalWorkoutCards(day,workouts.filter(publicJournalItem),eligible);
 return [...matched.byEvent].flatMap(([e,w])=>{
  if(e.plannerStatus!=="planned"||e.locationDetected||!complete(w,now))return [];
  const start=weekMinutes(e.startTime),end=weekMinutes(e.endTime);
  if(start===null||end===null||end<=start||new Date(day+"T00:00:00").setMinutes(end)>now)return [];
  const evidence={id:"journal-workout:"+w.id,source:"workout",sourceId:w.id,label:w.title,day,start:w.start,end:w.end};
  return [{id:"workout-confirm:"+e.id+":"+w.id,kind:"workoutEvent",targetId:e.id,start,end,title:e.title,state:"uncertain",detail:"Matching recorded workout · "+w.title+" · "+Math.round((w.endMs-w.startMs)/60000)+" min",evidence}];
 });
}
// Confirmation changes the existing event only. Recompute against the latest
// event list, so a changed event, duplicate match or stale suggestion is a no-op.
export function confirmMatchedWorkoutEvent(events,suggestion,{day,workouts,now=Date.now(),confirmEvent}){
 const current=matchedWorkoutSuggestions({day,events,workouts,now}).find(s=>s.id===suggestion.id&&s.targetId===suggestion.targetId);
 if(!current)return events;
 return events.map(e=>e.id===current.targetId?{...confirmEvent(e),activityEvidence:[...(e.activityEvidence||[]).filter(x=>x.id!==current.evidence.id),current.evidence]}:e);
}
export function journalFoodObservations(day,logs,diary,limit){
 return dailyFoodEntries(day,(diary||[]).filter(publicJournalItem),(logs||[]).filter(publicJournalItem)).flatMap(f=>{
  const start=consumptionMinute(f);if(start===null||start>limit)return [];
  return [{id:"food:"+f.id,kind:"food",start,end:start,title:String(f.description||"Food or drink").slice(0,200),state:"observed",detail:"Logged consumption time"}];
 });
}
export function journalGymObservations(day,rows,now,limit){
 const sessions=new Map(),seen=new Set();
 for(const r of rows||[]){
  if(!publicJournalItem(r)||r.day!==day||!["strength","climb"].includes(r.type)||!r.id||seen.has(r.id)||!Number.isFinite(r.startMs)||r.startMs>now||calendarDateKey(new Date(r.startMs))!==day||!Number.isFinite(Date.parse(r.createdAt))||Date.parse(r.createdAt)>now)continue;
  seen.add(r.id);const start=minute(r.startMs);if(start>limit)continue;
  const key=r.type+":"+r.startMs,old=sessions.get(key)||{id:"manual-exercise:"+key,kind:"exercise",start,end:start,title:r.type==="strength"?"Gym sets logged":"Climbing attempts logged",state:"observed",count:0,names:new Set()};
  old.count++;if(r.type==="strength"&&r.name)old.names.add(r.name);sessions.set(key,old);
 }
 return [...sessions.values()].map(({count,names,...r})=>({...r,detail:count+(r.title==="Gym sets logged"?" completed sets":" attempts")+(names.size?" · "+[...names].slice(0,5).join(", "):"")+" · session start, duration not inferred"}));
}
// Only link evidence when exactly one non-conflicting location/journey contains
// the instant or at least 80% of the recorded interval. Approximate photos
// and unrelated Wi-Fi networks stay independent. Association is not proof.
export function groupJournalEvidence(entries){
 const rows=unique(entries,r=>r.id),anchors=rows.filter(r=>["location","journey"].includes(r.kind)),groups=anchors.map(r=>({id:r.id,primary:r,evidence:[]}));
 const independent=[];
 for(const r of rows){
  if(anchors.includes(r))continue;
  if(r.state==="planned"||r.state==="uncertain"||r.kind==="photo"&&!r.captureVerified){independent.push({id:r.id,primary:r,evidence:[]});continue;}
  const matches=groups.filter(g=>{
   const a=g.primary;if(a.state==="uncertain"||a.state==="unidentified"||anchors.some(o=>o.id!==a.id&&overlap(a,o)>0))return false;
   if(r.kind==="wifi"&&(a.kind!=="location"||!r.placeId||r.placeId!==a.placeId))return false;
   if(["bluetooth","motion","fit"].includes(r.kind)&&a.kind!=="journey")return false;
   if(r.end===r.start)return r.start>=a.start&&r.start<a.end;
   return overlap(a,r)/(r.end-r.start)>=.8;
  });
  if(matches.length===1)matches[0].evidence.push({...r,relationship:r.kind==="wifi"?"Matching linked place":r.kind==="wallet"?"Payment notification during this interval; visit not proven":"Recorded at an overlapping time"});
  else independent.push({id:r.id,primary:r,evidence:[]});
 }
 return [...groups,...independent].sort((a,b)=>a.primary.start-b.primary.start||a.id.localeCompare(b.id));
}
