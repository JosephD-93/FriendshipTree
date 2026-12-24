import {calendarDateKey,weekMinutes} from "./calendarWeek.js";
import {reviewState,needsReview,socialDisplayName} from "./adventurePresentation.js";
import {recordedEvidenceForDay} from "./recognitionEvidence.js";
import {photoTimestamp} from "./calendarPhotoModel.js";
import {sleepBlocks} from "./dailyActivityModel.js";
import {pendingLocationActivities} from "./activityDetection.js";
import {publicJournalItem,matchedWorkoutSuggestions,journalFoodObservations,journalGymObservations,groupJournalEvidence} from "./journalEvidenceFusion.js";
const minute=t=>{const d=new Date(t);return d.getHours()*60+d.getMinutes()};
const overlap=(a,b)=>a.start<b.end&&b.start<a.end;
const label=r=>String(r.name||r.title||"Unidentified");
const key=(kind,id)=>kind+":"+id;
export function dayLimit(day,now=Date.now()){const d=new Date(day+"T00:00:00"),today=calendarDateKey(new Date(now));return !Number.isFinite(+d)||day>today?0:day<today?1440:minute(now)}
const timed=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&b<=1440&&b>a;
const taskDay=t=>t.done?t.completedDay:t.scheduledDay||t.preferred||t.assignedDay;
export function dailyReconstruction({day,records=[],social=[],travel=null,wallet=[],places=[],healthData=null,sleepSegments=[],photos=[],tasks=[],events=[],foodLogs=[],foodDiary=[],exerciseRows=[],now=Date.now()}={}){
 const limit=dayLimit(day,now),entries=[],queue=[],seen=new Set();
 const add=(row)=>{if(seen.has(row.id))return;seen.add(row.id);entries.push(row)};
 const pending=(row)=>{if(!queue.some(r=>r.id===row.id))queue.push(row)};
 const blocks=records.filter(r=>publicJournalItem(r)&&!r.gap&&timed(r.start,r.end)&&r.start<limit);
 for(const r of blocks){
  const conflict=blocks.some(o=>o.id!==r.id&&overlap(o,r));
  const state=conflict?"uncertain":reviewState(r),row={id:key("record",r.id),recordId:r.id,placeId:r.placeId,kind:r.journey?"journey":"location",start:r.start,end:Math.min(r.end,limit),title:label(r),state,detail:conflict?"Overlapping location or journey records":state==="confirmed"?"Explicit correction":state==="inferred"?"Recognised / estimated":"Needs identification"};
  add(row);if(r.end<=limit&&r.finished!==false&&(conflict||needsReview(r)))pending(row);
  if(r.end<=limit&&r.finished!==false&&!conflict&&!r.ambiguous&&!r.reviewOnly&&r.status==="recognised")for(const c of r.suggestions||[]){
   if(c.day!==day||!timed(c.start,c.end)||c.start<r.start||c.end>r.end||c.end>limit)continue;
   const row={id:key("candidate",c.id),recordId:r.id,kind:"suggestion",start:c.start,end:c.end,title:c.template.title,state:"uncertain",detail:"Suggested activity · "+label(r),candidate:c};
   add(row);pending(row);
  }
 }
 for(const t of tasks.filter(t=>publicJournalItem(t)&&taskDay(t)===day)){const a=weekMinutes(t.time),b=a===null?null:a+Number(t.durationMinutes);if(!timed(a,b)||a>=limit)continue;add({id:key("task",t.id),kind:"activity",start:a,end:Math.min(b,limit),title:t.text,state:t.done?"confirmed":"planned",detail:t.done?"Completed task":"Planned task"})}
 for(const e of events.filter(e=>publicJournalItem(e)&&e.date===day&&e.plannerStatus!=="scrapped")){const a=weekMinutes(e.startTime),b=weekMinutes(e.endTime);if(!timed(a,b)||a>=limit)continue;add({id:key("event",e.id),kind:"activity",start:a,end:Math.min(b,limit),title:e.title,state:e.plannerStatus==="completed"?"confirmed":"planned",detail:e.schoolDay?"Work timetable · lesson confirmations retained separately":e.plannerStatus==="completed"?"Completed event":"Planned event"})}
 for(const t of pendingLocationActivities(tasks.filter(publicJournalItem),now).filter(t=>taskDay(t)===day)){const a=weekMinutes(t.time);pending({id:key("task",t.id),targetId:t.id,kind:"pendingTask",start:a,end:a+Number(t.durationMinutes),title:t.text,state:"uncertain",detail:"Detected task · did it happen?"})}
 for(const e of events.filter(e=>publicJournalItem(e)&&e.date===day&&e.locationDetected&&e.plannerStatus==="planned"&&!e.schoolDay)){const a=weekMinutes(e.startTime),b=weekMinutes(e.endTime);if(timed(a,b)&&b<=limit)pending({id:key("event",e.id),targetId:e.id,kind:"pendingEvent",start:a,end:b,title:e.title,state:"uncertain",detail:"Detected event · did it happen?"})}
 for(const r of social){if(!publicJournalItem(r)||!Number.isFinite(r.ts)||r.ts>now||r.start<0||r.start>=1440||calendarDateKey(new Date(r.ts))!==day)continue;const row={id:key("social",r.id),socialId:r.id,kind:"social",start:r.start,end:r.start,title:socialDisplayName(r),state:r.state,detail:(r.source==="historical"?"Imported conversation · ":"")+r.evidenceLabel+(r.possibleDuplicate?" · Possible duplicate":""),social:r};add(row);if(r.state!=="confirmed")pending(row)}
 for(const o of recordedEvidenceForDay(day,travel,wallet,places,now)){add({id:key("source",[o.source,o.startMs,o.endMs,o.label].join(":")),kind:o.source,placeId:o.placeId,start:o.start,end:Math.max(o.start,Math.min(limit,o.end)),title:o.label,state:"observed",detail:"Recorded observation, not a confirmed activity"})}
 for(const w of healthData?.workouts||[]){if(!publicJournalItem(w))continue;const t=+new Date(w.date),a=minute(t),b=a+Number(w.duration);if(!Number.isFinite(t)||t>now||calendarDateKey(new Date(t))!==day||!timed(a,Math.min(1440,b))||a>=limit)continue;add({id:key("workout",w.date+":"+w.type),kind:"health",start:a,end:Math.min(b,limit),title:String(w.type||"Workout").replaceAll("_"," "),state:"observed",detail:"Health workout record"})}
 for(const s of sleepBlocks({sleepSegments},day)){const start=+new Date(s.bedtime),end=+new Date(s.waketime);if(!Number.isFinite(start)||!Number.isFinite(end)||end>now)continue;const a=calendarDateKey(new Date(start))===day?minute(start):0,b=minute(end);if(!timed(a,b))continue;add({id:s.id,kind:"health",start:a,end:b,title:s.kind==="sleep"?"Recorded sleep":"Recorded nap",state:"observed",detail:Math.round(s.mins)+" min measured · "+(a===0&&calendarDateKey(new Date(start))!==day?"Started previous day":"Health sleep record")})}
 for(const [i,p] of photos.entries()){if(!publicJournalItem(p))continue;const d=photoTimestamp(p);if(!d||+d>now||calendarDateKey(d)!==day)continue;const capture=!!(p.captureDate||p.takenAt||p.dateTaken),a=minute(+d);add({id:key("photo",p.key||p.id||i),kind:"photo",captureVerified:capture&&!p.journalTimeSource,start:a,end:a,title:"Journal photo",state:"observed",detail:capture?"Capture timestamp":"Journal date only; time may be approximate"})}
 for(const row of journalFoodObservations(day,foodLogs,foodDiary,limit))add(row);
 for(const row of journalGymObservations(day,exerciseRows,now,limit))add(row);
 for(const row of matchedWorkoutSuggestions({day,events,workouts:healthData?.workouts||[],now}))pending(row);
 const union=[];for(const r of blocks.slice().sort((a,b)=>a.start-b.start)){const a=r.start,b=Math.min(r.end,limit),last=union.at(-1);if(last&&a<=last.end)last.end=Math.max(last.end,b);else union.push({start:a,end:b})}
 const covered=union.reduce((n,r)=>n+r.end-r.start,0);
 return {groups:groupJournalEvidence(entries),entries:entries.sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id)),queue:queue.sort((a,b)=>Number(a.kind!=="location"&&a.kind!=="journey")-Number(b.kind!=="location"&&b.kind!=="journey")||a.start-b.start||a.id.localeCompare(b.id)),covered,uncovered:Math.max(0,limit-covered),limit};
}
