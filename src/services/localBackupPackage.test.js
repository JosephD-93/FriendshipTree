import test from "node:test";
import assert from "node:assert/strict";
import {writeVerifiedJson,writeLocalBackupPackage,rotateVerifiedBackups} from "./localBackupPackage.js";
function mockFs() {
  const files=new Map();
  return {files,async writeFile({path,data}){files.set(path,data)},async appendFile({path,data}){files.set(path,files.get(path)+data)},async stat({path}){return {size:Buffer.byteLength(files.get(path))}},async deleteFile({path}){files.delete(path)}};
}
const dbFor=groups=>({transaction(store){const tx={objectStore(){return {getAllKeys(){return request(Object.keys(groups[store]))},get(key){return request(groups[store][key])}}}};function request(result){queueMicrotask(()=>tx.oncomplete());return {result}}return tx}});
test("chunked JSON preserves unicode, escaped data and v5 values",async()=>{
  const fs=mockFs(),value={s:"a😀é\\\n".repeat(30),nested:[{x:null},true,42],omitted:undefined};
  await writeVerifiedJson(fs,{directory:"DOCUMENTS",path:"a",value,chunkSize:7});
  assert.deepEqual(JSON.parse(fs.files.get("a")),JSON.parse(JSON.stringify(value)));
});
test("one-record-at-a-time package preserves names, final manifest and completion",async()=>{
  const fs=mockFs(),progress=[];
  const manifest={format:"FriendshipTreeBackupPackage",version:5,exportedAt:"today",localStorageData:{ft_test:"value"}};
  const db=dbFor({photos:{a:{nodeId:"a",dataUrl:"data:image/png;base64,AAAA"},empty:{nodeId:"empty"}},gallery:{b:{key:"b",dataUrl:"data:image/png;base64,BBBB"}}});
  const result=await writeLocalBackupPackage({fs,db,directory:"DOCUMENTS",rootPath:"backup",manifest,onProgress:(...args)=>progress.push(args)});
  assert.deepEqual(result.manifest.counts,{profilePhotos:1,galleryPhotos:1});
  assert.deepEqual(result.manifest.photoFiles,["photos/profile-00001-a.json"]);
  assert.deepEqual(result.manifest.galleryFiles,["photos/gallery-00001-b.json"]);
  assert.deepEqual(JSON.parse(fs.files.get("backup/manifest.json")),result.manifest);
  assert.equal(fs.files.has("backup/manifest.json.partial"),false);
  assert.equal(fs.files.has("backup/backup.verified.json"),true);
  assert.deepEqual(progress.at(-1),[4,4,"manifest.json verified"]);
});
test("final manifest write failure retains incomplete marker and never reports completion",async()=>{
  const fs=mockFs(),original=fs.writeFile,progress=[];
  fs.writeFile=async args=>{if(args.path==="b/manifest.json")throw Error("disk full");await original(args)};
  await assert.rejects(writeLocalBackupPackage({fs,db:dbFor({photos:{},gallery:{}}),directory:"DOCUMENTS",rootPath:"b",manifest:{format:"FriendshipTreeBackupPackage"},onProgress:(...a)=>progress.push(a)}),/disk full/);
  assert.equal(fs.files.has("b/manifest.json.partial"),true);
  assert.equal(fs.files.has("b/backup.verified.json"),false);
  assert.equal(progress.length,0);
});
test("incorrect file size prevents completion",async()=>{
  const fs=mockFs();fs.stat=async()=>({size:0});
  await assert.rejects(writeVerifiedJson(fs,{directory:"DOCUMENTS",path:"x",value:{x:"data"}}),/size verification failed/);
});
test("rotation preserves legacy and interrupted copies",async()=>{
  const folder="backups",names=["friendshiptree-auto-1","friendshiptree-auto-2","friendshiptree-auto-3","friendshiptree-auto-4"],removed=[];
  const entries=[["manifest.json"],["manifest.json","backup.verified.json","manifest.json.partial"],["manifest.json","backup.verified.json"],["manifest.json","backup.verified.json"]];
  const fs={async readdir({path}){return {files:path===folder?names:entries[names.indexOf(path.split("/").at(-1))]}},async rmdir({path}){removed.push(path)}};
  await rotateVerifiedBackups(fs,{directory:"DOCUMENTS",folder,keep:1});
  assert.deepEqual(removed,[folder+"/"+names[2]]);
});

test("compact duplicate graph copy removes inline images but preserves full source and non-image references",async()=>{
 const {compactBackupGraphCopy}=await import("./localBackupPackage.js");
 const nodes=[{id:"a",img:"data:image/png;base64,AAAA",photos:[{orig:"original"}],activePhotoIdx:0,label:"A"},{id:"b",img:"https://example.com/a.png",label:"B"}];
 assert.deepEqual(compactBackupGraphCopy(nodes),[{id:"a",label:"A"},{id:"b",img:"https://example.com/a.png",label:"B"}]);
 assert.equal(nodes[0].photos[0].orig,"original");assert.equal(nodes[0].img,"data:image/png;base64,AAAA");
});
