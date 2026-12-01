// Display derivatives are disposable; the original dataUrl remains authoritative.
export const THUMBNAIL_SIZE=256;
const VERSION=1, MAX_MEMORY_ENTRIES=1024;
const thumbnails=new Map();
function remember(source,thumbnail){
  if(typeof source!=="string"||!source||typeof thumbnail!=="string"||!thumbnail.startsWith("data:image/"))return;
  thumbnails.delete(source);thumbnails.set(source,thumbnail);
  if(thumbnails.size>MAX_MEMORY_ENTRIES)thumbnails.delete(thumbnails.keys().next().value);
}
export function displayPhoto(source){return thumbnails.get(source)||source;}
export function rememberPhotoThumbnails(records){
  for(const record of records)if(record?.thumbnailVersion===VERSION)remember(record.dataUrl,record.displayThumbnail);
}
export function createThumbnail(source){
  if(!source||typeof Image==="undefined"||typeof document==="undefined")return Promise.resolve(null);
  return new Promise(resolve=>{
    const img=new Image();
    img.onerror=()=>resolve(null);
    img.onload=()=>{
      try{
        const w=img.naturalWidth,h=img.naturalHeight;
        if(!w||!h)return resolve(null);
        const scale=Math.min(1,THUMBNAIL_SIZE/Math.max(w,h));
        const canvas=document.createElement("canvas");
        canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
        const ctx=canvas.getContext("2d");if(!ctx)return resolve(null);
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        const result=canvas.toDataURL("image/webp",.82);
        resolve(result.startsWith("data:image/")?result:null);
      }catch{resolve(null);}
    };
    img.src=source;
  });
}
export async function withPhotoThumbnail(record,makeThumbnail=createThumbnail){
  // A changed record must never inherit a derivative from its old image.
  const {displayThumbnail:old,thumbnailVersion:version,...original}=record;
  if(!original.dataUrl)return original;
  try{
    const thumbnail=displayPhoto(original.dataUrl)!==original.dataUrl?displayPhoto(original.dataUrl):await makeThumbnail(original.dataUrl);
    if(thumbnail&&thumbnail.startsWith("data:image/")){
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
      arrays.get(match[1]).push([Number(match[2]),r.dataUrl]);
    }else direct.set(r.nodeId,r.dataUrl);
  }
  return nodes.map(n=>{
    const entries=arrays.get(n.id);
    if(entries?.length){
      const photos=entries.sort((a,b)=>a[0]-b[0]).map(([,dataUrl])=>({orig:dataUrl,cropped:dataUrl}));
      return {...n,photos,activePhotoIdx:photos.length-1,img:photos[photos.length-1].cropped};
    }
    const restored=direct.get(n.id);if(!restored)return n;
    const already=(n.photos||[]).some(p=>p.cropped===restored);
    const photos=already?n.photos:[...n.photos||[],{orig:restored,cropped:restored}];
    return {...n,img:restored,photos,activePhotoIdx:already?n.activePhotoIdx:photos.length-1};
  });
}
// Compare with the live record inside one transaction, so a background thumbnail
// cannot overwrite a photo replacement, a deletion or newer tag metadata.
export function persistPhotoThumbnail(db,store,record){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(store,"readwrite"),table=tx.objectStore(store);
    const key=store==="photos"?record.nodeId:record.key;
    const req=table.get(key);
    req.onsuccess=()=>{
      const current=req.result;
      if(current?.dataUrl===record.dataUrl&&record.displayThumbnail){
        table.put({...current,displayThumbnail:record.displayThumbnail,thumbnailVersion:VERSION});
      }
    };
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });
}
export function pendingPhotoThumbnails(records){return records.filter(record=>record?.dataUrl&&!(record.thumbnailVersion===VERSION&&record.displayThumbnail));}
export async function fillPhotoThumbnails(db,store,records,{cancelled=()=>false,makeThumbnail=createThumbnail,onProgress=()=>{}}={}){
  let changed=false,done=0;
  const pending=pendingPhotoThumbnails(records),total=pending.length;
  for(const record of pending){
    if(cancelled())break;
    if(!record?.dataUrl)continue;
    if(record.thumbnailVersion===VERSION&&record.displayThumbnail)continue;
    const next=await withPhotoThumbnail(record,makeThumbnail);
    if(cancelled())break;
    if(next.displayThumbnail){
      changed=true;
      try{await persistPhotoThumbnail(db,store,next);}catch{/* Original is unchanged. */}
    }
    onProgress({done:++done,total,record:next});
  }
  return changed;
}
