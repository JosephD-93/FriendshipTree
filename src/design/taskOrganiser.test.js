import test from "node:test";import assert from "node:assert/strict";import {newTask,assignTask,completeTask,severity,effectiveCategory,taskScore,togglePlanDate,swipeCategory,tasksForDay,updateTaskDetails} from "./taskOrganiser.js";
test("red and yellow carry forward while grey and shopping do not",()=>{const t=newTask("Test","inbox","2026-11-30","t"),today="2026-12-03";for(const cat of ["now","sort"]){const a=assignTask(t,cat,"2026-11-30");assert.equal(severity(a,today),4);assert.equal(tasksForDay([a],today,today).length,1);}for(const cat of ["whenever","shopping"]){const a=assignTask(t,cat,"2026-11-30");assert.equal(severity(a,today),1);assert.equal(tasksForDay([a],today,today).length,0);}});
test("planning sorts dates and promotes deadline without changing original category",()=>{const t=assignTask(newTask("Test","inbox","2026-11-30","t"),"plan","2026-11-30",["2026-12-12","2026-12-05"]);assert.equal(t.preferred,"2026-12-05");assert.equal(t.deadline,"2026-12-12");assert.equal(effectiveCategory(t,"2026-12-12"),"now");assert.equal(severity(t,"2026-12-14"),3);assert.deepEqual(togglePlanDate(["2026-12-05","2026-12-12"],"2026-12-05"),["2026-12-12"]);assert.deepEqual(togglePlanDate(["2026-12-12"],"2026-12-08"),["2026-12-08","2026-12-12"]);});
test("categorisation rewards once, completion reverses and shopping has no score",()=>{let t=assignTask(newTask("Test","inbox","2026-11-30","t"),"plan","2026-11-30",["2026-12-05","2026-12-12"]);t=assignTask(t,"plan","2026-11-30",["2026-12-05","2026-12-12"]);assert.equal(taskScore([t]),5);t=completeTask(t,"2026-12-01");assert.equal(taskScore([t]),30);t=completeTask(t,"2026-12-01");assert.equal(taskScore([t]),5);assert.equal(taskScore([completeTask(newTask("Tofu","shopping","2026-11-30","s"),"2026-11-30")]),0);});
test("four swipes and minimum threshold",()=>{assert.equal(swipeCategory(-60,5),"now");assert.equal(swipeCategory(60,5),"plan");assert.equal(swipeCategory(-60,55),"sort");assert.equal(swipeCategory(60,55),"whenever");assert.equal(swipeCategory(8,60),null);});

test("unsorted tasks and undated plans appear today without forced dates",()=>{const today="2026-12-01",t=newTask("Test","inbox","2026-11-30","t");assert.equal(tasksForDay([t],today,today).length,1);const p=assignTask(t,"plan",today);assert.equal(p.category,"plan");assert.equal(p.preferred,null);assert.equal(p.deadline,null);assert.equal(taskScore([p]),2);assert.equal(tasksForDay([p],today,today).length,1);assert.equal(taskScore([completeTask(p,today)]),17);});
test("optional details can be set later without replacing ID or category",()=>{const today="2026-12-01",t=newTask("Test","plan",today,"t");const p=updateTaskDetails(t,{text:"Updated",preferred:"2026-12-02",deadline:"2026-12-03",time:"15:00",notes:"Call first"},today);assert.equal(p.id,"t");assert.equal(p.category,"plan");assert.equal(p.time,"15:00");assert.equal(p.notes,"Call first");assert.equal(p.awards.schedule,3);assert.equal(updateTaskDetails(p,{text:"Bad",preferred:"2026-12-04",deadline:"2026-12-03"},today),p);});

import {shoppingTaskTexts} from "./taskOrganiser.js";
test("shopping rows become independent task titles with optional amounts",()=>{assert.deepEqual(shoppingTaskTexts([{name:" Oats ",amount:" 300g "},{name:"Apples",amount:""},{name:" ",amount:"2 kg"},{name:"Milk",amount:"2 cartons"}]),["Oats · 300g","Apples","Milk · 2 cartons"]);});

