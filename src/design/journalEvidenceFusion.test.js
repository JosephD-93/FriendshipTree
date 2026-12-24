import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parse} from "@babel/parser";
import {groupJournalEvidence,matchedWorkoutSuggestions,confirmMatchedWorkoutEvent,journalFoodObservations,journalGymObservations} from "./journalEvidenceFusion.js";
import {dailyReconstruction} from "./dailyReconstruction.js";
const day="2026-12-24",now=+new Date(day+"T15:00:00");
test("group unique evidence with a compatible stay and keep uncertain times or competing locations independent",()=>{
 const stay={id:"stay",kind:"location",start:600,end:660,title:"Cafe",state:"inferred",placeId:"cafe"};
 const food={id:"meal",kind:"food",start:620,end:620,title:"Lunch",state:"observed"};
 const wallet={id:"pay",kind:"wallet",start:625,end:625,title:"Wallet",state:"observed"};
 const photo={id:"pic",kind:"photo",start:625,end:625,state:"observed",captureVerified:false};
 const wifi={id:"wifi",kind:"wifi",start:610,end:645,placeId:"other",state:"observed"};
 const result=groupJournalEvidence([stay,food,food,wallet,photo,wifi]);
 assert.deepEqual(result.find(x=>x.id==="stay").evidence.map(x=>x.id),["meal","pay"]);
 assert.ok(result.some(x=>x.id==="pic"));assert.ok(result.some(x=>x.id==="wifi"));
 assert.match(result.find(x=>x.id==="stay").evidence[1].relationship,/not proven/);
 const conflict=groupJournalEvidence([stay,{...stay,id:"other"},food]);
 assert.ok(conflict.some(x=>x.id==="meal"));
});
test("existing planned workout can be confirmed only when unique and ended",()=>{
 const e={id:"e",date:day,title:"Gym",startTime:"10:00",endTime:"11:00",plannerStatus:"planned"};
 const workout={date:day+"T10:02:00",duration:55,type:"strength_training"};
 const input={day,events:[e],workouts:[workout],now};
 const suggestions=matchedWorkoutSuggestions(input);assert.equal(suggestions.length,1);
 const confirmed=confirmMatchedWorkoutEvent([e],suggestions[0],{...input,confirmEvent:e=>({...e,plannerStatus:"completed"})});
 assert.equal(confirmed.length,1);assert.equal(confirmed[0].plannerStatus,"completed");assert.equal(confirmed[0].startTime,"10:00");assert.equal(confirmed[0].activityEvidence.length,1);
 assert.equal(matchedWorkoutSuggestions({...input,events:confirmed}).length,0);
 assert.equal(matchedWorkoutSuggestions({...input,events:[e,{...e,id:"other"}]}).length,0);
 assert.equal(matchedWorkoutSuggestions({...input,now:+new Date(day+"T10:30:00")}).length,0);
 assert.equal(matchedWorkoutSuggestions({...input,events:[{...e,private:true}]}).length,0);
 assert.deepEqual(confirmMatchedWorkoutEvent([{...e,startTime:"12:00",endTime:"13:00"}],suggestions[0],{...input,confirmEvent:e=>({...e,plannerStatus:"completed"})}),[{...e,startTime:"12:00",endTime:"13:00"}]);
});
test("food uses logged consumption time and exercise sets are grouped without inventing duration",()=>{
 const food={id:"f",kind:"meal",day,time:"12:30",note:"Toast",timestamp:now};
 const observations=journalFoodObservations(day,[food,{...food,id:"hidden",isPrivate:true},{...food,id:"later",time:"16:00"}],[],900);
 assert.equal(observations.length,1);assert.equal(observations[0].start,750);
 const r={id:"a",type:"strength",name:"Deadlift",day,startMs:+new Date(day+"T10:00:00"),createdAt:day+"T10:15:00"};
 const gym=journalGymObservations(day,[r,r,{...r,id:"b"}],now,900);assert.equal(gym.length,1);assert.equal(gym[0].start,gym[0].end);assert.match(gym[0].detail,/2 completed sets/);
 const model=dailyReconstruction({day,now,foodLogs:[food],exerciseRows:[r]});
 assert.ok(model.entries.some(x=>x.kind==="food"));assert.ok(model.entries.some(x=>x.kind==="exercise"));assert.equal(model.covered,0);
});
test("suggested-day view and calendar confirmation integration parse",()=>{
 for(const name of ["DailyReviewCentre.jsx","AdventureViewer.jsx"])parse(readFileSync(new URL("./"+name,import.meta.url),"utf8"),{sourceType:"module",plugins:["jsx"]});
});
