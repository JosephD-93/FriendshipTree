import test from "node:test";
import assert from "node:assert/strict";
import {photoProgressPercent} from "./photoProgress.js";
test("progress rounds to the nearest 5 percent",()=>{
  for(const [done,expected] of [[0,0],[12,10],[13,15],[48,50],[72,70],[73,75],[96,95],[100,95]])assert.equal(photoProgressPercent({status:"loading",done,total:100}),expected);
});
test("only a completed operation reaches 100 percent",()=>{
  assert.equal(photoProgressPercent({status:"complete",done:1,total:1}),100);
  assert.equal(photoProgressPercent({status:"loading",done:0,total:0}),0);
  assert.equal(photoProgressPercent({status:"loading",done:1,total:1}),95);
});
