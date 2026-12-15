import test from "node:test";
import assert from "node:assert/strict";
import {confirmedContactDays} from "./confirmedRelationshipContact.js";
const checkins=[{id:"c",personId:"p",createdAt:"2026-12-15T00:00:00Z"}];
test("only explicit completed linked activities count",()=>{
 const result=confirmedContactDays({personId:"p",checkins,events:[
 {personId:"p",date:"2026-12-01",completed:true},
 {personId:"p",date:"2026-12-02"},
 {personId:"q",date:"2026-12-03",completed:true},
 {personId:"p",date:"2026-12-04",completed:true,cancelled:true},
 {peopleIds:["p"],date:"2026-12-05",confirmed:true}
 ]});
 assert.equal(result[0].activityDays,2);
});
test("duplicate logged records on the same day count once and undated records are ignored",()=>{
 const result=confirmedContactDays({personId:"p",checkins,interactionLog:[
 {timestamp:"2026-12-01T10:00:00Z"},{timestamp:"2026-12-01T18:00:00Z"},
 {timestamp:"2026-12-02T10:00:00Z",confirmed:false},{label:"Undated"}
 ]});
 assert.equal(result[0].loggedDays,1);
});
