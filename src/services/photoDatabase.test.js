import test from "node:test";
import assert from "node:assert/strict";
import {queryGalleryPhotos,queryCalendarGalleryPhotos,queryProfilePhotos,openPhotoDatabase,PHOTO_DB_VERSION,queryGalleryPreview,repairGalleryPreviewThumbnail,PROFILE_PREVIEW_LIMIT,PROFILE_PREVIEW_SCAN_LIMIT} from "./photoDatabase.js";
import {pendingPhotoThumbnails,fillPhotoThumbnails} from "./photoThumbnails.js";
const records=[
  {key:"1",nodeId:"a",dataUrl:"data:image/png;base64,AAE="},
  {key:"2",nodeId:"g",sourceType:"group",taggedNodeIds:["a","b"],dataUrl:"data:image/png;base64,AAI="},
  {key:"3",nodeId:"b",dataUrl:"data:image/png;base64,AAM="},
  {key:"4",nodeId:"a",sourceType:"manual",taggedNodeIds:["a"],dataUrl:"data:image/png;base64,AAQ="},
  {key:"5",nodeId:"a",dataUrl:"data:image/png;base64,AAU="}
];
globalThis.IDBKeyRange={only:value=>value,bound:(lower,upper)=>({lower,upper})};
function galleryDb(rows){
  const calls=[],visits=[];
  return {calls,visits,transaction(storeName,mode){
    assert.equal(storeName,"gallery");assert.equal(mode,"readonly");
    const tx={objectStore(){return {index(name){calls.push(name);return {openCursor(owner,direction){
      const matched=rows.filter(r=>name==="byOwner"?r.nodeId===owner:r.taggedNodeIds?.includes(owner));
      if(direction==="prev")matched.reverse();
      const req={result:null};let i=0;
      const advance=()=>queueMicrotask(()=>{
        let continued=false;req.result=i<matched.length?{value:matched[i++],continue(){continued=true;advance();}}:null;
        if(req.result)visits.push(req.result.value.key);req.onsuccess();if(!continued)queueMicrotask(()=>tx.oncomplete());
      });
      advance();return req;
    }}}}}};
    return tx;
  }};
}
test("owner queries use targeted index and publish batches, not a full gallery scan",async()=>{
  const db=galleryDb(records),batches=[];
  const result=await queryGalleryPhotos(db,"a",{batchSize:2,onBatch:rows=>batches.push(rows.map(r=>r.key))});
  assert.deepEqual(db.calls,["byOwner"]);assert.deepEqual(batches,[["1","4"],["5"]]);assert.deepEqual(result.map(r=>r.key),["1","4","5"]);
});
test("tagged group query excludes unrelated owners and non-group tags",async()=>{
  const db=galleryDb(records);const result=await queryGalleryPhotos(db,"a",{tagged:true});
  assert.deepEqual(db.calls,["byTaggedPerson"]);assert.deepEqual(result.map(r=>r.key),["2"]);
});
test("cancelled profile query publishes no later batches",async()=>{
  const db=galleryDb(records);let cancelled=false;const batches=[];
  const result=await queryGalleryPhotos(db,"a",{batchSize:1,cancelled:()=>cancelled,onBatch:rows=>{batches.push(rows.map(r=>r.key));cancelled=true;}});
  assert.deepEqual(batches,[["1"]]);assert.deepEqual(result,[]);
});
test("database upgrade preserves existing stores and adds only indexes",async()=>{
  const created=[],indexes=[],db={objectStoreNames:{contains:()=>true},createObjectStore:name=>{created.push(name);}};
  const gallery={indexNames:{contains:()=>false},createIndex:(...args)=>indexes.push(args)};
  globalThis.indexedDB={open(name,version){assert.equal(name,"FriendTreePhotos");assert.equal(version,PHOTO_DB_VERSION);
    const req={result:db,transaction:{objectStore:name=>{assert.equal(name,"gallery");return gallery;}}};
    queueMicrotask(()=>{req.onupgradeneeded();req.onsuccess();});return req;}};
  assert.equal(await openPhotoDatabase(),db);assert.deepEqual(created,[]);
  assert.deepEqual(indexes,[["byOwner","nodeId"],["byTaggedPerson","taggedNodeIds",{multiEntry:true}]]);
});
test("thumbnail progress counts only missing derivatives, including decode failure",async()=>{
  const cached={...records[0],displayThumbnail:"data:image/webp;base64,AAA=",thumbnailVersion:1};
  const inputs=[cached,records[1],records[2]],progress=[];
  assert.deepEqual(pendingPhotoThumbnails(inputs).map(r=>r.key),["2","3"]);
  await fillPhotoThumbnails(null,"gallery",inputs,{makeThumbnail:async()=>null,onProgress:({done,total,record})=>progress.push([done,total,record.key])});
  assert.deepEqual(progress,[[1,2,"2"],[2,2,"3"]]);
});
test("profile query uses exact direct record and numbered slots, excluding overlapping identifiers",async()=>{
  const rows=[{nodeId:"a_photo_0"},{nodeId:"a_photo_1"},{nodeId:"a_photo_other_photo_0"}];
  const db={transaction(){const tx={objectStore(){return {get(key){assert.equal(key,"a");return {result:{nodeId:"a"}};},getAll(range){assert.equal(range.lower,"a_photo_");return {result:rows};}};}};queueMicrotask(()=>tx.oncomplete());return tx;}};
  assert.deepEqual((await queryProfilePhotos(db,"a")).map(r=>r.nodeId),["a","a_photo_0","a_photo_1"]);
});

