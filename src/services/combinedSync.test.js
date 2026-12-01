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
