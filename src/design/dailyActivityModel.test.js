import test from "node:test";import assert from "node:assert/strict";import {sleepBlocks,earlyCut,changeEvent,historyForDay,direction} from "./dailyActivityModel.js";
const day="2026-12-01";
test("main sleep uses last hour, nap actual time and rounded duration",()=>{const b=sleepBlocks({sleepSegments:[{start:"2026-11-30T23:00:00",end:day+"T07:10:00",state:"asleep"},{start:day+"T13:15:00",end:day+"T13:55:00",state:"asleep"}]},day);assert.equal(b.length,2);assert.equal(b[0].start,370);assert.equal(b[0].hours,8);assert.equal(b[0].quality,null);assert.equal(b[1].start,795);assert.equal(b[1].end,835);assert.equal(b[1].hours,.5);assert.equal(earlyCut(day,{date:day,minute:800},b,[]),360);});
test("moves and scrap preserve history and restore",()=>{let e={id:1,date:day,startTime:"10:00",endTime:"11:00"};e=changeEvent(e,"postpone",{date:"2026-12-02"});assert.equal(e.date,"2026-12-02");assert.equal(historyForDay([e],day).length,1);e=changeEvent(e,"scrap");assert.equal(e.plannerStatus,"scrapped");assert.equal(changeEvent(e,"restore").plannerStatus,"planned");});
test("confirmation replaces timing, not linked calendar events",()=>{const e={id:1,date:day,startTime:"10:00",endTime:"11:00"};const n=changeEvent(e,"confirm",{startTime:"10:15",endTime:"11:30"});assert.equal(n.startTime,"10:15");assert.equal(n.plannerStatus,"completed");assert.equal(historyForDay([n],day).length,1);const native={...e,nativeCalendarEventId:"abc"};assert.equal(changeEvent(native,"scrap"),native);assert.equal(direction(80,5),"right");});

import {hourLabel,earlyHoursLabel} from "./dailyActivityModel.js";
test("short hour labels support 24-hour and 12-hour axes, including midnight and noon",()=>{assert.deepEqual([0,660,720,780,1440].map(m=>hourLabel(m,"24")),["0","11","12","13","24"]);assert.deepEqual([0,660,720,780,1440].map(m=>hourLabel(m,"12")),["12","11","12","1","12"]);});
test("collapsed early hours badge shows the hour before the first visible full hour",()=>{assert.equal(earlyHoursLabel(360),"5-");assert.equal(earlyHoursLabel(330),"5-");assert.equal(earlyHoursLabel(60),"0-");assert.equal(earlyHoursLabel(60,"12"),"12-");assert.equal(earlyHoursLabel(0),"");});

import {revealedEarlyCut} from "./dailyActivityModel.js";
test("overnight data leaves 5- unchanged; earlier hours reveal one at a time",()=>{const now={date:day,minute:450};const overnight=[{kind:"sleep",start:280,end:400}];assert.equal(earlyCut(day,now,[],[]),360);assert.equal(earlyCut(day,now,overnight,[]),360);assert.equal(earlyHoursLabel(revealedEarlyCut(360,0)),"5-");assert.equal(earlyHoursLabel(revealedEarlyCut(360,1)),"4-");assert.equal(earlyHoursLabel(revealedEarlyCut(360,2)),"3-");assert.equal(revealedEarlyCut(360,9),0);});
test("early scheduled activities and naps stay visible on whole-hour boundaries",()=>{const now={date:day,minute:480};assert.equal(earlyCut(day,now,[],[{startTime:"04:40"}]),240);assert.equal(earlyCut(day,now,[{kind:"nap",start:125,end:155}],[]),120);assert.equal(earlyCut(day,{date:day,minute:320},[],[]),300);});

