import test from "node:test";import assert from "node:assert/strict";
import {exchangePhotos,pendingPhotoExchange,clearPendingPhotoExchange,queuePhotoUploads} from "./photoLibraryDrive.js";
import {makeSeed} from "./stackSyncCore.js";
const one="data:image/png;base64,AAE=",two="data:image/png;base64,AAI=";
function fakeDB(initial={}){
  const stores={photos:new Map(),gallery:new Map()};
  for(const [store,records] of Object.entries(initial))for(const r of records)stores[store].set(store==="photos"?r.nodeId:r.key,structuredClone(r));
  return {stores,transaction(store){const tx={objectStore:()=>({
    getAllKeys:()=>{const r={};queueMicrotask(()=>{r.result=[...stores[store].keys()];r.onsuccess();});return r;},
    get:key=>{const r={};queueMicrotask(()=>{r.result=structuredClone(stores[store].get(key));r.onsuccess();});return r;},
    put:record=>{const key=store==="photos"?record.nodeId:record.key;queueMicrotask(()=>{stores[store].set(key,structuredClone(record));tx.oncomplete();});},
    add:record=>{const key=store==="photos"?record.nodeId:record.key;queueMicrotask(()=>{if(stores[store].has(key)){tx.error=Error("occupied");tx.onabort();return;}stores[store].set(key,structuredClone(record));tx.oncomplete();});}
  })};return tx;}};
}
function remote(){
  let counter=0,folder=false,hide=null,fail=false;
  const files=new Map([["s",{parent:"stack",name:"stack-change-s.json",value:makeSeed({"social:a":{row:0,col:0}},["a","b"],"phone")}]]);
  const request=async(raw,options={})=>{
    const url=new URL(raw),path=url.pathname;
    if(path.endsWith("/about"))return {user:{permissionId:"account",emailAddress:"user@example.com"}};
    if(path.endsWith("/generateIds"))return {ids:["id"+(++counter)]};
    if(url.searchParams.get("alt")==="media"){const id=path.split("/").pop();if(!files.has(id)||id===hide)throw Error("missing");return structuredClone(files.get(id).value);}
    if(url.searchParams.get("uploadType")==="multipart"){
      const parts=options.body.split("\r\n\r\n"),meta=JSON.parse(parts[1].split("\r\n--")[0]),value=JSON.parse(parts[2].split("\r\n--")[0]);
      if(files.has(meta.id))throw Error("duplicate ID");files.set(meta.id,{parent:meta.parents[0],name:meta.name,value});
      if(fail){fail=false;hide=meta.id;throw Error("lost response");}return {id:meta.id};
    }
    if(options.method==="POST"){folder=true;return {id:"library"};}
    const q=url.searchParams.get("q")||"";
    if(q.includes("name='FriendshipTree Stack Sync v1'"))return {files:[{id:"stack",name:"FriendshipTree Stack Sync v1"}]};
    if(q.includes("name='Photo Library v1'"))return {files:folder?[{id:"library",name:"Photo Library v1"}]:[]};
    const parent=q.includes("'stack' in parents")?"stack":q.includes("'library' in parents")?"library":null;
    if(parent)return {files:[...files].filter(([id,f])=>f.parent===parent&&id!==hide).map(([id,f])=>({id,name:f.name}))};
    throw Error("Unexpected request "+raw);
  };return {request,files,fail:()=>{fail=true;},unhide:()=>{hide=null;}};
}
function client(r,db,owners=["a","b"]){
  const map=new Map([["friendshiptree_stack_sync_v1:account",JSON.stringify({folderId:"stack",seedId:"s",knownIds:["s"],pending:null})]]);
  const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  return {db,storage,exchange:(mode,confirm=true,stores=["photos","gallery"],onTransfer=()=>{})=>exchangePhotos({request:r.request,account:"account",storage,db,getOwners:()=>owners,stores,mode,confirm:()=>confirm,onTransfer}),prepare:(native,confirm=true,wifi=true,email="user@example.com")=>queuePhotoUploads({request:r.request,account:"account",email,storage,db,getOwners:()=>owners,stores:["photos","gallery"],confirm:()=>confirm,native,wifi})};
}
test("one cloud blob shared by profile and gallery, multiple owners retained, repeat transfer empty",async()=>{const r=remote(),phone=client(r,fakeDB({photos:[{nodeId:"a_photo_0",dataUrl:one},{nodeId:"b_photo_0",dataUrl:one}],gallery:[{key:"g1",nodeId:"a",dataUrl:one,taggedNodeIds:["b"]}]})),tab=client(r,fakeDB({photos:[{nodeId:"a_photo_0",dataUrl:two}]}));const u=await phone.exchange("upload");assert.equal(u.blobsUploaded,1);assert.equal(u.uploaded,3);const d=await tab.exchange("both");assert.equal(d.downloaded,3);assert.equal(d.blobsUploaded,1);assert.equal(tab.db.stores.photos.get("a_photo_0").dataUrl,two);assert.equal(tab.db.stores.photos.get("a_photo_1").dataUrl,one);assert.deepEqual(tab.db.stores.gallery.get("g1").taggedNodeIds,["b"]);assert.equal((await tab.exchange("both")).downloaded,0);assert.equal((await phone.exchange("download")).downloaded,1);assert.equal([...r.files.values()].filter(f=>f.name.startsWith("photo-blob-")).length,2);});
test("inspect and cancellation are read-only; unknown owner is skipped",async()=>{const r=remote(),phone=client(r,fakeDB({photos:[{nodeId:"a",dataUrl:one}]})),tab=client(r,fakeDB(),["b"]);assert.equal((await phone.exchange("inspect")).preview.upload.length,1);assert.equal((await phone.exchange("upload",false)).cancelled,true);assert.equal(r.files.size,1);await phone.exchange("upload");const d=await tab.exchange("download");assert.equal(d.downloaded,0);assert.equal(d.preview.missingOwners,1);});
test("corrupt bytes block insertion",async()=>{const r=remote(),phone=client(r,fakeDB({photos:[{nodeId:"a",dataUrl:one}]})),tab=client(r,fakeDB());await phone.exchange("upload");for(const f of r.files.values())if(f.name.startsWith("photo-blob-"))f.value.dataUrl=two;await assert.rejects(tab.exchange("download"),/verification failed/);assert.equal(tab.db.stores.photos.size,0);});
test("retry lost upload response does not duplicate blob",async()=>{const r=remote(),phone=client(r,fakeDB({photos:[{nodeId:"a",dataUrl:one}]}));r.fail();await assert.rejects(phone.exchange("upload"));r.unhide();await phone.exchange("upload");assert.equal([...r.files.values()].filter(f=>f.name.startsWith("photo-blob-")).length,1);assert.equal([...r.files.values()].filter(f=>f.name.startsWith("photo-ref-")).length,1);});

