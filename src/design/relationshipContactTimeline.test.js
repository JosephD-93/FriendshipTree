import test from "node:test";
import assert from "node:assert/strict";
import {relationshipContactTimeline,visibleContactChannels} from "./relationshipContactTimeline.js";
test("unified timeline keeps channel counts distinct and isolates people",()=>{
 const date="2026-12-15T00:00:00Z",ts=Date.parse("2026-12-01T12:00:00Z");
 const rows=relationshipContactTimeline({personId:"p",checkins:[{id:"c",personId:"p",createdAt:date}],imported:[{personId:"p",rows:[{ts}]},{personId:"q",rows:[{ts}]}],interactionLog:[{timestamp:ts}],events:[{personId:"p",date:"2026-12-01",completed:true}]});
 assert.equal(rows.length,1);
 assert.deepEqual([rows[0].messages,rows[0].logged,rows[0].activities],[1,1,1]);
});
test("missing imports are not represented as zero messages",()=>{
 const rows=relationshipContactTimeline({personId:"p",checkins:[{id:"c",personId:"p",createdAt:"2026-12-15T00:00:00Z"}]});
 assert.equal(rows[0].messages,null);
 assert.deepEqual(visibleContactChannels({messages:false,logged:true,activities:false}),["logged"]);
});
