import test from "node:test";
import assert from "node:assert/strict";
import {writeIncrementalBackup,inspectIncrementalPoint,rotateIncrementalPoints,backupIdentity} from "./incrementalLocalBackup.js";
function fakeFs(){
  const files=new Map(),writes=[];
  return {files,writes,async writeFile({path,data}){files.set(path,data);writes.push(path)},async appendFile({path,data}){files.set(path,files.get(path)+data)},async stat({path}){if(!files.has(path))throw Error("missing");return {size:Buffer.byteLength(files.get(path))}},async readFile({path}){if(!files.has(path))throw Error("missing");return {data:files.get(path)}},async deleteFile({path}){files.delete(path)},async readdir({path}){const entries=new Map();for(const [key,value] of files){if(!key.startsWith(path+"/"))continue;const suffix=key.slice(path.length+1),name=suffix.split("/")[0];entries.set(name,suffix.includes("/")?{name}:{name,size:Buffer.byteLength(value)})}return {files:[...entries.values()]}},async rmdir({path}){for(const key of files.keys())if(key.startsWith(path+"/"))files.delete(key)}};
}
const dbFor=groups=>({transaction(store){const tx={objectStore(){return {getAllKeys(){return req(Object.keys(groups[store]))},get(key){return req(groups[store][key])}}}};function req(result){queueMicrotask(()=>tx.oncomplete());return {result}}return tx}});
const photo=(key,dataUrl)=>({key,dataUrl});
const setup=()=>{
 const fs=fakeFs(),groups={photos:{},gallery:{a:photo("a","AAAA"),b:photo("b","BBBB")}},db=dbFor(groups);
 const run=(id,data={},onProgress)=>writeIncrementalBackup({fs,db,directory:"DOCUMENTS",folder:"backups",rootPath:"backups/friendshiptree-auto-"+id,manifest:{format:"FriendshipTreeBackupPackage",version:5,exportedAt:id,localStorageData:data},onProgress});
 return {fs,groups,run};
};
test("unchanged data writes nothing; operational backup timestamps do not create points",async()=>{
 const {fs,run}=setup();assert.equal((await run("1")).saved,2);
 const n=fs.writes.length;const next=await run("2",{ft_last_backup_at:"new"});
 assert.equal(next.unchanged,true);assert.equal(next.saved,0);assert.equal(fs.writes.length,n);
});
test("one edited photo writes only one file and retains prior version; app edits reuse photos",async()=>{
 const {fs,groups,run}=setup();const first=await run("1");groups.gallery.a=photo("a","changed");
 const second=await run("2");assert.equal(second.saved,1);assert.equal(second.reused,1);
 assert.notEqual(first.manifest.galleryFiles[0],second.manifest.galleryFiles[0]);
 const third=await run("3",{ft_tasks:"changed"});assert.equal(third.saved,0);assert.equal(third.unchanged,false);
 assert.equal((await inspectIncrementalPoint(fs,{directory:"DOCUMENTS",folder:"backups",name:"friendshiptree-auto-1"})).complete,true);
 await rotateIncrementalPoints(fs,{directory:"DOCUMENTS",folder:"backups"});
 assert.equal(fs.files.has("backups/friendshiptree-auto-1/manifest.json"),false);
 assert.equal(fs.files.has("backups/friendshiptree-auto-2/manifest.json"),true);
});
test("interruption reuses files already committed and retains old backup",async()=>{
 const {fs,run}=setup();const write=fs.writeFile;fs.writeFile=async args=>{if(args.path.endsWith("/manifest.json"))throw Error("interrupted");return write(args)};
 await assert.rejects(run("1"),/interrupted/);
 fs.writeFile=write;
 const next=await run("2");assert.equal(next.saved,0);assert.equal(next.reused,2);
 assert.equal(fs.files.has("backups/friendshiptree-auto-1/manifest.json.partial"),true);
});
test("missing shared asset cannot make a recovery point valid and is rewritten",async()=>{
 const {fs,run}=setup();const first=await run("1");
 const name=first.manifest.galleryFiles[0].split("/").at(-1);fs.files.delete("backups/incremental-assets/photos/"+name);
 assert.equal((await inspectIncrementalPoint(fs,{directory:"DOCUMENTS",folder:"backups",name:"friendshiptree-auto-1"})).complete,false);
 assert.equal((await run("2")).saved,1);
});
test("identity includes photo metadata and unicode",async()=>{
 assert.notEqual((await backupIdentity({dataUrl:"😀",label:"a"})).hash,(await backupIdentity({dataUrl:"😀",label:"b"})).hash);
});

