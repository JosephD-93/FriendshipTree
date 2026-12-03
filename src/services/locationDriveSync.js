import {listDriveFiles} from "./driveDownload.js";
import {getLinkedStackJournal,reserve,publish} from "./stackDriveSync.js";
import {verifyDriveAccount} from "./migrationPreview.js";
import {readVersionedJson} from "./driveVersionCache.js";
import {withSyncLock} from "./syncLock.js";
import {getPlaces,readArray,writeLocations,PLACES_KEY,VISITS_KEY,mergeImports} from "../design/locationHistory.js";
import {getDays,getRegions,savePaths,saveRegion,getAdventureRevision} from "../design/adventureStorage.js";
import {canonical,placeSnapshot,readAssignmentJournal,planAssignments,assignmentBaseline,applyAssignments,chunkRecords,packetHash,validateBulk,reusableBulkHashes} from "./locationSyncCore.js";
const API="https://www.googleapis.com/drive/v3/files",assignmentPrefix="location-assign-",bulkPrefix="location-bulk-";
const quote=s=>"'"+String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'";
const key=(account,folder)=>"ft_location_exchange_v1:"+account+":"+folder;
const flag=account=>"ft_location_sync_enabled_v1:"+account;
export const locationSyncEnabled=(storage,account)=>storage.getItem(flag(account))==="1";
const load=(storage,k,fallback)=>JSON.parse(storage.getItem(k)||JSON.stringify(fallback));
const list=(request,folder)=>listDriveFiles(request,quote(folder)+" in parents and trashed=false and (name contains 'location-assign-' or name contains 'location-bulk-')");
const fetchJson=(request,id)=>request(API+"/"+encodeURIComponent(id)+"?alt=media");
const matchName=/^location-bulk-(visits|routes|maps)-([a-f0-9]{64})-(.+)\.json$/;
export async function exchangeLocations(args){return withSyncLock(args.account,()=>run(args))}
async function run({request,account,storage=localStorage,bulk=false,automatic=false,progress=()=>{},allowBulk=async()=>true}){
 if(!locationSyncEnabled(storage,account)){
  if(automatic)return {sent:0,received:0,bulkDeferred:false,disabled:true};
  if(!window.confirm("Share your location assignments, imported visit/route history and downloaded street maps privately in your existing Google Drive sync space? Both linked devices can receive this data. Large map/history transfers use Wi-Fi."))return {sent:0,received:0,disabled:true};
  storage.setItem(flag(account),"1");
 }
 const verify=async()=>{if((await verifyDriveAccount(request)).permissionId!==account)throw Error("Google account changed; location sync stopped")};
 await verify();const {folderId,journal:stack}=await getLinkedStackJournal(request,storage,account);
 const stateKey=key(account,folderId),state=load(storage,stateKey,{baseline:{},known:[],seen:{}});
 if(state.seedId&&state.seedId!==stack.seedId)throw Error("Location data belongs to a different linked graph");
 state.seedId=stack.seedId;
 const persist=()=>storage.setItem(stateKey,JSON.stringify(state));
 const assignmentFiles=files=>files.filter(f=>f.name?.startsWith(assignmentPrefix));
 const loadAssignments=async files=>{
  const entries=assignmentFiles(files);if(entries.length>1000)throw Error("Location assignment journal reached its safety limit");
  if(state.known.some(id=>!entries.some(f=>f.id===id)))throw Error("A previously shared assignment is missing; sync paused");
  if(entries.some(f=>f.name!==assignmentPrefix+f.id+".json"))throw Error("Invalid location assignment filename");
  return readAssignmentJournal((await readVersionedJson({request,storage,account,folder:folderId,kind:"location-assignments",files:entries})).entries,stack.seedId);
 };
 progress("Checking shared location assignments…");
 let files=await list(request,folderId);
 // Resume the reserved immutable assignment packet if the previous upload was interrupted.
 const pendingKey=stateKey+":pending";
 const pending=load(storage,pendingKey,null);
 if(pending){if(pending.value.seedId!==stack.seedId)throw Error("Pending location edit belongs to another graph");await publish(request,folderId,pending,assignmentPrefix);files=await list(request,folderId)}
 let journal=await loadAssignments(files);
 const start=placeSnapshot(getPlaces(storage)),snapshot=canonical([...start].sort(([a],[b])=>a.localeCompare(b)));
 const unchanged=()=>canonical([...placeSnapshot(getPlaces(storage))].sort(([a],[b])=>a.localeCompare(b)))===snapshot;
 const plan=()=>planAssignments(start,journal,state.baseline);
 let p=plan();
 const assertNoConflicts=()=>{if(p.conflicts.length)throw Error("Location assignment conflict ("+p.conflicts.slice(0,5).map(id=>start.get(id)?.name||journal.values.get(id)?.name||id).join(", ")+"). Both versions preserved; resolve before syncing.")};
 assertNoConflicts();let sent=p.changes.length,received=0;
 if(sent){
  const packet=await reserve(request,{version:1,kind:"location-assignments",seedId:stack.seedId,changes:p.changes});storage.setItem(pendingKey,JSON.stringify(packet));
  await publish(request,folderId,packet,assignmentPrefix);files=await list(request,folderId);journal=await loadAssignments(files);
  if(!journal.known.includes(packet.id))throw Error("Location upload not yet visible; retry");
  p=plan();assertNoConflicts();if(p.changes.length)throw Error("Shared assignments changed during sync; retry");
 }
 await verify();if(!unchanged())throw Error("Local locations changed during sync; retry");
 if(p.patches.length){writeLocations(PLACES_KEY,applyAssignments(start,p.patches));received=p.patches.length}
 state.baseline=assignmentBaseline(journal);state.known=journal.known;persist();storage.removeItem(pendingKey);
 if(!bulk)return {sent,received,bulkDeferred:false};
 if(!await allowBulk())return {sent,received,bulkDeferred:true};
 const ensureNetwork=async()=>{if(!await allowBulk())throw Error("Location map/history transfer paused; reconnect to Wi-Fi and retry");};
 await ensureNetwork();
 progress("Checking saved maps and recorded routes…");
 const remote=new Map();
 for(const file of files){
  if(!file.name?.startsWith(bulkPrefix))continue;
  const m=matchName.exec(file.name);if(!m||m[3]!==file.id)throw Error("Invalid location bulk filename");
  if(!remote.has(m[2]))remote.set(m[2],[]);remote.get(m[2]).push({file,kind:m[1]});
 }
 const rawVisits=storage.getItem(VISITS_KEY)||"[]";
 const revisions={visits:await packetHash(rawVisits),routes:await getAdventureRevision("days"),maps:await getAdventureRevision("regions")};
 const packets=[],localHashes=new Set(),checkpoint={};
 for(const kind of ["visits","routes","maps"]){
  const reused=reusableBulkHashes(state.bulkCheckpoint?.[kind],revisions[kind],remote,kind);
  if(reused){for(const h of reused)localHashes.add(h);checkpoint[kind]={revision:revisions[kind],hashes:reused};continue;}
  let rows;
  if(kind==="visits"){
   let visits;try{visits=JSON.parse(rawVisits);if(!Array.isArray(visits))visits=[];}catch{visits=[];}
   // Canonicalise once per row rather than repeatedly inside the comparator.
   visits=visits.map(v=>({v,key:canonical(v)})).sort((a,b)=>a.key.localeCompare(b.key)).map(x=>x.v);
   rows=chunkRecords(visits,r=>r.day.slice(0,7));
  }else if(kind==="routes"){
   const days=(await getDays()).sort((a,b)=>a.day.localeCompare(b.day));
   rows=chunkRecords(days,r=>r.day.slice(0,7));
  }else rows=(await getRegions()).map(r=>({group:r.id,rows:[r]}));
  const hashes=[];
  for(const {group,rows:items} of rows){
   // Give the WebView a rendering opportunity between large fingerprint operations.
   await new Promise(resolve=>setTimeout(resolve,0));
   const value={version:1,seedId:stack.seedId,kind,group,rows:items};validateBulk(value,stack.seedId);
   const hash=await packetHash(value);packets.push({value,hash});localHashes.add(hash);hashes.push(hash);
  }
  // Do not cache a revision if a write raced the database read.
  const after=kind==="visits"?await packetHash(storage.getItem(VISITS_KEY)||"[]"):await getAdventureRevision(kind==="routes"?"days":"regions");
  if(revisions[kind]&&after===revisions[kind])checkpoint[kind]={revision:after,hashes};
 }
 let bulkSent=0,bulkReceived=0;
 for(const {value,hash} of packets){
  if(remote.has(hash))continue;
  await ensureNetwork();await verify();
  progress("Sharing "+value.kind+" · "+(bulkSent+1)+" new file(s)");
  const k=stateKey+":bulk:"+hash;let reserved=storage.getItem(k);
  if(!reserved){reserved=(await reserve(request,null)).id;storage.setItem(k,reserved)}
  await publish(request,folderId,{id:reserved,value},bulkPrefix+value.kind+"-"+hash+"-");
  storage.removeItem(k);bulkSent++;
 }
 // Apply only unseen content-addressed packets; a successful import is persisted
 // before recording its hash so interruption is safe to retry.
 for(const [hash,entries] of remote){
  if(localHashes.has(hash)||state.seen[hash]===true)continue;
  await ensureNetwork();const {file,kind}=entries[0];progress("Receiving "+kind+" · "+(bulkReceived+1)+" new file(s)");
  const value=validateBulk(await fetchJson(request,file.id),stack.seedId);
  if(value.kind!==kind||await packetHash(value)!==hash)throw Error("Location data verification failed");
  await verify();await ensureNetwork();
  if(kind==="visits")writeLocations(VISITS_KEY,mergeImports(readArray(storage,VISITS_KEY),value.rows));
  else if(kind==="routes")await savePaths(value.rows);
  else{
   const existing=await getRegions(),byId=new Map(existing.map(r=>[r.id,r]));
   for(const r of value.rows){const old=byId.get(r.id);if(!old||Number(r.createdAt)>Number(old.createdAt)){await saveRegion(r);byId.set(r.id,r)}}
  }
  state.seen[hash]=true;persist();bulkReceived++;
 }
 for(const hash of localHashes)state.seen[hash]=true;state.bulkCheckpoint=checkpoint;persist();
 return {sent:sent+bulkSent,received:received+bulkReceived,bulkSent,bulkReceived,bulkDeferred:false};
}
