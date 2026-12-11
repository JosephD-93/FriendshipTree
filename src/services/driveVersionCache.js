// Cache only small JSON references/journal packets, never image payloads.
// Drive's file version changes whenever the server file changes. If absent,
// always read from Drive. Account and folder scope prevent cross-account reuse.
const keyFor=(account,folder,kind)=>"friendshiptree_delta_index_v1:"+JSON.stringify([account,folder,kind]);
const limit=12*1024*1024;
// Keep large disposable indexes away from the app's limited localStorage.
export async function cacheAccess(storage,key,write,value){
  if(typeof indexedDB==="undefined"){
    if(write){storage?.setItem(key,JSON.stringify(value));return;}
    return JSON.parse(storage?.getItem(key)||"{}");
  }
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open("FriendTreeSyncCache",1);
    req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains("indexes"))req.result.createObjectStore("indexes");};
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error("Sync cache unavailable"));
  });
  try{return await new Promise((resolve,reject)=>{
    const tx=db.transaction("indexes",write?"readwrite":"readonly"),store=tx.objectStore("indexes");
    const req=write?store.put(value,key):store.get(key);
    tx.oncomplete=()=>resolve(req.result);tx.onabort=tx.onerror=()=>reject(tx.error);
  });}finally{db.close();}
}
export async function readVersionedJson({request,storage,account,folder,kind,files,full=false,validate=async v=>v,onProgress=()=>{}}){
  const key=keyFor(account,folder,kind);
  let previous={};
  if(!full&&storage&&account)try{const parsed=await cacheAccess(storage,key,false);if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed))previous=parsed;}catch{}
  const next=Object.create(null),result=[];
  let fetched=0,reused=0;
  for(const file of files){
    const version=typeof file.version==="string"&&/^\d+$/.test(file.version)?file.version:null;
    const prior=Object.hasOwn(previous,file.id)?previous[file.id]:null;
    const cached=version&&prior?.version===version&&prior?.name===file.name&&Object.hasOwn(prior,"value");
    let value;
    if(cached){
      try{value=await validate(prior.value,file);reused++;}catch{value=undefined;}
    }
    if(value===undefined){
      const raw=await request("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(file.id)+"?alt=media");
      value=await validate(raw,file);fetched++;
    }
    if(version)next[file.id]={version,name:file.name,value};
    result.push({id:file.id,value});
    if(result.length===files.length||result.length%25===0)onProgress({done:result.length,total:files.length,fetched,reused});
  }
  // Never advance the cache on a partial failed read. A quota failure just
  // falls back to the next listing/read, not a failed sync.
  if(storage&&account)try{const data=JSON.stringify(next);await cacheAccess(storage,key,true,data.length<=limit?JSON.parse(data):{});}catch{}
  return {entries:result,reused,fetched};
}
