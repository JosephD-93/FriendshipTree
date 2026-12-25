// Advisory suggestions, not a medical or predictive recovery model.
import {activityType,publicExerciseEvent} from "./workoutJournal.js";
import {shiftExerciseDay} from "./exerciseJournal.js";
import {weekMinutes} from "./calendarWeek.js";
const finite=Number.isFinite;
const lower=new Set(["walk","run","cycle","strength"]);
const label={walk:"Walking",run:"Running",cycle:"Cycling",strength:"Gym",climb:"Climbing",swim:"Swimming",yoga:"Yoga"};
export function plannedActivities(events,day,now=Date.now()){
 const out=new Map();
 for(const e of events){
  if(!publicExerciseEvent(e)||e.plannerStatus==="completed"||e.date<day||e.date>shiftExerciseDay(day,6))continue;
  const a=weekMinutes(e.startTime),b=weekMinutes(e.endTime),type=activityType([e.title,e.activityType,e.workoutType].filter(Boolean).join(" "));
  if(!type||a===null||b===null||b<=a||!e.date||+new Date(e.date+"T"+e.startTime+":00")<=now)continue;
  out.set(e.id??[e.date,e.startTime,e.title].join(":"),{day:e.date,type,title:e.title||label[type],minutes:b-a,start:e.startTime});
 }
 return [...out.values()].sort((a,b)=>a.day.localeCompare(b.day)||a.start.localeCompare(b.start));
}
export function dailyCoach({day,today,steps,stepHistory=[],recent=[],recovery={},plans=[],goal=null}){
 const baseline=stepHistory.filter(x=>finite(x)&&x>0).sort((a,b)=>a-b);
 const mid=baseline.length?baseline[Math.floor(baseline.length/2)]:null;
 const highSteps=finite(steps)&&baseline.length>=5&&steps>=mid*1.5;
 const recentLower=recent.filter(s=>lower.has(s.type)&&s.day>=shiftExerciseDay(day,-1)&&s.day<=day);
 const longRecent=recentLower.some(s=>s.type!=="strength"&&(s.endMs-s.startMs)>=90*60000);
 const groups=recovery.groups||[],pain=groups.some(g=>g.status==="pain"),sore=groups.some(g=>g.status==="caution"),hard=groups.some(g=>g.hard48>0);
 const reasons=[...(recovery.wholeBody||[])];
 if(highSteps)reasons.push("Steps are at least 50% above your recent recorded median");
 if(longRecent)reasons.push("A long lower-body activity was recorded today or yesterday");
 if(hard)reasons.push("Demanding gym sets in the previous 48 hours");
 if(pain)reasons.push("Pain or injury concern reported");else if(sore)reasons.push("Moderate or severe soreness reported");
 const upcoming=plans.filter(p=>p.day<=shiftExerciseDay(day,1)&&lower.has(p.type)&&p.type!=="strength"&&p.minutes>=90);
 if(upcoming.length)reasons.push("Long planned lower-body activity today or tomorrow: "+upcoming.map(p=>p.title).join(", "));
 let mode="review",advice="Review your planned training against recovery and recent activity. No automatic increase in load.";
 if(pain){mode="recover";advice="Avoid aggravating movements; consider appropriate clinical advice. Review the next demanding session."}
 else if((recovery.wholeBody||[]).length||sore){mode="adapt";advice="Consider rest or a shorter, comfortable technique session. Reassess before the next demanding workout."}
 else if(highSteps||longRecent||hard||upcoming.length){mode="adapt";advice="Consider reducing volume or choosing a less demanding muscle group. Gentle mobility is an option if comfortable; review the next heavy session."}
 else if(!recovery.hasReadiness||!recovery.hasSleep){advice="Recovery data is incomplete. Check how you feel before deciding on training intensity."}
 if(day!==today){mode="review";advice=day<today?"Historical view: recorded evidence only, not a new training recommendation.":"Future view: provisional calendar context only. Reassess on the day."}
 const outlook=Array.from({length:7},(_,i)=>{const d=shiftExerciseDay(day,i),items=plans.filter(p=>p.day===d),next=plans.filter(p=>p.day===shiftExerciseDay(d,1)),long=items.some(p=>lower.has(p.type)&&p.type!=="strength"&&p.minutes>=90),nextLong=next.some(p=>lower.has(p.type)&&p.type!=="strength"&&p.minutes>=90),gym=items.some(p=>p.type==="strength");return {day:d,items,note:i===0&&day===today?advice:long?"Review the demands of the long activity; it is not automatically recovery.":gym&&nextLong?"Consider reducing or moving heavy lower-body work before tomorrow's long activity.":gym?"Review goal-specific training and recovery on the day.":items.length?"Consider the activity's actual intensity and recovery needs.":"Flexible recovery or training opportunity; reassess on the day."}});
 return {mode,advice,reasons,mid,highSteps,outlook,goal};
}
