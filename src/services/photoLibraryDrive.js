import {mergePhotoEdits,samePhotoEdits,hasPhotoEdits,photoEditPacket,validatePhotoEditPacket} from "./photoEditState.js";
import {readVersionedJson} from "./driveVersionCache.js";
import {listDriveFiles} from "./driveDownload.js";
import {verifyDriveAccount} from "./migrationPreview.js";
import {getLinkedStackJournal,reserve} from "./stackDriveSync.js";
import {withSyncLock} from "./syncLock.js";
import {scanLocal,makePhotoRef,validateRef,verifyBlob,allocatePhotoKey,recordFromRef,addLocalPhoto,readLocalPhoto,mergeLocalPhotoEdits} from "./photoLibraryCore.js";
const API="https://www.googleapis.com/drive/v3/files",folderName="Photo Library v1",folderMime="application/vnd.google-apps.folder";
const q=s=>"'"+String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'";
const blobName=id=>"photo-blob-"+id+".json",refName=id=>"photo-ref-"+id+".json";
const get=(request,id)=>request(API+"/"+encodeURIComponent(id)+"?alt=media");
async function findFolder(request,parent,create=false){
  const list=()=>listDriveFiles(request,q(parent)+" in parents and trashed=false and name='"+folderName+"' and mimeType='"+folderMime+"'");
  let files=await list();
  if(!files.length&&create){await request(API+"?fields=id",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:folderName,mimeType:folderMime,parents:[parent]})});files=await list();}
  if(files.length>1)throw Error("Multiple photo library folders found; no photos changed");
  if(create&&!files.length)throw Error("Photo library folder not yet visible; retry");
  return files[0]?.id||null;
}
async function remoteInventory(request,folder,progress,storage,account,full=false){
  const names=new Map(),refs=new Map(),edits=new Map();
  if(!folder)return {names,refs,edits};
  const files=await listDriveFiles(request,q(folder)+" in parents and trashed=false");
  if(files.length>20000)throw Error("Photo library exceeds pilot listing limit");
  for(const f of files){if(!f.name?.startsWith("photo-"))continue;if(!names.has(f.name))names.set(f.name,[]);names.get(f.name).push(f.id);}
  const refFiles=files.filter(f=>f.name?.startsWith("photo-ref-"));
  const result=await readVersionedJson({request,storage,account,folder,kind:"photo-refs",files:refFiles,full,validate:async(value,file)=>{
    const ref=await validateRef(value);
    if(file.name!==refName(ref.refId))throw Error("Cloud photo reference filename mismatch");
    return ref;
  },onProgress:({done,total,reused,fetched})=>progress("Checking cloud index "+done+"/"+total+" · "+reused+" cached, "+fetched+" fetched")});
  for(const {value:ref} of result.entries){
    const prior=refs.get(ref.refId);
    if(prior&&(prior.mime!==ref.mime||prior.bytes!==ref.bytes||JSON.stringify(prior.meta)!==JSON.stringify(ref.meta)))throw Error("Conflicting cloud photo reference metadata; neither version changed");
    refs.set(ref.refId,ref);if(hasPhotoEdits(ref.meta?.photoEdits))edits.set(ref.refId,mergePhotoEdits(edits.get(ref.refId),ref.meta.photoEdits));
  }
  const revisions=await readVersionedJson({request,storage,account,folder,kind:"photo-edits",files:files.filter(f=>f.name?.startsWith("photo-edit-")),full,validate:(v,file)=>validatePhotoEditPacket(v,file.name)});
  for(const {value:r} of revisions.entries)if(refs.get(r.refId)?.store==="gallery")edits.set(r.refId,mergePhotoEdits(edits.get(r.refId),r.edits));
  return {names,refs,edits,reused:result.reused+revisions.reused,fetched:result.fetched+revisions.fetched};
}
async function readVerifiedBlob(request,remote,ref){
  const ids=remote.names.get(blobName(ref.blobId))||[];
  if(!ids.length)throw Error("Cloud image missing for "+ref.owner);
  let error;
  for(const id of ids){try{return await verifyBlob(await get(request,id),ref);}catch(e){error=e;}}
  throw error||Error("Cloud image verification failed");
}
async function writeNamed({request,storage,account,folder,name,value,validate,remote,uploadNamed}){
  const key="friendshiptree_photo_pending_v1:"+account+":"+folder+":"+name;
  // The logical name is content-derived; a persisted reserved ID makes lost
  // responses retryable. Concurrent devices can still create duplicate names.
  let ids=remote.names.get(name)||[];
  if(ids.length){for(const id of ids)await validate(await get(request,id));storage.removeItem(key);return false;}
  let pending=storage.getItem(key);
  if(!pending){pending=(await reserve(request,null)).id;storage.setItem(key,pending);}
  let old;
  try{old=await get(request,pending);}catch{}
  if(old!==undefined&&old!==null)await validate(old);
  else{
    if(uploadNamed){
      let failed;try{await uploadNamed(name,folder,value,pending);}catch(e){failed=e;}
      await validate(await get(request,pending).catch(()=>{throw failed||Error("Upload could not be verified; retry");}));
    }else{
    const boundary="ft_photo_"+crypto.randomUUID().replace(/-/g,"");
    const metadata={id:pending,name,parents:[folder],mimeType:"application/json"};
    const body="--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+JSON.stringify(metadata)+"\r\n--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+JSON.stringify(value)+"\r\n--"+boundary+"--\r\n";
    let failed;try{await request("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",{method:"POST",headers:{"Content-Type":"multipart/related; boundary="+boundary},body});}catch(e){failed=e;}
    await validate(await get(request,pending).catch(()=>{throw failed||Error("Upload could not be verified; retry");}));
    }
  }
  remote.names.set(name,[pending]);storage.removeItem(key);return true;
}
const selected=(ref,stores)=>stores.includes(ref.store);
const pendingKey=account=>"friendshiptree_photo_exchange_v1:"+account;
export function pendingPhotoExchange(storage,account){
  try{const p=JSON.parse(storage.getItem(pendingKey(account))||"null");return p&&["upload","download","both"].includes(p.mode)&&Array.isArray(p.stores)&&p.stores.length&&p.stores.every(s=>["photos","gallery"].includes(s))?p:null;}catch{return null;}
}
export const clearPendingPhotoExchange=(storage,account)=>storage.removeItem(pendingKey(account));
function describe(local,remote,owners,stores){
  const remoteRefs=[...remote.refs.values()].filter(r=>selected(r,stores));
  const upload=[...local.refs.values()].filter(({ref})=>!remote.refs.has(ref.refId)||!remote.names.has(blobName(ref.blobId)));
  const download=remoteRefs.filter(r=>owners.has(r.owner)&&!local.refs.has(r.refId));
  const editUpload=[],editDownload=[];for(const {ref,key} of local.refs.values()){if(ref.store!=="gallery"||!remote.refs.has(ref.refId))continue;const localState=ref.meta?.photoEdits,cloudState=remote.edits.get(ref.refId),merged=mergePhotoEdits(localState,cloudState);if(!samePhotoEdits(merged,cloudState))editUpload.push({ref,key,edits:merged});if(!samePhotoEdits(merged,localState))editDownload.push({ref,key,edits:merged});}
  return {localReused:local.reused||0,localChecked:local.hashed||0,cloudReused:remote.reused||0,cloudFetched:remote.fetched||0,localRefs:local.refs.size,localUnique:new Set([...local.refs.values()].map(x=>x.ref.blobId)).size,cloudRefs:remoteRefs.length,cloudUnique:new Set(remoteRefs.map(r=>r.blobId)).size,upload,download,editUpload,editDownload,missingOwners:remoteRefs.filter(r=>!owners.has(r.owner)).length,retainedDetails:local.retained||[],issues:local.issues.length,issueDetails:local.issues.map(({store,key,message})=>({store,key:String(key),message})),uploadBytes:[...new Map(upload.filter(x=>!remote.names.has(blobName(x.ref.blobId))).map(x=>[x.ref.blobId,x.ref.bytes])).values()].reduce((a,b)=>a+b,0),downloadBytes:[...new Map(download.map(r=>[r.blobId,r.bytes])).values()].reduce((a,b)=>a+b,0)};
}
export async function exchangePhotos(args){return withSyncLock(args.account,()=>run(args));}
async function run({request,storage,account,db,getOwners,stores,mode,confirm=()=>false,assertSafe=()=>{},progress=()=>{},onTransfer=()=>{},uploadNamed,onDownloaded=()=>{}}){
  if(!["inspect","upload","download","both"].includes(mode)||!stores.length||stores.some(s=>!["photos","gallery"].includes(s)))throw Error("Choose photo categories");
  const verify=async()=>{assertSafe();if((await verifyDriveAccount(request)).permissionId!==account)throw Error("Google account changed");assertSafe();};
  await verify();
  const {folderId}=await getLinkedStackJournal(request,storage,account);
  const owners=new Set(getOwners());
  let folder=await findFolder(request,folderId),remote=await remoteInventory(request,folder,progress,storage,account,mode==="inspect");
  const local=await scanLocal(db,owners,stores,progress,{full:mode==="inspect"});
  const preview=describe(local,remote,owners,stores);
  if(mode==="inspect")return {preview};
  if(!await confirm(preview,mode))return {preview,cancelled:true};
  storage.setItem(pendingKey(account),JSON.stringify({mode,stores:[...stores],startedAt:new Date().toISOString()}));
  await verify();
  let uploaded=0,blobsUploaded=0,downloaded=0,metadataUploaded=0,metadataDownloaded=0,uploadBytes=0,downloadBytes=0,uploadDone=0,downloadDone=0;
  const uploadTotal=mode==="download"?0:preview.upload.length,downloadTotal=mode==="upload"?0:preview.download.length;
  const totalUploadBytes=mode==="download"?0:preview.uploadBytes,totalDownloadBytes=mode==="upload"?0:preview.downloadBytes;
  const downloadedBlobs=new Set();
  const report=()=>onTransfer({uploadDone,uploadTotal,downloadDone,downloadTotal,uploadBytes,downloadBytes,totalUploadBytes,totalDownloadBytes});
  report();
  const verified=new Set();
  if((mode==="upload"||mode==="both")&&preview.upload.length){
    if(!folder){folder=await findFolder(request,folderId,true);remote=await remoteInventory(request,folder,progress,storage,account);}
    for(const [i,{ref,key}] of preview.upload.entries()){
      assertSafe();if(!new Set(getOwners()).has(ref.owner))throw Error("Photo owner changed; retry");
      const record=await readLocalPhoto(db,ref.store,key);
      if(!record||(await makePhotoRef(ref.store,record,owners))?.refId!==ref.refId)throw Error("Local photo changed during exchange; retry");
      progress("Uploading photo references "+(i+1)+"/"+preview.upload.length);
      if(!remote.names.has(blobName(ref.blobId))){
        if(await writeNamed({request,storage,account,folder,name:blobName(ref.blobId),value:{version:1,blobId:ref.blobId,dataUrl:record.dataUrl},validate:v=>verifyBlob(v,ref),remote,uploadNamed})){blobsUploaded++;uploadBytes+=ref.bytes;report();}
      }else if(!verified.has(ref.blobId+"|"+ref.mime))await readVerifiedBlob(request,remote,ref);
      verified.add(ref.blobId+"|"+ref.mime);
      if(!remote.refs.has(ref.refId)){
        await writeNamed({request,storage,account,folder,name:refName(ref.refId),value:ref,validate:async v=>{const checked=await validateRef(v);if(checked.refId!==ref.refId||checked.mime!==ref.mime||checked.bytes!==ref.bytes)throw Error("Shared reference differs");},remote,uploadNamed});
        remote.refs.set(ref.refId,ref);if(hasPhotoEdits(ref.meta?.photoEdits))remote.edits.set(ref.refId,ref.meta.photoEdits);uploaded++;
      }
      uploadDone++;report();
    }
  }
  if((mode==="upload"||mode==="both")&&preview.editUpload.length){for(const {ref,key,edits} of preview.editUpload){await verify();if(!new Set(getOwners()).has(ref.owner))throw Error("Photo owner changed; retry");const current=await readLocalPhoto(db,"gallery",key);const currentRef=current&&await makePhotoRef("gallery",current,owners);if(currentRef?.refId!==ref.refId||!samePhotoEdits(currentRef.meta?.photoEdits,ref.meta?.photoEdits))throw Error("Photo tags changed during exchange; retry");const packet=await photoEditPacket(ref.refId,edits);progress("Uploading photo tag and detail corrections");if(await writeNamed({request,storage,account,folder,name:packet.name,value:packet.value,validate:v=>validatePhotoEditPacket(v,packet.name),remote,uploadNamed}))metadataUploaded++;remote.edits.set(ref.refId,edits);}}
  if(mode==="download"||mode==="both"){
    // Only download references included in the confirmed preview. A later
    // exchange can review newly published files.
    let lastBlob=null,lastData=null;
    const ordered=[...preview.download].sort((a,b)=>a.blobId.localeCompare(b.blobId)||a.mime.localeCompare(b.mime));
    for(const [i,ref] of ordered.entries()){
      assertSafe();if(!new Set(getOwners()).has(ref.owner))throw Error("Photo owner missing; exchange people first");
      progress("Downloading and verifying "+(i+1)+"/"+preview.download.length);
      const signature=ref.blobId+"|"+ref.mime;
      if(lastBlob!==signature){lastData=await readVerifiedBlob(request,remote,ref);lastBlob=signature;}
      const dataUrl=lastData;
      await verify();
      if(!new Set(getOwners()).has(ref.owner))throw Error("Photo owner changed; retry");
      // Legacy direct-only profile photos must remain visible when the first
      // indexed slot is added. Copy (never replace) that existing photo into
      // slot zero before appending the incoming image.
      if(ref.store==="photos"&&local.keys.photos.has(ref.owner)&&![...local.keys.photos].some(k=>typeof k==="string"&&k.startsWith(ref.owner+"_photo_")&&/^\d+$/.test(k.slice(ref.owner.length+7)))){
        const direct=await readLocalPhoto(db,"photos",ref.owner);
        if(!direct?.dataUrl)throw Error("Legacy profile photo changed; retry");
        await addLocalPhoto(db,"photos",{nodeId:ref.owner+"_photo_0",dataUrl:direct.dataUrl});
        local.keys.photos.add(ref.owner+"_photo_0");onDownloaded();
      }
      const key=allocatePhotoKey(ref,local.keys[ref.store]);
      const incoming=ref.store==="gallery"&&hasPhotoEdits(remote.edits.get(ref.refId))?{...ref,meta:{...ref.meta,photoEdits:remote.edits.get(ref.refId)}}:ref;await addLocalPhoto(db,ref.store,recordFromRef(incoming,key,dataUrl));
      local.keys[ref.store].add(key);local.refs.set(ref.refId,{ref:incoming,key});downloaded++;onDownloaded();
      if(!downloadedBlobs.has(ref.blobId)){downloadedBlobs.add(ref.blobId);downloadBytes+=ref.bytes;}
      downloadDone++;report();
    }
  }
  if(mode==="download"||mode==="both"){for(const {ref,key} of preview.editDownload){await verify();if(!new Set(getOwners()).has(ref.owner))throw Error("Photo owner changed; retry");progress("Applying photo tag and detail corrections");const current=await readLocalPhoto(db,"gallery",key);if(!current||(await makePhotoRef("gallery",current,owners))?.refId!==ref.refId)throw Error("Photo changed during exchange; retry");const cloud=remote.edits.get(ref.refId);if(await mergeLocalPhotoEdits(db,key,ref,cloud)){metadataDownloaded++;onDownloaded();}const updated=await readLocalPhoto(db,"gallery",key);local.refs.set(ref.refId,{key,ref:await makePhotoRef("gallery",updated,owners)});}}
  const lastSync=new Date().toISOString();storage.setItem("friendshiptree_photo_last_v1:"+account,lastSync);
  clearPendingPhotoExchange(storage,account);
  return {preview:describe(local,remote,owners,stores),uploaded,blobsUploaded,downloaded,metadataUploaded,metadataDownloaded,lastSync};
}


