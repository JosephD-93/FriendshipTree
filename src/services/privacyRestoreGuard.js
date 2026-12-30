import {REDACTION_KEY,NOTES_KEY,guardJournalRaw} from "./journalRedaction.js";
import {RECORD_REDACTION_KEY,PRIVACY_RECORD_KEYS,mergeRecordRedactions,readRecordRedactions,guardPrivacyRecordRaw} from "./privacyRecordRedaction.js";
import {PHOTO_REDACTION_KEY,mergePhotoRedactions,readPhotoRedactions,redactRestorePhotos} from "./privacyPhotoRedaction.js";
const parse=raw=>JSON.parse(raw||"{}");
const VAULT="ft_privacy_access_v1",TASKS="ft_privacy_tasks_v1";
// Old backups cannot replace a current vault or discard more recent encrypted activities.
export function validatePrivacyRestore(storage,values){const current=storage.getItem(VAULT),incoming=values[VAULT];if(current&&incoming&&current!==incoming)throw Error("Different privacy access configuration; automatic replacement blocked.");if(!current&&!incoming&&JSON.parse(values[TASKS]||"[]").length)throw Error("Private activities require their matching access configuration.");}

// Evaluate all protected identities before processing any restored data, independent of object insertion order.
export function privacyRestoreGuard(storage,values={},entries=[]){
 const safe={...values};
 if(Object.hasOwn(safe,VAULT)&&storage.getItem(VAULT))safe[VAULT]=storage.getItem(VAULT);
 if(Object.hasOwn(safe,TASKS)){const current=JSON.parse(storage.getItem(TASKS)||"[]"),incoming=JSON.parse(safe[TASKS]||"[]");if(!Array.isArray(current)||!Array.isArray(incoming))throw Error("Invalid private activity list.");if(current.length||incoming.length)safe[TASKS]=JSON.stringify([...incoming.filter(row=>!current.some(old=>old.id===row.id)),...current]);}

 const journal=Object.hasOwn(safe,REDACTION_KEY),records=Object.hasOwn(safe,RECORD_REDACTION_KEY),photos=Object.hasOwn(safe,PHOTO_REDACTION_KEY);
 const ledger={...parse(safe[REDACTION_KEY]),...parse(storage.getItem(REDACTION_KEY))};
 const recordLedger=mergeRecordRedactions(parse(safe[RECORD_REDACTION_KEY]),readRecordRedactions(storage));
 const photoLedger=mergePhotoRedactions(parse(safe[PHOTO_REDACTION_KEY]),readPhotoRedactions(storage));
 const merged={[REDACTION_KEY]:JSON.stringify(ledger),[RECORD_REDACTION_KEY]:JSON.stringify(recordLedger),[PHOTO_REDACTION_KEY]:JSON.stringify(photoLedger)};
 const effective={getItem:key=>Object.hasOwn(merged,key)?merged[key]:storage.getItem(key)};
 for(const [key,enabled] of [[REDACTION_KEY,journal],[RECORD_REDACTION_KEY,records],[PHOTO_REDACTION_KEY,photos]])if(enabled)safe[key]=merged[key];
 // Include existing public data when a backup supplies only a protection ledger.
 for(const key of [NOTES_KEY,...PRIVACY_RECORD_KEYS,"ft_task_widget_snapshot_v1"]){
  if(!Object.hasOwn(safe,key)&&((key===NOTES_KEY&&journal)||(key!==NOTES_KEY&&records))&&storage.getItem(key)!==null)safe[key]=storage.getItem(key);
  if(Object.hasOwn(safe,key))safe[key]=key===NOTES_KEY?guardJournalRaw(safe[key],effective):guardPrivacyRecordRaw(key,safe[key],effective);
 }
 return {values:safe,photos:redactRestorePhotos(entries,effective),protectedPhotoKeys:Object.keys(photoLedger)};
}
