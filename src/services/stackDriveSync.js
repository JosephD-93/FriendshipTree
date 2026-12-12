import {readVersionedJson} from "./driveVersionCache.js";
import {listDriveFiles} from "./driveDownload.js";
import {verifyDriveAccount} from "./migrationPreview.js";
import {readGraphPackets} from "./graphAddCore.js";
import {withSyncLock} from "./syncLock.js";
import {makeSeed,readStackJournal,planStackExchange,stackPositions,sameLayout} from "./stackSyncCore.js";
const API="https://www.googleapis.com/drive/v3/files";
const FOLDER="FriendshipTree Stack Sync v1";
const MIME="application/vnd.google-apps.folder";
const quoted=id=>"'"+String(id).replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'";
const stateKey=account=>"friendshiptree_stack_sync_v1:"+account;
const deviceKey="friendshiptree_stack_sync_device_v1";
const readState=(storage,account)=>JSON.parse(storage.getItem(stateKey(account))||"null");
const writeState=(storage,account,state)=>storage.setItem(stateKey(account),JSON.stringify(state));
function device(storage){let id=storage.getItem(deviceKey);if(!id){id=crypto.randomUUID();storage.setItem(deviceKey,id);}return id;}
async function folder(request,create=false){
  const find=()=>listDriveFiles(request,"name='"+FOLDER+"' and mimeType='"+MIME+"' and trashed=false");
  let found=await find();
  if(!found.length&&create){
    await request(API+"?fields=id,name",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:FOLDER,mimeType:MIME})});
    found=await find();
  }
  if(found.length>1)throw Error("Multiple Stack sync folders found. Nothing changed; resolve duplicate folders before continuing.");
  if(!found.length)throw Error("No Stack sync space found. Initialise it on your phone first.");
  return found[0].id;
}
async function readEntries(request,folderId,known=[],storage,account){
  const files=await listDriveFiles(request,quoted(folderId)+" in parents and trashed=false");
  const journal=files.filter(f=>f.name?.startsWith("stack-change-"));
  if(journal.length>500)throw Error("Stack sync pilot has reached its journal limit");
  const ids=new Set(journal.map(f=>f.id));
  if(known.some(id=>!ids.has(id)))throw Error("Previously seen change file is missing. Sync paused to protect your layout.");
  for(const f of journal)if(f.name!=="stack-change-"+f.id+".json")throw Error("Invalid Stack change filename");
  const {entries}=await readVersionedJson({request,storage,account,folder:folderId,kind:"stack",files:journal});
  const seed=entries.find(e=>e.value?.kind==="seed");
  const graphFiles=files.filter(f=>f.name?.startsWith("graph-add-"));
  if(graphFiles.length>500)throw Error("Shared graph inventory exceeds pilot limit");
  let packets=[];
  if(seed){
    for(const f of graphFiles)if(f.name!=="graph-add-"+f.id+".json")throw Error("Invalid graph change filename");
    packets=(await readVersionedJson({request,storage,account,folder:folderId,kind:"graph",files:graphFiles})).entries.map(e=>e.value);
  }
  const graph=seed?readGraphPackets(packets,seed.id):null;
  entries.additionalIds=graph?[...graph.nodes.keys()].filter(id=>!graph.ambiguous.has(id)):[];
  return entries;
}
export async function reserve(request,value){
  const r=await request(API+"/generateIds?count=1&space=drive&type=files");
  const id=r?.ids?.[0];if(typeof id!=="string"||!id)throw Error("Drive did not allocate a change ID");
  return {id,value};
}
export async function publish(request,folderId,pending,prefix="stack-change-"){
  const {id,value}=pending;
  const get=()=>request(API+"/"+encodeURIComponent(id)+"?alt=media");
  // A retry uses the same Drive-generated ID. Never overwrite a committed file.
  let existing;
  try{existing=await get();}catch{/* absent or transient; create with the same ID below */}
  if(existing!==undefined){
    if(JSON.stringify(existing)!==JSON.stringify(value))throw Error("Existing change ID has different content");
    return;
  }
  const boundary="ft_stack_"+crypto.randomUUID().replace(/-/g,"");
  const metadata={id,name:prefix+id+".json",parents:[folderId],mimeType:"application/json"};
  const body="--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+JSON.stringify(metadata)+"\r\n--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+JSON.stringify(value)+"\r\n--"+boundary+"--\r\n";
  let failure;
  try{await request("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",{method:"POST",headers:{"Content-Type":"multipart/related; boundary="+boundary},body});}catch(e){failure=e;}
  const confirmed=await get().catch(()=>{throw failure||Error("Upload could not be verified; retry Sync now");});
  if(JSON.stringify(confirmed)!==JSON.stringify(value))throw Error("Uploaded change verification failed");
}
const conflictMessage=conflicts=>"Sync paused: "+conflicts.length+" conflicting position(s). Both versions are preserved. "+conflicts.slice(0,4).map(c=>c.key||c.keys?.join(" / ")).join(", ");
export function getStackSyncStatus(storage,account){
  if(!account)return null;
  const s=readState(storage,account);
  return s?{joined:!!s.seedId,pending:!!s.pending,lastSync:s.lastSync||null}:null;
}
// Read only the linked scope and seed, without replaying the entire journal.
 // A pending Stack write must still be allowed to resume under coordination.
