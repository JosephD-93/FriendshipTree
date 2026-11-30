import test from "node:test";import assert from "node:assert/strict";
import {exchangePhotos,pendingPhotoExchange,clearPendingPhotoExchange} from "./photoLibraryDrive.js";
import {makeSeed} from "./stackSyncCore.js";
const one="data:image/png;base64,AAE=",two="data:image/png;base64,AAI=";
function fakeDB(initial={}){
  const stores={photos:new Map(),gallery:new Map()};
  for(const [store,records] of Object.entries(initial))for(const r of records)stores[store].set(store==="photos"?r.nodeId:r.key,structuredClone(r));
  return {stores,transaction(store){const tx={objectStore:()=>({
    getAllKeys:()=>{const r={};queueMicrotask(()=>{r.result=[...stores[store].keys()];r.onsuccess();});return r;},
    get:key=>{const r={};queueMicrotask(()=>{r.result=structuredClone(stores[store].get(key));r.onsuccess();});return r;},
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
  return {db,storage,exchange:(mode,confirm=true,stores=["photos","gallery"],onTransfer=()=>{})=>exchangePhotos({request:r.request,account:"account",storage,db,getOwners:()=>owners,stores,mode,confirm:()=>confirm,onTransfer})};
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
