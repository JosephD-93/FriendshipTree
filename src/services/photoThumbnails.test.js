import test from "node:test";
import assert from "node:assert/strict";
import {displayPhoto,withPhotoThumbnail,rememberPhotoThumbnails,profileDisplayRecords,restoreProfileNodes,persistPhotoThumbnail,fillPhotoThumbnails} from "./photoThumbnails.js";
const a="data:image/png;base64,AAE=",b="data:image/png;base64,AAI=",thumb="data:image/webp;base64,AAA=";
test("local thumbnail is separate from the original image and remembered on startup",async()=>{
  const record={nodeId:"a",dataUrl:a,taggedNodeIds:["b"]};
  const next=await withPhotoThumbnail(record,async()=>thumb);
  assert.equal(next.dataUrl,a);
  assert.equal(next.displayThumbnail,thumb);
  assert.deepEqual(next.taggedNodeIds,["b"]);
  assert.equal(record.displayThumbnail,undefined);
  assert.equal(displayPhoto(a),thumb);
  const c="data:image/png;base64,AAA=";
  rememberPhotoThumbnails([{dataUrl:c,displayThumbnail:thumb,thumbnailVersion:1}]);
  assert.equal(displayPhoto(c),thumb);
});
test("a replacement never inherits a previous thumbnail; failure keeps the original",async()=>{
  const result=await withPhotoThumbnail({nodeId:"a",dataUrl:b,displayThumbnail:thumb,thumbnailVersion:1},async()=>{throw Error("decode failed")});
  assert.deepEqual(result,{nodeId:"a",dataUrl:b});
  assert.equal(displayPhoto(b),b);
});
test("profile selection matches existing last-array-photo semantics, without using original crop sources",()=>{
  const records=[{nodeId:"a_photo_10",dataUrl:b},{nodeId:"a_photo_2",dataUrl:a},{nodeId:"a",dataUrl:a},{nodeId:"a_orig",dataUrl:a},{nodeId:"b",dataUrl:b}];
  assert.deepEqual(profileDisplayRecords(records).map(r=>r.nodeId),["a_photo_10","b"]);
  const nodes=[{id:"a",label:"Alex"},{id:"b",label:"Sam"},{id:"c",label:"Untouched"}];
  const restored=restoreProfileNodes(nodes,records);
  assert.equal(restored[0].label,"Alex");
  assert.equal(restored[0].img,b);
  assert.deepEqual(restored[0].photos.map(p=>p.cropped),[a,b]);
  assert.equal(restored[0].activePhotoIdx,1);
  assert.equal(restored[1].img,b);
  assert.strictEqual(restored[2],nodes[2]);
});
function fakeDb(initial){
  let value=initial,writes=0;
  return {get value(){return value},get writes(){return writes},transaction(){
    const tx={objectStore(){return {get(){const req={result:value};queueMicrotask(()=>{req.onsuccess();queueMicrotask(()=>tx.oncomplete());});return req;},put(next){value=next;writes++;}};}};
    return tx;
  }};
}
test("background persistence preserves new tags and never resurrects or replaces an image",async()=>{
  const old={key:"g",dataUrl:a,displayThumbnail:thumb,thumbnailVersion:1};
  const same=fakeDb({key:"g",dataUrl:a,taggedNodeIds:["new"]});
  await persistPhotoThumbnail(same,"gallery",old);
  assert.deepEqual(same.value.taggedNodeIds,["new"]);assert.equal(same.value.displayThumbnail,thumb);
  const changed=fakeDb({key:"g",dataUrl:b});await persistPhotoThumbnail(changed,"gallery",old);assert.equal(changed.writes,0);
  const removed=fakeDb(undefined);await persistPhotoThumbnail(removed,"gallery",old);assert.equal(removed.writes,0);
});
test("existing thumbnails require no decoding and cancelled work does not write",async()=>{
  const record={nodeId:"a",dataUrl:a,displayThumbnail:thumb,thumbnailVersion:1};
  const db=fakeDb(record);
  assert.equal(await fillPhotoThumbnails(db,"photos",[record],{makeThumbnail:async()=>{throw Error("should not decode")}}),false);
  assert.equal(await fillPhotoThumbnails(db,"photos",[{nodeId:"a",dataUrl:a}],{cancelled:()=>true}),false);
  assert.equal(db.writes,0);
});
