import {readVersionedJson} from "./driveVersionCache.js";
import {listDriveFiles} from "./driveDownload.js";
import {verifyDriveAccount} from "./migrationPreview.js";
import {getLinkedStackJournal,reserve,publish} from "./stackDriveSync.js";
import {withSyncLock} from "./syncLock.js";
import {detailSnapshot,readDetailJournal,planDetails,applyDetailPatches} from "./detailSyncCore.js";
const API="https://www.googleapis.com/drive/v3/files",prefix="detail-edit-";
const stateKey=account=>"friendshiptree_detail_sync_v1:"+account;
const pendingKey=account=>"friendshiptree_detail_pending_v1:"+account;
const read=(storage,key,fallback)=>JSON.parse(storage.getItem(key)||JSON.stringify(fallback));
const quote=s=>"'"+String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'";
export function getDetailSyncStatus(storage,account){if(!account)return null;const state=read(storage,stateKey(account),null);return state?{joined:!!state.seedId,lastSync:state.lastSync||null}:null;}
async function entries(request,folderId,known,storage,account){
  const files=(await listDriveFiles(request,quote(folderId)+" in parents and trashed=false")).filter(f=>f.name?.startsWith(prefix));
  if(files.length>500)throw Error("Details journal reached pilot safety limit");
  if(known.some(id=>!files.some(f=>f.id===id)))throw Error("Previously seen detail change missing; sync paused");
  for(const f of files)if(f.name!==prefix+f.id+".json")throw Error("Invalid detail filename");
  return (await readVersionedJson({request,storage,account,folder:folderId,kind:"details",files})).entries;
}
export async function exchangeDetails(args){return withSyncLock(args.account,()=>run(args));}
async function run({request,account,storage,getNodes,apply,confirmInitial,automatic=false,progress=()=>{}}){
  const verify=async()=>{if((await verifyDriveAccount(request)).permissionId!==account)throw Error("Google account changed");};
  await verify();
  const {folderId,journal:stack}=await getLinkedStackJournal(request,storage,account);
  if(stack.conflicts.length)throw Error("Resolve Stack conflicts before details sync");
  const key=stateKey(account),pKey=pendingKey(account),state=read(storage,key,{baseline:{},known:[]});
  if(state.seedId&&state.seedId!==stack.seedId)throw Error("Details belong to another Stack seed");
  const joining=!state.seedId;
  if(automatic&&joining)throw Error("Review initial details sync first");
  let pending=read(storage,pKey,null);
  if(pending){if(pending.value.seedId!==stack.seedId)throw Error("Pending details belong to another seed");await publish(request,folderId,pending,prefix);}
  progress("Reading shared details…");
  let files=await entries(request,folderId,[...state.known,...(pending?[pending.id]:[])],storage,account);
  let journal=readDetailJournal(files,stack.seedId,stack.nodeIds);
  const start=getNodes(),snapshot=JSON.stringify(detailSnapshot(start,stack.nodeIds));
  const currentUnchanged=()=>JSON.stringify(detailSnapshot(getNodes(),stack.nodeIds))===snapshot;
  const planFor=()=>planDetails({nodes:start,ids:stack.nodeIds,journal,baseline:state.baseline,joining});
  let plan=planFor();
  const conflictError=()=>Error("Details conflict — "+plan.conflicts.slice(0,6).map(c=>{const [id,field]=c.key.split(":");return (start.find(n=>n.id===id)?.label||id)+" ("+field+")";}).join(", ")+". Neither version overwritten.");
  if(plan.conflicts.length)throw conflictError();
  if(joining&&(!confirmInitial||!await confirmInitial(plan,start)))return {cancelled:true};
  if(!currentUnchanged())throw Error("Local details changed; retry");
  const sent=plan.changes.length;
  if(sent){
    pending=await reserve(request,{version:1,kind:"detail-edit",seedId:stack.seedId,changes:plan.changes});
    storage.setItem(pKey,JSON.stringify(pending));
    progress("Uploading "+sent+" edited field(s)…");
    await publish(request,folderId,pending,prefix);
    files=await entries(request,folderId,[...journal.known,pending.id],storage,account);
    journal=readDetailJournal(files,stack.seedId,stack.nodeIds);
    const updated=planFor();
    if(joining&&JSON.stringify(updated.patches)!==JSON.stringify(plan.patches))throw Error("Shared details changed during initial exchange; review again");
    plan=updated;
    if(plan.conflicts.length)throw conflictError();
    if(plan.changes.length)throw Error("Shared details changed during upload; retry");
  }
  await verify();
  if(!currentUnchanged())throw Error("Local details changed during exchange; retry");
  if(plan.patches.length)apply(applyDetailPatches(getNodes(),plan.patches));
  // Only advance baseline after successful local persistence. Pending immutable
  // upload remains retryable if an exception or interruption occurred.
  storage.setItem(key,JSON.stringify({seedId:stack.seedId,baseline:detailSnapshot(getNodes(),stack.nodeIds),known:journal.known,lastSync:new Date().toISOString()}));
  storage.removeItem(pKey);
  return {sent,received:plan.patches.length,joined:true};
}
