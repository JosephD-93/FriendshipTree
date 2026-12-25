import test from "node:test";
import assert from "node:assert/strict";
import {reconstructionClusterLanes} from "./reconstructionTimeline.js";
test("only locally overlapping timeline cards share width",()=>{
 const rows=[{id:"a",start:0,end:30},{id:"b",start:60,end:100},{id:"c",start:70,end:90},{id:"d",start:120,end:150}];
 assert.deepEqual(reconstructionClusterLanes(rows,3).map(p=>[p.row.id,p.lane,p.count]),[["a",0,1],["b",0,2],["c",1,2],["d",0,1]]);
});
