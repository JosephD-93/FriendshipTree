import {MUSCLE_EXERCISES,muscleProfile,muscleNameKey} from "./muscleTrainingModel.js";
import {isTimedHold,validHoldSeconds} from "./calisthenicsModel.js";
import {isPracticeSet} from "./setEffortModel.js";
export const FITNESS_PLAN_KEY="ft_fitness_plan_v1";
export const GOAL_TYPES=[["strength","Strength"],["muscle","Muscle growth"],["skill","Calisthenics / skill"],["endurance","Endurance"],["power","Power"],["general","General fitness"]];
export const PROGRESSION_PATHS=[
 {id:"front-lever",label:"Front lever",steps:["Tuck Front Lever","Advanced Tuck Front Lever","Straddle Front Lever","Front Lever"]},
 {id:"planche",label:"Planche",steps:["Frog Stand","Tuck Planche","Advanced Tuck Planche","Straddle Planche","Planche"]},
 {id:"back-lever",label:"Back lever",steps:["Tuck Back Lever","Back Lever"]},
 {id:"l-sit",label:"L-sit / V-sit",steps:["Tuck L-sit","L-sit","V-sit"]},
 {id:"handstand",label:"Handstand",steps:["Wall Handstand","Handstand"]},
 {id:"press-up",label:"Press-up strength",steps:["Wall Push-up","Incline Push-up","Knee Push-up","Push-up","Archer Push-up","One-arm Push-up"]},
 {id:"pull-up",label:"Pull-up strength",steps:["Scapular Pull-up","Assisted Pull-up","Pull-up","Archer Pull-up","One-arm Pull-up"]},
 {id:"squat",label:"Squat progression",steps:["Bodyweight Squat","Goblet Squat","Squat (Barbell)"]},
 {id:"overhead",label:"Overhead bodyweight press",steps:["Pike Push-up","Elevated Pike Push-up","Wall Handstand Push-up","Handstand Push-up"]}
];
const names=new Set(MUSCLE_EXERCISES.map(e=>e.name));
const key=s=>muscleNameKey(muscleProfile(s)?.name||s);
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const str=(s,n)=>typeof s==="string"?s.trim().slice(0,n):"";
const dayName=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
export function normalizeFitnessPlan(raw){
 if(!raw||!Array.isArray(raw.goals)||raw.goals.length<1||raw.goals.length>8||!Array.isArray(raw.days)||!raw.days.length||raw.days.some(d=>!int(d,0,6))||!int(raw.minutes,15,180)||!["new","regular","experienced"].includes(raw.experience))return null;
 const seen=new Set(),goals=[];
 for(const g of raw.goals){if(!g||!str(g.id,100)||seen.has(g.id)||!GOAL_TYPES.some(([id])=>id===g.type)||!int(g.priority,1,5)||!int(g.frequency,1,7))return null;seen.add(g.id);
 const exercise=str(g.exercise,100),metric=g.metric||"",target=g.target===""||g.target==null?null:Number(g.target),baseline=g.baseline===""||g.baseline==null?null:Number(g.baseline),load=g.load===""||g.load==null?null:Number(g.load),reps=Number(g.reps||1);
 const path=PROGRESSION_PATHS.find(p=>p.id===g.path),stage=path?.steps.includes(g.stage)?g.stage:path?.steps[0]||"";
 if(metric&&!["kg","reps","seconds"].includes(metric)||metric&&(!exercise||!names.has(exercise)||!Number.isFinite(target)||target<=0||target>(metric==="seconds"?3600:metric==="reps"?500:1000))||metric&&metric!=="kg"&&!Number.isInteger(target)||baseline!==null&&(!Number.isFinite(baseline)||baseline<0)||load!==null&&(!Number.isFinite(load)||load<0||load>1000)||metric==="kg"&&!int(reps,1,500))return null;
 goals.push({id:g.id,type:g.type,label:str(g.label,80)||GOAL_TYPES.find(([id])=>id===g.type)[1],priority:g.priority,frequency:g.frequency,exercise,metric,target,baseline,load,reps,path:path?.id||"",stage,activity:str(g.activity,60)||"Walking / running",deadline:/^\d{4}-\d{2}-\d{2}$/.test(g.deadline||"")?g.deadline:""});}
 return {goals,days:[...new Set(raw.days)].sort((a,b)=>a-b),minutes:raw.minutes,experience:raw.experience,limitations:str(raw.limitations,500),equipment:Array.isArray(raw.equipment)?[...new Set(raw.equipment.filter(x=>typeof x==="string"&&MUSCLE_EXERCISES.some(e=>e.equipment===x)))]:[]};
}
export function readFitnessPlan(storage=globalThis.localStorage){try{return normalizeFitnessPlan(JSON.parse(storage?.getItem(FITNESS_PLAN_KEY)||"null"))}catch{return null}}
export function saveFitnessPlan(raw,storage=globalThis.localStorage){const p=normalizeFitnessPlan(raw);if(!p)throw Error("Check training days, goal targets and priorities.");storage.setItem(FITNESS_PLAN_KEY,JSON.stringify(p));return p}
export const defaultFitnessGoal=id=>({id,type:"strength",label:"",priority:3,frequency:2,exercise:"",metric:"",target:"",baseline:"",load:"",reps:1,path:"",stage:"",activity:"Walking / running",deadline:""});
export function comparableGoalProgress(rows,g,day="9999-12-31"){
 if(!g.metric||!g.exercise)return null;
 const matching=rows.filter(r=>r?.type==="strength"&&r.day<=day&&key(r.name)===key(g.exercise)&&!isPracticeSet(r)&&Number.isFinite(Date.parse(r.createdAt))&&Date.parse(r.createdAt)<=Date.now()&&
 (g.metric==="kg"?r.loadType==="external"&&r.reps===g.reps&&Number.isFinite(r.kg):g.metric==="seconds"?validHoldSeconds(r.holdSeconds)&&(g.load===null?r.loadType==="bodyweight":r.loadType==="external"&&r.kg===g.load):Number.isInteger(r.reps)&&r.reps>0&&(g.load===null?r.loadType==="bodyweight":r.loadType==="external"&&r.kg===g.load)));
 const value=r=>g.metric==="kg"?r.kg:g.metric==="seconds"?r.holdSeconds:r.reps;
 const best=matching.reduce((a,b)=>!a||value(b)>value(a)?b:a,null);
 const current=best?value(best):g.baseline;return {current,record:best,achieved:best!==null&&current>=g.target,target:g.target,baseline:g.baseline};
}
export function stageHistory(rows,path,day="9999-12-31"){return path.steps.map(name=>{const samples=rows.filter(r=>r?.type==="strength"&&r.day<=day&&key(r.name)===key(name)&&!isPracticeSet(r)&&Number.isFinite(Date.parse(r.createdAt))&&Date.parse(r.createdAt)<=Date.now());const timed=isTimedHold(name);const comparable=samples.filter(r=>r.loadType==="bodyweight"&&(timed?validHoldSeconds(r.holdSeconds):Number.isInteger(r.reps)&&r.reps>0));return {name,unit:timed?"s":"reps",logged:samples.length,best:comparable.length?Math.max(...comparable.map(r=>timed?r.holdSeconds:r.reps)):null};});}
const examples={strength:["Squat (Barbell)","Bench Press (Barbell)","Seated Cable Row"],muscle:["Goblet Squat","Bench Press (Dumbbell)","One-arm Dumbbell Row"],power:["Jump Squat","Explosive Push-up"],general:["Bodyweight Squat","Push-up","Glute Bridge"],skill:["Scapular Pull-up","Plank"]};
const supported=(name,equipment)=>{const p=muscleProfile(name);return !!p&&(!equipment.length||equipment.includes(p.equipment));};
function sessionFor(g,p,day){
 if(g.type==="endurance")return {day,label:dayName[day],goalId:g.id,goal:g.label,activity:g.activity,minutes:p.minutes,exercises:[],guidance:"Choose a comfortable, sustainable pace; adapt intensity and duration to your current ability."};
 const main=g.stage||g.exercise;
 const selected=[...new Set([...(main?[main]:[]),...(examples[g.type]||examples.general)])].filter(n=>supported(n,p.equipment)).slice(0,p.minutes<35?2:3);
 const sets=p.experience==="new"?1:2;
 return {day,label:dayName[day],goalId:g.id,goal:g.label,minutes:p.minutes,activity:"Resistance / skill practice",exercises:selected.map(name=>({name,sets,measurement:isTimedHold(name)?"time":"reps",target:isTimedHold(name)?"Comfortable controlled holds":g.type==="power"?"Short, controlled explosive sets":g.type==="strength"?"3–6 reps if experienced; otherwise comfortable technique reps":"6–12 comfortable reps",rest:g.type==="strength"||g.type==="power"||g.type==="skill"?120:90})),guidance:main&&!supported(main,p.equipment)?"Goal exercise needs equipment not selected. Review alternatives.":g.type==="skill"?"Practise the current stage while fresh; no automatic promotion.": "Warm up first. Choose manageable load; leave repetitions in reserve and adjust to recovery."};
}
export function buildFitnessWeek(raw){const p=normalizeFitnessPlan(raw);if(!p)return null;const counts=Object.fromEntries(p.goals.map(g=>[g.id,0])),sessions=[];for(const day of p.days){const candidates=p.goals.filter(g=>counts[g.id]<g.frequency).sort((a,b)=>b.priority*(1-counts[b.id]/b.frequency)-a.priority*(1-counts[a.id]/a.frequency)||a.id.localeCompare(b.id));const g=candidates[0];if(!g)continue;counts[g.id]++;sessions.push(sessionFor(g,p,day));}
 const scores=p.goals.map(g=>({id:g.id,label:g.label,assigned:counts[g.id],desired:g.frequency,score:Math.round(5*counts[g.id]/g.frequency)}));
 const tradeoffs=[];if(p.goals.some(g=>g.type==="endurance")&&p.goals.some(g=>["strength","power","skill"].includes(g.type)))tradeoffs.push("Endurance and strength/power can coexist; avoid demanding endurance immediately before key strength or skill work. Separate hard sessions when practical.");
 if(p.goals.some(g=>g.type==="muscle")&&p.goals.some(g=>g.type==="skill"))tradeoffs.push("Muscle growth and skill practice may support each other, but fatigue can reduce skill quality. Practise skills first or separately.");
 if(p.goals.reduce((n,g)=>n+g.frequency,0)>p.days.length)tradeoffs.push("Requested goal sessions exceed available days. Scores reflect allocated goal-specific sessions, not expected gains.");
 if(p.limitations)tradeoffs.push("Personal limitations are recorded for manual review; the planner does not medically assess them.");
 return {sessions,scores,tradeoffs,unused:p.days.length-sessions.length};}