import {makeTemplate,applyTemplate} from "./eventTemplates.js";
import {scheduledTasks} from "./taskRoutines.js";
test("a new calendar task using a gym template saves on the selected date and appears on its timeline",()=>{
 const day="2026-12-04",task={...newTask("","plan",day,"gym-task"),preferred:day,scheduledDay:day};
 const t=makeTemplate({title:"Gym",startTime:"17:00",endTime:"18:30",dimensionId:"health",notes:"Strength"},"gym");
 const applied=applyTemplate({date:day},t);
 const saved=updateTaskDetails(task,{text:applied.title,time:applied.startTime,durationMinutes:90,preferred:day,scheduledDay:day,dimensionId:applied.dimensionId,templateId:t.id,notes:applied.notes},day);
 assert.equal(saved.templateId,"gym");assert.equal(saved.dimensionId,"health");assert.equal(scheduledTasks([saved],day)[0].endTime,"18:30");assert.equal(scheduledTasks([saved],"2026-12-05").length,0);
});

import {makeTaskId} from "./taskOrganiser.js";
test("task creation survives unavailable or throwing WebView crypto",()=>{assert.equal(makeTaskId({randomUUID:()=>"test-id"}),"test-id");assert.ok(makeTaskId(null));assert.ok(makeTaskId({randomUUID(){throw Error("unavailable")}}));});

import {taskQueueItems} from "./taskOrganiser.js";
import {stageDetectedTask} from "./activityDetection.js";
import {changeScheduledTask} from "./taskRoutines.js";
import {changeEvent} from "./dailyActivityModel.js";
test("historical detected visits stay on their original days and never fill the Later queue",()=>{
 const today="2026-12-05",day="2026-08-03",manual=newTask("Gym","inbox",today,"manual");
 const c={id:"gym:visit:place:"+day+":745:788",template:{id:"gym",title:"Gym",durationMinutes:60},source:"visit",day,start:745,end:788,evidence:[{id:"old-visit",source:"visit"}]};
 const all=stageDetectedTask([manual],c),activity=all.find(t=>t.locationDetected);
 assert.deepEqual(taskQueueItems(all),[manual]);assert.equal(scheduledTasks(all,today).length,0);
 const [e]=scheduledTasks(all,day);assert.equal(e.startTime,"12:25");assert.equal(e.endTime,"13:08");assert.equal(e.plannerStatus,"planned");
 const confirmed=changeScheduledTask(activity,event=>changeEvent(event,"confirm"),today);assert.equal(confirmed.completedDay,day);assert.equal(taskQueueItems([confirmed]).length,0);assert.equal(scheduledTasks([confirmed],day)[0].plannerStatus,"completed");
 assert.equal(taskQueueItems([{...activity,locationDetected:undefined}]).length,0);
});

import {dragTaskAssignment,undoDragTaskAssignment} from "./taskOrganiser.js";
test("drag sorting preserves identity and notes, supports all five targets and avoids a forced schedule",()=>{
 const day="2026-12-17",task={...newTask("Sort me","inbox",day,"drag"),notes:"Keep this"};
 for(const category of ["now","sort","plan","whenever","shopping"]){
  const moved=dragTaskAssignment(task,category,day);
  assert.equal(moved.category,category);assert.equal(moved.id,task.id);assert.equal(moved.notes,"Keep this");
  assert.equal(moved.time,undefined);assert.equal(dragTaskAssignment(moved,category,day),moved);
  assert.equal(undoDragTaskAssignment(moved,task,moved),task);
  const edited={...moved,notes:"Newer edit"};assert.equal(undoDragTaskAssignment(edited,task,moved),edited);
 }
 assert.equal(dragTaskAssignment(task,"invalid",day),task);
 const done={...task,done:true};assert.equal(dragTaskAssignment(done,"now",day),done);
 const detected={...task,locationDetected:true};assert.equal(dragTaskAssignment(detected,"now",day),detected);
});
