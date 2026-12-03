// Shared database opener: additive indexes, no record rewriting or deletion.
export const PHOTO_DB_VERSION=4;
export function openPhotoDatabase(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open("FriendTreePhotos",PHOTO_DB_VERSION);
    req.onupgradeneeded=()=>{
      const db=req.result;
      if(!db.objectStoreNames.contains("syncPhotoIndex"))db.createObjectStore("syncPhotoIndex",{keyPath:["store","key"]});
      if(!db.objectStoreNames.contains("photos"))db.createObjectStore("photos",{keyPath:"nodeId"});
      const gallery=db.objectStoreNames.contains("gallery")?req.transaction.objectStore("gallery"):db.createObjectStore("gallery",{keyPath:"key"});
      if(!gallery.indexNames.contains("byOwner"))gallery.createIndex("byOwner","nodeId");
      if(!gallery.indexNames.contains("byTaggedPerson"))gallery.createIndex("byTaggedPerson","taggedNodeIds",{multiEntry:true});
    };
    req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>db.close();resolve(db);};
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(new Error("Photo database upgrade blocked; close other app windows and reopen."));
  });
}
export function queryGalleryPhotos(db,nodeId,{tagged=false,onBatch=()=>{},cancelled=()=>false,batchSize=6}={}){
  if(!nodeId||cancelled())return Promise.resolve([]);
  return new Promise((resolve,reject)=>{
    const tx=db.transaction("gallery","readonly"),store=tx.objectStore("gallery");
    const index=store.index(tagged?"byTaggedPerson":"byOwner");
    const req=index.openCursor(IDBKeyRange.only(nodeId));
    const all=[];let batch=[];
    const publish=()=>{if(batch.length&&!cancelled()){onBatch(batch);batch=[];}};
    req.onsuccess=()=>{
      const cursor=req.result;
      if(cancelled())return;
      if(!cursor){publish();return;}
      const record=cursor.value;
      if(!tagged||record.sourceType==="group"){
        all.push(record);batch.push(record);
        if(batch.length>=batchSize)publish();
      }
      cursor.continue();
    };
    req.onerror=()=>reject(req.error);
    tx.oncomplete=()=>{if(!cancelled())publish();resolve(cancelled()?[]:all);};
    tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });
}
// Read only a bounded number of records for a profile preview. The full gallery
// remains on its original indexed query path. Never collect original images here.
export const PROFILE_PREVIEW_LIMIT=4;
export const PROFILE_PREVIEW_SCAN_LIMIT=8;
export function queryGalleryPreview(db,nodeId,{tagged=false,cancelled=()=>false}={}){
  if(!nodeId||cancelled())return Promise.resolve([]);
  return new Promise((resolve,reject)=>{
    const tx=db.transaction("gallery","readonly"),store=tx.objectStore("gallery");
    const req=store.index(tagged?"byTaggedPerson":"byOwner").openCursor(IDBKeyRange.only(nodeId),"prev");
    const items=[];let visited=0;
    req.onsuccess=()=>{
      const cursor=req.result;
      if(cancelled()||!cursor||visited>=PROFILE_PREVIEW_SCAN_LIMIT)return;
      visited++;
      const r=cursor.value;
      if(!tagged||r.sourceType==="group"){
        items.push({key:r.key,date:r.date,captureDate:r.captureDate,displayThumbnail:r.thumbnailVersion===1&&typeof r.displayThumbnail==="string"&&r.displayThumbnail.startsWith("data:image/")&&r.displayThumbnail.length<=350000?r.displayThumbnail:null});
      }
      if(items.length<PROFILE_PREVIEW_LIMIT&&visited<PROFILE_PREVIEW_SCAN_LIMIT)cursor.continue();
    };
    req.onerror=()=>reject(req.error);
    tx.oncomplete=()=>resolve(cancelled()?[]:items);
    tx.onerror=tx.onabort=()=>reject(tx.error);
  });
}
export async function loadProfileGalleryPreview(nodeId,{cancelled=()=>false}={}){
  if(!nodeId||cancelled())return [];
  const db=await openPhotoDatabase();
  try{
    if(cancelled())return [];
    const own=await queryGalleryPreview(db,nodeId,{cancelled});
    if(cancelled())return [];
    const tagged=await queryGalleryPreview(db,nodeId,{tagged:true,cancelled});
    if(cancelled())return [];
    return [...new Map([...own,...tagged].map(r=>[r.key,r])).values()].sort((a,b)=>String(b.captureDate||b.date||b.key).localeCompare(String(a.captureDate||a.date||a.key))).slice(0,PROFILE_PREVIEW_LIMIT);
  }finally{db.close();}
}
// Profile records are keyed by the owner or owner_photo_N. No full-store scan.
export function queryProfilePhotos(db,nodeId){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction("photos","readonly"),store=tx.objectStore("photos");
    const direct=store.get(nodeId),prefix=nodeId+"_photo_";
    const arrays=store.getAll(IDBKeyRange.bound(prefix,prefix+"\uffff"));
    tx.oncomplete=()=>resolve([direct.result,...(arrays.result||[]).filter(r=>/^\d+$/.test(r.nodeId.slice(prefix.length)))].filter(Boolean));
    tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });
}

// Include the disposable index in the same transaction as any original photo mutation.
export const hasPhotoIndex=db=>db.objectStoreNames?.contains("syncPhotoIndex")===true;
export function photoWriteTransaction(db,stores){
  const names=Array.isArray(stores)?stores:[stores];
  return db.transaction(hasPhotoIndex(db)?[...names,"syncPhotoIndex"]:stores,"readwrite");
}
export function putPhotoRecord(tx,store,record,method="put"){
  const key=store==="photos"?record.nodeId:record.key;
  if(tx.objectStoreNames?.contains("syncPhotoIndex"))tx.objectStore("syncPhotoIndex").delete([store,key]);
  return tx.objectStore(store)[method](record);
}
export function deletePhotoRecord(tx,store,key){
  if(tx.objectStoreNames?.contains("syncPhotoIndex"))tx.objectStore("syncPhotoIndex").delete([store,key]);
  return tx.objectStore(store).delete(key);
}
export function clearPhotoStore(tx,store){
  if(tx.objectStoreNames?.contains("syncPhotoIndex"))tx.objectStore("syncPhotoIndex").clear();
  return tx.objectStore(store).clear();
}
