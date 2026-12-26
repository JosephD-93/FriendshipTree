import test from "node:test";
import assert from "node:assert/strict";
import {normaliseRecord,observedZoneRecord} from "./travelTimeModel.js";
import {historicalTravelDay,travelLabel,travelSleepProjection} from "./historicalTravelDay.js";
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

test("travel sleep folds to one hour without changing awake or flight scale, and inverse remains correct",()=>{
 const a=historicalTravelDay([flight],"2026-12-27");
 const p=travelSleepProjection(a,{start:660,end:840},false,1);
 assert.equal(p.canFold,true);assert.equal(p.folded,true);assert.equal(p.height,840);
 assert.equal(p.atElapsed(840)-p.atElapsed(660),60);
 assert.equal(p.atElapsed(600)-p.atElapsed(0),600);
 assert.equal(p.atElapsed(900)-p.atElapsed(840),60);
 for(const m of [0,100,660,700,800,840,950])assert.ok(Math.abs(p.inverseElapsed(p.atElapsed(m))-m)<1e-6);
 assert.equal(p.insideElapsed(700),true);assert.equal(p.insideElapsed(840),false);
 const expanded=travelSleepProjection(a,{start:660,end:840},true,1);
 assert.equal(expanded.height,960);assert.equal(expanded.atElapsed(840)-expanded.atElapsed(660),180);
 assert.equal(travelSleepProjection(a,{start:100,end:300},false,1).protectedInterval,true);
 assert.equal(travelSleepProjection(a,{start:100,end:300},false,1).height,960);
 assert.equal(travelSleepProjection(a,{start:550,end:650},false,1).folded,false);
 assert.equal(travelSleepProjection(a,null,false,1).height,960);
});
test("actual flight arrival moves the historical time-zone boundary",()=>{
 const actual=normaliseRecord({...flight,actualDeparture:"2026-12-26T22:30+00:00",actualArrival:"2026-12-27T18:15+08:00"});
 const a=historicalTravelDay([actual],"2026-12-27");
 assert.equal(a.changes[0].minute,615);assert.equal(a.changes[0].stamp.time,"18:15");
 assert.equal(a.flights[0].elapsed,615);assert.equal(a.length,960);
});

test("first overnight flight has a protected departure day before first arrival-zone change",()=>{
 const a=historicalTravelDay([flight],"2026-12-26");assert.ok(a);assert.equal(a.flights[0].elapsed,120);
 const sleep=travelSleepProjection(a,{start:1350,end:1440},false,1);assert.equal(sleep.protectedInterval,true);assert.equal(sleep.folded,false);
 const other=travelSleepProjection(a,{start:0,end:300},false,1);assert.equal(other.folded,true);assert.equal(other.atElapsed(1440)-other.atElapsed(1320),120);
});
