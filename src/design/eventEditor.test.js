import test from "node:test";import assert from "node:assert/strict";
import {eventPeople,eventError,eventColourChoices,eventGroupIndex,eventGroupSections,groupRing} from "./eventEditor.js";
test("attendee list contains named people only and is sorted without changing input",()=>{
 const nodes=[{id:"b",type:"friend",label:"Zoe"},{id:"a",label:"Alex"},{id:"me",label:"Me"},{id:"steps",type:"health_metric",label:"Steps"},{id:"list",type:"health_list",label:"New List"},{id:"mole",type:"mole",label:"Mole"},{id:"hub",type:"hub",label:"Group"},{id:"blank",type:"friend",label:""}];
 assert.deepEqual(eventPeople(nodes).map(n=>n.id),["a","b"]);assert.equal(nodes[0].id,"b");
});
test("event validation prevents missing title and reversed or invalid times",()=>{
 const base={title:"Meeting",startTime:"09:00",endTime:"10:00"};
 assert.equal(eventError(base),"");assert.match(eventError({...base,title:" "}),/title/);assert.match(eventError({...base,endTime:"09:00"}),/after/);assert.match(eventError({...base,endTime:"25:00"}),/Choose/);
});
test("palette event colours precede existing options without duplicate swatches",()=>{
 assert.deepEqual(eventColourChoices({routine:"#111111",work:"#222222",social:"#333333",health:"#444444"},["#222222","#555555"]),["#111111","#222222","#333333","#444444","#555555"]);
});

test("group sorting uses visible hub links, both directions, multiple memberships, and ungrouped people",()=>{
 const nodes=[{id:"a",type:"friend",label:"Alex"},{id:"b",label:"Bea"},{id:"c",type:"friend",label:"Chris"},{id:"g1",type:"hub",label:"Family"},{id:"g2",type:"hub",label:"Climbing"},{id:"hidden_hub_a",type:"hub",hidden:true,label:"Alex's Group"},{id:"tracker",type:"health_metric",label:"Steps"}];
 const links=[{source:"g1",target:"a"},{source:"a",target:"g2"},{source:"b",target:"g1"},{source:"hidden_hub_a",target:"c"},{source:"g1",target:"tracker"},{source:"g1",target:"a"}];
 const index=eventGroupIndex(nodes,links,id=>id==="g1"?"#123456":"#abcdef");
 assert.deepEqual(index.memberships.get("a").map(g=>g.id),["g2","g1"]);
 assert.deepEqual(eventGroupSections(eventPeople(nodes),index).map(g=>[g.label,g.people.map(p=>p.id)]),[["Climbing",["a"]],["Family",["a","b"]],["No group",["c"]]]);
 assert.deepEqual(eventGroupSections(eventPeople(nodes).filter(p=>p.id==="b"),index).map(g=>g.label),["Family"]);
});
test("ring displays actual group colours without duplicates or invalid CSS",()=>{
 assert.equal(groupRing(["#123456","#123456"],"#999999"),"#123456");
 assert.equal(groupRing([],"#999999"),"#999999");
 assert.equal(groupRing(["#123456","#abcdef"],"#999999"),"conic-gradient(#123456 0% 50%, #abcdef 50% 100%)");
});

import {monthlyEventTitle,readShortTitles,rememberShortTitle,SHORT_TITLE_KEY} from "./eventShortTitles.js";
test("monthly labels recognize activities and remove explicit clock details without modifying original",()=>{
 const samples=[["Liverpool Card Show – Trading Card Convention","Card Show"],["Carvery after rehearsal","Carvery"],["Physio is at 10","Physio"],["Liverpool Passport Trip","Passport Trip"],["Buffet at Ayubowen Glossop","Buffet"],["Gym session after work","Gym"],["Boys in Manchester","Boys in Manchester"],["Gym with Alex after work","Gym · Alex"],["Dentist cancelled","Dentist cancelled"],["Dentist and physio at 10:00","Dentist and physio"],["Unfamiliar conference name","Unfamiliar conference name"]];
 for(const [title,label] of samples){const event=Object.freeze({title});assert.equal(monthlyEventTitle(event),label);assert.equal(event.title,title);}
});
test("manual monthly titles override rules and learned titles survive storage and time variants",()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 rememberShortTitle(storage,"Liverpool Card Show at 10:00","Cards");
 const saved=readShortTitles(storage);
 assert.equal(monthlyEventTitle({title:"Liverpool Card Show at 11:30"},saved),"Cards");
 assert.equal(monthlyEventTitle({title:"Liverpool Card Show",shortTitle:"Convention"},saved),"Convention");
 assert.equal(monthlyEventTitle({title:"Liverpool Card Show with Alex"},saved),"Card Show · Alex");
 rememberShortTitle(storage,"Liverpool Card Show","");
 assert.equal(readShortTitles(storage).length,0);
 data.set(SHORT_TITLE_KEY,"bad json");assert.deepEqual(readShortTitles(storage),[]);
});

import {eventSliceForDay} from "./eventEditor.js";
test("Overnight event stays one record and clips across civil days",()=>{const e={title:"Travel",date:"2026-12-26",endDate:"2026-12-27",startTime:"15:15",endTime:"22:10"};assert.equal(eventError(e),"");assert.deepEqual(eventSliceForDay(e,e.date),{startTime:"15:15",endTime:"24:00",continuesFrom:false,continuesTo:true});assert.deepEqual(eventSliceForDay(e,e.endDate),{startTime:"00:00",endTime:"22:10",continuesFrom:true,continuesTo:false});assert.equal(eventSliceForDay(e,"2026-12-28"),null);assert.match(eventError({...e,endDate:"2026-12-25"}),/date/);});
