import test from "node:test";import assert from "node:assert/strict";
import {archiveSleepSegments,rememberSleep,readSleepArchive,measuredSleepWindow} from "./sleepArchive.js";
import {sleepBlocks} from "./dailyActivityModel.js";
const old=[{start:"2026-12-04T23:00:00",end:"2026-12-05T02:00:00",state:"light"},{start:"2026-12-05T02:00:00",end:"2026-12-05T07:00:00",state:"asleep"}],recent=[{start:"2026-12-05T23:30:00",end:"2026-12-06T07:15:00",state:"asleep"}];
test("new sleep sync preserves yesterday's overnight stages, even with empty later queries",()=>{const initial=archiveSleepSegments({},old),updated=archiveSleepSegments(initial,recent);assert.deepEqual(updated["2026-12-05"],old);assert.deepEqual(updated["2026-12-06"],recent);assert.deepEqual(archiveSleepSegments(updated,[]),updated);assert.equal(sleepBlocks({sleepSegments:updated["2026-12-05"]},"2026-12-05",{waketime:"2026-12-05T08:00:00",mins:400})[0].estimated,undefined);});
test("stored history survives reload and deduplicates repeated queries",()=>{const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};rememberSleep(storage,old);rememberSleep(storage,recent);rememberSleep(storage,old);assert.deepEqual(readSleepArchive(storage)["2026-12-05"],old);});
test("selected date query covers the preceding evening and stops at now",()=>{const now=+new Date("2026-12-06T08:00:00"),window=measuredSleepWindow("2026-12-06",now);assert.equal(window.startDate,new Date("2026-12-05T12:00:00").toISOString());assert.equal(window.endDate,new Date(now).toISOString());});

test("sleep sample normalization retains explicit source identifiers and equivalent duplicates retain provenance",async()=>{
 const {normalizeSleepSamples,mergeSleepSegments}=await import("./sleepArchive.js");
 const [a]=normalizeSleepSamples([{startDate:"2026-12-11T01:00:00Z",endDate:"2026-12-11T02:00:00Z",sleepState:"deep",sourceId:"app.a"}]);
 const [b]=normalizeSleepSamples([{...a,sourceId:"app.b"}]);
 assert.deepEqual(a.origins,["health-connect:app.a"]);
 assert.deepEqual(mergeSleepSegments([a],[b]),[{...a,origins:["health-connect:app.a","health-connect:app.b"]}]);
 assert.equal(normalizeSleepSamples([{...a,origins:undefined,sourceName:"Unknown"}])[0].origins,undefined);
});
