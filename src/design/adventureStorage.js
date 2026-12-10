import {mergePoints} from "./adventureModel.js";
import {dedupeFitIntervals} from "./fitHistory.js";
const DB="ft_adventure_local_v1";const META="syncMeta";const revision=()=>Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)+"-"+Math.random().toString(36).slice(2);export const ADVENTURE_EVENT="ft-adventure-data-changed";
function open(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,5);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains("fitMotion"))d.createObjectStore("fitMotion",{keyPath:"day"});if(!d.objectStoreNames.contains("timelineJourneys"))d.createObjectStore("timelineJourneys",{keyPath:"day"});if(!d.objectStoreNames.contains("nativeDays"))d.createObjectStore("nativeDays",{keyPath:"day"});if(!d.objectStoreNames.contains("days"))d.createObjectStore("days",{keyPath:"day"});if(!d.objectStoreNames.contains("regions"))d.createObjectStore("regions",{keyPath:"id"});if(!d.objectStoreNames.contains(META)){const m=d.createObjectStore(META);m.put(revision(),"days");m.put(revision(),"regions");}};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function transact(store,mode,work){const db=await open();try{return await new Promise((resolve,reject)=>{const tracks=mode==="readwrite"&&store!==META&&store!=="nativeDays"&&store!=="timelineJourneys"&&store!=="fitMotion";const tx=db.transaction(tracks?[store,META]:store,mode),s=tx.objectStore(store);if(tracks)tx.objectStore(META).put(revision(),store);let result;tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error("Storage transaction aborted"));try{work(s,v=>{result=v})}catch(e){tx.abort();reject(e)}})}finally{db.close()}}
const readDay=(store,day)=>transact(store,"readonly",(s,set)=>{const r=s.get(day);r.onsuccess=()=>set(r.result?.points||[])});
export const getDay=async day=>mergePoints(await readDay("days",day),(await readDay("nativeDays",day)).filter(p=>p.t>=Date.now()-30*86400000));
export const getRegions=()=>transact("regions","readonly",(s,set)=>{const r=s.getAll();r.onsuccess=()=>set(r.result||[])});
export async function savePaths(days){await transact("days","readwrite",s=>{for(const d of days){const r=s.get(d.day);r.onsuccess=()=>s.put({day:d.day,points:mergePoints(r.result?.points||[],d.points)});}});window.dispatchEvent(new Event(ADVENTURE_EVENT));}
export async function saveRegion(region){await transact("regions","readwrite",s=>s.put(region));window.dispatchEvent(new Event(ADVENTURE_EVENT));}
export async function deleteRegion(id){await transact("regions","readwrite",s=>s.delete(id));window.dispatchEvent(new Event(ADVENTURE_EVENT));}
export async function clearPaths(){await transact("days","readwrite",s=>s.clear());window.dispatchEvent(new Event(ADVENTURE_EVENT));}

export const getDays=()=>transact("days","readonly",(s,set)=>{const r=s.getAll();r.onsuccess=()=>set(r.result||[])});

export const getAdventureRevision=store=>transact(META,"readonly",(s,set)=>{const r=s.get(store);r.onsuccess=()=>set(r.result||null)});

export async function getNativeDays(){const limit=Date.now()-30*86400000;return transact("nativeDays","readwrite",(s,set)=>{const r=s.getAll();r.onsuccess=()=>{const rows=[];for(const d of r.result||[]){const points=d.points.filter(p=>p.t>=limit);if(!points.length)s.delete(d.day);else{if(points.length!==d.points.length)s.put({...d,points});rows.push({...d,points})}}set(rows)}})}
export async function saveNativePoints(days){
 const limit=Date.now()-30*86400000;
 await transact("nativeDays","readwrite",s=>{
  const old=s.getAllKeys();old.onsuccess=()=>{for(const k of old.result||[])if(Date.parse(k+"T23:59:59")<limit)s.delete(k)};
  for(const d of days){const r=s.get(d.day);r.onsuccess=()=>s.put({day:d.day,points:mergePoints(r.result?.points||[],d.points).filter(p=>p.t>=limit)});}
 });
 window.dispatchEvent(new Event(ADVENTURE_EVENT));
}
export const clearNativePoints=()=>transact("nativeDays","readwrite",s=>s.clear());

