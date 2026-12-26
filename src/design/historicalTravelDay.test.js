import test from "node:test";
import assert from "node:assert/strict";
import {normaliseRecord,observedZoneRecord} from "./travelTimeModel.js";
import {historicalTravelDay,travelLabel} from "./historicalTravelDay.js";
const flight=normaliseRecord({type:"flight",number:"EX1",origin:"LHR",destination:"CAN",departure:"2026-12-26T22:00+00:00",arrival:"2026-12-27T17:45+08:00",departureZone:"Europe/London",arrivalZone:"Asia/Shanghai"});
test("eastbound local day loses eight clock hours, not flight minutes",()=>{
 const a=historicalTravelDay([flight],"2026-12-26"),b=historicalTravelDay([flight],"2026-12-27");
 assert.equal(a.length,1440);assert.equal(b.length,960);
 assert.equal(a.flights[0].elapsed,120);assert.equal(b.flights[0].elapsed,585);
 assert.equal(b.changes[0].minute,585);assert.equal(b.changes[0].stamp.time,"17:45");
 assert.equal(b.stampAt(600).time,"18:00");assert.equal(b.elapsedForCivil(1080),600);
 assert.deepEqual(b.civilCandidates(720),[]);assert.equal(b.elapsedForCivil(720),585);
 assert.equal(b.marks.find(m=>m.elapsed===600).stamp.colour,"#448ce5");
});
test("subsequent destination days stay in the destination zone",()=>{
 const a=historicalTravelDay([flight],"2026-12-28");assert.equal(a.length,1440);
 assert.equal(a.stampAt(0).zone,"Asia/Shanghai");assert.equal(a.stampAt(0).time,"00:00");
 const mark=a.marks[0];assert.equal(travelLabel(mark,a,"home").primary.time,"16:00");
 assert.equal(travelLabel(mark,a,"dual").secondary.day,"2026-12-27");
 assert.equal(travelLabel(mark,a,"local").primary.time,"00:00");
 assert.equal(historicalTravelDay([flight],"2026-12-25"),null);
});
test("westbound one hour repeat preserves both instants",()=>{
 const r=normaliseRecord({type:"flight",number:"EX2",origin:"CAN",destination:"HAN",departure:"2026-12-28T12:00+08:00",arrival:"2026-12-28T13:30+07:00",departureZone:"Asia/Shanghai",arrivalZone:"Asia/Ho_Chi_Minh"});
 const a=historicalTravelDay([flight,r],"2026-12-28");assert.equal(a.length,1500);
 assert.deepEqual(a.civilCandidates(13*60+45),[825,885]);assert.equal(a.flights[0].elapsed,150);
 assert.equal(a.stampAt(825).time,"13:45");assert.equal(a.stampAt(885).time,"13:45");
});
test("DST transition is split even without a new flight",()=>{
 const r=normaliseRecord({type:"timezone",zone:"Europe/London",at:"2026-01-01T12:00+00:00"});
 const a=historicalTravelDay([r],"2026-03-29");assert.equal(a.length,1380);assert.deepEqual(a.civilCandidates(90),[]);
 const b=historicalTravelDay([r],"2026-10-25");assert.equal(b.length,1500);assert.deepEqual(b.civilCandidates(90),[90,150]);
});
test("device observation stores explicit time and timezone",()=>{
 const r=observedZoneRecord("Asia/Ho_Chi_Minh",Date.UTC(2026,11,28,6,0));
 assert.equal(r.at,"2026-12-28T13:00+07:00");assert.equal(r.atMs,Date.UTC(2026,11,28,6,0));
});
