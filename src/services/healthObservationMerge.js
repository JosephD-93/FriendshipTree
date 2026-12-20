import {unionGoogleSwimObservations} from "./swimObservationMerge.js";
// Provider observations are not user-authored deletion logs. Never sum
// overlapping aggregates, and never infer a source from a device or fetch time.
const own=(v,k)=>v&&Object.hasOwn(v,k);
const validOrigin=v=>typeof v==="string"&&v.length>0&&v.length<=200;
export function sleepOrigins(s){
 return [...new Set([...(Array.isArray(s?.origins)?s.origins:[]),s?.origin].filter(validOrigin))].sort();
}
export function sleepObservationKey(s){
 const start=Date.parse(s?.start),end=Date.parse(s?.end);
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw Error("Invalid sleep observation");
 const state=String(s.state||"asleep").toLowerCase().replace(/^core$/,"light");
 return JSON.stringify([start,end,state]);
}
export function combineEquivalentSleep(a,b){
 const origins=[...new Set([...sleepOrigins(a),...sleepOrigins(b)])].sort();
 const result={...a};delete result.origin;delete result.origins;
 if(origins.length)result.origins=origins;
 return result;
}
export function uniqueSleepObservations(rows){
 const found=new Map();
 for(const row of rows){
  const key=sleepObservationKey(row),old=found.get(key);
  found.set(key,old?combineEquivalentSleep(old,row):row);
 }
 return [...found.values()].sort((a,b)=>Date.parse(a.start)-Date.parse(b.start)||Date.parse(a.end)-Date.parse(b.end)||sleepObservationKey(a).localeCompare(sleepObservationKey(b)));
}
const measured=(collection,r)=>r&&own(r,"value")&&r.value!==null&&r.value!==undefined&&(collection!=="sleepArchive"||Array.isArray(r.value)&&r.value.length>0);
export function verifyGoogleOwners(...groups){
 const owners=new Set();
 for(const rows of groups)for(const row of rows||[]){
  if(typeof row.owner!=="string"||!row.owner.trim()||row.owner.length>=500)throw Error("Google Health source identity is missing; no health data overwritten");
  owners.add(row.owner);
 }
 if(owners.size>1)throw Error("Different Google Health accounts; no health data overwritten");
}
function safeSleepUnion(a,b){
 const keys=new Set(a.map(sleepObservationKey)),incoming=b.filter(s=>!keys.has(sleepObservationKey(s)));
 // Identical samples (including alternate timezone notation) are one
 // observation. Distinct intervals may be joined only if they do not overlap.
 for(const x of incoming)if(a.some(y=>Date.parse(x.start)<Date.parse(y.end)&&Date.parse(y.start)<Date.parse(x.end)))return null;
 return uniqueSleepObservations([...a,...b]);
}
function comparableSources(a,b){
 const x=new Set(a.flatMap(sleepOrigins)),y=new Set(b.flatMap(sleepOrigins));
 return x.size===1&&y.size===1&&[...x].every(v=>y.has(v))&&a.every(s=>sleepOrigins(s).length===1)&&b.every(s=>sleepOrigins(s).length===1);
}
export function reconcileHealthObservations({collection,base,local,remote,equal}){
 if(collection==="googleHistory")verifyGoogleOwners(base,local,remote);
 const li=new Map(local.map(r=>[String(r.id),r])),ri=new Map(remote.map(r=>[String(r.id),r])),bi=new Map((base||[]).map(r=>[String(r.id),r]));
 const resolved=new Map(),conflicts=[];
 for(const id of new Set([...li.keys(),...ri.keys(),...bi.keys()])){
  const l=li.get(id),r=ri.get(id),b=bi.get(id);
  if(!measured(collection,l)||!measured(collection,r)){
   const record=measured(collection,l)?l:measured(collection,r)?r:measured(collection,b)?b:null;
   if(record)resolved.set(id,record);
   continue;
  }
  if(collection==="googleHistory"&&(l.field==="swims"||r.field==="swims")){const union=unionGoogleSwimObservations(...(Array.isArray(b?.value)?[b.value]:[]),l.value,r.value);if(union){resolved.set(id,{...l,value:union});continue;}conflicts.push({id,base:b||null,local:l,remote:r});continue;}
  if(equal(l,r))continue;
  if(collection==="sleepArchive"){
   const union=safeSleepUnion(l.value,r.value);
   if(union){resolved.set(id,{...l,value:union});continue;}
   // A verified same-source revision may replace a common-base observation.
   // Unknown legacy provenance or differing sources cannot prove replacement.
   if(comparableSources(l.value,r.value)&&b&&(equal(l,b)||equal(r,b)))continue;
   conflicts.push({id,base:b||null,local:l,remote:r});
  }
 }
 if(conflicts.length)return {ok:false,conflicts};
 const substitute=rows=>{const ids=new Set(rows.map(r=>String(r.id)));return rows.map(r=>resolved.get(String(r.id))||r).concat([...resolved].filter(([id])=>!ids.has(id)).map(([,r])=>r));};
 return {ok:true,local:substitute(local),remote:substitute(remote)};
}
