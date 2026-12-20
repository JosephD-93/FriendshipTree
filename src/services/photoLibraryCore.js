import {hasPhotoIndex,photoWriteTransaction,putPhotoRecord} from "./photoDatabase.js";
import {FILE_METADATA_FIELDS,photoFileMetadata} from "./photoFileInfo.js";
import {cleanPhotoEdits,hasPhotoEdits,applyPhotoEdits,samePhotoEdits} from "./photoEditState.js";
import {cleanFaceTags} from "../design/photoAttendance.js";
import {saveNativePhoto,readNativePhoto} from "./nativePhotoAccess.js";
import {fingerprintPhoto} from "./photoInventory.js";
const idOK=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,200}$/.test(x);
const hashOK=x=>typeof x==="string"&&/^sha256-[a-f0-9]{64}$/.test(x);
const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error("Photo database read failed"));});
export const photoKey=(store,r)=>store==="photos"?r.nodeId:r.key;
const hashText=async text=>"sha256-"+Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,"0")).join("");
export async function refIdentity(ref){return hashText(JSON.stringify([ref.store,ref.owner,ref.store==="gallery"?ref.originalKey:"",ref.blobId]));}
const galleryFields=["sourceType","date","captureDate","taggedNodeIds",...FILE_METADATA_FIELDS];
function meta(r){const out={};for(const k of galleryFields){if(k==="taggedNodeIds"){if(Array.isArray(r[k]))out[k]=r[k].filter(idOK);}else if(typeof r[k]==="string"&&r[k].length<=1000)out[k]=r[k];}if(Array.isArray(r.faceTags))out.faceTags=cleanFaceTags(r.faceTags,out.taggedNodeIds||[]);if(hasPhotoEdits(r.photoEdits))out.photoEdits=cleanPhotoEdits(r.photoEdits);return out;}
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
// Only cache successful fingerprints. A local mutation invalidates its row in
// the same IDB transaction; missing/corrupt records are rechecked next time.
function indexRefStillApplies(store,key,ref,ids){
  if(!ref||ref.store!==store||!ids.has(ref.owner))return false;
  return store==="gallery"||ref.owner===(ids.has(key)?key:key.replace(/_photo_\d+$/,""));
}
function sameIndexedRecord(a,b){
  return !!a&&!!b&&a.dataUrl===b.dataUrl&&a.nodeId===b.nodeId&&a.key===b.key&&a.syncOriginalKey===b.syncOriginalKey&&JSON.stringify(meta(a))===JSON.stringify(meta(b));
}
async function cacheRef(db,store,key,record,ref,issue=null){
  if(!hasPhotoIndex(db)||!ref&&!issue)return;
  await new Promise((resolve,reject)=>{
    const tx=db.transaction([store,"syncPhotoIndex"],"readwrite");
    const get=tx.objectStore(store).get(key);
    get.onsuccess=()=>{if(sameIndexedRecord(get.result,record))tx.objectStore("syncPhotoIndex").put({store,key,ref,...(issue?{issue}:{})});};
    tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error);
  });
}
export async function scanLocal(db,ids,stores,progress=()=>{},{full=false}={}){
  const refs=new Map(),keys={photos:new Set(),gallery:new Set()},issues=[],retained=[];
  let cached=new Map(),keyLists=new Map(),reused=0,hashed=0;
  if(hasPhotoIndex(db)){
    // Read lightweight primary keys and index rows in one consistent snapshot.
    const tx=db.transaction([...stores,"syncPhotoIndex"],"readonly");
    const requests=stores.map(store=>req(tx.objectStore(store).getAllKeys()).then(list=>keyLists.set(store,list)));
    const rows=req(tx.objectStore("syncPhotoIndex").getAll());
    await Promise.all(requests);
    if(!full)cached=new Map((await rows).map(row=>[JSON.stringify([row.store,row.key]),row]));
    else await rows;
  }
  for(const store of stores){
    const list=keyLists.get(store)||await req(db.transaction(store,"readonly").objectStore(store).getAllKeys());
    for(const key of list)keys[store].add(key);
    for(let i=0;i<list.length;i++){
      const key=list[i],row=cached.get(JSON.stringify([store,key])),prior=row?.ref;let record=null;
      try{
        let ref;
        if(row?.issue?.retained){retained.push({store,key,message:row.issue.message});reused++;continue;}
        if(row?.issue){issues.push({store,key,message:row.issue.message});reused++;continue;}
        if(indexRefStillApplies(store,key,prior,ids)){ref=prior;reused++;}
        else{
          record=await req(db.transaction(store,"readonly").objectStore(store).get(key));
          if(!record)throw Error("Photo disappeared during scan");
          ref=await makePhotoRef(store,record,ids);hashed++;
          if(ref)await cacheRef(db,store,key,record,ref).catch(()=>{});
        }
        if(ref&&!refs.has(ref.refId))refs.set(ref.refId,{ref,key});
      }catch(e){issues.push({store,key,message:e.message});if(record&&/Unsupported image data URL|Missing photo bytes|Empty image|Invalid character|base64/i.test(e.message))await cacheRef(db,store,key,record,null,{message:e.message,retained:false}).catch(()=>{});else if(full&&hasPhotoIndex(db))try{await new Promise((resolve,reject)=>{const t=db.transaction("syncPhotoIndex","readwrite");t.objectStore("syncPhotoIndex").delete([store,key]);t.oncomplete=resolve;t.onerror=t.onabort=()=>reject(t.error);});}catch{}}
      if(i===list.length-1||i%25===0)progress("Checking "+store+" "+(i+1)+"/"+list.length+" · "+reused+" cached, "+hashed+" checked");
    }
  }
  return {refs,keys,issues,retained,reused,hashed};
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
  return ref.store==="photos"?{nodeId:key,dataUrl,...photoFileMetadata(ref.meta)}:(hasPhotoEdits(ref.meta?.photoEdits)?applyPhotoEdits({...meta(ref.meta||{}),key,nodeId:ref.owner,dataUrl,syncOriginalKey:ref.originalKey},ref.meta.photoEdits):{...meta(ref.meta||{}),key,nodeId:ref.owner,dataUrl,syncOriginalKey:ref.originalKey});
}
export async function addLocalPhoto(db,store,record){
  // IDB add (not put) makes an unexpected occupied key fail, never overwrite.
  await saveNativePhoto(record);
  const t=photoWriteTransaction(db,store);
  const done=new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=()=>reject(t.error||Error("Photo insert aborted"));t.onerror=()=>reject(t.error||Error("Photo insert failed"));});
  try{putPhotoRecord(t,store,record,"add");}catch(e){t.abort();await done.catch(()=>{});throw e;}
  await done;
}


// Update metadata in one transaction; keep image bytes, key and owner unchanged.
export function mergeLocalPhotoEdits(db,key,ref,edits){return new Promise((resolve,reject)=>{const tx=photoWriteTransaction(db,"gallery"),req=tx.objectStore("gallery").get(key);let changed=false;req.onsuccess=()=>{try{const r=req.result;if(!r||r.nodeId!==ref.owner||(r.syncOriginalKey||r.key)!==ref.originalKey)throw Error("Local gallery record changed; retry");const next=applyPhotoEdits(r,edits);if(!samePhotoEdits(r.photoEdits,next.photoEdits)){putPhotoRecord(tx,"gallery",next);changed=true;}else if(!changed)resolve(false);}catch(e){tx.abort?.();reject(e)}};tx.oncomplete=()=>resolve(changed);tx.onerror=tx.onabort=()=>reject(tx.error||Error("Photo metadata update failed"));});}
