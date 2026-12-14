import {createVaultConfig,unlockVault,validHealthSecret,sealActivityPayload,openActivityPayload} from "./privateVault.js";
import {readHealthVault,compareHealthVault,HEALTH_VAULT_EVENT} from "./privateHealthSyncCore.js";
// 128 random bits, formatted only for easier transcription. Never persisted in web storage.
export function makeHealthRecoveryCode(random=globalThis.crypto){const bytes=random.getRandomValues(new Uint8Array(16));return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("").match(/.{4}/g).join("-")}
export function normalizeHealthCode(value){const s=String(value??"").trim();const compact=s.replace(/[\s-]/g,"");return /^[a-fA-F0-9]{32}$/.test(compact)?compact.toLowerCase().match(/.{4}/g).join("-"):s}
export {validHealthSecret};
export const unlockHealthVault=(config,secret)=>unlockVault(config,secret,{health:true});
export async function prepareHealthVault(storage,secret,expectedId=null){
 const v=readHealthVault(storage);
 if(expectedId){if(v?.config.vaultId!==expectedId)throw Error("Health records changed. Reopen the unlock panel.");const key=await unlockHealthVault(v.config,secret);const data=await openActivityPayload(v.config,key,v.payload);if(!Array.isArray(data?.assessments)||!Array.isArray(data?.blood))throw Error("Invalid health records");return v;}
 if(v)throw Error("Health records already exist. Unlock the existing records instead.");
 const {config,key}=await createVaultConfig(secret,{health:true}),payload=await sealActivityPayload(config,key,{dob:"",sex:"",assessments:[],blood:[]});
 const next={config,payload};compareHealthVault(storage,null,next);return next;
}
export function notifyHealthVaultCreated(){if(typeof window!=="undefined")window.dispatchEvent(new Event(HEALTH_VAULT_EVENT))}
