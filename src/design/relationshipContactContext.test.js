import test from "node:test";
import assert from "node:assert/strict";
import {contactContext,contactComparison} from "./relationshipContactContext.js";
const day=s=>Date.parse(s+"T12:00:00Z");
test("counts unique observed message days before each check-in, not messages",()=>{
 const groups=[{personId:"p",rows:[{ts:day("2026-11-01")},{ts:day("2026-11-01")},{ts:day("2026-11-25")}]},{personId:"q",rows:[{ts:day("2026-11-28")}]}];
 const checkins=[{id:"a",personId:"p",createdAt:"2026-11-15T00:00:00Z"},{id:"b",personId:"p",createdAt:"2026-12-01T00:00:00Z"}];
 const context=contactContext(groups,"p",checkins);
 assert.deepEqual(context.map(x=>x.daysWithMessages),[1,2]);
 assert.deepEqual(contactComparison(context),{previous:1,current:2,windowDays:30});
});
test("does not infer zero contact from missing imported history",()=>{
 const context=contactContext([],"p",[{id:"a",personId:"p",createdAt:"2026-12-01T00:00:00Z"}]);
 assert.equal(context[0].hasImportedHistory,false);
 assert.equal(contactComparison(context),null);
});
