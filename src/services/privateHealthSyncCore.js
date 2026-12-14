// Separate opt-in health vault sync. Never include this key in ordinary backups.
import {validateVaultConfig} from "./privateVault.js";
export const HEALTH_VAULT_KEY="ft_health_age_encrypted_local_v1";
export const HEALTH_VAULT_EVENT="ft-private-health-vault-replaced";
const same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
const isPayload=p=>p&&Object.keys(p).sort().join(",")==="cipher,iv"&&typeof p.iv==="string"&&/^[A-Za-z0-9+/]{16}$/.test(p.iv)&&typeof p.cipher==="string"&&p.cipher.length>=24&&p.cipher.length<=8000000&&p.cipher.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(p.cipher);
export function validateHealthVault(v){if(!v||typeof v!=="object")throw Error("Invalid encrypted health records");validateVaultConfig(v.config);if(!isPayload(v.payload))throw Error("Invalid encrypted health payload");return v;}
export function readHealthVault(storage){const raw=storage.getItem(HEALTH_VAULT_KEY);return raw===null?null:validateHealthVault(JSON.parse(raw));}
export function compareHealthVault(storage,expected,next){if(!same(readHealthVault(storage),expected))throw Error("Local health records changed; retry without overwriting");validateHealthVault(next);storage.setItem(HEALTH_VAULT_KEY,JSON.stringify(next));}
export const healthContent=v=>v?{config:v.config,payload:v.payload}:null;
export function validateHealthSnapshot(v,seedId){if(!v||v.version!==1||v.kind!=="encrypted-health"||v.seedId!==seedId||Object.keys(v).sort().join(",")!=="config,kind,parent,payload,seedId,version"||v.parent!==null&&(typeof v.parent!=="string"||!v.parent))throw Error("Invalid encrypted health revision");return validateHealthVault(v);}
export function healthSyncPlan(local,entries,seedId,account){
 if(local){validateHealthVault(local);if(local.syncAccount&&local.syncAccount!==account)throw Error("Health records linked to another Google account");}
 const map=new Map(),parents=new Set();
 for(const {id,value} of entries){if(!id||map.has(id))throw Error("Duplicate health revision");map.set(id,validateHealthSnapshot(value,seedId));}
 for(const [id,v] of map){if(v.parent){const p=map.get(v.parent);if(!p||v.parent===id||!same(v.config,p.config))throw Error("Invalid health revision history");parents.add(v.parent);}}
 const heads=[...map.keys()].filter(id=>!parents.has(id));
 if(map.size&&heads.length!==1)throw Error("Conflicting health revisions; both copies retained. Nothing overwritten.");
 const head=heads[0]||null,remote=map.get(head),seen=new Set();let walk=head;
 while(walk){if(seen.has(walk))throw Error("Cyclic health revisions");seen.add(walk);walk=map.get(walk).parent;}
 if(seen.size!==map.size)throw Error("Disconnected health revision history");
 if(!local)return remote?{action:"download",head,remote}:{action:"none",head};
 if(local.syncHead&&!map.has(local.syncHead))throw Error("Previously synced revision missing; nothing overwritten");
 if(remote&&!same(local.config,remote.config))throw Error("Different private health vaults. Neither copy overwritten.");
 if(!remote)return {action:"upload",head};
 if(same(healthContent(local),healthContent(remote)))return {action:"same",head,remote};
 if(!local.syncHead)throw Error("Local and cloud health records differ; neither copy overwritten");
 if(local.syncHead===head)return {action:"upload",head};
 if(same(healthContent(local),healthContent(map.get(local.syncHead))))return {action:"download",head,remote};
 throw Error("Health records edited on both devices; both copies retained. Conflict review required.");
}
