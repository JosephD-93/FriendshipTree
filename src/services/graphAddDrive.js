import {listDriveFiles} from "./driveDownload.js";
import {verifyDriveAccount} from "./migrationPreview.js";
import {getLinkedStackJournal,reserve,publish} from "./stackDriveSync.js";
import {readGraphPackets,planGraphAdd} from "./graphAddCore.js";
const API="https://www.googleapis.com/drive/v3/files";
const prefix="graph-add-";
const keyFor=account=>"friendshiptree_graph_add_v1:"+account;
const pendingFor=account=>"friendshiptree_graph_add_pending_v1:"+account;
const read=(storage,key,fallback)=>JSON.parse(storage.getItem(key)||JSON.stringify(fallback));
const quote=s=>"'"+String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'";
const active=new Set();
async function packets(request,folderId,known){
  const list=(await listDriveFiles(request,quote(folderId)+" in parents and trashed=false")).filter(f=>f.name?.startsWith(prefix));
  if(list.length>500)throw Error("Graph exchange has reached its pilot limit");
  if(known.some(id=>!list.some(f=>f.id===id)))throw Error("A previously seen graph change is missing; no data applied");
  const values=[];
  for(const f of list){
    if(f.name!==prefix+f.id+".json")throw Error("Invalid graph change filename");
    values.push(await request(API+"/"+encodeURIComponent(f.id)+"?alt=media"));
  }
  return {values,ids:list.map(f=>f.id)};
}
export async function exchangeGraph(args){
  if(active.has(args.account))throw Error("Graph exchange already running");
  active.add(args.account);try{return await run(args);}finally{active.delete(args.account);}
}
async function run({request,account,storage,getCurrent,confirm,stage,progress=()=>{}}){
  const verify=async()=>{if((await verifyDriveAccount(request)).permissionId!==account)throw Error("Google account changed");};
  await verify();
  const {folderId,journal}=await getLinkedStackJournal(request,storage,account);
  if(journal.conflicts.length)throw Error("Resolve Stack conflicts before exchanging people");
  const key=keyFor(account),pendingKey=pendingFor(account);
  const seen=read(storage,key,{nodes:[],links:[],known:[]});
  if(seen.seedId&&seen.seedId!==journal.seedId)throw Error("Shared graph seed changed");
  let pending=read(storage,pendingKey,null);
  if(pending){
    if(pending.value.seedId!==journal.seedId)throw Error("Pending graph upload belongs to a different seed");
    await publish(request,folderId,pending,prefix);
  }
  progress("Reading shared people and connections…");
  let remote=await packets(request,folderId,[...seen.known,...(pending?[pending.id]:[])]);
  const start=getCurrent(),startJson=JSON.stringify(start);
  const planFor=()=>planGraphAdd({...start,remote:readGraphPackets(remote.values,journal.seedId),stack:journal,seen});
  let plan=planFor();
  if(!confirm(plan))return {cancelled:true};
  if(JSON.stringify(getCurrent())!==startJson)throw Error("Local records changed; review again");
  const sent=plan.uploadNodes.length,linksSent=plan.uploadLinks.length;
  if(sent||linksSent){
    pending=await reserve(request,{version:1,kind:"graph-add",seedId:journal.seedId,nodes:plan.uploadNodes,links:plan.uploadLinks});
    storage.setItem(pendingKey,JSON.stringify(pending));
    progress("Uploading new people and connections…");
    await publish(request,folderId,pending,prefix);
    remote=await packets(request,folderId,[...remote.ids,pending.id]);
    const updated=planFor();
    if(JSON.stringify(updated.addNodes)!==JSON.stringify(plan.addNodes)||JSON.stringify(updated.addLinks)!==JSON.stringify(plan.addLinks))throw Error("New remote records appeared during upload; review again before applying");
    plan=updated;
  }
  await verify();
  if(JSON.stringify(getCurrent())!==startJson)throw Error("Local records changed during exchange; review again");
  const ledger=JSON.stringify({...plan.nextSeen,known:remote.ids,seedId:journal.seedId});
  const result={sent,linksSent,received:plan.addNodes.length,linksReceived:plan.addLinks.length,skippedPositions:plan.skippedPositions,ambiguous:plan.ambiguous};
  // Stage the graph and ledger together. Keep the upload retry marker until staged
  // values have committed at startup; replaying the same file ID is harmless.
  if(result.received||result.linksReceived){
    await stage(plan,{[key]:ledger,[pendingKey]:null},startJson);
    return {...result,restart:true};
  }
  storage.setItem(key,ledger);storage.removeItem(pendingKey);
  return result;
}
