import {listDriveFiles} from "./driveDownload.js";
import {cacheAccess} from "./driveVersionCache.js";
const API="https://www.googleapis.com/drive/v3/changes";
const PREFIX="records-v1-";
const DAY=86400000,MAX_FILES=16000;
const key=(account,folder,seed)=>"record-feed-v1:"+JSON.stringify([account,folder,seed]);
const quote=s=>"'"+String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'";
const tokenOK=t=>typeof t==="string"&&t.length>0&&t.length<8192;
const fileOK=f=>f&&typeof f.id==="string"&&f.id.length>0&&typeof f.name==="string"&&f.name.startsWith(PREFIX);
function mapFiles(files){if(!Array.isArray(files)||files.length>MAX_FILES)throw Error("Invalid record file index");const map=new Map();for(const f of files){if(!fileOK(f)||map.has(f.id))throw Error("Invalid record file index entry");map.set(f.id,{id:f.id,name:f.name,version:f.version});}return map;}
async function catchUp(request,folder,token,files){const index=mapFiles(files),seen=new Set();let pageToken=token;for(let i=0;i<100;i++){if(!tokenOK(pageToken)||seen.has(pageToken))throw Error("Invalid Drive changes cursor");seen.add(pageToken);const params=new URLSearchParams({pageToken,spaces:"drive",includeRemoved:"true",includeCorpusRemovals:"true",pageSize:"1000",fields:"nextPageToken,newStartPageToken,changes(fileId,removed,changeType,file(id,name,parents,trashed,version))"});const page=await request(API+"?"+params);if(!Array.isArray(page?.changes))throw Error("Invalid Drive changes response");for(const c of page.changes){if(c.changeType==="drive")continue;const id=c.fileId;if(typeof id!=="string"||!id)throw Error("Missing Drive change identity");if(id===folder&&(c.removed||c.file?.trashed))throw Error("Shared folder unavailable");if(c.removed){index.delete(id);continue;}const file=c.file;if(!file||file.id!==id||typeof file.name!=="string"||!Array.isArray(file.parents)){if(index.has(id)||file?.name?.startsWith(PREFIX))throw Error("Incomplete record file change");continue;}if(file.trashed||!file.parents.includes(folder)||!file.name.startsWith(PREFIX)){index.delete(id);continue;}index.set(id,{id,name:file.name,version:file.version});}if(index.size>MAX_FILES)throw Error("Record index too large");if(page.nextPageToken){pageToken=page.nextPageToken;continue;}if(!tokenOK(page.newStartPageToken))throw Error("Missing next Drive changes cursor");return {token:page.newStartPageToken,files:[...index.values()]};}throw Error("Drive changes page limit reached");}
export function createDriveRecordIndex({request,storage,account,folder,seed,now=()=>Date.now()}){const k=key(account,folder,seed);let current=null,loaded=false,disabled=false;const full=async()=>mapFiles((await listDriveFiles(request,quote(folder)+" in parents and trashed=false and name contains "+quote(PREFIX))).filter(f=>f.name?.startsWith(PREFIX)));const save=async value=>{current=value;try{await cacheAccess(storage,k,true,value)}catch{}};return {async read({fresh=false}={}){if(fresh){loaded=true;await save(null);return {files:[...(await full()).values()],mode:"full"};}if(!loaded){loaded=true;try{const cached=await cacheAccess(storage,k,false);if(cached?.version===1&&tokenOK(cached.token)&&Number.isFinite(cached.fullAt)&&now()-cached.fullAt>=0&&now()-cached.fullAt<DAY){mapFiles(cached.files);current=cached;}}catch{}}
 if(!disabled&&current&&now()-current.fullAt<DAY){try{const next=await catchUp(request,folder,current.token,current.files);await save({version:1,fullAt:current.fullAt,...next});return {files:next.files,mode:"changes"};}catch{current=null;}}
 if(!disabled){try{const start=await request(API+"/startPageToken?fields=startPageToken");if(!tokenOK(start?.startPageToken))throw Error("Missing Drive cursor");const initial=[...(await full()).values()];const next=await catchUp(request,folder,start.startPageToken,initial);await save({version:1,fullAt:now(),...next});return {files:next.files,mode:"initial"};}catch{disabled=true;current=null;try{await cacheAccess(storage,k,true,null)}catch{}}}
 // Failed or unsupported feed: always query fresh metadata, never use stale index.
 return {files:[...(await full()).values()],mode:"full"};
 }};}
export const metadataStamp=files=>files.every(f=>typeof f.version==="string"&&/^\d+$/.test(f.version))?JSON.stringify(files.map(f=>[f.id,f.name,f.version]).sort((a,b)=>a[0].localeCompare(b[0]))):null;
export function receiptMatches(receipt,{head,stamp,metadata,seed}){return !!receipt&&receipt.seed===seed&&receipt.head===head&&typeof stamp==="string"&&stamp===receipt.stamp&&typeof metadata==="string"&&metadata===receipt.metadata;}
export async function getRecordReceipt(storage,account,folder,collection){try{return await cacheAccess(storage,"record-receipt-v1:"+JSON.stringify([account,folder,collection]),false)}catch{return null}}
export async function saveRecordReceipt(storage,account,folder,collection,value){try{await cacheAccess(storage,"record-receipt-v1:"+JSON.stringify([account,folder,collection]),true,value)}catch{}}

 // A group can provisionally reuse one inventory for its receipt checks.
 // Confirm those skips against a second observation before acknowledging them.
export async function confirmUnchangedReceipts({checks,files,getStamp,prepare}){
 const verified=[],retry=[];
 for(const check of checks){
  try{
   const prefix="records-v1-"+check.collection+"-",rows=files.filter(f=>f.name?.startsWith(prefix));
   if(rows.length>500||rows.some(f=>f.name!==prefix+f.id+".json"))throw Error("Invalid collection inventory");
   if(metadataStamp(rows)!==check.metadata)throw Error("Drive changed");
   await prepare?.(check.collection);
   if(getStamp(check.collection)!==check.stamp)throw Error("Local records changed");
   verified.push(check);
  }catch{retry.push(check.collection);}
 }
 return {verified,retry};
}
