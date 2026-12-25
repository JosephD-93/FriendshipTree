import test from "node:test";
import assert from "node:assert/strict";
import {bestEstimateDay,stitchArrivalStays} from "./bestEstimateDay.js";
const day="2026-12-19",at=m=>{const d=new Date(day+"T00:00:00");d.setMinutes(m);return +d},now=at(1440);
const hall={id:"hall",name:"Albert Hall",status:"recognised",lat:53.48,lng:-2.24,radius:60},home={id:"home",name:"Home",status:"recognised",lat:53.4,lng:-2.1,radius:60};
const stay=(p,start,end)=>({...p,placeId:p.id,id:p.id+start,start,end,day,finished:true,logged:[],suggestions:[],overlapping:[]});
const run=args=>bestEstimateDay({day,now,places:[hall,home],...args});
test("payment anchors a weak GPS stay, and connects the preceding location",()=>{
 const unknown={id:"weak",status:"unknown",start:120,end:150,lat:53.4801,lng:-2.24};
 const out=run({stays:[stay(home,40,70),unknown],wallet:[{t:at(130),merchant:"Albert Hall"}]});
 assert.equal(out.stays[1].placeId,"hall");assert.equal(out.stays[1].start,120);assert.equal(out.stays[1].end,150);assert.equal(out.stays[1].walletEvidence,true);
 assert.deepEqual(out.journeys.map(j=>[j.start,j.end,j.mode,j.distance]),[[70,120,"unknown",null]]);
 assert.equal(out.journeys[0].bestEstimate,true);assert.equal(unknown.status,"unknown");
});
test("a new merchant is a named proposal, not a fabricated saved place or exact pin",()=>{
 const out=run({wallet:[{t:at(100),merchant:"Cafe XYZ"}]});
 assert.equal(out.stays.length,1);assert.equal(out.stays[0].name,"Cafe XYZ");assert.equal(out.stays[0].status,"unknown");assert.equal(out.stays[0].lat,undefined);assert.equal(out.stays[0].bestEstimate,true);
});
test("no ambiguous branches, conflicting strong GPS, or manual edit override",()=>{
 const pay={t:at(130),merchant:"Albert Hall"};
 assert.equal(run({wallet:[pay],places:[hall,{...hall,id:"other",lat:54}]}).stays.length,0);
 assert.equal(run({wallet:[pay],points:[{...home,t:pay.t,accuracy:10}]}).stays.length,0);
 assert.equal(run({wallet:[pay],edits:[{day,start:120,end:140}]}).stays.length,0);
 const existing=stay(home,120,140);assert.equal(run({wallet:[pay],stays:[existing]}).stays[0],existing);
});
test("matching place anchors consolidate a GPS gap when payment supports them",()=>{
 const out=run({stays:[stay(hall,100,115),stay(hall,140,155)],wallet:[{merchant:"Albert Hall",t:at(108)}]});
 assert.equal(out.stays.length,1);assert.equal(out.stays[0].end,155);assert.equal(out.stays[0].bestEstimate,true);
});
test("compatible travel fragments join through missing GPS unless a payment or manual range intervenes",()=>{
 const a={id:"a",journey:true,mode:"car",start:100,end:110,distance:500,points:[]},b={...a,id:"b",start:125,end:135,distance:600};
 const out=run({journeys:[a,b]});assert.equal(out.journeys.length,1);assert.equal(out.journeys[0].estimatedGapMinutes,15);assert.equal(out.journeys[0].distance,1100);
 assert.equal(run({journeys:[a,b],wallet:[{merchant:"Cafe",t:at(118)}]}).journeys.length,2);
 assert.equal(run({journeys:[a,b],edits:[{day,start:112,end:115}]}).journeys.length,2);
});
test("gap travel mode uses actual motion evidence, never an invented distance",()=>{
 const out=run({stays:[stay(home,40,70),stay(hall,100,120)],motion:[{mode:"train",start:at(70),end:at(100)}]});
 assert.equal(out.journeys[0].mode,"train");assert.equal(out.journeys[0].distance,null);
 assert.equal(run({stays:[stay(home,40,70),stay(hall,300,320)]}).journeys.length,0);
});

