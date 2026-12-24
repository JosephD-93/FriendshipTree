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

import {reconstructionSnapshot} from "./reconstructionSnapshot.js";
import {groupJournalEvidence} from "./journalEvidenceFusion.js";
test("day export preserves replayable grouping, queue and timing without nested personal data",()=>{
 const stay={id:"record:private-address-id",recordId:"private-address-id",placeId:"private-place-id",kind:"location",start:600,end:660,title:"Cafe",state:"confirmed",detail:"Explicit correction"};
 const photo={id:"photo:private-image-key",kind:"photo",start:620,end:620,title:"Journal photo",state:"observed",captureVerified:true,dataUrl:"SECRET_IMAGE"};
 const message={id:"social:private-message-key",socialId:"private-message-key",kind:"social",start:630,end:630,title:"Person",state:"uncertain",detail:"Incoming contact",social:{body:"SECRET_MESSAGE"}};
 const entries=[stay,photo,message],groups=groupJournalEvidence(entries),model={entries,groups,queue:[message],covered:60,uncovered:900,limit:960};
 const result=reconstructionSnapshot({day:"2026-12-24",model,records:[{id:stay.recordId,placeId:stay.placeId,start:600,end:660,status:"recognised",points:[{lat:1,lng:2}],name:"SECRET_RECORD"},{id:"other-day",name:"SECRET_OTHER"}],deferred:[message.id],appVersion:"4.4.54",capturedAt:"2026-12-24T16:00:00Z"});
 const json=JSON.stringify(result);
 assert.doesNotMatch(json,/SECRET_|private-address-id|private-place-id|private-image-key|private-message-key|other-day/);
 assert.equal(result.counts.entries,3);assert.equal(result.counts.deferred,1);assert.equal(result.counts.review,0);
 assert.equal(result.recordDiagnostics.length,1);assert.equal(result.recordDiagnostics[0].id,result.entries[0].recordId);
 assert.deepEqual(result.entries.map(r=>[r.start,r.end]),[[600,660],[620,620],[630,630]]);
 assert.deepEqual(groupJournalEvidence(result.entries).map(g=>[g.primary.id,g.evidence.map(e=>e.id)]),result.baseline.groups.map(g=>[g.primary.id,g.evidence.map(e=>e.id)]));
 assert.equal(model.entries[1].dataUrl,"SECRET_IMAGE");
});
