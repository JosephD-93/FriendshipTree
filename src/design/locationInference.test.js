import test from "node:test";
import assert from "node:assert/strict";
import {weightedLocation,fitLocationShape,decodeLocations,inferLocationStays} from "./locationInference.js";
import {matchPlace,clumpLocationVisits,locationVisitDetails} from "./locationHistory.js";
const base=Date.parse("2026-12-01T10:00:00"),pt=(m,x,accuracy=5,y=0)=>({t:base+m*60000,lat:53+y/111195,lng:-2+x/(111195*Math.cos(53*Math.PI/180)),accuracy});
const place=(id,x)=>({id,name:id,status:"recognised",radius:50,lat:pt(0,x).lat,lng:pt(0,x).lng});
const a=place("A",0),b=place("B",40);
test("precise observations outweigh inaccurate points and confirmed samples fit a regularised ellipse",()=>{
 const center=weightedLocation([pt(0,0,5),pt(1,40,50)]);assert.ok(Math.abs(center.lng-a.lng)<.00002);
 const shape=fitLocationShape(a,[pt(0,-10),pt(1,-6),pt(2,-2),pt(3,2),pt(4,6),pt(5,10)]);assert.ok(shape.xx>shape.yy);assert.ok(shape.xx*shape.yy>shape.xy**2);
});
test("chronological matching resists an inaccurate neighbouring point and separates a genuine second stay",()=>{
 const points=[pt(0,0),pt(1,1),pt(2,40,60),pt(3,0),pt(4,1),pt(5,0),pt(6,40),pt(7,41),pt(8,40),pt(9,39),pt(10,40),pt(11,40)];
 const path=decodeLocations(points,[a,b]);assert.equal(path[2].placeId,"A");assert.equal(path.at(-1).placeId,"B");
 const stays=inferLocationStays(points,[a,b]);assert.deepEqual(stays.map(s=>s.placeId),["A","B"]);assert.ok(stays.every(s=>!s.reviewOnly));
});
test("equidistant observations remain uncertain and cannot be reassigned by a simple radius",()=>{
 const rows=inferLocationStays(Array.from({length:7},(_,i)=>pt(i,20,20)),[a,b]);assert.equal(rows.length,1);assert.equal(rows[0].reviewOnly,true);assert.equal(matchPlace(rows[0],[a]),null);
});
test("long observation gaps and moving journeys are not converted to one continuous stay",()=>{
 const points=[0,1,2,3,20,21,22,23].map(m=>pt(m,0));
 const stays=inferLocationStays(points,[a]);assert.equal(stays.length,2);assert.equal(clumpLocationVisits(stays).length,2);
 assert.equal(inferLocationStays(Array.from({length:10},(_,i)=>pt(i,i*200)),[]).length,0);
 const evidence=locationVisitDetails(stays[0]);assert.equal(evidence.modelInferred,true);assert.equal(evidence.sampleCount,4);
});
test("unknown stops remain reviewable and hidden places are excluded",()=>{
 const points=Array.from({length:7},(_,i)=>pt(i,0));assert.equal(inferLocationStays(points,[])[0].reviewOnly,true);
 assert.equal(inferLocationStays(points,[{...a,status:"hidden"}]).length,0);
});

import {validLocationBoundary,locationClearance,chooseBoundaryPlace} from "./locationBoundaries.js";
import {estimateJourneys} from "./adventureModel.js";
test("drawn campus boundary retains broad location when a child is uncertain and recognises reliable building stays",()=>{
 const campus={...place("campus",0),radius:250,boundary:[pt(0,-150,5,-150),pt(0,150,5,-150),pt(0,150,5,150),pt(0,-150,5,150)].map(({lat,lng})=>({lat,lng}))};
 const child={...place("science",40),parentId:"campus",radius:20};
 assert.ok(validLocationBoundary(campus.boundary));assert.ok(locationClearance(pt(0,140),campus)>0);assert.ok(locationClearance(pt(0,180),campus)<0);
 assert.equal(chooseBoundaryPlace(pt(0,40),[campus,child],5).id,"science");
 assert.equal(chooseBoundaryPlace(pt(0,40),[campus,child],35).id,"campus");
 assert.equal(inferLocationStays(Array.from({length:7},(_,i)=>pt(i,40,5)),[campus,child])[0].placeId,"science");
 assert.equal(inferLocationStays(Array.from({length:7},(_,i)=>pt(i,40,35)),[campus,child])[0].placeId,"campus");
 assert.equal(validLocationBoundary([campus.boundary[0],campus.boundary[2],campus.boundary[1],campus.boundary[3]]),false);
 const day="2026-12-01",points=[pt(0,-110),pt(1,-40),pt(2,30),pt(3,110)];
 assert.equal(estimateJourneys(day,points,[],[],[campus,child]).length,0);
});

