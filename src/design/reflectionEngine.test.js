import test from "node:test";import assert from "node:assert/strict";
import {recommendReflections,readReflections,saveReflection} from "./reflectionEngine.js";
test("relevant and unexplored topic ranks first",()=>{const r=recommendReflections({activities:[{dimensionId:"social"}],history:[],now:Date.parse("2026-12-15")});assert.equal(r[0].id,"connection")});
test("recently covered topic is deprioritised",()=>{const now=Date.parse("2026-12-15");const r=recommendReflections({activities:[{dimensionId:"social"}],history:[{topicId:"connection",createdAt:"2026-12-14T12:00:00Z"}],now});assert.notEqual(r[0].id,"connection")});
test("reflections persist and corrupt history is safe",()=>{const data=new Map();const storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};saveReflection(storage,{topicId:"growth",answer:"Practised"});assert.equal(readReflections(storage)[0].answer,"Practised");data.set("ft_reflection_history","{");assert.deepEqual(readReflections(storage),[])});

test("legacy reflections gain stable IDs for cross-device record sync",()=>{
 const data=new Map([["ft_reflection_history",JSON.stringify([{topicId:"connection",answer:"Helpful",createdAt:"2026-12-14T10:00:00Z"}])]]);
 const storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 const first=readReflections(storage);assert.ok(first[0].id);
 assert.equal(readReflections(storage)[0].id,first[0].id);
 saveReflection(storage,{topicId:"growth",answer:"Learnt something"});
 assert.ok(readReflections(storage)[1].id);
});