// Prepare an immutable upload snapshot while the WebView and IndexedDB are
// available. The native queue owns network work after commit; it never writes IDB.
export async function queuePhotoUploads({request,storage,account,email,db,getOwners,stores,confirm,assertSafe=()=>{},progress=()=>{},native,wifi=true}){
  return withSyncLock(account,async()=>{
    if(!stores.length||stores.some(s=>!["photos","gallery"].includes(s)))throw Error("Choose photo categories");
    const verify=async()=>{assertSafe();const identity=await verifyDriveAccount(request);if(identity.permissionId!==account||identity.email.toLowerCase()!==email.toLowerCase())throw Error("Google account changed");assertSafe();};
    await verify();
    const {folderId}=await getLinkedStackJournal(request,storage,account);
    const owners=new Set(getOwners());
    let folder=await findFolder(request,folderId),remote=await remoteInventory(request,folder,progress,storage,account);
    const local=await scanLocal(db,owners,stores,progress);
    const preview=describe(local,remote,owners,stores);
    if(!preview.upload.length)return {preview,empty:true};
    if(!await confirm(preview,"upload"))return {preview,cancelled:true};
    await verify();
    if(!folder)folder=await findFolder(request,folderId,true);
    let session;
    try{
      ({session}=await native.begin({permission:account,email,folder,wifi}));
      const staged=new Set();
      for(const [i,{ref,key}] of preview.upload.entries()){
        assertSafe();
        if(!new Set(getOwners()).has(ref.owner))throw Error("Photo owner changed; prepare again");
        const record=await readLocalPhoto(db,ref.store,key);
        if(!record||(await makePhotoRef(ref.store,record,owners))?.refId!==ref.refId)throw Error("Local photo changed; prepare again");
        progress("Preparing background upload "+(i+1)+"/"+preview.upload.length);
        if(!staged.has(ref.blobId)){
          await native.add({session,name:blobName(ref.blobId),payload:JSON.stringify({version:1,blobId:ref.blobId,dataUrl:record.dataUrl})});
          staged.add(ref.blobId);
        }
        await native.add({session,name:refName(ref.refId),payload:JSON.stringify(ref)});
      }
      await verify();
      const queued=await native.commit({session});
      return {preview,queued};
    }catch(e){if(session)await native.abort({session}).catch(()=>{});throw e;}
  });
}
