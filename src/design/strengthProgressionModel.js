import {supportsVariant,variantKey} from "./exerciseVariants.js";
import {muscleNameKey,muscleProfile} from "./muscleTrainingModel.js";
import {isPracticeSet,perceivedEffort} from "./setEffortModel.js";
const exerciseKey=n=>muscleNameKey(muscleProfile(n)?.name||n);
// Epley estimate only for short, explicitly near-limit external-load sets.
// A coarse "hard" rating cannot establish a numerical RIR.
export function estimatedMax(r){
 if(r.type!=="strength"||r.loadType!=="external"||!(r.kg>0)||!Number.isInteger(r.reps)||r.reps<1||isPracticeSet(r))return null;
 const rir=Number.isInteger(r.rir)&&r.rir>=0&&r.rir<=2?r.rir:perceivedEffort(r)==="max"?0:null;
 if(rir===null||r.reps+rir>10)return null;
 const n=r.reps+rir;
 return n===1?r.kg:r.kg*(1+n/30);
}
export function progressionSeries(rows,{name,loadType="external",mode="load",reps=5,from="",to="9999-12-31",now=Date.now(),names,variant,exactName=false}={}){
 const keyFor=exactName?n=>String(n||"").trim().toLowerCase().replace(/\s+/g," "):exerciseKey;
 const keys=new Set((names||[name]).map(keyFor)),seen=new Set(),days=new Map(),weeks=new Set();let sets=0,rated=0;
 for(const r of rows){
  if(r.type!=="strength"||!r.id||seen.has(r.id)||!keys.has(keyFor(r.name))||r.loadType!==loadType||supportsVariant(name)&&variantKey(r.name,r.variant)!==variantKey(name,variant)||r.day<from||r.day>to||!Number.isFinite(Date.parse(r.createdAt))||Date.parse(r.createdAt)>now||!Number.isInteger(r.reps)||r.reps<1||isPracticeSet(r))continue;
  seen.add(r.id);sets++;if(perceivedEffort(r))rated++;
  const d=new Date(r.day+"T12:00:00Z");if(Number.isFinite(+d)){d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);weeks.add(d.toISOString().slice(0,10))}
  let value=null;
  if(mode==="estimate")value=estimatedMax(r);
  else if(mode==="reps"&&loadType==="bodyweight")value=r.reps;
  else if(mode==="load"&&r.reps===reps&&loadType!=="bodyweight"&&Number.isFinite(r.kg))value=r.kg;
  else if(mode==="single"&&r.reps===1&&loadType==="external"&&Number.isFinite(r.kg))value=r.kg;
  if(value===null)continue;
  const old=days.get(r.day),lower=loadType==="assisted"&&mode==="load";
  if(!old||(lower?value<old.value:value>old.value))days.set(r.day,{day:r.day,value,kg:r.kg,reps:r.reps,effort:perceivedEffort(r),id:r.id});
 }
 return {points:[...days.values()].sort((a,b)=>a.day.localeCompare(b.day)),sets,rated,weeks:weeks.size};
}
