import test from "node:test";import assert from "node:assert/strict";
import {resolveSupportedJourneys,recognitionSummary} from "./recognitionEvidence.js";
const a={id:"a",journey:true,mode:"car",start:100,end:110,evidence:"Bluetooth",points:[{t:1},{t:2}],distance:200};
const b={...a,id:"b",start:111,end:120,points:[{t:3},{t:4}],distance:300};
test("joins supported fragments only without intervening stays",()=>{
 const r=resolveSupportedJourneys([a,b],[]);assert.equal(r.length,1);assert.equal(r[0].distance,500);assert.equal(r[0].end,120);assert.equal(r[0].estimatedGapMinutes,1);assert.equal(a.end,110);
 assert.equal(resolveSupportedJourneys([a,b],[{start:110,end:111}]).length,2);
 assert.equal(resolveSupportedJourneys([a,{...b,corrected:true}],[]).length,2);
 assert.equal(resolveSupportedJourneys([a,{...b,evidence:undefined}],[]).length,2);
});
test("reports unresolved overlaps instead of hiding them",()=>{
 const s=recognitionSummary({day:"2026-12-07",now:+new Date("2026-12-08T00:00:00"),journeys:[a,{...b,start:109}],stays:[]});
 assert.equal(s.review,2);assert.ok(s.entries[0].reasons.includes("Overlapping records — review required"));
});
