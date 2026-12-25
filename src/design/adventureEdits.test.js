import {splitAdventureRecord} from "./adventureEdits.js";
import test from "node:test";import assert from "node:assert/strict";
import {newAdventurePlaceCoordinates,prepareNewAdventurePlace,makeAdventureEdit,saveAdventureEdit,applyAdventureEdits,undoAdventureEdit,resolveAdventureSelection,sameLocationSelection,applySameLocationSelection,canReferenceLocation,journeySelectionRange,journeySelectionDraft,applySameJourneySelection} from "./adventureEdits.js";
const day="2026-12-07",j={id:"j",day,start:10,end:20,journey:true,mode:"vehicle",distance:200,points:[]},k={...j,id:"k",start:25,end:35,distance:400};
test("join gaps without inventing distance; undo restores source fragments",()=>{const e=makeAdventureEdit(day,[j,{start:20,end:25,gap:true},k],{kind:"journey",mode:"car",from:"Home",to:"Work"},[]),edits=saveAdventureEdit([],e),r=applyAdventureEdits(day,[],[j,k],edits);assert.equal(r.journeys.length,1);assert.equal(r.journeys[0].distance,600);assert.equal(r.journeys[0].name,"Home → Work");assert.equal(r.journeys[0].end,35);assert.equal(applyAdventureEdits(day,[],[j,k],undoAdventureEdit(edits,e.id)).journeys.length,2);assert.equal(j.mode,"vehicle")});
test("a named gap is a manual stay and never changes a saved place",()=>{const e=makeAdventureEdit(day,[{start:20,end:25,gap:true}],{kind:"stay",name:"Shop"},[]);const r=applyAdventureEdits(day,[],[],saveAdventureEdit([],e));assert.equal(r.stays[0].name,"Shop");assert.equal(r.stays[0].manualEdit,true)});

test("a tapped place remains selected when live location updates extend its duration",()=>{const anchor={id:"old",placeId:"work",start:30,end:50},extended={...anchor,id:"new",end:60};assert.equal(resolveAdventureSelection([extended],"old",anchor),extended);assert.equal(resolveAdventureSelection([{...extended,placeId:"other"}],"old",anchor),null);assert.equal(resolveAdventureSelection([{...extended,id:"a",end:43},{...extended,id:"b",start:40}],"old",anchor),null);assert.equal(resolveAdventureSelection([anchor,extended],"old",anchor),anchor)});

const work={id:"work",name:"Work",status:"recognised",lat:53,lng:-2,radius:200};
const home={id:"home",name:"Home",status:"recognised",lat:53.1,lng:-2,radius:40};
const stay=(id,start,end,place)=>({id,day,start,end,placeId:place.id,name:place.name,status:place.status,lat:place.lat,lng:place.lng});
const main=stay("main",100,110,work),second=stay("second",115,120,home),gap={id:"gap",start:110,end:115,gap:true},third=stay("third",130,140,home),trip={...j,id:"trip",start:120,end:130};
const now=+new Date(day+"T23:59:00");
test("first selected location is the reference, even when later chronologically; adjacent selected gaps merge",()=>{
 const rows=[main,gap,second,trip,third],edits=applySameLocationSelection(day,rows,[second,gap,main],[work,home],[],now);
 assert.equal(edits.length,1);assert.equal(edits[0].start,100);assert.equal(edits[0].end,120);assert.equal(edits[0].placeId,"home");
 const out=applyAdventureEdits(day,[main,second,third],[trip],edits,[work,home]);
 assert.deepEqual(out.stays.map(s=>[s.start,s.end,s.placeId]),[[100,120,"home"],[130,140,"home"]]);
 assert.equal(out.stays[0].lat,home.lat);assert.equal(out.stays[0].radius,home.radius);assert.equal(out.journeys[0],trip);
 assert.equal(main.placeId,"work");assert.deepEqual(undoAdventureEdit(edits,edits[0].id),[]);
});
test("nonadjacent selections keep unrelated stays, gaps and journeys untouched",()=>{
 const rows=[main,gap,second,trip,third],edits=applySameLocationSelection(day,rows,[main,third],[work,home],[],now);
 assert.equal(edits.length,1);assert.equal(edits[0].start,130);assert.equal(edits[0].end,140);
 const out=applyAdventureEdits(day,[main,second,third],[trip],edits,[work,home]);
 assert.equal(out.stays[0],main);assert.equal(out.stays[1],second);assert.equal(out.stays[2].placeId,"work");assert.equal(out.journeys[0],trip);
});
test("invalid reference, journey selection, stale records and future ranges cannot be confirmed",()=>{
 const rows=[main,gap,second,trip,third];
 assert.equal(canReferenceLocation(gap),false);
 assert.throws(()=>applySameLocationSelection(day,rows,[gap,main],[work,home],[],now));
 assert.throws(()=>applySameLocationSelection(day,rows,[main,trip],[work,home],[],now));
 assert.equal(sameLocationSelection(rows,[{...main,end:109}]),null);
 assert.throws(()=>applySameLocationSelection(day,rows,[main,{...third,end:139}],[work,home],[],now));
 assert.throws(()=>applySameLocationSelection(day,rows,[main,third],[work,home],[],+new Date(day+"T02:00:00")));
});

