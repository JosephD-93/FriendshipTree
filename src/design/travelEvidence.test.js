import test from "node:test";import assert from "node:assert/strict";import {applyTravelEvidence} from "./travelEvidence.js";
const day="2026-12-07",start=+new Date(day+"T10:00:00"),j={start:600,end:630,mode:"vehicle"};
test("matching cycling workout improves an uncertain journey, manual and conflicting evidence win",()=>{const w={date:new Date(start).toISOString(),duration:30,type:"cycling"};assert.equal(applyTravelEvidence(day,[j],[w])[0].mode,"cycling");assert.equal(applyTravelEvidence(day,[{...j,corrected:true,mode:"car"}],[w])[0].mode,"car");assert.equal(applyTravelEvidence(day,[j],[w],[{start,end:start+1800000,mode:"vehicle"}])[0].mode,"vehicle");assert.equal(applyTravelEvidence(day,[j],[],[{start,end:start+1800000,mode:"car"}])[0].mode,"car");assert.equal(applyTravelEvidence(day,[{...j,mode:"train"}],[],[{start,end:start+1800000,mode:"car"}])[0].mode,"train")});

test("linked car supports a GPS journey with multiple partial intervals but not competing modes",()=>{
 const i=(a,b)=>({mode:"car",start:start+a*60000,end:start+b*60000});
 assert.equal(applyTravelEvidence(day,[j],[],[i(0,9),i(10,18)])[0].mode,"car");
 assert.equal(applyTravelEvidence(day,[j],[],[i(0,9),i(0,9)])[0].mode,"vehicle");
 assert.equal(applyTravelEvidence(day,[{...j,mode:"unknown"}],[],[i(0,20)])[0].mode,"car");
 assert.equal(applyTravelEvidence(day,[{...j,mode:"train"}],[],[i(0,30)])[0].mode,"train");
});

test("car connection at both ends supports one continuous journey despite a long dropout",()=>{
 const i=(a,b,mode="car")=>({mode,start:start+a*60000,end:start+b*60000});
 const evidence=[i(0,2),i(28,30)];
 const out=applyTravelEvidence(day,[j],[],evidence)[0];
 assert.equal(out.mode,"car");assert.equal(out.carBookended,true);assert.equal(out.carCoverage,13);
 assert.equal(applyTravelEvidence(day,[j],[],[i(0,2)])[0].mode,"vehicle");
 assert.equal(applyTravelEvidence(day,[j],[],[i(-5,-1),i(31,35)])[0].mode,"vehicle");
 assert.equal(applyTravelEvidence(day,[j],[],[...evidence,i(10,22,"cycling")])[0].mode,"vehicle");
 assert.equal(applyTravelEvidence(day,[{...j,mode:"train"}],[],evidence)[0].mode,"train");
 assert.equal(applyTravelEvidence(day,[{...j,mode:"bus",corrected:true}],[],evidence)[0].mode,"bus");
});
