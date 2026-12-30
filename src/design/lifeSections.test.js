import test from "node:test";import assert from "node:assert/strict";import {sectionId,sectionItems,lifeSections} from "./lifeSections.js";import {makeTemplate,applyTemplate} from "./eventTemplates.js";import {routineTask} from "./taskRoutines.js";import {newTask,updateTaskDetails} from "./taskOrganiser.js";
test("life sections use canonical Overview IDs and leave old records unassigned",()=>{assert.equal(lifeSections.length,9);assert.equal(sectionId("health"),"health");assert.equal(sectionId("now"),null);assert.equal(sectionItems([{dimensionId:"health"},{dimensionId:"social"},{}],"health").length,1);});
test("section is inherited by template, routine occurrence and task without changing urgency",()=>{const template=makeTemplate({title:"Gym",startTime:"17:00",endTime:"18:00",dimensionId:"health"},"t");assert.equal(applyTemplate({date:"2026-12-01"},template).dimensionId,"health");const r=routineTask({id:"r",title:"Gym",dimensionId:"health"},"2026-12-01","x");assert.equal(r.dimensionId,"health");const t=updateTaskDetails(newTask("Gym","now"),{text:"Gym",dimensionId:"health"});assert.equal(t.category,"now");assert.equal(t.dimensionId,"health");});

import {toggleActivitySection,editorTitle,mapsSearchUrl,LIFE_HEX,hexDots} from "./activityEditorDetails.js";
import {activityTaskDetails,activityRoutine} from "./activityComposer.js";
import {editDailyActivity} from "./dailyActivityModel.js";
import {associatedSections} from "./lifeSections.js";
test("activity categories round-trip through tasks, routines, event templates and existing event edits",()=>{
 const d={id:"e",title:"Gym",date:"2026-12-30",startTime:"10:00",endTime:"11:00",dimensionId:"health"};
 const draft={...d,...toggleActivitySection(d,"social")};assert.deepEqual(associatedSections(draft),["health","social"]);
 const task=updateTaskDetails(newTask("Gym","plan"),activityTaskDetails(draft,"end"));assert.deepEqual(associatedSections(task),["health","social"]);
 const routine=activityRoutine(draft,"fixed",[1],1,"r");assert.deepEqual(associatedSections(routineTask(routine,d.date,"t")),["health","social"]);
 assert.deepEqual(associatedSections(applyTemplate(d,makeTemplate(draft,"p"))),["health","social"]);
 assert.deepEqual(associatedSections(editDailyActivity(d,draft)),["health","social"]);
 const one={...draft,...toggleActivitySection(draft,"health")};const none={...one,...toggleActivitySection(one,"social")};assert.equal(none.dimensionId,null);assert.deepEqual(associatedSections(none),[]);
 assert.deepEqual(associatedSections(editDailyActivity(draft,none)),[]);
});
test("header classifies activity without changing the existing scheduling model; map search encodes location",()=>{
 assert.equal(editorTitle("task",false,{},"deadline"),"Task with deadline");assert.equal(editorTitle("routine",false,{},"end"),"Routine");assert.equal(editorTitle("event",false,{},"end"),"Activity");assert.equal(LIFE_HEX.length,6);assert.equal(hexDots.length,6);
 assert.equal(new URL(mapsSearchUrl("12 A & B")).searchParams.get("query"),"12 A & B");
});
