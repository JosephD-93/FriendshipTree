import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
import {newPhotoBatch,advancePhotoBatch,photoBatchRemaining,saveVerifiedPhotoAt,preferredJournalPhotoTime,journalPhotoReady,retryPhotoRead} from "./photoImportBatch.js";
test("multi-photo import preserves order, independently saves/skips and releases processed files",()=>{
 const a={name:"a"},b={name:"b"},c={name:"c"},initial=newPhotoBatch([a,b,c]);
 const first=advancePhotoBatch(initial,"saved");
 assert.equal(first.files[0],null);assert.equal(first.files[first.index],b);assert.equal(photoBatchRemaining(first),2);
 const second=advancePhotoBatch(first,"skipped");assert.equal(second.files[second.index],c);
 const done=advancePhotoBatch(second,"saved");assert.equal(photoBatchRemaining(done),0);assert.equal(done.saved,2);assert.equal(done.skipped,1);assert.deepEqual(done.files,[null,null,null]);
 assert.equal(advancePhotoBatch(done,"saved"),done);assert.equal(advancePhotoBatch(initial,"failed"),initial);assert.equal(initial.files[0],a);
});
test("journal importer selects multiple images and only calls completion when the queue is finished",()=>{
 const source=readFileSync(new URL("./CalendarPhotoImport.jsx",import.meta.url),"utf8");parse(source,{sourceType:"module",plugins:["jsx"]});
 assert.match(source,/type="file" multiple accept="image\/\*"/);
 assert.match(source,/if\(photoBatchRemaining\(next\)\)void pick\(next.files\[next.index\]\);else\{setBusy\(false\);if\(next.saved>0\)onSaved\?\.\(\)/);
 assert.match(source,/await onPhoto\(/);assert.match(source,/advance\("saved"\)/);
 assert.match(source,/journalTimeSource:draft.source,photoLocationEvidence:draft.useGps/);
});

test("bulk confirmation removes verified images without discarding uncertain photos",()=>{
 const a={name:"amber1"},b={name:"green1"},c={name:"amber2"},d={name:"green2"};
 let batch=newPhotoBatch([a,b,c,d]);batch=saveVerifiedPhotoAt(batch,1);batch=saveVerifiedPhotoAt(batch,3);
 assert.deepEqual(batch.files,[null,null,a,c]);assert.equal(batch.index,2);assert.equal(batch.saved,2);assert.equal(batch.skipped,0);
 assert.equal(photoBatchRemaining(batch),2);assert.equal(saveVerifiedPhotoAt(batch,0),batch);
});
test("capture date takes precedence over the selected day and estimates need explicit confirmation",()=>{
 const selected={source:"selected-time",stamp:"2026-12-30T09:00"},capture={source:"capture",stamp:"2026-12-28T09:00"};
 assert.equal(preferredJournalPhotoTime([selected,capture]),capture);
 assert.equal(preferredJournalPhotoTime([selected]),selected);
 assert.equal(preferredJournalPhotoTime([{source:"file-modified",stamp:"2026-12-30T09:00"}]),undefined);
 assert.equal(journalPhotoReady({...selected,confirmed:false}),false);assert.equal(journalPhotoReady({...capture,confirmed:true}),true);assert.equal(journalPhotoReady({stamp:"",confirmed:true}),false);
});
test("bulk save checks actual capture metadata, not the selected or manually estimated date",()=>{
 const source=readFileSync(new URL("./CalendarPhotoImport.jsx",import.meta.url),"utf8");
 assert.match(source,/info.source!=="capture"\|\|!info.capture\|\|!journalPhotoReady\(info\)/);
 assert.match(source,/await onPhoto\(info.stamp.slice\(0,10\)/);
 assert.match(source,/saveVerifiedPhotoAt\(batchRef.current,index\)/);
 assert.match(source,/confirmed:preferred\?\.source==="capture"/);
});

test("transient photo reads retry without repeating any save",async()=>{let attempts=0;const pauses=[];const result=await retryPhotoRead(async()=>{if(++attempts<3)throw Error("temporary read error");return "image";},{pause:async ms=>pauses.push(ms)});assert.equal(result,"image");assert.equal(attempts,3);assert.deepEqual(pauses,[120,240]);await assert.rejects(()=>retryPhotoRead(async()=>{throw Error("permanent")},{attempts:2,pause:async()=>{}}),/permanent/);});
