import {muscleProfile,muscleNameKey,muscleTraining} from "./muscleTrainingModel.js";
import {STRENGTH_GOALS,normalizeStrengthGoal} from "./strengthGoalModel.js";
import {isPracticeSet,perceivedEffort} from "./setEffortModel.js";
import {shiftExerciseDay} from "./exerciseJournal.js";
const key=n=>muscleNameKey(muscleProfile(n)?.name||n);
function validRows(rows,to,now){
 const seen=new Set();return rows.filter(r=>{
  if(!r||r.type!=="strength"||!r.id||seen.has(r.id)||typeof r.name!=="string"||typeof r.day!=="string"||r.day>to||!Number.isFinite(Date.parse(r.createdAt))||Date.parse(r.createdAt)>now||!Number.isInteger(r.reps)||r.reps<1||isPracticeSet(r))return false;
  seen.add(r.id);return true;
 });
}
// The white dot is assigned automatically at completion. It is not evidence
// that the user confirmed a set was easy. Require an explicit green rating.
export function progressionPrompt(rows,{name,loadType="external",to,now=Date.now(),before=Infinity}){
 const history=validRows(rows,to,now).filter(r=>key(r.name)===key(name)&&r.loadType===loadType&&Number.isFinite(r.startMs)&&r.startMs<before);
 const sessions=new Map();
 for(const r of history){if(!sessions.has(r.startMs))sessions.set(r.startMs,[]);sessions.get(r.startMs).push(r)}
 const recent=[...sessions.entries()].sort((a,b)=>b[0]-a[0]).slice(0,2).map(x=>x[1]);
 if(!recent.length)return {kind:"baseline",message:"Record a baseline with comfortable technique before considering progression."};
 const last=recent[0],rated=last.map(perceivedEffort),reference=last.slice().sort((a,b)=>loadType==="bodyweight"?b.reps-a.reps:loadType==="assisted"?a.kg-b.kg||b.reps-a.reps:b.kg-a.kg||b.reps-a.reps)[0];
 const base={reference,sessionCount:recent.length};
 if(rated.some(v=>v==="max"||v==="hard"))return {...base,kind:"review",message:"Recent effort was hard or maximum. Review technique and recovery; do not automatically increase the demand."};
 if(recent.length<2)return {...base,kind:"repeat",message:"Repeat a comparable session to establish a trend before increasing demand."};
 if(recent.some(s=>s.some(r=>perceivedEffort(r)!=="standard")))return {...base,kind:"repeat",message:"Not enough explicitly standard-rated sets across both sessions. Confirm your effort and repeat a comparable workload if appropriate."};
 const validRange=r=>Number.isInteger(r.repMin)&&Number.isInteger(r.repMax)&&r.repMin>=1&&r.repMax>=r.repMin&&r.repMax<=500;
 // Require the same load, rep target and set count across two distinct days.
 const all=recent.flat(),comparable=recent[0][0].day!==recent[1][0].day&&recent[0].length===recent[1].length&&all.every(r=>validRange(r)&&r.repMin===reference.repMin&&r.repMax===reference.repMax&&(loadType==="bodyweight"||Number.isFinite(r.kg)&&r.kg===reference.kg)&&r.reps>=r.repMin);
 if(!comparable)return {...base,kind:"repeat",message:"Set a personal rep range and record two comparable sessions at the same load and set count."};
 const reps=Math.min(...last.map(r=>r.reps)),priorMin=Math.min(...recent[1].map(r=>r.reps));
 if(reps<priorMin)return {...base,kind:"review",message:"Recorded repetitions fell at the same load. Review recovery and technique before progressing."};
 if(all.every(r=>r.reps>=r.repMax)){
  return {...base,kind:"reviewLoad",message:loadType==="external"?"You reached the top of your own rep range in both sessions. If recovered and technique is consistent, consider the smallest available weight increment; return towards the lower end of your range.":loadType==="assisted"?"You reached the top of your range twice. If recovered, consider the smallest available reduction in assistance.":"You reached the top of your range twice. If recovered, consider a slightly more challenging variation or review your rep target."};
 }
 if(reps<reference.repMax)return {...base,kind:"reviewReps",nextReps:Math.min(reference.repMax,reps+1),message:"Consider one extra repetition at the same load within your own rep range, only if comfortable and recovered."};
 return {...base,kind:"repeat",message:"Repeat the same workload if comfortable; the top of the rep range has not yet been reached across both sessions."};
}
export function goalTrainingSuggestions(rows,goal,{day,now=Date.now()}){
 const g=normalizeStrengthGoal(goal);if(!g)return null;
 const template=STRENGTH_GOALS[g.lift],history=validRows(rows,day,now),weekly=muscleTraining(history,{from:shiftExerciseDay(day,-6),to:day,now,mode:"working"}),recent=muscleTraining(history,{from:shiftExerciseDay(day,-1),to:day,now,mode:"demanding"});
 const groups=template.groups.map(([id,role,examples],index)=>{
  const exposure=weekly.groups[id]?.sets||0,target=g.targets[id]??null,deficit=target===null?null:Math.max(0,target-exposure),recentDemand=recent.groups[id]?.sets||0;
  const options=examples.map(name=>{const p=muscleProfile(name),matches=history.filter(r=>key(r.name)===key(name)).sort((a,b)=>b.startMs-a.startMs);const last=matches[0];return {name,role:p?.roles[id]||0,lastDay:last?.day||null,recentlyUsed:matches.some(r=>r.day>=shiftExerciseDay(day,-6)),lastLoad:last?.kg??null,lastReps:last?.reps??null,loadType:last?.loadType||p?.loadType||"external"};}).sort((a,b)=>Number(!!b.lastDay)-Number(!!a.lastDay)||b.role-a.role);
  return {id,role,exposure,target,deficit,recentDemand,options,index};
 }).sort((a,b)=>{const ad=a.target===null?-1:a.deficit/a.target,bd=b.target===null?-1:b.deficit/b.target;return bd-ad||a.index-b.index});
 const liftHistory=history.filter(r=>template.names.some(n=>key(n)===key(r.name))&&r.loadType==="external"),lastLift=liftHistory.sort((a,b)=>b.startMs-a.startMs)[0]||null;
 const primary=lastLift?progressionPrompt(history,{name:lastLift.name,loadType:"external",to:day,now}):{kind:"baseline",message:"No matching lift recorded yet. Establish a comfortable baseline if appropriate."};
 return {groups,primary,matchingSets:liftHistory.filter(r=>r.day>=shiftExerciseDay(day,-6)).length,hasHistory:history.length>0,hasTargets:groups.some(x=>x.target!==null),lastLift};
}
