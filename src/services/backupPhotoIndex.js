// Disposable identity index. Invalidation is atomic with original photo writes.
// A new database or missing index is always a full-scan fallback.
const INDEX="backupPhotoIndex", META=["meta","revision"], STORES=["photos","gallery"];
export const hasBackupPhotoIndex=db=>db.objectStoreNames?.contains(INDEX)===true;
export function markBackupPhotoChange(tx,store,key,clear=false){
  if(!tx.objectStoreNames?.contains(INDEX))return;
  const table=tx.objectStore(INDEX);
  if(clear)table.clear();else table.delete([store,key]);
  table.put({store:META[0],key:META[1],revision:globalThis.crypto.randomUUID()});
}
export function backupPhotoTransaction(db,stores){
  const names=Array.isArray(stores)?stores:[stores];
  return db.transaction(hasBackupPhotoIndex(db)?[...names,INDEX]:stores,"readwrite");
}
export function readBackupPhotoIndex(db){
  if(!hasBackupPhotoIndex(db))return Promise.resolve(null);
  return new Promise((resolve,reject)=>{
    const tx=db.transaction([...STORES,INDEX],"readonly");
    const rows=tx.objectStore(INDEX).getAll();
    const keys=STORES.map(store=>({store,request:tx.objectStore(store).getAllKeys()}));
    tx.oncomplete=()=>{
      const entries=rows.result||[];
      resolve({revision:entries.find(r=>r.store==="meta"&&r.key==="revision")?.revision??null,
        groups:keys.map(({store,request})=>({store,keys:request.result})),
        entries:new Map(entries.filter(r=>STORES.includes(r.store)).map(r=>[JSON.stringify([r.store,r.key]),r]))});
    };
    tx.onerror=tx.onabort=()=>reject(tx.error||Error("Photo index read failed"));
  });
}
export function saveBackupPhotoIndex(db,snapshot,entries){
  if(!snapshot||!hasBackupPhotoIndex(db))return Promise.resolve(false);
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(INDEX,"readwrite"),table=tx.objectStore(INDEX),req=table.get(META);
    let saved=false;
    req.onsuccess=()=>{
      if((req.result?.revision??null)!==snapshot.revision)return;
      for(const entry of entries)table.put(entry);
      saved=true;
    };
    tx.oncomplete=()=>resolve(saved);
    tx.onerror=tx.onabort=()=>reject(tx.error||Error("Photo index write failed"));
  });
}
export function assertBackupPhotoRevision(db,snapshot){
  if(!snapshot||!hasBackupPhotoIndex(db))return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(INDEX,"readonly"),req=tx.objectStore(INDEX).get(META);
    tx.oncomplete=()=>((req.result?.revision??null)===snapshot.revision?resolve():reject(Error("Photos changed during backup; retry")));
    tx.onerror=tx.onabort=()=>reject(tx.error||Error("Photo index verification failed"));
  });
}
