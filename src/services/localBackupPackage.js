import {isRedactedPhoto} from "./privacyPhotoRedaction.js";
// Bounded local package writer. Keep the existing v5 JSON format and restore paths.
const CHUNK = 128 * 1024;
const encoder = new TextEncoder();
export function* jsonTokens(value) {
  if (value && typeof value.toJSON === "function") value = value.toJSON();
  if (Array.isArray(value)) {
    yield "[";
    for (let i=0;i<value.length;i++) {
      if (i) yield ",";
      yield* jsonTokens(value[i] ?? null);
    }
    yield "]";
  } else if (value && typeof value === "object") {
    yield "{";
    let first=true;
    for (const key of Object.keys(value)) {
      const item=value[key];
      if (item===undefined || typeof item==="function" || typeof item==="symbol") continue;
      if (!first) yield ",";
      first=false;
      yield JSON.stringify(key);
      yield ":";
      yield* jsonTokens(item);
    }
    yield "}";
  } else {
    yield JSON.stringify(value) ?? "null";
  }
}
export async function writeVerifiedJson(fs,{directory,path,value,chunkSize=CHUNK,onProgress=()=>{}}) {
  if (!Number.isInteger(chunkSize) || chunkSize<2) throw Error("Invalid backup chunk size");
  let buffer="", bytes=0, started=false;
  const flush=async()=>{
    if (!buffer) return;
    const data=buffer;
    buffer="";
    const args={path,directory,data,encoding:"utf8",recursive:true};
    if (started) await fs.appendFile(args);
    else {await fs.writeFile(args);started=true;}
    bytes+=encoder.encode(data).length;
    onProgress(bytes);
  };
  for (const token of jsonTokens(value)) {
    let start=0;
    while(start<token.length) {
      let end=Math.min(token.length,start+chunkSize-buffer.length);
      if (end<token.length && end>start && /[\uD800-\uDBFF]/.test(token[end-1])) end--;
      if (end===start) {await flush();continue;}
      buffer+=token.slice(start,end);
      start=end;
      if (buffer.length>=chunkSize-1) await flush();
    }
  }
  await flush();
  const stat=await fs.stat({path,directory});
  if (stat?.size!==bytes) throw Error("Backup file size verification failed: "+path.split("/").pop());
  return bytes;
}
export function readRequest(db,store,method,key) {
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(store,"readonly");
    const objectStore=tx.objectStore(store);
    const request=key===undefined?objectStore[method]():objectStore[method](key);
    tx.oncomplete=()=>resolve(request.result);
    tx.onerror=tx.onabort=()=>reject(tx.error||request.error||Error("Backup photo read failed"));
  });
}
const safeName=value=>String(value||"item").replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,100);
export async function writeLocalBackupPackage({fs,db,directory,rootPath,manifest,onProgress=()=>{}}) {
  if (typeof fs.appendFile!=="function") throw Error("Chunked backup storage is unavailable");
  const groups=await Promise.all(["photos","gallery"].map(async store=>({store,keys:await readRequest(db,store,"getAllKeys")})));
  const total=groups.reduce((n,g)=>n+g.keys.length,0)+1;
  let completed=0;
  const report=label=>onProgress(++completed,total,label);
  const path=name=>rootPath+"/"+name;
  const write=(name,value)=>writeVerifiedJson(fs,{directory,path:path(name),value});
  await write("manifest.json.partial",{format:manifest.format,exportedAt:manifest.exportedAt,status:"writing"});
  const photoFiles=[],galleryFiles=[];
  for (const {store,keys} of groups) {
    const names=store==="photos"?photoFiles:galleryFiles;
    const prefix=store==="photos"?"profile":"gallery";
    for (const key of keys) {
      if(isRedactedPhoto(store,key)){report("Skipped protected photo");continue;}
      const record=await readRequest(db,store,"get",key);
      if (!record) throw Error("Photo collection changed during backup; retry");
      if (record.dataUrl) {
        const name="photos/"+prefix+"-"+String(names.length+1).padStart(5,"0")+"-"+safeName(store==="photos"?record.nodeId||record.key:record.key||record.nodeId)+".json";
        await write(name,record);
        names.push(name);
        report(name);
      } else report("Skipped empty photo record");
      if (completed%5===0) await new Promise(resolve=>setTimeout(resolve,0));
    }
  }
  const result={...manifest,photoFiles,galleryFiles,counts:{profilePhotos:photoFiles.length,galleryPhotos:galleryFiles.length}};
  await write("manifest.json",result);
  // A second small marker distinguishes new size-verified backups from legacy packages.
  await write("backup.verified.json",{format:"FriendshipTreeVerifiedBackup",exportedAt:manifest.exportedAt,files:photoFiles.length+galleryFiles.length+1});
  await fs.deleteFile({path:path("manifest.json.partial"),directory});
  report("manifest.json verified");
  return {manifest:result,rootPath};
}
// Never rotate interrupted or unverified legacy packages. Fail closed on listing errors.
export async function rotateVerifiedBackups(fs,{directory,folder,keep=7}) {
  const listing=await fs.readdir({path:folder,directory});
  const names=(listing.files||[]).map(f=>typeof f==="string"?f:f.name).filter(n=>/^friendshiptree-auto-/.test(n)).sort();
  const verified=[];
  for (const name of names) {
    const path=folder+"/"+name;
    const entries=(await fs.readdir({path,directory})).files||[];
    const files=new Set(entries.map(f=>typeof f==="string"?f:f.name));
    if (files.has("manifest.json")&&files.has("backup.verified.json")&&!files.has("manifest.json.partial")) verified.push(name);
  }
  for (const name of verified.slice(0,Math.max(0,verified.length-keep))) {
    await fs.rmdir({path:folder+"/"+name,directory,recursive:true});
  }
}

// Mirror the regular graph persistence shape without changing the full graph fallback.
export function compactBackupGraphCopy(nodes){
  return nodes.map(node=>{const {photos,activePhotoIdx,...rest}=node;if(typeof rest.img==="string"&&rest.img.startsWith("data:image"))delete rest.img;return rest;});
}