test("profile gallery effect registers only after its state dependencies are initialized",async()=>{
  const {readFile}=await import("node:fs/promises");
  const source=await readFile(new URL("../App.jsx",import.meta.url),"utf8");
  const start=source.indexOf("useEffect(()=>{let cancelled=false;setGalleryOwner(profilePhotosViewer);");
  const end=source.indexOf("[profilePhotosViewer,galleryRevision]);",start);
  assert.ok(start>=0&&end>start,"Gallery effect must exist");
  for(const name of ["profilePhotosViewer","galleryItems","galleryLoading","taggedGalleryItems","taggedGalleryLoading","galleryOwner","galleryRevision"]){
    const declaration=source.indexOf("const["+name+",");
    assert.ok(declaration>=0&&declaration<start,name+" must be initialized before gallery effect");
  }
  // Evaluate the exact registration expression with mocked React state.
  // A dependency read must succeed synchronously; the effect itself is deferred.
  const registration=source.slice(start,end+"[profilePhotosViewer,galleryRevision]);".length);
  let dependencies;
  const register=new Function("useEffect","profilePhotosViewer","galleryRevision",registration);
  register((callback,deps)=>{assert.equal(typeof callback,"function");dependencies=deps;},null,0);
  assert.deepEqual(dependencies,[null,0]);
});

test("profile preview stops after four records and never retains full original data",async()=>{
  const rows=Array.from({length:100},(_,i)=>({key:String(i).padStart(3,"0"),nodeId:"a",dataUrl:"large-original-"+i,displayThumbnail:"data:image/webp;base64,AAA=",thumbnailVersion:1}));
  const db=galleryDb(rows),preview=await queryGalleryPreview(db,"a");
  assert.equal(preview.length,PROFILE_PREVIEW_LIMIT);
  assert.equal(db.visits.length,PROFILE_PREVIEW_LIMIT);
  assert.deepEqual(preview.map(x=>x.key),["099","098","097","096"]);
  assert.ok(preview.every(x=>!Object.hasOwn(x,"dataUrl")&&x.displayThumbnail));
  assert.equal((await queryGalleryPhotos(galleryDb(rows),"a")).length,100,"Full gallery must remain intact");
});
test("tagged preview has a scan budget even if every tag is ineligible",async()=>{
  const db=galleryDb(Array.from({length:100},(_,i)=>({key:String(i),nodeId:"b",taggedNodeIds:["a"],sourceType:"manual"})));
  assert.deepEqual(await queryGalleryPreview(db,"a",{tagged:true}),[]);
  assert.equal(db.visits.length,PROFILE_PREVIEW_SCAN_LIMIT);
});
test("preview rejects oversized or stale thumbnail data and cancels cleanly",async()=>{
  const db=galleryDb([{key:"1",nodeId:"a",displayThumbnail:"data:image/webp;base64,"+"A".repeat(360000),thumbnailVersion:1},{key:"2",nodeId:"a",displayThumbnail:"data:image/webp;base64,A",thumbnailVersion:0}]);
  assert.ok((await queryGalleryPreview(db,"a")).every(r=>r.displayThumbnail===null));
  const cancelled=galleryDb(records);
  assert.deepEqual(await queryGalleryPreview(cancelled,"a",{cancelled:()=>true}),[]);
  assert.equal(cancelled.visits.length,0);
});
test("profile children use unique stable React keys and mount one preview only",async()=>{
  const {readFile}=await import("node:fs/promises");
  const app=await readFile(new URL("../App.jsx",import.meta.url),"utf8");
  const keys=[];
  for(const component of ["ProfileHeader","ProfileGalleryStrip","ProfileDetails","ProfileActivityRibbon"]){
    const matches=[...app.matchAll(new RegExp("React\\.createElement\\("+component+",\\{key:\"([^\"]+)\"\\+selectedNode\\.id,","g"))];
    assert.equal(matches.length,1,component+" must mount once with a namespaced key");
    keys.push(matches[0][1]);
  }
  assert.equal(new Set(keys).size,keys.length);
  const source=await readFile(new URL("../design/ProfileRedesign.jsx",import.meta.url),"utf8");
  const preview=source.slice(source.indexOf("export function ProfileGalleryStrip"),source.indexOf("export function ProfileDetails"));
  assert.equal((preview.match(/className="ft-profile-photos"/g)||[]).length,1);
  assert.ok(preview.includes("loadProfileGalleryPreview(node.id"));
  assert.ok(!preview.includes("loadGallery("));
  assert.ok(preview.includes("clearTimeout(timer)"));
});

