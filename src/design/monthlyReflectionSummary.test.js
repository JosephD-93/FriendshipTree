import test from "node:test";
import assert from "node:assert/strict";
import {monthlyReflectionSummary} from "./monthlyReflectionSummary.js";
test("month boundaries exclude adjacent days and later edits replace earlier entries",()=>{
 const rows=[{kind:"daily-review",day:"2026-11-30",period:"evening",createdAt:"2026-11-30T20:00:00Z",answers:{feel:"November"}},{kind:"daily-review",day:"2026-12-01",period:"evening",createdAt:"2026-12-01T20:00:00Z",answers:{feel:"Old"}},{kind:"daily-review",day:"2026-12-01",period:"evening",createdAt:"2026-12-01T21:00:00Z",answers:{feel:"Revised"}},{kind:"daily-review",day:"2026-12-02",period:"morning",createdAt:"2026-12-02T08:00:00Z",answers:{matters:"Focus"}}];
 const s=monthlyReflectionSummary(rows,"2026-12");
 assert.equal(s.days,2);assert.equal(s.evenings,1);assert.equal(s.mornings,1);
 assert.deepEqual(s.fields.feel.map(x=>x.text),["Revised"]);
 assert.throws(()=>monthlyReflectionSummary([],"2026-13"));
});