import {showHourGridline} from "./dailyActivityModel.js";
test("hour lines are absent at shared boundaries of back-to-back activities",()=>{
 const cards=[{start:600,end:660},{start:660,end:720}];
 assert.equal(showHourGridline(660,cards),false);
 assert.equal(showHourGridline(600,cards),true);
 assert.equal(showHourGridline(720,cards),true);
 assert.equal(showHourGridline(780,cards),true);
});
test("no hour line across the grid during overlapping or longer activities",()=>{
 const cards=[{start:600,end:720},{start:630,end:780}];
 assert.equal(showHourGridline(660,cards),false);
 assert.equal(showHourGridline(720,cards),false);
 assert.equal(showHourGridline(780,cards),true);
 assert.equal(showHourGridline(660,[{start:600,end:720}]),false);
 assert.equal(showHourGridline(660,[{start:600,end:645},{start:675,end:720}]),true);
});

import {dailySleepLayout,hourLabelMinute,sleepControlHour} from "./dailyActivityModel.js";
test("no-data sleep occupies the hour before the normal start; recorded sleep occupies its final hour",()=>{
 const now={date:day,minute:500};
 const empty=dailySleepLayout(day,now,[],[]);assert.equal(empty.start,300);assert.equal(empty.end,360);assert.equal(empty.cut,300);
 const blocks=sleepBlocks({sleepSegments:[{start:"2026-11-30T22:45:00",end:day+"T06:45:00",state:"asleep"}]},day);
 const loaded=dailySleepLayout(day,now,blocks,[]);assert.equal(loaded.start,345);assert.equal(loaded.end,405);assert.equal(loaded.cut,345);assert.equal(loaded.mainSleep.hours,8);
 assert.equal(dailySleepLayout(day,now,blocks,[],true).cut,0);
 assert.equal(dailySleepLayout(day,now,blocks,[{startTime:"03:00"}]).cut,180);
});
test("label positions are independent of the actual timing",()=>{assert.equal(hourLabelMinute(300,"center"),330);assert.equal(hourLabelMinute(300,"boundary"),300);assert.equal(sleepControlHour(240,360,"center"),300);assert.equal(sleepControlHour(285,405,"center"),360);assert.equal(sleepControlHour(285,405,"boundary"),360);});

test("collapsed sleep begins at its precise start, without a stray hour",()=>{const now={date:day,minute:520};const blocks=[{kind:"sleep",start:297,end:417}];assert.equal(dailySleepLayout(day,now,blocks,[]).cut,297);assert.equal(dailySleepLayout(day,now,blocks,[],true).cut,0);assert.equal(dailySleepLayout(day,now,blocks,[{startTime:"04:30"}]).cut,240);assert.equal(dailySleepLayout(day,now,[{kind:"sleep",start:435,end:555}],[]).cut,435);});

import {visibleHourLabels} from "./dailyActivityModel.js";
test("sleep does not replace or reposition hour labels, even with an off-hour wake time",()=>{for(const pos of ["center","boundary"]){const expanded=visibleHourLabels(0,pos);assert.deepEqual(expanded.slice(0,8),[0,60,120,180,240,300,360,420]);const collapsed=visibleHourLabels(265,pos);assert.equal(collapsed[0],pos==="center"?240:300);assert.ok(collapsed.every((m,i)=>i===0||hourLabelMinute(m,pos)-hourLabelMinute(collapsed[i-1],pos)===60));}});

import {visibleDailyCards} from "./dailyActivityModel.js";
test("condensed activities retain recorded sleep and early events but omit a placeholder and empty intervals",()=>{
 const sleep={id:"sleep",kind:"main-sleep",start:300,end:360},early={id:"early",start:60,end:90},work={id:"work",start:540,end:600},empty={id:"empty",start:800,end:800};
 const cards=[work,sleep,early];
 assert.deepEqual(visibleDailyCards(cards,{cut:300}).map(c=>c.id),["sleep","work"]);
 assert.deepEqual(visibleDailyCards([...cards,empty],{condensed:true,hasSleep:false,cut:300}).map(c=>c.id),["early","work"]);
 assert.deepEqual(visibleDailyCards(cards,{condensed:true,hasSleep:true,cut:300}).map(c=>c.id),["early","sleep","work"]);
 assert.deepEqual(cards.map(c=>c.id),["work","sleep","early"]);
});

