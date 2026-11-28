// Read-only photo inventory. Content IDs refer to decoded bytes, not filenames or metadata.
export async function fingerprintPhoto(dataUrl,crypto=globalThis.crypto){
  if(typeof dataUrl!=="string")throw new Error("Missing photo bytes");
  const match=/^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(dataUrl);
  if(!match)throw new Error("Unsupported image data URL");
  const encoded=match[2].replace(/[\r\n]/g,"");
  if(encoded.length>40*1024*1024)throw new Error("Photo exceeds audit size limit");
  const binary=atob(encoded);
  if(!binary.length)throw new Error("Empty image");
  if(!crypto?.subtle)throw new Error("Secure SHA-256 unavailable on this device");
  const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
  const digest=await crypto.subtle.digest("SHA-256",bytes);
  const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
  return {id:"sha256-"+hash,bytes:bytes.length,mime:match[1].toLowerCase()};
}
export async function inventoryPhotos({entries,read,progress=()=>{},crypto=globalThis.crypto}){
  const blobs=new Map(),references=[],issues=[];
  const seen=new Set();let processed=0,originalBytes=0;
  for(const entry of entries){
    const {store,key}=entry;
    try{
      if(!["photos","gallery"].includes(store)||typeof key!=="string"||!key)throw new Error("Invalid photo identity");
      const identity=JSON.stringify([store,key]);
      if(seen.has(identity))throw new Error("Duplicate record identity");
      seen.add(identity);
      const record=await read(store,key);
      if((store==="photos"?record?.nodeId:record?.key)!==key)throw new Error("Photo record missing or changed");
      const fp=await fingerprintPhoto(record.dataUrl,crypto);
      const previous=blobs.get(fp.id);
      if(previous&&(previous.bytes!==fp.bytes||previous.mime!==fp.mime))throw new Error("Conflicting blob metadata");
      if(!previous)blobs.set(fp.id,fp);
      // Keep distinct references even when the photo bytes are identical.
      references.push({store,key,blobId:fp.id});
      originalBytes+=fp.bytes;
    }catch(error){issues.push({store,key,message:error?.message||String(error)});}
    progress(++processed,entries.length);
  }
  const uniqueBytes=[...blobs.values()].reduce((sum,b)=>sum+b.bytes,0);
  return {blobs:[...blobs.values()],references,issues,total:entries.length,unique:blobs.size,duplicates:references.length-blobs.size,originalBytes,uniqueBytes,complete:issues.length===0};
}
const requestResult=req=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||new Error("Photo database read failed"));});
export async function auditPhotoDatabase(db,progress){
  const entries=[];
  for(const store of ["photos","gallery"]){
    const tx=db.transaction(store,"readonly");
    const keys=await requestResult(tx.objectStore(store).getAllKeys());
    for(const key of keys)entries.push({store,key});
  }
  // Read one photo at a time, avoiding a second full in-memory copy of the library.
  return inventoryPhotos({entries,progress,read:(store,key)=>requestResult(db.transaction(store,"readonly").objectStore(store).get(key))});
}
