import test from "node:test";import assert from "node:assert/strict";
import {createNativePhotoAccess,photoIssueLabel} from "./nativePhotoAccess.js";
const a="data:image/png;base64,AAE=",b="data:image/png;base64,AAI=";
test("native-first read verifies current content, not an old key association",async()=>{
  const calls=[],record={nodeId:"a",dataUrl:a};
  const native={readBlob:async p=>{calls.push(p);return {found:true,dataUrl:a};}};
  const access=createNativePhotoAccess({native});
  assert.deepEqual(await access.read(record),record);
  const changed={...record,dataUrl:b};assert.strictEqual(await access.read(changed),changed);
  assert.notEqual(calls[0].id,calls[1].id);
});
test("missing, unreadable or disabled native reads keep original image",async()=>{
  const record={nodeId:"a",dataUrl:a};
  for(const native of [{readBlob:async()=>({found:false})},{readBlob:async()=>{throw Error("disk error");}},{readBlob:async()=>({found:true,dataUrl:b})}]){
    assert.strictEqual(await createNativePhotoAccess({native}).read(record),record);
  }
  let called=false;
  assert.strictEqual(await createNativePhotoAccess({native:{readBlob:async()=>{called=true;}},prefer:()=>false}).read(record),record);
  assert.equal(called,false);
});
test("new images are verified in native storage while original legacy record remains intact",async()=>{
  const record={key:"g",nodeId:"a",dataUrl:a,taggedNodeIds:["b"]};let written;
  const access=createNativePhotoAccess({native:{storeBlob:async p=>{written=p;return {verified:true};}}});
  assert.strictEqual(await access.save(record),record);assert.equal(written.dataUrl,a);
  assert.equal(written.bytes,2);assert.match(written.id,/^sha256-/);
  const failed=createNativePhotoAccess({native:{storeBlob:async()=>{throw Error("disk full");}}});
  assert.strictEqual(await failed.save(record),record);
});
test("diagnostic labels identify profile slots and match longest gallery owner ID",()=>{
  const people=[{id:"node",label:"Other"},{id:"node_1",label:"Alex"}];
  assert.equal(photoIssueLabel({store:"photos",key:"node_1_photo_0"},people),"Alex · Profile photo 1");
  assert.equal(photoIssueLabel({store:"gallery",key:"node_1_123"},people),"Alex · Gallery photo");
  assert.equal(photoIssueLabel({store:"photos",key:"unmatched"},people),"Unknown person · Profile photo");
});
