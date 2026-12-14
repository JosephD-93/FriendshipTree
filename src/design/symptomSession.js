import {useSyncExternalStore} from "react";
import {sealActivityPayload,openActivityPayload} from "../services/privateVault.js";
import {unlockHealthVault} from "../services/healthVaultAccess.js";
import {HEALTH_VAULT_KEY,HEALTH_VAULT_EVENT,readHealthVault,compareHealthVault} from "../services/privateHealthSyncCore.js";
import {episodeData} from "./symptomModel.js";
let state={data:null,busy:false,error:""},key=null,vault=null,payload=null,generation=0,own=false;
const listeners=new Set(),emit=patch=>{state={...state,...patch};for(const fn of listeners)fn()};
const subscribe=fn=>{listeners.add(fn);return()=>listeners.delete(fn)};
export const useSymptomSession=()=>useSyncExternalStore(subscribe,()=>state,()=>state);
export function lockSymptoms(){generation++;key=vault=payload=null;emit({data:null,busy:false,error:""})}
if(typeof window!=="undefined"){document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")lockSymptoms()});window.addEventListener("pagehide",lockSymptoms);window.addEventListener("storage",e=>{if(e.key===HEALTH_VAULT_KEY||e.key===null)lockSymptoms()});window.addEventListener(HEALTH_VAULT_EVENT,()=>{if(!own)lockSymptoms()});window.addEventListener("ft-health-profile-saved",lockSymptoms)}
export function hasHealthVault(){try{return !!readHealthVault(localStorage)}catch{return true}}
export async function unlockSymptoms(secret){if(state.busy)return false;const g=++generation;emit({busy:true,error:""});try{const v=readHealthVault(localStorage);if(!v)throw Error("Set up health records first");const k=await unlockHealthVault(v.config,secret),p=await openActivityPayload(v.config,k,v.payload);if(g!==generation)return false;if(!Array.isArray(p?.assessments)||!Array.isArray(p?.blood))throw Error("Invalid health records");if(JSON.stringify(readHealthVault(localStorage))!==JSON.stringify(v))throw Error("Health records changed; retry unlock");const data=episodeData(p);key=k;vault=v;payload=p;emit({data,busy:false,error:""});return true}catch(e){if(g===generation)emit({busy:false,error:e.message||"Could not unlock"});return false}}
export async function saveSymptoms(transform){if(!key||state.busy)return false;const g=generation;emit({busy:true,error:""});try{const data=transform(episodeData(payload)),next={...payload,symptomLog:data},encrypted=await sealActivityPayload(vault.config,key,next);if(g!==generation)return false;const v={...vault,payload:encrypted};compareHealthVault(localStorage,vault,v);vault=v;payload=next;emit({data,busy:false,error:""});own=true;try{window.dispatchEvent(new Event(HEALTH_VAULT_EVENT))}finally{own=false}return true}catch(e){if(g===generation)emit({busy:false,error:e.message||"Save failed"});return false}}
