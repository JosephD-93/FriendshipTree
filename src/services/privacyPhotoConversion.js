import {openPhotoDatabase,photoWriteTransaction,deletePhotoRecord} from "./photoDatabase.js";
import {fingerprintPhoto} from "./photoInventory.js";
import {sealConvertedTierPhoto,privacyRevision} from "./privacyAccess.js";
import {purgeNativeJournalPhoto,nativePhotoAvailable} from "./nativePhotoAccess.js";
import {forgetPhotoThumbnail} from "./photoThumbnails.js";
import {markPhotoRedacted,PHOTO_REDACTED_EVENT} from "./privacyPhotoRedaction.js";
import {scrubJournalRecoveryCopies} from "./restoreJournal.js";
import {Capacitor} from "@capacitor/core";
const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
const read=(db,store,key)=>req(db.transaction(store,"readonly").objectStore(store).get(key));
const keys=(db,store)=>req(db.transaction(store,"readonly").objectStore(store).getAllKeys());
const encoded=url=>typeof url==="string"?url.slice(url.indexOf(",")+1).replace(/[\r\n]/g,"").replace(/=+$/,""):"";
export async function convertJournalPhoto({key,rank,day}){
 if(localStorage.getItem("friendshiptree_restore_pending_v1"))throw Error("Finish the pending restore before protecting a photo.");
 const db=await openPhotoDatabase();try{
  const source=await read(db,"gallery",key);if(!source||source.sourceType!=="daily-journal"||!source.dataUrl)throw Error("Only existing daily journal photos are supported.");
  const identity=await fingerprintPhoto(source.dataUrl),bytes=encoded(source.dataUrl);
  // Do not delete a shared blob or silently change another public photo.
  for(const store of ["photos","gallery"])for(const otherKey of await keys(db,store)){if(store==="gallery"&&otherKey===key)continue;const other=await read(db,store,otherKey);if(encoded(other?.dataUrl)===bytes)throw Error("This image is also used by another public photo. Remove or protect the other copy first.");}
  if(Capacitor.getPlatform()==="android"&&!nativePhotoAvailable())throw Error("Native photo cleanup unavailable; no public copy removed.");
  await sealConvertedTierPhoto(rank,source,day);
  const latest=await read(db,"gallery",key);if(JSON.stringify(latest)!==JSON.stringify(source))throw Error("Photo changed while protecting it. Original retained.");
  // Remove native historical metadata and bytes only after encrypted source verifies.
  await purgeNativeJournalPhoto(key,identity.id);
  const current=await read(db,"gallery",key);if(JSON.stringify(current)!==JSON.stringify(source))throw Error("Photo changed during cleanup; original retained.");
  markPhotoRedacted(key,identity.id);
  await new Promise((resolve,reject)=>{const tx=photoWriteTransaction(db,"gallery"),r=tx.objectStore("gallery").get(key);r.onsuccess=()=>{if(JSON.stringify(r.result)!==JSON.stringify(source)){tx.abort();return;}deletePhotoRecord(tx,"gallery",key)};tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error||Error("Photo cleanup not completed"));});
  forgetPhotoThumbnail(source.dataUrl);window.dispatchEvent(new CustomEvent(PHOTO_REDACTED_EVENT,{detail:{key}}));
  await scrubJournalRecoveryCopies();return {protected:true};
 }finally{db.close()}
}
