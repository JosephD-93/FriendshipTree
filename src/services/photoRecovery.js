import {fingerprintPhoto} from "./photoInventory.js";
import {inspectPhoto} from "./photoFileInfo.js";
import {photoWriteTransaction,putPhotoRecord} from "./photoDatabase.js";
import {backupIdentity} from "./incrementalLocalBackup.js";
import {listDriveSnapshots,listDriveFiles} from "./driveDownload.js";
import {cloudRecoveryRefs} from "./cloudRecovery.js";
const req=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
export const readRepairRecord=(db,store,key)=>req(db.transaction(store,"readonly").objectStore(store).get(key));
const keyOf=(store,r)=>store==="photos"?r?.nodeId:r?.key;
const validKey=k=>typeof k==="string"&&/^[A-Za-z0-9_.-]{1,500}$/.test(k)&&!k.includes("..");
const photoKind=store=>store==="photos"?"profile":"gallery";
const imageDecode=src=>new Promise((resolve,reject)=>{const img=new Image(),timer=setTimeout(()=>reject(Error("Image decoding timed out")),10000);img.onload=()=>{clearTimeout(timer);img.naturalWidth&&img.naturalHeight?resolve(true):reject(Error("Empty image"))};img.onerror=()=>{clearTimeout(timer);reject(Error("Image cannot be decoded"))};img.src=src;});
export function normalizeRepairData(value){
 if(typeof value!=="string"||value.length>40*1024*1024)throw Error("No usable image data");
 const match=/^data:(image\/[a-z0-9.+-]+)(?:;[^,]*)?,(.*)$/is.exec(value.trim());
 if(!match)throw Error("Not embedded image data");
 const prefix=value.trim().slice(0,value.trim().indexOf(","));
 if(!/;base64(?:;|$)/i.test(prefix))throw Error("Image is not base64 encoded");
 const encoded=match[2].replace(/\s/g,"").replace(/-/g,"+").replace(/_/g,"/");
 if(!encoded||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))throw Error("Invalid image encoding");
 const raw=encoded.replace(/=+$/,"");if(raw.length%4===1)throw Error("Incomplete image encoding");
 const dataUrl="data:"+match[1].toLowerCase()+";base64,"+raw.padEnd(Math.ceil(raw.length/4)*4,"=");
 const detected=inspectPhoto({dataUrl}).detected;
 if(detected==="Unknown")throw Error("Unrecognised image bytes");
 return dataUrl.replace(/^data:[^;,]+/,"data:"+detected);
}
export async function verifiedRepairCandidate(record,{decode=imageDecode}={}){
 const dataUrl=normalizeRepairData(record?.dataUrl);
 const fp=await fingerprintPhoto(dataUrl);
 await decode(dataUrl);
 return {...record,dataUrl,fp};
}
export async function searchPhotoRecovery({db,store,key,fs,folder,request,progress=()=>{},decode=imageDecode,maxAssets=600}){
 if(!["photos","gallery"].includes(store)||!validKey(key))throw Error("Unsupported recovery record identity");
 const original=await readRepairRecord(db,store,key);if(!original)throw Error("Photo record no longer exists");
 const candidates=[],seen=new Set(),notes=[];
 const add=async(record,source)=>{
  if(keyOf(store,record)!==key)return;
  try{const verified=await verifiedRepairCandidate(record,{decode});if(!seen.has(verified.fp.id)){seen.add(verified.fp.id);candidates.push({source,record:verified});}}catch{}
 };
 progress("Checking stored image encoding…");await add(original,"Repaired stored encoding");
 if(candidates.length)return {original,candidates,notes};
 if(fs&&store==="photos"){
  progress("Checking device photo copies…");
  for(const ext of ["jpg","png"]){try{const v=await fs.readFile({directory:"DOCUMENTS",path:"ft_photo_"+key+"."+ext});if(typeof v.data==="string")await add({...original,dataUrl:"data:image/"+(ext==="jpg"?"jpeg":"png")+";base64,"+v.data},"Device photo copy");}catch{}}
 }
 if(candidates.length)return {original,candidates,notes};
 let checked=0;
 const consume=()=>{if(checked>=maxAssets)throw Error("Search limit reached; other copies may still exist");checked++;progress("Checking recovery photo "+checked+"…");};
 if(fs&&typeof folder==="string"&&folder&&!folder.includes("..")&&!folder.includes("\\")){
  try{
   const read=async path=>JSON.parse((await fs.readFile({directory:"DOCUMENTS",path,encoding:"utf8"})).data);
   const list=await fs.readdir({directory:"DOCUMENTS",path:folder});
   const names=(list.files||[]).map(f=>typeof f==="string"?f:f.name).filter(n=>/^friendshiptree-auto-[A-Za-z0-9._-]+$/.test(n)).sort().reverse();
   const visited=new Set();
   for(const name of names.slice(0,4)){
    let manifest;try{manifest=await read(folder+"/"+name+"/manifest.json");}catch{continue;}
    const names=store==="photos"?manifest.photoFiles:manifest.galleryFiles;
    if(!Array.isArray(names))continue;
    for(const relative of names){
     if(typeof relative!=="string"||!/^photos\/[A-Za-z0-9._-]+\.json$/.test(relative)||relative.includes(".."))continue;
     const path=manifest.incrementalRecovery?folder+"/incremental-assets/photos/"+relative.split("/").at(-1):folder+"/"+name+"/"+relative;
     if(visited.has(path))continue;visited.add(path);consume();
     try{const record=await read(path);if(keyOf(store,record)!==key)continue;const digest=/-(\w{64})\.json$/.exec(relative)?.[1];if(manifest.incrementalRecovery&&(!digest||(await backupIdentity(record)).hash!==digest))continue;await add(record,"Device recovery · "+name);}catch{}
    }
    if(candidates.length)break;
   }
  }catch(e){notes.push("Device recovery: "+e.message);}
 }
 if(candidates.length)return {original,candidates,notes};
 if(request){
  checked=0;
  try{
   const snapshots=(await listDriveSnapshots(request)).filter(s=>s.appProperties?.backupKind==="full-v2").slice(0,4);
   const api="https://www.googleapis.com/drive/v3/files/",visited=new Set();
   for(const snapshot of snapshots){
    const manifest=await request(api+encodeURIComponent(snapshot.manifestId)+"?alt=media"),refs=cloudRecoveryRefs(manifest,snapshot.id);
    const pool=await request(api+encodeURIComponent(manifest.assetFolderId)+"?fields=id,name,parents,trashed");
    if(pool?.trashed||pool?.name!=="backup-assets-v2-"+manifest.backupDeviceId||!snapshot.parents?.some(p=>pool.parents?.includes(p)))continue;
    const files=await listDriveFiles(request,"'"+manifest.assetFolderId.replace(/'/g,"\\'")+"' in parents and trashed=false"),byId=new Map(files.map(f=>[f.id,f]));
    for(const ref of refs.values()){
     if(!ref.name.startsWith(photoKind(store)+"-")||visited.has(ref.id))continue;
     visited.add(ref.id);consume();
     const meta=byId.get(ref.id);if(!meta||meta.name!==ref.name||Number(meta.size)!==ref.size||meta.md5Checksum!==ref.md5Checksum)continue;
     const record=await request(api+encodeURIComponent(ref.id)+"?alt=media");
     if(keyOf(store,record)!==key)continue;
     const identity=await backupIdentity(record);if(identity.hash!==ref.name.slice(photoKind(store).length+1,-5)||identity.size!==ref.size)continue;
     await add(record,"Drive recovery · "+(manifest.sourceDevice||snapshot.name));
    }
    if(candidates.length)break;
   }
  }catch(e){notes.push("Drive recovery: "+e.message);}
 }
 return {original,candidates,notes};
}
export async function applyPhotoRepair(db,store,key,original,replacement,{decode=imageDecode}={}){
 if(!["photos","gallery"].includes(store)||keyOf(store,original)!==key)throw Error("Invalid repair identity");
 const verified=await verifiedRepairCandidate({...replacement,[store==="photos"?"nodeId":"key"]:key},{decode});
 // Preserve the complete original atomically with the corrected record.
 const tx=photoWriteTransaction(db,store),table=tx.objectStore(store);
 return new Promise((resolve,reject)=>{
  let changed=false;const get=table.get(key);
  get.onsuccess=()=>{try{
   const current=get.result;if(!current||JSON.stringify(current)!==JSON.stringify(original)){tx.abort();return;}
   const {fp,...record}=verified;
   const {displayThumbnail,thumbnailVersion,repairOriginal,repairAt,...next}=record;
   putPhotoRecord(tx,store,{...next,repairOriginal:current,repairAt:new Date().toISOString()});changed=true;
  }catch{tx.abort();}};
  tx.oncomplete=()=>changed?resolve(true):reject(Error("Photo changed; recheck before repair"));
  tx.onabort=tx.onerror=()=>reject(tx.error||Error("Photo changed or repair could not be saved"));
 });
}

export async function retainUnreadablePhoto(db,store,key,original){
 if(!["photos","gallery"].includes(store)||keyOf(store,original)!==key)throw Error("Invalid retained photo identity");
 const tx=db.transaction([store,"syncPhotoIndex"],"readwrite");
 return new Promise((resolve,reject)=>{
  let saved=false;const get=tx.objectStore(store).get(key);
  get.onsuccess=()=>{if(JSON.stringify(get.result)!==JSON.stringify(original)){tx.abort();return;}tx.objectStore("syncPhotoIndex").put({store,key,ref:null,issue:{message:"Retained for recovery",retained:true}});saved=true;};
  tx.oncomplete=()=>saved?resolve(true):reject(Error("Photo changed; recheck"));
  tx.onabort=tx.onerror=()=>reject(tx.error||Error("Photo changed; recheck"));
 });
}
