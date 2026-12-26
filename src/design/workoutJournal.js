import {projectInterval,minuteOf,explicitInstant} from "./travelEvidenceProjection.js";
import {weekMinutes} from "./calendarWeek.js";
import {swimType} from "./swimmingJournal.js";
import {groupHeart} from "./healthDashboardModel.js";
import {recoveryReadings} from "./assessmentHeartImport.js";
const finite=Number.isFinite,stamp=v=>typeof v==="number"?v:Date.parse(v);
const typeOf=v=>String(v||"").replace(/([a-z])([A-Z])/g,"$1 $2").toLowerCase().replace(/[_-]/g," ").trim();
const groups=[["swim",/\b(swim|swimming|pool swim|open water swimming)\b/],["run",/\b(run|running|jog|jogging)\b/],["cycle",/\b(cycling|cycle|biking|bike ride)\b/],["walk",/\b(walk|walking)\b/],["climb",/\b(climb|climbing|bouldering|rock climb)\b/],["strength",/\b(gym|strength training|weight training|weightlifting|weight lifting|resistance training|weights)\b/],["yoga",/\byoga\b/]];
export function activityType(v){const s=typeOf(v),matches=groups.filter(([,re])=>re.test(s));return matches.length===1?matches[0][0]:null;}
const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
export const publicExerciseEvent=e=>e&&!e.scrapped&&e.plannerStatus!=="scrapped"&&!e.allDay&&!e.schoolDay&&!e.private&&!e.isPrivate&&!e.privateActivity&&!e.privateActivityId&&!e.hidden&&!e.camouflaged&&!e.secret&&(!e.visibility||["public","normal","visible"].includes(e.visibility));
export function journalWorkoutCards(day,records=[],events=[],axis=null){
 const workouts=[],seen=new Set();
 const dayStart=axis?axis.startMs:+new Date(day+"T00:00:00"),next=new Date(dayStart);if(axis)next.setTime(axis.endMs);else next.setDate(next.getDate()+1);
 if(!finite(dayStart))return {cards:[],byEvent:new Map()};
 for(const w of records||[]){if(!publicExerciseEvent(w))continue;const startMs=axis?(explicitInstant(w.date??w.startDate??w.start)??NaN):stamp(w.date??w.startDate??w.start),explicit=axis?(explicitInstant(w.endDate??w.end)??NaN):stamp(w.endDate??w.end),endMs=explicit>startMs?explicit:startMs+Number(w.duration)*60000;if(!finite(startMs)||!finite(endMs)||endMs<=startMs||endMs-startMs>48*3600000||startMs>=+next||endMs<=dayStart)continue;
  const id="workout:"+(w.date??w.startDate??w.start)+":"+w.type;if(seen.has(id))continue;seen.add(id);
  const projected=axis?projectInterval(axis,startMs,endMs):null,d=new Date(Math.max(dayStart,startMs)),end=new Date(Math.min(+next,endMs)),start=projected?minuteOf(projected.startStamp):d.getHours()*60+d.getMinutes(),finish=+end===+next?1440:projected?minuteOf(projected.endStamp):end.getHours()*60+end.getMinutes()+end.getSeconds()/60;
  const name=swimType(w.type)?"Swimming":String(w.type||"Workout").replace(/([a-z])([A-Z])/g,"$1 $2").replaceAll("_"," ").trim();workouts.push({id,kind:"workout",start,end:Math.min(1440,Math.max(start+1,finish)),startMs,endMs,...(projected?{travelElapsed:{start:projected.start,end:projected.end}}:{}),approximateEnd:!(explicit>startMs),title:name,detail:Math.round((endMs-startMs)/60000)+" min · Health Connect",calories:typeof w.calories==="number"&&w.calories>0?w.calories:null,distanceMeters:typeof w.distanceMeters==="number"&&w.distanceMeters>0?w.distanceMeters:null,swimLengths:w.swimLengths,swimRests:w.swimRests,workoutType:activityType(name)});
 }
 const eligible=events.filter(e=>publicExerciseEvent(e)&&(!e.date||e.date===day)&&weekMinutes(e.startTime)!==null&&weekMinutes(e.endTime)!==null&&weekMinutes(e.endTime)>weekMinutes(e.startTime));
 const candidates=new Map(),counts=new Map();
 for(const w of workouts){
  const explicit=eligible.filter(e=>e.activityEvidence?.some(x=>x.sourceId===w.id));
  const possible=explicit.length?explicit:eligible.filter(e=>{
   if(axis?.ambiguous||!w.workoutType||activityType([e.title,e.activityType,e.workoutType].filter(Boolean).join(" "))!==w.workoutType)return false;
   const a=weekMinutes(e.startTime),b=weekMinutes(e.endTime),overlap=Math.max(0,Math.min(w.end,b)-Math.max(w.start,a));return overlap/(b-a)>=.7&&overlap/(w.end-w.start)>=.7;
  });
  if(possible.length!==1)continue;const e=possible[0];candidates.set(w.id,e);counts.set(e,(counts.get(e)||0)+1);
 }
 const byEvent=new Map(),cards=[];for(const w of workouts){const event=candidates.get(w.id);if(event&&counts.get(event)===1)byEvent.set(event,w);else cards.push(w);}
 return {cards,byEvent};
}
// Read only the selected workout and nearby recovery, never substitute daily HR for exercise readings.
export function workoutHeartSummary(samples,w,now=Date.now()){
 if(!w||!finite(w.startMs)||!finite(w.endMs)||w.endMs<=w.startMs)return null;
 const end=Math.min(now,w.endMs+70000);if(end<=w.startMs)return null;
 const data=groupHeart(samples,[],[{start:w.startMs,end:w.endMs}],w.startMs,end);
 const s=data.sessions[0];if(!s)return null;
 // A cached rounded-minute duration cannot establish the exact end needed for recovery.
 const recovery=!w.approximateEnd&&now>=w.endMs+70000?recoveryReadings(samples,w.endMs):null;
 const byTime=new Map();for(const raw of samples||[]){const t=stamp(raw.startDate??raw.start),v=Number(raw.value);if(!finite(t)||t<w.startMs||t>=w.endMs||!finite(v)||v<20||v>260)continue;if(byTime.has(t)&&byTime.get(t)!==v)byTime.set(t,null);else if(!byTime.has(t))byTime.set(t,v);}
 const points=[...byTime].sort((a,b)=>a[0]-b[0]);const runs=[];let run=[];for(const [t,v] of points){if(v===null||run.length&&t-run.at(-1).t>30000){if(run.length)runs.push(run);run=[];}if(v!==null)run.push({t,v});}if(run.length)runs.push(run);
 return {...s,heartRuns:runs,recovery:recovery?recovery.end-recovery.after:null};
}
export async function readWorkoutHeart(w,health,{interactive=false,now=Date.now()}={}){
 if(!health)throw Error("Health Connect is unavailable on this device.");
 const types=["heartRate"];let auth=await health.checkAuthorization({read:types,write:[]});
 if(interactive&&!auth?.readAuthorized?.includes("heartRate")){await health.requestAuthorization({read:types,write:[]});auth=await health.checkAuthorization({read:types,write:[]});}
 if(!auth?.readAuthorized?.includes("heartRate"))throw Error("Heart-rate permission is not available. Use Refresh to request access.");
 const end=Math.min(now,w.endMs+70000),samples=[];
 for(let start=w.startMs;start<end;start+=3600000){const r=await health.readSamples({dataType:"heartRate",startDate:new Date(start).toISOString(),endDate:new Date(Math.min(end,start+3600000)).toISOString(),limit:5000,ascending:true});if(!Array.isArray(r?.samples)||r.samples.length>=5000)throw Error("Heart-rate readings unavailable or incomplete.");samples.push(...r.samples);}
 return workoutHeartSummary(samples,w,now);
}
