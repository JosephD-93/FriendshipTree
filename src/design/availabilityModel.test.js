import test from "node:test";import assert from "node:assert/strict";
import {readRules,stateAt,daySegments,opportunity,personColor} from "./availabilityModel.js";
const date="2026-12-02",r=(kind,start=1080,end=1260,extra={})=>({id:kind,kind,start,end,day:2,date:"",certainty:"typical",title:"",...extra}),p=(id,rules)=>({id,availabilitySchedule:JSON.stringify(rules)});
test("unknown is not assumed free",()=>{assert.equal(stateAt([],date,1080,1140).kind,"unknown");assert.equal(opportunity(daySegments([p("a",[])],date)[0]),"possible");});
test("weekly join, confirmed date override and work blocking",()=>{const rules=[r("join"),r("busy",1140,1200,{date})];assert.equal(stateAt(rules,date,1080,1140).kind,"join");assert.equal(stateAt(rules,date,1140,1200).kind,"busy");assert.equal(stateAt(rules,"2026-12-09",1140,1200).kind,"join");});
test("exact boundaries and own commitments prevent opportunity",()=>{const s=daySegments([p("a",[r("free")])],date,[{startTime:"18:15",endTime:"18:45"}]);assert.equal(opportunity(s.find(x=>x.start===1080)),"typical");assert.equal(opportunity(s.find(x=>x.start===1095)),"blocked");assert.equal(opportunity(s.find(x=>x.start===1125)),"typical");});
test("group overlap and competing activities",()=>{const a=p("a",[r("join")]),b=p("b",[r("free")]);assert.equal(opportunity(daySegments([a,b],date).find(x=>x.start===1080)),"join");assert.equal(opportunity(daySegments([a,p("b",[r("join")])],date).find(x=>x.start===1080)),"possible");assert.equal(opportunity(daySegments([a,p("b",[r("busy")])],date).find(x=>x.start===1080)),"blocked");});
test("all day own event blocks, malformed rules ignored, personal color stable",()=>{assert.equal(opportunity(daySegments([p("a",[r("free")])],date,[{title:"Work"}])[0]),"blocked");assert.deepEqual(readRules("bad"),[]);assert.deepEqual(readRules(JSON.stringify([r("invalid")])),[]);assert.equal(personColor({personalColor:"#aabbcc"}),"#aabbcc");});
test("confirmed free overlap and partial positive cannot imply full slot",()=>{const a=p("a",[r("free",1080,1260,{certainty:"confirmed"})]);assert.equal(opportunity(daySegments([a],date).find(x=>x.start===1080)),"confirmed");assert.equal(stateAt([r("free")],date,1070,1090).kind,"unknown");});

test("timetable taps select ordered boundaries, restart across days and support midnight",async()=>{
 const {selectAvailabilityBoundary:tap}=await import("./availabilityModel.js");
 const first=tap(null,2,1080);
 assert.deepEqual(first,{day:2,start:1080,end:null});
 assert.equal(tap(first,2,1080),first);
 assert.deepEqual(tap(first,2,540),{day:2,start:540,end:1080});
 assert.deepEqual(tap(first,3,1200),{day:3,start:1200,end:null});
 assert.deepEqual(tap(tap(null,6,1410),6,1440),{day:6,start:1410,end:1440});
 assert.deepEqual(tap({day:2,start:540,end:1080},2,1200),{day:2,start:1200,end:null});
 assert.equal(tap(first,2,1441),first);
});

