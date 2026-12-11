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