test("journey multi-select uses first selected mode and chronological endpoints, keeps unrelated records and can undo",()=>{
 const first={...j,id:"drive-first",start:200,end:210,from:"Home",to:"Road"},missing={id:"gap-drive",start:210,end:215,gap:true},last={...k,id:"drive-last",start:215,end:230,mode:"car",from:"Road",to:"Work"};
 const rows=[main,first,missing,last],anchors=[last,first,missing];
 const draft=journeySelectionDraft(rows,anchors,[main],[home,work]);assert.equal(draft.mode,"car");assert.equal(draft.from,"Home");assert.equal(draft.to,"Work");assert.equal(draft.start,200);assert.equal(draft.end,230);
 const edits=applySameJourneySelection(day,rows,anchors,draft,[],now),out=applyAdventureEdits(day,[main],[first,last],edits,[home,work]);
 assert.equal(out.journeys.length,1);assert.equal(out.journeys[0].distance,600);assert.equal(out.journeys[0].name,"Home → Work");assert.equal(out.stays[0],main);
 assert.deepEqual(undoAdventureEdit(edits,edits[0].id),[]);
});
test("journey merge rejects missing selections, stale mode and unfinished ranges; recognised stops require review",()=>{
 const first={...j,id:"drive-first",start:200,end:210},stop=stay("stop",210,215,work),last={...k,id:"drive-last",start:215,end:230};
 const rows=[first,stop,last],draft={mode:"car",from:"Home",to:"Work"};
 assert.throws(()=>journeySelectionRange(rows,[first,last]));
 assert.throws(()=>journeySelectionRange(rows,[first,stop,{...last,mode:"train"}]));
 assert.equal(journeySelectionRange(rows,[first,stop,last]).includesStay,true);
 assert.throws(()=>applySameJourneySelection(day,rows,[first,stop,last],draft,[],+new Date(day+"T03:00:00")));
 assert.throws(()=>applySameJourneySelection(day,rows,[first,stop,last],{...draft,mode:"invalid"},[],now));
});

test("one-minute rounding overlap merges to a thirty-minute journey, preserving distance and undo",()=>{
 const a={...j,id:"commute-a",start:473,end:492,from:"Home",to:"Road",distance:7230},b={...k,id:"commute-b",start:491,end:503,from:"Road",to:"Work",distance:5900};
 const rows=[a,b],draft=journeySelectionDraft(rows,rows,[],[home,work]);
 assert.equal(draft.start,473);assert.equal(draft.end,503);
 const edits=applySameJourneySelection(day,rows,rows,{...draft,mode:"car"},[],now),out=applyAdventureEdits(day,[],rows,edits,[home,work]);
 assert.equal(out.journeys.length,1);assert.equal(out.journeys[0].end-out.journeys[0].start,30);assert.equal(out.journeys[0].distance,13130);
 assert.deepEqual(undoAdventureEdit(edits,edits[0].id),[]);
 const smallGap={...b,start:494},gap={id:"short-gap",gap:true,start:492,end:494};
 assert.equal(journeySelectionRange([a,gap,smallGap],[a,smallGap]).end,503);
 const largeGap={...b,start:495};
 assert.throws(()=>journeySelectionRange([a,largeGap],[a,largeGap]));
 const largeOverlap={...b,start:489};
 assert.throws(()=>journeySelectionRange([a,largeOverlap],[a,largeOverlap]));
 const stop=stay("intervening-stop",492,494,work);
 assert.throws(()=>journeySelectionRange([a,stop,smallGap],[a,smallGap]));
});