test("availability timetable wake cut uses median observed wake times and safe fallback",async()=>{
 const {availabilityWakeCut,timetablePercent}=await import("./availabilityModel.js");
 assert.equal(availabilityWakeCut([420,480,430]),420);assert.equal(availabilityWakeCut([]),420);assert.equal(availabilityWakeCut([NaN,1440]),420);
 assert.equal(timetablePercent(420,420),0);assert.equal(timetablePercent(1440,420),100);assert.equal(timetablePercent(0,420),0);
});
test("selected event can extend or shorten by tapping an edge, without touching another day",async()=>{
 const {resizeAvailabilityRange:resize}=await import("./availabilityModel.js");
 const rule={day:2,start:600,end:720,kind:"join",id:"x"};
 assert.deepEqual(resize(rule,2,540),{...rule,start:540});
 assert.deepEqual(resize(rule,2,780),{...rule,end:780});
 assert.deepEqual(resize(rule,2,630),{...rule,start:630});
 assert.deepEqual(resize(rule,2,690),{...rule,end:690});
 assert.equal(resize(rule,1,540),rule);assert.equal(resize(rule,2,721),rule);assert.equal(resize(rule,2,720),rule);
});

test("availability type and reusable reason appearance preserve schedule semantics",async()=>{
 const {readAvailabilityAppearance,availabilityPaint,applyReason,changeAvailabilityKind}=await import("./availabilityAppearance.js");
 const person={id:"a",personalColor:"#aabbcc"},d=readAvailabilityAppearance();
 assert.equal(availabilityPaint({kind:"free"},person,d).color,"#43875c");
 assert.equal(availabilityPaint({kind:"free"},person,d,true).color,"#aabbcc");
 assert.notEqual(availabilityPaint({kind:"join"},person,d).color,availabilityPaint({kind:"free"},person,d).color);
 const catalog=readAvailabilityAppearance({types:{busy:{color:"#123456",opacity:12}},reasons:[{id:"work",kind:"busy",label:"Work",color:"#abcdef",opacity:0}]});
 const rule=applyReason({id:"x",kind:"busy",title:"",start:540,end:720,day:0,certainty:"typical"},catalog.reasons[0]);
 assert.equal(rule.title,"Work");assert.equal(rule.kind,"busy");
 assert.deepEqual(availabilityPaint(rule,person,catalog),{color:"#abcdef",opacity:0});
 assert.deepEqual(availabilityPaint(rule,person,catalog,true),{color:"#aabbcc",opacity:0});
 assert.deepEqual(availabilityPaint({kind:"busy"},person,catalog),{color:"#123456",opacity:12});
 assert.equal(changeAvailabilityKind(rule,"free",catalog).reasonId,"");
 assert.equal(applyReason({kind:"free"},catalog.reasons[0]).kind,"free");
 assert.equal(readAvailabilityAppearance(JSON.stringify({...catalog,reasons:[{...catalog.reasons[0],archived:true}]})).reasons[0].archived,true);
});

test("inline activity drag preserves exact minutes, duration and bounds",async()=>{
 const {dragAvailabilityRange:drag}=await import("./availabilityModel.js");
 const rule=r("busy",513,673,{reasonId:"work"});
 assert.deepEqual(drag(rule,"move",12,420),{...rule,start:523,end:683});
 assert.deepEqual(drag(rule,"move",-999,420),{...rule,start:420,end:580});
 assert.deepEqual(drag(rule,"move",9999,420),{...rule,start:1280,end:1440});
 assert.deepEqual(drag(rule,"start",999),{...rule,start:672});
 assert.deepEqual(drag(rule,"end",-999),{...rule,end:514});
 assert.equal(drag(rule,"invalid",20),rule);
 assert.equal(drag(rule,"move",NaN),rule);
 assert.equal(drag({...rule,start:120},"start",0,420).start,120);
});

