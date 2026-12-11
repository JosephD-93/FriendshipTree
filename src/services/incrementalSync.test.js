import test from "node:test";
import assert from "node:assert/strict";
import {readVersionedJson} from "./driveVersionCache.js";
import {scanLocal} from "./photoLibraryCore.js";
import {photoWriteTransaction,putPhotoRecord,deletePhotoRecord,clearPhotoStore} from "./photoDatabase.js";
import {runCombinedSync,completionLabel} from "./combinedSync.js";

function memoryStorage(){const values=new Map();return {getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};}
test("unchanged Drive references are not retrieved again; modified, missing and unversioned files are handled",async()=>{
  const storage=memoryStorage(),calls=[];
  const request=async url=>{const id=new URL(url).pathname.split("/").pop();calls.push(id);return {id,revision:calls.length};};
  const opts={storage,account:"account-a",folder:"folder-a",kind:"refs",request};
  const a={id:"a",name:"ref-a",version:"1"},b={id:"b",name:"ref-b",version:"1"};
  assert.equal((await readVersionedJson({...opts,files:[a,b]})).fetched,2);
  calls.length=0;
  assert.equal((await readVersionedJson({...opts,files:[a,b]})).reused,2);
  assert.deepEqual(calls,[]);
  const modified=await readVersionedJson({...opts,files:[{...a,version:"2"},{id:"c",name:"ref-c"}]});
  assert.deepEqual(calls,["a","c"]);
  assert.deepEqual(modified.entries.map(x=>x.id),["a","c"]);
  calls.length=0;
  assert.equal((await readVersionedJson({...opts,files:[{...a,version:"2"},{id:"c",name:"ref-c"}]})).reused,1);
  assert.deepEqual(calls,["c"]);
  calls.length=0;
  assert.equal((await readVersionedJson({...opts,account:"account-b",files:[a]})).fetched,1);
  assert.deepEqual(calls,["a"]);
  calls.length=0;
  await readVersionedJson({...opts,files:[{...a,version:"2"}],full:true});
  assert.deepEqual(calls,["a"]);
});
test("failed cloud read cannot advance cached versions",async()=>{
  const storage=memoryStorage(),f={id:"a",name:"a",version:"1"};
  const opts={storage,account:"a",folder:"b",kind:"c",files:[f],request:async()=>({valid:true})};
  await readVersionedJson(opts);
  await assert.rejects(readVersionedJson({...opts,files:[{...f,version:"2"}],request:async()=>{throw Error("network");}}));
  assert.equal((await readVersionedJson(opts)).reused,1);
});
function indexedDBMock(){
  const maps={photos:new Map([["a",{nodeId:"a",dataUrl:"data:image/png;base64,AAE="}],["b",{nodeId:"b",dataUrl:"data:image/png;base64,AAI="}]]),gallery:new Map(),syncPhotoIndex:new Map()};
  let reads=0;
  const encode=(store,key)=>store==="syncPhotoIndex"?JSON.stringify(key):key;
  const db={objectStoreNames:{contains:n=>n in maps},get reads(){return reads;},transaction(names){
    names=Array.isArray(names)?names:[names];
    let pending=0,completed=false;
    const finish=()=>{if(!pending&&!completed){completed=true;tx.oncomplete?.();}};
    const request=action=>{const r={};pending++;queueMicrotask(()=>{r.result=action();r.onsuccess?.();pending--;queueMicrotask(finish);});return r;};
    const tx={objectStoreNames:{contains:n=>names.includes(n)},objectStore(store){
      assert.ok(names.includes(store),store);
      return {getAllKeys:()=>request(()=>[...maps[store].keys()]),getAll:()=>request(()=>structuredClone([...maps[store].values()])),
        get:key=>request(()=>{if(store!=="syncPhotoIndex")reads++;return structuredClone(maps[store].get(encode(store,key)));}),
        put:record=>request(()=>maps[store].set(encode(store,store==="syncPhotoIndex"?[record.store,record.key]:store==="photos"?record.nodeId:record.key),structuredClone(record))),
        delete:key=>request(()=>maps[store].delete(encode(store,key))),clear:()=>request(()=>maps[store].clear())};
    }};
    return tx;
  }};
  return db;
}
const done=tx=>new Promise(resolve=>{tx.oncomplete=resolve;});
test("local index skips unchanged image bytes and invalidates exactly the edited record",async()=>{
  const db=indexedDBMock(),owners=new Set(["a","b"]);
  const scan=options=>scanLocal(db,owners,["photos"],()=>{},options);
  const first=await scan();assert.equal(first.hashed,2);assert.equal(first.reused,0);
  let reads=db.reads;
  const again=await scan();assert.equal(again.reused,2);assert.equal(again.hashed,0);assert.equal(db.reads,reads);
  let tx=photoWriteTransaction(db,"photos");putPhotoRecord(tx,"photos",{nodeId:"a",dataUrl:"data:image/png;base64,AAM="});await done(tx);
  const changed=await scan();assert.equal(changed.hashed,1);assert.equal(changed.reused,1);assert.notEqual([...first.refs.keys()][0],[...changed.refs.keys()][0]);
  tx=photoWriteTransaction(db,"photos");deletePhotoRecord(tx,"photos","b");await done(tx);
  const removed=await scan();assert.equal(removed.reused,1);assert.equal(removed.refs.size,1);
  const full=await scan({full:true});assert.equal(full.hashed,1);assert.equal(full.reused,0);
  tx=photoWriteTransaction(db,"photos");clearPhotoStore(tx,"photos");await done(tx);
  assert.equal((await scan()).refs.size,0);
});
test("completion clearly distinguishes no changes, transfers, deferred photos and failure",async()=>{
  const run=overrides=>runCombinedSync({syncData:async()=>({ok:true}),allowPhotos:async()=>true,syncPhotos:async()=>({ok:true}),...overrides});
  assert.equal(completionLabel(await run({})),"Up to date");
  assert.equal(completionLabel(await run({syncPhotos:async()=>({ok:true,uploaded:2})})),"Sync complete");
  assert.match(completionLabel(await run({allowPhotos:async()=>false})),/photos waiting/);
  assert.match(completionLabel(await run({syncPhotos:async()=>({ok:true,issues:1})})),/attention/);
  assert.equal(completionLabel(await run({syncPhotos:async()=>({ok:false})})),"Sync incomplete");
});

