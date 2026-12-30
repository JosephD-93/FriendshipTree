import test from "node:test";
import assert from "node:assert/strict";
import {makeTemplate,applyTemplate,shiftEventStart,readTemplates,saveTemplates,TEMPLATE_KEY,templateLabel} from "./eventTemplates.js";
const draft={id:"event-1",date:"2026-12-01",title:" Gym ",startTime:"17:00",endTime:"18:30",peopleIds:["a","a"],color:"#123456",notes:"Strength",location:"Gym",plannerStatus:"completed"};
test("template contains only reusable details, not date, completion or event ID",()=>{const t=makeTemplate(draft,"t1");assert.equal(t.title,"Gym");assert.deepEqual(t.peopleIds,["a"]);assert.equal(t.date,undefined);assert.equal(t.plannerStatus,undefined);assert.equal(t.id,"t1");assert.equal(templateLabel(t),"Gym · 17:00 · 1h 30m");});
test("apply template keeps target day and never modifies original template",()=>{const t=makeTemplate(draft,"t1"),e=applyTemplate({date:"2026-12-03",title:""},t);assert.equal(e.date,"2026-12-03");e.peopleIds.push("b");assert.deepEqual(t.peopleIds,["a"]);assert.equal(shiftEventStart(e,"16:15").endTime,"17:45");assert.equal(t.startTime,"17:00");});
test("invalid times cannot be saved as templates, and storage failures propagate",()=>{assert.throws(()=>makeTemplate({...draft,endTime:"16:00"},"t"));const store=new Map();const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};assert.deepEqual(readTemplates(storage),[]);saveTemplates(storage,[makeTemplate(draft,"t1")]);assert.equal(readTemplates(storage)[0].title,"Gym");store.set(TEMPLATE_KEY,"broken");assert.throws(()=>readTemplates(storage));assert.throws(()=>saveTemplates({setItem(){throw Error("full")}},[]));});

import {makeComposerTemplate} from "./eventTemplates.js";
import {activityDateSelection} from "./activityDateSelection.js";
test("composer templates preserve event colours and can be made from tasks and routines without dates",()=>{
 const d={...draft,title:"Gym",dimensionId:"health",dimensionIds:["health","social"],date:"2026-12-30"};
 const e=makeComposerTemplate(d,"event",{kind:"event"});assert.equal(e.color,d.color);assert.equal(e.date,undefined);assert.deepEqual(e.dimensionIds,["health","social"]);
 const t=makeComposerTemplate({...d,startTime:"",endTime:""},"task",{kind:"task",endpoint:"none"});assert.equal(t.kind,"task");assert.equal(t.composer.endpoint,"none");assert.equal(t.durationMinutes,30);assert.equal(t.endTime,"");
 const r=makeComposerTemplate(d,"routine",{kind:"routine",repeat:"fixed",weekdays:[1,3,5]});assert.equal(r.composer.repeat,"fixed");assert.deepEqual(r.composer.weekdays,[1,3,5]);assert.equal(r.date,undefined);
 const map=new Map();const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};saveTemplates(storage,[e,t,r]);assert.equal(readTemplates(storage).length,3);
});
test("date picker supports single date, sorted ranges and keeping the range visible",()=>{
 const d={date:"2026-12-30",endDate:"2026-12-30"};assert.deepEqual(activityDateSelection(d,false,"start","2027-01-01"),{patch:{date:"2027-01-01",endDate:"2027-01-01"},next:""});
 assert.deepEqual(activityDateSelection(d,true,"end","2026-12-27"),{patch:{date:"2026-12-27",endDate:"2026-12-30"},next:"end"});
 const first=activityDateSelection(d,true,"start","2026-12-28");assert.equal(first.next,"end");assert.equal(first.patch.date,"2026-12-28");
});
