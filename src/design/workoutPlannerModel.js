import {olympicLift,isOlympicExercise} from "./olympicWeightlifting.js";
import {MUSCLE_EXERCISES,MUSCLE_GROUPS,muscleNameKey,muscleProfile,muscleTraining} from "./muscleTrainingModel.js";
import {normalizeStrengthGoal,STRENGTH_GOALS} from "./strengthGoalModel.js";
import {shiftExerciseDay} from "./exerciseJournal.js";
import {isPracticeSet} from "./setEffortModel.js";
export const PLANNER_FOCUS=[["goal","Strength goal"],["balanced","Balanced"],["upper","Upper body"],["lower","Lower body"],["push","Push"],["pull","Pull"],["core","Core"],["olympic","Olympic weightlifting"]];
const focusGroups={upper:["chest","back","shoulders","biceps","triceps","forearms"],lower:["glutes","quads","hamstrings","adductors","calves","shin","hipFlexors"],push:["chest","shoulders","triceps"],pull:["back","biceps","forearms"],core:["core"],balanced:MUSCLE_GROUPS.map(g=>g[0])};
const canonical=n=>muscleNameKey(muscleProfile(n)?.name||n);
const label=id=>MUSCLE_GROUPS.find(g=>g[0]===id)?.[1]||id;
export function workoutOptions(rows,{day,now=Date.now(),goal=null,recovery=null,focus="goal",equipment=[],existing=[],limit=5}={}){
 const normalized=normalizeStrengthGoal(goal),template=normalized?STRENGTH_GOALS[normalized.lift]:null;
 if(focus==="goal"&&!template)focus="balanced";
 const focusIds=focus==="goal"?template.groups.map(g=>g[0]):focusGroups[focus]||focusGroups.balanced;
 const weekly=muscleTraining(rows,{from:shiftExerciseDay(day,-6),to:day,now,mode:"working"});
 const rec=new Map((recovery?.groups||[]).map(g=>[g.id,g])),exclude=new Set(existing.map(canonical)),history=new Map(),seen=new Set();
 for(const r of rows){
  if(!r||r.type!=="strength"||!r.id||seen.has(r.id)||isPracticeSet(r)||typeof r.day!=="string"||r.day>day||!Number.isFinite(Date.parse(r.createdAt))||Date.parse(r.createdAt)>now||!Number.isInteger(r.reps)||r.reps<1)continue;
  seen.add(r.id);const k=canonical(r.name),old=history.get(k);if(!old||r.createdAt>old.createdAt)history.set(k,r);
 }
 const goalNames=new Set(template?.names.map(canonical)||[]),relatedNames=new Set(template?.groups.flatMap(g=>g[2]).map(canonical)||[]);
 const all=[],deferred=[];
 for(const e of MUSCLE_EXERCISES){
  const k=canonical(e.name);if(exclude.has(k)||equipment.length&&!equipment.includes(e.equipment))continue;
  if(focus==="olympic"&&!isOlympicExercise(e.name))continue;
  if(focus!=="olympic"&&olympicLift(e.name)&&!history.has(k))continue;
  const relevant=focusIds.filter(id=>(e.roles[id]||0)>=4);
  const exact=focus==="goal"&&goalNames.has(k);
  if(!relevant.length&&!exact)continue;
  // Even secondary/stabilising muscles may aggravate pain: screen all mapped roles.
  const affected=Object.keys(e.roles),blocked=affected.filter(id=>["pain","caution"].includes(rec.get(id)?.status));
  if(blocked.length){deferred.push({name:e.name,groups:blocked.map(label)});continue;}
  const recent=affected.filter(id=>rec.get(id)?.hard48>0),mild=affected.filter(id=>rec.get(id)?.soreness==="mild");
  const prior=history.get(k),gaps=relevant.filter(id=>focus==="goal"&&normalized.targets[id]>0&&(weekly.groups[id]?.sets||0)<normalized.targets[id]);
  const gapScore=gaps.reduce((s,id)=>s+Math.max(0,1-(weekly.groups[id]?.sets||0)/normalized.targets[id]),0);
  // Scores are ordering heuristics only, never a readiness or suitability percentage.
  const score=(exact?9:0)+(focus==="goal"&&relatedNames.has(k)?3:0)+gapScore*4+(prior?6:0)+Math.min(2,relevant.length)-recent.length*4-mild.length*3;
  const reasons=[...(exact?["Matches your strength goal"]:[]),...(gaps.length?["Below your personal target: "+gaps.map(label).join(", ")]:[]),...(prior?["Previously logged"]:["New exercise option"]),...(olympicLift(e.name)?["Technical lift: practise with appropriate coaching"]:[]),...(recent.length?["Recent demanding exposure: "+recent.map(label).join(", ")]:[]),...(mild.length?["Mild soreness: "+mild.map(label).join(", ")]:[])];
  const caution=recent.length>0||mild.length>0;
  all.push({name:e.name,equipment:e.equipment,loadType:e.loadType,pattern:e.pattern,groups:relevant.map(label),score,caution,reasons,previous:prior?{day:prior.day,kg:prior.kg,reps:prior.reps,loadType:prior.loadType}:null});
 }
 // Prefer lower-caution options, then diversify movement patterns; no fixed target volume.
 const ordered=all.sort((a,b)=>Number(a.caution)-Number(b.caution)||b.score-a.score||a.name.localeCompare(b.name)),chosen=[],patterns=new Set();
 const count=Math.max(1,Math.min(12,Math.floor(limit)||5));
 // Reserve space for a familiar option before filling all slots with different movement patterns.
 const first=ordered.find(e=>!e.caution);if(first){chosen.push(first);patterns.add(first.pattern)}
 const familiar=ordered.find(e=>!e.caution&&e.previous&&!chosen.includes(e));if(familiar&&chosen.length<count){chosen.push(familiar);patterns.add(familiar.pattern)}
 for(const e of ordered){if(chosen.length>=count)break;if(e.caution||chosen.includes(e)||patterns.has(e.pattern))continue;chosen.push(e);patterns.add(e.pattern)}
 for(const e of ordered){if(chosen.length>=count)break;if(e.caution||chosen.includes(e))continue;chosen.push(e)}
 const wholeBody=recovery?.wholeBody||[];
 // Do not fill empty slots with recently demanding movements or when whole-body
 // warnings exist. Present them separately for review, not as a recommended plan.
 return {focus,goalLabel:template?.label||null,options:wholeBody.length?[]:chosen,review:wholeBody.length?ordered.slice(0,count):ordered.filter(e=>e.caution).slice(0,count),deferredCount:deferred.length,deferred:deferred.slice(0,12),wholeBody,hasSleep:!!recovery?.hasSleep,hasReadiness:!!recovery?.hasReadiness,mapped:weekly.mapped,total:weekly.total,hasTargets:focus==="goal"&&Object.keys(normalized?.targets||{}).length>0};
}
