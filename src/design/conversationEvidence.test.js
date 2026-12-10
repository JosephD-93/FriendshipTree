import test from "node:test";
import assert from "node:assert/strict";
import {conversationAlreadyLogged,conversationReview} from "./conversationEvidence.js";
const app="com.whatsapp",session={id:"one",identity:"a",app,start:10000000,end:10060000,sender:"Alex"};
test("incoming sessions require explicit identity linking and never match names",()=>{
 const other={...session,id:"two",identity:"b"};
 const status={sessions:[session,other],links:{a:"friend1"}};
 assert.deepEqual(conversationReview(status,"friend1").linked.map(s=>s.id),["one"]);
 assert.deepEqual(conversationReview(status,"friend1").unknown.map(s=>s.identity),["b"]);
 assert.equal(conversationReview(status,"friend2").linked.length,0);
});
test("confirmed or nearby manual message prevents duplicate score, including across apps",()=>{
 assert.equal(conversationAlreadyLogged([{type:"message",evidenceId:"one",ts:1}],session),true);
 assert.equal(conversationAlreadyLogged([{type:"message",ts:session.end+60000}],session),true);
 assert.equal(conversationAlreadyLogged([{type:"message",ts:session.end+31*60000}],session),false);
 assert.equal(conversationAlreadyLogged([{type:"hangout",ts:session.start}],session),false);
 assert.equal(conversationReview({sessions:[{...session,dismissed:true}],links:{a:"friend1"}},"friend1").linked.length,0);
});

test("internet calls are not covered by message logs",()=>{
 const call={...session,kind:"call"};
 assert.equal(conversationAlreadyLogged([{type:"message",evidenceId:call.id,ts:call.start}],call),false);
 assert.equal(conversationReview({sessions:[call],links:{a:"friend1"}},"friend1",[{type:"message",ts:call.start}]).linked[0].logged,false);
});
