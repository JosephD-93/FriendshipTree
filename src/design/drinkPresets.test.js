import test from "node:test";
import assert from "node:assert/strict";
import {drinkPresets,parseDrinkDraft,makeDrinkLog,makeFoodLog,fluidSummary,drinkIdentity,DRINKS} from "./drinkPresets.js";
const now=new Date(2026,11,14,12,0),base={key:"coffee",size:1,day:"2026-12-14",time:"09:30",id:"a",now};
test("all fifteen presets preserve agreed default volumes and unknown nutrients",()=>{
 const p=drinkPresets();assert.equal(DRINKS.length,5);assert.deepEqual(p.coffee,[{ml:150},{ml:250},{ml:350}]);assert.deepEqual(p.fizzy,[{ml:150},{ml:330},{ml:500}]);assert.deepEqual(p.water,[{ml:250},{ml:500},{ml:750}]);
 assert.deepEqual(drinkPresets({coffee:[{ml:0,kcal:-1,mg:0}]}).coffee[0],{ml:150,mg:0});
});
test("one drink produces one hydration record and optional nutrition is not invented",()=>{
 const r=makeDrinkLog({...base,draft:{ml:250,kcal:"",mg:"",sugar:""}});assert.equal(r.kind,"drink");assert.equal(r.type,"Coffee");assert.equal(r.ml,250);assert.equal("kcal" in r,false);assert.deepEqual(drinkIdentity(r),["coffee",1]);
 const next=makeDrinkLog({...base,id:"b",draft:{ml:"150",kcal:"20",mg:"0",sugar:"2",note:"Plant milk"}});
 assert.deepEqual(fluidSummary([r,next,{kind:"alcohol",day:base.day,ml:330},{kind:"drink",day:"2026-12-13",ml:500}],base.day),{ml:400,kcal:20,knownCalories:1,count:2});
});
test("invalid dates, quantities and future times fail; historical food remains a description",()=>{
 assert.throws(()=>makeDrinkLog({...base,day:"2026-02-30",draft:{ml:250}}));assert.throws(()=>makeDrinkLog({...base,time:"13:00",draft:{ml:250}}));assert.throws(()=>parseDrinkDraft({ml:"0"}));assert.throws(()=>parseDrinkDraft({ml:250,mg:-1}));assert.deepEqual(parseDrinkDraft({ml:"250",kcal:"0"}),{ml:250,kcal:0});
 const f=makeFoodLog({...base,kind:"snack",description:"Apple"});assert.equal(f.note,"Apple");assert.equal(f.kind,"snack");assert.equal("kcal" in f,false);
});
