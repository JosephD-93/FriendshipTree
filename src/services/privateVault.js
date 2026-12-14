// Private photos never enter the public photo database or ordinary backups.
const VERSION=1, ITERATIONS=600000, MAX_IMAGE=20*1024*1024, MAX_CIPHER=MAX_IMAGE*2;
const enc=new TextEncoder(),dec=new TextDecoder("utf-8",{fatal:true});
const b64=b=>{let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const uuid=s=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const base64=s=>typeof s==="string"&&/^[A-Za-z0-9+/]+={0,2}$/.test(s)&&s.length%4===0;
const bytes=(s,n)=>base64(s)&&un64(s).length===n;
const validOwner=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{1,200}$/.test(s);
const exact=(x,fields)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k));
const secure=()=>{if(!globalThis.crypto?.subtle)throw Error("Secure encryption unavailable on this device");return globalThis.crypto};
export const validSecret=s=>typeof s==="string"&&s.length<=128&&(/^\d{6,}$/.test(s)||s.length>=12);
export function validateVaultConfig(v){
  if(!exact(v,["version","vaultId","salt","iterations","iv","check"])||v.version!==VERSION||!uuid(v.vaultId)||v.iterations!==ITERATIONS||!bytes(v.salt,16)||!bytes(v.iv,12)||!bytes(v.check,36))throw Error("Invalid private gallery configuration");
  return v;
}
export function validateVaultRecord(r,vaultId){
  if(!exact(r,["version","id","vaultId","owner","iv","cipher"])||r.version!==VERSION||!uuid(r.id)||!uuid(r.vaultId)||r.vaultId!==vaultId||!validOwner(r.owner)||!bytes(r.iv,12)||typeof r.cipher!=="string"||r.cipher.length>MAX_CIPHER*1.4||r.cipher.length<24||!base64(r.cipher))throw Error("Invalid encrypted photo");
  return r;
}
const aad=(...parts)=>enc.encode(JSON.stringify(parts));
export const validHealthSecret=s=>typeof s==="string"&&s.length>=4&&s.length<=128&&s.trim().length>0;
async function derive(secret,salt,health=false){
  if(!(health?validHealthSecret(secret):validSecret(secret)))throw Error(health?"Use a PIN or password of at least four characters":"Use at least six digits or a passphrase of at least 12 characters");
  const c=secure(),material=await c.subtle.importKey("raw",enc.encode(secret),"PBKDF2",false,["deriveKey"]);
  return c.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:ITERATIONS},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function encrypt(key,clear,context){
  const c=secure(),iv=c.getRandomValues(new Uint8Array(12));
  const cipher=await c.subtle.encrypt({name:"AES-GCM",iv,additionalData:context},key,clear);
  return {iv:b64(iv),cipher:b64(new Uint8Array(cipher))};
}
const decrypt=(key,iv,cipher,context)=>secure().subtle.decrypt({name:"AES-GCM",iv:un64(iv),additionalData:context},key,un64(cipher));
const CHECK="FriendshipTree vault"; // 20 bytes + 16 byte authentication tag
export async function createVaultConfig(secret,{health=false}={}){
  const c=secure(),salt=c.getRandomValues(new Uint8Array(16)),vaultId=c.randomUUID(),key=await derive(secret,salt,health);
  const result=await encrypt(key,enc.encode(CHECK),aad("vault",VERSION,vaultId));
  return {config:validateVaultConfig({version:VERSION,vaultId,salt:b64(salt),iterations:ITERATIONS,iv:result.iv,check:result.cipher}),key};
}
export async function unlockVault(config,secret,{health=false}={}){
  validateVaultConfig(config);
  const key=await derive(secret,un64(config.salt),health);
  try{const clear=await decrypt(key,config.iv,config.check,aad("vault",VERSION,config.vaultId));if(dec.decode(clear)!==CHECK)throw Error();}
  catch{throw Error("Incorrect PIN/passphrase or damaged vault");}
  return key;
}
const imageOK=s=>typeof s==="string"&&s.length<=MAX_IMAGE*1.4&&/^data:image\/(?:jpeg|png|webp|gif|avif|heic|heif|bmp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(s);
export async function sealPrivatePhoto(config,key,owner,dataUrl){
  validateVaultConfig(config);if(!validOwner(owner)||!imageOK(dataUrl))throw Error("Unsupported image or image exceeds 20 MB");
  const id=secure().randomUUID(),result=await encrypt(key,enc.encode(dataUrl),aad("photo",VERSION,config.vaultId,id,owner));
  return validateVaultRecord({version:VERSION,id,vaultId:config.vaultId,owner,...result},config.vaultId);
}
export async function openPrivatePhoto(config,key,record){
  validateVaultConfig(config);validateVaultRecord(record,config.vaultId);
  const dataUrl=dec.decode(await decrypt(key,record.iv,record.cipher,aad("photo",VERSION,record.vaultId,record.id,record.owner)));
  if(!imageOK(dataUrl))throw Error("Invalid private image");return dataUrl;
}
const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
export function openVaultDB(){return new Promise((resolve,reject)=>{
  const r=indexedDB.open("FriendshipTreePrivateVault",1);
  r.onupgradeneeded=()=>{const db=r.result;db.createObjectStore("config");db.createObjectStore("encryptedPhotos",{keyPath:"id"}).createIndex("owner","owner");};
  r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>db.close();resolve(db)};r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error("Private gallery database is busy"));
});}
const useDB=async fn=>{const db=await openVaultDB();try{return await fn(db)}finally{db.close()}};
export const getVaultConfig=()=>useDB(db=>req(db.transaction("config","readonly").objectStore("config").get("vault")));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const sameVaultValue=(a,b)=>same(a,b);
export async function installVaultConfig(config){
  validateVaultConfig(config);
  return useDB(db=>new Promise((resolve,reject)=>{
    const tx=db.transaction("config","readwrite"),store=tx.objectStore("config"),r=store.get("vault");let conflict=false;
    r.onsuccess=()=>{if(r.result){if(!same(r.result,config)){conflict=true;tx.abort()}}else store.add(config,"vault")};
    tx.oncomplete=()=>resolve();tx.onerror=tx.onabort=()=>reject(conflict?Error("Different private gallery already exists; nothing overwritten"):tx.error||Error("Vault write failed"));
  }));
}
export const getVaultRecords=owner=>useDB(db=>{const store=db.transaction("encryptedPhotos","readonly").objectStore("encryptedPhotos");return req(owner===undefined?store.getAll():store.index("owner").getAll(owner))});
export const getVaultIds=owner=>useDB(db=>{const store=db.transaction("encryptedPhotos","readonly").objectStore("encryptedPhotos");return req(owner===undefined?store.getAllKeys():store.index("owner").getAllKeys(owner))});
export const getVaultRecord=id=>useDB(db=>req(db.transaction("encryptedPhotos","readonly").objectStore("encryptedPhotos").get(id)));
export async function storeVaultRecord(record){
  return useDB(db=>new Promise((resolve,reject)=>{
    const tx=db.transaction(["config","encryptedPhotos"],"readwrite"),config=tx.objectStore("config").get("vault"),store=tx.objectStore("encryptedPhotos");let error;
    config.onsuccess=()=>{try{validateVaultConfig(config.result);validateVaultRecord(record,config.result.vaultId);const r=store.get(record.id);r.onsuccess=()=>{if(!r.result)store.add(record);else if(!same(r.result,record)){error=Error("Conflicting private photo; neither copy replaced");tx.abort()}}}catch(e){error=e;tx.abort()}};
    tx.oncomplete=()=>resolve();tx.onerror=tx.onabort=()=>reject(error||tx.error||Error("Private photo write failed"));
  }));
}
export const PRIVATE_IMAGE_MAX_BYTES=MAX_IMAGE;

// Separate activity vault; do not add this payload to photo or ordinary backup exports.
export async function sealActivityPayload(config,key,value){validateVaultConfig(config);return encrypt(key,enc.encode(JSON.stringify(value)),aad("activities",VERSION,config.vaultId));}
export async function openActivityPayload(config,key,record){validateVaultConfig(config);return JSON.parse(dec.decode(await decrypt(key,record.iv,record.cipher,aad("activities",VERSION,config.vaultId))));}
