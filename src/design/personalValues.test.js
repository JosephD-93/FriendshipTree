import test from "node:test";
import assert from "node:assert/strict";
import {VALUES_KEY,makeValue,readValues,saveValues,updateValue} from "./personalValues.js";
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
