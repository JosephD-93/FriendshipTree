import test from "node:test";
import assert from "node:assert/strict";
import {CHECKINS_KEY,makeCheckin,readCheckins,saveCheckins,checkinsForPerson} from "./relationshipCheckins.js";
import {GROUP_COLLECTIONS,STORAGE_KEYS,makeRecordPacket,decodeCollection} from "../services/recordExchangeCore.js";
test("check-ins remain private records attached to stable person IDs",()=>{
 const row=makeCheckin({personId:"person-1",answers:{trust:"mixed",unknown:"high"},note:"We talked"},"c1");
 assert.deepEqual(row.answers,{trust:"mixed"});
 const map=new Map(),storage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)};
 saveCheckins(storage,[row]);
 assert.equal(readCheckins(storage)[0].personId,"person-1");
 assert.equal(checkinsForPerson(readCheckins(storage),"person-2").length,0);
 assert.equal(checkinsForPerson(readCheckins(storage),"person-1").length,1);
 assert.equal(STORAGE_KEYS.relationshipCheckins,CHECKINS_KEY);
 assert.ok(GROUP_COLLECTIONS.journals.includes("relationshipCheckins"));
 const packet=makeRecordPacket({seedId:"seed",collection:"relationshipCheckins",parent:null,before:[],after:[row]});
 assert.deepEqual(decodeCollection([{id:"root",value:packet}],"seed","relationshipCheckins").records,[row]);
});
test("empty reflections are not saved",()=>assert.throws(()=>makeCheckin({personId:"p"},"c2"),/Add a thought/));
