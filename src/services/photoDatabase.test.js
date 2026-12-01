import test from "node:test";
import assert from "node:assert/strict";
import {queryGalleryPhotos,queryProfilePhotos,openPhotoDatabase,PHOTO_DB_VERSION} from "./photoDatabase.js";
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
  const calls=[];
  return {calls,transaction(storeName,mode){
    assert.equal(storeName,"gallery");assert.equal(mode,"readonly");
    const tx={objectStore(){return {index(name){calls.push(name);return {openCursor(owner){
      const matched=rows.filter(r=>name==="byOwner"?r.nodeId===owner:r.taggedNodeIds?.includes(owner));
      const req={result:null};let i=0;
      const advance=()=>queueMicrotask(()=>{
        let continued=false;req.result=i<matched.length?{value:matched[i++],continue(){continued=true;advance();}}:null;
        req.onsuccess();if(!continued)queueMicrotask(()=>tx.oncomplete());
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
