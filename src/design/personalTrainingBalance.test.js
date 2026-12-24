import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
import {personalTrainingBalance,recoveryCheckinHistory} from "./personalTrainingBalance.js";
const set=(id,day,over={})=>({id,type:"strength",name:"Deadlift (Barbell)",day,startMs:Date.parse(day+"T10:00Z"),createdAt:day+"T10:30:00Z",loadType:"external",kg:100,reps:5,...over});
const options={day:"2026-12-24",now:Date.parse("2026-12-24T12:00Z")};
const prior=[set("a","2026-12-03"),set("b","2026-12-10"),set("c","2026-12-17")];
test("personal balance uses non-overlapping weeks and excludes duplicate, warmup and future records",()=>{
 const d=set("d","2026-12-24",{effort:"hard"}),e=set("e","2026-12-23");
 const r=personalTrainingBalance([...prior,d,e,e,set("warm","2026-12-24",{setType:"warmup"}),set("future","2026-12-25")],options);
 const g=r.groups.find(g=>g.id==="glutes");
 assert.equal(r.historyWeeks,3);assert.equal(r.sets,2);assert.equal(g.sets,2);assert.equal(g.typical,1);assert.equal(g.status,"above");assert.equal(g.hard,1);assert.equal(g.rated,1);
});
test("missing history and incomplete mapping never imply below-normal or recovery",()=>{
 const r=personalTrainingBalance([set("a","2026-12-24")],options);
 assert.equal(r.groups.find(g=>g.id==="glutes").status,"unknown");
 const q=personalTrainingBalance(prior,options);
 assert.equal(q.groups.find(g=>g.id==="glutes").status,"unknown");
 const u=personalTrainingBalance([...prior,set("x","2026-12-24",{name:"Unknown movement 123"})],options);
 assert.equal(u.coverage,0);assert.ok(u.groups.every(g=>g.status==="unknown"));
});
test("soreness history preserves absent observations",()=>{
 const h=recoveryCheckinHistory({"2026-12-23":{glutes:"mild"},"2026-12-24":{glutes:"none"}},"glutes",options.day);
 assert.equal(h.length,14);assert.equal(h[0].level,null);assert.equal(h.at(-2).level,"mild");assert.equal(h.at(-1).level,"none");
});
test("balance and recovery UI parse",()=>{
 for(const name of ["TrainingBalance.jsx","TrainingRecovery.jsx","MuscleTraining.jsx"])parse(readFileSync(new URL("./"+name,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]});
});
