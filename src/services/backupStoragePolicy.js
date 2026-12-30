// Ordinary backup packages are distinct from the explicit encrypted health exchange.
// Keep existing non-secret ft_ data recoverable; do not export credentials or device bookkeeping.
import {guardJournalRaw,NOTES_KEY} from "./journalRedaction.js";
import {guardPrivacyRecordRaw} from "./privacyRecordRedaction.js";
const excluded=new Set(["ft_ai_keys","ft_pin","ft_gcal_token","ft_diag_log","ft_usda_api_key_local","ft_health_age_encrypted_local_v1","ft_last_backup_at","ft_last_backup_error","ft_save_meta","ft_backup_folder_name","ft_auto_backup_enabled"]);
export function ordinaryBackupKey(key){return typeof key==="string"&&key.startsWith("ft_")&&!excluded.has(key)&&!/(?:^|_)(?:api_key|access_token|refresh_token|password|passphrase)(?:_|$)/i.test(key);}
export function ordinaryBackupStorage(storage){const out={};for(let i=0;i<storage.length;i++){const key=storage.key(i);if(ordinaryBackupKey(key)){const value=storage.getItem(key);if(typeof value==="string")out[key]=key===NOTES_KEY?guardJournalRaw(value,storage):guardPrivacyRecordRaw(key,value,storage);}}return out;}
