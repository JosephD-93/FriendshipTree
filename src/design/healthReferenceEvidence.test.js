import test from "node:test";
import assert from "node:assert/strict";
import {HEALTH_EVIDENCE,referenceEvidenceLabel,recordedEvidence,labEvidence} from "./healthReferenceEvidence.js";
test("clinical reference distinguishes recommendation, publication and update",()=>{
 const e=HEALTH_EVIDENCE.waist,label=referenceEvidenceLabel(e);
 assert.match(label,/NICE/);assert.match(label,/Recommendation year 2022/);assert.match(label,/Published 2025-01-14/);assert.match(label,/Guideline updated 2026-01-08/);
});
test("research publication and validation are not claimed as a model revision",()=>{
 const e=HEALTH_EVIDENCE.anthro;assert.match(referenceEvidenceLabel(e),/Study year 2022/);assert.match(referenceEvidenceLabel(e),/Model revision date not recorded/);
 assert.equal(e.secondaryLabel,"2025 multinational validation");
});
test("unknown lab dates remain unknown and a sample date or filename is not provenance",()=>{
 const e=labEvidence({date:"2026-12-01",source:"report.pdf"});
 assert.equal(e.organisation,"");assert.equal(e.year,"");assert.equal(e.updated,"");assert.match(referenceEvidenceLabel(e),/Organisation not recorded/);
});
test("per-marker evidence overrides report evidence; resetting restores report metadata",()=>{
 const report={organisation:"Lab A",year:"2020",updated:"2023"};
 const draw={referenceEvidence:report,ranges:{albumin:{lo:35,hi:50,evidence:{organisation:"Lab B",year:"2021"}},crp:{evidence:null}}};
 assert.equal(labEvidence(draw,"albumin").organisation,"Lab B");
 assert.equal(labEvidence(draw,"albumin").updated,"");
 assert.deepEqual(labEvidence(draw,"crp"),recordedEvidence(report));
 assert.equal(draw.ranges.albumin.lo,35);
});
