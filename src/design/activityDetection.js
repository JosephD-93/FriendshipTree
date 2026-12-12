import {conditionalVisitRange,automaticallyStageLocation} from "./locationConditions.js";
import {calendarDateKey,weekMinutes,weekTime} from "./calendarWeek.js";
import {newTask,completeTask,tasksForDay,isLocationActivity} from "./taskOrganiser.js";
import {changeScheduledTask} from "./taskRoutines.js";
import {changeEvent} from "./dailyActivityModel.js";
import {importVisits,VISITS_KEY,detectedVisits,matchPlace,unionVisits,clumpLocationVisits,locationVisitDetails,normaliseLocationVisits} from "./locationHistory.js";
export {VISITS_KEY};
export const DISMISSED_KEY="ft_activity_dismissed_v1";
const norm=s=>String(s||"").toLowerCase().replace(/[_-]/g," ").replace(/\s+/g," ").trim();
const matches=(text,words)=>String(words||"").split(",").map(norm).filter(Boolean).some(w=>(" "+norm(text)+" ").includes(" "+w+" "));
const overlap=(a,b)=>Math.min(a.end,b.end)>Math.max(a.start,b.start);
const same=(t,c)=>t.templateId===c.template.id||norm(t.text)===norm(c.template.title);
function range(start,end){const a=new Date(start),b=new Date(end);if(!Number.isFinite(a.getTime())||!Number.isFinite(b.getTime())||b<=a||calendarDateKey(a)!==calendarDateKey(b))return null;const s=a.getHours()*60+a.getMinutes(),e=b.getHours()*60+b.getMinutes();return e>s?{day:calendarDateKey(a),start:s,end:e}:null;}
export const importTimelineVisits=importVisits;
// Location activity removal is a task/template operation, never a GPS operation.
// Keep scrapped occurrences as tombstones so repeated detection cannot recreate them.
const occurrenceKey=(day,start)=>day+"T"+weekTime(start);
export function locationTaskIdentity(task){
 const evidence=task?.activityEvidence?.find(e=>e.source==="visit");
 const day=evidence?.day||task?.scheduledDay||task?.completedDay||task?.assignedDay;
 const start=Number.isFinite(evidence?.start)?evidence.start:weekMinutes(task?.time);
 return evidence?.sourceId&&task?.templateId&&day&&start!==null&&Number.isFinite(start)?{templateId:task.templateId,placeId:evidence.sourceId,key:occurrenceKey(day,start)}:null;
}
export function removeLocationTaskOccurrences(tasks,selected,scope="one"){
 const identity=locationTaskIdentity(selected);
 return tasks.map(t=>{
  if(t.scrapped)return t;
  if(t.id===selected.id)return {...t,scrapped:true};
  if(!identity||scope==="one")return t;
  const other=locationTaskIdentity(t);
  if(!other||other.templateId!==identity.templateId||other.placeId!==identity.placeId)return t;
  const matches=scope==="all"||scope==="past"&&other.key<=identity.key||scope==="future"&&other.key>=identity.key;
  return matches?{...t,scrapped:true}:t;
 });
}
export function suppressLocationTaskOccurrences(templates,selected,scope){
 const identity=locationTaskIdentity(selected);
 if(!identity||!["all","past","future"].includes(scope))return templates;
 const range={placeId:identity.placeId,...(scope==="past"?{through:identity.key}:scope==="future"?{from:identity.key}:{})};
 return templates.map(t=>t.id===identity.templateId?{...t,locationRemovalRanges:[...(t.locationRemovalRanges||[]),range]}:t);
}
export function locationOccurrenceSuppressed(template,placeId,day,start){
 const key=occurrenceKey(day,start);
 return (template.locationRemovalRanges||[]).some(r=>r.placeId===placeId&&(!r.from||key>=r.from)&&(!r.through||key<=r.through));
}

