import test from "node:test";
import assert from "node:assert/strict";
import {associatedSections,sectionItems,withAssociatedSections} from "./lifeSections.js";

test("legacy single-area records remain visible",()=>{
 const legacy={dimensionId:"social",title:"See James"};
 assert.deepEqual(associatedSections(legacy),["social"]);
 assert.deepEqual(sectionItems([legacy],"social"),[legacy]);
});
test("goals appear in all associated areas without duplication",()=>{
 const goal=withAssociatedSections({id:"climb",dimensionId:"health"},["health","social","growth","social"]);
 assert.equal(goal.dimensionId,"health");
 assert.deepEqual(goal.dimensionIds,["health","social","growth"]);
 for(const id of goal.dimensionIds)assert.deepEqual(sectionItems([goal],id),[goal]);
 assert.deepEqual(sectionItems([goal],"mind"),[]);
});
test("unknown IDs are ignored and primary legacy ID is preserved on empty selection",()=>{
 const goal=withAssociatedSections({dimensionId:"social"},["missing"]);
 assert.equal(goal.dimensionId,"social");
 assert.deepEqual(associatedSections(goal),["social"]);
});
