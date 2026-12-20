import test from "node:test";
import assert from "node:assert/strict";
import {photoNetworkAllowed,runCombinedSync} from "./combinedSync.js";
test("mobile data or unknown network cannot pass Wi-Fi-only policy",async()=>{
  for(const readNetwork of [async()=>({wifi:false,validated:true}),async()=>({wifi:true,validated:false}),async()=>({}),async()=>{throw Error("unknown");}])assert.equal(await photoNetworkAllowed({readNetwork}),false);
  assert.equal(await photoNetworkAllowed({readNetwork:async()=>({wifi:true,validated:true})}),true);
  assert.equal(await photoNetworkAllowed({wifiOnly:false,online:true}),true);
  assert.equal(await photoNetworkAllowed({wifiOnly:false,online:false}),false);
});
test("data is synced first and photos are deferred on mobile data",async()=>{
  const order=[];const result=await runCombinedSync({syncData:async()=>{order.push("data");return {ok:true};},allowPhotos:async()=>{order.push("network");return false;},syncPhotos:async()=>{order.push("photos");return {ok:true};}});
  assert.deepEqual(order,["data","network"]);assert.equal(result.photosDeferred,true);
});
test("failed data exchange stops photo exchange",async()=>{
  let called=false;const result=await runCombinedSync({syncData:async()=>({ok:false,message:"Account expired"}),allowPhotos:async()=>true,syncPhotos:async()=>{called=true;}});
  assert.equal(called,false);assert.equal(result.ok,false);assert.equal(result.message,"Account expired");
});
test("successful data and photo exchange is sequential and partial issues remain visible",async()=>{
  const order=[];const r=await runCombinedSync({syncData:async()=>{order.push("data");return {ok:true};},allowPhotos:async()=>true,syncPhotos:async()=>{order.push("photos");return {ok:true,issues:2};}});
  assert.deepEqual(order,["data","photos"]);assert.equal(r.issues,2);assert.match(r.message,/attention/);
});
test("photo failure does not hide completed data sync",async()=>{
  const r=await runCombinedSync({syncData:async()=>({ok:true}),allowPhotos:async()=>true,syncPhotos:async()=>({ok:false,message:"Wi-Fi disconnected"})});
  assert.equal(r.ok,false);assert.equal(r.dataSynced,true);assert.match(r.message,/Wi-Fi disconnected/);
});

test("maps-only skips people and photos",async()=>{const calls=[];const r=await runCombinedSync({selected:["maps"],syncData:async()=>{throw Error("unexpected people sync")},syncLocations:async()=>{calls.push("maps");return {sent:1,received:0}},allowPhotos:async()=>{throw Error("unexpected photo network check")},syncPhotos:async()=>{throw Error("unexpected photos")}});assert.equal(r.ok,true);assert.deepEqual(calls,["maps"]);assert.equal(r.dataSent,1);assert.equal(r.dataSynced,false);});
test("photos-only skips data and locations",async()=>{const r=await runCombinedSync({selected:["photos"],syncData:async()=>{throw Error("unexpected")},syncLocations:async()=>{throw Error("unexpected")},allowPhotos:async()=>true,syncPhotos:async()=>({ok:true,uploaded:1})});assert.equal(r.ok,true);assert.equal(r.uploaded,1);assert.equal(r.dataSynced,false);});
test("empty selection never syncs",async()=>{assert.equal((await runCombinedSync({selected:[]})).ok,false)});

test("manual record groups can sync independently without people or photos",async()=>{const calls=[];const r=await runCombinedSync({selected:["planner","wellbeing"],syncData:async()=>{throw Error("unexpected")},syncRecords:async g=>{calls.push(g);return {ok:true,sent:2,received:1};}});assert.deepEqual(calls,["planner","wellbeing"]);assert.equal(r.ok,true);assert.equal(r.dataSent,4);assert.equal(r.dataReceived,2);});

test("health, food and habits can be selected without other data",async()=>{const calls=[];const r=await runCombinedSync({selected:["health","nutrition","habits"],syncRecords:async g=>{calls.push(g);return {ok:true,sent:1,received:2}}});assert.equal(r.ok,true);assert.deepEqual(calls,["health","nutrition","habits"]);assert.equal(r.dataSent,3);assert.equal(r.dataReceived,6);});

test("a record conflict does not prevent unrelated selected record groups or photos",async()=>{const calls=[];const r=await runCombinedSync({selected:["planner","nutrition","photos"],syncRecords:async g=>{calls.push(g);return g==="planner"?{ok:false,message:"Conflict"}:{ok:true,sent:1,received:0}},allowPhotos:async()=>true,syncPhotos:async()=>{calls.push("photos");return {ok:true,uploaded:1}}});assert.deepEqual(calls,["planner","nutrition","photos"]);assert.equal(r.ok,false);assert.equal(r.photosSynced,true);assert.equal(r.dataSent,1);assert.match(r.message,/Conflict/);});

test("reviewed Adventure corrections and watch journal are independently selectable",async()=>{const calls=[];const r=await runCombinedSync({selected:["adventure","journals"],syncRecords:async g=>{calls.push(g);return {ok:true,sent:1,received:1}}});assert.deepEqual(calls,["adventure","journals"]);assert.equal(r.ok,true);assert.equal(r.dataSent,2);});

test("appearance preferences may be synchronised without other categories",async()=>{const calls=[];const r=await runCombinedSync({selected:["preferences"],syncRecords:async g=>{calls.push(g);return {ok:true,sent:1}}});assert.equal(r.ok,true);assert.deepEqual(calls,["preferences"]);});

test("unsupported selections and missing handlers cannot return up to date or begin partial writes",async()=>{let writes=0;for(const selected of [["people","unknown"],["people","maps"],["people","photos"],["people","health"]]){const r=await runCombinedSync({selected,syncData:async()=>{writes++;return {ok:true}}});assert.equal(r.ok,false);}assert.equal(writes,0);});
test("location needs a receipt and photo exceptions preserve completed transfer totals",async()=>{const done=[];const r=await runCombinedSync({selected:["nutrition","maps"],syncRecords:async()=>({ok:true,sent:3,received:2}),syncLocations:async()=>undefined,onDone:id=>done.push(id)});assert.equal(r.ok,false);assert.equal(r.dataSent,3);assert.equal(r.dataReceived,2);assert.deepEqual(done,["nutrition"]);const p=await runCombinedSync({selected:["health","photos"],syncRecords:async()=>({ok:true,sent:2,received:4}),allowPhotos:async()=>true,syncPhotos:async()=>{throw Error("connection lost")}});assert.equal(p.ok,false);assert.equal(p.dataSent,2);assert.equal(p.dataReceived,4);assert.match(p.message,/connection lost/);});