test("missing synced preview repairs only its own original and returns a small derivative",async()=>{
  const record={key:"1",dataUrl:"data:image/png;base64,AAE=",nodeId:"a"};
  const item={key:"1",displayThumbnail:null};
  const thumb="data:image/webp;base64,AAA=",calls=[];
  const db={transaction(store,mode){
    assert.equal(store,"gallery");assert.equal(mode,"readonly");
    const tx={objectStore(){return {get(key){calls.push(key);return {result:record}}}}};
    queueMicrotask(()=>tx.oncomplete());return tx;
  }};
  const opts={makeThumbnail:async src=>{assert.equal(src,record.dataUrl);return thumb},persist:async(database,store,updated)=>{assert.equal(database,db);assert.equal(store,"gallery");assert.equal(updated.dataUrl,record.dataUrl);assert.equal(updated.displayThumbnail,thumb)}};
  assert.deepEqual(await repairGalleryPreviewThumbnail(db,item,opts),{key:"1",displayThumbnail:thumb});
  assert.deepEqual(calls,["1"]);
  await repairGalleryPreviewThumbnail(db,{...item,displayThumbnail:thumb},opts);
  await repairGalleryPreviewThumbnail(db,item,{...opts,cancelled:()=>true});
  assert.deepEqual(calls,["1"],"Cached or cancelled previews must not read originals");
});
test("failed thumbnail generation leaves the original and preview unchanged",async()=>{
  const item={key:"1",displayThumbnail:null};
  const db={transaction(){const tx={objectStore(){return {get(){return {result:{key:"1",dataUrl:"unreadable"}}}}}};queueMicrotask(()=>tx.oncomplete());return tx}};
  assert.deepEqual(await repairGalleryPreviewThumbnail(db,item,{makeThumbnail:async()=>null,persist:async()=>assert.fail("Do not persist failed thumbnails")}),item);
});

test("secondary calendar scan streams dated photos without repeating the owner's journal",async()=>{
 const rows=[{key:"journal",nodeId:"me",sourceType:"daily-journal",date:"2026-12-30T10:00",dataUrl:"image"},{key:"friend",nodeId:"a",sourceType:"manual",captureDate:"2026-12-30T12:00",dataUrl:"image"},{key:"legacy",nodeId:"a",sourceType:"daily-journal",date:"2026-12-30T11:00",dataUrl:"image"},{key:"undated",nodeId:"a",dataUrl:"image"}],batches=[];
 const db={transaction(){const tx={objectStore(){return {openCursor(){const req={};let i=0;const step=()=>queueMicrotask(()=>{let continued=false;req.result=i<rows.length?{value:rows[i++],continue(){continued=true;step()}}:null;req.onsuccess();if(!continued)queueMicrotask(()=>tx.oncomplete())});step();return req}}}};return tx}};
 const result=await queryCalendarGalleryPhotos(db,{batchSize:1,onBatch:items=>batches.push(items.map(p=>p.key))});assert.deepEqual(result.map(p=>p.key),["friend","legacy"]);assert.deepEqual(batches,[["friend"],["legacy"]]);
});
