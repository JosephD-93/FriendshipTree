import {backupFolder} from "./backupLabels.js";
import {backupIdentity} from "./incrementalLocalBackup.js";
import {SECTION_FORMAT,sectionFolder} from "./backupSections.js";
import {writeVerifiedJson} from "./localBackupPackage.js";
import {REDACTION_KEY,NOTES_KEY} from "./journalRedaction.js";
import {readRecordRedactions,PRIVACY_RECORD_KEYS} from "./privacyRecordRedaction.js";
import {readPhotoRedactions} from "./privacyPhotoRedaction.js";
export const PRIVACY_CLEANUP_EVENT="ft-privacy-cleanup-request";
export function removeHistoricalJournalCopies(raw,ids){if(typeof raw!=="string")return raw;const value=JSON.parse(raw);let changed=false;for(const data of Object.values(value)){if(!Array.isArray(data?.journal))continue;const next=data.journal.filter(r=>!ids.has(String(r.id)));if(next.length!==data.journal.length){data.journal=next;changed=true;}}return changed?JSON.stringify(value):raw;}
const nameOf=f=>typeof f==="string"?f:f.name;
const safeName=n=>typeof n==="string"&&n.length<=200&&![".",".."].includes(n)&&!/[\\/\x00-\x1f]/.test(n);
const read=async(fs,directory,path)=>JSON.parse((await fs.readFile({directory,path,encoding:"utf8"})).data);
const list=async(fs,directory,path)=>(await fs.readdir({directory,path})).files||[];
async function rewrite(fs,directory,path,value){
 const stage=path+".privacy-new",expected=await backupIdentity(value);
 await writeVerifiedJson(fs,{directory,path:stage,value});
 const check=await backupIdentity(await read(fs,directory,stage));if(check.hash!==expected.hash)throw Error("Staged backup verification failed.");
 // Do not delete the source if the platform cannot replace it by rename.
 await fs.rename({directory,toDirectory:directory,from:stage,to:path});
 const final=await backupIdentity(await read(fs,directory,path));if(final.hash!==expected.hash)throw Error("Rewritten backup verification failed.");
 return expected.size;
}
async function finishPackage(fs,directory,root,target){const marker=root+"/manifest.json.partial";if(target.status!=="privacy-cleanup"||!target.manifest||!target.index||target.index.manifestSize!==(await backupIdentity(target.manifest)).size)throw Error("Invalid pending privacy rewrite");for(const [file,value] of [["manifest.json",target.manifest],["backup.incremental.json",target.index]]){const path=root+"/"+file,current=await read(fs,directory,path);if((await backupIdentity(current)).hash!==(await backupIdentity(value)).hash)await rewrite(fs,directory,path,value);}await fs.deleteFile({directory,path:marker});}
const galleryFile=n=>typeof n==="string"&&/^photos\/gallery-[a-zA-Z0-9._-]+\.json$/.test(n)&&!n.includes("..");
export function redactPhotoManifest(manifest,index,remove){const galleryFiles=(manifest.galleryFiles||[]).filter(n=>!remove.has(n));const updated={...manifest,galleryFiles,counts:{...manifest.counts,galleryPhotos:galleryFiles.length}};return {manifest:updated,index:index?{...index,items:index.items.filter(x=>!remove.has(x.name))}:null};}
async function cleanPhotoCopies(fs,directory,folder,dirs,photoIds,report){
 const prefix=folder?folder+"/":"",pool=prefix+"incremental-assets/photos/",finalRefs=new Set();let safePool=true;
 const isPrivate=record=>record&&typeof record.key==="string"&&Object.hasOwn(photoIds,record.key);
 for(const d of dirs){const root=prefix+nameOf(d);try{
  const files=new Set((await list(fs,directory,root)).map(nameOf));if(!files.has("manifest.json")||files.has("manifest.json.partial"))throw Error("Incomplete photo backup");const manifest=await read(fs,directory,root+"/manifest.json");
  const incremental=!!manifest.incrementalRecovery;if(incremental&&(!files.has("backup.incremental.json")||manifest.incrementalRecovery.assetFolder!=="incremental-assets/photos"))throw Error("Invalid photo index");const index=incremental?await read(fs,directory,root+"/backup.incremental.json"):null;
  const remove=new Set();for(const name of manifest.galleryFiles||[]){if(!galleryFile(name))throw Error("Invalid gallery reference");const path=incremental?pool+name.split("/").at(-1):root+"/"+name,record=await read(fs,directory,path);if(incremental&&name!=="photos/gallery-"+(await backupIdentity(record)).hash+".json")throw Error("Photo reference verification failed");if(isPrivate(record))remove.add(name);}
  if(remove.size){const target=redactPhotoManifest(manifest,index,remove);if(incremental){const identity=await backupIdentity(target.manifest),pending={status:"privacy-cleanup",manifest:target.manifest,index:{...target.index,manifestSize:identity.size,stateHash:identity.hash}};await writeVerifiedJson(fs,{directory,path:root+"/manifest.json.partial",value:pending});await finishPackage(fs,directory,root,pending);}else await rewrite(fs,directory,root+"/manifest.json",target.manifest);report.photoPackages++;}
  if(incremental){for(const name of manifest.galleryFiles||[])if(!remove.has(name))finalRefs.add(name.split("/").at(-1));}
  else if(files.has("photos")){for(const file of await list(fs,directory,root+"/photos")){const name=nameOf(file);if(!galleryFile("photos/"+name))continue;const path=root+"/photos/"+name,record=await read(fs,directory,path);if(isPrivate(record)){await fs.deleteFile({directory,path});report.photosRemoved++;}}}
 }catch(e){safePool=false;report.errors.push(root+": "+(e.message||"Photo cleanup failed"));}}
 if(directory==="DOCUMENTS"&&safePool){let entries;try{entries=await list(fs,directory,pool.slice(0,-1));}catch{return;}for(const file of entries){const name=nameOf(file);if(!/^gallery-[a-f0-9]{64}\.json$/.test(name)||finalRefs.has(name))continue;try{const path=pool+name,record=await read(fs,directory,path);if(!isPrivate(record))continue;if(name!=="gallery-"+(await backupIdentity(record)).hash+".json")throw Error("Historical photo identity mismatch");await fs.deleteFile({directory,path});if(entries.some(x=>nameOf(x)===name+".ok"))await fs.deleteFile({directory,path:path+".ok"});report.photosRemoved++;}catch(e){report.errors.push(folder+": "+e.message);}}}
}
export async function cleanupPrivacyBackups(fs,{storage=globalThis.localStorage,customFolder,onProgress=()=>{}}={}){
 const ledger=JSON.parse(storage.getItem(REDACTION_KEY)||"{}"),ids=new Set(Object.keys(ledger));
 const recordIds=readRecordRedactions(storage),keys=[NOTES_KEY,...PRIVACY_RECORD_KEYS];const redact=(key,raw)=>{if(key===NOTES_KEY)return removeHistoricalJournalCopies(raw,ids);if(!PRIVACY_RECORD_KEYS.includes(key)||typeof raw!=="string")return raw;const rows=JSON.parse(raw),next=rows.filter(row=>!Object.hasOwn(recordIds[key]||{},String(row.id)));return rows.length===next.length?raw:JSON.stringify(next);};
 const photoIds=readPhotoRedactions(storage),report={rewritten:0,sectionsRemoved:0,photoPackages:0,photosRemoved:0,errors:[],rootsChecked:0};if(!ids.size&&!Object.values(recordIds).some(x=>Object.keys(x).length)&&!Object.keys(photoIds).length)return report;
 const roots=[...new Set(["FriendshipTree Backups",backupFolder(customFolder),"FriendshipTree Downloads"])].map(path=>({directory:"DOCUMENTS",path}));roots.push({directory:"CACHE",path:""});
 for(const {directory,path:folder} of roots){
  let entries;try{entries=await list(fs,directory,folder);}catch(e){report.errors.push("Could not inspect "+(folder||"app cache"));continue;}
  report.rootsChecked++;const prefix=folder?folder+"/":"",dirs=entries.filter(f=>safeName(nameOf(f))&&(typeof f==="string"||f.type==="directory")&&/^(friendshiptree-(auto|export)-|snapshot-)/.test(nameOf(f)));
  const refs=new Set(),stale=new Set();let rootOK=true;
  for(const d of dirs){const root=prefix+nameOf(d);onProgress(report.rewritten);
   try{
    const names=new Set((await list(fs,directory,root)).map(nameOf));if(!names.has("manifest.json"))throw Error("Incomplete package");if(names.has("manifest.json.partial")){const pending=await read(fs,directory,root+"/manifest.json.partial");if(pending.status!=="privacy-cleanup")throw Error("Incomplete package");await finishPackage(fs,directory,root,pending);report.rewritten++;}
    const manifest=await read(fs,directory,root+"/manifest.json");
    if(manifest.format===SECTION_FORMAT){
      const index=await read(fs,directory,root+"/backup.incremental.json");if(index.version!==2||!Array.isArray(manifest.appDataSections)||JSON.stringify(index.sections)!==JSON.stringify(manifest.appDataSections))throw Error("Section index mismatch");
      const replacements=new Map(),base=sectionFolder(folder)+"/";
      for(const old of manifest.appDataSections){if(!/^app-[a-f0-9]{64}\.json$/.test(old.name))throw Error("Invalid section reference");refs.add(old.name);if(old.kind!=="storage"||!keys.includes(old.key))continue;
       const record=await read(fs,directory,base+old.name),identity=await backupIdentity(record);
       if(record.kind!=="storage"||record.key!==old.key||old.name!=="app-"+identity.hash+".json"||identity.size!==old.size)throw Error("Record section verification failed");
       const safe=redact(old.key,record.value);if(safe===record.value)continue;
       const next={...record,value:safe},id=await backupIdentity(next),name="app-"+id.hash+".json",ref={...old,name,size:id.size};
       await writeVerifiedJson(fs,{directory,path:base+name,value:next});await writeVerifiedJson(fs,{directory,path:base+name+".ok",value:{version:1,size:id.size}});
       const verified=await backupIdentity(await read(fs,directory,base+name));if(verified.hash!==id.hash)throw Error("New section verification failed");
       replacements.set(old.name,ref);
      }
      if(!replacements.size)continue;
      const updated={...manifest,appDataSections:manifest.appDataSections.map(x=>replacements.get(x.name)||x)},manifestSize=(await backupIdentity(updated)).size;
      // Mark the package incomplete while its two files are updated; never expose mismatched references.
      const target={status:"privacy-cleanup",manifest:updated,index:{...index,sections:updated.appDataSections,manifestSize,stateHash:(await backupIdentity(updated)).hash}};
      await writeVerifiedJson(fs,{directory,path:root+"/manifest.json.partial",value:target});await finishPackage(fs,directory,root,target);
      for(const [old,ref] of replacements){stale.add(old);refs.add(ref.name);}report.rewritten++;
    }else if(manifest.localStorageData){
      const localStorageData={...manifest.localStorageData};let changed=false;for(const key of keys){const raw=localStorageData[key],safe=redact(key,raw);if(raw!==safe){localStorageData[key]=safe;changed=true;}}if(!changed)continue;
      const updated={...manifest,localStorageData};
      if(names.has("backup.incremental.json")){
        const index=await read(fs,directory,root+"/backup.incremental.json");if(index.version!==1)throw Error("Unsupported recovery index");
        const identity=await backupIdentity(updated),target={status:"privacy-cleanup",manifest:updated,index:{...index,manifestSize:identity.size,stateHash:identity.hash}};await writeVerifiedJson(fs,{directory,path:root+"/manifest.json.partial",value:target});await finishPackage(fs,directory,root,target);
      }else await rewrite(fs,directory,root+"/manifest.json",updated);
      report.rewritten++;
    }
   }catch(e){rootOK=false;report.errors.push(root+": "+(e.message||"Cleanup failed"));}
  }
  if(Object.keys(photoIds).length)await cleanPhotoCopies(fs,directory,folder,dirs,photoIds,report);
  // Re-scan every package reference before removing old content-addressed sections.
  if(directory==="DOCUMENTS"&&rootOK){
   const finalRefs=new Set();try{
    for(const d of dirs){const m=await read(fs,directory,prefix+nameOf(d)+"/manifest.json");for(const ref of m.appDataSections||[])finalRefs.add(ref.name);}
    let sections=[];try{sections=await list(fs,directory,sectionFolder(folder));}catch{if(stale.size)throw Error("Could not inspect historical record sections");}
    for(const f of sections){const name=nameOf(f);if(!/^app-[a-f0-9]{64}\.json$/.test(name)||finalRefs.has(name))continue;
     const path=sectionFolder(folder)+"/"+name,record=await read(fs,directory,path);if(record.kind!=="storage"||!keys.includes(record.key)||redact(record.key,record.value)===record.value)continue;
     if("app-"+(await backupIdentity(record)).hash+".json"!==name)throw Error("Historical section identity mismatch");
     await fs.deleteFile({directory,path});if(sections.some(x=>nameOf(x)===name+".ok"))await fs.deleteFile({directory,path:path+".ok"});report.sectionsRemoved++;
    }
   }catch(e){report.errors.push(folder+": "+e.message);}
  }
 }
 return report;
}
