import test from "node:test";
import assert from "node:assert/strict";
import {relationshipChanges,relationshipTimeline} from "./relationshipTrends.js";
const row=(id,personId,date,answers)=>({id,personId,createdAt:date,answers,note:""});
test("changes compare latest two answers for each area independently",()=>{
 const rows=[row("a","p","2026-10-01T00:00:00Z",{trust:"low",closeness:"mixed"}),row("b","p","2026-11-01T00:00:00Z",{trust:"high"}),row("c","p","2026-12-01T00:00:00Z",{trust:"mixed",closeness:"mixed"})];
 const result=relationshipChanges(rows,"p");
 assert.equal(result.find(x=>x.area==="trust").state,"less-positive");
 assert.equal(result.find(x=>x.area==="closeness").state,"unchanged");
 assert.equal(result.find(x=>x.area==="direction").state,"unrecorded");
 assert.equal(relationshipTimeline(rows,"p")[0].id,"a");
});
test("another person's records never influence trends",()=>{
 const rows=[row("a","p","2026-10-01T00:00:00Z",{trust:"low"}),row("b","q","2026-11-01T00:00:00Z",{trust:"high"})];
 assert.equal(relationshipChanges(rows,"p").find(x=>x.area==="trust").state,"first");
 assert.equal(relationshipTimeline(rows,"p").length,1);
});
