import {listDriveFiles} from "./driveDownload.js";
import {getLinkedStackJournal} from "./stackDriveSync.js";
import {verifyDriveAccount} from "./migrationPreview.js";
// One compact ledger per installation per linked account/folder/seed.
// Acknowledgements are evidence of a completed exchange, NOT permission to prune.
// Old clients and devices that have not enrolled may still have unsynced changes.
import {STORAGE_KEYS,equal} from "./recordExchangeCore.js";
import {reserve,publish} from "./stackDriveSync.js";
const FILES="https://www.googleapis.com/drive/v3/files/";
const UPLOAD="https://www.googleapis.com/upload/drive/v3/files/";
const PREFIX="device-ack-v1-";
const key=(account,folder,seed)=>"friendshiptree_device_ack_v1:"+JSON.stringify([account,folder,seed]);
const validHead=v=>v===null||typeof v==="string"&&v.length>0&&v.length<=512;
const validDevice=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function mergeAcknowledgedHeads(previous,completed){const result={...previous};for(const [collection,head] of Object.entries(completed)){if(!Object.hasOwn(STORAGE_KEYS,collection)||!validHead(head))throw Error("Invalid acknowledged revision");result[collection]=head;}return result;}
export function validateDeviceAcknowledgement(value,{seed,device}){
 if(!value||value.version!==1||value.kind!=="record-device-ack"||value.seedId!==seed||value.device!==device||!validDevice(device)||!value.heads||Object.getPrototypeOf(value.heads)!==Object.prototype||Object.keys(value).sort().join(",")!=="device,heads,kind,seedId,version")throw Error("Invalid device acknowledgement");
 mergeAcknowledgedHeads({},value.heads);return value;
}
export async function acknowledgeRecordHeads({request,storage,account,folder,seed,completed,verify=async()=>{},uuid=()=>crypto.randomUUID()}){
 if(!Object.keys(completed).length)return {changed:false};
 const k=key(account,folder,seed);
 let state=JSON.parse(storage.getItem(k)||"null");
 if(state&&!validDevice(state.device))throw Error("Invalid local acknowledgement identity");
 if(!state){state={device:uuid(),id:null,confirmed:null,pending:null};if(!validDevice(state.device))throw Error("Could not allocate device identity");storage.setItem(k,JSON.stringify(state));}
 const persist=()=>storage.setItem(k,JSON.stringify(state));
 const valueFor=heads=>({version:1,kind:"record-device-ack",seedId:seed,device:state.device,heads});
 // First finish a previously interrupted write to its original ID.
 const complete=async()=>{
  const pending=state.pending;if(!pending)return;
  validateDeviceAcknowledgement(pending.value,{seed,device:state.device});await verify();
  if(pending.create){await publish(request,folder,{id:pending.id,value:pending.value},PREFIX);}
  else{
   const meta=await request(FILES+encodeURIComponent(pending.id)+"?fields=id,name,parents,trashed");
   if(meta?.id!==pending.id||meta.name!==PREFIX+pending.id+".json"||meta.trashed||!meta.parents?.includes(folder))throw Error("Acknowledgement file identity changed");
   const old=validateDeviceAcknowledgement(await request(FILES+encodeURIComponent(pending.id)+"?alt=media"),{seed,device:state.device});
   if(!equal(old,pending.value)){
    if(!equal(old,state.confirmed))throw Error("Acknowledgement changed unexpectedly");
    await request(UPLOAD+encodeURIComponent(pending.id)+"?uploadType=media&fields=id",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(pending.value)});
   }
   const actual=await request(FILES+encodeURIComponent(pending.id)+"?alt=media");
   if(!equal(actual,pending.value))throw Error("Acknowledgement write could not be verified");
  }
  await verify();state={...state,id:pending.id,confirmed:pending.value,pending:null};persist();
 };
 await complete();
 const previous=state.confirmed?validateDeviceAcknowledgement(state.confirmed,{seed,device:state.device}).heads:{};
 const next=valueFor(mergeAcknowledgedHeads(previous,completed));
 if(equal(next,state.confirmed))return {changed:false};
 await verify();
 if(state.id){state.pending={id:state.id,value:next,create:false};}
 else{const reserved=await reserve(request,next);state.pending={...reserved,create:true};}
 persist();await complete();return {changed:true};
}

 // Read-only comparison with this installation's last confirmed record heads.
 // This is not a full inventory of all devices or proof of global convergence.
export async function inspectDeviceAcknowledgements({request,storage,account}){
 const verify=async()=>{if((await verifyDriveAccount(request)).permissionId!==account)throw Error("Google account changed");};
 await verify();
 const {folderId:folder,journal}=await getLinkedStackJournal(request,storage,account),seed=journal.seedId;
 const local=JSON.parse(storage.getItem(key(account,folder,seed))||"null");
 const escaped=String(folder).replace(/\\/g,"\\\\").replace(/'/g,"\\'");
 const files=(await listDriveFiles(request,"'"+escaped+"' in parents and trashed=false and name contains '"+PREFIX+"'")).filter(f=>f.name?.startsWith(PREFIX));
 if(files.length>100)throw Error("Too many acknowledgement files; review linked installations");
 const devices=[],seen=new Set();
 for(const f of files){
  if(f.name!==PREFIX+f.id+".json")throw Error("Unexpected acknowledgement filename");
  const value=await request(FILES+encodeURIComponent(f.id)+"?alt=media");
  validateDeviceAcknowledgement(value,{seed,device:value?.device});
  if(seen.has(value.device))throw Error("Duplicate installation acknowledgement; review linking");
  seen.add(value.device);
  const reference=local?.confirmed?.heads||{},keys=Object.keys(reference);
  devices.push({device:value.device,isLocal:value.device===local?.device,at:f.modifiedTime||null,acknowledged:Object.keys(value.heads).length,matching:keys.filter(k=>Object.hasOwn(value.heads,k)&&value.heads[k]===reference[k]).length,compared:keys.length});
 }
 await verify();
 return {devices,localPending:!!local?.pending,checkedAt:new Date().toISOString()};
}
