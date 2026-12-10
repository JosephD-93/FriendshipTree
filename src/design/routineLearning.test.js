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

import {confirmedPlaceRanges,confirmedPlaceFor,discoverTaskRoutines,makeDiscoveredRoutine,schoolDaySuggestions} from "./confirmedLearning.js";
import {sampleTemplates,applySchoolDays} from "./schoolDayModel.js";
test("location corrections contribute only explicit nonconflicting ranges",()=>{
 const reviews=[{action:"assign",targetId:"gym",day:"2026-12-01",start:1000,end:1200}],ranges=confirmedPlaceRanges({places:[place],reviews});
 assert.equal(confirmedPlaceFor({day:"2026-12-01",start:1080,end:1140},ranges),"gym");
 assert.equal(confirmedPlaceRanges({places:[place],reviews,edits:[{kind:"journey",day:"2026-12-01",start:1100,end:1120}]}).length,0);
 const examples=tasks.map(t=>({...t,activityEvidence:[]}));
 const all=confirmedPlaceRanges({places:[place],reviews:examples.map(t=>({action:"assign",targetId:"gym",day:t.completedDay,start:1000,end:1200}))});
 assert.equal(learnedRoutines({tasks:examples,places:[place],confirmedRanges:all,now}).length,1);
 assert.equal(learnedRoutines({tasks:examples,places:[place],now}).length,0);
});
test("routine discovery uses full weeks, avoids existing routines, and saves paused",()=>{
 const dates=["2026-11-09","2026-11-16","2026-11-23","2026-11-30"],examples=dates.map(d=>task(d));
 const [p]=discoverTaskRoutines({tasks:examples,now});assert.equal(p.mode,"fixed");assert.deepEqual(p.weekdays,[1]);assert.equal(p.weeks,3);
 const saved=makeDiscoveredRoutine([],p,"2026-12-08","new");assert.equal(saved[0].paused,true);assert.equal(discoverTaskRoutines({tasks:examples,routines:saved,now}).length,0);
 assert.equal(discoverTaskRoutines({tasks:examples.slice(0,3),now}).length,0);
 assert.equal(discoverTaskRoutines({tasks:examples.map(t=>({...t,done:false})),now}).length,0);
});
test("school suggestions require confirmed teaching, corrected place and a matching stay",()=>{
 const [template]=sampleTemplates(),days=["2026-11-10","2026-11-17","2026-11-24"],day="2026-12-01";
 let events=applySchoolDays([],template,days,d=>d).events;
 events=events.map(e=>({...e,schoolDay:{...e.schoolDay,slots:e.schoolDay.slots.map((s,i)=>i===1||i===2?{...s,subjectId:"science",confirmed:true}:s)}}));
 const ranges=days.map(day=>({day,start:480,end:960,placeId:"gym"})),stays=[{day,start:500,end:900,placeId:"gym",status:"recognised"}],input={day,events,places:[place],ranges,stays,templates:[template],now};
 assert.equal(schoolDaySuggestions(input).length,1);assert.equal(schoolDaySuggestions({...input,ranges:[]}).length,0);
 assert.equal(schoolDaySuggestions({...input,stays:[{...stays[0],reviewOnly:true}]}).length,0);
 assert.equal(schoolDaySuggestions({...input,events:applySchoolDays(events,template,[day],d=>d).events}).length,0);
});
