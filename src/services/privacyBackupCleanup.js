import {backupFolder} from "./backupLabels.js";
import {backupIdentity} from "./incrementalLocalBackup.js";
import {SECTION_FORMAT,sectionFolder} from "./backupSections.js";
import {writeVerifiedJson} from "./localBackupPackage.js";
import {REDACTION_KEY,NOTES_KEY} from "./journalRedaction.js";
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
export async function cleanupPrivacyBackups(fs,{storage=globalThis.localStorage,customFolder,onProgress=()=>{}}={}){
 const ledger=JSON.parse(storage.getItem(REDACTION_KEY)||"{}"),ids=new Set(Object.keys(ledger));
 const report={rewritten:0,sectionsRemoved:0,errors:[],rootsChecked:0};if(!ids.size)return report;
 const roots=[...new Set(["FriendshipTree Backups",backupFolder(customFolder),"FriendshipTree Downloads"])].map(path=>({directory:"DOCUMENTS",path}));roots.push({directory:"CACHE",path:""});
 for(const {directory,path:folder} of roots){
  let entries;try{entries=await list(fs,directory,folder);}catch(e){report.errors.push("Could not inspect "+(folder||"app cache"));continue;}
  report.rootsChecked++;const prefix=folder?folder+"/":"",dirs=entries.filter(f=>safeName(nameOf(f))&&(typeof f==="string"||f.type==="directory")&&/^(friendshiptree-(auto|export)-|snapshot-)/.test(nameOf(f)));
  const refs=new Set(),stale=new Set();let rootOK=true;
  for(const d of dirs){const root=prefix+nameOf(d);onProgress(report.rewritten);
   try{
    const names=new Set((await list(fs,directory,root)).map(nameOf));if(!names.has("manifest.json")||names.has("manifest.json.partial"))throw Error("Incomplete package");
    const manifest=await read(fs,directory,root+"/manifest.json");
    if(manifest.format===SECTION_FORMAT){
      const index=await read(fs,directory,root+"/backup.incremental.json");if(index.version!==2||!Array.isArray(manifest.appDataSections)||JSON.stringify(index.sections)!==JSON.stringify(manifest.appDataSections))throw Error("Section index mismatch");
      const old=manifest.appDataSections.find(x=>x.kind==="storage"&&x.key===NOTES_KEY);
      for(const ref of manifest.appDataSections){if(!/^app-[a-f0-9]{64}\.json$/.test(ref.name))throw Error("Invalid section reference");refs.add(ref.name);}
      if(!old)continue;const base=sectionFolder(folder)+"/",record=await read(fs,directory,base+old.name),identity=await backupIdentity(record);
      if(record.kind!=="storage"||record.key!==NOTES_KEY||old.name!=="app-"+identity.hash+".json"||identity.size!==old.size)throw Error("Journal section verification failed");
      const safe=removeHistoricalJournalCopies(record.value,ids);if(safe===record.value)continue;
      const next={...record,value:safe},id=await backupIdentity(next),name="app-"+id.hash+".json",ref={...old,name,size:id.size};
      await writeVerifiedJson(fs,{directory,path:base+name,value:next});await writeVerifiedJson(fs,{directory,path:base+name+".ok",value:{version:1,size:id.size}});
      const verified=await backupIdentity(await read(fs,directory,base+name));if(verified.hash!==id.hash)throw Error("New section verification failed");
      const updated={...manifest,appDataSections:manifest.appDataSections.map(x=>x===old?ref:x)},manifestSize=(await backupIdentity(updated)).size;
      // Mark the package incomplete while its two files are updated; never expose mismatched references.
      await writeVerifiedJson(fs,{directory,path:root+"/manifest.json.partial",value:{status:"privacy-cleanup"}});
      await rewrite(fs,directory,root+"/manifest.json",updated);
      await rewrite(fs,directory,root+"/backup.incremental.json",{...index,sections:updated.appDataSections,manifestSize,stateHash:(await backupIdentity(updated)).hash});
      await fs.deleteFile({directory,path:root+"/manifest.json.partial"});
      stale.add(old.name);refs.add(name);report.rewritten++;
    }else if(manifest.localStorageData&&typeof manifest.localStorageData[NOTES_KEY]==="string"){
      const raw=manifest.localStorageData[NOTES_KEY],safe=removeHistoricalJournalCopies(raw,ids);if(raw===safe)continue;
      const updated={...manifest,localStorageData:{...manifest.localStorageData,[NOTES_KEY]:safe}};
      if(names.has("backup.incremental.json")){
        const index=await read(fs,directory,root+"/backup.incremental.json");if(index.version!==1)throw Error("Unsupported recovery index");
        await writeVerifiedJson(fs,{directory,path:root+"/manifest.json.partial",value:{status:"privacy-cleanup"}});
        const manifestSize=await rewrite(fs,directory,root+"/manifest.json",updated);await rewrite(fs,directory,root+"/backup.incremental.json",{...index,manifestSize,stateHash:(await backupIdentity(updated)).hash});await fs.deleteFile({directory,path:root+"/manifest.json.partial"});
      }else await rewrite(fs,directory,root+"/manifest.json",updated);
      report.rewritten++;
    }
   }catch(e){rootOK=false;report.errors.push(root+": "+(e.message||"Cleanup failed"));}
  }
  // Re-scan every package reference before removing old content-addressed sections.
  if(directory==="DOCUMENTS"&&rootOK){
   const finalRefs=new Set();try{
    for(const d of dirs){const m=await read(fs,directory,prefix+nameOf(d)+"/manifest.json");for(const ref of m.appDataSections||[])finalRefs.add(ref.name);}
    let sections=[];try{sections=await list(fs,directory,sectionFolder(folder));}catch{if(stale.size)throw Error("Could not inspect historical record sections");}
    for(const f of sections){const name=nameOf(f);if(!/^app-[a-f0-9]{64}\.json$/.test(name)||finalRefs.has(name))continue;
     const path=sectionFolder(folder)+"/"+name,record=await read(fs,directory,path);if(record.kind!=="storage"||record.key!==NOTES_KEY||removeHistoricalJournalCopies(record.value,ids)===record.value)continue;
     if("app-"+(await backupIdentity(record)).hash+".json"!==name)throw Error("Historical section identity mismatch");
     await fs.deleteFile({directory,path});if(sections.some(x=>nameOf(x)===name+".ok"))await fs.deleteFile({directory,path:path+".ok"});report.sectionsRemoved++;
    }
   }catch(e){report.errors.push(folder+": "+e.message);}
  }
 }
 return report;
}
