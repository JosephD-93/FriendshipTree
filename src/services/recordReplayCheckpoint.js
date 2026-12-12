// A device-local materialized checkpoint is disposable, not a new cloud revision.
// Use it only when every covered file still has precisely the verified identity,
// name and version, and the device's acknowledged merge base is that checkpoint.
import {cacheAccess} from "./driveVersionCache.js";
import {metadataStamp} from "./driveRecordIndex.js";
import {decodeCollection,normalizeRecords} from "./recordExchangeCore.js";
const key=(account,folder,collection)=>"record-replay-v1:"+JSON.stringify([account,folder,collection]);
export function makeReplayCheckpoint({seed,collection,head,records,files}){
 const metadata=metadataStamp(files);
 if(metadata===null||typeof head!=="string"||!files.some(f=>f.id===head))return null;
 return {version:1,seed,collection,head,metadata,records:normalizeRecords(records)};
}
export function checkpointTail(checkpoint,{seed,collection,baseHead,pending,files}){
 if(pending||!checkpoint||checkpoint.version!==1||checkpoint.seed!==seed||checkpoint.collection!==collection||typeof baseHead!=="string"||checkpoint.head!==baseHead||metadataStamp(files)===null)return null;
 try{
  const known=JSON.parse(checkpoint.metadata),live=new Map(files.map(f=>[f.id,f]));
  if(!Array.isArray(known)||!known.length||live.size!==files.length||known.length>files.length)return null;
  const ids=new Set();
  for(const row of known){if(!Array.isArray(row)||row.length!==3)return null;const [id,name,version]=row,f=live.get(id);if(ids.has(id)||typeof version!=="string"||!/^\d+$/.test(version)||!f||f.name!==name||f.version!==version)return null;ids.add(id);}
  if(!ids.has(baseHead))return null;
  const records=normalizeRecords(checkpoint.records);
  return {records,files:files.filter(f=>!ids.has(f.id))};
 }catch{return null;}
}
export async function readCheckpointedJournal({checkpoint,seed,collection,baseHead,pending,files,fetchEntries,allowConcurrent=false}){
 const tail=checkpointTail(checkpoint,{seed,collection,baseHead,pending,files});
 if(!tail)return {journal:decodeCollection(await fetchEntries(files),seed,collection,{allowConcurrent}),covered:0};
 // A synthetic root represents ONLY the locally verified previous head. Any
 // new branch from an older ancestor or a disconnected root fails validation.
 const entries=tail.files.length?await fetchEntries(tail.files):[];
 const root={id:baseHead,value:{version:1,kind:"record-collection",seedId:seed,collection,parent:null,records:tail.records}};
 try{return {journal:decodeCollection([root,...entries],seed,collection,{allowConcurrent}),covered:files.length-tail.files.length};}
 catch(error){
  // A branch or merge can refer to an ancestor hidden by the synthetic root.
  // When enabled, re-read verified immutable history rather than guessing.
  if(!allowConcurrent)throw error;
  return {journal:decodeCollection(await fetchEntries(files),seed,collection,{allowConcurrent}),covered:0};
 }
}
export async function loadReplayCheckpoint(storage,account,folder,collection){try{const value=await cacheAccess(storage,key(account,folder,collection),false);return value?.version===1?value:null}catch{return null}}
export async function saveReplayCheckpoint(storage,account,folder,collection,value){try{await cacheAccess(storage,key(account,folder,collection),true,value)}catch{}}
