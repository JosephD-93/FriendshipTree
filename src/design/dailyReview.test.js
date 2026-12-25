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

import {morningSuggestions} from "./dailyReview.js";
test("day plan draws on real tasks, goals and values, excludes private and completed items",()=>{
 const day="2026-12-18";
 const suggestions=morningSuggestions({day,today:day,tasks:[{id:"private",category:"now",assignedDay:day,text:"Secret",visibility:"hidden"},{id:"completed",category:"now",assignedDay:day,text:"Done",done:true},{id:"a",category:"plan",deadline:day,text:"Prepare chemistry lesson",dimensionId:"knowledge"}],goals:[{id:"b",title:"Teach KS4 chemistry",dimensionId:"knowledge"}],values:[{id:"c",title:"Growth",intention:"Practise one new skill",areas:["knowledge"]}]});
 assert.deepEqual(suggestions.map(s=>s.id),["task:a","goal:b","value:c"]);
 assert.deepEqual(morningSuggestions({day:"2026-12-17",today:day}),[]);
});

test("earlier public review suggestions preserve their response field and omit private records",()=>{const day="2026-12-18";const rows=[{kind:"daily-review",day:"2026-12-17",period:"evening",answers:{grow:"Try a smaller step"}},{kind:"daily-review",day:"2026-12-17",period:"morning",privateActivityId:"private",answers:{response:"Private response"}},{kind:"daily-review",day:"2026-12-16",period:"morning",answers:{response:"Take a break"}}];const suggestions=morningSuggestions({day,today:day,rows,limit:6});assert.equal(suggestions.find(s=>s.id==="reflection").text,"Try a smaller step");assert.equal(suggestions.find(s=>s.id==="response").field,"response");assert.equal(suggestions.find(s=>s.id==="response").text,"Take a break");});

import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
test("daily intention and review are side-by-side expandable controls",()=>{const source=readFileSync(new URL("./DailyReviewPanel.jsx",import.meta.url),"utf8");parse(source,{sourceType:"module",plugins:["jsx"]});assert.match(source,/aria-label="Daily intentions and review"/);assert.match(source,/aria-expanded=\{compactOpen===key\}/);assert.doesNotMatch(source,/intention\?\.preview|Reflect on today|Set intention|Review saved/);assert.match(source,/const controls=\[\["morning","Intentions"\],\["evening","Review"\]\]/);assert.match(source,/\{compactOpen&&<section/);assert.match(source,/drafts\.current\[period\]=\{answers,editingMorning,contextLinks\}/);});

import {reviewContextItems} from "./dailyReview.js";
test("review context shows only public values and active goals",()=>{const value={id:"v",title:"Curiosity",intention:"Keep learning",areas:["knowledge"]};const goal={id:"g",title:"Build a new skill",done:false};assert.deepEqual(reviewContextItems({values:[value,{id:"x",title:"Hidden",privateActivityId:"secret"}],goals:[goal,{id:"d",title:"Finished",done:true},{id:"h",title:"Hidden",visibility:"private"}]}),{values:[value],goals:[goal]});assert.deepEqual(reviewContextItems(),{values:[],goals:[]});});
test("evening review includes the selected day's intentions and reusable values and goal access",()=>{const source=readFileSync(new URL("./DailyReviewPanel.jsx",import.meta.url),"utf8");parse(source,{sourceType:"module",plugins:["jsx"]});assert.match(source,/period==="evening"&&<details open/);assert.match(source,/intention\.fields\.map/);assert.match(source,/<ReviewContext kind="value"/);assert.match(source,/<ReviewContext kind="goal"/);assert.match(source,/appendValue\(localStorage,\{title,intention,areas\}\)/);assert.match(source,/<LifeAreaChips areas=\{areas\} onChange=\{setAreas\}/);assert.match(source,/<LifeAreaTags areas=\{value\?item\.areas:/);assert.match(source,/saveGoals\(localStorage,\[\.\.\.rows,withAssociatedSections/);});

test("paired review symbol retains the compass, pivot and small filled tip with a destination marker",()=>{const source=readFileSync(new URL("./DailyReviewPanel.jsx",import.meta.url),"utf8");parse(source,{sourceType:"module",plugins:["jsx"]});assert.match(source,/review=\{key==="evening"\}/);assert.match(source,/M39 25 L35 33 L31 29Z/);assert.match(source,/M59 11 C59 17/);assert.match(source,/cx="27" cy="37" r="2.5"/);});

import {questionSuggestions} from "./reviewQuestionSuggestions.js";
test("per-question suggestions separate examples from personal context and exclude private records",()=>{const day="2026-12-20",goals=[{id:"g",title:"Learn chemistry"},{id:"p",title:"Secret",private:true}],values=[{id:"v",title:"Curiosity",intention:"Ask a question",areas:["knowledge"]}],rows=[{kind:"daily-review",period:"morning",day,answers:{matters:"Practise a skill"}}];const a=questionSuggestions({day,period:"evening",field:"align",goals,values,rows});assert.ok(a.generic.length);assert.ok(a.personal.some(s=>s.link?.id==="g"));assert.ok(a.personal.some(s=>s.link?.id==="v"));assert.ok(a.personal.some(s=>s.text.includes("Practise a skill")));assert.ok(!JSON.stringify(a).includes("Secret"));assert.notDeepEqual(questionSuggestions({day,period:"evening",field:"feel"}).generic,questionSuggestions({day,period:"evening",field:"grow"}).generic);});
test("selected reflection context links survive the existing synced reflection record",()=>{const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};const rows=saveDailyReview(storage,{day:"2026-12-20",period:"morning",answers:{matters:"Learn"},contextLinks:[{kind:"goal",id:"g"},{kind:"goal",id:"g"},{kind:"other",id:"x"}]});assert.deepEqual(rows[0].contextLinks,[{kind:"goal",id:"g"}]);});

test("daily disclosure and value form use shared controls, with explicit save verification",()=>{
 const source=readFileSync(new URL("./DailyReviewPanel.jsx",import.meta.url),"utf8");
 const chips=readFileSync(new URL("./LifeAreaChips.jsx",import.meta.url),"utf8");
 for(const jsx of [source,chips])parse(jsx,{sourceType:"module",plugins:["jsx"]});
 assert.match(source,/<RoundedArrowhead expanded=\{compactOpen===key\}/);
 assert.match(source,/appendValue\(localStorage,\{title,intention,areas\}\)/);
 assert.ok(source.indexOf("appendValue(localStorage,{title,intention,areas})")<source.indexOf('setTitle("");setIntention("");setAreas([])'));
 assert.match(chips,/aria-pressed=\{areas.includes\(id\)\}/);
 assert.match(chips,/areas\.filter\(a=>a!==id\):\[\.\.\.areas,id\]/);
});
