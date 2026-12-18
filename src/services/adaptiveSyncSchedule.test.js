import test from "node:test";
import assert from "node:assert/strict";
import {nextSyncDelay,nextWakeAt,eligibleRecordGroups,SYNC_DELAY} from "./adaptiveSyncSchedule.js";
test("idle checks back off, edits and transfers accelerate, failures remain bounded",()=>{
 assert.equal(nextSyncDelay({result:{ok:true},previous:60000}),120000);
 assert.equal(nextSyncDelay({result:{ok:true},previous:900000}),900000);
 assert.equal(nextSyncDelay({result:{ok:true,recordResults:[{sent:1}]},previous:900000}),60000);
 assert.equal(nextSyncDelay({result:{ok:true},dirty:true}),30000);
 assert.equal(nextSyncDelay({result:{ok:false},failures:0}),60000);
 assert.equal(nextSyncDelay({result:{ok:false},failures:8}),300000);
});
test("edit and resume requests respect minimum spacing and retry floor",()=>{
 assert.equal(nextWakeAt({now:100000,lastStarted:95000,requested:10000}),125000);
 assert.equal(nextWakeAt({now:100000,lastStarted:0,requested:3000,notBefore:200000}),200000);
});
test("automatic records require prior complete linking and existing consent",()=>{
 const m=new Map(),storage={getItem:k=>m.get(k)||null},groups={planner:["tasks","events"],health:["sleep"],habits:["habitState"]},account="a";
 const add=c=>m.set("friendshiptree_record_sync_v1:a:"+c,JSON.stringify({seedId:"seed",head:null}));
 add("tasks");add("sleep");add("habitState");
 assert.deepEqual(eligibleRecordGroups({storage,account,groups}),[]);
 add("events");m.set("friendshiptree_health_sync_consent:a","1");
 assert.deepEqual(eligibleRecordGroups({storage,account,groups}),["planner","health"]);
 assert.deepEqual(eligibleRecordGroups({storage,account:"b",groups}),[]);
});

import {handoffDelay,chooseAutomaticGroup} from "./adaptiveSyncSchedule.js";
test("automatic sessions yield to the other device and stagger retry timing",()=>{
 assert.equal(handoffDelay({result:{ok:true},random:0}),60000);
 assert.equal(handoffDelay({result:{ok:true},random:1}),90000);
 assert.equal(handoffDelay({result:{ok:false},random:0}),45000);
});
test("automatic records rotate without monopolising the session",()=>{
 const groups=["planner","health","habits"];let cursor=0;const visited=[];
 for(let i=0;i<4;i++){const result=chooseAutomaticGroup(groups,cursor);visited.push(result.group);cursor=result.next;}
 assert.deepEqual(visited,["planner","health","habits","planner"]);assert.equal(chooseAutomaticGroup([],cursor).group,null);
});

test("expanded nutrition sync requires explicit consent and all collections linked",()=>{const m=new Map(),storage={getItem:k=>m.get(k)??null},account="a",groups={nutrition:["food","foodLogs","foodLibrary","drinkPresets","cronometer"]};m.set("friendshiptree_nutrition_sync_consent:a","1");for(const c of groups.nutrition)m.set("friendshiptree_record_sync_v1:a:"+c,JSON.stringify({seedId:"seed",head:null}));assert.deepEqual(eligibleRecordGroups({storage,account,groups}),[]);m.set("friendshiptree_nutrition_v2_sync_consent:a","1");assert.deepEqual(eligibleRecordGroups({storage,account,groups}),["nutrition"]);m.delete("friendshiptree_record_sync_v1:a:cronometer");assert.deepEqual(eligibleRecordGroups({storage,account,groups}),[]);});
