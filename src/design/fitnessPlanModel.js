import {MUSCLE_EXERCISES,MUSCLE_GROUPS,muscleProfile,muscleNameKey} from "./muscleTrainingModel.js";
import {isTimedHold,validHoldSeconds} from "./calisthenicsModel.js";
import {isPracticeSet} from "./setEffortModel.js";
import {SKILL_BY_ID,skillAncestors,skillTargetLabel} from "./skillProgressionModel.js";
import {isOlympicExercise} from "./olympicWeightlifting.js";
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

export const MUSCLE_TARGETS=MUSCLE_GROUPS.flatMap(([id,label,heads])=>[{id,label,group:id,head:false},...heads.map(([h,l])=>({id:h,label:l,group:id,head:true}))]);
const targetIndex=new Map(MUSCLE_TARGETS.map(t=>[t.id,t]));
export function normalizeMuscleTargets(raw){
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>MUSCLE_TARGETS.length)return null;
 const seen=new Set(),out=[];
 for(const t of raw){if(!t||!targetIndex.has(t.id)||seen.has(t.id)||!["grow","maintain"].includes(t.mode)||!int(t.priority,1,5))return null;seen.add(t.id);out.push({id:t.id,mode:t.mode,priority:t.priority});}
 return out;
}
function normalizeSizeTarget(raw){
 if(raw===undefined||raw===null)return null;
 const label=str(raw.label,80),num=v=>v===""||v==null?null:Number(v),baseline=num(raw.baseline),target=num(raw.target);
 if([baseline,target].some(v=>v!==null&&(!Number.isFinite(v)||v<=0||v>300)))return false;
 if(!label&&(baseline!==null||target!==null))return false;
 return label?{label,baseline,target}:null;
}
const targetRole=(e,id)=>{const target=targetIndex.get(id);return target?(target.head?e?.detail?.[id]:e?.roles?.[id])||0:0;};
const targetSets=(e,id)=>{const role=targetRole(e,id);return role>=4?1:role>=2?.5:0;};
export function targetExposure(sessions,targets){return targets.map(t=>({...t,label:targetIndex.get(t.id)?.label||t.id,sets:sessions.reduce((sum,s)=>sum+s.exercises.reduce((n,e)=>n+(e.measurement==="time"?0:e.sets*targetSets(muscleProfile(e.name),t.id)),0),0)}));}
// Priorities and coverage weights are transparent planning heuristics, not
// experimentally calibrated muscle growth or maintenance dose targets.
export function targetedMuscleExercises(g,p,prior=[]){
 const targets=g.muscleTargets||[],limit=p.minutes<35?2:3,chosen=[],patterns=new Set();
 const seenCoverage=new Map(targetExposure(prior,targets).map(t=>[t.id,t.sets]));
 const all=MUSCLE_EXERCISES.filter(e=>(!p.equipment.length||p.equipment.includes(e.equipment))&&!isTimedHold(e.name)&&!isOlympicExercise(e.name)&&!["Jump Squat","Explosive Push-up"].includes(e.name));
 const priority=t=>t.mode==="maintain"?.6*t.priority:t.priority;
 const rank=e=>{const groups=new Map();for(const t of targets){const role=targetRole(e,t.id),group=targetIndex.get(t.id)?.group;if(role<2)continue;const v=priority(t)*(role>=4?role/5:.35)/(1+(seenCoverage.get(t.id)||0)*.35);groups.set(group,Math.max(groups.get(group)||0,v));}
 return [...groups.values()].reduce((a,b)=>a+b,0)-(patterns.has(e.pattern)?.18:0);};
 for(let i=0;i<limit;i++){
 const ranked=all.filter(e=>!chosen.some(x=>x.name===e.name)).map(e=>({e,score:rank(e)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.e.name.localeCompare(b.e.name));
 if(!ranked.length)break;
 const e=ranked[0].e,high=targets.some(t=>t.mode==="grow"&&t.priority>=4&&targetRole(e,t.id)>=4);
 const sets=p.experience==="new"?1:high&&p.minutes>=45&&p.experience==="experienced"?3:2;
 chosen.push({name:e.name,sets,measurement:"reps",target:"6–12 controlled reps; adjust load and effort",rest:120});
 patterns.add(e.pattern);for(const t of targets)seenCoverage.set(t.id,(seenCoverage.get(t.id)||0)+sets*targetSets(e,t.id));
 }
 return chosen;
}

export function normalizeFitnessPlan(raw){
 if(!raw||!Array.isArray(raw.goals)||raw.goals.length<1||raw.goals.length>8||!Array.isArray(raw.days)||!raw.days.length||raw.days.some(d=>!int(d,0,6))||!int(raw.minutes,15,180)||!["new","regular","experienced"].includes(raw.experience))return null;
 const seen=new Set(),goals=[];
 for(const g of raw.goals){if(!g||!str(g.id,100)||seen.has(g.id)||!GOAL_TYPES.some(([id])=>id===g.type)||!int(g.priority,1,5)||!int(g.frequency,1,7))return null;seen.add(g.id);
 const exercise=str(g.exercise,100),metric=g.metric||"",target=g.target===""||g.target==null?null:Number(g.target),baseline=g.baseline===""||g.baseline==null?null:Number(g.baseline),load=g.load===""||g.load==null?null:Number(g.load),reps=Number(g.reps||1);
 const path=PROGRESSION_PATHS.find(p=>p.id===g.path),stage=path?.steps.includes(g.stage)?g.stage:path?.steps[0]||"";
 if(metric&&!["kg","reps","seconds"].includes(metric)||metric&&(!exercise||!names.has(exercise)||!Number.isFinite(target)||target<=0||target>(metric==="seconds"?3600:metric==="reps"?500:1000))||metric&&metric!=="kg"&&!Number.isInteger(target)||baseline!==null&&(!Number.isFinite(baseline)||baseline<0)||load!==null&&(!Number.isFinite(load)||load<0||load>1000)||metric==="kg"&&!int(reps,1,500))return null;
 const muscleTargets=normalizeMuscleTargets(g.muscleTargets),sizeTarget=normalizeSizeTarget(g.sizeTarget);if(muscleTargets===null||sizeTarget===false)return null;
 const skillTarget=g.type==="skill"&&SKILL_BY_ID.has(g.skillTarget)?g.skillTarget:"",skillPractice=skillTarget&&[skillTarget,...skillAncestors(skillTarget)].includes(g.skillPractice)?g.skillPractice:skillTarget;
 goals.push({skillTarget,skillPractice,muscleTargets,sizeTarget,id:g.id,type:g.type,label:str(g.label,80)||GOAL_TYPES.find(([id])=>id===g.type)[1],priority:g.priority,frequency:g.frequency,exercise,metric,target,baseline,load,reps,path:path?.id||"",stage,activity:str(g.activity,60)||"Walking / running",deadline:/^\d{4}-\d{2}-\d{2}$/.test(g.deadline||"")?g.deadline:""});}
 return {goals,days:[...new Set(raw.days)].sort((a,b)=>a-b),minutes:raw.minutes,experience:raw.experience,limitations:str(raw.limitations,500),equipment:Array.isArray(raw.equipment)?[...new Set(raw.equipment.filter(x=>typeof x==="string"&&MUSCLE_EXERCISES.some(e=>e.equipment===x)))]:[]};
}
export function readFitnessPlan(storage=globalThis.localStorage){try{return normalizeFitnessPlan(JSON.parse(storage?.getItem(FITNESS_PLAN_KEY)||"null"))}catch{return null}}
export function saveFitnessPlan(raw,storage=globalThis.localStorage){const p=normalizeFitnessPlan(raw);if(!p)throw Error("Check training days, goal targets and priorities.");storage.setItem(FITNESS_PLAN_KEY,JSON.stringify(p));return p}
export const defaultFitnessGoal=id=>({id,type:"strength",label:"",skillTarget:"",skillPractice:"",muscleTargets:[],sizeTarget:null,priority:3,frequency:2,exercise:"",metric:"",target:"",baseline:"",load:"",reps:1,path:"",stage:"",activity:"Walking / running",deadline:""});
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
function sessionFor(g,p,day,prior=[]){
 if(g.type==="endurance")return {day,label:dayName[day],goalId:g.id,goal:g.label,activity:g.activity,minutes:p.minutes,exercises:[],guidance:"Choose a comfortable, sustainable pace; adapt intensity and duration to your current ability."};
 if(g.type==="muscle"&&g.muscleTargets?.length){const exercises=targetedMuscleExercises(g,p,prior);return {day,label:dayName[day],goalId:g.id,goal:g.label,minutes:p.minutes,activity:"Targeted resistance training",exercises,guidance:exercises.length?"Exercises ranked by selected muscles, priority, equipment and prior planned coverage. Start conservatively and adjust to recovery.":"No mapped resistance exercise matches the selected muscles and equipment."};}
 if(g.type==="skill"&&g.skillTarget){
 const target=SKILL_BY_ID.get(g.skillTarget),practice=SKILL_BY_ID.get(g.skillPractice)||target;
 if(!practice.exercise)return {day,label:dayName[day],goalId:g.id,goal:g.label,minutes:p.minutes,activity:practice.name,exercises:[],guidance:practice.guidance||"Practise within current ability and review your route grade; do not assume readiness for the target."};
 const exercises=[practice.exercise].filter(name=>supported(name,p.equipment)).map(name=>({name,sets:p.experience==="new"?1:2,measurement:practice.metric==="seconds"?"time":"reps",target:practice.metric==="technique"?"Light, controlled technique practice; choose load with appropriate guidance":skillTargetLabel(practice)+" (milestone, not a required set)",rest:120}));
 return {day,label:dayName[day],goalId:g.id,goal:g.label,minutes:p.minutes,activity:"Skill practice · "+practice.name,exercises,guidance:exercises.length?"Chosen practice stage for "+target.name+". Review technique, actual equipment and recovery; no automatic progression.":"Selected practice needs equipment not selected. Choose another stage."};
 }
 const main=g.stage||g.exercise;
 const selected=[...new Set([...(main?[main]:[]),...(examples[g.type]||examples.general)])].filter(n=>supported(n,p.equipment)).slice(0,p.minutes<35?2:3);
 const sets=p.experience==="new"?1:2;
 return {day,label:dayName[day],goalId:g.id,goal:g.label,minutes:p.minutes,activity:"Resistance / skill practice",exercises:selected.map(name=>({name,sets,measurement:isTimedHold(name)?"time":"reps",target:isTimedHold(name)?"Comfortable controlled holds":g.type==="power"?"Short, controlled explosive sets":g.type==="strength"?"3–6 reps if experienced; otherwise comfortable technique reps":"6–12 comfortable reps",rest:g.type==="strength"||g.type==="power"||g.type==="skill"?120:90})),guidance:main&&!supported(main,p.equipment)?"Goal exercise needs equipment not selected. Review alternatives.":g.type==="skill"?"Practise the current stage while fresh; no automatic promotion.": "Warm up first. Choose manageable load; leave repetitions in reserve and adjust to recovery."};
}
export function buildFitnessWeek(raw){const p=normalizeFitnessPlan(raw);if(!p)return null;const counts=Object.fromEntries(p.goals.map(g=>[g.id,0])),sessions=[];for(const day of p.days){const candidates=p.goals.filter(g=>counts[g.id]<g.frequency).sort((a,b)=>b.priority*(1-counts[b.id]/b.frequency)-a.priority*(1-counts[a.id]/a.frequency)||a.id.localeCompare(b.id));const g=candidates[0];if(!g)continue;counts[g.id]++;sessions.push(sessionFor(g,p,day,sessions));}
 const scores=p.goals.map(g=>({id:g.id,label:g.label,assigned:counts[g.id],desired:g.frequency,score:Math.round(5*counts[g.id]/g.frequency)}));
 const tradeoffs=[];if(p.goals.some(g=>g.type==="endurance")&&p.goals.some(g=>["strength","power","skill"].includes(g.type)))tradeoffs.push("Endurance and strength/power can coexist; avoid demanding endurance immediately before key strength or skill work. Separate hard sessions when practical.");
 if(p.goals.some(g=>g.type==="muscle")&&p.goals.some(g=>g.type==="skill"))tradeoffs.push("Muscle growth and skill practice may support each other, but fatigue can reduce skill quality. Practise skills first or separately.");
 if(p.goals.reduce((n,g)=>n+g.frequency,0)>p.days.length)tradeoffs.push("Requested goal sessions exceed available days. Scores reflect allocated goal-specific sessions, not expected gains.");
 if(p.limitations)tradeoffs.push("Personal limitations are recorded for manual review; the planner does not medically assess them.");
 const arranged=arrangeFitnessSessions(sessions,p.goals);
 return {sessions:arranged,scores,tradeoffs,unused:p.days.length-sessions.length,volume:plannedMuscleVolume(arranged),muscleGoals:p.goals.filter(g=>g.type==="muscle"&&g.muscleTargets.length).map(g=>({id:g.id,label:g.label,targets:targetExposure(arranged,g.muscleTargets)}))};}

// Evidence-backed principles are distinct from app heuristics; no score predicts gains.
export const PLAN_EVIDENCE=[
 ["Specificity / strength","Prioritise the target movement early; heavier resistance improves maximal strength when appropriate.","ACSM 2026","https://pubmed.ncbi.nlm.nih.gov/41843416/"],
 ["Volume / hypertrophy","More weekly working sets can help, with diminishing returns. Direct and indirect work both count; individual tolerance varies.","Pelland et al., 2026","https://pubmed.ncbi.nlm.nih.gov/41343037/"],
 ["Power","Practise fast, technically controlled concentric actions while fresh; avoid fatigue-driven loss of speed.","ACSM 2026","https://pubmed.ncbi.nlm.nih.gov/41843416/"],
 ["Effort","Training closer to failure may favour hypertrophy; failure is not required, and the exact optimal reserve is uncertain.","Robinson et al., 2024","https://pubmed.ncbi.nlm.nih.gov/38970765/"],
 ["Concurrent training","Strength and endurance can coexist; explosive strength may benefit from separating demanding aerobic and resistance sessions.","Schumann et al., 2022","https://pubmed.ncbi.nlm.nih.gov/34757594/"],
 ["Progression","Gradually progress resistance or difficulty as technique and capacity permit. Stage choices and review thresholds are app heuristics.","ACSM 2026","https://pubmed.ncbi.nlm.nih.gov/41843416/"]
];
const isResistance=s=>s&&s.exercises.length>0;
const sharedMuscles=(a,b)=>{if(!isResistance(a)||!isResistance(b))return 0;const groups=s=>new Set(s.exercises.flatMap(e=>Object.entries(muscleProfile(e.name)?.roles||{}).filter(([,v])=>v>=4).map(([k])=>k)));const x=groups(a),y=groups(b);return [...x].filter(k=>y.has(k)).length;};
// Preserve goal allocation and available days; prefer spreading adjacent shared-muscle
// sessions and avoiding endurance immediately before power. These are soft scheduling heuristics.
export function arrangeFitnessSessions(sessions,goals){
 const days=sessions.map(s=>s.day),type=new Map(goals.map(g=>[g.id,g.type]));
 const penalty=ss=>ss.reduce((sum,s,i)=>{const prev=ss[i-1];if(!prev||days[i]-days[i-1]!==1)return sum;return sum+sharedMuscles(prev,s)+(type.get(prev.goalId)==="endurance"&&type.get(s.goalId)==="power"?2:0);},0)+(ss.length>1&&days[0]+7-days.at(-1)===1?sharedMuscles(ss.at(-1),ss[0])+(type.get(ss.at(-1).goalId)==="endurance"&&type.get(ss[0].goalId)==="power"?2:0):0);
 let best=sessions.slice(),cost=penalty(best);
 // At most seven sessions: evaluate pair swaps until none improves the schedule.
 for(let pass=0;pass<7;pass++){let improved=false;for(let i=0;i<best.length;i++)for(let j=i+1;j<best.length;j++){const trial=best.slice();[trial[i],trial[j]]=[trial[j],trial[i]];const next=penalty(trial);if(next<cost){best=trial;cost=next;improved=true;}}if(!improved)break;}
 return best.map((s,i)=>({...s,day:days[i],label:dayName[days[i]]}));
}
// Compare only the same metric and load/rep conditions; use actual logged sets, not
// a target or estimated fatigue. Review suggestions are never automatic increases.
export function goalProgressionReview(rows,g,day="9999-12-31"){
 if(!g.metric||!g.exercise)return null;
 const byDay=new Map(),seen=new Set();
 for(const r of rows||[]){if(!r?.id||seen.has(r.id))continue;seen.add(r.id);const result=comparableGoalProgress([r],g,day);if(!result?.record)continue;const old=byDay.get(r.day);if(old===undefined||result.current>old)byDay.set(r.day,result.current);}
 const history=[...byDay.entries()].sort((a,b)=>a[0].localeCompare(b[0])).slice(-3);
 if(history.length<2)return {history,message:"More comparable logged sessions are needed before suggesting progression."};
 const recent=history.at(-1)[1],previous=history.at(-2)[1];
 let message=recent<previous?"Latest comparable performance fell. Review recovery, technique and load before increasing difficulty.":recent>previous?"Comparable performance improved. Repeat with good technique; consider a small progression only if recovery and effort allow.":"Comparable performance is stable. Review technique, effort and recovery before changing the programme.";
 if(recent>=g.target&&previous>=g.target)message="Target reached in two comparable sessions. If technique and recovery are good, review a small next target or progression stage.";
 return {history,message};
}
export function plannedMuscleVolume(sessions){
 const totals=new Map();
 for(const s of sessions)for(const e of s.exercises||[]){if(e.measurement==="time")continue;for(const [id,role] of Object.entries(muscleProfile(e.name)?.roles||{})){if(role>=4)totals.set(id,(totals.get(id)||0)+e.sets);else if(role>=2)totals.set(id,(totals.get(id)||0)+e.sets*.5);}}
 return [...totals].map(([id,sets])=>({id,sets})).sort((a,b)=>b.sets-a.sets||a.id.localeCompare(b.id));
}
