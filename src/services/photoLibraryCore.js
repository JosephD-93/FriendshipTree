import {FILE_METADATA_FIELDS,photoFileMetadata} from "./photoFileInfo.js";
import {saveNativePhoto,readNativePhoto} from "./nativePhotoAccess.js";
import {fingerprintPhoto} from "./photoInventory.js";
const idOK=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,200}$/.test(x);
const hashOK=x=>typeof x==="string"&&/^sha256-[a-f0-9]{64}$/.test(x);
const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error("Photo database read failed"));});
export const photoKey=(store,r)=>store==="photos"?r.nodeId:r.key;
const hashText=async text=>"sha256-"+Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,"0")).join("");
export async function refIdentity(ref){return hashText(JSON.stringify([ref.store,ref.owner,ref.store==="gallery"?ref.originalKey:"",ref.blobId]));}
const galleryFields=["sourceType","date","captureDate","taggedNodeIds",...FILE_METADATA_FIELDS];
function meta(r){const out={};for(const k of galleryFields){if(k==="taggedNodeIds"){if(Array.isArray(r[k]))out[k]=r[k].filter(idOK);}else if(typeof r[k]==="string"&&r[k].length<=1000)out[k]=r[k];}return out;}
export async function makePhotoRef(store,record,ids){
  const key=photoKey(store,record);
  if(typeof key!=="string"||!key||key.length>500)throw Error("Invalid photo record key");
  const owner=store==="gallery"?record.nodeId:ids.has(key)?key:key.replace(/_photo_\d+$/,"");
  if(!idOK(owner)||!ids.has(owner))return null;
  const fp=await fingerprintPhoto(record.dataUrl);
  const ref={version:1,store,owner,blobId:fp.id,bytes:fp.bytes,mime:fp.mime};
  if(store==="gallery"){ref.originalKey=typeof record.syncOriginalKey==="string"?record.syncOriginalKey:key;ref.meta=meta(record);}
  else {const details=photoFileMetadata(record);if(Object.keys(details).length)ref.meta=details;}
  ref.refId=await refIdentity(ref);return ref;
}
export async function validateRef(r){
  if(r?.version!==1||!["photos","gallery"].includes(r.store)||!idOK(r.owner)||!hashOK(r.blobId)||!hashOK(r.refId)||!Number.isSafeInteger(r.bytes)||r.bytes<=0||r.bytes>30*1024*1024||typeof r.mime!=="string"||!/^image\/[a-z0-9.+-]+$/.test(r.mime))throw Error("Invalid cloud photo reference");
  if(r.store==="gallery"&&(typeof r.originalKey!=="string"||!r.originalKey||r.originalKey.length>500))throw Error("Invalid gallery reference");
  if(await refIdentity(r)!==r.refId)throw Error("Photo reference identity mismatch");
  return {...r,meta:meta(r.meta||{})};
}
export async function verifyBlob(value,ref){
  if(value?.version!==1||value.blobId!==ref.blobId)throw Error("Photo blob identity mismatch");
  const fp=await fingerprintPhoto(value.dataUrl);
  if(fp.id!==ref.blobId||fp.bytes!==ref.bytes||fp.mime!==ref.mime)throw Error("Photo hash or metadata verification failed");
  return value.dataUrl;
}
export async function scanLocal(db,ids,stores,progress=()=>{}){
  const refs=new Map(),keys={photos:new Set(),gallery:new Set()},issues=[];
  for(const store of stores){
    const list=await req(db.transaction(store,"readonly").objectStore(store).getAllKeys());
    for(const key of list)keys[store].add(key);
    for(let i=0;i<list.length;i++){
      const key=list[i],record=await req(db.transaction(store,"readonly").objectStore(store).get(key));
      try{
        if(!record)throw Error("Photo disappeared during scan");
        const ref=await makePhotoRef(store,record,ids);
        if(ref&&!refs.has(ref.refId))refs.set(ref.refId,{ref,key});
      }catch(e){issues.push({store,key,message:e.message});}
      progress("Scanning "+store+" "+(i+1)+"/"+list.length);
    }
  }
  return {refs,keys,issues};
}
export const readLocalPhoto=(db,store,key)=>req(db.transaction(store,"readonly").objectStore(store).get(key)).then(readNativePhoto);
export function allocatePhotoKey(ref,keys){
  if(ref.store==="gallery"){
    if(!keys.has(ref.originalKey))return ref.originalKey;
    const collision=ref.owner+"_sync_"+ref.refId.slice(7);
    if(keys.has(collision))throw Error("Gallery collision already occupied; no photo replaced");
    return collision;
  }
  // Existing direct profile slots are never replaced. Append to indexed slots.
  let max=-1;
  for(const key of keys){if(typeof key!=="string"||!key.startsWith(ref.owner+"_photo_"))continue;const tail=key.slice(ref.owner.length+7);if(/^\d+$/.test(tail))max=Math.max(max,Number(tail));}
  if(max>=100000)throw Error("Profile slot limit reached");
  return ref.owner+"_photo_"+(max+1);
}
export function recordFromRef(ref,key,dataUrl){
  return ref.store==="photos"?{nodeId:key,dataUrl,...photoFileMetadata(ref.meta)}:{...meta(ref.meta||{}),key,nodeId:ref.owner,dataUrl,syncOriginalKey:ref.originalKey};
}
export async function addLocalPhoto(db,store,record){
  // IDB add (not put) makes an unexpected occupied key fail, never overwrite.
  await saveNativePhoto(record);
  const t=db.transaction(store,"readwrite");
  const done=new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=()=>reject(t.error||Error("Photo insert aborted"));t.onerror=()=>reject(t.error||Error("Photo insert failed"));});
  try{t.objectStore(store).add(record);}catch(e){t.abort();await done.catch(()=>{});throw e;}
  await done;
}
