import {variantKey,variantLabel} from "./exerciseVariants.js";
import {isPracticeSet} from "./setEffortModel.js";
import {estimatedMax} from "./strengthProgressionModel.js";
// Use the exact logged movement name, load convention and recorded technique.
// Different attachments, tempo, side, and unspecified techniques stay separate.
const nameKey=n=>String(n||"").trim().toLowerCase().replace(/\s+/g," ");
export const recordExerciseKey=r=>JSON.stringify([nameKey(r.name),r.loadType,variantKey(r.name,r.variant)]);
const validDay=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T00:00:00Z"))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;
const dateMs=d=>Date.parse(d+"T00:00:00Z");
const dayString=t=>new Date(t).toISOString().slice(0,10);
const shift=(d,n)=>dayString(dateMs(d)+n*86400000);
const weekOf=d=>shift(d,-((new Date(dateMs(d)).getUTCDay()+6)%7));
const compare=(a,b)=>a.startMs-b.startMs||Date.parse(a.createdAt)-Date.parse(b.createdAt)||a.id.localeCompare(b.id);
export function eligibleRecordSets(rows,{to="9999-12-31",now=Date.now()}={}){
 const seen=new Set();
 return (rows||[]).filter(r=>{
  if(!r||r.type!=="strength"||typeof r.id!=="string"||!r.id||seen.has(r.id)||!nameKey(r.name)||!validDay(r.day)||r.day>to||!Number.isFinite(r.startMs)||r.startMs>now||!Number.isFinite(Date.parse(r.createdAt))||Date.parse(r.createdAt)>now||!Number.isInteger(r.reps)||r.reps<1||r.reps>500||!["external","assisted","bodyweight"].includes(r.loadType)||r.loadType!=="bodyweight"&&(!Number.isFinite(r.kg)||r.kg<0||r.kg>1000)||isPracticeSet(r))return false;
  seen.add(r.id);return true;
 }).sort(compare);
}
const metrics=r=>{
 const values=[];
 if(r.loadType==="bodyweight")values.push(["reps",r.reps,false]);
 else if(r.loadType==="assisted")values.push(["assistance:"+r.reps,r.kg,true]);
 else {
  if(r.kg>0){values.push(["load",r.kg,false],["rep:"+r.reps,r.kg,false]);if(r.reps===1)values.push(["single",r.kg,false]);}
  const est=estimatedMax(r);if(est!==null&&Number.isFinite(est))values.push(["estimate",est,false]);
 }
 return values;
};
export const recordLabel=k=>k==="load"?"Heaviest load":k==="single"?"Best single":k==="estimate"?"Estimated 1RM":k==="reps"?"Most reps":k.startsWith("assistance:")?"Least assistance · "+k.split(":")[1]+" reps":"Best "+k.split(":")[1]+"-rep load";
export function personalRecords(rows,options={}){
 const sets=eligibleRecordSets(rows,options),groups=new Map(),events=[],bySet=new Map();
 for(const r of sets){
  const key=recordExerciseKey(r);
  if(!groups.has(key))groups.set(key,{key,name:r.name,loadType:r.loadType,variant:r.variant,technique:variantLabel(r.name,r.variant),sets:0,records:new Map(),latest:r});
  const g=groups.get(key);g.sets++;g.latest=r;
  for(const [metric,value,lower] of metrics(r)){
   const old=g.records.get(metric);
   if(old&&!(lower?value<old.value-1e-8:value>old.value+1e-8))continue;
   const record={key,metric,value,lower,unit:metric==="reps"?"reps":"kg",row:r,previous:old?.value??null};
   g.records.set(metric,record);
   // A first observation is a baseline, not an improvement.
   if(old){events.push(record);const list=bySet.get(r.id)||[];list.push(record);bySet.set(r.id,list);}
  }
 }
 return {groups:[...groups.values()].sort((a,b)=>compare(b.latest,a.latest)),events:events.reverse(),bySet};
}
// Keep volume in the recorded load convention. No doubling dumbbells, adding
// body mass or treating assistance as resistance.
export function volumeHistory(rows,key,{to,days=56,now=Date.now()}={}){
 if(!validDay(to)||!Number.isInteger(days)||days<1||days>366)return [];
 const from=shift(to,1-days),first=weekOf(from),last=weekOf(to),weeks=new Map();
 for(let d=first;d<=last;d=shift(d,7))weeks.set(d,{day:d,sets:0,reps:0,kgReps:0,unclassified:0,partial:d<from||shift(d,6)>to});
 for(const r of eligibleRecordSets(rows,{to,now})){
  if(r.day<from||recordExerciseKey(r)!==key)continue;
  const w=weeks.get(weekOf(r.day));if(!w)continue;
  w.sets++;w.reps+=r.reps;if(r.loadType==="external")w.kgReps+=r.kg*r.reps;if(!r.setType)w.unclassified++;
 }
 return [...weeks.values()];
}
