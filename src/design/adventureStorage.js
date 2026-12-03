import {mergePoints} from "./adventureModel.js";
const DB="ft_adventure_local_v1";const META="syncMeta";const revision=()=>Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)+"-"+Math.random().toString(36).slice(2);export const ADVENTURE_EVENT="ft-adventure-data-changed";
function open(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,2);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains("days"))d.createObjectStore("days",{keyPath:"day"});if(!d.objectStoreNames.contains("regions"))d.createObjectStore("regions",{keyPath:"id"});if(!d.objectStoreNames.contains(META)){const m=d.createObjectStore(META);m.put(revision(),"days");m.put(revision(),"regions");}};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function transact(store,mode,work){const db=await open();try{return await new Promise((resolve,reject)=>{const tracks=mode==="readwrite"&&store!==META;const tx=db.transaction(tracks?[store,META]:store,mode),s=tx.objectStore(store);if(tracks)tx.objectStore(META).put(revision(),store);let result;tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error("Storage transaction aborted"));try{work(s,v=>{result=v})}catch(e){tx.abort();reject(e)}})}finally{db.close()}}
export const getDay=day=>transact("days","readonly",(s,set)=>{const r=s.get(day);r.onsuccess=()=>set(r.result?.points||[])});
export const getRegions=()=>transact("regions","readonly",(s,set)=>{const r=s.getAll();r.onsuccess=()=>set(r.result||[])});
export async function savePaths(days){await transact("days","readwrite",s=>{for(const d of days){const r=s.get(d.day);r.onsuccess=()=>s.put({day:d.day,points:mergePoints(r.result?.points||[],d.points)});}});window.dispatchEvent(new Event(ADVENTURE_EVENT));}
export async function saveRegion(region){await transact("regions","readwrite",s=>s.put(region));window.dispatchEvent(new Event(ADVENTURE_EVENT));}
export async function deleteRegion(id){await transact("regions","readwrite",s=>s.delete(id));window.dispatchEvent(new Event(ADVENTURE_EVENT));}
export async function clearPaths(){await transact("days","readwrite",s=>s.clear());window.dispatchEvent(new Event(ADVENTURE_EVENT));}

export const getDays=()=>transact("days","readonly",(s,set)=>{const r=s.getAll();r.onsuccess=()=>set(r.result||[])});

export const getAdventureRevision=store=>transact(META,"readonly",(s,set)=>{const r=s.get(store);r.onsuccess=()=>set(r.result||null)});
