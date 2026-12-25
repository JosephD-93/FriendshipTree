import test from "node:test";
import assert from "node:assert/strict";
import {VALUES_KEY,makeValue,readValues,saveValues,updateValue,appendValue} from "./personalValues.js";
import {GROUP_COLLECTIONS,STORAGE_KEYS,makeRecordPacket,decodeCollection} from "../services/recordExchangeCore.js";
const storage=()=>{const data=new Map();return {getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)}};
test("values persist independently with relevant life areas",()=>{
 const store=storage(),value=makeValue({title:" Kindness ",intention:"Listen more",areas:["social","health","social","invalid"]},"v1");
 assert.equal(value.title,"Kindness");assert.deepEqual(value.areas,["social","health"]);
 saveValues(store,[value]);assert.deepEqual(readValues(store),[value]);
 assert.equal(updateValue(value,{intention:"Make time"}).id,"v1");
 assert.equal(readValues(store)[0].intention,"Listen more");
});
test("invalid values cannot be saved as new records",()=>assert.throws(()=>makeValue({title:"  "},"v2"),/name/));
test("values are available for safe record exchange",()=>{
 assert.ok(GROUP_COLLECTIONS.habits.includes("personalValues"));
 assert.equal(STORAGE_KEYS.personalValues,VALUES_KEY);
 const records=[makeValue({title:"Curiosity",areas:["growth"]},"v1")];
 const packet=makeRecordPacket({seedId:"seed",collection:"personalValues",parent:null,before:[],after:records});
 assert.deepEqual(decodeCollection([{id:"root",value:packet}],"seed","personalValues").records,records);
});

test("daily value save confirms a multi-area record and preserves earlier values",()=>{
 const store=storage();appendValue(store,{title:"Curiosity",intention:"Try something new",areas:["growth","knowledge","creativity"]});
 const result=appendValue(store,{title:"Connection",areas:["social","growth","social"]});
 assert.equal(result.rows.length,2);assert.deepEqual(result.value.areas,["social","growth"]);assert.deepEqual(readValues(store)[0].areas,["growth","knowledge","creativity"]);
 assert.deepEqual(updateValue(result.value,{areas:["rest","social","rest","invalid"]}).areas,["rest","social"]);
});
test("save failures are not reported as successes and a completed write is not duplicated",()=>{
 const store=storage();const failed={...store,setItem(){throw Error("storage unavailable")}};assert.throws(()=>appendValue(failed,{title:"Curiosity",areas:["growth"]}),/storage unavailable/);assert.deepEqual(readValues(store),[]);
 const afterWrite={...store,setItem(k,v){store.setItem(k,v);throw Error("post-write error")}};assert.equal(appendValue(afterWrite,{title:"Curiosity",areas:["growth"]}).rows.length,1);
});
