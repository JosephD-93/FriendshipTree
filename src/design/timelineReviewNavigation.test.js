import test from "node:test";
import assert from "node:assert/strict";
import {orderedTimelineReview,stepTimelineReview,reviewInterval,compactEvidenceOverlaps} from "./timelineReviewNavigation.js";
test("chronological navigation includes all types and does not depend on scroll",()=>{
 const a={id:"a",start:10,end:20,kind:"social"},b={id:"b",start:40,end:50,kind:"location"},c={id:"c",start:40,end:50,kind:"journey"},rows=[c,b,a];
 assert.deepEqual(orderedTimelineReview(rows),[a,b,c]);
 assert.equal(stepTimelineReview(rows,null),a);assert.equal(stepTimelineReview(rows,a),b);assert.equal(stepTimelineReview(rows,b),c);assert.equal(stepTimelineReview(rows,c),a);
 assert.equal(stepTimelineReview([a,c],b),c);assert.equal(stepTimelineReview([a,c],b,-1),a);assert.equal(stepTimelineReview([],a),null);
});
test("review highlight spans the interval and point markers remain visible",()=>{
 assert.deepEqual(reviewInterval({start:20,end:50},1440,2),{top:40,height:60});
 assert.deepEqual(reviewInterval({start:0,end:0},1440,2),{top:0,height:14});
 assert.deepEqual(reviewInterval({start:1440,end:1440},1440,2),{top:2866,height:14});
});

test("point evidence belongs to the interval containing its time, including boundary points",()=>{
 const a={start:20,end:40},b={start:40,end:60};
 assert.equal(compactEvidenceOverlaps({start:40,end:40},a),false);
 assert.equal(compactEvidenceOverlaps({start:40,end:40},b),true);
 assert.equal(compactEvidenceOverlaps({start:35,end:45},a),true);
 assert.equal(compactEvidenceOverlaps({start:35,end:45},b),true);
});
