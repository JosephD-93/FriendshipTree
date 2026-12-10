import test from "node:test";import assert from "node:assert/strict";import {importPaths,mergePoints,journeySegments,dayPlaces,mapBounds,overpassQuery,mapFeatures,visibleFeatures,suggestedRegions} from "./adventureModel.js";
test("timeline path import uses timed points, deduplicates and separates long gaps",()=>{const raw={semanticSegments:[{timelinePath:[{point:"53°, -2°",time:"2026-12-01T10:00:00"},{point:"53.001°, -2°",time:"2026-12-01T10:05:00"},{point:"53.001°, -2°",time:"2026-12-01T10:05:00"},{point:"53.1°, -2°",time:"2026-12-01T12:00:00"},{point:"53.101°, -2°",time:"2026-12-01T12:05:00"}]}]};const d=importPaths(raw);assert.equal(d.length,1);assert.equal(d[0].points.length,4);assert.equal(mergePoints(d[0].points,d[0].points).length,4);const route=journeySegments(d[0].points);assert.equal(route.segments.length,2);assert.equal(route.gaps,1);assert.ok(route.distance>200&&route.distance<230);});
test("regional map features handle Overpass lon geometry and small bounding boxes",()=>{const b=mapBounds({lat:53,lng:-2,span:.04});assert.match(overpassQuery(b),/way\["highway"\]/);assert.throws(()=>overpassQuery(mapBounds({lat:53,lng:-2,span:.4})));const fs=mapFeatures({elements:[{id:1,type:"way",tags:{highway:"residential",name:"Main Road"},geometry:[{lat:53,lon:-2},{lat:53.01,lon:-2}]}]});assert.equal(fs[0].kind,"road");assert.equal(fs[0].name,"Main Road");assert.equal(visibleFeatures([{features:fs}],b).length,1);assert.equal(visibleFeatures([{features:fs}],{s:0,n:1,w:0,e:1}).length,0);});
test("hidden visits remain out of Adventure and history suggests local map areas",()=>{const v={placeId:"a",day:"2026-12-01",start:600,end:660,lat:53,lng:-2};assert.equal(dayPlaces([v],[{id:"a",status:"hidden",aliases:["a"]}],v.day).length,0);assert.equal(suggestedRegions([v,v])[0].count,2);});

import {STARTER_TOWNS,townResults,townView,townSearchUrl} from "./townSearch.js";
import {validRegion} from "./adventureModel.js";
test("starter town jumps directly to a valid downloadable region and search parses explicit results",()=>{const t=STARTER_TOWNS[0];assert.equal(t.name,"New Mills");assert.ok(validRegion(mapBounds(townView(t))));assert.match(townSearchUrl("New Mills"),/name=New\+Mills/);assert.throws(()=>townSearchUrl(" "));const result=townResults({results:[{id:1,name:"Town",latitude:53,longitude:-2,admin1:"England",country:"United Kingdom"},{name:"Invalid",latitude:999,longitude:0}]});assert.equal(result.length,1);assert.equal(result[0].area,"England, United Kingdom");});

import {missingMapPlan,insideRegion,regionCoverage} from "./adventureModel.js";
test("map planning ranks recurring places, excludes hidden and covered visits, and never repeats planned coverage",()=>{const visits=[...Array.from({length:10},(_,i)=>({lat:53.3659,lng:-1.9998,placeId:"gym",day:"2026-11-"+String(i+1).padStart(2,"0")})),{lat:53.5,lng:-2.3,placeId:"away",day:"2026-12-01"},{lat:52,lng:-1,placeId:"hidden",day:"2026-12-01"}],places=[{id:"gym",status:"recognised",name:"Gym",lat:53.3659,lng:-1.9998},{id:"hidden",status:"hidden",aliases:["hidden"]}],first=missingMapPlan({visits,places,towns:STARTER_TOWNS});assert.equal(first.visitsTotal,11);assert.equal(first.areas[0].name,"New Mills");assert.equal(first.areas[0].visits,10);assert.equal(first.areas[0].days,10);assert.ok(first.areas.every(a=>validRegion(a.bounds)));const saved={bounds:first.areas[0].bounds,source:"download"};const next=missingMapPlan({visits,places,regions:[saved],towns:STARTER_TOWNS});assert.equal(next.visitsCovered,10);assert.equal(next.areas.length,1);assert.equal(next.areas[0].visits,1);assert.ok(!insideRegion(visits[0],next.areas[0].bounds));});
test("route-only coverage is suggested; imports with unknown bounds are not claimed as complete",()=>{const point={lat:53.6,lng:-2.4};const result=missingMapPlan({paths:[[point]],regions:[{source:"import",centre:{...point,span:.04}}]});assert.equal(result.routeTotal,1);assert.equal(result.routeCovered,0);assert.equal(result.areas[0].routePoints,1);assert.equal(regionCoverage({source:"import",centre:{...point,span:.04}}),null);});

