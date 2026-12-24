import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
import {personalRecords,recordExerciseKey,volumeHistory} from "./gymRecordsModel.js";
import {defaultVariant} from "./exerciseVariants.js";
const set=(id,day,over={})=>({id,type:"strength",name:"Deadlift (Barbell)",day,startMs:Date.parse(day+"T10:00:00Z"),createdAt:day+"T10:10:00Z",loadType:"external",kg:100,reps:5,...over});
const a=set("a","2026-12-01"),b=set("b","2026-12-08",{kg:110}),c=set("c","2026-12-09",{kg:110}),d=set("d","2026-12-10",{kg:120,reps:1});
const options={to:"2026-12-24",now:Date.parse("2026-12-24T12:00:00Z")};
test("first observations are baselines and strictly better comparable sets establish records",()=>{
 const r=personalRecords([d,c,a,b,b,set("warm","2026-12-11",{kg:200,setType:"warmup"}),set("future","2026-12-25",{kg:300})],options);
 assert.equal(r.groups.length,1);assert.equal(r.groups[0].sets,4);
 assert.equal(r.groups[0].records.get("load").value,120);
 assert.equal(r.groups[0].records.get("rep:5").value,110);
 assert.equal(r.groups[0].records.get("single").value,120);
 assert.equal(r.bySet.has("a"),false);assert.equal(r.bySet.has("c"),false);
 assert.deepEqual(r.bySet.get("b").map(x=>x.metric),["load","rep:5"]);
 assert.equal(r.bySet.get("d")[0].metric,"load");
 assert.equal(r.groups[0].records.has("estimate"),false);
});
test("separate technique and load convention; assistance improves downward",()=>{
 const v=defaultVariant(a.name),variant=set("variant","2026-12-12",{variant:v,kg:250});
 const assist=set("assist","2026-12-01",{name:"Assisted Pull-up",loadType:"assisted",kg:30});
 const less={...assist,id:"less",kg:20,day:"2026-12-02",startMs:Date.parse("2026-12-02T10:00Z"),createdAt:"2026-12-02T10:10:00Z"};
 const body=set("body","2026-12-01",{name:"Pull-up",loadType:"bodyweight",kg:null,reps:8});
 const r=personalRecords([a,variant,assist,less,body],options);
 assert.equal(r.groups.length,4);assert.equal(r.bySet.get("less")[0].value,20);assert.equal(r.bySet.has("variant"),false);
 assert.notEqual(recordExerciseKey(a),recordExerciseKey(variant));
});
test("weekly volume sums recorded load only, excludes practice and duplicate sets",()=>{
 const v=volumeHistory([a,b,b,c,d,set("warm","2026-12-08",{kg:500,setType:"technique"})],recordExerciseKey(a),{...options,days:28});
 assert.equal(v.reduce((n,w)=>n+w.sets,0),4);
 assert.equal(v.reduce((n,w)=>n+w.reps,0),16);
 assert.equal(v.reduce((n,w)=>n+w.kgReps,0),1720);
 assert.ok(v.at(-1).partial);
});
test("progression UI and gym PR marker parse and use existing journal",()=>{
 for(const name of ["GymRecords.jsx","GymWorkout.jsx","ExerciseOverview.jsx","StrengthProgression.jsx"]){
 const s=readFileSync(new URL("./"+name,import.meta.url),"utf8");parse(s,{sourceType:"module",plugins:["jsx"]});
 }
 assert.match(readFileSync(new URL("./ExerciseOverview.jsx",import.meta.url),"utf8"),/<GymRecords rows=\{data.logs\}/);
 assert.match(readFileSync(new URL("./GymWorkout.jsx",import.meta.url),"utf8"),/personalBestSets.get\(s.actual.id\)/);
});
