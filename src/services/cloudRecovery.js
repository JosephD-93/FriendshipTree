// Managed, full Drive recovery copies. Separate content-addressed pool per
// installation; never read, overwrite or prune the linked sync workspace.
import {backupIdentity} from "./incrementalLocalBackup.js";
import {planBackupSections,appSectionRefs,hydrateBackupSections} from "./backupSections.js";
import {newestBackupFirst} from "./backupLabels.js";
const FOLDER="application/vnd.google-apps.folder",API="https://www.googleapis.com/drive/v3/files/";
const TYPE="FriendshipTreeCloudRecovery",KIND="full-v2",prefix="backup-assets-v2-";
const deviceOK=id=>typeof id==="string"&&/^[a-f0-9-]{8,36}$/i.test(id);
const quote=s=>String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'");
const children=id=>"'"+quote(id)+"' in parents and trashed=false";
const leaf=name=>name.split("/").at(-1);
const digestName=name=>/^(?:app|profile|gallery)-([a-f0-9]{64})\.json$/.exec(name)?.[1];
const media=(request,id)=>request(API+encodeURIComponent(id)+"?alt=media");
const metadata=(request,id)=>request(API+encodeURIComponent(id)+"?fields=id,name,parents,trashed,size,md5Checksum");
const matching=(file,ref)=>file&&file.id===ref.id&&file.name===ref.name&&Number(file.size)===ref.size&&typeof ref.md5Checksum==="string"&&ref.md5Checksum.length===32&&file.md5Checksum===ref.md5Checksum&&!file.trashed;
async function verifyRecord(value,name,size){
 const actual=await backupIdentity(value);
 if(actual.hash!==digestName(name)||actual.size!==size)throw Error("Recovery asset verification failed: "+name);
 return value;
}
export function cloudRecoveryRefs(m,snapshotId){
 if(m?.format!==TYPE||m.version!==2||m.snapshotFolderId!==snapshotId||!deviceOK(m.backupDeviceId)||typeof m.assetFolderId!=="string"||!m.assetFolderId||!Array.isArray(m.assets))throw Error("Invalid cloud recovery manifest");
 const sectionRefs=appSectionRefs(m.sectioned),photoNames=[...(m.sectioned.photoFiles||[]),...(m.sectioned.galleryFiles||[])];
 if(!Array.isArray(m.sectioned.photoFiles)||!Array.isArray(m.sectioned.galleryFiles)||m.sectioned.counts?.profilePhotos!==m.sectioned.photoFiles.length||m.sectioned.counts?.galleryPhotos!==m.sectioned.galleryFiles.length)throw Error("Invalid cloud photo index");
 for(const [names,kind] of [[m.sectioned.photoFiles,"profile"],[m.sectioned.galleryFiles,"gallery"]])if(names.some(n=>typeof n!=="string"||!new RegExp("^photos/"+kind+"-[a-f0-9]{64}\\.json$").test(n)))throw Error("Invalid cloud photo reference");
 const expected=new Map([...sectionRefs.map(r=>[r.name,r.size]),...photoNames.map(n=>[leaf(n),null])]);
 if(expected.size!==sectionRefs.length+photoNames.length||m.assets.length!==expected.size)throw Error("Duplicate or incomplete cloud recovery index");
 const refs=new Map(),ids=new Set();
 for(const r of m.assets){
  if(!r||!expected.has(r.name)||refs.has(r.name)||typeof r.id!=="string"||!r.id||ids.has(r.id)||!Number.isSafeInteger(r.size)||r.size<=0||!/^[a-f0-9]{32}$/i.test(r.md5Checksum||"")||expected.get(r.name)!==null&&expected.get(r.name)!==r.size)throw Error("Invalid cloud recovery asset");
  refs.set(r.name,r);ids.add(r.id);
 }
 return refs;
}
const stateSignature=m=>JSON.stringify([m.sectioned.appDataSections,m.sectioned.photoFiles,m.sectioned.galleryFiles]);
export async function writeCloudRecovery({request,listFiles,listSnapshots,createFolder,upload,rootId,deviceId,manifest,photoItems,readPhoto,guard=()=>{},progress=()=>{}}){
 if(!deviceOK(deviceId))throw Error("Invalid backup device identity");
 const plan=await planBackupSections({...manifest,incrementalRecovery:{version:2,assetFolder:"incremental-assets/photos"}},backupIdentity);
 const desired=[...plan.records.map(({ref,record})=>({name:ref.name,size:ref.size,read:async()=>record})),...photoItems.map(item=>({name:leaf(item.name),size:item.size,read:()=>readPhoto(item)}))];
 if(new Set(desired.map(x=>x.name)).size!==desired.length)throw Error("Duplicate recovery asset");
 const poolName=prefix+deviceId;
 const pools=await listFiles(children(rootId)+" and mimeType='"+FOLDER+"' and name='"+quote(poolName)+"'");
 if(pools.length>1)throw Error("Duplicate backup asset folders; no data changed");
 guard();const pool=pools[0]||await createFolder(poolName,rootId,{backupDeviceId:deviceId,backupKind:"assets-v2"});
 if(!pool?.id)throw Error("Missing cloud backup pool");
 const old=(await listSnapshots()).filter(s=>s.parents?.includes(rootId)&&s.appProperties?.backupDeviceId===deviceId&&s.appProperties?.backupKind===KIND).sort(newestBackupFirst);
 const files=await listFiles(children(pool.id)),byName=new Map(),byId=new Map();
 for(const file of files){if(!byName.has(file.name))byName.set(file.name,[]);byName.get(file.name).push(file);byId.set(file.id,file);}
 const prior=[];
 for(const snapshot of old){
  try{const m=await media(request,snapshot.manifestId);const refs=cloudRecoveryRefs(m,snapshot.id);if(m.backupDeviceId===deviceId&&m.assetFolderId===pool.id&&[...refs.values()].every(r=>matching(byId.get(r.id),r)))prior.push({snapshot,m,refs});}catch{/* incomplete or unreadable copies remain protected */}
 }
 const known=new Map(prior.flatMap(p=>[...p.refs]));
 const assets=[];let saved=0,reused=0;
 for(const item of desired){
  guard();const cached=known.get(item.name);
  if(cached&&cached.size===item.size&&matching(byId.get(cached.id),cached)){assets.push(cached);reused++;}
  else{
   const candidates=byName.get(item.name)||[];
   if(candidates.length>1)throw Error("Duplicate cloud asset: "+item.name);
   let file=candidates[0];
   if(!file){
    const value=await verifyRecord(await item.read(),item.name,item.size);
    const uploaded=await upload(item.name,pool.id,value);guard();
    if(!uploaded?.id)throw Error("Cloud asset upload not confirmed");
    file=await metadata(request,uploaded.id);saved++;
   }else reused++;
   if(!file||file.name!==item.name||!file.parents?.includes(pool.id)&&!byId.has(file.id)||Number(file.size)!==item.size||!/^[a-f0-9]{32}$/i.test(file.md5Checksum||"")||file.trashed)throw Error("Cloud asset metadata mismatch");
   await verifyRecord(await media(request,file.id),item.name,item.size);
   assets.push({name:item.name,id:file.id,size:item.size,md5Checksum:file.md5Checksum});byId.set(file.id,file);
  }
  progress(assets.length,desired.length,saved,reused);
 }
 const candidate={format:TYPE,version:2,backupDeviceId:deviceId,assetFolderId:pool.id,exportedAt:manifest.exportedAt,sourceDevice:manifest.sourceDevice,sectioned:plan.manifest,assets};
 const latest=prior[0];
 if(latest&&stateSignature(latest.m)===stateSignature(candidate)&&latest.m.assets.every(r=>matching(byId.get(r.id),r)))return {unchanged:true,saved,reused,recoveryAt:latest.m.exportedAt};
 const stamp=manifest.exportedAt.replace(/[:.]/g,"-");
 guard();const folder=await createFolder("snapshot-"+stamp+"-full-v2-"+deviceId,rootId,{backupDeviceId:deviceId,backupKind:KIND,sourceDevice:manifest.sourceDevice||"Unknown device",exportedAt:manifest.exportedAt});
 const m={...candidate,snapshotFolderId:folder.id};cloudRecoveryRefs(m,folder.id);
 guard();const uploaded=await upload("manifest.json",folder.id,m);
 const verified=await media(request,uploaded.id);if((await backupIdentity(verified)).hash!==(await backupIdentity(m)).hash)throw Error("Cloud recovery manifest could not be verified");
 guard();
 // Only retire verified managed manifests for this installation. Keep the new
 // copy and one previous verified copy, and never remove shared assets here.
 // Trashing is reversible; legacy, partial, imported and sync files are untouched.
 const warnings=[];
 for(const entry of prior.slice(1)){
  try{guard();const meta=await request(API+encodeURIComponent(entry.snapshot.id)+"?fields=id,name,parents,trashed,appProperties");
   if(meta.id!==entry.snapshot.id||meta.trashed||!meta.parents?.includes(rootId)||meta.appProperties?.backupDeviceId!==deviceId||meta.appProperties?.backupKind!==KIND)throw Error("Cloud recovery ownership changed");
   await request(API+encodeURIComponent(meta.id),{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({trashed:true})});
  }catch(e){warnings.push(e.message||String(e));}
 }
 return {unchanged:false,saved,reused,recoveryAt:m.exportedAt,warnings};
}
export async function downloadCloudRecovery({request,listFiles,snapshot,manifest,write,progress=()=>{}}){
 const refs=cloudRecoveryRefs(manifest,snapshot.id);
 const meta=await metadata(request,manifest.assetFolderId);
 if(meta.name!==prefix+manifest.backupDeviceId||meta.trashed||!snapshot.parents?.some(parent=>meta.parents?.includes(parent)))throw Error("Cloud backup pool identity changed");
 const files=await listFiles(children(manifest.assetFolderId)),byId=new Map(files.map(f=>[f.id,f]));
 if([...refs.values()].some(r=>!matching(byId.get(r.id),r)))throw Error("Cloud backup has missing or changed assets");
 const read=async name=>{const r=refs.get(name);if(!r)throw Error("Missing recovery asset");return verifyRecord(await media(request,r.id),r.name,r.size);};
 const hydrated=await hydrateBackupSections(manifest.sectioned,read,backupIdentity);
 const {incrementalRecovery,...standalone}=hydrated;
 const photoFiles=[],galleryFiles=[],total=hydrated.photoFiles.length+hydrated.galleryFiles.length;
 await write("manifest.json.partial",{format:TYPE,status:"downloading"});
 let done=0;
 for(const [kind,names,target] of [["profile",hydrated.photoFiles,photoFiles],["gallery",hydrated.galleryFiles,galleryFiles]]){
  for(const name of names){const record=await read(leaf(name));if(!record?.dataUrl||typeof record.dataUrl!=="string")throw Error("Invalid recovery photo");
   const path="photos/"+kind+"-"+String(target.length+1).padStart(5,"0")+"-"+String(kind==="profile"?record.nodeId:record.key).replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,80)+".json";
   await write(path,record);target.push(path);progress(++done,total);
  }
 }
 const result={...standalone,photoFiles,galleryFiles};await write("manifest.json",result);
 return {manifest:result,count:done};
}