test("legacy direct-only profile stays visible in indexed slots after download",async()=>{const r=remote(),phone=client(r,fakeDB({photos:[{nodeId:"a",dataUrl:one}]})),tab=client(r,fakeDB({photos:[{nodeId:"a",dataUrl:two}]}));await phone.exchange("upload");await tab.exchange("download");assert.equal(tab.db.stores.photos.get("a").dataUrl,two);assert.equal(tab.db.stores.photos.get("a_photo_0").dataUrl,two);assert.equal(tab.db.stores.photos.get("a_photo_1").dataUrl,one);});

test("confirmed failed exchange persists across retries; inspect and cancellation preserve reminder",async()=>{
  const r=remote(),phone=client(r,fakeDB({photos:[{nodeId:"a",dataUrl:one}]}));
  r.fail();await assert.rejects(phone.exchange("upload",true,["photos"]));
  assert.equal(pendingPhotoExchange(phone.storage,"account").mode,"upload");
  assert.deepEqual(pendingPhotoExchange(phone.storage,"account").stores,["photos"]);
  assert.equal(pendingPhotoExchange(phone.storage,"other"),null);
  r.unhide();await phone.exchange("inspect");await phone.exchange("both",false);
  assert.equal(pendingPhotoExchange(phone.storage,"account").mode,"upload");
  await phone.exchange("upload",true,["photos"]);
  assert.equal(pendingPhotoExchange(phone.storage,"account"),null);
  assert.equal([...r.files.values()].filter(f=>f.name.startsWith("photo-blob-")).length,1);
  assert.equal([...r.files.values()].filter(f=>f.name.startsWith("photo-ref-")).length,1);
});
test("transfer progress counts confirmed associations and unique bytes only",async()=>{
  const r=remote(),phone=client(r,fakeDB({photos:[{nodeId:"a",dataUrl:one},{nodeId:"b",dataUrl:one}]})),events=[];
  await phone.exchange("upload",true,["photos"],p=>events.push(p));
  assert.equal(events[0].uploadDone,0);assert.equal(events[0].uploadTotal,2);
  assert.equal(events.at(-1).uploadDone,2);assert.equal(events.at(-1).uploadBytes,2);
  assert.equal(events.at(-1).totalUploadBytes,2);
  const tablet=client(r,fakeDB()),downloads=[];
  await tablet.exchange("download",true,["photos"],p=>downloads.push(p));
  assert.equal(downloads.at(-1).downloadDone,2);assert.equal(downloads.at(-1).downloadBytes,2);
});
test("unreadable record diagnostics are read-only and clear reminder does not delete photos",async()=>{
  const r=remote(),phone=client(r,fakeDB({photos:[{nodeId:"a",dataUrl:"not an image"}]}));
  const p=(await phone.exchange("inspect")).preview;
  assert.equal(p.issues,1);assert.equal(p.issueDetails[0].key,"a");assert.equal(p.issueDetails[0].store,"photos");
  clearPendingPhotoExchange(phone.storage,"account");
  assert.equal(phone.db.stores.photos.get("a").dataUrl,"not an image");assert.equal(r.files.size,1);
});

