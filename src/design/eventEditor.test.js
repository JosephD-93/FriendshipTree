import test from "node:test";import assert from "node:assert/strict";
import {eventPeople,eventError,eventColourChoices} from "./eventEditor.js";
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