test("confirmed combined GPS journeys provide a training profile and undo removes it",()=>{
 const a={...j,id:"training-a",start:480,end:490,distance:900,points:[{lat:53,lng:-2,t:1000},{lat:53.005,lng:-2,t:601000}]};
 const b={...k,id:"training-b",start:490,end:500,distance:900,points:[{lat:53.005,lng:-2,t:601000},{lat:53.01,lng:-2,t:1201000}]};
 const edit=applySameJourneySelection(day,[a,b],[a,b],{mode:"car",from:"Home",to:"Work"},[],now)[0];
 assert.equal(edit.learning.mode,"car");assert.equal(edit.learning.profile.distance,1800);assert.equal(edit.learning.profile.minutes,20);assert.deepEqual(undoAdventureEdit([edit],edit.id),[]);
 const overlapping={...b,start:489};assert.equal(applySameJourneySelection(day,[a,overlapping],[a,overlapping],{mode:"car"},[],now)[0].learning,undefined);
});


test("new named gap is saved as a reusable place without an invented pin",()=>{
 const gap={id:"missing",gap:true,start:20,end:25},draft={kind:"stay",createPlace:true,name:" Albert Hall ",placeCoordinates:""};
 const p=prepareNewAdventurePlace(draft,[],"place:hall");assert.equal(p.name,"Albert Hall");assert.equal(p.status,"recognised");assert.equal(p.lat,undefined);
 const e=makeAdventureEdit(day,[gap],{...draft,placeId:p.id},[]),out=applyAdventureEdits(day,[],[],saveAdventureEdit([],e),[p]);
 assert.equal(out.stays[0].placeId,p.id);assert.equal(out.stays[0].name,p.name);assert.equal(out.stays[0].lat,undefined);assert.equal(out.stays[0].finished,true);
 assert.throws(()=>prepareNewAdventurePlace(draft,[p],"place:duplicate"),/already exists/);
 assert.throws(()=>prepareNewAdventurePlace({...draft,name:" "},[],"place:empty"),/name/);
 assert.throws(()=>prepareNewAdventurePlace({...draft,placeCoordinates:"99, 20"},[],"place:invalid"),/latitude/);
});
test("new place coordinates are suggested only for a single unambiguous stay and can be corrected",()=>{
 const row={lat:53.4,lng:-2.2,start:20,end:25};assert.equal(newAdventurePlaceCoordinates(row,[row]),"53.400000, -2.200000");
 assert.equal(newAdventurePlaceCoordinates({...row,ambiguous:true},[row]),"");assert.equal(newAdventurePlaceCoordinates({...row,gap:true},[row]),"");assert.equal(newAdventurePlaceCoordinates(row,[row,row]),"");
 const p=prepareNewAdventurePlace({kind:"stay",createPlace:true,name:"Hall",placeCoordinates:"53.5, -2.3"},[],"place:hall");assert.equal(p.lat,53.5);assert.equal(p.lng,-2.3);
});


test("split a merged stay into editable pieces and restore original evidence for one piece",()=>{
 const source=[stay("first",100,110,work),stay("second",110,120,home)];
 const edit=makeAdventureEdit(day,source,{kind:"stay",name:"Work",placeId:work.id},[]),edits=saveAdventureEdit([],edit);
 const [merged]=applyAdventureEdits(day,source,[],edits,[work,home]).stays;
 const split=splitAdventureRecord(day,merged,110,edits,now);
 assert.deepEqual(split.map(e=>[e.start,e.end]),[[100,110],[110,120]]);
 assert.equal(applyAdventureEdits(day,source,[],split,[work,home]).stays.length,2);
 const restored=applyAdventureEdits(day,source,[],undoAdventureEdit(split,split[1].id),[work,home]).stays;
 assert.equal(restored[0].name,"Work");assert.equal(restored[1].name,"Home");
 assert.throws(()=>splitAdventureRecord(day,merged,100,edits,now));
});
test("split estimated journey retains external endpoints, never invents internal endpoints",()=>{
 const trip={id:"estimated",journey:true,mode:"train",start:200,end:240,from:"A",to:"B",bestEstimate:true};
 const split=splitAdventureRecord(day,trip,220,[],now);
 assert.deepEqual(split.map(e=>[e.from,e.to]),[["A",""],["","B"]]);
 assert.equal(applyAdventureEdits(day,[],[trip],split).journeys.length,2);
 assert.throws(()=>splitAdventureRecord(day,trip,220,[],+new Date(day+"T01:00:00")));
});

test("explicit mixed selection retains internal movement, and undo restores travel",()=>{const a={...main,id:"a",start:200,end:210},b={...main,id:"b",start:220,end:230},move={...trip,id:"move",start:210,end:220};const rows=[a,move,b];const edits=applySameLocationSelection(day,rows,rows,[work,home],[],now);const out=applyAdventureEdits(day,[a,b],[move],edits,[work,home]);assert.equal(out.stays.length,1);assert.equal(out.stays[0].end,230);assert.equal(out.journeys.length,0);assert.deepEqual(out.stays[0].internalMovement,[{id:"move",start:210,end:220,mode:move.mode}]);assert.equal(applyAdventureEdits(day,[a,b],[move],undoAdventureEdit(edits,edits[0].id),[work,home]).journeys.length,1);assert.throws(()=>applySameLocationSelection(day,rows,[a,move],[work,home],[],now));});