import {createDriveRecordIndex,metadataStamp,receiptMatches} from "./driveRecordIndex.js";
test("record feed initializes with a cursor before listing, then requests changes only",async()=>{const storage=memoryStorage(),calls=[];let token=0;const file=(id,version="1",parents=["folder"])=>({id,name:"records-v1-tasks-"+id+".json",version,parents});let pending=[];const request=async url=>{const u=new URL(url);calls.push(u.pathname);if(u.pathname.endsWith("startPageToken"))return {startPageToken:"start"};if(u.pathname.endsWith("/files"))return {files:[file("a")]};if(u.pathname.endsWith("/changes")){const changes=pending;pending=[];return {changes,newStartPageToken:"t"+(++token)};}throw Error("unexpected")};const opts={request,storage,account:"account",folder:"folder",seed:"seed",now:()=>1000};let index=createDriveRecordIndex(opts);assert.deepEqual((await index.read()).files.map(f=>f.id),["a"]);assert.deepEqual(calls,["/drive/v3/changes/startPageToken","/drive/v3/files","/drive/v3/changes"]);calls.length=0;pending=[{fileId:"a",file:file("a","2")},{fileId:"b",file:file("b")},{fileId:"unrelated",file:file("unrelated","1",["other"])}];index=createDriveRecordIndex(opts);const changed=await index.read();assert.deepEqual(calls,["/drive/v3/changes"]);assert.deepEqual(changed.files.map(f=>[f.id,f.version]),[["a","2"],["b","1"]]);pending=[{fileId:"a",removed:true},{fileId:"b",file:file("b","2",["elsewhere"])}];assert.deepEqual((await index.read()).files,[]);});
test("invalid cursor falls back to fresh listing, not stale metadata",async()=>{const storage=memoryStorage();let fail=false;const request=async url=>{const u=new URL(url);if(u.pathname.endsWith("startPageToken")){if(fail)throw Error("unsupported");return {startPageToken:"start"};}if(u.pathname.endsWith("/files"))return {files:[{id:fail?"new":"old",name:"records-v1-tasks-file.json",version:"1"}]};if(fail)throw Error("expired");return {changes:[],newStartPageToken:"next"};};const index=createDriveRecordIndex({request,storage,account:"a",folder:"f",seed:"s",now:()=>1000});assert.equal((await index.read()).files[0].id,"old");fail=true;const r=await index.read();assert.equal(r.mode,"full");assert.equal(r.files[0].id,"new");});
test("dirty marker shortcut requires identical local text, cloud versions, head and seed",()=>{const metadata=metadataStamp([{id:"a",name:"a",version:"1"}]),match={head:"h",stamp:"[]",metadata,seed:"s"};assert.ok(receiptMatches(match,match));for(const [k,v] of [["stamp","[1]"],["head","other"],["metadata",null],["seed","other"]])assert.equal(receiptMatches(match,{...match,[k]:v}),false);assert.equal(metadataStamp([{id:"a",name:"a"}]),null);});
