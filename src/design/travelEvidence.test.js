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
