import {REDACTION_KEY,NOTES_KEY,guardJournalRaw} from "./journalRedaction.js";
import {RECORD_REDACTION_KEY,PRIVACY_RECORD_KEYS,mergeRecordRedactions,readRecordRedactions,guardPrivacyRecordRaw} from "./privacyRecordRedaction.js";
import {PHOTO_REDACTION_KEY,mergePhotoRedactions,readPhotoRedactions,redactRestorePhotos} from "./privacyPhotoRedaction.js";
const parse=raw=>JSON.parse(raw||"{}");
// Evaluate all protected identities before processing any restored data, independent of object insertion order.
export function privacyRestoreGuard(storage,values={},entries=[]){
 const safe={...values};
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