export function detectActivities({templates=[],events=[],workouts=[],visits=[],places=[],tasks=[],dismissed=[],day,now=Date.now()}){const candidates=[];for(const t of templates.filter(t=>t.kind==="task"&&t.detection)){const rules=t.detection;const add=(source,r,sourceId,label)=>{if(!r||r.day!==day||new Date(r.day+"T"+weekTime(r.end)+":00").getTime()>now)return;const c={id:[t.id,source,sourceId,r.day,r.start,r.end].join(":"),template:t,source,sourceId,label,...r};if(!dismissed.includes(c.id)&&!(source==="visit"&&(locationOccurrenceSuppressed(t,sourceId,r.day,r.start)||tasks.some(task=>task.scrapped&&taskMatchesVisit(task,c)))))candidates.push(c)};
for(const e of events){if(!matches([e.summary||e.title,e.location,e.notes].join(" "),rules.calendarKeywords))continue;const r=e.start?.dateTime&&e.end?.dateTime?range(e.start.dateTime,e.end.dateTime):e.date===day&&weekMinutes(e.startTime)!==null&&weekMinutes(e.endTime)>weekMinutes(e.startTime)?{day,start:weekMinutes(e.startTime),end:weekMinutes(e.endTime)}:null;add("calendar",r,e.id||e.title,e.summary||e.title);}
for(const w of workouts){if(!matches(w.type,rules.workoutKeywords)||!(w.duration>0))continue;const s=new Date(w.date);add("workout",range(s,new Date(s.getTime()+w.duration*60000)),"workout:"+w.date+":"+w.type,w.type);}
const linked=places.find(p=>(p.aliases||[p.id]).includes(rules.placeId)||p.id===rules.placeId);if(linked?.status!=="hidden"&&visitRule(linked).enabled)for(const v of detectedVisits(visits.filter(v=>v.day===day&&v.end<1440),places))if(rules.placeId&&v.placeId===(linked?.status==="recognised"?linked.id:rules.placeId))add("visit",v,v.placeId,v.label);}
const rank={workout:3,visit:2,calendar:1},out=[];for(const c of candidates.sort((a,b)=>rank[b.source]-rank[a.source])){if(tasks.some(t=>!t.scrapped&&t.done&&t.completedDay===day&&same(t,c)&&(t.activityEvidence?.some(e=>e.id===c.id)||weekMinutes(t.time)!==null&&overlap(c,{start:weekMinutes(t.time),end:weekMinutes(t.time)+(Number(t.durationMinutes)||30)}))))continue;const evidence={id:c.id,source:c.source,sourceId:c.sourceId,label:c.label};const existing=out.find(o=>o.template.id===c.template.id&&overlap(o,c));if(existing){existing.evidence.push(evidence);continue;}out.push({...c,evidence:[evidence]});}return out.sort((a,b)=>a.start-b.start);}
export function confirmDetectedTask(tasks,c){if(tasks.some(t=>t.activityEvidence?.some(e=>c.evidence.some(x=>x.id===e.id))&&(t.done||t.scrapped)))return tasks;const plans=tasks.filter(t=>!t.done&&!t.scrapped&&same(t,c)&&(t.scheduledDay||t.preferred||t.assignedDay)===c.day&&weekMinutes(t.time)!==null&&overlap(c,{start:weekMinutes(t.time),end:weekMinutes(t.time)+(Number(t.durationMinutes)||30)}));const evidenceMatch=tasks.find(t=>!t.done&&!t.scrapped&&t.activityEvidence?.some(e=>c.evidence.some(x=>x.id===e.id)));const old=evidenceMatch||(plans.length===1?plans[0]:null);const base=old||{...newTask(c.template.title,"plan",c.day,"detected:"+c.id),templateId:c.template.id,dimensionId:c.template.dimensionId,preferred:c.day,color:c.template.color};const next={...completeTask(base,c.day),...(c.template.routineId?{routineId:c.template.routineId,routineOccurrence:c.day}:{}),text:c.editedTitle||base.text,time:weekTime(c.start),scheduledDay:c.day,durationMinutes:c.end-c.start,plannedDurationMinutes:old?.durationMinutes??c.template.durationMinutes??null,plannedTime:old?.time??null,completedAt:new Date(c.day+"T"+weekTime(c.end)+":00").toISOString(),activityEvidence:c.evidence,...(c.source==="visit"||c.evidence.some(e=>e.source==="visit")?{locationDetected:true}:{})};return old?tasks.map(t=>t.id===old.id?next:t):[next,...tasks];}
export function awaitingSchedule(tasks,day,today){return tasksForDay(tasks,day,today).filter(t=>!t.done&&!t.scrapped&&!t.time&&t.category!=="shopping"&&Number(t.durationMinutes)>0);}

