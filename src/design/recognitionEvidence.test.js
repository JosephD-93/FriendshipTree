import test from "node:test";import assert from "node:assert/strict";
import {resolveSupportedJourneys,recognitionSummary,recordedEvidenceForDay,observationsForRecord} from "./recognitionEvidence.js";
const a={id:"a",journey:true,mode:"car",start:100,end:110,evidence:"Bluetooth",points:[{t:1},{t:2}],distance:200};
const b={...a,id:"b",start:111,end:120,points:[{t:3},{t:4}],distance:300};
test("joins supported fragments only without intervening stays",()=>{
 const r=resolveSupportedJourneys([a,b],[]);assert.equal(r.length,1);assert.equal(r[0].distance,500);assert.equal(r[0].end,120);assert.equal(r[0].estimatedGapMinutes,1);assert.equal(a.end,110);
 assert.equal(resolveSupportedJourneys([a,b],[{start:110,end:111}]).length,2);
 assert.equal(resolveSupportedJourneys([a,{...b,corrected:true}],[]).length,2);
 assert.equal(resolveSupportedJourneys([a,{...b,evidence:undefined}],[]).length,2);
});
test("reports unresolved overlaps instead of hiding them",()=>{
 const s=recognitionSummary({day:"2026-12-07",now:+new Date("2026-12-08T00:00:00"),journeys:[a,{...b,start:109}],stays:[]});
 assert.equal(s.review,2);assert.ok(s.entries[0].reasons.includes("Overlapping records — review required"));
});

test("source observations remain visible even when no stay or journey was classified",()=>{
 const day="2026-12-07",base=+new Date(day+"T00:00:00"),at=m=>base+m*60000;
 const travel={wifi:{links:{h:{name:"Home network",placeId:"home"}},intervals:[{link:"h",placeId:"home",start:at(-5),end:at(60)},{link:"missing",placeId:"home",start:at(70),end:at(80)}]},intervals:[{mode:"car",start:at(100),end:at(106)}]};
 const rows=recordedEvidenceForDay(day,travel,[{t:at(120),merchant:"Shop"}],[{id:"home",name:"Home"}],at(1440));
 assert.deepEqual(rows.map(r=>[r.source,r.start,r.end]),[["wifi",0,60],["bluetooth",100,106],["wallet",120,120]]);
 assert.match(rows[0].label,/Home network/);
});

test("individual records and the overview associate the same raw evidence without claiming unobserved connection",()=>{
 const day="2026-12-07",base=+new Date(day+"T00:00:00"),at=m=>base+m*60000;
 const travel={wifi:{links:{h:{name:"Home network",placeId:"home"}},intervals:[{link:"h",placeId:"home",start:at(0),end:at(60)}]},intervals:[{mode:"car",start:at(100),end:at(102)},{mode:"car",start:at(128),end:at(130)}]};
 const observations=recordedEvidenceForDay(day,travel,[],[],at(1440));
 const journey=observationsForRecord(day,{journey:true,start:100,end:130,carBookended:true},observations);
 assert.equal(journey.length,2);assert.match(journey[0].relationship,/gap inferred/);
 const stay=observationsForRecord(day,{id:"home-stay",placeId:"home",start:0,end:60},observations,[{stayId:"home-stay",merchant:"Shop",minute:40,supported:false}]);
 assert.equal(stay.length,2);assert.equal(stay[0].relationship,"Matching saved place");assert.match(stay[1].relationship,/not proof/);
});
