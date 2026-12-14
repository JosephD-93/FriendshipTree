import test from "node:test";
import assert from "node:assert/strict";
import {markerUnits,selectedUnit,convertMarkerValue,convertMarkerReference,formatMarkerUnitValue,markerTrend} from "./markerTrendModel.js";
import {setMarkerUnit,toggleMarker,resetMarkerOrder,moveMarker} from "./healthMarkerPreferences.js";
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
test("verified display transforms also convert interval bounds without mutating original",()=>{
 const glucose=selectedUnit("known:glucose","mmol/L","mg/dL");
 near(convertMarkerValue(4.8,glucose),4.8/.0555);
 const ref={kind:"laboratory",type:"band",lo:3.9,hi:5.6};
 const r=convertMarkerReference(ref,glucose);near(r.lo,3.9/.0555);assert.equal(ref.lo,3.9);
 near(convertMarkerValue(42,selectedUnit("known:hba1c","mmol/mol","%")),42*.09148+2.152);
 near(convertMarkerValue(85,selectedUnit("known:creatinine","µmol/L","mg/dL")),85/88.4);
 near(convertMarkerValue(73.2,selectedUnit("weight","kg","lb")),73.2/.45359237);
 assert.equal(markerUnits("additional:x","mg/dL").length,1);assert.equal(convertMarkerValue("<0.1",glucose),null);
 assert.equal(formatMarkerUnitValue("<0.1",glucose),"<0.1");
});
const ref={kind:"laboratory",type:"band",lo:10,hi:20};
const p=(day,value,reference=ref,group="lab")=>({time:"2026-12-"+day,value,reference,group,comparable:true});
const trend=(a,b)=>markerTrend([a,b],b);
test("numeric arrow direction independent from health direction",()=>{
 assert.equal(trend(p("01",8),p("02",11)).direction,"up");
 assert.equal(trend(p("01",8),p("02",11)).tone,"better");
 assert.equal(trend(p("01",25),p("02",22)).tone,"better");
 assert.equal(trend(p("01",15),p("02",22)).tone,"worse");
 assert.equal(trend(p("01",12),p("02",18)).tone,"neutral");
 assert.equal(trend(p("01",5),p("02",21)).tone,"neutral");
 assert.equal(trend(p("01",12),p("02",12)).direction,"flat");
 assert.ok(trend(p("01",12),p("02",18)).size>trend(p("01",12),p("02",12.01)).size);
});
test("changed references, unverified sources and ambiguous same-date results cannot imply benefit",()=>{
 assert.equal(trend(p("01",8),p("02",11,{...ref,lo:12})).tone,"neutral");
 assert.equal(trend(p("01",8,{...ref,kind:"personal"}),p("02",11,{...ref,kind:"personal"})).tone,"neutral");
 assert.equal(trend(p("01",8,ref,"lab A"),p("02",11,ref,"lab B")),null);
 assert.equal(markerTrend([p("01",8),p("01",9),p("02",11)],p("02",11)),null);
 assert.equal(markerTrend([p("01",8),p("02",11),p("02",12)],p("02",11)),null);
 assert.equal(trend(p("01",8),{...p("02",11),comparable:false}).tone,"neutral");
});
test("favourites and reordering preserve independent unit choices",()=>{
 let pref=setMarkerUnit({},"weight","lb");pref=setMarkerUnit(pref,"known:glucose","mg/dL");
 pref=toggleMarker(pref,"weight");pref=moveMarker(pref,[{id:"weight",label:"Weight"},{id:"known:glucose",label:"Glucose"}],["known:glucose","weight"],"weight","known:glucose");
 assert.equal(resetMarkerOrder(pref).units.weight,"lb");assert.equal(pref.units["known:glucose"],"mg/dL");
});
