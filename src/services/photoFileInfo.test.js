import test from "node:test";
import assert from "node:assert/strict";
import {inspectPhoto,metadataFromFile,photoFileMetadata} from "./photoFileInfo.js";
import {restoreProfileNodes} from "./photoThumbnails.js";
import {makePhotoRef,validateRef,recordFromRef} from "./photoLibraryCore.js";
test("older photos expose actual stored MIME and signature without inventing dates",()=>{
  const info=inspectPhoto({key:"person_1796130000000_abc",dataUrl:"data:image/jpeg;base64,iVBORw0KGgo="});
  assert.equal(info.declared,"image/jpeg");
  assert.equal(info.detected,"image/png");
  assert.equal(info.storedBytes,8);
  assert.equal(info.imported,new Date(1796130000000).toISOString());
  assert.equal(info.capture,"");assert.equal(info.filename,"");
  assert.match(info.diagnosis,/does not match/);
});
test("invalid data is described without guessing it is JPEG",()=>{
  assert.equal(inspectPhoto({dataUrl:"data:image/heic;base64,!!"}).detected,"Unknown");
  assert.match(inspectPhoto({dataUrl:"data:image/heic;base64,!!"}).diagnosis,/invalid/);
  assert.match(inspectPhoto({}).diagnosis,/No image data/);
});
test("original filename, modified time, MIME and size remain independent of capture date",()=>{
  const data=metadataFromFile({name:"IMG_1234.HEIC",type:"image/heic",size:1234,lastModified:1700000000000});
  const info=inspectPhoto({...data,dataUrl:"data:image/png;base64,iVBORw0KGgo="});
  assert.equal(info.filename,"IMG_1234.HEIC");
  assert.equal(info.originalMime,"image/heic");
  assert.equal(info.originalSize,"1234");
  assert.equal(info.modified,new Date(1700000000000).toISOString());
  assert.equal(info.capture,"");
  assert.deepEqual(photoFileMetadata({...data,extra:"discard"}),data);
});
test("profile metadata survives restoration and optional sync transfer",async()=>{
  const record={nodeId:"a_photo_0",dataUrl:"data:image/png;base64,iVBORw0KGgo=",originalFilename:"test.png",originalMime:"image/png"};
  const restored=restoreProfileNodes([{id:"a"}],[record]);
  assert.equal(restored[0].photos[0].originalFilename,"test.png");
  assert.equal(restored[0].photos[0].photoRecordKey,"a_photo_0");
  const ref=await validateRef(await makePhotoRef("photos",record,new Set(["a"])));
  assert.equal(recordFromRef(ref,"a_photo_1",record.dataUrl).originalFilename,"test.png");
});
