import test from "node:test";
import assert from "node:assert/strict";
import {parseBloodReport,bloodDraftFromReview} from "./bloodReportImport.js";
test("explicit UK units and supported US conversions",()=>{
 const r=parseBloodReport("marker,value,unit,lower,upper,date\nAlbumin,4.2,g/dL,3.5,5,2026-12-01\nCreatinine,1,mg/dL,,,2026-12-01\nCRP,0.2,mg/dL,,,2026-12-01\nWhite blood cells,6.8,10^3/uL,,,2026-12-01");
 assert.equal(r.blocked,false);assert.equal(r.date,"2026-12-01");
 assert.equal(r.candidates.length,4);assert.equal(r.candidates[0].value,42);assert.deepEqual(r.candidates[0].range,{lo:35,hi:50});assert.equal(r.candidates[1].value,88.4);assert.equal(r.candidates[2].value,2);assert.equal(r.candidates[3].value,6.8);
});
test("paste text with explicit units and intervals",()=>{
 const r=parseBloodReport("Albumin 42 g/L 35-50\nFasting glucose 5.3 mmol/L\nMCV 90 fL\nLymphocytes 30 %");
 assert.deepEqual(r.candidates.map(x=>x.key),["albumin","glucose","mcv","lymph"]);
 assert.deepEqual(r.candidates[0].range,{lo:35,hi:50});
});
test("ambiguous glucose, absolute lymphocyte counts, censored CRP and RDW-SD never imported",()=>{
 const r=parseBloodReport("Glucose 5.3 mmol/L\nLymphocytes 2.1 x10^9/L\nCRP < 1 mg/L\nRDW-SD 40 fL");
 assert.equal(r.candidates.length,0);assert.equal(r.issues.length,4);
});
test("duplicate marker and multiple dates cannot silently merge",()=>{
 const r=parseBloodReport("marker,value,unit,date\nAlbumin,42,g/L,2026-12-01\nAlbumin,43,g/L,2026-12-02\nCRP,2,mg/L,2026-12-02");
 assert.equal(r.blocked,true);assert.deepEqual(r.candidates.map(x=>x.key),["crp"]);
 assert.throws(()=>bloodDraftFromReview(r,["crp"],"2026-12-02"));
});
test("only individually confirmed markers populate a new draft; date must match",()=>{
 const r=parseBloodReport("date: 2026-12-01\nAlbumin 42 g/L\nCRP 2 mg/L");
 assert.throws(()=>bloodDraftFromReview(r,[],"2026-12-01"));
 assert.throws(()=>bloodDraftFromReview(r,["albumin"],"2026-12-02"));
 assert.deepEqual(bloodDraftFromReview(r,["albumin"],"2026-12-01","report").values,{albumin:"42"});
 assert.equal(bloodDraftFromReview(r,["albumin"],"2026-12-01").imported.albumin.originalUnit,"g/L");
});

test("unfamiliar, censored and qualitative observations are retained only in additional records",()=>{
 const r=parseBloodReport("marker,value,unit,lower,upper,date\nAFP,3.1,kIU/L,0,7,2026-12-01\nCRP,<1,mg/L,,,2026-12-01\nAntibody screen,Negative,,,,2026-12-01\nAlbumin,42,g/L,,,2026-12-01");
 assert.deepEqual(r.candidates.map(x=>x.key),["albumin"]);
 assert.deepEqual(r.additional.map(x=>x.name),["AFP","CRP","Antibody screen"]);
 assert.equal(r.additional[0].reference,"0 – 7");
 const d=bloodDraftFromReview(r,[r.additional[0].key,r.additional[1].key,r.additional[2].key],"2026-12-01");
 assert.deepEqual(d.values,{});
 assert.equal(d.additional[1].result,"<1");
 assert.equal(d.additional[2].result,"Negative");
 assert.throws(()=>bloodDraftFromReview(r,[],"2026-12-01"));
});
test("unfamiliar text observations require explicit selection and a single draw date",()=>{
 const r=parseBloodReport("date: 2026-12-01\nPSA 1.2 ng/mL\nAlbumin 42 g/L");
 assert.equal(r.additional.length,1);
 assert.deepEqual(bloodDraftFromReview(r,["albumin"],"2026-12-01").additional,[]);
 const mixed=parseBloodReport("date: 2026-12-01\nPSA 1.2 ng/mL\ndate: 2026-12-02");
 assert.throws(()=>bloodDraftFromReview(mixed,[mixed.additional[0].key],"2026-12-01"));
});

import {catalogueTests,catalogueKey,exportCatalogue,reviewCatalogueCorrections,applyCatalogueCorrections} from "./labCatalogueExchange.js";
test("catalogue export is selective and excludes personal results, dates, references and sources",()=>{
 const draws=[{date:"2026-12-01",source:"Private lab",values:{albumin:42},additional:[{name:"AFP",unit:"kIU/L",result:"3.1",reference:"0–7"},{name:"PSA",unit:"ng/mL",result:"1.2"}]}];
 const [a]=catalogueTests(draws);
 const out=JSON.parse(exportCatalogue(draws,[catalogueKey(a)]));
 assert.deepEqual(out,{version:1,kind:"friendshiptree-test-catalogue",tests:[{name:"AFP",unit:"kIU/L"}]});
});
test("approved corrections change only classification, retain original identity and never modify model inputs",()=>{
 const draws=[{date:"2026-12-01",values:{albumin:42},additional:[{name:"AFP",unit:"kIU/L",result:"3.1",reference:"0–7"},{name:"AFP",unit:"ng/mL",result:"2"}]}];
 const correction={version:1,kind:"friendshiptree-test-corrections",tests:[{name:"AFP",unit:"kIU/L",displayName:"Alpha-fetoprotein",category:"Specialist tests"}]};
 const text=JSON.stringify(correction),[r]=reviewCatalogueCorrections(text,draws);
 const next=applyCatalogueCorrections(draws,text,[r.key]);
 assert.deepEqual(next[0].values,draws[0].values);
 assert.deepEqual(next[0].additional[0],{...draws[0].additional[0],name:"Alpha-fetoprotein",reportedName:"AFP",category:"Specialist tests"});
 assert.deepEqual(next[0].additional[1],draws[0].additional[1]);
 assert.equal(draws[0].additional[0].name,"AFP");
 assert.equal(catalogueTests(next)[0].name,"AFP");
 assert.throws(()=>applyCatalogueCorrections(draws,text,[]));
 assert.throws(()=>reviewCatalogueCorrections(JSON.stringify({...correction,tests:[{...correction.tests[0],unit:"wrong"}]}),draws));
 assert.throws(()=>reviewCatalogueCorrections(JSON.stringify({...correction,tests:[{...correction.tests[0],result:"9"}]}),draws));
 assert.throws(()=>reviewCatalogueCorrections(JSON.stringify({...correction,tests:[correction.tests[0],correction.tests[0]]}),draws));
});
