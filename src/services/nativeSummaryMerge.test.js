import test from "node:test";
import assert from "node:assert/strict";
import {decodeCollection,planCollection} from "./recordExchangeCore.js";
const id="2026-12-11",date1=id+"T10:00:00Z",date2=id+"T11:00:00Z";
const row=(value,lastFetched=date1)=>({id,value:{...value,lastFetched}});
const journal=(remote,base=null)=>decodeCollection([...(base?[{id:"base",value:{version:1,kind:"record-collection",seedId:"seed",collection:"nativeHealth",parent:null,records:[base]}}]:[]),{id:"r",value:{version:1,kind:"record-collection",seedId:"seed",collection:"nativeHealth",parent:base?"base":null,records:[remote]}}],"seed","nativeHealth");
const plan=(local,remote,base=null,choices)=>planCollection({local:[local],journal:journal(remote,base),baseHead:base?"base":null,collection:"nativeHealth",choices});
test("independent measurements combine without summing and timestamp-only differences reconcile",()=>{
 let p=plan(row({steps:2000}),row({heartRate:70},date2));assert.equal(p.ok,true);assert.deepEqual(p.records[0].value,{steps:2000,heartRate:70,lastFetched:date2});
 p=plan(row({steps:2000}),row({steps:2000},date2));assert.equal(p.ok,true);assert.equal(p.records[0].value.steps,2000);
});
test("overlapping step counts and dated history require independent choices",()=>{
 const local=row({steps:2000,stepsHistory:[{date:id,value:2000},{date:"2026-12-10",value:8000}]}),remote=row({steps:3000,stepsHistory:[{date:id,value:3000},{date:"2026-12-09",value:4000}],heartRate:70},date2);
 const p=plan(local,remote);assert.equal(p.ok,false);assert.equal(p.conflicts.length,2);
 assert.deepEqual(p.conflicts.map(c=>c.path),[[id,"steps"],[id,"stepsHistory",id]]);
 const q=plan(local,remote,null,Object.fromEntries(p.conflicts.map(c=>[c.id,"local"])));assert.equal(q.ok,true);assert.equal(q.records[0].value.steps,2000);assert.deepEqual(q.records[0].value.stepsHistory,[{date:"2026-12-09",value:4000},{date:"2026-12-10",value:8000},{date:id,value:2000}]);assert.equal(q.records[0].value.heartRate,70);
});
test("common revision combines independent edits but does not mix related sleep fields",()=>{
 const base=row({steps:100,sleep:360,sleepStages:{deep:40}}),local=row({steps:200,sleep:360,sleepStages:{deep:40}}),remote=row({steps:100,sleep:420,sleepStages:{deep:50}},date2);
 const p=plan(local,remote,base);assert.equal(p.ok,true);assert.equal(p.records[0].value.steps,200);assert.equal(p.records[0].value.sleep,420);
 const q=plan(row({sleep:400,sleepStages:{deep:40}}),remote,base);assert.equal(q.ok,false);assert.ok(q.conflicts.some(c=>c.path[1]==="sleep"));
});

import {healthConflictSummary} from "./nativeSummaryMerge.js";
test("measured sleep beats null even when a newer cache alone changed",()=>{
 const base=row({sleep:401,sleepStages:{deep:0,light:0,rem:0,awake:0}});
 const remote=row({sleep:null,sleepStages:null,sleepSegments:null},date2);
 for(const p of [plan(base,remote),plan(base,remote,base)]){assert.equal(p.ok,true);assert.equal(p.records[0].value.sleep,401);}
 assert.deepEqual(healthConflictSummary([id,"sleep"],base.value),["6h 41m","Sleep stages unavailable"]);
});
test("legacy zero history placeholders never erase positive readings",()=>{
 const local=row({stepsHistory:[{date:id,value:10791}]}),remote=row({stepsHistory:[{date:id,value:0}]},date2);
 assert.equal(plan(local,remote).records[0].value.stepsHistory[0].value,10791);
 assert.deepEqual(healthConflictSummary([id,"stepsHistory",id],{date:id,value:10791}),["10,791 steps"]);
});
