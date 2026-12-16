import test from "node:test";
import assert from "node:assert/strict";
import {weekStart,weeklyReflectionSummary} from "./weeklyReflectionSummary.js";
test("weeks start on Monday and stay within their boundaries",()=>{
 assert.equal(weekStart("2026-12-15"),"2026-12-14");
 const summary=weeklyReflectionSummary([{kind:"daily-review",day:"2026-12-13",period:"evening",createdAt:"2026-12-13T22:00:00Z",answers:{feel:"Earlier"}},{kind:"daily-review",day:"2026-12-14",period:"evening",createdAt:"2026-12-14T22:00:00Z",answers:{feel:"New week"}}],"2026-12-15");
 assert.equal(summary.reviewDays,1);
 assert.equal(summary.byField.feel[0].text,"New week");
});
test("later edits supersede previous same-day entries without erasing history",()=>{
 const rows=[{kind:"daily-review",day:"2026-12-15",period:"morning",createdAt:"2026-12-15T08:00:00Z",answers:{matters:"Old"}},{kind:"daily-review",day:"2026-12-15",period:"morning",createdAt:"2026-12-15T09:00:00Z",answers:{matters:"New"}}];
 const summary=weeklyReflectionSummary(rows,"2026-12-15");
 assert.equal(summary.mornings,1);
 assert.equal(summary.byField.matters[0].text,"New");
});

test("weekly summary ignores unrelated records and entries outside the selected week",()=>{
 const rows=[
  {kind:"daily-review",day:"2026-12-14",period:"morning",createdAt:"2026-12-14T08:00:00Z",answers:{matters:"Start"}},
  {kind:"daily-review",day:"2026-12-20",period:"evening",createdAt:"2026-12-20T21:00:00Z",answers:{feel:"Finish"}},
  {kind:"daily-review",day:"2026-12-21",period:"morning",createdAt:"2026-12-21T08:00:00Z",answers:{matters:"Next week"}},
  {kind:"relationship-checkin",day:"2026-12-15",period:"evening",createdAt:"2026-12-15T18:00:00Z",answers:{feel:"Unrelated"}},
  {kind:"daily-review",day:"2026-12-15",period:"unknown",createdAt:"2026-12-15T18:00:00Z",answers:{feel:"Invalid period"}}
 ];
 const summary=weeklyReflectionSummary(rows,"2026-12-16");
 assert.equal(summary.start,"2026-12-14");
 assert.equal(summary.end,"2026-12-21");
 assert.equal(summary.reviewDays,2);
 assert.equal(summary.mornings,1);
 assert.equal(summary.evenings,1);
 assert.deepEqual(summary.days,["2026-12-14","2026-12-20"]);
 assert.equal(summary.byField.matters[0].text,"Start");
 assert.equal(summary.byField.feel[0].text,"Finish");
});
test("weekly summary does not infer missing reflections or include empty answers",()=>{
 const summary=weeklyReflectionSummary([
  {kind:"daily-review",day:"2026-12-16",period:"evening",createdAt:"2026-12-16T20:00:00Z",answers:{feel:"  ",reflect:"  Learned something  ",grow:null}}
 ],"2026-12-16");
 assert.equal(summary.reviewDays,1);
 assert.equal(summary.mornings,0);
 assert.equal(summary.evenings,1);
 assert.equal(summary.byField.feel,undefined);
 assert.deepEqual(summary.byField.reflect,[{day:"2026-12-16",text:"Learned something"}]);
 assert.equal(summary.byField.grow,undefined);
 assert.equal(weeklyReflectionSummary(null,"2026-12-16").reviewDays,0);
});
