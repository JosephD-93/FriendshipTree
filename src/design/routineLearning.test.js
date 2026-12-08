import test from "node:test";import assert from "node:assert/strict";
import {learnedRoutines,approveLearnedRoutine} from "./routineLearning.js";
const place={id:"gym",name:"Gym",status:"recognised"},now=+new Date("2026-12-08T00:00:00");
const task=(day,id=day)=>({id,done:true,text:"Gym session",completedDay:day,time:"18:00",durationMinutes:60,templateId:"gym-template",activityEvidence:[{source:"visit",sourceId:"gym",day,start:1080,end:1140}]});
const tasks=["2026-12-01","2026-12-03","2026-12-06"].map(d=>task(d));
const template={id:"gym-template",kind:"task",title:"Gym session",durationMinutes:60,routineId:"existing-routine",detection:{placeId:"gym",workoutKeywords:"cycling"}};
test("learn only from independent confirmed days with a recognised location",()=>{
 assert.equal(learnedRoutines({tasks:[tasks[0],task("2026-12-01","duplicate"),tasks[1]],places:[place],now}).length,0);
 assert.equal(learnedRoutines({tasks:tasks.map(t=>({...t,done:false})),places:[place],now}).length,0);
 const [p]=learnedRoutines({tasks,places:[place],templates:[template],now});assert.equal(p.count,3);assert.equal(p.typical,60);assert.equal(p.templateId,template.id);assert.equal(p.conditions.mode,"suggest");
 const approved=approveLearnedRoutine([template],p,"automatic","new",now);assert.equal(approved.length,1);assert.equal(approved[0].routineId,"existing-routine");assert.equal(approved[0].detection.workoutKeywords,"cycling");assert.equal(approved[0].detection.conditions.mode,"automatic");
 assert.equal(learnedRoutines({tasks,places:[place],templates:approved,now}).length,0);
});
