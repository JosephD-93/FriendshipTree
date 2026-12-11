// Advisory, persistent dirty-key journal for the shared persistence helpers.
// Direct storage writes and state snapshots are still reconciled by exact hashes;
// this journal is never the sole authority for skipping a recovery section.
const KEY="friendshiptree_backup_mutation_journal_v1";
const ignored=new Set(["ft_last_backup_at","ft_last_backup_error","ft_save_meta","ft_diag_log","ft_backup_folder_name","ft_auto_backup_enabled"]);
export function readBackupMutations(storage=globalThis.localStorage){
 try{const value=JSON.parse(storage?.getItem(KEY)||"{}");return value&&typeof value==="object"&&!Array.isArray(value)?value:{};}catch{return {};}
}
export function markBackupMutation(key,before,after,storage=globalThis.localStorage){
 if(typeof key!=="string"||!key.startsWith("ft_")||ignored.has(key)||before===after)return;
 try{const changes=readBackupMutations(storage);changes[key]=globalThis.crypto.randomUUID();storage.setItem(KEY,JSON.stringify(changes));}catch{/* Exact reconciliation is the fallback. */}
}
export function acknowledgeBackupMutations(snapshot,storage=globalThis.localStorage){
 try{const current=readBackupMutations(storage);for(const [key,revision] of Object.entries(snapshot||{}))if(current[key]===revision)delete current[key];if(Object.keys(current).length)storage.setItem(KEY,JSON.stringify(current));else storage.removeItem(KEY);}catch{}
}
