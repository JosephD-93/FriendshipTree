import test from "node:test";
import assert from "node:assert/strict";
import {zoneColour,zonedParts,normaliseRecord,parseTravelImport,planTravelImport,flightMarks,durationMinutes,travelForDay,zoneAt,readTravelRecords,saveTravelRecords,travelGridDay,validateTravelRecords,flightStatus,localFlightInstant,updateFlightTimes} from "./travelTimeModel.js";
const example={type:"flight",number:"TEST1",origin:"LHR",destination:"PEK",departure:"2026-12-26T20:00+00:00",arrival:"2026-12-27T16:00+08:00",departureZone:"Europe/London",arrivalZone:"Asia/Shanghai"};
test("indicator anchors and fractional offsets",()=>{assert.equal(zoneColour(0),"#45bd65");assert.equal(zoneColour(-720),"#e53935");assert.equal(zoneColour(480),"#448ce5");assert.equal(zoneColour(840),"#ae56d6");assert.notEqual(zoneColour(330),zoneColour(300));assert.equal(zonedParts(Date.UTC(2026,11,26),"Asia/Kathmandu").offset,345);assert.equal(zonedParts(Date.UTC(2026,6,1),"Europe/London").offset,60)});
test("eastbound flight uses elapsed hours and changes clock at arrival",()=>{const r=normaliseRecord(example);assert.equal(durationMinutes(r),720);assert.equal(flightMarks(r).length,13);assert.equal(flightMarks(r).at(-1).time,"16:00");assert.equal(flightMarks(r).at(-1).day,"2026-12-27");assert.equal(zoneAt([r],r.endMs-1),"Europe/London");assert.equal(zoneAt([r],r.endMs),"Asia/Shanghai");assert.equal(travelForDay([r],"2026-12-27").length,1)});
test("westbound clock changes do not affect duration",()=>{const r=normaliseRecord({...example,origin:"PEK",destination:"HAN",departure:"2026-12-27T18:00+08:00",arrival:"2026-12-27T21:00+07:00",departureZone:"Asia/Shanghai",arrivalZone:"Asia/Ho_Chi_Minh"});assert.equal(durationMinutes(r),240);assert.equal(flightMarks(r).at(-1).offset,420)});
test("invalid offsets, DST gaps and unknown record types fail before saving",()=>{assert.throws(()=>normaliseRecord({...example,arrival:"2026-12-27T16:00+07:00"}));assert.throws(()=>normaliseRecord({type:"timezone",zone:"Europe/London",at:"2026-03-29T01:30+00:00"}));assert.throws(()=>normaliseRecord({type:"task"}))});
test("import preview detects duplicates and conflicts, storage round trips",()=>{const rows=parseTravelImport(JSON.stringify({format:"friendshiptree-import",version:1,records:[example]}));assert.equal(planTravelImport([],rows)[0].status,"new");assert.equal(planTravelImport(rows,rows)[0].status,"duplicate");assert.equal(planTravelImport(rows,[{...rows[0],seat:"1A"}])[0].status,"conflict");const data=new Map();const storage={getItem:key=>data.get(key)??null,setItem:(key,v)=>data.set(key,v),removeItem:key=>data.delete(key)};saveTravelRecords(rows,storage);assert.deepEqual(readTravelRecords(storage),rows);assert.deepEqual(JSON.parse(storage.getItem("ft_travel_records_v1")),rows);assert.ok(JSON.parse(storage.getItem("friendshiptree_backup_mutation_journal_v1"))["ft_travel_records_v1"]);assert.ok(JSON.parse(storage.getItem("friendshiptree_sync_mutation_hints_v1"))["ft_travel_records_v1"])});

test("daily timetable splits overnight flights at midnight without losing elapsed minutes",()=>{
 const r=normaliseRecord({...example,number:"TEST2",departure:"2026-12-26T22:00+00:00",arrival:"2026-12-27T17:45+08:00"});
 const a=travelGridDay([r],"2026-12-26","Europe/London"),b=travelGridDay([r],"2026-12-27","Europe/London");
 assert.deepEqual(a.flights.map(({start,end,continuesTo})=>[start,end,continuesTo]),[[1320,1440,true]]);
 assert.deepEqual(b.flights.map(({start,end,continuesFrom})=>[start,end,continuesFrom]),[[0,585,true]]);
 assert.equal(a.flights[0].elapsed+b.flights[0].elapsed,705);
 assert.equal(b.changes[0].minute,585);assert.equal(b.changes[0].stamp.time,"17:45");
 assert.equal(b.stampAt(540).time,"09:00");assert.equal(b.stampAt(600).time,"18:00");
 assert.equal(b.stampAt(600).colour,"#448ce5");
});
test("domestic flight appears at its normal start and end with no time-zone shift",()=>{
 const r=normaliseRecord({...example,number:"TEST3",origin:"MAN",destination:"LHR",departure:"2026-12-26T15:15+00:00",arrival:"2026-12-26T16:20+00:00",arrivalZone:"Europe/London"});
 const a=travelGridDay([r],"2026-12-26","Europe/London");
 assert.deepEqual(a.flights.map(({start,end,elapsed})=>[start,end,elapsed]),[[915,980,65]]);assert.equal(a.changes.length,0);
 assert.equal(travelGridDay([r],"2026-12-27","Europe/London").flights.length,0);
});
test("device reference zone is explicit, not used to alter saved flight",()=>{
 const r=normaliseRecord(example),a=travelGridDay([r],"2026-12-27","Asia/Shanghai");
 assert.equal(a.flights[0].start,240);assert.equal(a.flights[0].end,960);
 assert.equal(a.flights[0].elapsed,720);assert.equal(r.departure,"2026-12-26T20:00+00:00");
});

