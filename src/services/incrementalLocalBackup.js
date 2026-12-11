import {readBackupPhotoIndex,saveBackupPhotoIndex,assertBackupPhotoRevision} from "./backupPhotoIndex.js";
import {jsonTokens,readRequest,writeVerifiedJson} from "./localBackupPackage.js";
const CHUNK=128*1024, encoder=new TextEncoder(), INDEX="backup.incremental.json";
const pool=folder=>folder+"/incremental-assets/photos";
const leaf=name=>name.split("/").at(-1);
const validName=name=>/^photos\/(profile|gallery)-[a-f0-9]{64}\.json$/.test(name);
const digest=async bytes=>new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256",bytes));
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
// Bound hashing memory as well as writing memory. This is a versioned digest
// of fixed-size UTF-8 chunks; it covers the entire serialized record.
export async function backupIdentity(value) {
  let buffer="",size=0,parts=[];
  async function flush(){
    if(!buffer)return;
    const data=encoder.encode(buffer);buffer="";
    size+=data.length;parts.push(await digest(data));
  }
  for(const token of jsonTokens(value)){
    let start=0;
    while(start<token.length){
      let end=Math.min(token.length,start+CHUNK-buffer.length);
      if(end<token.length&&end>start&&/[\uD800-\uDBFF]/.test(token[end-1]))end--;
      if(end===start){await flush();continue;}
      buffer+=token.slice(start,end);start=end;
      if(buffer.length>=CHUNK-1)await flush();
    }
  }
  await flush();
  const all=new Uint8Array(parts.length*32);
  parts.forEach((part,i)=>all.set(part,i*32));
  return {hash:hex(await digest(all)),size};
}
const volatile=new Set(["ft_last_backup_at","ft_last_backup_error","ft_backup_folder_name","ft_auto_backup_enabled","ft_save_meta"]);
export function stableBackupData(manifest) {
  const {exportedAt,appVersion,sourceDevice,localStorageData,...data}=manifest;
  return {...data,localStorageData:Object.fromEntries(Object.entries(localStorageData||{}).filter(([key])=>!volatile.has(key)).sort(([a],[b])=>a.localeCompare(b)))};
}
async function list(fs,directory,path) {
  const listing=await fs.readdir({directory,path});
  return new Map((listing.files||[]).map(f=>typeof f==="string"?[f,{}]:[f.name,f]));
}
async function listOrEmpty(fs,directory,path) {
  try{return await list(fs,directory,path)}catch{return new Map()}
}
async function readJson(fs,directory,path){
  const result=await fs.readFile({directory,path,encoding:"utf8"});
  return JSON.parse(result.data);
}
async function getSize(fs,directory,path,entry){
  if(Number.isFinite(entry?.size))return entry.size;
  try{const size=(await fs.stat({directory,path})).size;if(entry&&Number.isFinite(size))entry.size=size;return size}catch{return -1}
}
async function assetValid(fs,directory,folder,assets,item){
  if(!validName(item.name)||!Number.isSafeInteger(item.size)||item.size<=0)return false;
  const name=leaf(item.name);
  if(!assets.has(name)||!assets.has(name+".ok"))return false;
  return await getSize(fs,directory,pool(folder)+"/"+name,assets.get(name))===item.size;
}
export async function inspectIncrementalPoint(fs,{directory,folder,name,assets}){
  const root=folder+"/"+name;
  const entries=await list(fs,directory,root);
  if(!entries.has(INDEX))return null;
  const index=await readJson(fs,directory,root+"/"+INDEX);
  if(index.version!==1||!Array.isArray(index.items)||!Number.isSafeInteger(index.manifestSize)||!/^([a-f0-9]{64})$/.test(index.stateHash))throw Error("Invalid recovery index");
  const validManifest=entries.has("manifest.json")&&!entries.has("manifest.json.partial")&&await getSize(fs,directory,root+"/manifest.json",entries.get("manifest.json"))===index.manifestSize;
  const library=assets||await listOrEmpty(fs,directory,pool(folder));
  let profile=0,gallery=0,bytes=0;
  const unique=new Set();
  for(const item of index.items){
    if(unique.has(item.name))throw Error("Duplicate recovery reference");
    unique.add(item.name);
    if(await assetValid(fs,directory,folder,library,item)){
      if(item.name.startsWith("photos/profile-"))profile++;else gallery++;
      bytes+=item.size;
    }
  }
  return {index,complete:validManifest&&profile+gallery===index.items.length,profile,gallery,bytes,root};
}
export async function writeIncrementalBackup({fs,db,directory,folder,rootPath,manifest,onProgress=()=>{}}) {
  const assets=await listOrEmpty(fs,directory,pool(folder));
  const snapshot=await readBackupPhotoIndex(db);
  const updates=[],now=Date.now(),maxAge=7*24*60*60*1000;
  const groups=snapshot?.groups||await Promise.all(["photos","gallery"].map(async store=>({store,keys:await readRequest(db,store,"getAllKeys")})));
  const total=groups.reduce((n,g)=>n+g.keys.length,0);
  const items=[],missing=[],photoFiles=[],galleryFiles=[],seen=new Set();
  let checked=0;
  onProgress({stage:"Checking photo journal",done:0,total});
  for(const {store,keys} of groups){
    for(const key of keys){
      const cached=snapshot?.entries.get(JSON.stringify([store,key]));
      let identity=null,reusable=false;
      const prefix="photos/"+(store==="photos"?"profile":"gallery")+"-";
      const fresh=cached&&Number.isFinite(cached.checkedAt)&&now-cached.checkedAt>=0&&now-cached.checkedAt<maxAge;
      if(fresh&&cached.empty===true){/* no original data in this record */}
      else if(fresh&&/^[a-f0-9]{64}$/.test(cached.hash)&&await assetValid(fs,directory,folder,assets,{name:prefix+cached.hash+".json",size:cached.size})){
        identity={hash:cached.hash,size:cached.size};reusable=true;
      }else{
        const record=await readRequest(db,store,"get",key);
        if(!record)throw Error("Photo collection changed during backup; retry");
        if(record.dataUrl)identity=await backupIdentity(record);
        updates.push({store,key,checkedAt:now,...(identity||{empty:true})});
      }
      if(identity){
        const {hash,size}=identity;
        const name="photos/"+(store==="photos"?"profile":"gallery")+"-"+hash+".json";
        const item={name,size};
        if(seen.has(name))throw Error("Duplicate photo record identity");
        seen.add(name);
        items.push(item);
        (store==="photos"?photoFiles:galleryFiles).push(name);
        if(!reusable&&!await assetValid(fs,directory,folder,assets,item))missing.push({...item,store,key,hash});
      }
      onProgress({stage:"Checking photo journal",done:++checked,total});
    }
  }
  onProgress({stage:"Checking app data"});
  const {hash:stateHash}=await backupIdentity({...stableBackupData(manifest),photoFiles,galleryFiles});
  let latest=null;
  if(!missing.length){
    const listing=await listOrEmpty(fs,directory,folder);
    const names=[...listing.keys()].filter(n=>/^friendshiptree-auto-/.test(n)).sort().reverse();
    for(const name of names){
      try{const point=await inspectIncrementalPoint(fs,{directory,folder,name,assets});if(point?.complete){latest=point;break}}catch{}
    }
  }
  const result={...manifest,photoFiles,galleryFiles,counts:{profilePhotos:photoFiles.length,galleryPhotos:galleryFiles.length},incrementalRecovery:{version:1,assetFolder:"incremental-assets/photos"}};
  if(!missing.length&&latest?.index.stateHash===stateHash){
    await assertBackupPhotoRevision(db,snapshot);
    await saveBackupPhotoIndex(db,snapshot,updates).catch(()=>false);
    onProgress({stage:"No changes",done:0,total:0});
    return {manifest:result,rootPath:latest.root,unchanged:true,saved:0,reused:items.length};
  }
  const write=(path,value)=>writeVerifiedJson(fs,{directory,path,value});
  await write(rootPath+"/manifest.json.partial",{format:manifest.format,exportedAt:manifest.exportedAt,status:"writing"});
  let saved=0;
  onProgress({stage:"Saving changed photos",done:0,total:missing.length});
  for(const item of missing){
    const record=await readRequest(db,item.store,"get",item.key);
    if(!record|| (await backupIdentity(record)).hash!==item.hash)throw Error("Photo changed during backup; retry");
    const path=pool(folder)+"/"+leaf(item.name);
    // Only a file with a successful write marker AND matching size is reusable.
    // An interruption before the marker leaves it eligible for retry.
    await fs.deleteFile({directory,path:path+".ok"}).catch(()=>{});
    const size=await write(path,record);
    if(size!==item.size)throw Error("Photo changed during backup");
    await write(path+".ok",{version:1,hash:item.hash,size});
    onProgress({stage:"Saving changed photos",done:++saved,total:missing.length});
  }
  onProgress({stage:"Finalising app data"});
  // Size the manifest without allocating a second complete JSON string.
  const {size:expectedBytes}=await backupIdentity(result);
  onProgress({stage:"Finalising app data",done:0,total:expectedBytes,bytes:0});
  const manifestSize=await writeVerifiedJson(fs,{directory,path:rootPath+"/manifest.json",value:result,chunkSize:512*1024,onProgress:bytes=>onProgress({stage:"Finalising app data",done:bytes,total:expectedBytes,bytes})});
  if(manifestSize!==expectedBytes)throw Error("Recovery manifest size changed");
  await write(rootPath+"/"+INDEX,{version:1,stateHash,items,manifestSize});
  // Check all shared references before exposing the point as complete.
  onProgress({stage:"Verifying recovery point",done:0,total:items.length});
  const fresh=await listOrEmpty(fs,directory,pool(folder));
  let verified=0;
  for(const item of items){if(!await assetValid(fs,directory,folder,fresh,item))throw Error("Recovery photo missing or incomplete");onProgress({stage:"Verifying recovery point",done:++verified,total:items.length});}
  await assertBackupPhotoRevision(db,snapshot);
  await fs.deleteFile({directory,path:rootPath+"/manifest.json.partial"});
  await saveBackupPhotoIndex(db,snapshot,updates).catch(()=>false);
  return {manifest:result,rootPath,unchanged:false,saved,reused:items.length-saved};
}
// Only rotate the new shared recovery points, after two newer valid points
// exist. Preserve independent legacy packages and incomplete recovery points.
export async function rotateIncrementalPoints(fs,{directory,folder,keep=2,onProgress=()=>{}}){
  const entries=await list(fs,directory,folder);
  const assets=await listOrEmpty(fs,directory,pool(folder));
  const complete=[];
  const names=[...entries.keys()].filter(n=>/^friendshiptree-auto-/.test(n)).sort().reverse();
  let checked=0;onProgress({stage:"Retaining recovery points",done:0,total:names.length});
  for(const name of names){
    const point=await inspectIncrementalPoint(fs,{directory,folder,name,assets});
    if(point?.complete)complete.push(name);
    onProgress({stage:"Retaining recovery points",done:++checked,total:names.length});
  }
  for(const name of complete.slice(keep))await fs.rmdir({directory,path:folder+"/"+name,recursive:true});
}