function nativeQueue(){
  const calls=[],items=[];
  return {calls,items,begin:async p=>{calls.push(["begin",p]);return {session:"session"};},add:async p=>{calls.push(["add",p.name]);items.push(p);},commit:async p=>{calls.push(["commit",p.session]);return {phase:"queued",total:items.length};},abort:async p=>{calls.push(["abort",p.session]);}};
}
test("background upload stages each unique blob before its references and never uploads from JS",async()=>{
  const r=remote(),phone=client(r,fakeDB({photos:[{nodeId:"a",dataUrl:one},{nodeId:"b",dataUrl:one}],gallery:[{key:"g",nodeId:"a",dataUrl:one}]})),native=nativeQueue();
  const result=await phone.prepare(native);
  assert.equal(result.queued.phase,"queued");
  assert.equal(native.items.length,4);
  assert.match(native.items[0].name,/^photo-blob-/);
  assert.equal(native.items.filter(p=>p.name.startsWith("photo-blob-")).length,1);
  assert.equal(native.items.filter(p=>p.name.startsWith("photo-ref-")).length,3);
  assert.equal(native.calls[0][1].wifi,true);
  assert.equal(native.calls[0][1].permission,"account");
  assert.equal(native.calls.at(-1)[0],"commit");
  assert.equal(r.files.size,1);
  assert.equal(phone.db.stores.photos.size,2);
});
test("cancelled or wrong-account background upload never stages data",async()=>{
  const r=remote(),phone=client(r,fakeDB({photos:[{nodeId:"a",dataUrl:one}]})),native=nativeQueue();
  assert.equal((await phone.prepare(native,false)).cancelled,true);
  assert.equal(native.calls.length,0);
  await assert.rejects(phone.prepare(native,true,true,"other@example.com"),/account changed/);
  assert.equal(native.calls.length,0);
});
test("staging failure aborts only the uncommitted native session",async()=>{
  const r=remote(),phone=client(r,fakeDB({photos:[{nodeId:"a",dataUrl:one}]})),native=nativeQueue();
  native.add=async()=>{throw Error("disk full");};
  await assert.rejects(phone.prepare(native,true,false),/disk full/);
  assert.equal(native.calls[0][1].wifi,false);
  assert.deepEqual(native.calls.at(-1),["abort","session"]);
  assert.equal(phone.db.stores.photos.size,1);
  assert.equal(r.files.size,1);
});

import {migrateNativePhotos} from "./nativePhotoMigration.js";

