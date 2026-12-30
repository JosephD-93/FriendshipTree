import {planBackupSections,sectionFolder,appSectionRefs,hydrateBackupSections,SECTION_FORMAT} from "./backupSections.js";
import {isRedactedPhoto} from "./privacyPhotoRedaction.js";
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
const volatile=new Set(["ft_last_backup_at","ft_last_backup_error","ft_backup_folder_name","ft_auto_backup_enabled","ft_save_meta","ft_last_backup_point_at","ft_drive_last_upload_at"]);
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
async function sectionValid(fs,directory,folder,assets,item){
  if(!/^app-[a-f0-9]{64}\.json$/.test(item?.name)||!Number.isSafeInteger(item.size)||item.size<=0||!assets.has(item.name)||!assets.has(item.name+".ok"))return false;
  return await getSize(fs,directory,sectionFolder(folder)+"/"+item.name,assets.get(item.name))===item.size;
}
export async function readSectionedLocalManifest(fs,{directory,folder,name,manifest}){
  if(manifest.format!==SECTION_FORMAT)return manifest;
  const point=await inspectIncrementalPoint(fs,{directory,folder,name});
  if(!point?.complete||point.index.version!==2||JSON.stringify(point.index.sections)!==JSON.stringify(appSectionRefs(manifest)))throw Error("Incomplete app-data recovery point");
  return hydrateBackupSections(manifest,file=>readJson(fs,directory,sectionFolder(folder)+"/"+file),backupIdentity);
}
export async function inspectIncrementalPoint(fs,{directory,folder,name,assets}){
  const root=folder+"/"+name;
  const entries=await list(fs,directory,root);
  if(!entries.has(INDEX))return null;
  const index=await readJson(fs,directory,root+"/"+INDEX);
  if(![1,2].includes(index.version)||!Array.isArray(index.items)||!Number.isSafeInteger(index.manifestSize)||!/^([a-f0-9]{64})$/.test(index.stateHash))throw Error("Invalid recovery index");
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
  let sectionsComplete=true;
  if(index.version===2){
    if(!Array.isArray(index.sections)||index.sections.length<3)throw Error("Invalid app-data recovery index");
    const records=await listOrEmpty(fs,directory,sectionFolder(folder)),names=new Set();
    for(const item of index.sections){if(names.has(item.name)||!await sectionValid(fs,directory,folder,records,item)){sectionsComplete=false;break}names.add(item.name);}
  }
  return {index,complete:validManifest&&sectionsComplete&&profile+gallery===index.items.length,profile,gallery,bytes,root};
}
export async function writeIncrementalBackup({fs,db,directory,folder,rootPath,manifest,sectioned=false,onProgress=()=>{}}) {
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
      if(isRedactedPhoto(store,key)){onProgress({stage:"Checking photo journal",done:++checked,total});continue;}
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
      try{const point=await inspectIncrementalPoint(fs,{directory,folder,name,assets});if(point?.complete&&point.index.version===(sectioned?2:1)){latest=point;break}}catch{}
    }
  }
  const result={...manifest,...(sectioned?{localStorageData:Object.fromEntries(Object.entries(manifest.localStorageData||{}).filter(([key])=>!volatile.has(key)))}:{}),photoFiles,galleryFiles,counts:{profilePhotos:photoFiles.length,galleryPhotos:galleryFiles.length},incrementalRecovery:{version:sectioned?2:1,assetFolder:"incremental-assets/photos"}};
  if(!missing.length&&latest?.index.stateHash===stateHash){
    await assertBackupPhotoRevision(db,snapshot);
    await saveBackupPhotoIndex(db,snapshot,updates).catch(()=>false);
    onProgress({stage:"No changes",done:0,total:0});
    return {manifest:result,rootPath:latest.root,recoveryAt:latest.index.exportedAt||null,unchanged:true,saved:0,reused:items.length,...(sectioned?{sectionsSaved:0,sectionsReused:latest.index.sections.length}:{})};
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
  const plan=sectioned?await planBackupSections(result,backupIdentity):null;
  const diskManifest=plan?.manifest||result;
  const {size:manifestBytes}=await backupIdentity(diskManifest);
  const missingSections=[];
  if(plan){
    const existing=await listOrEmpty(fs,directory,sectionFolder(folder));
    for(const entry of plan.records)if(!await sectionValid(fs,directory,folder,existing,entry.ref))missingSections.push(entry);
  }
  const expectedBytes=manifestBytes+missingSections.reduce((n,e)=>n+e.ref.size,0);
  let written=0;
  const progress=bytes=>onProgress({stage:"Finalising app data",done:written+bytes,total:expectedBytes,bytes:written+bytes});
  progress(0);
  for(const {ref,record} of missingSections){
    const path=sectionFolder(folder)+"/"+ref.name;
    await fs.deleteFile({directory,path:path+".ok"}).catch(()=>{});
    const size=await writeVerifiedJson(fs,{directory,path,value:record,chunkSize:512*1024,onProgress:progress});
    if(size!==ref.size)throw Error("Recovery data section size changed");
    await write(path+".ok",{version:1,size});
    written+=size;
  }
  const manifestSize=await writeVerifiedJson(fs,{directory,path:rootPath+"/manifest.json",value:diskManifest,chunkSize:512*1024,onProgress:progress});
  if(manifestSize!==manifestBytes)throw Error("Recovery manifest size changed");
  await write(rootPath+"/"+INDEX,{version:sectioned?2:1,stateHash,items,manifestSize,exportedAt:manifest.exportedAt,sourceDevice:manifest.sourceDevice||"",...(plan?{sections:plan.manifest.appDataSections}:{})});
  // Check all shared references before exposing the point as complete.
  onProgress({stage:"Verifying recovery point",done:0,total:items.length});
  const fresh=await listOrEmpty(fs,directory,pool(folder));
  let verified=0;
  for(const item of items){if(!await assetValid(fs,directory,folder,fresh,item))throw Error("Recovery photo missing or incomplete");onProgress({stage:"Verifying recovery point",done:++verified,total:items.length});}
  if(plan){const freshSections=await listOrEmpty(fs,directory,sectionFolder(folder));for(const ref of plan.manifest.appDataSections)if(!await sectionValid(fs,directory,folder,freshSections,ref))throw Error("Recovery app-data section missing");}
  await assertBackupPhotoRevision(db,snapshot);
  await fs.deleteFile({directory,path:rootPath+"/manifest.json.partial"});
  await saveBackupPhotoIndex(db,snapshot,updates).catch(()=>false);
  return {manifest:result,rootPath,recoveryAt:manifest.exportedAt,unchanged:false,saved,reused:items.length-saved,...(plan?{sectionsSaved:missingSections.length,sectionsReused:plan.records.length-missingSections.length}:{})};
}
// Only rotate the new shared recovery points, after two newer valid points
// exist. Preserve independent legacy packages and incomplete recovery points.
export async function rotateIncrementalPoints(fs,{directory,folder,keep=2,onProgress=()=>{}}){
  const entries=await list(fs,directory,folder);
  const assets=await listOrEmpty(fs,directory,pool(folder));
  const complete={1:[],2:[]};
  const names=[...entries.keys()].filter(n=>/^friendshiptree-auto-/.test(n)).sort().reverse();
  let checked=0;onProgress({stage:"Retaining recovery points",done:0,total:names.length});
  for(const name of names){
    const point=await inspectIncrementalPoint(fs,{directory,folder,name,assets});
    if(point?.complete)complete[point.index.version].push(name);
    onProgress({stage:"Retaining recovery points",done:++checked,total:names.length});
  }
  for(const name of [...complete[1].slice(keep),...complete[2].slice(keep)])await fs.rmdir({directory,path:folder+"/"+name,recursive:true});
}
