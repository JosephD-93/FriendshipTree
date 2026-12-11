import test from "node:test";
import assert from "node:assert/strict";
import {planCollection,decodeCollection,equal} from "./recordExchangeCore.js";
import {reconcileHabitState,habitConflictLabel} from "./habitConflictMerge.js";
const record=(changes={})=>({id:"habits",lists:[{id:"l",name:"My habits",categories:[{id:"water",label:"Water"},{id:"gym",label:"Gym"}]}],today:{},history:{},scores:{},resetDay:"2026-12-11",...changes});
const reconcile=(base,local,remote,choices)=>reconcileHabitState({base:base?[base]:null,local:[local],remote:[remote],choices,equal});
test("first habit sync combines distinct dates and different counters without summing",()=>{
 const a=record({today:{l:{water:3}},history:{"2026-12-09":{l:{water:4}}}}),b=record({today:{l:{gym:1}},history:{"2026-12-10":{l:{gym:1}}}});
 const p=reconcile(null,a,b);assert.equal(p.ok,true);assert.deepEqual(p.records[0].today,{l:{water:3,gym:1}});assert.deepEqual(Object.keys(p.records[0].history).sort(),["2026-12-09","2026-12-10"]);
});
test("equal counts never double and genuinely overlapping counts require explicit choice",()=>{
 const b=record({today:{l:{water:1,gym:0}}}),l=record({today:{l:{water:3,gym:1}}}),r=record({today:{l:{water:4,gym:1}}});
 const p=reconcile(b,l,r);assert.equal(p.ok,false);assert.equal(p.conflicts.length,1);
 const c=p.conflicts[0];assert.deepEqual(c.path,["today","l","water"]);assert.equal(habitConflictLabel(c.path,l.lists),"Today · My habits · Water");
 const decided=reconcile(b,l,r,{[c.id]:"local"});assert.deepEqual(decided.records[0].today,{l:{water:3,gym:1}});assert.equal(reconcile(b,l,r,{[c.id]:"remote"}).records[0].today.l.water,4);
});
test("scores are not added or recomputed and differing stored scores require review",()=>{
 const b=record({scores:{l:20}}),l=record({scores:{l:25},today:{l:{water:1}}}),r=record({scores:{l:22},history:{"2026-12-10":{l:{gym:1}}}});
 const p=reconcile(b,l,r);assert.equal(p.ok,false);assert.deepEqual(p.conflicts[0].path,["scores","l"]);
 const decided=reconcile(b,l,r,{[p.conflicts[0].id]:"remote"});assert.equal(decided.records[0].scores.l,22);assert.equal(decided.records[0].today.l.water,1);assert.equal(decided.records[0].history["2026-12-10"].l.gym,1);
});
test("different active days are never combined; an old baseline cannot erase today's count",()=>{
 assert.throws(()=>reconcile(null,record(),record({resetDay:"2026-12-10"})),/Habit days differ/);
 const p=reconcile(record({resetDay:"2026-12-10",today:{l:{water:2}}}),record({today:{l:{water:2}}}),record({today:{l:{water:3}}}));assert.equal(p.ok,false);assert.deepEqual(p.conflicts[0].path,["today","l","water"]);
});
test("same list deletion versus a changed definition is reviewed instead of silently resurrected",()=>{
 const b=record(),l=record({lists:[]}),r=record({lists:[{...b.lists[0],name:"New name"}]});
 const p=reconcile(b,l,r);assert.equal(p.ok,false);assert.deepEqual(p.conflicts[0].path,["lists","l"]);
 assert.equal(reconcile(b,l,r,{[p.conflicts[0].id]:"remote"}).records[0].lists[0].name,"New name");
});
test("habit reconciliation is wired into the existing versioned record journal without changing the packet format",()=>{
 const remote=record({today:{l:{water:1}}}),local=record({today:{l:{gym:1}}}),journal=decodeCollection([{id:"rev",value:{version:1,kind:"record-collection",seedId:"seed",collection:"habitState",parent:null,records:[remote]}}],"seed","habitState");
 const p=planCollection({local:[local],journal,collection:"habitState"});assert.equal(p.ok,true);assert.equal(p.upload,true);assert.equal(p.apply,true);assert.deepEqual(p.records[0].today,{l:{gym:1,water:1}});
});
