import {supportsVariant,variantKey} from "./exerciseVariants.js";
import {muscleProfile,muscleNameKey,muscleTraining} from "./muscleTrainingModel.js";
import {isPracticeSet,perceivedEffort} from "./setEffortModel.js";
import {STRENGTH_GOALS,normalizeStrengthGoal,strengthGoalProgress,matchesGoalLift} from "./strengthGoalModel.js";
import {shiftExerciseDay} from "./exerciseJournal.js";
const key=name=>muscleNameKey(muscleProfile(name)?.name||name);
const valid=(r,day,now)=>r.type==="strength"&&r.id&&typeof r.day==="string"&&r.day<=day&&Number.isFinite(Date.parse(r.createdAt))&&Date.parse(r.createdAt)<=now&&Number.isInteger(r.reps)&&r.reps>0;
function history(rows,day,now){const ids=new Set();return rows.filter(r=>{if(!valid(r,day,now)||ids.has(r.id))return false;ids.add(r.id);return !isPracticeSet(r)})}
// Conservative double-progression review. The default white dot on first completion
// is NOT evidence of low exertion. Only an explicit standard rating qualifies.
// Never calculate a new weight or apply it automatically.
export function nextSetReview(rows,{name,loadType="external",day,before=Infinity,now=Date.now(),variant}){
 const matching=history(rows,day,now).filter(r=>key(r.name)===key(name)&&r.loadType===loadType&&r.startMs<before&&(!supportsVariant(name)||variantKey(r.name,r.variant)===variantKey(name,variant))).sort((a,b)=>b.day.localeCompare(a.day)||b.startMs-a.startMs||b.createdAt.localeCompare(a.createdAt));
 const recent=matching[0];if(!recent)return {kind:"new",text:"Record comparable sets before reviewing progression."};
 const base={last:recent};
 if(recent.day<shiftExerciseDay(day,-28))return {...base,kind:"stale",text:"Last comparable set is over four weeks old. Re-establish a comfortable baseline rather than increasing automatically."};
 const sessions=[...new Set(matching.map(r=>r.startMs))].sort((a,b)=>b-a).slice(0,2).map(start=>matching.filter(r=>r.startMs===start));
 const lastDay=sessions[0];
 if(lastDay.some(r=>["hard","max"].includes(perceivedEffort(r))))return {...base,kind:"hold",text:"Hard or maximum effort was recorded last time. Review technique and recovery; do not automatically increase load."};
 const min=recent.repMin,max=recent.repMax;
 if(!Number.isInteger(min)||!Number.isInteger(max)||min<1||max<min)return {...base,kind:"range",text:"Set a personal target rep range in the set options to enable progression review."};
 if(loadType!=="bodyweight"&&(!Number.isFinite(recent.kg)||recent.kg<=0))return {...base,kind:"review",text:"No comparable positive load or assistance available."};
 const days=sessions.map(list=>list[0].day),sameLoad=r=>loadType==="bodyweight"||r.kg===recent.kg;
 const eligible=sessions.length===2&&days[0]!==days[1]&&days[1]>=shiftExerciseDay(day,-28)&&sessions[0].length===sessions[1].length&&sessions.every(list=>list.length>0&&list.every(r=>sameLoad(r)&&r.repMin===min&&r.repMax===max&&r.reps>=min&&perceivedEffort(r)==="standard"));
 if(eligible){
  const minimum=list=>Math.min(...list.map(r=>r.reps)),lastMin=minimum(lastDay),priorMin=minimum(sessions[1]);
  if(lastMin<priorMin)return {...base,kind:"hold",min,max,text:"Repetitions fell at the same load and set count. Review technique and recovery before progressing."};
  if(sessions.every(list=>minimum(list)>=max))return {...base,kind:"consider",days,min,max,text:loadType==="assisted"?"Upper rep target reached with standard effort in two comparable sessions. If recovered, consider the smallest available reduction in assistance.":loadType==="bodyweight"?"Upper rep target reached in two comparable sessions. If recovered, consider a more challenging variation or review your rep target.":"Upper rep target reached at the same weight with standard effort on two comparable training days. If technique and recovery are good, consider the smallest available weight increment next session, returning to the lower end of your rep range. No change is applied."};
  if(lastMin<max)return {...base,kind:"reps",min,max,days,text:"Consider one additional repetition at the same load if comfortable and recovered, staying within your chosen range."};
 }
 return {...base,kind:"review",min,max,text:"Repeat or review your current plan. More comparable green-rated sets are needed before suggesting progression."};
}
export function goalTrainingReview(rows,raw,{day,now=Date.now()}){
 const goal=normalizeStrengthGoal(raw);if(!goal)return null;
 const from=shiftExerciseDay(day,-6),recentFrom=shiftExerciseDay(day,-1),progress=strengthGoalProgress(rows,goal,{from,to:day,now});
 const recent=muscleTraining(rows,{from:recentFrom,to:day,now,mode:"working"}),demanding=muscleTraining(rows,{from:recentFrom,to:day,now,mode:"demanding"});
 const older=history(rows,day,now),template=STRENGTH_GOALS[goal.lift];
 const groups=progress.groups.map(g=>{
  const recentSets=recent.groups[g.id]?.sets||0,recentDemand=demanding.groups[g.id]?.sets||0;
  const options=g.examples.map(name=>{
   const performed=older.filter(r=>key(r.name)===key(name)).sort((a,b)=>b.day.localeCompare(a.day))[0];
   return {name,lastDay:performed?.day||null,lastLoad:performed?.kg??null,lastReps:performed?.reps??null,loadType:performed?.loadType||null,role:muscleProfile(name)?.roles[g.id]||0};
  }).sort((a,b)=>Number(!!b.lastDay)-Number(!!a.lastDay)||b.role-a.role);
  const gap=g.target===null?null:Math.max(0,g.target-g.sets);
  return {...g,gap,recentSets,recentDemand,options};
 });
 // Only personal target gaps justify ranking; otherwise report exposure without
 // inventing an optimal volume or assuming a muscle is weak.
 const priorities=groups.filter(g=>g.gap>0).sort((a,b)=>b.gap/b.target-a.gap/a.target);
 const missing=groups.filter(g=>g.sets===0);
 const lastLift=older.filter(r=>matchesGoalLift(r,goal.lift)&&r.loadType==="external").sort((a,b)=>b.day.localeCompare(a.day)||b.startMs-a.startMs)[0];
 return {progress,priorities,missing,groups,lastLift:lastLift||null,from,recentFrom};
}
