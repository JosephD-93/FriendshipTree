import {createVaultConfig,unlockVault,sealActivityPayload,openActivityPayload} from "./privateVault.js";
import {publicActivityCards} from "../design/privateActivityModel.js";
export const ACTIVITY_EVENT="ft-personal-calendar-updated";
let session=null,generation=0,timer=null;
const event=()=>{if(typeof window!=="undefined")window.dispatchEvent(new Event(ACTIVITY_EVENT));};
export function lockActivities(){generation++;session=null;clearTimeout(timer);event();}
if(typeof document!=="undefined"){document.addEventListener("visibilitychange",()=>{if(document.hidden)lockActivities()});window.addEventListener("pagehide",lockActivities);}
const db=()=>new Promise((resolve,reject)=>{const r=indexedDB.open("FriendshipTreePersonalCalendar",1);r.onupgradeneeded=()=>r.result.createObjectStore("vault");r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
const transact=async(mode,fn)=>{const d=await db();try{return await new Promise((resolve,reject)=>{const t=d.transaction("vault",mode),r=fn(t.objectStore("vault"));let value;r.onsuccess=()=>{value=r.result};t.oncomplete=()=>resolve(value);t.onerror=t.onabort=()=>reject(t.error||Error("Private storage transaction failed"));});}finally{d.close();}};
const get=()=>transact("readonly",s=>s.get("data"));
const put=value=>transact("readwrite",s=>s.put(value,"data"));
export async function activityConfigured(){return !!(await get());}
export const activitySession=()=>session;
export async function activityCards(day){const value=await get();return (session?session.records.filter(x=>x.label!=="negative").map(x=>({id:x.id,day:x.day,start:x.start,end:x.end,title:x.title,color:x.color||"#91749f"})):value?.aliases||[]).filter(x=>x.day===day);}
let failures=0,blocked=0;
export async function authenticateActivities(secret,create=false){if(Date.now()<blocked)throw Error("Try again in a moment.");const token=++generation;try{const existing=await get();let config,key,records=[];if(existing){config=existing.config;key=await unlockVault(config,secret);records=await openActivityPayload(config,key,existing.payload);if(!Array.isArray(records))throw Error("Invalid activity records");}else{if(!create)throw Error("Set up calendar access first");({config,key}=await createVaultConfig(secret));const payload=await sealActivityPayload(config,key,records);if(token!==generation)throw Error("Access closed");await put({config,payload,aliases:[]});}if(token!==generation)throw Error("Access closed");session={config,key,records};failures=0;clearTimeout(timer);timer=setTimeout(lockActivities,5*60*1000);event();return records;}catch(e){failures++;blocked=Date.now()+Math.min(30000,1000*2**Math.min(failures,5));throw e;}}
let writing=false;
export async function updateActivities(transform){if(writing)throw Error("Another save is running");if(!session)throw Error("Unlock calendar first");writing=true;const token=generation,s=session;try{const records=transform(s.records);const payload=await sealActivityPayload(s.config,s.key,records);if(token!==generation)throw Error("Access closed; changes not saved");await put({config:s.config,payload,aliases:publicActivityCards(records)});if(token===generation){session={...s,records};event();}return records;}finally{writing=false;}}