test("travel records use the shared planner sync with validated instants and stable IDs",async()=>{
 const {GROUP_COLLECTIONS,STORAGE_KEYS,makeRecordPacket,decodeCollection,planCollection}=await import("../services/recordExchangeCore.js");
 assert.ok(GROUP_COLLECTIONS.planner.includes("travelRecords"));assert.equal(STORAGE_KEYS.travelRecords,"ft_travel_records_v1");
 const a=normaliseRecord(example),b=normaliseRecord({type:"timezone",zone:"Asia/Ho_Chi_Minh",at:"2026-12-28T13:00+07:00"});
 const packet=makeRecordPacket({seedId:"seed",collection:"travelRecords",parent:null,before:[],after:[a]});
 const journal=decodeCollection([{id:"a",value:packet}],"seed","travelRecords");
 const plan=planCollection({local:[b],journal,collection:"travelRecords"});
 assert.equal(plan.ok,true);assert.deepEqual(new Set(plan.records.map(r=>r.id)),new Set([a.id,b.id]));
 assert.deepEqual(validateTravelRecords(plan.records),plan.records);
 assert.throws(()=>validateTravelRecords([a,a]),/Duplicate/);
 assert.equal(planCollection({local:[{...a,seat:"A"}],journal,collection:"travelRecords"}).ok,false);
});

test("actual times retain the scheduled booking ID, update duration and survive export/restore",()=>{
 const scheduled=normaliseRecord(example);
 const [actual]=updateFlightTimes([scheduled],scheduled,"2026-12-26T20:30","2026-12-27T16:20");
 assert.equal(actual.id,scheduled.id);assert.equal(actual.departure,scheduled.departure);assert.equal(actual.arrival,scheduled.arrival);
 assert.equal(actual.actualDeparture,"2026-12-26T20:30+00:00");assert.equal(actual.actualArrival,"2026-12-27T16:20+08:00");
 assert.equal(durationMinutes(actual),710);assert.equal(flightStatus(actual),"Actual");
 assert.deepEqual(normaliseRecord(actual),actual);
 assert.deepEqual(parseTravelImport(JSON.stringify({format:"friendshiptree-import",version:1,records:[actual]})),[actual]);
 assert.equal(zoneAt([actual],scheduled.endMs),"Europe/London");assert.equal(zoneAt([actual],actual.endMs),"Asia/Shanghai");
 assert.throws(()=>updateFlightTimes([actual],scheduled,"",""),/changed/);
 assert.deepEqual(updateFlightTimes([actual],actual,"",""),[scheduled]);
});
test("departure-only correction shifts projected arrival, and invalid local times fail closed",()=>{
 const scheduled=normaliseRecord(example),[updated]=updateFlightTimes([scheduled],scheduled,"2026-12-26T21:00","");
 assert.equal(updated.startMs-scheduled.startMs,3600000);assert.equal(updated.endMs-scheduled.endMs,3600000);
 assert.equal(durationMinutes(updated),durationMinutes(scheduled));assert.match(flightStatus(updated),/estimated arrival/);
 assert.throws(()=>updateFlightTimes([scheduled],scheduled,"2026-12-26T21:00","2026-12-26T19:00"),/duration/);
 assert.throws(()=>localFlightInstant("2026-10-25T01:30","Europe/London"),/twice/);
 assert.throws(()=>localFlightInstant("2026-03-29T01:30","Europe/London"),/does not exist/);
 assert.equal(localFlightInstant("2026-10-25T01:30+01:00","Europe/London"),"2026-10-25T01:30+01:00");
});

import {activityLocation,updatePlannedActivity} from "./travelTimeModel.js";
test("activity notes and supplied location link round-trip while rescheduling keeps original identity",()=>{const row=normaliseRecord({type:"activity",title:"Tour",start:"2026-12-30T09:00+07:00",end:"2026-12-30T10:00+07:00",zone:"Asia/Ho_Chi_Minh",location:"Meet at zoo https://maps.app.goo.gl/abc"});assert.equal(row.location,"Meet at zoo");assert.equal(row.locationUrl,"https://maps.app.goo.gl/abc");const [edited]=updatePlannedActivity([row],row,{notes:"Bring water",start:"2026-12-31T09:00+07:00",end:"2026-12-31T10:00+07:00"});assert.equal(edited.id,row.id);assert.equal(edited.notes,"Bring water");assert.deepEqual(normaliseRecord(edited),edited);assert.equal(planTravelImport([edited],[row])[0].status,"conflict");assert.throws(()=>updatePlannedActivity([edited],row,{notes:"stale"}));assert.equal(activityLocation({location:"Cafe",locationUrl:"javascript:alert(1)"}).locationUrl,undefined);});
