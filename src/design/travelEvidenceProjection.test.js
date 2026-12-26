import test from "node:test";
import assert from "node:assert/strict";
import {normaliseRecord} from "./travelTimeModel.js";
import {historicalTravelDay} from "./historicalTravelDay.js";
import {explicitInstant,historicalPhotoDay,projectPhoto,projectInterval,exactSleepSegments,recordedLocationIntervals} from "./travelEvidenceProjection.js";
import {sleepBlocks} from "./dailyActivityModel.js";
import {journalWorkoutCards} from "./workoutJournal.js";
const f=normaliseRecord({type:"flight",number:"TEST",origin:"LHR",destination:"CAN",departure:"2026-12-26T22:00+00:00",arrival:"2026-12-27T17:45+08:00",departureZone:"Europe/London",arrivalZone:"Asia/Shanghai"});
const axis=historicalTravelDay([f],"2026-12-27");
test("photo day and label follow historical zone, without changing stored timestamp",()=>{
 const photo={captureDate:"2026-12-27T10:30:00Z",key:"x"};
 assert.equal(historicalPhotoDay({captureDate:"2026-12-27T18:00:00Z"},[f],()=>"fallback"),"2026-12-28");
 const view=projectPhoto(photo,axis);
 assert.equal(view.travelView.elapsed,630);assert.equal(view.travelView.minute,1110);assert.equal(view.captureDate,photo.captureDate);assert.equal(photo.travelView,undefined);
 assert.equal(explicitInstant("2026-12-27T10:30:00"),null);
 assert.equal(historicalPhotoDay({captureDate:"2026-12-27T10:30:00"},[f],()=>"fallback"),"fallback");
});
test("sleep spanning the jump uses actual elapsed duration and nearby archive buckets",()=>{
 const sample={start:"2026-12-27T08:30:00Z",end:"2026-12-27T10:30:00Z",state:"light"};
 const records=exactSleepSegments({"2026-12-28":[sample]},[sample],axis);assert.equal(records.length,1);
 const [block]=sleepBlocks({sleepSegments:records},"2026-12-27",null,axis);
 assert.deepEqual(block.travelElapsed,{start:510,end:630});assert.equal(block.mins,120);
});
test("recorded workouts and GPS intervals have proportional geometry",()=>{
 const {cards}=journalWorkoutCards("2026-12-27",[{type:"Walking",date:"2026-12-27T09:30:00Z",endDate:"2026-12-27T10:30:00Z"}],[],axis);
 assert.deepEqual(cards[0].travelElapsed,{start:570,end:630});
 const start=Date.parse("2026-12-27T09:30:00Z"),end=Date.parse("2026-12-27T10:30:00Z");
 const locations=recordedLocationIntervals(axis,[{startMs:start,endMs:end,label:"Airport",placeId:"a"},{startMs:start,endMs:end,label:"Airport",placeId:"a"},{start:60,end:120}],[]);
 assert.equal(locations.length,1);assert.equal(locations[0].end-locations[0].start,60);assert.equal(locations[0].endStamp.time,"18:30");
 assert.equal(projectInterval(axis,start,end).start,570);
});