// A duration rule belongs to a recognised place and is used for live and historical visits.
export function visitRule(place){const raw=place?.taskDetection||{};const min=Math.max(1,Math.min(1439,Math.round(Number(raw.minMinutes)||10)));const max=raw.maxMinutes==null||raw.maxMinutes===""?null:Math.max(min,Math.min(1440,Math.round(Number(raw.maxMinutes)||min)));return {minMinutes:min,maxMinutes:max,enabled:raw.enabled!==false};}
function linkedPlace(t,places){return places.find(p=>p.status==="recognised"&&(p.id===t.detection?.placeId||(p.aliases||[]).includes(t.detection?.placeId)));}
function taskMatchesVisit(t,c){return t.activityEvidence?.some(e=>e.id===c.id||e.source==="visit"&&e.sourceId===c.sourceId&&e.day===c.day&&Math.min(e.end,c.end)>Math.max(e.start,c.start)&&t.templateId===c.template.id);}
export function locationSuggestions({templates=[],visits=[],places=[],tasks=[],events=[],dismissed=[],now=Date.now(),historical=false,from="",to=""}){
 const buckets=new Map(),observed=normaliseLocationVisits(visits.filter(v=>(historical||v.source==="device-location")&&(!from||v.day>=from)&&(!to||v.day<=to)),places,true);
 for(const v of observed){if(v.hidden)continue;const p=matchPlace(v,places);if(!p)continue;if(!buckets.has(p.id))buckets.set(p.id,[]);buckets.get(p.id).push({...v,placeId:p.id,label:p.name});}
 const out=[];
 for(const t of templates.filter(t=>t.kind==="task"||t.kind==="event"&&t.locationTriggered)){
  const p=linkedPlace(t,places),rule=visitRule(p);if(!p||!rule.enabled)continue;
  for(const v of clumpLocationVisits(buckets.get(p.id)||[],observed)){
   const conditions=t.detection?.conditions,range=conditionalVisitRange(v,conditions);if(!range)continue;
   const start=range.start,end=Math.min(range.end,1439),duration=end-start;
   if(locationOccurrenceSuppressed(t,p.id,v.day,start))continue;
   if(!historical&&t.locationCreatedAt&&new Date(v.day+"T"+weekTime(end)+":00").getTime()<Date.parse(t.locationCreatedAt))continue;
   if(duration<=0||!conditions&&(duration<rule.minMinutes||rule.maxMinutes!==null&&duration>rule.maxMinutes)||new Date(v.day+"T"+weekTime(end)+":00").getTime()>now)continue;
   const c={id:[t.id,"visit",p.id,v.day,start,end].join(":"),template:t,source:"visit",sourceId:p.id,label:p.name,day:v.day,start,end};
   c.evidence=[{id:c.id,source:"visit",sourceId:p.id,label:p.name,day:c.day,start:c.start,end:c.end,visitDetails:locationVisitDetails(v)}];
   if(dismissed.includes(c.id)||(t.kind==="event"?events.some(event=>eventMatchesVisit(event,c)):tasks.some(task=>taskMatchesVisit(task,c)||!task.scrapped&&task.done&&task.completedDay===c.day&&same(task,c)&&weekMinutes(task.time)!==null&&overlap(c,{start:weekMinutes(task.time),end:weekMinutes(task.time)+(Number(task.durationMinutes)||30)}))))continue;
   out.push(c);
  }
 }
 return out.sort((a,b)=>b.day.localeCompare(a.day)||a.start-b.start);
}
export const liveLocationSuggestions=input=>locationSuggestions({...input,templates:(input.templates||[]).filter(automaticallyStageLocation)});
export function stageDetectedTask(tasks,c){
 if(c.template.kind==="event")return tasks;
 if(tasks.some(t=>taskMatchesVisit(t,c)||t.id==="detected:"+c.id))return tasks;
 const plans=tasks.filter(t=>!t.done&&!t.scrapped&&!t.activityEvidence?.length&&same(t,c)&&(t.scheduledDay||t.preferred||t.assignedDay)===c.day&&weekMinutes(t.time)!==null&&overlap(c,{start:weekMinutes(t.time),end:weekMinutes(t.time)+(Number(t.durationMinutes)||30)}));
 const old=plans.length===1?plans[0]:null;
 const base=old||{...newTask(c.template.title,"plan",c.day,"detected:"+c.id),templateId:c.template.id,dimensionId:c.template.dimensionId,color:c.template.color,preferred:c.day,notes:c.template.notes||""};
 const next={...base,...(c.template.routineId?{routineId:c.template.routineId,routineOccurrence:c.day}:{}),text:c.editedTitle||base.text,scheduledDay:c.day,time:weekTime(c.start),durationMinutes:c.end-c.start,plannedTime:old?.time??null,plannedDurationMinutes:old?.durationMinutes??c.template.durationMinutes??null,activityEvidence:c.evidence,locationDetected:true};
 return old?tasks.map(t=>t.id===old.id?next:t):[next,...tasks];
}
export function stageLiveLocationTasks(tasks,input){return liveLocationSuggestions({...input,tasks}).reduce(stageDetectedTask,tasks);}
export function editLocationSuggestion(c,title,start,end){const a=weekMinutes(start),b=weekMinutes(end);if(!title.trim()||a===null||b===null||b<=a)throw Error("Enter a task name and an end time after the start.");return {...c,editedTitle:title.trim(),start:a,end:b};}

