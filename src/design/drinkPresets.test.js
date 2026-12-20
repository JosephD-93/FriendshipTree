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

import {readDrinkPresets,saveDrinkPreset,hydrateDrinkPresets,DRINK_PRESETS_KEY} from "./drinkPresets.js";
const memoryStorage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const memoryPrefs=()=>{const m=memoryStorage();return {get:async({key})=>({value:m.getItem(key)}),set:async({key,value})=>m.setItem(key,value)}};
test("custom drink values survive a new webview store using native preferences",async()=>{
 const s=memoryStorage(),p=memoryPrefs();
 await hydrateDrinkPresets(s,p);assert.equal((await p.get({key:DRINK_PRESETS_KEY})).value,null);
 await saveDrinkPreset(s,p,"coffee",1,{ml:"275",kcal:"0",mg:"85",sugar:"2",note:"Soya milk"});
 await saveDrinkPreset(s,p,"tea",0,{ml:"160",note:"No sugar"});
 const upgraded=memoryStorage();await hydrateDrinkPresets(upgraded,p);
 assert.deepEqual(readDrinkPresets(upgraded).coffee[1],{ml:275,kcal:0,mg:85,sugar:2,note:"Soya milk"});
 assert.deepEqual(readDrinkPresets(upgraded).tea[0],{ml:160,note:"No sugar"});
 assert.deepEqual(readDrinkPresets(upgraded).water,drinkPresets().water);
});
test("existing saved values win over an older native mirror; corrupt local records recover",async()=>{
 const s=memoryStorage(),p=memoryPrefs();await saveDrinkPreset(s,p,"tea",0,{ml:180});
 s.setItem(DRINK_PRESETS_KEY,JSON.stringify(drinkPresets({tea:[{ml:220,mg:0}]})));
 await hydrateDrinkPresets(s,p);s.setItem(DRINK_PRESETS_KEY,"broken");await hydrateDrinkPresets(s,p);
 assert.deepEqual(readDrinkPresets(s).tea[0],{ml:220,mg:0});
});
test("native write failure keeps valid local edits and reports protection failure",async()=>{
 const s=memoryStorage(),p={set:async()=>{throw Error("Unavailable")}};
 const result=await saveDrinkPreset(s,p,"water",1,{ml:425});assert.equal(result.protected,false);
 assert.equal(readDrinkPresets(s).water[1].ml,425);
});

import {changeFoodLogTime,removeFoodLog} from "./drinkPresets.js";
test("late logging uses consumption time; retiming preserves identity and nutrition",()=>{
 const now=new Date(2026,11,17,17,40),day="2026-12-17";
 const coffee=makeDrinkLog({key:"coffee",size:1,day,time:"11:00",id:"coffee",draft:{ml:250,mg:80,note:"Soya milk"},now});
 assert.equal(coffee.timestamp,+new Date(2026,11,17,11,0));
 const mistaken={...coffee,time:"17:40",timestamp:+now};
 const moved=changeFoodLogTime([mistaken],"coffee",day,"11:00",now);
 assert.deepEqual(moved,[coffee]);assert.equal(mistaken.time,"17:40");
 assert.throws(()=>changeFoodLogTime(moved,"coffee",day,"19:00",now));
 const unrelated={...coffee,id:"other",kind:"mood"};
 assert.deepEqual(removeFoodLog([...moved,unrelated],"coffee",day),[unrelated]);
 assert.deepEqual(removeFoodLog(moved,"coffee","2026-12-16"),moved);
});

test("retiming clears manual diary order only when the actual time changes",()=>{const day="2026-12-17",now=new Date(2026,11,17,17,40),row={...makeDrinkLog({key:"coffee",size:1,day,time:"11:00",id:"coffee",draft:{ml:250},now}),diaryPosition:500};assert.equal(changeFoodLogTime([row],row.id,day,"11:00",now)[0].diaryPosition,500);const moved=changeFoodLogTime([row],row.id,day,"12:00",now)[0];assert.equal(Object.hasOwn(moved,"diaryPosition"),false);assert.equal(moved.ml,250);assert.equal(row.diaryPosition,500);});