import {photoDay,photoMinute,photoLanes,jpegCaptureStamp} from "./calendarPhotoModel.js";
test("photo calendar uses capture dates and allocates separate lanes for two-hour squares",()=>{
 const a={key:"a",dataUrl:"a",captureDate:"2026-12-04T09:30:00",date:"2026-12-05T12:00:00",sourceType:"daily-journal"},b={key:"b",dataUrl:"b",date:"2026-12-04T10:00:00",sourceType:"daily-journal"},c={key:"c",dataUrl:"c",date:"2026-12-04T11:30:00",sourceType:"daily-journal"};
 assert.equal(photoDay(a),"2026-12-04");assert.equal(photoMinute(a),570);assert.deepEqual(photoLanes([c,b,a]).map(x=>[x.photo.key,x.lane]),[["a",0],["b",1],["c",0]]);assert.equal(photoDay({date:"2026-12-04T12:00:00"}),null);
});
test("JPEG capture timestamp reads bounded EXIF and rejects incomplete data",()=>{
 const buf=new ArrayBuffer(82),v=new DataView(buf);v.setUint16(0,0xffd8);v.setUint16(2,0xffe1);v.setUint16(4,76);v.setUint32(6,0x45786966);v.setUint16(10,0);const b=12;v.setUint16(b,0x4949);v.setUint16(b+2,42,true);v.setUint32(b+4,8,true);v.setUint16(b+8,1,true);v.setUint16(b+10,0x8769,true);v.setUint16(b+12,4,true);v.setUint32(b+14,1,true);v.setUint32(b+18,26,true);v.setUint16(b+26,1,true);v.setUint16(b+28,0x9003,true);v.setUint16(b+30,2,true);v.setUint32(b+32,20,true);v.setUint32(b+36,44,true);const stamp="2026:12:04 09:30:20";for(let i=0;i<stamp.length;i++)v.setUint8(b+44+i,stamp.charCodeAt(i));assert.equal(jpegCaptureStamp(buf),"2026-12-04T09:30:20");assert.equal(jpegCaptureStamp(buf.slice(0,20)),"");
});

import {photoLayout,photoAngle,collageLanes} from "./calendarPhotoModel.js";
test("photo layout controls bound rotation and overlap, with deterministic placement",()=>{const p={key:"a",dataUrl:"a",captureDate:"2026-12-04T09:00:00"},q={...p,key:"b",captureDate:"2026-12-04T10:00:00"};assert.deepEqual(photoLayout({placement:"beside",overlap:100,angle:-1}),{placement:"beside",overlap:75,angle:0});assert.equal(photoAngle(p,{angle:0}),0);assert.equal(photoAngle(p,{angle:6}),photoAngle(p,{angle:6}));assert.ok(Math.abs(photoAngle(p,{angle:6}))<=6);assert.deepEqual(collageLanes([q,p],{overlap:0}).map(x=>x.lane),[0,1]);assert.deepEqual(collageLanes([q,p],{overlap:75}).map(x=>x.lane),[0,0]);assert.equal(p.captureDate,"2026-12-04T09:00:00");});

import {estimatePhoneSleep} from "./phoneSleepModel.js";
test("phone fallback uses overnight inactivity, not a brief screen wake, and measured sleep always takes priority",()=>{
 const d="2026-12-01",event=(type,stamp)=>({type,time:+new Date(stamp)}),events=[event("off","2026-11-30T23:00:00"),event("on",d+"T02:00:00"),event("off",d+"T02:01:00"),event("unlock",d+"T07:15:00")],now=+new Date(d+"T10:00:00");
 const estimate=estimatePhoneSleep(events,d,now);assert.equal(estimate.mins,495);const blocks=sleepBlocks({},d,estimate);assert.equal(blocks[0].estimated,true);assert.equal(blocks[0].end,435);assert.equal(blocks[0].quality,null);
 const measured=sleepBlocks({sleepSegments:[{start:"2026-11-30T23:30:00",end:d+"T06:40:00",state:"asleep"}]},d,estimate);assert.equal(measured.length,1);assert.equal(measured[0].estimated,undefined);assert.equal(measured[0].end,400);
 const only=estimatePhoneSleep([event("unlock",d+"T07:15:00")],d,now);assert.equal(only.mins,null);assert.equal(sleepBlocks({},d,only)[0].bedtime,null);
 assert.equal(estimatePhoneSleep([event("on",d+"T07:15:00")],d,now),null);
 assert.equal(estimatePhoneSleep([events[0],event("restart",d+"T05:00:00"),events[3]],d,now).mins,null);
});

