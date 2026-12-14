import test from "node:test";
import assert from "node:assert/strict";
import {healthReview} from "./healthReview.js";
import {ageModels} from "./anthropoAgeModel.js";
test("review distinguishes latest partial panel, reference ranges and missing data",()=>{
 const p={dob:"1990-01-01",sex:"men",assessments:[],blood:[{date:"2025-01-01",values:{albumin:42}},{date:"2026-01-01",values:{albumin:42,crp:8,rdw:14.5},ranges:{albumin:{lo:35,hi:50},crp:{lo:0,hi:5}}}]};
 const r=healthReview(p,{});assert.equal(r.review[0].label,"CRP (quantified)");assert.equal(r.within[0].label,"Albumin");assert.equal(r.info[0].label,"RDW-CV");assert.ok(r.missing.some(x=>x.detail.includes("Missing quantified PhenoAge inputs")));assert.ok(!r.missing.some(x=>x.label==="Birth date"));
});
test("Fitdays history uses most recent real reading per calendar day",()=>{const p={dob:"1990-01-01",assessments:[],blood:[]};const mk=(id,time,age,source="Fitdays export")=>({id,source,localTime:time,values:{age}});const result=ageModels(p,[mk("new","2026-01-01T10:00",30),mk("old","2026-01-01T09:00",31),mk("other","2026-01-01T12:00",99,"Health Connect"),mk("previous","2025-12-31T09:00",32)]);assert.deepEqual(result.fitdays.map(x=>x.value),[32,30]);});
