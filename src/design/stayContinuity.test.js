import test from "node:test";import assert from "node:assert/strict";
import {consolidateAdventureStays} from "./stayContinuity.js";
const day="2026-12-07",time=m=>+new Date(day+"T00:00:00")+m*60000;
const work={id:"work",name:"Work. Poynton",status:"recognised",lat:53,lng:-2,radius:150};
const other={id:"shop",name:"Shop",status:"recognised",lat:53.01,lng:-2,radius:50};
const stay=(start,end,place=work)=>({id:place.id+":"+start,day,start,end,placeId:place.id,name:place.name,status:"recognised",lat:place.lat,lng:place.lng,finished:true,logged:[],suggestions:[],overlapping:[],fragments:[{start,end,placeId:place.id,source:"device-location"}]});
const unknown=(start,end,lat=53.0003)=>({id:"unknown:"+start,day,start,end,placeId:"unknown",status:"unknown",reviewOnly:true,lat,lng:-2,meanAccuracy:35,finished:true,logged:[],suggestions:[],overlapping:[]});
const run=(stays,extras={})=>consolidateAdventureStays({day,stays,places:[work,other],now:time(1200),...extras});
const wifi=(start,end,scope="ap",placeId="work")=>({links:{x:{placeId,scope}},intervals:[{link:"x",placeId,scope,start:time(start),end:time(end)}]});
test("reconstructs the school-day example across empty and nearby unidentified stops",()=>{
 const rows=[stay(504,528),unknown(529,533),stay(534,539),unknown(549,555),stay(557,565),stay(575,585)];
 const r=run(rows);assert.equal(r.length,1);assert.equal(r[0].start,504);assert.equal(r[0].end,585);assert.equal(r[0].recordedMinutes,47);assert.equal(r[0].estimatedGapMinutes,34);assert.equal(r[0].siteContinuity,true);assert.equal(rows[0].end,528);
});
test("does not bridge a journey, departure, different recognised place, manual correction or distant unknown",()=>{
 const a=stay(500,510),b=stay(530,540);
 assert.equal(run([a,b],{journeys:[{start:515,end:520}]}).length,2);
 assert.equal(run([a,b],{motion:[{mode:"vehicle",start:time(515),end:time(520)}]}).length,2);
 assert.equal(run([a,b],{points:[{t:time(517),lat:53.01,lng:-2,accuracy:8}]}).length,2);
 assert.equal(run([a,stay(515,520,other),b]).length,3);
 assert.equal(run([a,b],{edits:[{day,start:515,end:520,kind:"journey"}]}).length,2);
 assert.equal(run([a,b],{reviews:[{day,start:515,end:520,action:"ignore"}]}).length,2);
 assert.equal(run([a,unknown(515,520,53.01),b]).length,3);
});
test("same-place gaps up to two hours are inferred without extra evidence",()=>{
 const a=stay(500,510),b=stay(555,565);
 assert.equal(run([a,b]).length,1);assert.equal(run([a,b])[0].bestEstimate,true);assert.equal(run([a,b])[0].estimatedGapMinutes,45);
 const r=run([a,b],{wifi:wifi(510,555,"network")});assert.equal(r.length,1);assert.equal(r[0].wifiEvidence,true);assert.equal(r[0].estimatedGapMinutes,0);
 assert.equal(run([a,stay(700,710)],{wifi:wifi(510,700,"network")}).length,2);
 assert.equal(run([a,b],{wifi:wifi(510,555,"network"),motion:[{mode:"vehicle",start:time(520),end:time(525)}]}).length,2);
});
test("exact access-point links can fill empty indoor periods but shared network names cannot alone prove presence",()=>{
 const r=run([],{wifi:wifi(600,680)});assert.equal(r.length,1);assert.equal(r[0].wifiEvidence,true);assert.equal(r[0].placeId,"work");
 assert.equal(run([],{wifi:wifi(600,680,"network")}).length,0);
 assert.equal(run([],{wifi:wifi(600,680),points:[{t:time(640),lat:53.01,lng:-2,accuracy:8}]}).length,0);
 assert.equal(run([],{wifi:{links:{},intervals:wifi(600,680).intervals}}).length,0);
 const conflict=run([stay(630,650,other)],{wifi:wifi(600,680)});assert.deepEqual(conflict.map(r=>r.placeId),["work","shop","work"]);
});

import {reconcileSiteContinuity} from "./stayContinuity.js";
test("short precise within-site movement is absorbed only with anchors and no contradictory evidence",()=>{const j={id:"j",start:510,end:515,mode:"walking",distance:80,points:[{t:time(510),lat:53,lng:-2,accuracy:8},{t:time(512),lat:53.0002,lng:-2,accuracy:8},{t:time(515),lat:53,lng:-2,accuracy:8}]},args={day,stays:[stay(500,510),stay(515,540)],places:[work,other],journeys:[j],now:time(1200)};const r=reconcileSiteContinuity(args);assert.equal(r.stays.length,1);assert.equal(r.journeys.length,0);assert.equal(r.stays[0].internalMovement[0].id,"j");assert.equal(reconcileSiteContinuity({...args,journeys:[{...j,corrected:true}]}).journeys.length,1);assert.equal(reconcileSiteContinuity({...args,motion:[{mode:"vehicle",start:time(510),end:time(515)}]}).journeys.length,1);assert.equal(reconcileSiteContinuity({...args,stays:[stay(500,510),stay(515,540,other)]}).journeys.length,1);assert.equal(reconcileSiteContinuity({...args,journeys:[{...j,evidence:"Matching Health Connect workout"}]}).journeys.length,1);});

test("unknown interval between the same recognised place becomes one estimated stay, unless contradicted",()=>{
 const a=stay(500,520),b=stay(600,620),u=unknown(520,600);const r=run([a,u,b]);assert.equal(r.length,1);assert.equal(r[0].start,500);assert.equal(r[0].end,620);assert.equal(r[0].estimatedGapMinutes,80);assert.equal(r[0].bestEstimate,true);assert.equal(run([a,u,b],{journeys:[{start:550,end:560}]}).length,3);assert.equal(run([a,u,b],{motion:[{mode:"train",start:time(540),end:time(550)}]}).length,3);
});
