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
