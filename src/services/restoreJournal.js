import {openPhotoDatabase,photoWriteTransaction,putPhotoRecord,deletePhotoRecord} from "./photoDatabase.js";
import {redactRestorePhotos} from "./privacyPhotoRedaction.js";
import {privacyRestoreGuard,validatePrivacyRestore} from "./privacyRestoreGuard.js";
import {privatePhotoRow} from "./privacyPhotoStore.js";
// Startup journal for selective restore. No live React state is changed.
const DB="FriendshipTreeRestoreJournal";
const MARKER="friendshiptree_restore_pending_v1";
const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
const complete=t=>new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=()=>reject(t.error||new Error("Transaction aborted"));t.onerror=()=>reject(t.error||new Error("Transaction failed"));});
async function open(name,version,upgrade){
  const r=indexedDB.open(name,version);
  r.onupgradeneeded=()=>upgrade(r.result);
  return req(r);
}
const journal=()=>open(DB,1,db=>db.createObjectStore("state"));
const photos=openPhotoDatabase;
async function get(db,key){return req(db.transaction("state","readonly").objectStore("state").get(key));}
async function put(db,key,value){const t=db.transaction("state","readwrite"),done=complete(t);t.objectStore("state").put(value,key);await done;}
async function finish(db,recovery){
  const t=db.transaction("state","readwrite"),done=complete(t),s=t.objectStore("state");
  if(recovery)s.put(recovery,"recovery");s.delete("pending");await done;
}
async function readPhotos(db,entries){
  const previous=[];
  for(const {store,key} of redactRestorePhotos(entries)){
    if(!["photos","gallery"].includes(store)||typeof key!=="string"||!key)throw new Error("Invalid restore photo key");
    const record=await req(db.transaction(store,"readonly").objectStore(store).get(key));
    previous.push({store,key,record:record??null});
  }
  return previous;
}
async function writePhotos(db,entries,storage=localStorage){
  const safe=privacyRestoreGuard(storage,{},entries);
  // A historical ledger alone does not prove the encrypted photo exists on this phone.
  const deletions=[];for(const key of safe.protectedPhotoKeys){const encrypted=await privatePhotoRow("gallery:"+key);if(encrypted?.privacyVersion===1&&typeof encrypted.payload?.cipher==="string")deletions.push(key);}
  if(!safe.photos.length&&!deletions.length)return;
  const t=photoWriteTransaction(db,["photos","gallery"]),done=complete(t);
  try{for(const key of deletions)deletePhotoRecord(t,"gallery",key);for(const {store,key,record} of safe.photos){
    if(!["photos","gallery"].includes(store))throw new Error("Invalid photo store");
    if(record===null)deletePhotoRecord(t,store,key);
    else{if((store==="photos"?record.nodeId:record.key)!==key)throw new Error("Photo identity mismatch");putPhotoRecord(t,store,record);}
  }}catch(e){t.abort();await done.catch(()=>{});throw e;}
  await done;
}
function safeValues(storage,values){return privacyRestoreGuard(storage,values).values;}
function writeValues(storage,values){for(const [key,value] of Object.entries(safeValues(storage,values))){if(value===null)storage.removeItem(key);else storage.setItem(key,value);}}
export async function scrubJournalRecoveryCopies(storage=localStorage){const db=await journal();try{if(await get(db,"pending"))throw Error("Finish the pending restore before changing privacy.");const recovery=await get(db,"recovery");if(recovery)await put(db,"recovery",{...recovery,before:{...recovery.before,values:safeValues(storage,recovery.before.values),photos:redactRestorePhotos(recovery.before.photos,storage)},applied:{...recovery.applied,values:safeValues(storage,recovery.applied.values),photos:redactRestorePhotos(recovery.applied.photos,storage)}});}finally{db.close();}}
async function writePrefs(prefs,value){if(!prefs)return;if(value===null)await prefs.remove({key:"ft_nodes_backup"});else await prefs.set({key:"ft_nodes_backup",value});}
async function rollback(db,pdb,p,storage,prefs){
  // Idempotent: retained pending journal permits retry if rollback itself fails.
  writeValues(storage,p.before.values);
  await writePhotos(pdb,p.before.photos,storage);
  if(Object.hasOwn(p.before,"prefs"))await writePrefs(prefs,p.before.prefs);
  await finish(db,null);
  storage.removeItem(MARKER);
}
export async function stageRestore(values,entries){
  const db=await journal();
  try{
    if(await get(db,"pending"))throw new Error("A restore is already pending; restart the app first");
    validatePrivacyRestore(localStorage,values);
    const safe=privacyRestoreGuard(localStorage,values,entries);
    localStorage.setItem(MARKER,"1");
    await put(db,"pending",{phase:"ready",values:safe.values,photos:safe.photos});
  }finally{db.close();}
}
export async function stageRestoreUndo(storage=localStorage){
  const db=await journal();let pdb;
  try{
    if(await get(db,"pending"))throw new Error("A restore is already pending");
    const recovery=await get(db,"recovery");
    if(!recovery)throw new Error("No recovery point available");
    for(const [k,v] of Object.entries(recovery.applied.values))if(storage.getItem(k)!==v)throw new Error("Restored records have changed since the restore; automatic undo is blocked to protect newer changes");
    pdb=await photos();
    const now=await readPhotos(pdb,recovery.applied.photos);
    const withoutThumbnails=entries=>entries.map(entry=>{if(!entry.record)return entry;const {displayThumbnail,thumbnailVersion,...record}=entry.record;return {...entry,record};});
    if(JSON.stringify(withoutThumbnails(now))!==JSON.stringify(withoutThumbnails(recovery.applied.photos)))throw new Error("Restored photos have changed; automatic undo is blocked");
    storage.setItem(MARKER,"1");
    await put(db,"pending",{phase:"ready",values:safeValues(storage,recovery.before.values),photos:redactRestorePhotos(recovery.before.photos,storage)});
  }finally{pdb?.close();db.close();}
}
export async function applyPendingRestore(storage=localStorage,prefs=globalThis.window?.Capacitor?.Plugins?.Preferences){
  if(storage.getItem(MARKER)!=="1")return null;
  const db=await journal();let pdb;
  try{
    const p=await get(db,"pending");
    if(!p){storage.removeItem(MARKER);return null;}
    pdb=await photos();
    if(p.phase==="applying"){
      await rollback(db,pdb,p,storage,prefs);
      return "Interrupted restore rolled back. Your previous data was recovered.";
    }
    if(p.phase!=="ready")throw new Error("Unknown restore journal state");
    try{validatePrivacyRestore(storage,p.values)}catch(error){await finish(db,null);storage.removeItem(MARKER);return "Restore blocked: "+error.message;}
    const safe=privacyRestoreGuard(storage,p.values,p.photos);
    const beforeRaw=Object.fromEntries(Object.keys(safe.values).map(k=>[k,storage.getItem(k)]));
    // The recovery point must never keep plaintext protected by the incoming ledger.
    const effective={getItem:key=>Object.hasOwn(safe.values,key)&&key.includes("redactions_v1")?safe.values[key]:storage.getItem(key)};
    const before={values:safeValues(effective,beforeRaw),photos:await readPhotos(pdb,safe.photos)};
    if(Object.hasOwn(p.values,"ft_nodes")&&prefs)before.prefs=(await prefs.get({key:"ft_nodes_backup"}))?.value??null;
    const applying={...p,values:safe.values,photos:safe.photos,phase:"applying",before};
    await put(db,"pending",applying);
    try{
      writeValues(storage,safe.values);
      await writePhotos(pdb,safe.photos,storage);
      if(Object.hasOwn(p.values,"ft_nodes"))await writePrefs(prefs,p.values.ft_nodes);
      await finish(db,{before,applied:{values:safeValues(storage,safe.values),photos:redactRestorePhotos(safe.photos,storage)},at:new Date().toISOString()});
      storage.removeItem(MARKER);
      return "Selected backup data restored.";
    }catch(error){
      await rollback(db,pdb,applying,storage,prefs);
      return "Restore failed and was rolled back: "+(error?.message||String(error));
    }
  }finally{pdb?.close();db.close();}
}
