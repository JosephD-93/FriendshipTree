import test from "node:test";
import assert from "node:assert/strict";
import {activitySignature,suggestContributions} from "./contributionLearning.js";
const record=(id,title,contributions)=>({id:"calendar:"+id,activityTitle:title,contributions});
test("activity names match without case and punctuation differences",()=>assert.equal(activitySignature(" Climbing - James! "),activitySignature("climbing james")));
test("two consistent experiences suggest a rating without altering records",()=>{
 const rows=[record(1,"Climbing with James",{health:3,social:2}),record(2,"climbing with james",{health:3,social:2})];
 assert.deepEqual(suggestContributions({title:"Climbing with James",records:rows}),{health:{level:3,examples:2},social:{level:2,examples:2}});
 assert.equal(rows[0].contributions.health,3);
});
test("uncertain, insufficient and unrelated ratings do not suggest",()=>{
 const rows=[record(1,"Gym",{health:1}),record(2,"Gym",{health:3}),record(3,"Walking",{health:2})];
 assert.deepEqual(suggestContributions({title:"Gym",records:rows}),{});
 assert.deepEqual(suggestContributions({title:"Walking",records:rows}),{});
 assert.deepEqual(suggestContributions({title:"Gym",records:rows,excludeId:"calendar:1"}),{});
});