export async function getLinkedSyncScope(request,storage,account){
 const state=readState(storage,account);
 if(!state?.seedId||!state.folderId)throw Error("Link this device first");
 const folderId=await folder(request);
 if(folderId!==state.folderId)throw Error("Stack sync folder changed");
 const id=encodeURIComponent(state.seedId);
 const meta=await request(API+"/"+id+"?fields=id,name,parents,trashed");
 if(meta?.id!==state.seedId||meta.name!=="stack-change-"+state.seedId+".json"||!meta.parents?.includes(folderId)||meta.trashed)throw Error("Shared Stack seed unavailable");
 const value=await request(API+"/"+id+"?alt=media");
 readStackJournal([{id:state.seedId,value}]);
 return {folderId,seedId:state.seedId};
}
export async function getLinkedStackJournal(request,storage,account){
  const state=readState(storage,account);
  if(!state?.seedId||state.pending)throw Error("Complete Stack linking or pending sync first");
  const folderId=await folder(request);
  if(folderId!==state.folderId)throw Error("Stack sync folder changed");
  const journal=decodeEntries(await readEntries(request,folderId,state.knownIds,storage,account));
  if(journal.seedId!==state.seedId)throw Error("Shared Stack seed changed");
  return {folderId,journal};
}
const decodeEntries=entries=>readStackJournal(entries,entries.additionalIds||[]);
export async function exchangeStack(args){return withSyncLock(args.account,()=>runExchange(args));}
async function runExchange({request,account,storage,mode,getCurrent,getNodes,apply,confirmJoin=()=>false,progress=()=>{}}){
  const verify=async()=>{const verified=await verifyDriveAccount(request);if(verified.permissionId!==account)throw Error("Google account changed. Nothing applied.");};
  await verify();
  let state=readState(storage,account);
  if(mode==="seed"&&state?.seedId)throw Error("This device is already linked; use Sync now");
  if(mode==="join"&&state?.seedId)throw Error("This device is already linked; use Sync now");
  if(mode==="sync"&&!state?.seedId&&!state?.pending)throw Error("Link this device first");
  const start=getCurrent(),nodes=getNodes(),nodeIds=nodes.map(n=>n.id);
  const folderId=await folder(request,mode==="seed");
  if(state?.folderId&&state.folderId!==folderId)throw Error("Stack sync folder changed; nothing applied");
  const myDevice=device(storage);
  state=state||{folderId,baseline:{},knownIds:[]};
  progress("Reading shared Stack changes…");
  let entries=await readEntries(request,folderId,state.knownIds,storage,account);
  if(state.pending){
    await publish(request,folderId,state.pending);
    entries=await readEntries(request,folderId,[...state.knownIds,state.pending.id],storage,account);
    state={...state,knownIds:[...new Set([...state.knownIds,state.pending.id])],pending:null};writeState(storage,account,state);
  }
  let confirmedSeed=false;
  if(mode==="seed"&&!entries.length){
    const value=makeSeed(start,nodeIds,myDevice);
    const draft=readStackJournal([{id:"draft",value}]);
    const preview=planStackExchange({journal:draft,baseline:start,current:start,localNodes:nodes,joining:true});
    if(preview.conflicts.length)throw Error(conflictMessage(preview.conflicts));
    if(!confirmJoin({seed:true,matched:preview.matched,received:0,skipped:0}))return {cancelled:true};
    confirmedSeed=true;
    const pending=await reserve(request,value);
    state={...state,pending};writeState(storage,account,state);
    progress("Publishing initial Stack layout…");
    await publish(request,folderId,pending);
    entries=await readEntries(request,folderId,[pending.id],storage,account);
    state={...state,knownIds:[...new Set([...state.knownIds,pending.id])],pending:null};writeState(storage,account,state);
  }else if(mode==="seed"&&!state.seedId&&!state.pending&&entries.length&&!entries.some(e=>e.value.kind==="seed"&&e.value.device===myDevice)){
    throw Error("A shared Stack layout already exists. Use Link this device instead.");
  }
  let journal=decodeEntries(entries);
  if(state.seedId&&journal.seedId!==state.seedId)throw Error("Shared Stack seed changed; no layout applied");
  state={...state,knownIds:journal.knownIds};writeState(storage,account,state);
  const joining=!state.seedId;
  let plan=planStackExchange({journal,baseline:state.baseline,current:start,localNodes:nodes,joining});
  if(plan.conflicts.length)throw Error(conflictMessage(plan.conflicts));
  if(joining&&!confirmedSeed&&!confirmJoin({seed:false,matched:plan.matched,received:plan.received,skipped:plan.skipped}))return {cancelled:true};
  if(!sameLayout(start,getCurrent())||JSON.stringify(nodeIds)!==JSON.stringify(getNodes().map(n=>n.id)))throw Error("Local layout changed during sync. Retry when finished moving people.");
  const sent=plan.changes.length;
  if(sent){
    const pending=await reserve(request,{version:1,kind:"change",device:myDevice,changes:plan.changes});
    state={...state,pending};writeState(storage,account,state);
    progress("Uploading "+sent+" changed position(s)…");
    await publish(request,folderId,pending);
    entries=await readEntries(request,folderId,[...journal.knownIds,pending.id],storage,account);
    journal=decodeEntries(entries);
    state={...state,knownIds:journal.knownIds,pending:null};writeState(storage,account,state);
    plan=planStackExchange({journal,baseline:state.baseline,current:start,localNodes:nodes,joining:false});
    if(plan.conflicts.length)throw Error(conflictMessage(plan.conflicts));
    if(plan.changes.length)throw Error("Shared layout changed during upload. Retry sync.");
  }
  await verify();
  if(!sameLayout(start,getCurrent())||JSON.stringify(nodeIds)!==JSON.stringify(getNodes().map(n=>n.id)))throw Error("Local layout changed during sync; retry. Uploaded changes remain safe.");
  // Persist layout before advancing baseline. If interrupted, the older baseline
  // can cause a conservative conflict but cannot silently discard an edit.
  if(!sameLayout(start,plan.next))apply(plan.next);
  writeState(storage,account,{folderId,seedId:journal.seedId,baseline:stackPositions(plan.next,journal.nodeIds),knownIds:journal.knownIds,pending:null,lastSync:new Date().toISOString()});
  return {sent,received:plan.received,matched:plan.matched,skipped:plan.skipped,joined:true};
}
