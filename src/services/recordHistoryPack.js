// Non-destructive history packing: original immutable files remain authoritative.
import {listDriveFiles} from "./driveDownload.js";
import {reserve,publish} from "./stackDriveSync.js";
import {decodeCollection} from "./recordExchangeCore.js";
const MIN=64,MAX_BYTES=6*1024*1024,MAX_ROWS=500;
const API="https://www.googleapis.com/drive/v3/files/";
const quote=s=>"'"+String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'";
const versionOK=v=>typeof v==="string"&&/^\d+$/.test(v);
const hashOK=s=>typeof s==="string"&&/^[a-f0-9]{64}$/i.test(s);
export async function packetHash(value){
 const bytes=new TextEncoder().encode(JSON.stringify(value));
 const hash=await globalThis.crypto.subtle.digest("SHA-256",bytes);
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");
}
export async function verifiedPackEntries(pack,{seed,collection,files,hash=packetHash}){
 if(pack?.version!==1||pack.kind!=="record-history-pack"||pack.seedId!==seed||pack.collection!==collection||!Array.isArray(pack.entries)||pack.entries.length<MIN||pack.entries.length>MAX_ROWS||JSON.stringify(pack).length>MAX_BYTES)throw Error("Invalid history pack");
 const live=new Map(files.map(f=>[f.id,f])),seen=new Set(),entries=[];
 for(const row of pack.entries){
  const f=live.get(row?.id);
  if(!f||seen.has(row.id)||row.name!==f.name||row.version!==f.version||!versionOK(f.version)||!hashOK(f.sha256Checksum)||row.sha256!==f.sha256Checksum||await hash(row.value)!==f.sha256Checksum.toLowerCase())throw Error("History pack does not match original revision");
  seen.add(row.id);entries.push({id:row.id,value:row.value});
 }
 return entries;
}
export async function readPackedHistory({request,folder,seed,collection,files,readOriginal,verify=async()=>{},progress=()=>{}}){
 if(files.length<MIN||!globalThis.crypto?.subtle)return readOriginal(files);
 const prefix="record-history-pack-v1-"+collection+"-",recordPrefix="records-v1-"+collection+"-";
 let live,packFiles;
 try{
  live=(await listDriveFiles(request,quote(folder)+" in parents and trashed=false and name contains "+quote(recordPrefix))).filter(f=>f.name?.startsWith(recordPrefix));
  const byId=new Map(live.map(f=>[f.id,f]));
  if(files.some(f=>{const a=byId.get(f.id);return !a||a.name!==f.name||a.version!==f.version||!versionOK(a.version)||!hashOK(a.sha256Checksum);}))return readOriginal(files);
  packFiles=(await listDriveFiles(request,quote(folder)+" in parents and trashed=false and name contains "+quote(prefix))).filter(f=>f.name===prefix+f.id+".json").sort((a,b)=>String(b.createdTime).localeCompare(String(a.createdTime)));
 }catch{return readOriginal(files);}
 let packed=[];
 for(const f of packFiles.slice(0,3)){
  try{
   if(Number(f.size)>MAX_BYTES*4)continue;
   const value=await request(API+encodeURIComponent(f.id)+"?alt=media");
   const entries=await verifiedPackEntries(value,{seed,collection,files:live});
   const wanted=new Set(files.map(f=>f.id)),matching=entries.filter(e=>wanted.has(e.id));
   if(matching.length>packed.length)packed=matching;
  }catch{/* Pack corruption or stale metadata never replaces original reads. */}
 }
 const included=new Map(packed.map(e=>[e.id,e]));
 const rest=await readOriginal(files.filter(f=>!included.has(f.id)));
 const map=new Map([...packed,...rest].map(e=>[e.id,e])),entries=files.map(f=>map.get(f.id));
 if(entries.some(e=>!e))throw Error("Missing original revision");
 // A pack is an optional acceleration sidecar, never a new logical head.
 // Create only for a complete, validated journal, at most every MIN new files.
 if(files.length-packed.length>=MIN&&files.length===live.length&&packFiles.length<30){
  try{
   const journal=decodeCollection(entries,seed,collection);
   if(journal.head){
    const byId=new Map(live.map(f=>[f.id,f])),pack={version:1,kind:"record-history-pack",seedId:seed,collection,entries:entries.map(e=>{const f=byId.get(e.id);return {id:e.id,name:f.name,version:f.version,sha256:f.sha256Checksum,value:e.value};})};
    await verifiedPackEntries(pack,{seed,collection,files:live});
    await verify();progress("Packing verified "+collection+" history (originals retained)…");
    const pending=await reserve(request,pack);await publish(request,folder,pending,prefix);
   }
  }catch{/* Optional optimisation never prevents normal record sync. */}
 }
 return entries;
}
