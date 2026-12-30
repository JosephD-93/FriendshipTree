import {createVaultConfig,unlockVault,sealActivityPayload,openActivityPayload,validSecret} from "./privateVault.js";
import {markPrivateSource} from "./privacyRecordRedaction.js";
import {privatePhotoIds,privatePhotoRow,addPrivatePhotoRow,removePrivatePhotoRow} from "./privacyPhotoStore.js";
import {privatePhotoValue} from "./privacyPhotoModel.js";
export const PRIVACY_KEY="ft_privacy_access_v1",TASK_KEY="ft_privacy_tasks_v1",PRIVACY_EVENT="ft-privacy-access-changed",MAX_TIERS=4,FINGERPRINT_ID="00000000-0000-4000-8000-000000000001";
const padSize=4096,randomSecret=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,"0")).join("");
const patternOK=s=>{const a=typeof s==="string"&&s.startsWith("pattern:")?s.slice(8).split("-"):[];return a.length>=6&&a.length<=9&&a.every(x=>/^[0-8]$/.test(x))&&new Set(a).size===a.length};
export const validPrivacyCode=s=>typeof s==="string"&&(s.startsWith("pattern:")?patternOK(s):validSecret(s));
function padded(grants,spares=[]){const value={grants,spares,pad:""};const n=padSize-JSON.stringify(value).length;if(n<0)throw Error("Privacy access data too large");value.pad="0".repeat(n);return value;}
async function makeSlot(code,grants,spares=[]){const {config,key}=await createVaultConfig(code);return {config,payload:await sealActivityPayload(config,key,padded(grants,spares))};}
async function newGrant(rank){const secret=randomSecret(),{config}=await createVaultConfig(secret);return {rank,config,secret};}
function shuffle(slots){for(let i=slots.length-1;i>0;i--){const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[slots[i],slots[j]]=[slots[j],slots[i]];}return slots;}
export async function createPrivacyAccess(codes){
 if(!Array.isArray(codes)||codes.length<1||codes.length>MAX_TIERS||codes.some(c=>!validPrivacyCode(c))||new Set(codes).size!==codes.length)throw Error("Choose distinct valid access codes or patterns.");
 const grants=await Promise.all(codes.map((_,i)=>newGrant(i+1))),dummy=await Promise.all(Array.from({length:MAX_TIERS-codes.length},()=>makeSlot(randomSecret(),[]))),spares=dummy.map(s=>s.config.vaultId);
 const slots=await Promise.all(codes.map((code,i)=>makeSlot(code,grants.slice(0,i+1),i===codes.length-1?spares:[])));
 return {version:2,slots:shuffle([...slots,...dummy])};
}
async function findAccess(vault,code){
 if(!validPrivacyCode(code)||![1,2].includes(vault?.version)||vault.slots?.length!==MAX_TIERS)throw Error("Access could not be opened.");
 const results=await Promise.all(vault.slots.map(async(slot,index)=>{try{const key=await unlockVault(slot.config,code);const data=await openActivityPayload(slot.config,key,slot.payload);return data.grants?.length?{index,...data}:null;}catch{return null}}));
 const access=results.find(Boolean);if(!access||access.grants.length>MAX_TIERS||access.grants.some((g,i)=>g.rank!==i+1||typeof g.secret!=="string"))throw Error("Access could not be opened.");
 return access;
}
export async function openPrivacyAccess(vault,code){const access=await findAccess(vault,code);return Promise.all(access.grants.map(async g=>({rank:g.rank,config:g.config,key:await unlockVault(g.config,g.secret)})));}
async function unusedCode(vault,code){if(!validPrivacyCode(code))throw Error("Choose a valid new credential.");let used=false;try{await findAccess(vault,code);used=true;}catch{}if(used)throw Error("Choose a different credential.");}
export async function changePrivacyCredential(vault,current,next){const access=await findAccess(vault,current);await unusedCode(vault,next);const slots=[...vault.slots];slots[access.index]=await makeSlot(next,access.grants,access.spares||[]);return {...vault,slots:shuffle(slots)};}
export async function addPrivacyCredential(vault,current,next){
 const access=await findAccess(vault,current);await unusedCode(vault,next);
 const spare=access.spares?.[0],index=vault.slots.findIndex(s=>s.config.vaultId===spare);
 if(vault.version!==2||index<0||index===access.index||access.grants.length>=MAX_TIERS)throw Error("This credential cannot make that change.");
 const slots=[...vault.slots],newGrants=[...access.grants,await newGrant(access.grants.length+1)];
 slots[access.index]=await makeSlot(current,access.grants);slots[index]=await makeSlot(next,newGrants,access.spares.slice(1));
 return {...vault,slots:shuffle(slots)};
}
export async function removePrivacyCredential(vault,current,lower,records){
 const access=await findAccess(vault,current),previous=await findAccess(vault,lower);
 const n=access.grants.length;if(vault.version!==2||n<2||previous.grants.length!==n-1||previous.index===access.index||access.spares?.length!==MAX_TIERS-n||previous.grants.some((g,i)=>g.config.vaultId!==access.grants[i].config.vaultId))throw Error("This credential cannot make that change.");
 const keys=await openPrivacyAccess(vault,current);
 for(const {row,kind} of records){const value=await openPrivacyRecord(keys,row,kind);if(!value||value.rank===n)throw Error("Move or remove records protected by this credential before removing it.");}
 const dummy=await makeSlot(randomSecret(),[]),slots=[...vault.slots];slots[access.index]=dummy;slots[previous.index]=await makeSlot(lower,previous.grants,[...access.spares,dummy.config.vaultId]);return {...vault,slots:shuffle(slots)};
}
export function privacyStoredRecords(storage=globalThis.localStorage){const notes=JSON.parse(storage.getItem("ft_planner_notes")||"{}"),ledger=JSON.parse(storage.getItem("ft_journal_redactions_v1")||"{}");return [...Object.values(notes).flatMap(d=>d?.journal||[]).filter(row=>row.privacyVersion===1).map(row=>({row,kind:"journal"})),...Object.values(ledger).map(x=>x.entry).filter(row=>row?.privacyVersion===1).map(row=>({row,kind:"journal"})),...readPrivateTasks(storage).map(row=>({row,kind:"task"}))];}
export async function updatePrivacyCredentials(action,current,next,storage=globalThis.localStorage){
 const before=storage.getItem(PRIVACY_KEY),vault=JSON.parse(before||"null");if(!vault)throw Error("Privacy access is not configured.");const stamp=generation;
 const photoIds=action==="remove"?await privatePhotoIds():[],photos=[];for(const id of photoIds){const row=await privatePhotoRow(id);if(!row)throw Error("Private photos changed; try again.");photos.push({row,kind:"photo"});}const snapshot=privacyStoredRecords(storage),nextVault=action==="change"?await changePrivacyCredential(vault,current,next):action==="add"?await addPrivacyCredential(vault,current,next):action==="remove"?await removePrivacyCredential(vault,current,next,[...snapshot,...photos]):null;
 if(action==="remove"&&JSON.stringify(await privatePhotoIds())!==JSON.stringify(photoIds))throw Error("Private photos changed. Try again.");if(!nextVault||stamp!==generation||storage.getItem(PRIVACY_KEY)!==before||JSON.stringify(privacyStoredRecords(storage))!==JSON.stringify(snapshot))throw Error("Privacy records changed. Try again.");storage.setItem(PRIVACY_KEY,JSON.stringify(nextVault));lockPrivacy();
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
 lockPrivacy();const token=generation;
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
 const before=storage.getItem(TASK_KEY),existing=readPrivateTasks(storage),prior=existing.find(r=>r.id===id),token=generation;
 if(prior&&!await revealWithPrivacy(prior,"task"))throw Error("Unlock this private activity before editing it.");
 if(token!==generation)throw Error("Access closed.");
 const row=await protectWithPrivacy(rank,id,"task",{...draft,day,start,end,title,visibility:draft.visibility,alias});
 if(token!==generation||storage.getItem(TASK_KEY)!==before)throw Error("Private records changed; retry.");
 storage.setItem(TASK_KEY,JSON.stringify([...existing.filter(r=>r.id!==id),{...row,...(alias?{alias,day,start,end}:{})}]));emit();return row;
}
export async function importLegacyPrivateActivities(rank,records,storage=globalThis.localStorage){const before=storage.getItem(TASK_KEY),existing=readPrivateTasks(storage),next=[...existing];for(const record of records){if(!record?.id||!record.day||!record.start||!record.end)throw Error("Invalid legacy activity; no migration saved.");const prior=existing.find(r=>r.id===record.id);if(prior){const opened=await revealWithPrivacy(prior,"task");if(!opened||opened.value.legacyId!==record.id)throw Error("Existing private record conflicts with migration.");continue;}const draft={...record,legacyId:record.id,visibility:record.label==="negative"?"hidden":record.visibility==="hidden"?"hidden":"alias"},alias=draft.visibility==="alias"?(record.alias||"Personal time"):"";const row=await protectWithPrivacy(rank,record.id,"task",draft);next.push({...row,...(alias?{alias,day:record.day,start:record.start,end:record.end}:{})});}if(storage.getItem(TASK_KEY)!==before)throw Error("Private records changed; retry.");storage.setItem(TASK_KEY,JSON.stringify(next));emit();return next.length-existing.length;}
export async function protectExistingRecord(rank,draft,sourceKey,source,storage=globalThis.localStorage){const raw=storage.getItem(sourceKey),rows=JSON.parse(raw||"[]");const stored=rows.find(r=>String(r.id)===String(source.id));if(!stored)throw Error("Original record is not stored on this device.");const id="converted:"+sourceKey+":"+source.id;const existing=readPrivateTasks(storage).find(r=>r.id===id);if(existing){const opened=await revealWithPrivacy(existing,"task");if(!opened||opened.value.sourceKey!==sourceKey||String(opened.value.source?.id)!==String(source.id)||JSON.stringify(opened.value.source)!==JSON.stringify(stored))throw Error("A conflicting private record exists; the current public copy was retained.");}else await savePrivateTask(rank,{...draft,id,sourceKey,source:stored},storage);if(storage.getItem(sourceKey)!==raw)throw Error("Original record changed; reopen it before removing its public copy.");markPrivateSource(sourceKey,source.id,storage);return id;}
export async function deletePrivateTask(row,storage=globalThis.localStorage){const before=storage.getItem(TASK_KEY),existing=readPrivateTasks(storage),current=existing.find(r=>r.id===row.id),token=generation;if(!current||!await revealWithPrivacy(current,"task")||token!==generation||storage.getItem(TASK_KEY)!==before)throw Error("Access closed or records changed.");storage.setItem(TASK_KEY,JSON.stringify(existing.filter(r=>r.id!==row.id)));emit();}

