import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
import {newPhotoBatch,advancePhotoBatch,photoBatchRemaining} from "./photoImportBatch.js";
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
