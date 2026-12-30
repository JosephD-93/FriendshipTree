import {openPhotoDatabase,photoWriteTransaction,putPhotoRecord} from "./photoDatabase.js";
import {saveNativePhoto,readNativePhoto} from "./nativePhotoAccess.js";
import {withPhotoThumbnail} from "./photoThumbnails.js";
import {metadataFromFile} from "./photoFileInfo.js";
import {jpegPhotoDetails,embeddedPhotoFields} from "../design/photoExif.js";
import {foodPhotoRef,journalSourceKey} from "../design/foodPhotoModel.js";
import {isRedactedPhoto} from "./privacyPhotoRedaction.js";
const request=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error("Photo read failed"));});
export async function readFoodPhoto(key){
 foodPhotoRef(key);const journal=journalSourceKey(key),lookup=journal||key;if(isRedactedPhoto("gallery",lookup))return null;const db=await openPhotoDatabase();
 try{
  const direct=await request(db.transaction("gallery","readonly").objectStore("gallery").get(lookup));
  const allowed=record=>record?.nodeId==="me"&&record.sourceType===(journal?"daily-journal":"food-log")&&!isRedactedPhoto("gallery",record.key)&&!isRedactedPhoto("gallery",record.syncOriginalKey||record.key);
  if(allowed(direct)){const result=await readNativePhoto(direct);return allowed(direct)?result:null;}
  // A sync collision may allocate another local key; the original reference is stable.
  const record=await new Promise((resolve,reject)=>{const req=db.transaction("gallery","readonly").objectStore("gallery").index("byOwner").openCursor(IDBKeyRange.only("me"));req.onsuccess=()=>{const c=req.result;if(!c)return resolve(null);if(allowed(c.value)&&c.value.syncOriginalKey===lookup)return resolve(c.value);c.continue()};req.onerror=()=>reject(req.error)});
  if(!record)return null;const result=await readNativePhoto(record);return allowed(record)?result:null;
 }finally{db.close();}
}
export async function saveFoodPhoto(file,dataUrl,key){
 foodPhotoRef(key);if(journalSourceKey(key))throw Error("Cannot replace an original journal photo through a meal.");
 if(!file||!/^data:image\//i.test(dataUrl||""))throw Error("Choose an image first");
 const fields=embeddedPhotoFields(jpegPhotoDetails(await file.slice(0,1024*1024).arrayBuffer()));
 const record=await withPhotoThumbnail(await saveNativePhoto({key,nodeId:"me",sourceType:"food-log",dataUrl,...metadataFromFile(file),...fields,taggedNodeIds:[]}));
 const db=await openPhotoDatabase();
 try{await new Promise((resolve,reject)=>{const tx=photoWriteTransaction(db,"gallery");tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error||Error("Original photo could not be saved"));putPhotoRecord(tx,"gallery",record,"add")});return key;}finally{db.close();}
}