import {activityPointerAction} from "./dailyActivityModel.js";
test("calendar activity taps and horizontal swipes do not steal vertical scrolling",()=>{assert.equal(activityPointerAction(3,4),"tap");assert.equal(activityPointerAction(0,12),null);assert.equal(activityPointerAction(4,90),null);assert.equal(activityPointerAction(-8,-80),null);assert.equal(activityPointerAction(28,28),null);assert.equal(activityPointerAction(80,10),"right");assert.equal(activityPointerAction(-80,10),"left");});

import {dailyAttendeeGroups} from "./dailyAttendeeGroups.js";
test("attendee rail groups overlaps without duplicating people and ignores missing attendees",()=>{
 const events=[{id:"a",start:60,end:90,event:{peopleIds:["1","missing"]}},{id:"b",start:80,end:100,event:{nodeIds:["1","2"]}},{id:"c",start:120,end:150,event:{peopleIds:["3"]}}];
 const groups=dailyAttendeeGroups(events,[{id:"1"},{id:"2"},{id:"3"}],70,1);
 assert.deepEqual(groups.map(g=>[g.start,g.end,g.ids]),[[70,100,["1","2"]],[120,150,["3"]]]);
});

import {schoolPeriodFields} from "./schoolDayModel.js";
test("work timetable retains period, class, subject, topic and room independently",()=>{
 const event={schoolDay:{subjects:[{id:"science",name:"Science"},{id:"registration",name:"Registration"}]}};
 assert.deepEqual(schoolPeriodFields(event,{start:"09:05",label:"Period 1",subjectId:"science",className:"10S1",topic:"Energy",room:"S2"}),{time:"09:05",type:"1",className:"10S1",subject:"Science",topic:"Energy",room:"S2"});
 assert.deepEqual(schoolPeriodFields(event,{start:"08:45",label:"Registration",subjectId:"registration"}),{time:"08:45",type:"Reg",className:"",subject:"",topic:"",room:""});
});

import {calendarStayCandidates,reconcileCalendarStay,calendarOccurrenceMatches} from "./calendarStayReconciliation.js";
import {moodPreset,MOOD_PRESETS,saveMood,readMood} from "./stateOfMind.js";
test("explicit recorded calendar times retain original occurrence and update one local activity",()=>{
 const source={id:"gym-9",title:"Gym",date:"2026-12-11",device:true,startTime:"17:00",endTime:"18:00",start:{dateTime:"2026-12-11T17:00:00Z"},end:{dateTime:"2026-12-11T18:00:00Z"}};
 const stop={id:"gym-visit",day:source.date,placeId:"gym",name:"Gym",start:1010,end:1140,finished:true};
 assert.equal(calendarStayCandidates([source],stop).length,1);
 const events=reconcileCalendarStay([],source,stop);assert.equal(events.length,1);const e=events[0];
 assert.equal(e.startTime,"16:50");assert.equal(e.endTime,"19:00");assert.equal(e.calendarOccurrence.endTime,"18:00");assert.equal(source.endTime,"18:00");assert.ok(calendarOccurrenceMatches(e,source));assert.ok(!calendarOccurrenceMatches(e,{...source,start:{dateTime:"2026-12-18T17:00:00Z"}}));
 const later=reconcileCalendarStay(events,e,{...stop,end:1170});assert.equal(later.length,1);assert.equal(later[0].endTime,"19:30");assert.equal(later[0].calendarOccurrence.endTime,"18:00");
 assert.equal(calendarStayCandidates([source],{...stop,ambiguous:true}).length,0);
});
test("optional daily mood presets keep existing moment records and distinct stable check-ins",()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)},day="2026-12-10";
 assert.equal(MOOD_PRESETS.length,5);
 const item={day,time:"17:00",kind:"moment",mood:4};
 saveMood(storage,{...item,id:day+":after-work"});saveMood(storage,{...item,id:day+":before-bed",time:"22:00"});saveMood(storage,{...item,id:"one"});saveMood(storage,{...item,id:"two"});saveMood(storage,{...item,id:day+":after-work",mood:5});
 const rows=readMood(storage);assert.equal(rows.length,4);assert.equal(rows.find(e=>moodPreset(e)==="after-work").mood,5);assert.equal(rows.filter(e=>moodPreset(e)==="moment").length,2);
});

