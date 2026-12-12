// Keep the existing singleton wire format. Reconcile its constituent records
// without summing cumulative counts or recalculating historical scores.
import {reconcileCompletionEvidence} from "./habitCompletionEvents.js";
import {validateHabitRecords} from "../design/healthRecordSyncModel.js";
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const own=(v,k)=>v!=null&&Object.hasOwn(v,k);
const read=(v,k)=>own(v,k)?v[k]:undefined;
const safe=k=>!["__proto__","constructor","prototype"].includes(k);
export function reconcileHabitState({base,local,remote,choices={},equal}){
 const l=validateHabitRecords(local),r=validateHabitRecords(remote),b=base?.length?validateHabitRecords(base):null;
 if(l.resetDay!==r.resetDay)throw Error("Habit days differ; finish daily rollover on both devices before syncing.");
 const conflicts=[];
 const choose=(path,x,y,old)=>{
  const id=JSON.stringify(path),choice=read(choices,id);
  if(choice==="local")return x;
  if(choice==="remote")return y;
  conflicts.push({id,path,local:x,remote:y,base:old});
  return undefined;
 };
 const merge=(path,old,x,y,forceChoice=false)=>{
  if(equal(x,y))return x;
  if(!forceChoice){
   if(equal(x,old))return y;
   if(equal(y,old))return x;
  }
  // Recurse only through actual maps; a deleted map versus an edited map is
  // an explicit conflict. Missing keys in a first exchange are not deletions.
  if(object(x)&&object(y)&&(old===undefined||object(old))&&!forceChoice){
   const pairs=[];
   for(const key of new Set([...Object.keys(old||{}),...Object.keys(x),...Object.keys(y)])){
    if(!safe(key))throw Error("Invalid habit key");
    const value=merge([...path,key],read(old,key),read(x,key),read(y,key));
    if(value!==undefined)pairs.push([key,value]);
   }
   return Object.fromEntries(pairs);
  }
  return choose(path,x,y,old);
 };
 const index=lists=>{
  const map=new Map();
  for(const list of lists){
   if(!list.id||!safe(list.id)||map.has(list.id))throw Error("Duplicate or invalid habit list ID");
   map.set(list.id,list);
  }
  return map;
 };
 const li=index(l.lists),ri=index(r.lists),bi=index(b?.lists||[]),merged=new Map();
 for(const id of new Set([...li.keys(),...ri.keys(),...bi.keys()])){
  // List definitions are atomic: don't accidentally change target/category relationships.
  const x=li.get(id),y=ri.get(id),old=bi.get(id);
  const v=equal(x,y)?x:equal(x,old)?y:equal(y,old)?x:choose(["lists",id],x,y,old);
  if(v!==undefined)merged.set(id,v);
 }
 const common=[...bi.keys()].filter(id=>li.has(id)&&ri.has(id)),set=new Set(common);
 const order=map=>[...map.keys()].filter(id=>set.has(id));
 const lo=order(li),ro=order(ri),lc=!equal(lo,common),rc=!equal(ro,common);
 const preferred=lc&&rc&&!equal(lo,ro)?choose(["listOrder"],[...li.keys()],[...ri.keys()],[...bi.keys()]):lc?[...li.keys()]:[...ri.keys()];
 const lists=[...new Set([...(preferred||[]),...li.keys(),...ri.keys(),...merged.keys()])].filter(id=>merged.has(id)).map(id=>merged.get(id));
 // A baseline from yesterday cannot establish the meaning of today's counts.
 // Historic days still have their normal common baseline.
 const evidence=reconcileCompletionEvidence(b,l,r,equal);
 const today=merge(["today"],b?.resetDay===l.resetDay?b.today:undefined,evidence.todayLocal,evidence.todayRemote);
 const history=merge(["history"],b?.history,l.history,r.history);
 const scores={};
 for(const key of new Set([...Object.keys(b?.scores||{}),...Object.keys(l.scores),...Object.keys(r.scores)])){
  if(!safe(key))throw Error("Invalid habit score key");
  const x=read(l.scores,key),y=read(r.scores,key),old=read(b?.scores,key);
  // A score is cumulative and not additive. Review differing stored scores
  // even when one equals the base, because progress can be merged from both sides.
  const value=merge(["scores",key],old,x,y,x!==undefined&&y!==undefined&&!equal(x,y));
  if(value!==undefined)scores[key]=value;
 }
 if(conflicts.length)return {ok:false,conflicts};
 const records=[{id:"habits",lists,today,history,scores,resetDay:l.resetDay,...(evidence.eventLedger?{eventLedger:evidence.eventLedger}:{})}];
 validateHabitRecords(records);
 return {ok:true,records};
}
export function habitConflictLabel(path,lists=[]){
 const name=id=>lists.find(l=>l.id===id)?.name||id;
 const category=(id,cat)=>lists.find(l=>l.id===id)?.categories?.find(c=>c.id===cat)?.label||cat;
 const [type,a,b,c]=path;
 if(type==="listOrder")return "Habit list order";
 if(type==="lists")return "List settings · "+name(a);
 if(type==="scores")return "Accumulated score · "+name(a);
 if(type==="today")return ["Today",a&&name(a),b&&category(a,b)].filter(Boolean).join(" · ");
 if(type==="history")return [a||"History",b&&name(b),c&&category(b,c)].filter(Boolean).join(" · ");
 return path.join(" · ");
}