test("local street downloads include waterways, railway lines, stations and water areas",()=>{
 const bounds=mapBounds({lat:53.36,lng:-2,span:.04}),query=overpassQuery(bounds);
 assert.match(query,/way\["waterway"/);assert.match(query,/way\["railway"/);assert.match(query,/node\["railway"="station"\]/);
 const geometry=[{lat:53.36,lon:-2},{lat:53.361,lon:-2.001},{lat:53.36,lon:-2}];
 const features=mapFeatures({elements:[
 {type:"way",id:1,tags:{waterway:"river",name:"River"},geometry},
 {type:"way",id:2,tags:{railway:"rail"},geometry},
 {type:"way",id:3,tags:{natural:"water"},geometry},
 {type:"node",id:4,tags:{railway:"station",name:"Station"},lat:53.36,lon:-2}
 ]});
 assert.deepEqual(features.map(f=>f.kind),["waterway","railway","water","poi"]);
 assert.equal(visibleFeatures([{features}],bounds).length,4);
});

import {splitMapBounds,mapViewForBounds,transformMapView} from "./adventureModel.js";
test("dense map subdivision covers parent exactly and yields valid smaller regions",()=>{
 const b=mapBounds({lat:53.4,lng:-2.14,span:.045}),parts=splitMapBounds(b);
 assert.equal(parts.length,4);
 assert.ok(parts.every(validRegion));
 assert.equal(parts[0].s,b.s);assert.equal(parts[0].w,b.w);
 assert.equal(parts[3].n,b.n);assert.equal(parts[3].e,b.e);
 assert.equal(parts[0].n,parts[2].s);assert.equal(parts[0].e,parts[1].w);
 const area=q=>(q.n-q.s)*(q.e-q.w);
 assert.ok(Math.abs(parts.reduce((n,q)=>n+area(q),0)-area(b))<1e-12);
 assert.ok(parts.every(q=>mapViewForBounds(q).span<.045));
});
test("pinch zoom and pan preserve the geographic anchor",()=>{
 const v={lat:53.4,lng:-2.14,span:.04},from=[90,100],to=[120,130];
 const next=transformMapView(v,from,to,2);
 assert.equal(next.span,.02);
 const point=(view,p)=>[view.lat+(120-p[1])*view.span/240,view.lng+(p[0]-160)*view.span/240/Math.max(.1,Math.cos(view.lat*Math.PI/180))];
 const a=point(v,from),b=point(next,to);
 assert.ok(a.every((n,i)=>Math.abs(n-b[i])<1e-9));
 assert.equal(transformMapView(v,[160,120],[160,120],1e8).span,.0002);
});

import {readMapView,MAP_VIEW_KEY,mapNameSuggestions,measureMapPointers} from "./adventureModel.js";
import {attachHomes,readHome} from "./mapPeople.js";
test("viewport reopens with saved map position and rejects corrupt coordinates",()=>{
 const view={lat:53.3659,lng:-1.9998,span:.004};
 const storage={getItem:key=>key===MAP_VIEW_KEY?JSON.stringify({view,showMarkers:false,showHomes:true}):null};
 assert.deepEqual(readMapView(storage),{view,showMarkers:false,showHomes:true});
 assert.equal(readMapView({getItem:()=>JSON.stringify({view:{...view,span:0}})}).view,null);
 assert.equal(readMapView({getItem:()=>"{broken"}),null);
});
test("pinch measurement changes cleanly to single finger without moving its anchor",()=>{
 const before=measureMapPointers([[100,100],[200,100]]);assert.deepEqual(before,{mid:[150,100],dist:100,count:2});
 const after=measureMapPointers([[200,100]]);assert.deepEqual(after,{mid:[200,100],dist:1,count:1});
 const v={lat:53,lng:-2,span:.04};assert.deepEqual(transformMapView(v,after.mid,after.mid,1),v);
 assert.equal(measureMapPointers([]),null);
});
test("offline name suggestions rank nearby named points and omit unrelated roads",()=>{
 const features=mapFeatures({elements:[
  {type:"node",id:1,lat:53,lon:-2,tags:{name:"Gym",leisure:"fitness_centre"}},
  {type:"node",id:2,lat:53.0005,lon:-2,tags:{name:"Cafe",amenity:"cafe"}},
  {type:"way",id:3,tags:{name:"Street",highway:"residential"},geometry:[{lat:53,lon:-2},{lat:53.0001,lon:-2}]},
  {type:"node",id:4,lat:53.002,lon:-2,tags:{name:"Far cafe",amenity:"cafe"}}
 ]});
 assert.deepEqual(mapNameSuggestions({lat:53,lng:-2},[{features}]).map(x=>x.name),["Gym","Cafe"]);
});
test("confirmed homes attach to history places and shared homes without history appear once",()=>{
 const home={lat:53,lng:-2,placeId:"a"},other={lat:54,lng:-2,placeId:"b"};
 const people=[{id:"p",label:"P",homeLocation:JSON.stringify(home)},{id:"q",label:"Q",homeLocation:JSON.stringify(other)},{id:"r",label:"R",homeLocation:JSON.stringify(other)}];
 const source=[{id:"a",lat:53,lng:-2,name:"Existing"}];
 const result=attachHomes(source,people);
 assert.equal(result.length,2);assert.deepEqual(result[0].homePeople,[{id:"p",name:"P"}]);
 assert.equal(result[1].homePeople.length,2);assert.equal(result[1].stats.count,0);
 assert.equal(source[0].homePeople,undefined);assert.equal(readHome({homeLocation:'{"lat":900,"lng":0}'}),null);
});

import {adventureReview,adventureCandidate,addAdventureTask,addAdventureEvent} from "./adventureReview.js";
test("Adventure uses same historical location rules and shows logged or overlapping activity evidence",()=>{
 const day="2026-12-01",now=new Date(day+"T23:59:00").getTime(),places=[{id:"gym",name:"Gym",status:"recognised",taskDetection:{minMinutes:10}},{id:"shop",name:"Shop",status:"recognised"},{id:"hidden",status:"hidden"}],visits=[{day,placeId:"gym",start:600,end:660},{day,placeId:"gym",start:630,end:675},{day,placeId:"shop",start:700,end:705},{day,placeId:"hidden",start:900,end:920},{day:"2026-12-02",placeId:"gym",start:600,end:660}],templates=[{id:"t",title:"Gym",kind:"task",routineId:"r",detection:{placeId:"gym"},durationMinutes:60}];
 const input={day,now,places,visits,templates},stops=adventureReview(input);
 assert.equal(stops.length,2);assert.equal(stops[0].start,600);assert.equal(stops[0].end,675);assert.equal(stops[0].suggestions.length,1);assert.equal(stops[1].suggestions.length,0);
 const c=adventureCandidate(stops[0],{title:"Gym",kind:"task",start:"10:10",end:"11:00",template:templates[0]},now),tasks=addAdventureTask([],c);assert.equal(tasks[0].routineId,"r");assert.equal(tasks[0].durationMinutes,50);assert.equal(tasks[0].scheduledDay,day);assert.equal(tasks[0].done,false);assert.equal(addAdventureTask(tasks,c),tasks);
 const review=adventureReview({...input,tasks,events:[{id:"appointment",title:"Appointment",date:day,startTime:"10:00",endTime:"10:15"}]});assert.equal(review[0].logged.length,1);assert.equal(review[0].suggestions.length,0);assert.equal(review[0].overlapping.length,1);
 const event=adventureCandidate(stops[1],{title:"Collect parcel",kind:"event",start:"11:40",end:"11:45"},now),events=addAdventureEvent([],event);assert.equal(events[0].title,"Collect parcel");assert.equal(events[0].date,day);assert.equal(events[0].plannerStatus,"planned");assert.equal(addAdventureEvent(events,event),events);
 assert.throws(()=>adventureCandidate(stops[1],{title:"Outside",kind:"task",start:"11:00",end:"11:45"},now));assert.throws(()=>adventureCandidate(stops[1],{title:"Future",kind:"task",start:"11:40",end:"11:45"},new Date(day+"T11:42:00").getTime()));
});
test("overlapping places are marked uncertain instead of inventing a resolved location",()=>{const day="2026-12-01",stops=adventureReview({day,places:[{id:"a",status:"recognised"},{id:"b",status:"recognised"}],visits:[{day,placeId:"a",start:120,end:180},{day,placeId:"b",start:150,end:210}]});assert.equal(stops.length,2);assert.ok(stops.every(s=>s.ambiguous));});

import {clumpLocationVisits} from "./locationHistory.js";
import {potentialLocationBlocks} from "./adventureReview.js";
test("location clumps join brief same-place gaps only, preserving separate visits and observed minutes",()=>{
 const day="2026-12-01",a={day,placeId:"gym",start:600,end:620},b={...a,start:623,end:650},c={...a,start:680,end:700},other={day,placeId:"shop",start:621,end:622};
 const joined=clumpLocationVisits([a,b,c]);assert.equal(joined.length,2);assert.equal(joined[0].start,600);assert.equal(joined[0].end,650);assert.equal(joined[0].recordedMinutes,47);assert.equal(joined[0].estimatedGapMinutes,3);
 assert.equal(clumpLocationVisits([a,b,c],[a,b,c,other]).length,3);
 assert.equal(clumpLocationVisits([a,{...b,day:"2026-12-02"}]).length,2);
 const input={day,now:new Date(day+"T23:00:00").getTime(),visits:[a,b,c],places:[{id:"gym",name:"Gym",status:"recognised"}],templates:[{id:"t",title:"Gym",kind:"task",detection:{placeId:"gym"}}]};
 const blocks=potentialLocationBlocks(input);assert.equal(blocks.length,2);assert.equal(blocks[0].suggestions.length,1);assert.equal(blocks[0].suggestions[0].end,650);
 const tasks=addAdventureTask([],blocks[0].suggestions[0]);assert.equal(potentialLocationBlocks({...input,tasks}).length,1);assert.equal(potentialLocationBlocks({...input,now:new Date(day+"T10:01:00").getTime()}).length,0);
});

test("location evidence retains original fragments and estimated gaps after regrouping and saving",()=>{
 const day="2026-12-01",now=new Date(day+"T23:00:00").getTime(),visits=[{day,placeId:"gym",start:600,end:620},{day,placeId:"gym",start:623,end:650}],places=[{id:"gym",name:"Gym",status:"recognised"}],templates=[{id:"t",title:"Gym",kind:"task",detection:{placeId:"gym"}}];
 const stop=potentialLocationBlocks({day,now,visits,places,templates})[0];
 assert.equal(stop.recordedMinutes,47);assert.equal(stop.estimatedGapMinutes,3);
 const evidence=stop.suggestions[0].evidence[0].visitDetails;
 assert.equal(evidence.recordedMinutes,47);assert.equal(evidence.estimatedGapMinutes,3);assert.equal(evidence.fragments.length,2);
 const saved=addAdventureTask([],stop.suggestions[0])[0];assert.deepEqual(saved.activityEvidence[0].visitDetails,evidence);
 const edited=adventureCandidate(stop,{title:"Gym",kind:"task",start:"10:05",end:"10:45"},now);
 assert.equal(edited.evidence[0].visitDetails.visitStart,600);assert.equal(edited.evidence[0].visitDetails.visitEnd,650);
});

test("nearby GPS fragments with different IDs form one stay, but departures and distinct recognised places do not",()=>{
 const day="2026-12-01",now=new Date(day+"T23:00:00").getTime(),a={day,placeId:"a",label:"53.0, -2.0",lat:53,lng:-2,start:600,end:615},b={...a,placeId:"b",lat:53.0002,start:621,end:635},c={...a,placeId:"c",lat:53.0003,start:644,end:660},later={...a,placeId:"d",start:700,end:715};
 const input={day,now,visits:[a,b,c,later],places:[]},blocks=potentialLocationBlocks(input);
 assert.equal(blocks.length,2);assert.equal(blocks[0].start,600);assert.equal(blocks[0].end,660);assert.equal(blocks[0].estimatedGapMinutes,15);assert.equal(blocks[0].recordedMinutes,45);assert.equal(blocks[0].title,"Unidentified stop");
 assert.equal(potentialLocationBlocks({...input,visits:[a,b,c,{day,placeId:"away",lat:53.01,lng:-2,start:616,end:620}]}).length,3);
 const places=[{id:"a",name:"Gym",status:"recognised",lat:53,lng:-2},{id:"b",name:"Shop",status:"recognised",lat:53.0002,lng:-2}];
 assert.equal(potentialLocationBlocks({...input,places,visits:[a,b]}).length,2);
 const recognised=[{id:"a",name:"Gym",status:"recognised",lat:53,lng:-2}],templates=[{id:"t",kind:"task",title:"Gym",detection:{placeId:"a"}}];
 const known=potentialLocationBlocks({...input,places:recognised,templates});
 assert.equal(known.length,2);assert.equal(known[0].suggestions.length,1);assert.equal(known[0].suggestions[0].end,660);
});

import {dailyLocationBlocks,placeLocationBlocks} from "./adventureReview.js";
test("location lane remains visible after activities are added and permits multiple portions of one stay",()=>{
 const day="2026-12-06",now=new Date(day+"T23:00:00").getTime(),places=[{id:"parents",name:"Parents",status:"recognised"}],visits=[{day,placeId:"parents",start:600,end:1020}];
 const input={day,now,places,visits},stay=dailyLocationBlocks(input)[0];
 assert.equal(stay.title,"Parents");assert.equal(stay.suggestions.length,0);assert.equal(stay.logged.length,0);
 const first=adventureCandidate(stay,{title:"Lunch",kind:"task",start:"12:00",end:"13:00"},now);
 const second=adventureCandidate(stay,{title:"Help with garden",kind:"task",start:"15:00",end:"16:00"},now);
 const tasks=addAdventureTask(addAdventureTask([],first),second);
 const result=dailyLocationBlocks({...input,tasks});assert.equal(result.length,1);assert.equal(result[0].logged.length,2);assert.equal(result[0].start,600);assert.equal(result[0].end,1020);
 assert.equal(placeLocationBlocks(result)[0].lanes,1);
 assert.equal(placeLocationBlocks([...result,{id:"overlap",start:700,end:800}]).every(v=>v.lanes===2),true);
});

import {adventurePlaceMarkers} from "./adventureReview.js";
test("main-place markers aggregate separate and overlapping stays by total time, not record count",()=>{
 const home={placeId:"home",lat:53,lng:-2,day:"2026-12-06",name:"Home"},shop={...home,placeId:"shop",lat:53.001,name:"Shop"};
 const stops=[{...home,id:"a",start:0,end:120},{...home,id:"b",start:60,end:180},{...home,id:"c",start:600,end:660},{...shop,id:"d",start:400,end:410},{...shop,id:"e",start:500,end:510}];
 const m=adventurePlaceMarkers(stops);assert.equal(m.length,2);assert.equal(m[0].stats.minutes,240);assert.equal(m[0].markerRadius,9);assert.equal(m[1].stats.minutes,20);assert.equal(m[1].markerRadius,3.5);assert.deepEqual(m[0].stopIds,["a","b","c"]);
});

import {resolvedAdventureZones,adventureTimelineRows} from "./adventureReview.js";
test("vertical adventure zones retain one time interval and expose conflicting source records",()=>{
 const day="2026-12-01",places=[{id:"a",name:"Home",status:"recognised"},{id:"b",name:"Shop",status:"recognised"}],visits=[{day,placeId:"a",start:120,end:180,source:"device-location"},{day,placeId:"b",start:150,end:210,source:"imported"}];
 const raw=adventureReview({day,places,visits}),zones=resolvedAdventureZones(raw);
 assert.deepEqual(zones.map(z=>[z.start,z.end,z.ambiguous]),[[120,150,false],[150,180,true],[180,210,false]]);
 assert.equal(zones[0].name,"Home");assert.equal(zones[2].name,"Shop");
 assert.deepEqual(zones[1].alternatives.map(p=>p.id).sort(),["a","b"]);
 assert.equal(zones[1].fragments.length,2);assert.equal(zones[1].suggestions.length,0);
 assert.equal(raw.length,2);assert.equal(visits[0].end,180);
 const rows=adventureTimelineRows(zones);
 assert.equal(rows[0].gap,true);assert.equal(rows.at(-1).end,1440);
 assert.ok(rows.every((r,i)=>!i||rows[i-1].end===r.start));
});

test("nearby unknown overlaps resolve to the recognised place, distant evidence stays uncertain",()=>{
 const day="2026-12-01",base={day,id:"a",placeId:"home",name:"Home",status:"recognised",lat:53,lng:-2,start:60,end:180,finished:true,suggestions:[],logged:[],overlapping:[]};
 const unknown={...base,id:"b",placeId:"unknown",name:"Unidentified",status:"unknown",reviewOnly:true,lat:53.0002,start:100,end:130};
 const zones=resolvedAdventureZones([base,unknown]);
 assert.equal(zones.length,1);assert.equal(zones[0].name,"Home");assert.equal(zones[0].autoResolved,true);assert.equal(zones[0].ambiguous,false);
 const distant=resolvedAdventureZones([base,{...unknown,lat:53.02}]);
 assert.equal(distant.length,3);assert.equal(distant[1].ambiguous,true);
 const corrected=resolvedAdventureZones([{...base,manualReview:true},{...unknown,lat:53.02}]);
 assert.equal(corrected.length,1);assert.equal(corrected[0].name,"Home");
});

test("daily location rail omits unidentified stays, while Adventure retains them and missing intervals",()=>{
 const day="2026-12-01",now=new Date(day+"T23:00:00").getTime(),places=[{id:"home",name:"Home",status:"recognised"}],visits=[{day,placeId:"home",start:60,end:120},{day,placeId:"unknown",start:180,end:240,label:"Unidentified"}];
 const input={day,now,places,visits};
 assert.deepEqual(dailyLocationBlocks(input).map(v=>v.placeId),["home"]);
 const zones=resolvedAdventureZones(adventureReview(input));
 assert.equal(zones.length,2);assert.equal(zones[1].status,"unknown");
 assert.ok(adventureTimelineRows(zones).some(r=>r.gap&&r.start===120&&r.end===180));
});

import {estimateJourneys} from "./adventureModel.js";
import {makeStayReview,applyStayReviews} from "./locationHistory.js";
test("assigning a numeric named place preserves the visible name and leaves raw history unchanged",()=>{
 const day="2026-12-05",visits=[{day,placeId:"old",label:"Unnamed location",start:3,end:588,lat:53,lng:-2}],places=[{id:"house",name:"55",status:"recognised",lat:53.001,lng:-2}];
 const stay=resolvedAdventureZones(adventureReview({day,visits,places}))[0],review=makeStayReview(stay,"assign","house"),effective=applyStayReviews(visits,[review],places);
 const updated=resolvedAdventureZones(adventureReview({day,visits:effective,places}));
 assert.equal(updated[0].name,"55");assert.equal(updated[0].placeId,"house");assert.equal(updated[0].start,3);assert.equal(updated[0].end,588);assert.equal(visits[0].placeId,"old");
});
test("movement creates journey zones but stationary drift and unobserved gaps do not",()=>{
 const day="2026-12-05",base=+new Date(day+"T10:00:00"),points=Array.from({length:5},(_,i)=>({t:base+i*60000,lat:53+i*.001,lng:-2,accuracy:10}));
 const [j]=estimateJourneys(day,points);assert.equal(j.start,600);assert.equal(j.end,604);assert.equal(j.mode,"walking");assert.ok(j.distance>400);
 assert.equal(estimateJourneys(day,points,[{start:600,end:605}]).length,0);
 assert.equal(estimateJourneys(day,points.map(p=>({...p,lat:53}))).length,0);
 assert.equal(estimateJourneys(day,[points[0],{...points[4],t:base+3600000}]).length,0);
 const rows=adventureTimelineRows([j]);assert.equal(rows[1].journey,true);assert.equal(rows[1].start,600);
 const fast=points.map((p,i)=>({...p,lat:53+i*.008}));assert.equal(estimateJourneys(day,fast)[0].mode,"vehicle");
});

import {applyJourneyCorrections,saveJourneyCorrection} from "./adventureModel.js";
test("manual corrections learn only from two matching route profiles, preserve explicit choice, and reject contradictory or reversed trips",()=>{
 const j={id:"one",mode:"vehicle",start:60,end:80,distance:10000,averageSpeed:30,points:[{lat:53,lng:-2},{lat:53.04,lng:-2},{lat:53.09,lng:-2}]};
 let c=saveJourneyCorrection([],j,"car");
 const next={...j,id:"two"};
 assert.equal(applyJourneyCorrections([next],c)[0].mode,"vehicle");
 c=saveJourneyCorrection(c,next,"car");
 const third={...j,id:"three"};
 assert.equal(applyJourneyCorrections([third],c)[0].learned,true);
 assert.equal(applyJourneyCorrections([{...third,points:[...third.points].reverse()}],c)[0].mode,"vehicle");
 assert.equal(applyJourneyCorrections([j],c)[0].corrected,true);
 c=saveJourneyCorrection(c,{...j,id:"four"},"bus");
 assert.equal(applyJourneyCorrections([third],c)[0].mode,"vehicle");
 assert.equal(applyJourneyCorrections([{...third,mode:"train"}],c)[0].mode,"train");
});

import {siteBoundaryCandidates,relationRings} from "./mapSiteBoundaries.js";
test("detailed downloads include unnamed buildings, educational sites and parking",()=>{
 const query=overpassQuery(mapBounds({lat:53,lng:-2,span:.004}));
 assert.ok(query.includes('way["building"]('));assert.ok(!query.includes('way["building"]["name"]'));assert.ok(query.includes("school|college|university|kindergarten|parking"));
 const geometry=[{lat:53,lon:-2},{lat:53.001,lon:-2},{lat:53.001,lon:-1.999},{lat:53,lon:-1.999},{lat:53,lon:-2}];
 const features=mapFeatures({elements:[{id:1,type:"way",tags:{building:"yes"},geometry},{id:2,type:"way",tags:{amenity:"school",name:"School"},geometry},{id:3,type:"way",tags:{amenity:"parking"},geometry},{id:4,type:"way",tags:{highway:"footway"},geometry}]});
 assert.deepEqual(features.map(f=>f.kind),["building","site","parking","road"]);assert.equal(features[0].name,"");
 const candidates=siteBoundaryCandidates({lat:53.0005,lng:-1.9995},[{features}]);assert.equal(candidates[0].kind,"site");assert.equal(candidates[0].boundary.length,4);assert.equal(candidates[0].name,"School");assert.equal(siteBoundaryCandidates({lat:53.002,lng:-2},[{features}]).length,0);
});
test("site relations join reversed member ways and never offer incomplete or holed geometry for adoption",()=>{
 const a={lat:53,lon:-2},b={lat:53.001,lon:-2},c={lat:53.001,lon:-1.999},d={lat:53,lon:-1.999};
 const members=[{type:"way",role:"outer",geometry:[a,b,c]},{type:"way",role:"outer",geometry:[a,d,c]}];
 assert.equal(relationRings(members).length,1);assert.equal(relationRings(members)[0].length,5);assert.equal(relationRings(members.slice(0,1)).length,0);
 const relation={id:8,type:"relation",tags:{amenity:"school",name:"Campus"},members};
 const features=mapFeatures({elements:[relation]});assert.equal(features[0].kind,"site");assert.equal(siteBoundaryCandidates({lat:53.0005,lng:-1.9995},[{features}]).length,1);
 const inner={type:"way",role:"inner",geometry:[{lat:53.0002,lon:-1.9998},{lat:53.0003,lon:-1.9998},{lat:53.0003,lon:-1.9997},{lat:53.0002,lon:-1.9998}]};
 const holes=mapFeatures({elements:[{...relation,members:[...members,inner]}]});assert.equal(holes[0].holes.length,1);assert.equal(siteBoundaryCandidates({lat:53.0005,lng:-1.9995},[{features:holes}]).length,0);
});

test("journey groups with separate raw times do not overlap from minute rounding",()=>{
 const day="2026-12-07",base=+new Date(day+"T08:00:00");
 const points=[[0,0],[60,.004],[120,.008],[130,.008],[190,.012],[250,.016]].map(([sec,d])=>({lat:53+d,lng:-2,t:base+sec*1000+15000,accuracy:5}));
 const rows=estimateJourneys(day,points);
 assert.equal(rows.length,2);assert.equal(rows[0].end,rows[1].start);
 assert.ok(rows[0].points.at(-1).t<rows[1].points[0].t);
 assert.equal(rows[0].id,day+":journey:480:483");
});

import {importTimelineJourneys,applyTimelineJourneys} from "./timelineJourneys.js";
test("Google Maps import retains semantic transport and time without fabricating GPS",()=>{
 const day="2026-12-07",segment={startTime:day+"T07:53:00",endTime:day+"T08:23:00",activity:{start:{latLng:"53°, -2°"},end:{latLng:"53.1°, -2°"},distanceMeters:"12000",topCandidate:{type:"in passenger vehicle",probability:.9}}};
 const [r]=importTimelineJourneys({semanticSegments:[segment,segment]},+new Date(day+"T23:00:00"));
 assert.equal(r.start,473);assert.equal(r.end,503);assert.equal(r.mode,"vehicle");assert.equal(r.distance,12000);
 const gps=[{id:"g",journey:true,start:480,end:490,mode:"unknown",distance:500}];
 const out=applyTimelineJourneys(day,gps,[r],[],[]);assert.equal(out.length,1);assert.equal(out[0].id,r.id);assert.deepEqual(out[0].points,[]);assert.equal(out[0].distance,12000);
 assert.deepEqual(applyTimelineJourneys(day,gps,[r],[{start:490,end:500}],[]),gps);
 assert.deepEqual(applyTimelineJourneys(day,[{...gps[0],corrected:true}],[r]),[{...gps[0],corrected:true}]);
});
test("old Timeline format and multi-day journeys, with no invented split distances",()=>{
 const raw={timelineObjects:[{activitySegment:{duration:{startTimestamp:"2026-12-06T23:30:00",endTimestamp:"2026-12-07T00:20:00"},activityType:"IN_TRAIN",distance:20000}}]};
 const rows=importTimelineJourneys(raw,+new Date("2026-12-08T00:00:00"));
 assert.equal(rows.length,2);assert.equal(rows[0].end,1440);assert.equal(rows[1].start,0);assert.equal(rows[1].mode,"train");assert.equal(rows[0].distance,undefined);
});

test("mixed slow and fast movement does not confidently claim a single transport mode",()=>{
 const day="2026-12-01",base=+new Date(day+"T10:00:00");
 const points=[0,.0008,.0016,.0096,.0176].map((d,i)=>({lat:53+d,lng:-2,t:base+i*60000,accuracy:5}));
 const [j]=estimateJourneys(day,points);assert.equal(j.mode,"unknown");
});
