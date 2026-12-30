import {backupPhotoTransaction,markBackupPhotoChange} from "./backupPhotoIndex.js";
import {photoFileMetadata} from "./photoFileInfo.js";
import {isRedactedPhoto} from "./privacyPhotoRedaction.js";
// Display derivatives are disposable; the original dataUrl remains authoritative.
export const THUMBNAIL_SIZE=256;
const VERSION=1, MAX_MEMORY_ENTRIES=1024;
const thumbnails=new Map();
const thumbnailWork=new Map();
let decodeQueue=Promise.resolve();
function queuedThumbnail(source,makeThumbnail){
  if(thumbnailWork.has(source))return thumbnailWork.get(source);
  const work=decodeQueue.then(()=>makeThumbnail(source));
  decodeQueue=work.catch(()=>null);
  thumbnailWork.set(source,work);
  work.then(()=>thumbnailWork.delete(source),()=>thumbnailWork.delete(source));
  return work;
}
function remember(source,thumbnail){
  if(typeof source!=="string"||!source||typeof thumbnail!=="string"||!thumbnail.startsWith("data:image/"))return;
  thumbnails.delete(source);thumbnails.set(source,thumbnail);
  if(thumbnails.size>MAX_MEMORY_ENTRIES)thumbnails.delete(thumbnails.keys().next().value);
}
export function forgetPhotoThumbnail(source){thumbnails.delete(source);thumbnailWork.delete(source);}
export function displayPhoto(source){return thumbnails.get(source)||source;}
export function rememberPhotoThumbnails(records){
  for(const record of records)if(record?.thumbnailVersion===VERSION&&!isRedactedPhoto("gallery",record.key))remember(record.dataUrl,record.displayThumbnail);
}
export const THUMBNAIL_TIMEOUT_MS=5000;
// Settle even if Android WebView never fires an image load/error event.
export function createThumbnail(source,{timeoutMs=THUMBNAIL_TIMEOUT_MS}={}){
  if(!source||typeof Image==="undefined"||typeof document==="undefined")return Promise.resolve(null);
  return new Promise(resolve=>{
    const img=new Image();let settled=false;
    const finish=value=>{
      if(settled)return;
      settled=true;clearTimeout(timer);img.onload=null;img.onerror=null;
      resolve(value);
    };
    const timer=setTimeout(()=>finish(null),timeoutMs);
    img.onerror=()=>finish(null);
    img.onload=()=>{
      try{
        const w=img.naturalWidth,h=img.naturalHeight;
        if(!w||!h)return finish(null);
        const scale=Math.min(1,THUMBNAIL_SIZE/Math.max(w,h));
        const canvas=document.createElement("canvas");
        canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
        const ctx=canvas.getContext("2d");if(!ctx)return finish(null);
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        const result=canvas.toDataURL("image/webp",.82);
        finish(result.startsWith("data:image/")?result:null);
      }catch{finish(null);}
    };
    try{img.src=source;}catch{finish(null);}
  });
}
export async function withPhotoThumbnail(record,makeThumbnail=createThumbnail){
  // A changed record must never inherit a derivative from its old image.
  const {displayThumbnail:old,thumbnailVersion:version,...original}=record;
  if(!original.dataUrl||isRedactedPhoto("gallery",original.key))return original;
  try{
    const thumbnail=displayPhoto(original.dataUrl)!==original.dataUrl?displayPhoto(original.dataUrl):await queuedThumbnail(original.dataUrl,makeThumbnail);
    if(thumbnail&&thumbnail.startsWith("data:image/")&&!isRedactedPhoto("gallery",original.key)){
      remember(original.dataUrl,thumbnail);
      return {...original,displayThumbnail:thumbnail,thumbnailVersion:VERSION};
    }
  }catch{}
  return original;
}
export function profileDisplayRecords(records){
  const direct=new Map(),arrays=new Map();
  for(const r of records){
    if(!r?.dataUrl||typeof r.nodeId!=="string")continue;
    const match=r.nodeId.match(/^(.+)_photo_(\d+)$/);
    if(match){
      const index=Number(match[2]),previous=arrays.get(match[1]);
      if(!previous||index>previous.index)arrays.set(match[1],{index,record:r});
    }else if(!r.nodeId.endsWith("_orig"))direct.set(r.nodeId,r);
  }
  for(const [owner,{record}] of arrays)direct.set(owner,record);
  return [...direct.values()];
}
export function restoreProfileNodes(nodes,records){
  const direct=new Map(),arrays=new Map();
  for(const r of records){
    if(!r?.dataUrl||typeof r.nodeId!=="string")continue;
    const match=r.nodeId.match(/^(.+)_photo_(\d+)$/);
    if(match){
      if(!arrays.has(match[1]))arrays.set(match[1],[]);
      arrays.get(match[1]).push([Number(match[2]),r]);
    }else direct.set(r.nodeId,r);
  }
  return nodes.map(n=>{
    const entries=arrays.get(n.id);
    if(entries?.length){
      const photos=entries.sort((a,b)=>a[0]-b[0]).map(([,r])=>({orig:r.dataUrl,cropped:r.dataUrl,...photoFileMetadata(r),photoRecordKey:r.nodeId}));
      return {...n,photos,activePhotoIdx:photos.length-1,img:photos[photos.length-1].cropped};
    }
    const record=direct.get(n.id);if(!record)return n;const restored=record.dataUrl;
    const already=(n.photos||[]).some(p=>p.cropped===restored);
    const photos=already?n.photos:[...n.photos||[],{orig:restored,cropped:restored,...photoFileMetadata(record),photoRecordKey:record.nodeId}];
    return {...n,img:restored,photos,activePhotoIdx:already?n.activePhotoIdx:photos.length-1};
  });
}
// Compare with the live record inside one transaction, so a background thumbnail
// cannot overwrite a photo replacement, a deletion or newer tag metadata.
export function persistPhotoThumbnail(db,store,record){
  return new Promise((resolve,reject)=>{
    const tx=backupPhotoTransaction(db,store),table=tx.objectStore(store);
    const key=store==="photos"?record.nodeId:record.key;
    const req=table.get(key);
    const timer=setTimeout(()=>{try{tx.abort();}catch{}reject(new Error("Thumbnail write timed out"));},5000);
    req.onsuccess=()=>{
      const current=req.result;
      if(current?.dataUrl===record.dataUrl&&record.displayThumbnail&&!isRedactedPhoto(store,key)){
        markBackupPhotoChange(tx,store,key);
        table.put({...current,displayThumbnail:record.displayThumbnail,thumbnailVersion:VERSION});
      }
    };
    tx.oncomplete=()=>{clearTimeout(timer);resolve();};tx.onerror=tx.onabort=()=>{clearTimeout(timer);reject(tx.error);};
  });
}
export function pendingPhotoThumbnails(records){return records.filter(record=>record?.dataUrl&&!(record.thumbnailVersion===VERSION&&record.displayThumbnail));}
export async function fillPhotoThumbnails(db,store,records,{cancelled=()=>false,makeThumbnail=createThumbnail,onProgress=()=>{}}={}){
  let changed=false,done=0;
  const pending=pendingPhotoThumbnails(records),total=pending.length;
  for(const record of pending){
    if(cancelled())break;
    if(!record?.dataUrl||isRedactedPhoto(store,record.key))continue;
    if(record.thumbnailVersion===VERSION&&record.displayThumbnail)continue;
    const next=await withPhotoThumbnail(record,makeThumbnail);
    if(cancelled())break;
    if(isRedactedPhoto(store,record.key))continue;
    if(next.displayThumbnail){
      changed=true;
      try{await persistPhotoThumbnail(db,store,next);}catch{/* Original is unchanged. */}
    }
    onProgress({done:++done,total,record:next});
    // Yield to WebView rendering between images, even with cached data.
    if(done<total)await new Promise(resolve=>setTimeout(resolve,0));
  }
  return changed;
}
