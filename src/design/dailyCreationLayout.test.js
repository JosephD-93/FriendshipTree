import test from "node:test";import assert from "node:assert/strict";import {creationGroups,quickCreationGroups} from "./calendarCreationGroups.js";import {planJourneyLayers} from "./dailyExperienceLayout.js";
test("each creation type appears exactly once in both menus",()=>{const expected=creationGroups.flatMap(g=>g.keys),quick=quickCreationGroups([]).flatMap(([id,children])=>[id,...children]);assert.equal(new Set(expected).size,expected.length);assert.deepEqual(quick.slice().sort(),expected.slice().sort());assert.ok(quickCreationGroups(["food-preset:a"]).find(g=>g[0]==="food")[1].includes("food-preset:a"));});
const train={id:"train",title:"Train to town",event:{travelMode:"train"},visualStart:0,visualEnd:160};
test("journey heading stays at start even if the largest free space is later",()=>{const sleep={id:"sleep",kind:"main-sleep",visualStart:0,visualEnd:70};const plan=planJourneyLayers([train,sleep]);assert.equal(plan.groups[0].header.top,0);assert.equal(plan.groups[0].header.width,36);assert.equal(plan.positions.sleep.left,36);assert.equal(plan.placed.find(x=>x.id==="train").lanes,1);});
test("a photo-only journey keeps its photo inside and independent overlapping journeys stay separate",()=>{const photo={key:"a",y:80};const plan=planJourneyLayers([train],{photos:[photo],photoY:p=>p.y});assert.equal(plan.groups.length,1);assert.equal(plan.groups[0].header.top,0);assert.ok(plan.photoKeys.has("a"));assert.equal(plan.groups[0].slots[0].photos[0].key,"a");const partial={id:"partial",visualStart:140,visualEnd:190};assert.equal(planJourneyLayers([train,partial],{photos:[photo],photoY:p=>p.y}).groups.length,0);});

import {planExperiences,planResidualPhotoSlots} from "./dailyExperienceLayout.js";
import {photoFanLayout} from "./calendarPhotoModel.js";
test("long tour with afternoon activities places morning photographs over the activity, not in a margin",()=>{
 const tour={id:"tour",title:"Tour",event:{id:"tour"},visualStart:0,visualEnd:600,lane:0,lanes:2},nails={id:"nails",event:{id:"nails"},visualStart:480,visualEnd:540,lane:1,lanes:2},dress={id:"dress",event:{id:"dress"},visualStart:540,visualEnd:600,lane:1,lanes:2};
 const photos=[{key:"a",y:64},{key:"b",y:65},{key:"c",y:359},{key:"d",y:361}];
 const plan=planExperiences([tour,nails,dress],photos,p=>p.y);
 assert.equal(plan.groups.length,1);assert.equal(plan.photoKeys.size,4);assert.equal(plan.groups[0].slots.length,2);assert.ok(plan.groups[0].slots.every(s=>s.left<=3&&s.width>=90));assert.equal(plan.positions.nails.left,36);
});
test("partially overlapping event does not force all photos into a rail",()=>{
 const tour={id:"tour",event:{id:"tour"},visualStart:0,visualEnd:600,lane:0,lanes:2},partial={id:"partial",event:{id:"partial"},visualStart:550,visualEnd:660,lane:1,lanes:2},photo={key:"a",y:150},free={key:"b",y:750};
 const plan=planResidualPhotoSlots([tour,partial],[photo,free],p=>p.y,{height:1000});
 assert.equal(plan.photoKeys.size,2);assert.ok(plan.slots[0].left+plan.slots[0].width<=50);assert.ok(plan.slots[0].top>=46);assert.ok(plan.slots[1].top>660);
});
test("fan shows real photographs, spreads them when room is available, and fits narrow slots",()=>{
 const wide=photoFanLayout(350,88,4,{angle:6,overlap:35}),narrow=photoFanLayout(90,88,4,{angle:6,overlap:35});assert.equal(wide.length,4);assert.ok(wide[1].left>=wide[0].left+wide[0].size);assert.ok(narrow.length>=2);assert.ok(narrow.every(t=>t.left>=0&&t.left+t.size<=90&&t.top+t.size<=88));assert.equal(photoFanLayout(350,88,4,{angle:0}).every(t=>t.angle===0),true);
});
