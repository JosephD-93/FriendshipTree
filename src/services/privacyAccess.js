import {createVaultConfig,unlockVault,sealActivityPayload,openActivityPayload,validSecret} from "./privateVault.js";
export const PRIVACY_KEY="ft_privacy_access_v1",TASK_KEY="ft_privacy_tasks_v1",PRIVACY_EVENT="ft-privacy-access-changed",MAX_TIERS=4,FINGERPRINT_ID="00000000-0000-4000-8000-000000000001";
const padSize=4096,randomSecret=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,"0")).join("");
const patternOK=s=>{const a=typeof s==="string"&&s.startsWith("pattern:")?s.slice(8).split("-"):[];return a.length>=6&&a.length<=9&&a.every(x=>/^[0-8]$/.test(x))&&new Set(a).size===a.length};
export const validPrivacyCode=s=>typeof s==="string"&&(s.startsWith("pattern:")?patternOK(s):validSecret(s));
function padded(grants){const value={grants,pad:""};const n=padSize-JSON.stringify(value).length;if(n<0)throw Error("Privacy access data too large");value.pad="0".repeat(n);return value;}
export async function createPrivacyAccess(codes){
 if(!Array.isArray(codes)||codes.length<1||codes.length>MAX_TIERS||codes.some(c=>!validPrivacyCode(c))||new Set(codes).size!==codes.length)throw Error("Choose distinct valid access codes or patterns.");
 const grants=[],slots=[];
 for(let i=0;i<codes.length;i++){const secret=randomSecret(),{config}=await createVaultConfig(secret);grants.push({rank:i+1,config,secret});}
 for(let i=0;i<MAX_TIERS;i++){const {config,key}=await createVaultConfig(codes[i]||randomSecret());slots.push({config,payload:await sealActivityPayload(config,key,padded(grants.slice(0,i<codes.length?i+1:0)))});}
 for(let i=slots.length-1;i>0;i--){const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[slots[i],slots[j]]=[slots[j],slots[i]];}
 return {version:1,slots};
}
export async function openPrivacyAccess(vault,code){
 if(!validPrivacyCode(code)||vault?.version!==1||vault.slots?.length!==MAX_TIERS)throw Error("Access could not be opened.");
 const results=await Promise.all(vault.slots.map(async slot=>{try{const key=await unlockVault(slot.config,code);const data=await openActivityPayload(slot.config,key,slot.payload);return data.grants?.length?data.grants:null;}catch{return null}}));
 const grants=results.find(Boolean);if(!grants||grants.length>MAX_TIERS||grants.some((g,i)=>g.rank!==i+1||typeof g.secret!=="string"))throw Error("Access could not be opened.");
 return Promise.all(grants.map(async g=>({rank:g.rank,config:g.config,key:await unlockVault(g.config,g.secret)})));
}
export async function sealPrivacyRecord(grant,id,kind,value){if(!grant||!id)throw Error("Unlock privacy access first.");return {id,privacyVersion:1,payload:await sealActivityPayload(grant.config,grant.key,{id,kind,value})};}
export async function openPrivacyRecord(grants,row,kind){
 if(row?.privacyVersion!==1)return null;
 for(const grant of grants||[]){try{const value=await openActivityPayload(grant.config,grant.key,row.payload);if(value.id===row.id&&value.kind===kind)return {rank:grant.rank,value:value.value};}catch{}}
 return null;
}
export const readPrivacyAccess=(storage=globalThis.localStorage)=>{const raw=storage?.getItem(PRIVACY_KEY);return raw?JSON.parse(raw):null};
export const readPrivateTasks=(storage=globalThis.localStorage)=>{const raw=storage?.getItem(TASK_KEY);return raw?JSON.parse(raw):[]};
let grants=[],revision=0,generation=0,timer,failures=0,blockedUntil=0;const listeners=new Set();
const emit=()=>{revision++;for(const f of listeners)f();if(typeof window!=="undefined")window.dispatchEvent(new Event(PRIVACY_EVENT));};
export const subscribePrivacy=f=>{listeners.add(f);return()=>listeners.delete(f)};
export const privacyRevision=()=>revision;
export const privacyLevels=()=>grants.map(g=>g.rank);
export function lockPrivacy(){generation++;grants=[];clearTimeout(timer);emit();}
if(typeof document!=="undefined"){document.addEventListener("visibilitychange",()=>{if(document.hidden)lockPrivacy()});window.addEventListener("pagehide",lockPrivacy);}
export async function authenticatePrivacy(code,storage=globalThis.localStorage){
 if(Date.now()<blockedUntil)throw Error("Try again later.");
 const token=++generation;
 try{const result=await openPrivacyAccess(readPrivacyAccess(storage),code);if(token!==generation||typeof document!=="undefined"&&document.hidden)throw Error("Access closed.");grants=result;failures=0;clearTimeout(timer);timer=setTimeout(lockPrivacy,5*60000);emit();return privacyLevels();}
 catch(e){failures++;blockedUntil=Date.now()+Math.min(30000,1000*2**Math.min(failures,5));throw e;}
}
export async function setupPrivacy(codes,storage=globalThis.localStorage){
 if(readPrivacyAccess(storage))throw Error("Privacy access is already configured.");const vault=await createPrivacyAccess(codes);if(readPrivacyAccess(storage))throw Error("Privacy access is already configured.");storage.setItem(PRIVACY_KEY,JSON.stringify(vault));emit();
}
export async function protectWithPrivacy(rank,id,kind,value){const token=generation,grant=grants.find(g=>g.rank===Number(rank));const row=await sealPrivacyRecord(grant,id,kind,value);if(token!==generation)throw Error("Privacy access closed.");return row;}
export async function revealWithPrivacy(row,kind){const token=generation,result=await openPrivacyRecord(grants,row,kind);return token===generation?result:null;}
export function privateTaskAlias(row){return row?.alias&&row.day&&row.start&&row.end?{id:row.id,day:row.day,start:row.start,end:row.end,title:row.alias,color:"#7b8280"}:null;}
export async function savePrivateTask(rank,draft,storage=globalThis.localStorage){
 const id=draft.id||crypto.randomUUID(),day=draft.day,start=draft.start,end=draft.end,title=draft.title?.trim();
 if(!title||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end)||end<=start)throw Error("Enter a name and valid time range.");
 const alias=draft.visibility==="alias"?draft.alias?.trim():"";if(draft.visibility==="alias"&&!alias)throw Error("Enter an alternative name.");
 const row=await protectWithPrivacy(rank,id,"task",{day,start,end,title,visibility:draft.visibility,alias});
 storage.setItem(TASK_KEY,JSON.stringify([...readPrivateTasks(storage).filter(r=>r.id!==id),{...row,...(alias?{alias,day,start,end}:{})}]));emit();return row;
}
export async function deletePrivateTask(row,storage=globalThis.localStorage){if(!await revealWithPrivacy(row,"task"))throw Error("Access closed.");storage.setItem(TASK_KEY,JSON.stringify(readPrivateTasks(storage).filter(r=>r.id!==row.id)));emit();}
