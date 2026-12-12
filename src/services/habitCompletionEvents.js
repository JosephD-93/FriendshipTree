// Daily, bounded evidence of explicit in-app + actions. Snapshots remain
// authoritative; untracked writes/legacy clients never imply independent events.
export const HABIT_EVENT_KEY="ft_habit_completion_events_v1";
const LIMIT=256;
const validKey=k=>typeof k==="string"&&k.length>0&&k.length<=200&&!["__proto__","prototype","constructor"].includes(k);
const uuid=id=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export function validateHabitLedger(ledger,day){
 if(!ledger||ledger.day!==day||typeof ledger.blocked!=="boolean"||!Array.isArray(ledger.events)||ledger.events.length>LIMIT)throw Error("Invalid habit completion ledger");
 const ids=new Set();
 for(const e of ledger.events){
  if(!e||!uuid(e.id)||ids.has(e.id)||!validKey(e.list)||!validKey(e.category))throw Error("Invalid habit completion event");
  ids.add(e.id);
 }
 return {day,blocked:ledger.blocked,events:ledger.events.map(({id,list,category})=>({id,list,category})).sort((a,b)=>a.id.localeCompare(b.id))};
}
export function readHabitLedger(storage,day){
 try{
  const value=JSON.parse(storage.getItem(HABIT_EVENT_KEY)||"null");
  return value?.day===day?validateHabitLedger(value,day):{day,blocked:false,events:[]};
 }catch{return {day,blocked:true,events:[]};}
}
export function blockHabitLedger(storage,day){
 try{const ledger=readHabitLedger(storage,day);storage.setItem(HABIT_EVENT_KEY,JSON.stringify({...ledger,blocked:true}));}catch{}
}
export function recordHabitCompletion(storage,day,list,category,makeId=()=>globalThis.crypto.randomUUID()){
 try{
  const ledger=readHabitLedger(storage,day);
  if(ledger.blocked)return false;
  if(ledger.events.length>=LIMIT){blockHabitLedger(storage,day);return false;}
  const next=validateHabitLedger({...ledger,events:[...ledger.events,{id:makeId(),list,category}]},day);
  storage.setItem(HABIT_EVENT_KEY,JSON.stringify(next));return true;
 }catch{blockHabitLedger(storage,day);return false;}
}
const index=ledger=>new Map((ledger?.events||[]).map(e=>[e.id,e]));
const key=e=>JSON.stringify([e.list,e.category]);
const counts=(rows,base)=>{const out=new Map();for(const [id,e] of rows)if(!base.has(id))out.set(key(e),(out.get(key(e))||0)+1);return out;};
const at=(state,list,cat)=>state?.today?.[list]?.[cat]??0;
const definition=(state,list,cat)=>state?.lists?.find(l=>l.id===list)?.categories?.find(c=>c.id===cat);
export function reconcileCompletionEvidence(base,local,remote,equal){
 const day=local.resetDay, l=local.eventLedger,r=remote.eventLedger,b=base?.resetDay===day?base.eventLedger:null;
 if(!l&&!r)return {todayLocal:local.today,todayRemote:remote.today};
 const li=index(l),ri=index(r),bi=index(b),all=new Map([...li]);
 let blocked=!l||!r||!!l.blocked||!!r.blocked;
 for(const [id,e] of ri){if(all.has(id)&&!equal(all.get(id),e))throw Error("Habit completion event identity differs; both copies retained");all.set(id,e);}
 for(const [id,e] of bi)if(!equal(li.get(id),e)||!equal(ri.get(id),e))blocked=true;
 if(all.size>LIMIT)blocked=true;
 // Never discard evidence to claim that a partially tracked day is complete.
 const ledger={day,blocked,events:all.size>LIMIT?[]:[...all.values()].sort((a,b)=>a.id.localeCompare(b.id))};
 const todayLocal=structuredClone(local.today),todayRemote=structuredClone(remote.today);
 if(!blocked&&b&&!b.blocked&&base?.resetDay===day){
  const lc=counts(li,bi),rc=counts(ri,bi),uc=counts(all,bi);
  for(const [k,n] of uc){
   const [list,cat]=JSON.parse(k),old=at(base,list,cat),x=at(local,list,cat),y=at(remote,list,cat);
   const def=definition(base,list,cat);
   // Binary completions and changed targets/point rules retain snapshot semantics.
   if(!def||!(def.target>1)||!equal(def,definition(local,list,cat))||!equal(def,definition(remote,list,cat)))continue;
   if(![old,x,y,old+n].every(v=>Number.isSafeInteger(v)&&v>=0))continue;
   if(x!==old+(lc.get(k)||0)||y!==old+(rc.get(k)||0))continue;
   (todayLocal[list]??={})[cat]=old+n;
   (todayRemote[list]??={})[cat]=old+n;
  }
 }
 return {todayLocal,todayRemote,eventLedger:ledger};
}
