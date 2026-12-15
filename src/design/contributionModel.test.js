import test from "node:test";
import assert from "node:assert/strict";
import {normaliseContributions,rateExperience,readContributions,saveContributions} from "./contributionModel.js";
test("each area has an independent optional 1–3 contribution",()=>{
 const entry=rateExperience({id:"climb"},{health:3,social:2,growth:1,rest:0,security:4},"2026-12-15");
 assert.deepEqual(entry.contributions,{health:3,social:2,growth:1});
 assert.equal(entry.contributionsReviewedAt,"2026-12-15");
});
test("ratings do not modify original records and malformed storage is safe",()=>{
 const original={id:"conversation"};rateExperience(original,{social:3});assert.equal(original.contributions,undefined);
 const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 saveContributions(storage,[{id:"conversation",contributions:normaliseContributions({social:3})}]);
 assert.equal(readContributions(storage)[0].contributions.social,3);
 data.set("ft_activity_contributions_v1","bad");assert.deepEqual(readContributions(storage),[]);
});

test("calendar event contribution records are namespaced from goals",async()=>{
 const {calendarContributionId}=await import("./calendarContributionId.js");
 assert.equal(calendarContributionId("event-42"),"calendar:event-42");
 assert.notEqual(calendarContributionId("event-42"),"event-42");
});