export function pendingLocationActivities(tasks,now=Date.now()){
 return tasks.filter(t=>{
  if(!isLocationActivity(t)||t.done||t.scrapped)return false;
  const day=t.scheduledDay||t.preferred||t.assignedDay,start=weekMinutes(t.time),duration=Number(t.durationMinutes);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day||"")||start===null||!Number.isFinite(duration)||duration<=0||start+duration>1440)return false;
  const end=new Date(day+"T00:00:00");end.setMinutes(start+duration);return Number.isFinite(+end)&&+end<=now;
 });
}
export function groupPendingLocationActivities(tasks,templates=[],now=Date.now()){
 const groups=new Map();
 for(const t of pendingLocationActivities(tasks,now)){
  const key=t.templateId?"template:"+t.templateId:"name:"+norm(t.text);
  if(!groups.has(key))groups.set(key,{key,title:templates.find(x=>x.id===t.templateId)?.title||t.text,tasks:[]});
  groups.get(key).tasks.push(t);
 }
 return [...groups.values()].map(g=>({...g,tasks:g.tasks.sort((a,b)=>(b.scheduledDay||b.preferred||b.assignedDay).localeCompare(a.scheduledDay||a.preferred||a.assignedDay)||a.time.localeCompare(b.time))})).sort((a,b)=>a.title.localeCompare(b.title));
}
export function confirmPendingLocationActivities(tasks,ids,now=Date.now()){
 const selected=new Set(ids),eligible=new Set(pendingLocationActivities(tasks,now).filter(t=>selected.has(t.id)).map(t=>t.id));
 if(!eligible.size)return tasks;
 return tasks.map(t=>eligible.has(t.id)?changeScheduledTask(t,e=>changeEvent(e,"confirm"),calendarDateKey(new Date(now))):t);
}

function eventMatchesVisit(event,c){return event.id==="detected-event:"+c.id||event.activityEvidence?.some(e=>e.id===c.id||event.templateId===c.template.id&&e.source==="visit"&&e.sourceId===c.sourceId&&e.day===c.day&&Math.min(e.end,c.end)>Math.max(e.start,c.start));}
export function stageDetectedEvent(events,c,confirmed=false){
 if(c.template.kind!=="event")return events;
 const existing=events.find(e=>eventMatchesVisit(e,c));
 if(existing){if(c.manualAdjustment&&existing.plannerStatus!=="scrapped"){const next=changeEvent(existing,"move",{date:c.day,startTime:weekTime(c.start),endTime:weekTime(c.end),title:c.editedTitle||existing.title});return events.map(e=>e===existing?{...next,plannerStatus:existing.plannerStatus,activityEvidence:c.evidence}:e)}if(confirmed&&existing.plannerStatus!=="completed"&&existing.plannerStatus!=="scrapped")return events.map(e=>e===existing?changeEvent(e,"confirm"):e);return events}
 const planned=events.filter(e=>e.plannerStatus!=="scrapped"&&!e.activityEvidence?.length&&e.date===c.day&&(e.templateId===c.template.id||norm(e.title)===norm(c.template.title))&&weekMinutes(e.startTime)!==null&&weekMinutes(e.endTime)!==null&&overlap(c,{start:weekMinutes(e.startTime),end:weekMinutes(e.endTime)}));
 const old=planned.length===1?planned[0]:null;
 const next={...old,id:old?.id||"detected-event:"+c.id,templateId:c.template.id,title:c.editedTitle||old?.title||c.template.title,date:c.day,startTime:weekTime(c.start),endTime:weekTime(c.end),location:c.label,notes:old?.notes||c.template.notes||"",dimensionId:c.template.dimensionId,color:c.template.color,peopleIds:old?.peopleIds||[],locationDetected:true,activityEvidence:c.evidence,plannerStatus:confirmed||old?.plannerStatus==="completed"?"completed":"planned"};
 return old?events.map(e=>e===old?next:e):[...events,next];
}
export function stageLiveLocationEvents(events,input){return liveLocationSuggestions({...input,events,templates:(input.templates||[]).filter(t=>t.kind==="event"&&t.locationTriggered)}).reduce((all,c)=>stageDetectedEvent(all,c),events);}