import {photoWriteTransaction,putPhotoRecord,deletePhotoRecord,clearPhotoStore} from "./photoDatabase.js";
function indexedDbFor(initial){
 const tables={photos:new Map(Object.entries(initial.photos)),gallery:new Map(Object.entries(initial.gallery)),backupPhotoIndex:new Map()};
 const reads=[];
 const encode=(store,key)=>store==="backupPhotoIndex"?JSON.stringify(key):key;
 const db={reads,tables,objectStoreNames:{contains:name=>Object.hasOwn(tables,name)},transaction(names){
   names=Array.isArray(names)?names:[names];
   let pending=0;
   const tx={objectStoreNames:{contains:name=>names.includes(name)},objectStore(store){
     assert.ok(names.includes(store),store+" must be in transaction");
     const table=tables[store];
     return {
       getAllKeys:()=>req(()=>[...table.keys()].sort()),
       getAll:()=>req(()=>structuredClone([...table.values()])),
       get:key=>req(()=>{if(store!=="backupPhotoIndex")reads.push([store,key]);return structuredClone(table.get(encode(store,key)));}),
       put:value=>req(()=>table.set(encode(store,store==="backupPhotoIndex"?[value.store,value.key]:store==="photos"?value.nodeId:value.key),structuredClone(value))),
       delete:key=>req(()=>table.delete(encode(store,key))),
       clear:()=>req(()=>table.clear())
     };
   }};
   function req(work){const r={};pending++;queueMicrotask(()=>{r.result=work();r.onsuccess?.();if(--pending===0)queueMicrotask(()=>{if(pending===0)tx.oncomplete?.();});});return r;}
   return tx;
 }};
 return db;
}
const finished=tx=>new Promise(resolve=>{tx.oncomplete=resolve;});
function indexedSetup(){
 const fs=fakeFs(),db=indexedDbFor({photos:{},gallery:{a:photo("a","AAAA"),b:photo("b","BBBB")}});
 const run=(id,onProgress)=>writeIncrementalBackup({fs,db,directory:"DOCUMENTS",folder:"backups",rootPath:"backups/friendshiptree-auto-"+id,manifest:{format:"FriendshipTreeBackupPackage",version:5,exportedAt:id},onProgress});
 return {fs,db,run};
}
test("persistent journal skips original reads and invalidates only the edited photo",async()=>{
 const {db,run}=indexedSetup();
 await run("1");db.reads.length=0;
 const same=await run("2");assert.equal(same.unchanged,true);assert.deepEqual(db.reads,[]);
 const tx=photoWriteTransaction(db,"gallery");putPhotoRecord(tx,"gallery",photo("a","edited"));await finished(tx);
 const changed=await run("3");assert.equal(changed.saved,1);assert.equal(changed.reused,1);assert.ok(db.reads.length>0);assert.ok(db.reads.every(([,key])=>key==="a"));
 db.reads.length=0;assert.equal((await run("4")).unchanged,true);assert.equal(db.reads.length,0);
});
test("deletions and clear invalidate journal and exclude removed records",async()=>{
 const {db,run}=indexedSetup();await run("1");
 let tx=photoWriteTransaction(db,"gallery");deletePhotoRecord(tx,"gallery","a");await finished(tx);
 db.reads.length=0;const removed=await run("2");assert.equal(removed.reused,1);assert.equal(removed.manifest.galleryFiles.length,1);assert.equal(db.reads.length,0);
 tx=photoWriteTransaction(db,"gallery");clearPhotoStore(tx,"gallery");await finished(tx);
 assert.equal((await run("3")).manifest.galleryFiles.length,0);
});
test("journal never skips a missing recovery asset",async()=>{
 const {db,fs,run}=indexedSetup();const first=await run("1");
 fs.files.delete("backups/incremental-assets/photos/"+first.manifest.galleryFiles[0].split("/").at(-1));
 db.reads.length=0;const repaired=await run("2");assert.equal(repaired.saved,1);assert.ok(db.reads.length>0);assert.ok(db.reads.every(([,key])=>key==="a"));
});
test("mutation during backup cannot acknowledge a stale journal",async()=>{
 const {db,run}=indexedSetup();await run("1");
 let mutation=null;
 await assert.rejects(run("2",({stage})=>{
   if(stage==="Checking app data"&&!mutation){
     const tx=photoWriteTransaction(db,"gallery");putPhotoRecord(tx,"gallery",photo("a","concurrent"));mutation=finished(tx);
   }
 }),/Photos changed during backup/);
 await mutation;
 assert.equal((await run("3")).saved,1);
});
test("expired identity cache rechecks originals while still reusing files",async()=>{
 const {db,run}=indexedSetup();await run("1");
 for(const entry of db.tables.backupPhotoIndex.values())if(entry.store==="gallery")entry.checkedAt=Date.now()-8*86400000;
 db.reads.length=0;assert.equal((await run("2")).unchanged,true);assert.equal(db.reads.length,2);
});

