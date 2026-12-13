import test from "node:test";
import assert from "node:assert/strict";
import {anthropoAge} from "./anthropoAge.js";
import {assessmentAges,ageHistory,rangeSettings} from "./healthAgeHistory.js";
const fixtures=[
  {
    "age": 52,
    "sex": "men",
    "group": "White",
    "height": 170,
    "weight": 75.13999999999999,
    "waist": 85,
    "expected": 47.06018927379286
  },
  {
    "age": 52,
    "sex": "men",
    "group": "Black",
    "height": 170,
    "weight": 75.13999999999999,
    "waist": 85,
    "expected": 47.91230076096784
  },
  {
    "age": 52,
    "sex": "men",
    "group": "Mexican-American",
    "height": 170,
    "weight": 75.13999999999999,
    "waist": 85,
    "expected": 46.984304180081566
  },
  {
    "age": 52,
    "sex": "men",
    "group": "Other",
    "height": 170,
    "weight": 75.13999999999999,
    "waist": 85,
    "expected": 43.42395649656072
  },
  {
    "age": 52,
    "sex": "women",
    "group": "White",
    "height": 170,
    "weight": 75.13999999999999,
    "waist": 85,
    "expected": 47.55298603858576
  },
  {
    "age": 52,
    "sex": "women",
    "group": "Black",
    "height": 170,
    "weight": 75.13999999999999,
    "waist": 85,
    "expected": 47.86586970386712
  },
  {
    "age": 52,
    "sex": "women",
    "group": "Mexican-American",
    "height": 170,
    "weight": 75.13999999999999,
    "waist": 85,
    "expected": 46.918417519729786
  },
  {
    "age": 52,
    "sex": "women",
    "group": "Other",
    "height": 170,
    "weight": 75.13999999999999,
    "waist": 85,
    "expected": 45.548099504426176
  }
];
test("all eight exported coefficient sets reproduce reference equation",()=>{for(const f of fixtures)assert.ok(Math.abs(anthropoAge(f)-f.expected)<1e-8)});
test("model rejects missing category, missing input, and out-of-domain data",()=>{const f=fixtures[0];for(const change of [{age:null},{group:""},{height:""},{waist:50},{weight:150},{age:85}])assert.equal(anthropoAge({...f,...change}),null);});
test("saved group is honoured and manual result remains a fallback",()=>{const p={dob:"1974-01-01",sex:"men",group:"White"},r={date:"2026-01-01",height:170,weight:75.14,waist:85,group:"Black",sex:"men",anthro:99};assert.equal(assessmentAges(r,p).anthro,anthropoAge({age:52,sex:"men",group:"Black",height:170,weight:75.14,waist:85}));assert.equal(assessmentAges({...r,group:""},p).anthro,99);});
test("historical comparison uses age at measurement and excludes incomplete records",()=>{const p={dob:"1990-06-01",sex:"men",group:"White",assessments:[{id:"a",date:"2025-01-01",anthro:31}],blood:[{id:"b",date:"2026-12-01",values:{}}]};const rows=[{id:"1",source:"Fitdays export",localTime:"2026-01-01T09:00",values:{age:30}},{id:"2",source:"Fitdays export",localTime:"2026-01-01T08:00",values:{age:32}}];const h=ageHistory(p,rows);assert.equal(h.length,2);assert.equal(h[0].delta,-3);assert.equal(h[1].value,30);assert.equal(h[1].delta,-5);});
test("custom reference ranges require a valid interval and source",()=>{assert.equal(rangeSettings(null,20,10,"Fitdays"),null);assert.equal(rangeSettings(null,10,20,""),null);assert.deepEqual(rangeSettings(null,"10","20","Fitdays"),{lo:10,hi:20,source:"Fitdays"});});
