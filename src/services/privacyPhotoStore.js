// Encrypted-only storage, deliberately separate from public gallery, native image cache and ordinary backup.
const NAME="FriendshipTreeTierPhotos",STORE="encrypted";
const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error("Private photo read failed"));});
const open=()=>new Promise((resolve,reject)=>{const r=indexedDB.open(NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:"id"});r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)};r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error("Private photo storage is busy"));});
const use=async(mode,fn)=>{const db=await open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),r=fn(tx.objectStore(STORE));let value;r.onsuccess=()=>{value=r.result};tx.oncomplete=()=>resolve(value);tx.onerror=tx.onabort=()=>reject(tx.error||Error("Private photo transaction failed"));});}finally{db.close()}};
export const privatePhotoIds=()=>use("readonly",s=>s.getAllKeys());
export const privatePhotoRow=id=>use("readonly",s=>s.get(id));
export const addPrivatePhotoRow=row=>{if(!row?.id||row.privacyVersion!==1||typeof row.payload?.cipher!=="string"||Object.keys(row).some(k=>!["id","privacyVersion","payload"].includes(k)))throw Error("Only encrypted photo records may be stored");return use("readwrite",s=>s.add(row));};
export const removePrivatePhotoRow=id=>use("readwrite",s=>s.delete(id));
export async function allPrivatePhotoRows(){const ids=await privatePhotoIds(),rows=[];for(const id of ids){const row=await privatePhotoRow(id);if(row)rows.push(row);}return rows;}