import {sleepTimeProjection} from "./dailyActivityModel.js";
test("fold late bedtime into one hour without removing awake hours before or after",()=>{
 const blocks=sleepBlocks({sleepSegments:[{start:day+"T03:02:00",end:day+"T09:24:00",state:"asleep"}]},day);
 const now={date:day,minute:840},layout=dailySleepLayout(day,now,blocks,[]);
 const folded=sleepTimeProjection(day,layout,false,1);
 assert.equal(folded.start,182);assert.equal(folded.end,564);assert.equal(folded.cut,0);
 assert.equal(folded.at(0),0);assert.equal(folded.at(120),120);assert.equal(folded.span(182,564),60);
 assert.equal(folded.at(624)-folded.at(564),60);assert.equal(folded.height,1118);
 assert.equal(folded.inside(360),true);assert.equal(folded.inside(570),false);
 for(const m of [0,60,182,360,564,600,1440])assert.ok(Math.abs(folded.inverse(folded.at(m))-m)<1e-8);
 const expanded=sleepTimeProjection(day,layout,true,1);assert.equal(expanded.span(182,564),382);assert.equal(expanded.height,1440);assert.equal(expanded.inside(360),false);
});
test("previous evening bedtime makes the sleep bar the first visible item",()=>{
 const blocks=sleepBlocks({sleepSegments:[{start:"2026-11-30T23:00:00",end:day+"T07:10:00",state:"asleep"}]},day);
 const folded=sleepTimeProjection(day,dailySleepLayout(day,{date:day,minute:800},blocks,[]),false,1);
 assert.equal(folded.start,0);assert.equal(folded.span(0,430),60);assert.equal(folded.at(490),120);
});
test("unknown bedtime does not invent a sleep interval",()=>{
 const layout=dailySleepLayout(day,{date:day,minute:800},[{kind:"sleep",start:360,end:420}],[]);
 const folded=sleepTimeProjection(day,layout,false,1);
 assert.equal(folded.known,false);assert.equal(folded.cut,360);assert.equal(folded.span(360,420),60);
});

