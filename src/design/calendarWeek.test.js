import test from "node:test";import assert from "node:assert/strict";import {weekDates,weekLabel,sortedWeekEvents} from "./calendarWeek.js";
test("weeks run Monday through Sunday across years",()=>{assert.deepEqual(weekDates("2027-01-01"),["2026-12-28","2026-12-29","2026-12-30","2026-12-31","2027-01-01","2027-01-02","2027-01-03"]);assert.match(weekLabel("2027-01-01"),/2026.*2027/);});
test("weeks retain seven dates across daylight saving",()=>{assert.deepEqual(weekDates("2026-03-29"),["2026-03-23","2026-03-24","2026-03-25","2026-03-26","2026-03-27","2026-03-28","2026-03-29"]);});
test("all-day events sort first without changing input",()=>{const events=[{startTime:"15:00",title:"Later"},{title:"All day"},{startTime:"09:00",title:"Morning"}];assert.deepEqual(sortedWeekEvents(events).map(e=>e.title),["All day","Morning","Later"]);assert.equal(events[0].title,"Later");});

import {weekMinutes,weekTime,weekTimelineEvents} from "./calendarWeek.js";
test("timeline uses real minute positions and separates overlaps",()=>{const result=weekTimelineEvents([{title:"A",startTime:"09:00",endTime:"10:00"},{title:"B",startTime:"09:30",endTime:"10:30"},{title:"C",startTime:"12:15",endTime:"12:45"},{title:"All day"}]);assert.deepEqual(result.map(e=>[e.start,e.end,e.lane,e.lanes]),[[540,600,0,2],[570,630,1,2],[735,765,0,1]]);assert.equal(weekMinutes("25:00"),null);assert.equal(weekTime(1439),"23:59");});

import {calendarNow} from "./calendarNow.js";
test("now marker rounds to nearest five minutes and retains the current date",()=>{assert.deepEqual(calendarNow(new Date(2026,10,30,9,2,29)),{date:"2026-11-30",minute:540});assert.deepEqual(calendarNow(new Date(2026,10,30,9,2,30)),{date:"2026-11-30",minute:545});assert.deepEqual(calendarNow(new Date(2026,10,30,23,59)),{date:"2026-11-30",minute:1440});assert.deepEqual(calendarNow(new Date(2026,11,1,0,0)),{date:"2026-12-01",minute:0});});
