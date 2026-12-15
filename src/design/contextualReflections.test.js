import test from "node:test";
import assert from "node:assert/strict";
import {unusualContributionPrompts} from "./contextualReflections.js";
const now=Date.parse("2026-12-15T16:00:00Z");
const row=(id,health,updatedAt="2026-12-15T12:00:00Z")=>({id:"calendar:"+id,activityTitle:"Gym",contributions:{health},updatedAt});
test("recent unusual contribution yields a contextual reflection",()=>{
 const records=[row("a",3),row("b",3),row("c",1)];
 const suggestions=unusualContributionPrompts({records,area:"health",now});
 assert.equal(suggestions.length,1);
 assert.equal(suggestions[0].activityId,"calendar:c");
 assert.match(suggestions[0].question,/less positively/);
});
test("do not repeat a recorded reflection or suggest for unrelated area",()=>{
 const records=[row("a",3),row("b",3),row("c",1)];
 assert.deepEqual(unusualContributionPrompts({records,area:"social",now}),[]);
 assert.deepEqual(unusualContributionPrompts({records,area:"health",now,history:[{activityId:"calendar:c",area:"health"}]}),[]);
});
test("old, future and unsupported experiences do not trigger prompts",()=>{
 const records=[row("a",3),row("b",3),row("c",1,"2026-11-01T00:00:00Z")];
 assert.deepEqual(unusualContributionPrompts({records,area:"health",now}),[]);
});
