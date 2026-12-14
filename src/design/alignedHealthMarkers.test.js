import test from "node:test";
import assert from "node:assert/strict";
import {laboratoryMarkerReference,markerNumber,markerTone,markerStatus,alignedMarkerGeometry} from "./alignedHealthMarkers.js";
test("clinical and laboratory colours use recorded limits, not rounded values or severity assumptions",()=>{
 const bmi={kind:"clinical",type:"band",lo:18.5,hi:25,upperExclusive:true};
 assert.equal(markerTone(24.99,bmi),"within");assert.equal(markerTone(25,bmi),"outside");
 assert.equal(markerTone(17,bmi),"outside");
 const lab=laboratoryMarkerReference({lo:"0",hi:"5",reference:"0–5"});
 assert.equal(markerTone(0,lab),"within");assert.equal(markerTone(5,lab),"within");assert.equal(markerTone(5.01,lab),"outside");
 for(const kind of ["research","population","personal","manufacturer","custom"])assert.equal(markerTone(100,{...bmi,kind}),"neutral");
 const cutoff={kind:"clinical",type:"threshold",lo:17};assert.equal(markerTone(16,cutoff),"outside");assert.equal(markerTone(17,cutoff),"neutral");
});
test("reference centre is aligned at 50 percent, with real medians and one-sided cutoffs",()=>{
 const a={kind:"personal",type:"band",lo:10,median:12,hi:20};
 assert.deepEqual(alignedMarkerGeometry(12,a),{centre:12,line:50,pos:50});
 assert.equal(alignedMarkerGeometry(10,a).pos,25);assert.equal(alignedMarkerGeometry(20,a).pos,75);
 assert.equal(alignedMarkerGeometry(17,{type:"threshold",lo:17}).pos,50);
 assert.equal(alignedMarkerGeometry(4,{type:"median",median:4}).pos,50);
 assert.equal(alignedMarkerGeometry(100,a).pos,98);
});
test("only unambiguous numeric intervals and exact numeric results receive colours",()=>{
 for(const value of ["","<0.1",">10","Negative","5 mg/L",null])assert.equal(markerNumber(value),null);
 const r=laboratoryMarkerReference({reference:"3.2 – 5.6"});assert.equal(r.lo,3.2);assert.equal(r.hi,5.6);
 assert.equal(markerTone("<3",r),"neutral");assert.equal(alignedMarkerGeometry("<3",r).pos,null);
 for(const reference of ["<5","3-5 mg/L","Normal","6–3","3–3","3–5 (adult)"])assert.equal(laboratoryMarkerReference({reference}),null);
 assert.equal(markerStatus(5.6,r),"Within laboratory interval");
 assert.equal(markerStatus(6,r),"Above laboratory interval");
});
