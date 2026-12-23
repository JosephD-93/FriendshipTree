// Curated qualitative benefits, not measurements or prescriptions.
import {OLYMPIC_LIFTS,olympicLift,OLYMPIC_ALIASES} from "./olympicWeightlifting.js";
import {muscleProfile,muscleNameKey} from "./muscleTrainingModel.js";
export const ABILITIES={strength:"Strength",endurance:"Muscular endurance",aerobic:"Aerobic fitness",balance:"Balance",trunk:"Trunk control",ankle:"Foot and ankle capacity",singleLeg:"Single-leg control",wrist:"Wrist loading tolerance",overhead:"Overhead control",mobility:"Active mobility",power:"Power",coordination:"Coordination",grip:"Grip capacity"};
export const GOALS=[["running","Running",["aerobic","ankle","singleLeg","strength","endurance"]],["handstand","Handstands",["wrist","overhead","balance","trunk","coordination"]],["gymnastics","Gymnastics",["strength","power","mobility","coordination","trunk","overhead"]],["longevity","Functional health",["strength","aerobic","balance","mobility","trunk"]],["climbing","Climbing",["grip","strength","trunk","coordination"]]];
const entries=[
 ["Single-leg Romanian Deadlift",["strength","singleLeg","balance","trunk"],"Controlled single-leg hinge challenges hip control and posterior-chain strength."],
 ["Single-leg Calf Raise",["ankle","strength","endurance"],"Builds calf capacity; endurance depends on loading and repetitions."],
 ["Seated Calf Raise",["ankle","strength"],"Loads the soleus with the knee bent."],
 ["Step-up",["singleLeg","strength","balance"],"Practises controlled single-leg loading."],
 ["Tibialis Raise",["ankle","strength"],"Strengthens ankle dorsiflexors."],
 ["Bird Dog",["trunk","coordination","balance"],"Practises trunk control while moving opposite limbs."],
 ["Dead Bug",["trunk","coordination"],"Practises trunk control with moving limbs."],
 ["Plank",["trunk","endurance"],"Practises sustained trunk bracing."],
 ["Side Plank",["trunk","endurance"],"Challenges lateral trunk control."],
 ["Suitcase Carry",["trunk","grip","strength"],"Challenges lateral trunk control with asymmetric loading."],
 ["Pike Push-up",["overhead","strength","trunk"],"Develops pressing strength in an overhead-oriented position."],
 ["Wall Handstand",["wrist","overhead","trunk","coordination"],"Supported inversion practises alignment and gradual wrist loading."],
 ["Handstand Balance Practice",["wrist","overhead","balance","coordination","trunk"],"Skill practice challenges balance and alignment; use a safe progression."],
 ["Wrist Rocks",["wrist","mobility"],"Practises controlled wrist loading through a comfortable range."],
 ["Wall Slide",["overhead","mobility"],"Practises controlled overhead shoulder movement."],
 ["Thoracic Rotation",["mobility","coordination"],"Practises comfortable controlled thoracic rotation."],
 ["Ankle Knee-to-wall",["mobility","ankle"],"Practises ankle dorsiflexion in a controlled range."],
 ["Single-leg Balance",["balance","singleLeg"],"Practises balance with a safe support nearby."],
 ["Hollow Hold",["trunk","endurance"],"Practises sustained gymnastics body-line control."],
 ["Dead Hang",["grip","endurance","overhead"],"Challenges grip and overhead tolerance."],
 ["Kettlebell Swing",["power","strength","coordination"],"Practises rapid hip extension when technique and intent support it."],
 ["Easy Run",["aerobic","endurance","ankle"],"Gradual running exposure develops aerobic fitness and repeated loading tolerance."],
 ["Walking",["aerobic","endurance"],"Sustained walking can support aerobic fitness depending on pace."],
 ["Climbing",["grip","coordination","strength"],"Climbing challenges grip and movement coordination."],
 ["Swimming",["aerobic","endurance"],"Sustained swimming can support aerobic fitness depending on intensity."]
];
export const BENEFIT_EXERCISES=[...entries,...OLYMPIC_LIFTS.map(e=>[e.name,e.abilities,e.reason]),["Push Press",["strength","power","coordination","overhead","trunk"],"Leg drive followed by overhead pressing."]].map(([name,abilities,reason])=>({name,abilities,reason}));
const exact=new Map(BENEFIT_EXERCISES.map(e=>[muscleNameKey(e.name),e]));
export function exerciseBenefits(name,variant){
 const e=exact.get(muscleNameKey(name))||exact.get(muscleNameKey(OLYMPIC_ALIASES.find(([alias])=>muscleNameKey(alias)===muscleNameKey(name))?.[1]));if(e)return e;
 const p=muscleProfile(name,variant);if(!p)return null;
 const abilities=["strength"];if(p.pattern==="Trunk stability"||p.pattern==="Anti-rotation")abilities.push("trunk");
 if(p.pattern==="Grip")abilities.push("grip");if(p.pattern==="Ankle plantarflexion"||p.pattern==="Ankle dorsiflexion")abilities.push("ankle");
 if(p.pattern==="Vertical push")abilities.push("overhead");
 return {name,abilities,reason:"Potential benefits of this movement pattern; adaptation depends on technique, dose and progression."};
}
export function goalExposure(rows,{from,to,now=Date.now()}={}){
 const byAbility={},seen=new Set();
 for(const r of rows||[]){if(!r?.id||seen.has(r.id)||!r.day||r.day<from||r.day>to||!Number.isFinite(Date.parse(r.createdAt))||Date.parse(r.createdAt)>now)continue;seen.add(r.id);
 if(r.type!=="strength"||!Number.isInteger(r.reps)||r.reps<1||r.setType==="warmup")continue;
 const p=exerciseBenefits(r.name,r.variant);if(!p)continue;
 for(const id of p.abilities){const days=byAbility[id]??=new Set();days.add(r.day);}
 }return Object.fromEntries(Object.entries(byAbility).map(([id,days])=>[id,days.size]));
}
export function goalSuggestions(goalIds,exposure){
 const wanted=new Set(GOALS.filter(([id])=>goalIds.includes(id)).flatMap(g=>g[2]));
 return BENEFIT_EXERCISES.filter(e=>!olympicLift(e.name)).map(e=>({...e,missing:e.abilities.filter(a=>wanted.has(a)&&!exposure[a])})).filter(e=>e.missing.length).sort((a,b)=>b.missing.length-a.missing.length||a.name.localeCompare(b.name)).slice(0,5);
}
