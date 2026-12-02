import test from "node:test";import assert from "node:assert/strict";import {sleepBlocks,earlyCut,changeEvent,historyForDay,direction} from "./dailyActivityModel.js";
const day="2026-12-01";
test("main sleep uses last two hours, nap actual time and rounded duration",()=>{const b=sleepBlocks({sleepSegments:[{start:"2026-11-30T23:00:00",end:day+"T07:10:00",state:"asleep"},{start:day+"T13:15:00",end:day+"T13:55:00",state:"asleep"}]},day);assert.equal(b.length,2);assert.equal(b[0].start,310);assert.equal(b[0].hours,8);assert.equal(b[0].quality,null);assert.equal(b[1].start,795);assert.equal(b[1].end,835);assert.equal(b[1].hours,.5);assert.equal(earlyCut(day,{date:day,minute:800},b,[]),360);});
test("moves and scrap preserve history and restore",()=>{let e={id:1,date:day,startTime:"10:00",endTime:"11:00"};e=changeEvent(e,"postpone",{date:"2026-12-02"});assert.equal(e.date,"2026-12-02");assert.equal(historyForDay([e],day).length,1);e=changeEvent(e,"scrap");assert.equal(e.plannerStatus,"scrapped");assert.equal(changeEvent(e,"restore").plannerStatus,"planned");});
test("confirmation replaces timing, not linked calendar events",()=>{const e={id:1,date:day,startTime:"10:00",endTime:"11:00"};const n=changeEvent(e,"confirm",{startTime:"10:15",endTime:"11:30"});assert.equal(n.startTime,"10:15");assert.equal(n.plannerStatus,"completed");assert.equal(historyForDay([n],day).length,1);const native={...e,nativeCalendarEventId:"abc"};assert.equal(changeEvent(native,"scrap"),native);assert.equal(direction(80,5),"right");});

import {hourLabel,earlyHoursLabel} from "./dailyActivityModel.js";
test("short hour labels support 24-hour and 12-hour axes, including midnight and noon",()=>{assert.deepEqual([0,660,720,780,1440].map(m=>hourLabel(m,"24")),["0","11","12","13","24"]);assert.deepEqual([0,660,720,780,1440].map(m=>hourLabel(m,"12")),["12","11","12","1","12"]);});
test("collapsed early hours badge shows the hour before the first visible full hour",()=>{assert.equal(earlyHoursLabel(360),"5-");assert.equal(earlyHoursLabel(330),"5-");assert.equal(earlyHoursLabel(60),"0-");assert.equal(earlyHoursLabel(60,"12"),"12-");assert.equal(earlyHoursLabel(0),"");});

import {revealedEarlyCut} from "./dailyActivityModel.js";
test("overnight data leaves 5- unchanged; earlier hours reveal one at a time",()=>{const now={date:day,minute:450};const overnight=[{kind:"sleep",start:280,end:400}];assert.equal(earlyCut(day,now,[],[]),360);assert.equal(earlyCut(day,now,overnight,[]),360);assert.equal(earlyHoursLabel(revealedEarlyCut(360,0)),"5-");assert.equal(earlyHoursLabel(revealedEarlyCut(360,1)),"4-");assert.equal(earlyHoursLabel(revealedEarlyCut(360,2)),"3-");assert.equal(revealedEarlyCut(360,9),0);});
test("early scheduled activities and naps stay visible on whole-hour boundaries",()=>{const now={date:day,minute:480};assert.equal(earlyCut(day,now,[],[{startTime:"04:40"}]),240);assert.equal(earlyCut(day,now,[{kind:"nap",start:125,end:155}],[]),120);assert.equal(earlyCut(day,{date:day,minute:320},[],[]),300);});

import {compactTaskEdges} from "./dailyActivityModel.js";
test("identical adjacent task times get a one-pixel divider and softly rounded inner corners",()=>{
 const task=(lane,startTime="10:00",endTime="11:00")=>({lane,lanes:3,event:{taskId:"t"+lane,startTime,endTime}});
 const a=task(0),b=task(1),c=task(2,"10:30");const cards=[a,b,c];
 assert.deepEqual(compactTaskEdges(a,cards),{leftInset:2,rightInset:.5,radius:"8px 2px 2px 8px"});
 assert.deepEqual(compactTaskEdges(b,cards),{leftInset:.5,rightInset:2,radius:"2px 8px 8px 2px"});
 assert.equal(compactTaskEdges(c,cards).leftInset,2);
 const all=[a,b,task(2)];assert.deepEqual(compactTaskEdges(b,all),{leftInset:.5,rightInset:.5,radius:"2px 2px 2px 2px"});
 const event={...b,event:{startTime:"10:00",endTime:"11:00"}};assert.equal(compactTaskEdges(a,[a,event]).rightInset,2);
 assert.equal(compactTaskEdges(a,[a,task(1,"10:00","10:55")]).rightInset,2);
});
