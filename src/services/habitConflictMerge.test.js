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

import {HABIT_EVENT_KEY,readHabitLedger,recordHabitCompletion,blockHabitLedger} from "./habitCompletionEvents.js";
const event=(n,category="water")=>({id:"12345678-1234-1234-1234-"+String(n).padStart(12,"0"),list:"l",category});
const ledger=(events=[],blocked=false)=>({day:"2026-12-11",blocked,events});
const counted=(n,events=[],extra={})=>record({lists:[{id:"l",name:"My habits",categories:[{id:"water",label:"Water",target:8},{id:"gym",label:"Gym",target:1}]}],today:{l:{water:n}},eventLedger:ledger(events),...extra});
test("independent same-day servings merge even when both devices have the same cumulative count",()=>{
 const b=counted(2),l=counted(3,[event(1)]),r=counted(3,[event(2)]);
 for(const [a,c] of [[l,r],[r,l]]){
  const p=reconcile(b,a,c);assert.equal(p.ok,true);assert.equal(p.records[0].today.l.water,4);
  assert.deepEqual(p.records[0].eventLedger,ledger([event(1),event(2)]));
 }
 const again=reconcile(b,counted(4,[event(1),event(2)]),l);assert.equal(again.records[0].today.l.water,4);
});
test("new event IDs are counted only beyond the confirmed base and identical IDs count once",()=>{
 const b=counted(3,[event(1)]),l=counted(4,[event(1),event(2)]),r=counted(5,[event(1),event(2),event(3)]);
 assert.equal(reconcile(b,l,r).records[0].today.l.water,5);
 const p=reconcile(b,l,counted(4,[event(1),event(2)]));assert.equal(p.records[0].today.l.water,4);
});
test("untracked changes, changed definitions, and binary habits do not justify additive reconciliation",()=>{
 const b=counted(2),l=counted(3,[event(1)]),r=counted(4,[event(2)]);
 assert.equal(reconcile(b,l,r).ok,false);
 assert.equal(reconcile(b,l,counted(3,[event(2)],{eventLedger:ledger([event(2)],true)})).records[0].today.l.water,3);
 const changed=counted(3,[event(2)]);changed.lists[0].categories[0].target=5;
 assert.equal(reconcile(b,l,changed).records[0].today.l.water,3);
 const bin=(n,events)=>counted(0,events,{today:{l:{gym:n}}});
 assert.equal(reconcile(bin(0,[]),bin(1,[event(1,"gym")]),bin(1,[event(2,"gym")])).records[0].today.l.gym,1);
});
test("ledger is persistent, bounded and blocked after untracked change; new days start fresh",()=>{
 const m=new Map(),s={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)},day="2026-12-11";
 assert.equal(recordHabitCompletion(s,day,"l","water",()=>event(1).id),true);
 assert.deepEqual(readHabitLedger(s,day),ledger([event(1)]));
 blockHabitLedger(s,day);assert.equal(recordHabitCompletion(s,day,"l","water",()=>event(2).id),false);
 assert.equal(readHabitLedger(s,day).blocked,true);
 assert.deepEqual(readHabitLedger(s,"2026-12-12"),{day:"2026-12-12",blocked:false,events:[]});
 m.set(HABIT_EVENT_KEY,"broken");assert.equal(readHabitLedger(s,day).blocked,true);
});
test("event identity mismatch fails closed and points remain conservative",()=>{
 const b=counted(2),l=counted(3,[event(1)]),r=counted(3,[event(1,"gym")]);
 assert.throws(()=>reconcile(b,l,r),/identity differs/);
 const a=counted(3,[event(1)],{scores:{l:20}}),c=counted(3,[event(2)],{scores:{l:22}});
 assert.equal(reconcile(b,a,c).ok,false);
});
test("full record exchange combines two independent event logs",()=>{
 const b=counted(2),l=counted(3,[event(1)]),r=counted(3,[event(2)]);
 const wrap=(records,parent=null)=>({version:1,kind:"record-collection",seedId:"seed",collection:"habitState",parent,records});
 const journal=decodeCollection([{id:"base",value:wrap([b])},{id:"remote",value:wrap([r],"base")}],"seed","habitState");
 const p=planCollection({local:[l],journal,baseHead:"base",collection:"habitState"});
 assert.equal(p.ok,true);assert.equal(p.records[0].today.l.water,4);
});

test("legacy baseline or missing evidence never proves additive events",()=>{
 const l=counted(3,[event(1)]),r=counted(3,[event(2)]),b=counted(2);
 delete b.eventLedger;
 assert.equal(reconcile(b,l,r).records[0].today.l.water,3);
 assert.equal(reconcile(null,l,r).records[0].today.l.water,3);
});
test("overflow marks the day blocked instead of inventing a complete event history",()=>{
 const m=new Map(),s={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)},day="2026-12-11";
 for(let i=0;i<256;i++)assert.equal(recordHabitCompletion(s,day,"l","water",()=>event(i).id),true);
 assert.equal(recordHabitCompletion(s,day,"l","water",()=>event(257).id),false);
 assert.equal(readHabitLedger(s,day).blocked,true);
});
