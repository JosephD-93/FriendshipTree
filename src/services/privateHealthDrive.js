import {listDriveFiles} from "./driveDownload.js";
import {getLinkedStackJournal,reserve,publish} from "./stackDriveSync.js";
import {verifyDriveAccount} from "./migrationPreview.js";
import {withSyncLock} from "./syncLock.js";
import {HEALTH_VAULT_EVENT,readHealthVault,compareHealthVault,healthContent,healthSyncPlan} from "./privateHealthSyncCore.js";
const API="https://www.googleapis.com/drive/v3/files",prefix="personal-health-v1-";
const quote=s=>"'"+String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'";
export async function exchangePrivateHealth({request,account,storage,progress=()=>{},notify=()=>globalThis.window?.dispatchEvent(new Event(HEALTH_VAULT_EVENT))}){
 return withSyncLock(account,async()=>{
  const verify=async()=>{if((await verifyDriveAccount(request)).permissionId!==account)throw Error("Google account changed; nothing applied");};
  await verify();
  const {folderId,journal}=await getLinkedStackJournal(request,storage,account),seedId=journal.seedId;
  const read=async()=>{
   const files=(await listDriveFiles(request,quote(folderId)+" in parents and trashed=false")).filter(f=>f.name?.startsWith(prefix));
   if(files.length>500)throw Error("Encrypted health revision limit reached");
   return Promise.all(files.map(async f=>{
    if(f.name!==prefix+f.id+".json")throw Error("Invalid health revision filename");
    return {id:f.id,value:await request(API+"/"+encodeURIComponent(f.id)+"?alt=media")};
   }));
  };
  const local=readHealthVault(storage);
  progress("Checking encrypted health records…");
  let entries=await read(),plan=healthSyncPlan(local,entries,seedId,account);
  if(plan.action==="none")return {configured:false,sent:0,received:0};
  const apply=next=>{compareHealthVault(storage,local,next);notify();};
  if(plan.action==="upload"){
   await verify();
   // Refuse upload if local edits already occurred during discovery.
   if(JSON.stringify(readHealthVault(storage))!==JSON.stringify(local))throw Error("Local health records changed; retry");
   const pending=await reserve(request,{version:1,kind:"encrypted-health",seedId,parent:plan.head,...healthContent(local)});
   await publish(request,folderId,pending,prefix);
   entries=await read();plan=healthSyncPlan(local,entries,seedId,account);
   if(plan.action!=="same"||plan.head!==pending.id)throw Error("Health revisions changed during upload; copies retained");
   await verify();apply({...local,syncHead:plan.head,syncAccount:account});
   return {configured:true,sent:1,received:0};
  }
  await verify();
  if(plan.action==="download"){
   apply({...healthContent(plan.remote),syncHead:plan.head,syncAccount:account});
   return {configured:true,sent:0,received:1};
  }
  if(local.syncHead!==plan.head||local.syncAccount!==account)apply({...local,syncHead:plan.head,syncAccount:account});
  return {configured:true,sent:0,received:0};
 });
}
