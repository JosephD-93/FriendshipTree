import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {verifiedPackEntries,readPackedHistory} from "./recordHistoryPack.js";
const hash=async value=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
const build=async()=>{
 const rows=Array.from({length:64},(_,i)=>({id:"r"+i,name:"records-v1-tasks-r"+i+".json",version:"1",value:{version:1,kind:"record-collection",seedId:"seed",collection:"tasks",parent:i?"r"+(i-1):null,records:[{id:"t",text:String(i)}]}}));
 for(const r of rows)r.sha256=await hash(r.value);
 const files=rows.map(({id,name,version,sha256})=>({id,name,version,sha256Checksum:sha256}));
 return {pack:{version:1,kind:"record-history-pack",seedId:"seed",collection:"tasks",entries:rows},files};
};
test("history pack validates every original version and checksum",async()=>{
 const {pack,files}=await build(),scope={seed:"seed",collection:"tasks",files,hash};
 assert.equal((await verifiedPackEntries(pack,scope)).length,64);
 const bad=structuredClone(pack);bad.entries[2].value.records[0].text="tampered";
 await assert.rejects(verifiedPackEntries(bad,scope),/does not match/);
 await assert.rejects(verifiedPackEntries(pack,{...scope,files:files.slice(1)}),/does not match/);
 await assert.rejects(verifiedPackEntries(pack,{...scope,files:files.map((f,i)=>i===0?{...f,version:"2"}:f)}),/does not match/);
 await assert.rejects(verifiedPackEntries(pack,{...scope,seed:"other"}),/Invalid/);
});
test("small histories and failed optional listings still use originals",async()=>{
 const {files}=await build(),calls=[];
 const readOriginal=async rows=>{calls.push(rows.length);return rows.map(f=>({id:f.id,value:{}}));};
 const args={request:async()=>{throw Error("offline");},folder:"folder",seed:"seed",collection:"tasks",readOriginal};
 assert.equal((await readPackedHistory({...args,files:files.slice(0,5)})).length,5);
 assert.equal((await readPackedHistory({...args,files})).length,64);
 assert.deepEqual(calls,[5,64]);
});

test("valid cloud bundle serves original packets without individual downloads; bad bundle falls back",async()=>{
 const {pack,files}=await build(),packFile={id:"bundle",name:"record-history-pack-v1-tasks-bundle.json",size:"1234",createdTime:"2026-12-12"};
 if(!globalThis.crypto?.subtle)return;
 const read=async value=>{
  const originals=[];
  const request=async url=>{
   if(url.includes("?alt=media"))return value;
   const q=new URL(url).searchParams.get("q");
   if(q.includes("record-history-pack"))return {files:[packFile]};
   return {files};
  };
  const result=await readPackedHistory({request,folder:"folder",seed:"seed",collection:"tasks",files,readOriginal:async subset=>{originals.push(...subset);return subset.map(f=>({id:f.id,value:pack.entries.find(e=>e.id===f.id).value}));}});
  return {result,originals};
 };
 const good=await read(pack);assert.equal(good.result.length,64);assert.equal(good.originals.length,0);
 const bad=structuredClone(pack);bad.entries[0].value.records[0].text="corrupt";
 const fallback=await read(bad);assert.equal(fallback.result.length,64);assert.equal(fallback.originals.length,64);
});
