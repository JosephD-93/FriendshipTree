import {openPhotoDatabase,photoWriteTransaction,putPhotoRecord} from "./photoDatabase.js";
import {saveNativePhoto,readNativePhoto} from "./nativePhotoAccess.js";
import {withPhotoThumbnail} from "./photoThumbnails.js";
import {metadataFromFile} from "./photoFileInfo.js";
import {jpegPhotoDetails,embeddedPhotoFields} from "../design/photoExif.js";
import {foodPhotoRef} from "../design/foodPhotoModel.js";
const request=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error("Photo read failed"));});
export async function readFoodPhoto(key){
 foodPhotoRef(key);const db=await openPhotoDatabase();
 try{
  const direct=await request(db.transaction("gallery","readonly").objectStore("gallery").get(key));
  if(direct?.sourceType==="food-log"&&direct.nodeId==="me")return await readNativePhoto(direct);
  // A sync collision may allocate another local key; the original reference is stable.
  const record=await new Promise((resolve,reject)=>{const req=db.transaction("gallery","readonly").objectStore("gallery").index("byOwner").openCursor(IDBKeyRange.only("me"));req.onsuccess=()=>{const c=req.result;if(!c)return resolve(null);if(c.value.sourceType==="food-log"&&c.value.syncOriginalKey===key)return resolve(c.value);c.continue()};req.onerror=()=>reject(req.error)});
  return record?await readNativePhoto(record):null;
 }finally{db.close();}
}
export async function saveFoodPhoto(file,dataUrl,key){
 foodPhotoRef(key);
 if(!file||!/^data:image\//i.test(dataUrl||""))throw Error("Choose an image first");
 const fields=embeddedPhotoFields(jpegPhotoDetails(await file.slice(0,1024*1024).arrayBuffer()));
 const record=await withPhotoThumbnail(await saveNativePhoto({key,nodeId:"me",sourceType:"food-log",dataUrl,...metadataFromFile(file),...fields,taggedNodeIds:[]}));
 const db=await openPhotoDatabase();
 try{await new Promise((resolve,reject)=>{const tx=photoWriteTransaction(db,"gallery");tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error||Error("Original photo could not be saved"));putPhotoRecord(tx,"gallery",record,"add")});return key;}finally{db.close();}
}