test("same named reusable subcategory can have independent appearance under each type",async()=>{
 const {readAvailabilityAppearance,availabilityPaint,applyReason,changeAvailabilityKind}=await import("./availabilityAppearance.js");
 const catalog=readAvailabilityAppearance({reasons:[{id:"gym-busy",kind:"busy",label:"Gym",color:"#ff0000",opacity:25},{id:"gym-join",kind:"join",label:"Gym",color:"#00ff00",opacity:80}]});
 const old=applyReason(r("busy"),catalog.reasons[0]);
 const next=applyReason(changeAvailabilityKind(old,"join",catalog),catalog.reasons[1]);
 assert.equal(next.kind,"join");assert.equal(next.reasonId,"gym-join");
 assert.equal(next.start,old.start);assert.equal(next.end,old.end);
 assert.deepEqual(availabilityPaint(old,{},catalog),{color:"#ff0000",opacity:25});
 assert.deepEqual(availabilityPaint(next,{},catalog),{color:"#00ff00",opacity:80});
});
test("activity chooser and precise dial are outside the scrollable timetable",async()=>{
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("./ProfileAvailability.jsx",import.meta.url),"utf8");
 assert.match(source,/setDetails\(false\);setMenu\(true\)/);
 assert.match(source,/ft-av-footer-choose/);
 assert.match(source,/<\/footer>\s*\{!wide&&chooser\}/);
 assert.match(source,/role="listbox"/);
 assert.match(source,/count=\{60\}/);
 assert.doesNotMatch(source,/ft-av-time-arrows/);
});

test("wide availability editor docks the same controls without a modal backdrop",async()=>{
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("./ProfileAvailability.jsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("./Availability.css",import.meta.url),"utf8");
 assert.match(source,/wide\?"ft-av-inline-panel":"ft-av-editor-overlay ft-av-compact-overlay"/);
 assert.match(source,/inline=\{wide\}/);
 assert.match(source,/\{wide&&dial\}\s*\{wide&&chooser\}/);
 assert.match(source,/\{!wide&&dial\}/);
 assert.match(css,/\.ft-av-wide \.ft-av-fit-footer\{[^}]*grid-column:2/);
});

test("parent styles tint inherited reasons and group edits preserve explicit overrides unless requested",async()=>{
 const {readAvailabilityAppearance,availabilityPaint,updateAvailabilityGroup,reasonTint}=await import("./availabilityAppearance.js");
 const base=readAvailabilityAppearance();
 assert.equal(base.types.busy.color,"#111111");assert.equal(base.types.join.color,"#d99a23");
 assert.equal(availabilityPaint({kind:"busy",reasonId:"work"},{},base).color,reasonTint("#111111","work"));
 const catalog=readAvailabilityAppearance({types:base.types,reasons:[{id:"a",kind:"busy",label:"A",color:null,opacity:null},{id:"b",kind:"busy",label:"B",color:"#123456",opacity:0},{id:"c",kind:"join",label:"C",color:"#abcdef",opacity:25}]});
 const next=updateAvailabilityGroup(catalog,"busy",{color:"#884400",opacity:80});
 assert.deepEqual(availabilityPaint({kind:"busy",reasonId:"a"},{},next),{color:reasonTint("#884400","a"),opacity:80});
 assert.deepEqual(availabilityPaint({kind:"busy",reasonId:"b"},{},next),{color:"#123456",opacity:0});
 const all=updateAvailabilityGroup(next,"busy",{opacity:40},{allOpacity:true});
 assert.equal(availabilityPaint({kind:"busy",reasonId:"b"},{},all).opacity,40);
 assert.equal(all.reasons[1].color,"#123456");assert.deepEqual(all.reasons[2],catalog.reasons[2]);
 const reset=updateAvailabilityGroup(all,"busy",{},{allColours:true});
 assert.equal(reset.reasons[1].color,null);
 assert.equal(readAvailabilityAppearance(JSON.stringify(reset)).reasons[1].opacity,null);
});
test("compact chooser separates preview selection from customisation and anchors away from draft",async()=>{
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("./ProfileAvailability.jsx",import.meta.url),"utf8");
 assert.match(source,/ft-av-paint-bar ft-av-custom-style/);
 assert.match(source,/ft-av-palette-circle/);
 assert.match(source,/setStyleTarget\(\{kind:v,add:true\}\)/);
 assert.match(source,/ft-av-away-right/);assert.match(source,/ft-av-away-bottom/);
});