function migrationNative(){
  const items=[],blobs=new Map(),commits=[];
  return {items,blobs,commits,begin:async()=>({session:"migration"}),stage:async p=>{
    if(p.dataUrl)blobs.set(p.id,p.dataUrl);
    assert.ok(blobs.has(p.id));
    items.push(p);return {verified:true};
  },commit:async p=>{commits.push(p);return {state:p.issues?"partial":"verified",records:items.length,unique:blobs.size};}};
}
test("native migration preserves every legacy record and stores identical images once",async()=>{
  const db=fakeDB({photos:[{nodeId:"a",dataUrl:one},{nodeId:"a_photo_0",dataUrl:one}],gallery:[{key:"g",nodeId:"a",dataUrl:one,taggedNodeIds:["b"],captureDate:"2026-01-01"}]});
  const native=migrationNative(),r=await migrateNativePhotos({db,native});
  assert.equal(r.result.records,3);assert.equal(r.result.unique,1);
  assert.equal(native.items.filter(p=>p.dataUrl).length,1);
  assert.deepEqual(JSON.parse(native.items[2].metadata),{key:"g",nodeId:"a",taggedNodeIds:["b"],captureDate:"2026-01-01"});
  assert.equal(db.stores.photos.size,2);assert.equal(db.stores.gallery.get("g").dataUrl,one);
});
test("native migration reports unreadable records without deleting originals",async()=>{
  const db=fakeDB({photos:[{nodeId:"a",dataUrl:one},{nodeId:"b",dataUrl:"invalid"}]});
  const native=migrationNative(),r=await migrateNativePhotos({db,native});
  assert.equal(r.result.state,"partial");assert.equal(r.issues[0].key,"b");
  assert.equal(native.commits[0].issues,1);assert.equal(db.stores.photos.size,2);
});
test("native migration does not publish a changed or failed source snapshot",async()=>{
  const db=fakeDB({photos:[{nodeId:"a",dataUrl:one}]}),native=migrationNative();
  const stage=native.stage;native.stage=async p=>{const r=await stage(p);db.stores.photos.set("a",{nodeId:"a",dataUrl:two});return r;};
  await assert.rejects(migrateNativePhotos({db,native}),/Photo changed/);
  assert.equal(native.commits.length,0);
});

import {editPhotoRecord} from "./photoEditState.js";
test("existing gallery photo tags, removals and corrected time sync without retransmitting image bytes",async()=>{const r=remote(),phone=client(r,fakeDB({gallery:[{key:"g",nodeId:"a",dataUrl:one,taggedNodeIds:["b"]}]})),tab=client(r,fakeDB());await phone.exchange("upload");await tab.exchange("download");phone.db.stores.gallery.set("g",editPhotoRecord(phone.db.stores.gallery.get("g"),["b"],[{personId:"b",x:.3,y:.4}],{date:"2026-12-18T20:00",journalTimeSource:"manual"},100));const u=await phone.exchange("both");assert.equal(u.metadataUploaded,1);assert.equal(u.blobsUploaded,0);const d=await tab.exchange("both");assert.equal(d.metadataDownloaded,1);assert.deepEqual(tab.db.stores.gallery.get("g").faceTags,[{personId:"b",x:.3,y:.4}]);assert.equal(tab.db.stores.gallery.get("g").date,"2026-12-18T20:00");tab.db.stores.gallery.set("g",editPhotoRecord(tab.db.stores.gallery.get("g"),[],[],null,200));await tab.exchange("both");await phone.exchange("both");assert.deepEqual(phone.db.stores.gallery.get("g").taggedNodeIds,[]);assert.equal(phone.db.stores.gallery.get("g").dataUrl,one);assert.equal((await phone.exchange("both")).metadataUploaded,0);assert.equal([...r.files.values()].filter(f=>f.name.startsWith("photo-blob-")).length,1);});
test("concurrent tags for different people merge without overwriting either face",async()=>{const r=remote(),phone=client(r,fakeDB({gallery:[{key:"g",nodeId:"a",dataUrl:one,taggedNodeIds:[]}]})),tab=client(r,fakeDB());await phone.exchange("upload");await tab.exchange("download");phone.db.stores.gallery.set("g",editPhotoRecord(phone.db.stores.gallery.get("g"),["a"],[{personId:"a",x:.2,y:.4}],null,100));tab.db.stores.gallery.set("g",editPhotoRecord(tab.db.stores.gallery.get("g"),["b"],[{personId:"b",x:.8,y:.4}],null,110));await phone.exchange("both");await tab.exchange("both");await phone.exchange("both");assert.deepEqual(phone.db.stores.gallery.get("g").taggedNodeIds.slice().sort(),["a","b"]);assert.deepEqual(tab.db.stores.gallery.get("g").taggedNodeIds.slice().sort(),["a","b"]);});
