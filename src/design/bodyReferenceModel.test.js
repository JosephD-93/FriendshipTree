import test from "node:test";
import assert from "node:assert/strict";
import {compositionRows,scientificReference,historicalReference,chooseBodyReference,referenceStatus,bodyReferenceGeometry,normalizeBodyProfile} from "./bodyReferenceModel.js";
const profile={height:178,sex:"men",ageGroup:"24-34",group:"combined",swiss:true};
const row={id:"latest",localTime:"2026-12-11T08:00:00",source:"Fitdays export",values:{weight:73.2,fat:12.2,fatMass:8.9,lean:64.3}};
test("published comparison uses actual Gallagher table values and selected groups",()=>{
 const ref=scientificReference("fat",row,profile);assert.equal(ref.lo,8);assert.equal(ref.hi,20);assert.equal(ref.upperExclusive,true);assert.equal(referenceStatus(20,ref),"Above comparison band");
 assert.equal(scientificReference("fat",row,{...profile,group:"japan"}).lo,13);
 assert.equal(scientificReference("fat",row,{...profile,sex:"women",ageGroup:"40-59"}).hi,34);
 assert.equal(scientificReference("fat",row,{...profile,group:""}),null);
 assert.equal(scientificReference("fat",row,{...profile,ageGroup:"80+"}),null);
 const mass=scientificReference("fatMass",row,profile);assert.ok(Math.abs(mass.lo-5.856)<1e-10);assert.ok(Math.abs(mass.hi-14.64)<1e-10);
 assert.equal(scientificReference("fatMass",{values:{fatMass:8.9}},profile),null);
});
test("derived indexes are read-only and never pair separate measurements",()=>{
 const view=compositionRows([row,{id:"weight",values:{weight:72}},{id:"fat",values:{fat:10}}],profile);
 assert.ok(Math.abs(view[0].values.ffmi-20.293)<.01);assert.ok(Math.abs(view[0].values.fmi-2.809)<.01);
 assert.equal(row.values.ffmi,undefined);assert.equal(view[1].values.ffmi,undefined);assert.equal(view[2].values.fmi,undefined);
 assert.equal(compositionRows([row],{} )[0].values.ffmi,undefined);
 const ref=scientificReference("ffmi",view[0],profile);assert.equal(ref.type,"threshold");assert.equal(ref.lo,17);assert.equal(ref.hi,undefined);assert.equal(scientificReference("ffmi",view[0],{...profile,sex:"women"}).lo,15);
 assert.equal(scientificReference("fmi",view[0],profile).median,4);assert.equal(scientificReference("fmi",view[0],{...profile,swiss:false}),null);
});
test("history uses earlier distinct days and same measurement source, not health categories",()=>{
 const rows=[row,...[1,2,3,4,5].map((v,i)=>({...row,id:"r"+i,localTime:"2026-12-0"+(i+1)+"T08:00:00",values:{protein:v}})),{...row,localTime:"2026-12-05T09:00:00",values:{protein:6}},{...row,source:"Health Connect",localTime:"2026-12-06T08:00:00",values:{protein:100}},{...row,localTime:"2026-12-11T07:00:00",values:{protein:100}}];
 const ref=historicalReference(rows,"protein",row);assert.equal(ref.n,5);assert.equal(ref.median,3);assert.equal(ref.lo,2);assert.equal(ref.hi,4);assert.equal(ref.kind,"personal");assert.equal(historicalReference(rows.slice(0,3),"protein",row),null);
 assert.equal(scientificReference("skeletal",row,profile),null);assert.equal(scientificReference("protein",row,profile),null);
});
test("manufacturer and custom references are explicit, no inferred identity or fake ideal",()=>{
 const c={lo:50,hi:65,kind:"manufacturer",source:"Fitdays printed report"};
 assert.equal(chooseBodyReference([],"water",row,profile,c),null);
 assert.equal(chooseBodyReference([],"water",row,{...profile,mode:"manufacturer"},c).kind,"manufacturer");
 assert.equal(chooseBodyReference([],"water",row,{...profile,mode:"custom"},c),null);
 assert.equal(normalizeBodyProfile({height:"",sex:"?",group:"?"}).height,null);
 const geo=bodyReferenceGeometry(20,{type:"threshold",lo:17});assert.ok(geo.pos>geo.line);
});

test("FMI P5/P50/P95 verified age-specific bands and safe legacy selection",()=>{const band=scientificReference("fmi",row,profile);assert.deepEqual([band.lo,band.median,band.hi,band.kind],[2.2,4,7,"population"]);assert.equal(referenceStatus(2.2,band),"Within population P5–P95");assert.equal(referenceStatus(2,band),"Below P5");const female=scientificReference("fmi",row,{...profile,sex:"women",ageGroup:"55-59"});assert.deepEqual([female.lo,female.median,female.hi],[4.5,8.3,13.5]);assert.equal(scientificReference("fmi",row,{...profile,ageGroup:"40-59"}),null);assert.equal(scientificReference("fmi",row,{...profile,ageGroup:"75-79"}),null);assert.equal(scientificReference("fat",row,{...profile,ageGroup:"55-59"}).hi,22);});