test("partial GPS journey connects to adjacent stops without inventing measured distance",()=>{
 const j={id:"partial",journey:true,start:80,end:90,mode:"car",distance:900,points:[]};
 const out=run({stays:[stay(home,40,70),stay(hall,100,120)],journeys:[j]});
 assert.equal(out.journeys.length,1);assert.deepEqual([out.journeys[0].start,out.journeys[0].end,out.journeys[0].distance,out.journeys[0].estimatedGapMinutes],[70,100,900,20]);assert.equal(out.journeys[0].from,"Home");assert.equal(out.journeys[0].to,"Albert Hall");
});

import {journalLocationStatements,photoTimeWindows} from "./journalLocationEvidence.js";
test("explicit past-tense timed journal claims propose a location, never override GPS, travel or manual reviews",()=>{const notes={[day]:{journal:[{id:"1",text:"We were at Albert Hall from 19:00 to 21:00."},{id:"2",text:"I will be at Home from 18:00 to 19:00."},{id:"3",text:"We were at Home from 10:00 to 11:00.",private:true}]}},statements=journalLocationStatements(day,[hall,home],notes,[]);assert.equal(statements.length,1);assert.deepEqual([statements[0].start,statements[0].end],[1140,1260]);const out=run({journalStatements:statements});assert.equal(out.stays[0].journalEvidence,true);assert.equal(out.stays[0].bestEstimate,true);assert.equal(run({journalStatements:statements,points:[{...home,t:at(1200),accuracy:15}]}).stays.length,0);assert.equal(run({journalStatements:statements,edits:[{day,start:1140,end:1260}]}).stays.length,0);assert.equal(run({journalStatements:statements,journeys:[{id:"j",start:1150,end:1170,mode:"walking"}]}).stays.length,0);});
test("untimed review mentions rank venue windows but do not invent a location interval",()=>{const statements=journalLocationStatements(day,[hall,home],{},[{id:"review",day,kind:"daily-review",period:"evening",answers:{reflect:"We danced at Albert Hall"}}]);assert.equal(statements.length,1);assert.equal(statements[0].start,null);assert.equal(run({journalStatements:statements}).stays.length,0);const rows=photoTimeWindows(day,{photoGpsLat:String(hall.lat),photoGpsLng:String(hall.lng)},[hall,home],[stay(home,100,200),stay(hall,1140,1260)],[],statements);assert.equal(rows.length,1);assert.equal(rows[0].stamp,day+"T20:00");assert.match(rows[0].reason,/photo GPS/);assert.match(rows[0].reason,/journal mention/);});

test("short unidentified arrival is combined with the following Wi-Fi supported saved place",()=>{
 const u={id:"u",start:1191,end:1194,status:"unknown"},s={...stay(home,1194,1196),wifiEvidence:true},j={id:"j",start:1177,end:1191,mode:"car",to:"Home"},args={day,stays:[u,s],journeys:[j],places:[home]};
 const r=stitchArrivalStays(args);assert.equal(r.length,1);assert.equal(r[0].start,1191);assert.equal(r[0].end,1196);assert.equal(r[0].estimatedGapMinutes,3);assert.equal(r[0].bestEstimate,true);
 assert.equal(stitchArrivalStays({...args,points:[{...hall,t:at(1192),accuracy:10}]}).length,2);
 assert.equal(stitchArrivalStays({...args,journeys:[{...j,to:"Albert Hall"}]}).length,2);
 assert.equal(stitchArrivalStays({...args,blocked:()=>true}).length,2);
 assert.equal(stitchArrivalStays({...args,motion:[{mode:"car",start:at(1191),end:at(1194)}]}).length,2);
});