export async function sealConvertedTierPhoto(rank,record,day){const id="gallery:"+record.key,prior=await privatePhotoRow(id);if(prior){const value=await revealWithPrivacy(prior,"photo");if(!value||value.value.source?.key!==record.key||value.value.dataUrl!==record.dataUrl)throw Error("Existing encrypted photo differs or requires another credential.");return id;}const {displayThumbnail,thumbnailVersion,dataUrl,...source}=record,value={...privatePhotoValue({dataUrl,day,caption:""}),source},token=generation,row=await protectWithPrivacy(rank,id,"photo",value);if(token!==generation)throw Error("Access closed.");await addPrivatePhotoRow(row);const verified=await revealWithPrivacy(await privatePhotoRow(id),"photo");if(!verified||verified.value.dataUrl!==dataUrl||verified.value.source?.key!==record.key)throw Error("Encrypted photo verification failed; original retained.");emit();return id;}
export async function addTierPhoto(rank,draft){const value=privatePhotoValue(draft),id=crypto.randomUUID(),token=generation,row=await protectWithPrivacy(rank,id,"photo",value);if(token!==generation)throw Error("Access closed.");await addPrivatePhotoRow(row);emit();return id;}
export async function listTierPhotoSummaries(day){const token=generation;if(!grants.length)return [];const rows=[];for(const id of await privatePhotoIds()){if(token!==generation)return [];const row=await privatePhotoRow(id),opened=await revealWithPrivacy(row,"photo");if(opened&&(!day||opened.value.day===day))rows.push({id,day:opened.value.day,caption:opened.value.caption,rank:opened.rank});}return token===generation?rows:[];}
export async function openTierPhoto(id){const token=generation,row=await privatePhotoRow(id),opened=await revealWithPrivacy(row,"photo");return token===generation&&opened?privatePhotoValue(opened.value):null;}
export async function deleteTierPhoto(id){const token=generation,row=await privatePhotoRow(id);if(!await revealWithPrivacy(row,"photo")||token!==generation)throw Error("Access closed.");await removePrivatePhotoRow(id);emit();}