import {learnRecurringRoute,recogniseRecurringRoutes,routeExamples} from "./recurringRoutes.js";
import {applyRecurringRouteSelection} from "./adventureEdits.js";
const reservoir={id:"res",name:"Reservoir",status:"recognised",lat:53.4,lng:-1.9,radius:50},walkDay="2026-12-06",repeatDay="2026-12-08";
function circularPoints(d,start,reverse=false,shift=0){return Array.from({length:41},(_,i)=>{const a=(reverse?-i:i)*Math.PI/20;return {lat:53.4+Math.sin(a)*.002+shift,lng:-1.9+Math.cos(a)*.003,t:+new Date(d+"T00:00:00")+(start+i)*60000,accuracy:8}})}
test("route and activity coexist with a saved location without duplicate journeys",()=>{const ps=circularPoints(walkDay,100),a={...stay("a",100,110,reservoir),day:walkDay},b={...j,id:"move",day:walkDay,start:110,end:130,mode:"walking"},c={...stay("c",130,141,reservoir),day:walkDay},rows=[a,b,c],after=+new Date(walkDay+"T23:59:00");const edits=applyRecurringRouteSelection(walkDay,rows,rows,[reservoir],[],ps,{name:"Circular walk",activityMode:"walking"},after),out=applyAdventureEdits(walkDay,[a,c],[b],edits,[reservoir],ps,after);assert.equal(out.stays.length,1);assert.equal(out.journeys.length,0);assert.equal(out.stays[0].placeId,reservoir.id);assert.equal(out.stays[0].route.name,"Circular walk");assert.equal(out.stays[0].activityMode,"walking");assert.equal(out.stays[0].end-out.stays[0].start,41);assert.equal(routeExamples(edits).length,1);assert.throws(()=>applyRecurringRouteSelection(walkDay,rows,[a,c],[reservoir],[],ps,{name:"Circular walk"},after));assert.deepEqual(undoAdventureEdit(edits,edits[0].id),[])});
test("repeat reversed loop recognises geometry, not a nearby unrelated path or manual correction",()=>{const route=learnRecurringRoute({day:walkDay,start:100,end:141,placeId:reservoir.id,name:"Circular walk",points:circularPoints(walkDay,100),edits:[],now:+new Date(walkDay+"T23:59:00")}),edit={id:"example",day:walkDay,start:100,end:141,kind:"stay",name:reservoir.name,placeId:reservoir.id,route,activityMode:"walking"},after=+new Date(repeatDay+"T23:59:00"),ps=circularPoints(repeatDay,200,true),moves=[{...j,id:"walk",day:repeatDay,start:200,end:241,mode:"cycling"}];const out=applyAdventureEdits(repeatDay,[],moves,[edit],[reservoir],ps,after);assert.equal(out.stays.length,1);assert.equal(out.stays[0].route.id,route.id);assert.equal(out.stays[0].routeInferred,true);assert.equal(out.stays[0].activityMode,"cycling");assert.equal(out.journeys.length,0);assert.equal(recogniseRecurringRoutes(repeatDay,circularPoints(repeatDay,200,true,.006),[edit],[reservoir],[],after).length,0);assert.equal(recogniseRecurringRoutes(repeatDay,ps,[edit,{id:"manual",day:repeatDay,start:200,end:241,kind:"stay",name:"Other",placeId:"other"}],[reservoir],moves,after).length,0);assert.throws(()=>learnRecurringRoute({day:walkDay,start:100,end:141,placeId:reservoir.id,name:"No GPS",points:[],edits:[],now:after}));});

test("stay time corrections preserve source evidence and can be undone",()=>{
 const source={...main,start:100,end:120};
 const edit=makeAdventureEdit(day,[source],{kind:"stay",name:source.name,placeId:source.placeId,start:105,end:115},[]);
 assert.equal(edit.start,105);assert.equal(edit.end,115);assert.equal(edit.originalStart,100);assert.equal(edit.originalEnd,120);
 const edits=saveAdventureEdit([],edit);
 assert.deepEqual(applyAdventureEdits(day,[source],[],edits,[work]).stays.map(r=>[r.start,r.end]),[[105,115]]);
 assert.deepEqual(applyAdventureEdits(day,[source],[],undoAdventureEdit(edits,edit.id),[work]).stays.map(r=>[r.start,r.end]),[[100,120]]);
});
