import test from "node:test";import assert from "node:assert/strict";import {deflateRawSync} from "node:zlib";
import {indexTakeoutZip,readTakeoutEntry,takeoutInventory,isFitActivityFile,crc32} from "./takeoutZip.js";
import {parseFitActivitySegments,dedupeFitIntervals,mergeHistoricalMotion} from "./fitHistory.js";
import {applyTravelEvidence} from "./travelEvidence.js";
import {recordedEvidenceForDay} from "./recognitionEvidence.js";
const fileName="Takeout/Fit/All Data/derived_com.google.activity.segment_example.json";
function makeZip(files){
 const chunks=[],directory=[];let offset=0;
 for(const [name,text,method=0] of files){
  const n=Buffer.from(name),raw=Buffer.from(text),data=method===8?deflateRawSync(raw):raw,crc=crc32(raw),local=Buffer.alloc(30),central=Buffer.alloc(46);
  local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt16LE(method,8);local.writeUInt32LE(crc,14);local.writeUInt32LE(data.length,18);local.writeUInt32LE(raw.length,22);local.writeUInt16LE(n.length,26);
  central.writeUInt32LE(0x02014b50);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(method,10);central.writeUInt32LE(crc,16);central.writeUInt32LE(data.length,20);central.writeUInt32LE(raw.length,24);central.writeUInt16LE(n.length,28);central.writeUInt32LE(offset,42);
  chunks.push(local,n,data);directory.push(central,n);offset+=30+n.length+data.length;
 }
 const e=Buffer.alloc(22),cd=Buffer.concat(directory);e.writeUInt32LE(0x06054b50);e.writeUInt16LE(files.length,8);e.writeUInt16LE(files.length,10);e.writeUInt32LE(cd.length,12);e.writeUInt32LE(offset,16);
 return new Blob([...chunks,cd,e]);
}
test("ZIP index lists categories without extracting and reads only selected entries",async()=>{
 const zip=makeZip([[fileName,'{"Data Points":[]}',8],["Takeout/Google Pay/private.json","private"],["../unsafe.json","skip"]]);
 const progress=[];const entries=await indexTakeoutZip(zip,(done,total)=>progress.push([done,total]));assert.deepEqual(progress.at(-1),[3,3]);assert.equal(entries.length,2);assert.equal(takeoutInventory(entries).find(r=>r.name==="Fit").supported,1);assert.equal(takeoutInventory(entries).find(r=>r.name==="Google Pay").supported,0);assert.equal(await readTakeoutEntry(zip,entries[0]),'{"Data Points":[]}');
 await assert.rejects(()=>readTakeoutEntry(zip,{...entries[0],crc:0}),/integrity/);
 await assert.rejects(()=>indexTakeoutZip(new Blob(["broken"])),/complete ZIP/);
 assert.ok(isFitActivityFile("Takeout/Fit/All Data/raw_com.google.activity.segment.json"));
 assert.ok(!isFitActivityFile("Takeout/Fit/All Data/raw_com.google.activity.sample.json"));
});
const day="2026-12-07",begin=+new Date(day+"T00:00:00"),at=m=>begin+m*60000,nanos=m=>String(BigInt(at(m))*1000000n);
const p=(a,b,code)=>({dataTypeName:"com.google.activity.segment",startTimeNanos:nanos(a),endTimeNanos:nanos(b),fitValue:[{value:{intVal:code}}]});
test("Fit export intervals deduplicate, split at midnight and stay separate from live evidence",()=>{
 const rows=parseFitActivitySegments({"Data Points":[p(480,510,0),p(480,510,0),p(1430,1450,7),p(0,20,99),{...p(0,20,1),dataTypeName:"com.google.activity.sample"}]},at(1500));
 assert.equal(rows.length,3);assert.equal(rows[0].mode,"vehicle");assert.equal(rows[1].end,at(1440));assert.equal(rows[2].start,at(1440));assert.equal(dedupeFitIntervals([...rows,...rows]).length,3);
 const live=[{start:at(480),end:at(510),mode:"walking"}];assert.equal(mergeHistoricalMotion(live,rows).filter(r=>r.mode==="vehicle").length,0);
 assert.equal(applyTravelEvidence(day,[{start:480,end:510,mode:"unknown"}],[],rows)[0].evidence,"Historical Google Fit activity");
 assert.equal(recordedEvidenceForDay(day,{nativeIntervals:live,fitIntervals:rows},[],[],at(1500)).filter(r=>r.source==="fit").length,2);
});

import {summarizeFitMotion} from "./adventureStorage.js";
test("Fit saved summary counts persisted intervals and ignores empty days",()=>{
 assert.deepEqual(summarizeFitMotion([{day:"2026-12-07",rows:[{},{}]},{day:"2022-04-29",rows:[{}]},{day:"2026-12-08",rows:[]}]),{rows:3,days:2,firstDay:"2022-04-29",lastDay:"2026-12-07"});
 assert.deepEqual(summarizeFitMotion([]),{rows:0,days:0,firstDay:null,lastDay:null});
});