test("daily sleep card keeps recorded sleep visible and interactive while health is refreshing",async()=>{
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("./DailyActivityGrid.jsx",import.meta.url),"utf8");
 const start=source.indexOf('aria-label={hasSleep?"Open sleep details":"Sync sleep data"}');
 assert.ok(start>=0);
 const card=source.slice(start,source.indexOf("</button>",start));
 assert.match(card,/aria-busy=\{!hasSleep&&sleepBusy\}/);
 assert.match(card,/disabled=\{!hasSleep&&\(sleepBusy\|\|!canRefresh\)\}/);
 assert.match(card,/\{!hasSleep&&sleepBusy\?<span className="ft-daily-sleep-shimmer"/);
 assert.match(card,/\{hasSleep&&expandedCard&&<ExpandedSleepSummary/);
 assert.match(card,/\{hasSleep&&<span[^]*?<SleepBars/);
 assert.doesNotMatch(card,/!sleepBusy&&hasSleep/);
});

import {cleanFaceTags,setFaceTag,tagPeopleGroups,photoStackCells,photoAttendanceCards} from "./photoAttendance.js";
test("photo tagging filters groups, uses saved stack cells and moves a face without duplication",()=>{const people=[{id:"hub",type:"hub",label:"Friends"},{id:"flower",type:"flower"},{id:"a",type:"friend",primaryGroup:"hub"},{id:"b",label:"B"}];assert.deepEqual(tagPeopleGroups(people).map(g=>g.people.map(p=>p.id)),[["a"],["b"]]);assert.deepEqual(photoStackCells([people[2]],{"social:a":{row:3,col:2}}).map(c=>[c.row,c.col]),[[3,2]]);const first=setFaceTag([],"a",.4,.5);assert.deepEqual(setFaceTag(first,"a",.6,.7),[{personId:"a",x:.6,y:.7}]);assert.deepEqual(cleanFaceTags(first,["b"]),[]);});
test("photo attendees link only to an unambiguous event; unmatched photos stay at the observed time",()=>{const people=[{id:"a",type:"friend"},{id:"b",type:"friend"}],photo={key:"p",sourceType:"daily-journal",date:"2026-12-18T15:04",taggedNodeIds:["a","hub","a"]},card={id:"e",start:900,end:960,event:{peopleIds:["b"]}};const matched=photoAttendanceCards([card],[photo],people);assert.deepEqual(matched[0].event.peopleIds,["b","a"]);assert.deepEqual(card.event.peopleIds,["b"]);const ambiguous=photoAttendanceCards([card,{...card,id:"f"}],[photo],people);assert.equal(ambiguous.at(-1).start,904);assert.deepEqual(ambiguous.at(-1).event.peopleIds,["a"]);});

test("photo attendance reserves room for a compact face clump without inventing event duration",()=>{const cards=[{id:"photo",start:60,end:61,photoAttendance:true,event:{peopleIds:["a"]}},{id:"next",start:80,end:81,photoAttendance:true,event:{peopleIds:["b"]}}];const groups=dailyAttendeeGroups(cards,[{id:"a"},{id:"b"}],0,1);assert.equal(groups.length,1);assert.deepEqual(groups[0].ids,["a","b"]);assert.equal(groups[0].photoAttendance,true);});

import {photoStackSections} from "./photoAttendance.js";
test("photo Stack keeps dimension-specific cells, group connections and unplaced people",()=>{const nodes=[{id:"flower_social",type:"flower"},{id:"hub",type:"hub",label:"Friends"},{id:"a",type:"friend"},{id:"b",type:"friend"},{id:"c",type:"friend"}],links=[{source:"flower_social",target:"hub"},{source:"hub",target:"a"}],positions={"social:hub":{row:1,col:0},"social:a":{row:2,col:3},"knowledge:b":{row:1,col:2}};const result=photoStackSections(nodes,links,positions);assert.deepEqual(result.map(s=>s.id),["social","knowledge","other"]);assert.deepEqual(result[0].cells.map(c=>[c.person.id,c.row,c.col]),[["hub",1,0],["a",2,3]]);assert.equal(result[0].links.length,1);assert.equal(result[1].cells[0].person.id,"b");});

test("correcting a received photo moves attendance to the intended event without changing original capture or planned attendees",()=>{const people=[{id:"a",type:"friend"}],photo={key:"p",sourceType:"daily-journal",captureDate:"2026-12-18T10:30",date:"2026-12-18T20:15",journalTimeSource:"manual",taggedNodeIds:["a"]},cards=[{id:"morning",start:600,end:660,event:{peopleIds:[]}},{id:"evening",start:1200,end:1260,event:{peopleIds:[]}}];const result=photoAttendanceCards(cards,[photo],people);assert.deepEqual(result[0].event.peopleIds,[]);assert.deepEqual(result[1].event.peopleIds,["a"]);assert.deepEqual(cards[1].event.peopleIds,[]);assert.equal(photo.captureDate,"2026-12-18T10:30");assert.deepEqual(photoAttendanceCards(cards,[{...photo,taggedNodeIds:[]}],people),cards);});

test("Experience trial nests contained cards, never partial overlaps, and does not lose photos",async()=>{
 const {planExperiences,flightDensity}=await import("./dailyExperienceLayout.js");
 const parent={id:"main",title:"Christmas dinner",event:{},visualStart:0,visualEnd:250};
 const child={id:"game",event:{},visualStart:70,visualEnd:120};
 const photo={key:"p",y:145},outside={key:"q",y:300};
 const result=planExperiences([parent,child],[photo,outside],p=>p.y);
 assert.equal(result.parents.has("main"),true);assert.equal(result.positions.game.left,36);
 assert.equal(result.photoKeys.has("p"),true);assert.equal(result.photoKeys.has("q"),false);
 assert.equal(planExperiences([parent,{...child,visualEnd:300}],[photo],p=>p.y).groups.length,0);
 assert.equal(planExperiences([parent,child],[photo],p=>p.y,{enabled:false}).groups.length,0);
 assert.equal(flightDensity("bad"),"important");
});
test("Only connected flight legs form a visual journey container",async()=>{
 const {planExperiences}=await import("./dailyExperienceLayout.js");
 const a={id:"a",visualStart:0,visualEnd:80,flight:{origin:"MAN",destination:"LHR",startMs:0,endMs:3600000}};
 const b={id:"b",visualStart:140,visualEnd:240,flight:{origin:"LHR",destination:"CAN",startMs:7200000,endMs:36000000}};
 const result=planExperiences([a,b],[],p=>p.y);assert.equal(result.groups.length,1);assert.equal(result.groups[0].flightGroup,true);assert.equal(result.parents.size,0);
 assert.equal(planExperiences([a,{...b,flight:{...b.flight,origin:"LGW"}}],[],p=>p.y).groups.length,0);
});

import {dailyActivityCanEdit,editDailyActivity,visibleActivityTimingHistory,dailyActivityDraftError} from "./dailyActivityModel.js";
test("editing an activity preserves identity, source details and completion; only timing changes are logged",()=>{
 const e={id:"evt_1",title:"Lunch",date:day,startTime:"10:00",endTime:"11:00",plannerStatus:"completed",createdAt:day+"T08:00:00Z",activityEvidence:[1],peopleIds:["a"]};
 const n=editDailyActivity(e,{...e,id:"other",startTime:"10:15",notes:"Updated",peopleIds:["b"],plannerStatus:"planned"},day+"T10:00:00Z");
 assert.equal(n.id,e.id);assert.equal(n.plannerStatus,"completed");assert.deepEqual(n.activityEvidence,[1]);assert.deepEqual(n.peopleIds,["b"]);assert.equal(n.plannerHistory.length,1);
 assert.equal(editDailyActivity(n,{...n,notes:"Only notes"}).plannerHistory.length,1);
 assert.equal(editDailyActivity(n,{...n,endTime:"09:00"}),n);
 assert.equal(dailyActivityCanEdit({...e,device:true}),false);assert.equal(dailyActivityCanEdit({...e,id:"task:1"}),false);
 assert.equal(dailyActivityCanEdit({...e,nativeCalendarEventId:"linked"}),false);
});
test("timing history hides initial corrections and groups later quick adjustments without losing raw history",()=>{
 const e={id:"evt_2",title:"Visit",date:day,startTime:"10:00",endTime:"11:00",createdAt:day+"T08:00:00Z"};
 const a=editDailyActivity(e,{...e,startTime:"10:10"},day+"T08:20:00Z");assert.equal(visibleActivityTimingHistory(a).length,0);
 const b=editDailyActivity(a,{...a,startTime:"10:20"},day+"T09:30:00Z");
 const c=editDailyActivity(b,{...b,startTime:"10:30"},day+"T09:40:00Z");
 assert.equal(c.plannerHistory.length,3);assert.equal(visibleActivityTimingHistory(c).length,1);assert.equal(visibleActivityTimingHistory(c)[0].before.startTime,"10:10");assert.equal(visibleActivityTimingHistory(c)[0].after.startTime,"10:30");
 const d=editDailyActivity(c,{...c,endDate:"2026-12-02",endTime:"01:00"},day+"T11:00:00Z");assert.equal(visibleActivityTimingHistory(d).length,2);
 assert.equal(dailyActivityDraftError({...e,startTime:"",endTime:""}),"");assert.ok(dailyActivityDraftError({...e,startTime:""}));
});

import {journalTime,journalMinute,journalPlainEntry,putJournalEntry,removeJournalEntry,protectJournalEntry,revealJournalEntry,createVaultConfig,unlockVault} from "./journalEntryModel.js";
test("journal entry explicit time and unknown time; update without duplicating",()=>{const e=journalPlainEntry({id:"j",createdAt:"2026-12-30T10:00:00Z",time:"08:15",text:"Thoughts"});assert.equal(journalMinute(e,day),495);assert.equal(journalTime({...e,time:""},day),"");const a=putJournalEntry({},day,e),b=putJournalEntry(a,day,{...e,text:"Edited"});assert.equal(b[day].journal.length,1);assert.equal(b[day].journal[0].text,"Edited");assert.equal(removeJournalEntry(b,day,"j")[day].journal.length,0);});
test("protected journal body is encrypted and cannot be read without the key",async()=>{const {config,key}=await createVaultConfig("123456789012");const e=await protectJournalEntry({id:"j",createdAt:"2026-12-30T10:00:00Z",time:"08:15",text:"Private thought",hideMarker:true},config,key);assert.equal(e.private,true);assert.equal(e.hideMarker,true);assert.equal(Object.hasOwn(e,"text"),false);assert.equal(JSON.stringify(e).includes("Private thought"),false);assert.equal(await revealJournalEntry(e,await unlockVault(config,"123456789012")),"Private thought");await assert.rejects(()=>revealJournalEntry({...e,id:"other"},key));await assert.rejects(()=>unlockVault(config,"000000000000"));});

import {webcrypto as journalWebcrypto} from "node:crypto";
if(!globalThis.crypto)Object.defineProperty(globalThis,"crypto",{value:journalWebcrypto,configurable:true});

import {rescheduleCandidates,planReschedule,applyReschedule} from "./dailyReschedule.js";
import {normaliseRecord} from "./travelTimeModel.js";
test("move a run of planned activities together without touching completed or imported bookings",()=>{const day="2026-12-30",events=[{id:"a",title:"A",date:day,startTime:"10:00",endTime:"11:00"},{id:"b",title:"B",date:day,startTime:"11:15",endTime:"12:00"},{id:"done",title:"Done",date:day,startTime:"08:00",endTime:"09:00",plannerStatus:"completed"}],travel=[normaliseRecord({type:"activity",title:"Tour",start:day+"T13:00+07:00",end:day+"T14:00+07:00",zone:"Asia/Ho_Chi_Minh"}),normaliseRecord({type:"hotel",title:"Hotel",start:day+"T15:00+07:00",end:"2026-12-31T10:00+07:00",zone:"Asia/Ho_Chi_Minh"})];const candidates=rescheduleCandidates({day,events,travel});assert.equal(candidates.length,3);const plan=planReschedule(candidates,candidates.map(c=>c.key),day,1,15);assert.deepEqual(plan.map(x=>x.newStart),["10:15","11:30","13:15"]);assert.ok(plan.every(x=>x.newDay==="2026-12-31"));const changed=applyReschedule(events,plan,"event");assert.equal(changed[2],events[2]);assert.equal(changed[0].plannerHistory.length,1);const moved=applyReschedule(travel,plan,"import");assert.equal(moved[0].id,travel[0].id);assert.equal(moved[1],travel[1]);assert.throws(()=>applyReschedule([{...events[0],title:"changed"},events[1]],plan,"event"));});

test("timed tasks shift without changing completion or deadlines",()=>{const day="2026-12-30",task={id:"t",text:"Pack",category:"plan",assignedDay:day,preferred:day,scheduledDay:day,deadline:"2026-12-31",time:"10:00",durationMinutes:30,done:false};const candidates=rescheduleCandidates({day,tasks:[task]});const [p]=planReschedule(candidates,["task:t"],day,1,30);assert.equal(p.next.time,"10:30");assert.equal(p.next.durationMinutes,30);assert.equal(p.next.deadline,"2026-12-31");assert.equal(p.next.done,false);assert.throws(()=>planReschedule(candidates,["task:t"],day,2,0),/deadline/);});