export const getTimelineJourneys=day=>transact("timelineJourneys","readonly",(s,set)=>{const r=s.get(day);r.onsuccess=()=>set(r.result?.rows||[])});
export async function saveTimelineJourneys(rows){const days=new Map();for(const r of rows){if(!days.has(r.day))days.set(r.day,[]);days.get(r.day).push(r)}await transact("timelineJourneys","readwrite",s=>{for(const [day,items] of days){const r=s.get(day);r.onsuccess=()=>s.put({day,rows:[...new Map([...(r.result?.rows||[]),...items].map(x=>[x.id,x])).values()]})}});window.dispatchEvent(new Event(ADVENTURE_EVENT));}
export async function clearTimelineJourneys(){await transact("timelineJourneys","readwrite",s=>s.clear());window.dispatchEvent(new Event(ADVENTURE_EVENT));}

export const FIT_MOTION_EVENT="ft-fit-motion-changed";
let fitSummary=null,fitSummaryPending=null,fitSummaryRevision=0;
function fitChanged(){fitSummary=null;fitSummaryPending=null;++fitSummaryRevision;window.dispatchEvent(new Event(FIT_MOTION_EVENT));window.dispatchEvent(new Event(ADVENTURE_EVENT));}
export const getFitMotion=day=>transact("fitMotion","readonly",(s,set)=>{const r=s.get(day);r.onsuccess=()=>set(r.result?.rows||[])});
export async function saveFitMotion(rows,onProgress){
 const days=new Map();for(const r of dedupeFitIntervals(rows)){if(r.source!=="google-fit-takeout"||!["vehicle","cycling","walking","running","still"].includes(r.mode)||!Number.isFinite(r.start)||!Number.isFinite(r.end)||r.end<=r.start||!/^\d{4}-\d{2}-\d{2}$/.test(r.day))throw Error("Invalid historical motion interval");if(!days.has(r.day))days.set(r.day,[]);days.get(r.day).push(r)}
 const result=await transact("fitMotion","readwrite",(s,set)=>{const totals={added:0,duplicates:0};let processed=0;set(totals);for(const [day,items] of days){const r=s.get(day);r.onsuccess=()=>{const old=r.result?.rows||[],merged=dedupeFitIntervals([...old,...items]);totals.added+=merged.length-old.length;totals.duplicates+=items.length-(merged.length-old.length);const write=s.put({day,rows:merged});write.onsuccess=()=>{processed++;try{onProgress?.(processed,days.size)}catch{}}}}});
 fitChanged();return result;
}
export async function clearFitMotion(){await transact("fitMotion","readwrite",s=>s.clear());fitChanged();}

export function summarizeFitMotion(records){
 const summary={rows:0,days:0,firstDay:null,lastDay:null};
 for(const record of records||[]){const day=record?.day,count=Array.isArray(record?.rows)?record.rows.length:0;if(!count||typeof day!=="string")continue;summary.rows+=count;summary.days++;if(!summary.firstDay||day<summary.firstDay)summary.firstDay=day;if(!summary.lastDay||day>summary.lastDay)summary.lastDay=day}
 return summary;
}
// A single bulk request avoids one WebView/IndexedDB callback per historical
// day. Share concurrent readers and cache only committed database results.
export function getFitMotionSummary({force=false}={}){
 if(fitSummaryPending)return fitSummaryPending;
 if(fitSummary&&!force)return Promise.resolve(fitSummary);
 const generation=fitSummaryRevision;
 const pending=transact("fitMotion","readonly",(s,set)=>{const r=s.getAll();r.onsuccess=()=>set(summarizeFitMotion(r.result))}).then(result=>{
  if(generation!==fitSummaryRevision)return getFitMotionSummary();
  fitSummary=result;return result;
 }).finally(()=>{if(fitSummaryPending===pending)fitSummaryPending=null});
 fitSummaryPending=pending;return pending;
}
