import test from "node:test";
import assert from "node:assert/strict";
import {DAILY_REVIEW_FIELDS,localReviewDay,dailyReviews,saveDailyReview,morningIntention} from "./dailyReview.js";
test("morning and evening fields match intended review workflow",()=>{
 assert.deepEqual(DAILY_REVIEW_FIELDS.morning.map(([key])=>key),["matters","obstacle","response"]);
 assert.deepEqual(DAILY_REVIEW_FIELDS.evening.map(([key])=>key),["appreciate","feel","reflect","understand","align","grow"]);
});
test("daily review saves through existing synced reflection history",()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 const rows=saveDailyReview(storage,{day:"2026-12-15",period:"morning",answers:{matters:"Be present",unknown:"discard"}},new Date("2026-12-15T08:00:00Z"));
 assert.equal(rows.length,1);
 assert.equal(rows[0].answers.unknown,undefined);
 assert.equal(dailyReviews(rows,"2026-12-15")[0].answers.matters,"Be present");
 assert.equal(localReviewDay(new Date("2026-12-15T08:00:00Z")),"2026-12-15");
 assert.throws(()=>saveDailyReview(storage,{day:"bad",period:"evening",answers:{feel:"Okay"}}));
});

test("timeline intention shows latest morning entry for selected day, not evening or previous day",()=>{
 const rows=[{id:"old",kind:"daily-review",period:"morning",day:"2026-12-17",createdAt:"2026-12-17T08:00:00Z",answers:{matters:"Old"}},{id:"new",kind:"daily-review",period:"morning",day:"2026-12-17",createdAt:"2026-12-17T09:00:00Z",answers:{matters:"Go climbing",response:"Leave work on time"}},{id:"evening",kind:"daily-review",period:"evening",day:"2026-12-17",createdAt:"2026-12-17T20:00:00Z",answers:{feel:"Good"}}];
 const result=morningIntention(rows,"2026-12-17");assert.equal(result.id,"new");assert.equal(result.preview,"Go climbing");assert.deepEqual(result.fields.map(f=>f.key),["matters","response"]);assert.equal(morningIntention(rows,"2026-12-18"),null);
 assert.equal(morningIntention(rows.map(r=>r.id==="new"?{...r,visibility:"hidden"}:r),"2026-12-17"),null);
});
