import test from "node:test";import assert from "node:assert/strict";
import {canonical,placeSnapshot,readAssignmentJournal,planAssignments,assignmentBaseline,applyAssignments,chunkRecords,packetHash,validateBulk} from "./locationSyncCore.js";
const seed="seed",place=(id,name)=>({id,name,status:"recognised",lat:53,lng:-2,personIds:["person1"],aliases:[id]});
const entry=(id,changes)=>({id,value:{version:1,seedId:seed,kind:"location-assignments",changes}});
const change=(key,value,parents=[])=>({key,value,parents});
test("initial linking imports missing assignments and publishes local ones without replacing either",()=>{
 const a=place("a","Home"),b=place("b","Gym"),local=placeSnapshot([b]);
 const journal=readAssignmentJournal([entry("first",[change("a",a)])],seed);
 const plan=planAssignments(local,journal);
 assert.deepEqual(plan.changes,[change("b",b)]);assert.deepEqual(plan.patches,[{key:"a",value:a}]);
 assert.deepEqual(applyAssignments(local,plan.patches),[b,a]);
});
test("existing assignments support independent changes, explicit deletion and conflict detection",()=>{
 const a=place("a","Home"),b=place("b","Gym"),first=entry("first",[change("a",a),change("b",b)]);
 const baseline=assignmentBaseline(readAssignmentJournal([first],seed));
 const renamed={...a,name:"New home"},remote=readAssignmentJournal([first,entry("second",[change("a",renamed,["first"])])],seed);
 const plan=planAssignments(placeSnapshot([a]),remote,baseline);
 assert.deepEqual(plan.changes,[change("b",null,["first"])]);
 assert.deepEqual(plan.patches,[{key:"a",value:renamed}]);
 assert.deepEqual(planAssignments(placeSnapshot([{...a,name:"Different"},b]),remote,baseline).conflicts,["a"]);
 const fork=readAssignmentJournal([first,entry("second",[change("a",renamed,["first"])]),entry("third",[change("a",{...a,name:"Other"},["first"])])],seed);
 assert.deepEqual(fork.conflicts,["a"]);
});
test("matching content hashes are stable and chunk sizes are bounded",async()=>{
 assert.equal(canonical({b:1,a:2}),canonical({a:2,b:1}));
 assert.equal(await packetHash({b:1,a:2}),await packetHash({a:2,b:1}));
 const rows=[{day:"2026-12-01",v:"a".repeat(80)},{day:"2026-12-02",v:"b".repeat(80)}];
 assert.equal(chunkRecords(rows,r=>r.day.slice(0,7),150).length,2);
});
test("invalid bulk data rejected; good routes and map packets accepted",()=>{
 const base={version:1,seedId:seed};
 assert.throws(()=>validateBulk({...base,kind:"routes",rows:[{day:"2026-12-01",points:[{lat:900,lng:0,t:1}]}]},seed));
 assert.equal(validateBulk({...base,kind:"routes",rows:[{day:"2026-12-01",points:[{lat:53,lng:-2,t:1}]}]},seed).kind,"routes");
 assert.equal(validateBulk({...base,kind:"maps",rows:[{id:"region1",features:[{points:[{lat:53,lng:-2}]}]}]},seed).kind,"maps");
});

import {reusableBulkHashes} from "./locationSyncCore.js";
test("bulk checkpoint only reuses exact revision with all remote packets present",()=>{const remote=new Map([["a",[{kind:"maps"}]]]);assert.deepEqual(reusableBulkHashes({revision:"1",hashes:["a"]},"1",remote,"maps"),["a"]);assert.equal(reusableBulkHashes({revision:"1",hashes:["a"]},"2",remote,"maps"),null);assert.equal(reusableBulkHashes({revision:"1",hashes:["b"]},"1",remote,"maps"),null);assert.equal(reusableBulkHashes({revision:"1",hashes:["a"]},"1",remote,"routes"),null);assert.deepEqual(reusableBulkHashes({revision:"1",hashes:[]},"1",remote,"maps"),[]);});
