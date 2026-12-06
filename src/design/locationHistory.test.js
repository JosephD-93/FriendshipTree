import test from "node:test";import assert from "node:assert/strict";import {importVisits,mergeImports,placeStats,matchPlace,detectedVisits,parseCoords} from "./locationHistory.js";
const visit=(id,start,end,coords="53.0°, -2.0°",hierarchy=0)=>({startTime:start,endTime:end,visit:{hierarchyLevel:hierarchy,topCandidate:{placeId:id,placeLocation:{latLng:coords}}}});
test("overnight visit splits at midnight but counts as one and reimport is idempotent",()=>{const a=importVisits({semanticSegments:[visit("gym","2026-12-01T23:00:00","2026-12-02T01:00:00")]});assert.equal(a.length,2);assert.equal(placeStats(a).count,1);assert.equal(placeStats(a).minutes,120);assert.equal(mergeImports(a,a).length,2);});
test("radius plus aliases and nested visits union; hidden and ambiguous matches are excluded",()=>{const a=importVisits({semanticSegments:[visit("a","2026-12-01T10:00:00","2026-12-01T11:00:00"),visit("b","2026-12-01T10:15:00","2026-12-01T11:15:00","53.0001°, -2.0°",1)]});const p={id:"a",aliases:["a"],status:"recognised",name:"Gym",radius:75,...parseCoords("53°, -2°")};const out=detectedVisits(a,[p]);assert.equal(out.length,1);assert.equal(out[0].end-out[0].start,75);assert.equal(matchPlace(a.find(v=>v.placeId==="b"),[p,{...p,id:"c",aliases:["c"]}]),null);assert.equal(detectedVisits(a,[p,{id:"b",aliases:["b"],status:"hidden"}]).length,1);});

import {makeStayReview,applyStayReviews} from "./locationHistory.js";
test("stay corrections are scoped to the chosen day and time, and original evidence survives",()=>{
 const v={day:"2026-12-06",placeId:"old",start:600,end:720,lat:53,lng:-2},other={...v,day:"2026-12-07"},target={id:"new",name:"Gym",status:"recognised",lat:53.0001,lng:-2},stay={...v,id:"stay",start:630,end:660,name:"Unknown"};
 const r=makeStayReview(stay,"assign","new"),out=applyStayReviews([v,other],[r],[target]);
 assert.deepEqual(out.map(x=>[x.day,x.placeId,x.start,x.end]),[[v.day,"old",600,630],[v.day,"new",630,660],[v.day,"old",660,720],[other.day,"old",600,720]]);
 assert.equal(out[1].fragments[0].placeId,"old");assert.equal(out[1].manualReview,true);
 const hide=makeStayReview(stay,"ignore");assert.equal(applyStayReviews([v,other],[hide],[target]).length,3);
 assert.deepEqual(applyStayReviews([v,other],[],[target]),[v,other]);
});