test("save metadata timestamps alone do not trigger a recovery write",async()=>{
 const {fs,run}=setup();await run("1",{ft_save_meta:'{"savedAt":"1"}'});const n=fs.writes.length;
 assert.equal((await run("2",{ft_save_meta:'{"savedAt":"2"}'})).unchanged,true);assert.equal(fs.writes.length,n);
});
test("manifest byte progress matches verified UTF-8 bytes and preserves full payload",async()=>{
 const {fs,run}=setup(),updates=[];
 const result=await run("1",{ft_tasks:"😀".repeat(300000)},p=>{if(p.stage==="Finalising app data"&&Number.isFinite(p.total))updates.push(p)});
 const path=result.rootPath+"/manifest.json";
 assert.equal(updates[0].done,0);assert.equal(updates.at(-1).done,Buffer.byteLength(fs.files.get(path)));assert.equal(updates.at(-1).done,updates.at(-1).total);
 assert.deepEqual(JSON.parse(fs.files.get(path)),result.manifest);
});

import {readLocalManifest,readLocalPhotos} from "./selectiveRestore.js";
import {markBackupMutation,readBackupMutations,acknowledgeBackupMutations} from "./backupMutationJournal.js";
function sectionSetup(){
 const fs=fakeFs(),db=dbFor({photos:{a:{nodeId:"a",dataUrl:"data:image/png;base64,AAE="}},gallery:{}});
 const run=(id,data,sectioned=true)=>writeIncrementalBackup({fs,db,directory:"DOCUMENTS",folder:"backups",rootPath:"backups/friendshiptree-auto-"+id,manifest:{format:"FriendshipTreeBackupPackage",version:5,exportedAt:id,localStorageData:data,nodes:[{id:"me"},{id:"a"}],links:[],dimensions:{}},sectioned});
 return {fs,run};
}
test("sectioned recovery reuses unchanged sections and hydrates exact prior versions",async()=>{
 const {fs,run}=sectionSetup(),data={ft_cal_events:"[]",ft_planner_notes:"{}"};
 const first=await run("1",data);
 assert.equal(first.sectionsSaved,5);
 const n=fs.writes.length;
 const same=await run("2",data);assert.equal(same.unchanged,true);assert.equal(same.sectionsSaved,0);assert.equal(fs.writes.length,n);
 const next=await run("3",{...data,ft_cal_events:'[{"id":"new"}]'});
 assert.equal(next.sectionsSaved,1);assert.equal(next.sectionsReused,4);assert.equal(next.saved,0);
 const a=await readLocalManifest(fs,first.rootPath),b=await readLocalManifest(fs,next.rootPath);
 assert.deepEqual(a.localStorageData,data);assert.equal(b.localStorageData.ft_cal_events,'[{"id":"new"}]');
 assert.deepEqual(a.nodes,[{id:"me"},{id:"a"}]);
 const photos=await readLocalPhotos(fs,next.rootPath,b,["me","a"]);
 assert.equal(photos.length,1);assert.equal(photos[0].record.nodeId,"a");
});
test("missing app section makes recovery incomplete and next backup repairs it",async()=>{
 const {fs,run}=sectionSetup();const first=await run("1",{ft_cal_events:"[]"});
 const raw=JSON.parse(fs.files.get(first.rootPath+"/manifest.json")),ref=raw.appDataSections.find(r=>r.key==="ft_cal_events");
 fs.files.delete("backups/incremental-assets/records/"+ref.name);
 assert.equal((await inspectIncrementalPoint(fs,{directory:"DOCUMENTS",folder:"backups",name:"friendshiptree-auto-1"})).complete,false);
 await assert.rejects(readLocalManifest(fs,first.rootPath),/Incomplete app-data/);
 const next=await run("2",{ft_cal_events:"[]"});assert.equal(next.sectionsSaved,1);
 assert.equal((await readLocalManifest(fs,next.rootPath)).localStorageData.ft_cal_events,"[]");
});
test("same-size tampered section is rejected before recovery",async()=>{
 const {fs,run}=sectionSetup();const result=await run("1",{ft_cal_events:"[1]"});
 const raw=JSON.parse(fs.files.get(result.rootPath+"/manifest.json")),ref=raw.appDataSections.find(r=>r.key==="ft_cal_events"),path="backups/incremental-assets/records/"+ref.name;
 fs.files.set(path,fs.files.get(path).replace("[1]","[2]"));
 await assert.rejects(readLocalManifest(fs,result.rootPath),/content verification failed/);
});
test("sectioned rotation retains old-format recovery points independently",async()=>{
 const {fs,run}=sectionSetup();const old=await run("1",{ft_cal_events:"[]"},false);
 await run("2",{ft_cal_events:"[]"});await run("3",{ft_cal_events:"[1]"});await run("4",{ft_cal_events:"[2]"});
 await rotateIncrementalPoints(fs,{directory:"DOCUMENTS",folder:"backups",keep:2});
 assert.ok(fs.files.has(old.rootPath+"/manifest.json"));
 assert.ok(!fs.files.has("backups/friendshiptree-auto-2/manifest.json"));
 assert.ok(fs.files.has("backups/friendshiptree-auto-3/manifest.json"));
});
test("persistent advisory mutations retain newer writes after acknowledging an earlier snapshot",()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 markBackupMutation("ft_cal_events","[]","[1]",storage);
 markBackupMutation("ft_tasks","[]","[1]",storage);
 const snapshot=readBackupMutations(storage);
 markBackupMutation("ft_cal_events","[1]","[2]",storage);
 acknowledgeBackupMutations(snapshot,storage);
 assert.ok(readBackupMutations(storage).ft_cal_events);assert.equal(readBackupMutations(storage).ft_tasks,undefined);
 acknowledgeBackupMutations(readBackupMutations(storage),storage);
 assert.deepEqual(readBackupMutations(storage),{});
});

test("unchanged check retains original recovery creation time instead of the new check time",async()=>{
 const {run}=sectionSetup(),data={ft_cal_events:"[]"};
 const first=await run("1",data),same=await run("2",{...data,ft_last_backup_point_at:"new"});
 assert.equal(same.unchanged,true);assert.equal(same.recoveryAt,first.recoveryAt);
});
