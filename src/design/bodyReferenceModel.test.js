import test from "node:test";
import assert from "node:assert/strict";
import {bodyReferenceRows,scientificBand,personalBand,chooseBodyReference,bodyReferencePosition,cleanReferenceProfile} from "./bodyReferenceModel.js";
const row={id:"a",localTime:"2026-12-11T07:00:00",source:"Fitdays export",values:{weight:73.2,fat:12.2,fatMass:8.9,lean:64.3,protein:20,bmi:23.1}};
const p={height:178,age:33,sex:"men",group:"White",population:true};
test("original data stays unchanged; indices use same-session masses and confirmed height",()=>{
 const before=JSON.stringify(row),r=bodyReferenceRows([row],p)[0];
 assert.equal(JSON.stringify(row),before);assert.equal(r.values.lean,64.3);assert.ok(Math.abs(r.values.ffmi-64.3/1.78**2)<1e-10);assert.ok(Math.abs(r.values.fmi-8.9/1.78**2)<1e-10);
 assert.equal(bodyReferenceRows([row],{})[0].values.ffmi,undefined);
 const missing={...row,values:{weight:70}};assert.equal(bodyReferenceRows([missing],p)[0].values.fmi,undefined);
});
test("Gallagher table uses explicit group, age and sex with exclusive upper boundary",()=>{
 const band=scientificBand("fat",row,p);assert.deepEqual([band.lo,band.hi,band.upperExclusive],[8,21,true]);
 assert.equal(scientificBand("fat",row,{...p,group:""}),null);assert.equal(scientificBand("fat",row,{...p,age:80}),null);
 assert.deepEqual([scientificBand("fat",row,{...p,sex:"women",age:45,group:"Asian"}).lo,scientificBand("fat",row,{...p,sex:"women",age:45,group:"Asian"}).hi],[25,36]);
 const mass=scientificBand("fatMass",row,p);assert.ok(Math.abs(mass.lo-73.2*.08)<1e-10);
 const lean=scientificBand("lean",row,p);assert.ok(Math.abs(lean.lo-73.2*.79)<1e-10);assert.equal(lean.lowerExclusive,true);
});
test("GLIM has one threshold, FMI is opt-in population distribution",()=>{
 const b=scientificBand("ffmi",row,p);assert.equal(b.threshold,17);assert.equal(b.hi,undefined);assert.equal(scientificBand("ffmi",row,{...p,sex:"women"}).threshold,15);
 const f=scientificBand("fmi",row,p);assert.deepEqual([f.lo,f.centre,f.hi],[2.2,4,7]);assert.equal(f.kind,"population");
 assert.equal(scientificBand("fmi",row,{...p,population:false}),null);assert.equal(scientificBand("protein",row,p),null);assert.equal(scientificBand("skeletal",row,p),null);
 assert.equal(bodyReferencePosition(17,b),45);assert.equal(bodyReferencePosition(4,f),50);
});
test("personal baseline excludes current day, old readings, other sources, and repeated-day weighting",()=>{
 const earlier=Array.from({length:5},(_,i)=>({...row,id:String(i),localTime:"2026-12-0"+(i+1)+"T07:00:00",values:{protein:10+i}}));
 const duplicate={...earlier[0],localTime:"2026-12-01T08:00:00",values:{protein:11}};
 const other={...earlier[0],localTime:"2026-12-08T07:00:00",source:"Health Connect",values:{protein:99}};
 const old={...earlier[0],localTime:"2025-12-01T07:00:00",values:{protein:1}};
 const r=personalBand("protein",row,[...earlier,duplicate,other,old,row]);assert.equal(r.n,5);assert.equal(r.centre,12);assert.equal(r.kind,"personal");assert.equal(personalBand("protein",row,[row]).kind,"insufficient");
 const stable=personalBand("protein",row,earlier.map(v=>({...v,values:{protein:20}})));assert.equal(bodyReferencePosition(20,stable),50);assert.ok(Number.isFinite(bodyReferencePosition(21,stable)));
});
test("manufacturer and custom bands are explicit, no implicit classification",()=>{
 const custom={lo:15,hi:25,source:"Report",kind:"manufacturer"};
 assert.equal(chooseBodyReference("protein",row,[row],{...p,mode:"manufacturer"},custom).kind,"manufacturer");
 assert.equal(chooseBodyReference("protein",row,[row],{...p,mode:"evidence"},custom).kind,"insufficient");
 assert.equal(cleanReferenceProfile({height:0,age:0,sex:"unknown",group:"unknown"}).height,"");
});
