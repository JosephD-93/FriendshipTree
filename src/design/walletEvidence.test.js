import test from "node:test";
import assert from "node:assert/strict";
import {walletEvidenceForDay} from "./walletEvidence.js";
const day="2026-12-07",t=+new Date(day+"T12:30:00"),record={merchant:"Tesco",t},place={id:"shop",name:"Tesco",lat:53,lng:-2,radius:50,status:"recognised"},gps={lat:53,lng:-2,t,accuracy:10},stay={id:"stay",placeId:"shop",name:"Tesco",start:740,end:760,status:"recognised"};
test("Wallet evidence needs both a nearby GPS fix and a matching stay",()=>{
 const [r]=walletEvidenceForDay([record],day,[stay],[place],[gps]);assert.equal(r.supported,true);assert.equal(r.stayId,"stay");
 assert.equal(walletEvidenceForDay([record],day,[stay],[place],[])[0].supported,false);
 assert.equal(walletEvidenceForDay([record],day,[{...stay,ambiguous:true}],[place],[gps])[0].supported,false);
 assert.equal(walletEvidenceForDay([record],day,[stay],[place],[{...gps,t:t-360000}])[0].nearby.length,0);
 assert.equal(walletEvidenceForDay([record],day,[stay],[place,{...place,id:"other"}],[gps])[0].supported,false);
 assert.equal(walletEvidenceForDay([record],"2026-12-08",[stay],[place],[gps]).length,0);
});
