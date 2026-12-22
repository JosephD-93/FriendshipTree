import {normalizeVariant} from "./exerciseVariants.js";
import {muscleProfile,muscleTraining} from "./muscleTrainingModel.js";
export const STRENGTH_GOAL_KEY="ft_strength_goal_v1";
export const STRENGTH_GOALS={
 deadlift:{label:"Conventional deadlift",names:["Deadlift (Barbell)","Conventional Deadlift"],groups:[["glutes","Hip extension",["Romanian Deadlift","Hip Thrust"]],["hamstrings","Hip extension and knee flexion",["Romanian Deadlift","Leg Curl"]],["back","Trunk and upper-back support",["Back Extension","Bent-over Row (Barbell)"]],["forearms","Grip",["Farmer Carry","Dead Hang"]],["quads","Knee extension",["Squat (Barbell)","Leg Press"]],["core","Bracing",["Pallof Press","Plank"]],["adductors","Hip extension and stability",["Squat (Barbell)"]]]},
 squat:{label:"Barbell back squat",names:["Squat (Barbell)","High-bar Squat","Low-bar Squat"],groups:[["quads","Knee extension",["Leg Press","Leg Extension"]],["glutes","Hip extension",["Hip Thrust","Bulgarian Split Squat"]],["adductors","Hip extension and stability",["Hip Adduction","Goblet Squat"]],["core","Bracing",["Pallof Press","Plank"]],["back","Trunk support",["Back Extension"]]]},
 bench:{label:"Barbell bench press",names:["Bench Press (Barbell)"],groups:[["chest","Horizontal pressing",["Bench Press (Dumbbell)","Cable Fly"]],["triceps","Elbow extension",["Triceps Pushdown","Overhead Triceps Extension"]],["shoulders","Shoulder flexion and stability",["Shoulder Press (Dumbbell)","Face Pull"]],["back","Upper-back support",["Seated Cable Row"]]]}
};
const validDate=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T00:00:00Z"))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;
export function normalizeStrengthGoal(raw){
 if(!raw||!Object.hasOwn(STRENGTH_GOALS,raw.lift)||!Number.isFinite(raw.kg)||raw.kg<=0||raw.kg>1000)return null;
 if(raw.deadline&&!validDate(raw.deadline))return null;
 const targets={};for(const [id] of STRENGTH_GOALS[raw.lift].groups){const n=raw.targets?.[id];if(typeof n==="number"&&Number.isFinite(n)&&n>0&&n<=100)targets[id]=n}
 return {lift:raw.lift,kg:raw.kg,deadline:raw.deadline||"",targets};
}
export function readStrengthGoal(storage=globalThis.localStorage){try{return normalizeStrengthGoal(JSON.parse(storage.getItem(STRENGTH_GOAL_KEY)||"null"))}catch{return null}}
export function saveStrengthGoal(raw,storage=globalThis.localStorage){const g=normalizeStrengthGoal(raw);if(!g)throw Error("Choose a lift, positive target weight and valid date");storage.setItem(STRENGTH_GOAL_KEY,JSON.stringify(g));return g}
export function matchesGoalLift(r,lift){const template=STRENGTH_GOALS[lift];if(!template||!template.names.includes(muscleProfile(r.name)?.name))return false;const v=normalizeVariant(r.name,r.variant);if(!v)return true;return lift==="deadlift"?v.style==="conventional"&&v.start==="floor"&&v.side==="bilateral"&&v.range==="full":lift==="bench"?v.angle==="flat"&&v.range==="full": ["high","low"].includes(v.position)&&v.depth!=="partial"&&v.range==="full";}
export function strengthGoalProgress(rows,goal,{from,to,now=Date.now()}){
 const g=normalizeStrengthGoal(goal);if(!g)return null;const template=STRENGTH_GOALS[g.lift],history=[],seen=new Set();
 for(const r of rows){if(r.type!=="strength"||!r.id||seen.has(r.id)||r.day>to||!validDate(r.day)||!Number.isFinite(Date.parse(r.createdAt))||Date.parse(r.createdAt)>now||r.loadType!=="external"||!Number.isFinite(r.kg)||r.kg<=0||!Number.isInteger(r.reps)||r.reps<1||!matchesGoalLift(r,g.lift))continue;seen.add(r.id);history.push(r);}
 const bestSingle=history.filter(r=>r.reps===1).sort((a,b)=>b.kg-a.kg||b.day.localeCompare(a.day))[0]||null;
 // A recorded multi-rep set is evidence of load lifted, not a maximal attempt.
 // No estimated maximum or deadline forecast without effort/test information.
 const bestLoad=history.slice().sort((a,b)=>b.kg-a.kg||b.reps-a.reps)[0]||null;
 const weekly=muscleTraining(rows,{from,to,now,mode:"working"});
 const groups=template.groups.map(([id,role,examples])=>({id,role,examples,sets:weekly.groups[id]?.sets||0,target:g.targets[id]??null}));
 const latest=history.slice().sort((a,b)=>b.day.localeCompare(a.day)||b.createdAt.localeCompare(a.createdAt))[0]||null;
 return {bestSingle,bestLoad,latest,achieved:!!bestLoad&&bestLoad.kg>=g.kg,weekly,exactSets:history.filter(r=>r.day>=from).length,groups};
}