test("workplace continuity bridges short indoor gaps but preserves observed coverage",()=>{
 const work={...place("Work",0),radius:110};
 const points=[pt(0,0),pt(1,4),pt(2,6),pt(3,0),pt(11,115,65),pt(12,100,55),pt(21,55),pt(22,60),pt(23,65),pt(24,50)];
 const stays=inferLocationStays(points,[work]);
 assert.equal(stays.length,1);assert.equal(stays[0].placeId,"Work");assert.equal(stays[0].siteContinuity,true);
 const detail=locationVisitDetails(stays[0]);assert.equal(detail.visitEnd-detail.visitStart,24);assert.ok(detail.estimatedGapMinutes>=16);assert.ok(detail.recordedMinutes>0);
});
test("ordinary locations bridge only short gaps; campus continuity does not claim an hour with no observations",()=>{
 const near=[0,1,2,3,12,13,14,15].map(m=>pt(m,0));
 assert.equal(inferLocationStays(near,[a]).length,1);
 const work={...a,radius:150},long=[0,1,2,3,64,65,66,67].map(m=>pt(m,0));
 assert.equal(inferLocationStays(long,[work]).length,2);
});
test("site continuity uses motion only with matching fixes and never masks vehicle departure",()=>{
 const work={...a,radius:150},points=[0,1,2,3,38,39,40,41].map(m=>pt(m,0));
 assert.equal(inferLocationStays(points,[work]).length,2);
 const stationary={mode:"still",start:base+3*60000,end:base+38*60000};
 assert.equal(inferLocationStays(points,[work],"device-location",{motion:[stationary]}).length,1);
 const vehicle={mode:"vehicle",start:base+10*60000,end:base+20*60000};
 assert.equal(inferLocationStays(points,[work],"device-location",{motion:[stationary,vehicle]}).length,2);
});
test("a genuine departure, competing place or manual review blocks an indoor bridge",()=>{
 const work={...a,radius:120},shop=place("Shop",400);
 const points=[0,1,2,3].map(m=>pt(m,0)).concat([8,9,10,11].map(m=>pt(m,400)),[16,17,18,19].map(m=>pt(m,0)));
 const result=inferLocationStays(points,[work,shop]);
 assert.deepEqual(result.map(s=>s.placeId),["A","Shop","A"]);
 const outside=[0,1,2,3].map(m=>pt(m,0)).concat(pt(7,400),[12,13,14,15].map(m=>pt(m,0)));
 assert.equal(inferLocationStays(outside,[work]).filter(s=>s.placeId==="A").length,2);
 const nearby=[0,1,2,3,12,13,14,15].map(m=>pt(m,0));
 assert.equal(inferLocationStays(nearby,[work],"device-location",{reviews:[{startMs:base+5*60000,endMs:base+10*60000}]}).length,2);
});
test("a mixed building stay can be consolidated into the drawn parent site",()=>{
 const campus={...place("campus",0),radius:200,boundary:[pt(0,-150,5,-150),pt(0,150,5,-150),pt(0,150,5,150),pt(0,-150,5,150)].map(({lat,lng})=>({lat,lng}))};
 const child={...place("science",40),parentId:"campus",radius:20};
 const points=[0,1,2,3].map(m=>pt(m,40)).concat([12,13,14,15].map(m=>pt(m,-90)));
 const result=inferLocationStays(points,[campus,child]);assert.equal(result.length,1);assert.equal(result[0].placeId,"campus");assert.equal(result[0].siteContinuity,true);
});

test("duplicate fixes do not manufacture a stay; contradictory same-time fixes are discarded",()=>{
 const duplicate=[pt(0,0),pt(0,0),pt(3,0),pt(3,0)];
 assert.equal(inferLocationStays(duplicate,[a]).length,0);
 assert.equal(decodeLocations([pt(0,0),pt(0,100)],[a]).length,0);
});
test("accurate observations bound arrival and departure while leaving recorded coverage unchanged",()=>{
 const points=[pt(0,100),pt(1,0),pt(2,0),pt(3,0),pt(4,0),pt(5,0),pt(6,100)];
 const [v]=inferLocationStays(points,[a]);
 assert.equal(v.placeId,"A");assert.equal(v.confidenceLevel,"high");
 assert.equal(v.timingEvidence.arrival.estimate,base+30000);
 assert.equal(v.timingEvidence.departure.estimate,base+5.5*60000);
 assert.equal(v.startMs,base+60000);assert.equal(v.endMs,base+5*60000);
});
test("no arrival estimate across a long or inaccurate gap",()=>{
 const points=[pt(-10,100),pt(0,0),pt(1,0),pt(2,0),pt(3,0),pt(4,100,50)];
 const [v]=inferLocationStays(points,[a]);assert.equal(v.timingEvidence.arrival,null);assert.equal(v.timingEvidence.departure,null);
});
