import test from "node:test";
import assert from "node:assert/strict";
import {lifeTimeline} from "./lifeTimeline.js";
const day="2026-12-01";
test("combines records without treating scheduled events as completed",()=>{
 const rows=lifeTimeline({day,events:[{id:1,title:"Gym",startTime:"10:00"}],tasks:[{id:1,text:"Buy food",done:true,completedDay:day,time:"09:00"},{id:2,done:false}],foodDiaryEntries:[{id:1,description:"Breakfast",timestamp:day+"T08:00:00"}],healthData:{workouts:[{date:day+"T10:00:00",type:"strength",duration:45},{date:day+"T10:00:00",type:"strength",duration:45}]}});
 assert.equal(rows.length,4);assert.equal(rows[0].title,"Breakfast");assert.equal(rows.find(x=>x.category==="calendar").status,"Scheduled");assert.equal(rows.find(x=>x.category==="tasks").minute,null);assert.equal(rows.filter(x=>x.category==="fitness").length,1);
});
test("does not invent timestamps for journal photos or old daily readings",()=>{
 const rows=lifeTimeline({day,photos:[{key:"p",sourceType:"daily-journal",captureDate:day+"T12:00:00"}],healthData:{lastFetched:"2026-12-02T12:00:00",steps:9999,stepsHistory:[{date:day,value:0}],distanceHistory:[{date:day,value:2.5}]}});
 assert.equal(rows.length,2);assert.equal(rows.find(x=>x.title==="Photo").minute,null);assert.equal(rows.find(x=>x.title==="Distance").detail,"2.5 km");
});
test("uses sleep wake date, and shows tracker totals separately",()=>{
 const rows=lifeTimeline({day,healthData:{lastFetched:day+"T12:00:00",sleep:420,sleepWaketime:day+"T07:00:00"},healthLists:[{id:"l",name:"Daily Dozen",categories:[{id:"b",label:"Beans",target:3}]}],habits:{l:{b:2}}});
 assert.equal(rows[0].title,"Sleep");assert.equal(rows[0].minute,420);assert.equal(rows[1].detail,"Beans: 2/3");
});

test("unconfirmed and confirmed location activities appear on their original date at their start time",()=>{const day="2026-08-03",t={id:"visit",text:"Gym",scheduledDay:day,time:"12:25",durationMinutes:43,locationDetected:true};let rows=lifeTimeline({day,tasks:[t]});assert.equal(rows[0].minute,745);assert.equal(rows[0].status,"Awaiting confirmation");assert.equal(lifeTimeline({day:"2026-12-05",tasks:[t]}).length,0);rows=lifeTimeline({day,tasks:[{...t,done:true,completedDay:day}]});assert.equal(rows.length,1);assert.equal(rows[0].status,"Completed");assert.equal(lifeTimeline({day,tasks:[{...t,scrapped:true}]}).length,0);});
