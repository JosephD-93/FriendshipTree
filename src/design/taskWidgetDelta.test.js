import test from "node:test";
import assert from "node:assert/strict";
import {taskDelta,applyTaskDelta} from "./taskWidgetDelta.js";
const a={id:"a",text:"Old task",done:false}, b={id:"b",text:"Widget task",done:false}, c={id:"c",text:"New app task",done:false};
test("unchanged local snapshot does not erase widget additions or completion",()=>{
 const delta=taskDelta([a],[a]);
 assert.deepEqual(applyTaskDelta([{...a,done:true},b],delta),[{...a,done:true},b]);
});
test("local changes during a native read preserve unrelated widget changes",()=>{
 const pending=taskDelta([a],[a,c]);
 assert.deepEqual(applyTaskDelta([{...a,done:true},b],pending),[{...a,done:true},b,c]);
});
test("explicit local edits and removals are identified by stable IDs",()=>{
 const delta=taskDelta([a,b],[{...a,done:true},c]);
 assert.deepEqual(delta,{upserts:[{...a,done:true},c],removals:["b"]});
 assert.deepEqual(applyTaskDelta([a,b],delta),[{...a,done:true},c]);
});
