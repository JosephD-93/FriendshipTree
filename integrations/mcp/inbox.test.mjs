import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createInbox,validInboxKey} from "./inbox.mjs";
const doc=records=>JSON.stringify({format:"friendshiptree-import",version:2,records});
const task={type:"task",text:"Example task",day:"2026-12-28"};
test("inbox validates, deduplicates, archives payloads and expires receipts",()=>{
 let time=1000;const inbox=createInbox(":memory:",{now:()=>time,ttlMs:100,maxPending:2});
 try{
  const a=inbox.enqueue(doc([task]));assert.equal(a.duplicate,false);assert.equal(a.count,1);
  assert.deepEqual(inbox.enqueue(doc([task])),{...a,duplicate:true});
  assert.equal(inbox.list().length,1);
  assert.equal(JSON.parse(inbox.get(a.id)).records[0].text,task.text);
  assert.throws(()=>inbox.enqueue(doc([{...task,day:"2026-02-30"}])),/valid planned date/);
  assert.equal(inbox.archive(a.id),true);assert.equal(inbox.get(a.id),null);assert.equal(inbox.list().length,0);
  assert.equal(inbox.enqueue(doc([task])).duplicate,true);
  inbox.enqueue(doc([{...task,text:"Second"}]));
  assert.throws(()=>inbox.enqueue(doc([{...task,text:"Third"}])),/capacity/);
  time+=101;assert.equal(inbox.list().length,0);assert.equal(inbox.enqueue(doc([task])).duplicate,false);
 }finally{inbox.close();}
});
test("only the separate inbox key can authenticate",()=>{
 const key="test-only-random-key",hash=createHash("sha256").update(key).digest("hex");
 assert.equal(validInboxKey(key,hash),true);assert.equal(validInboxKey("wrong",hash),false);assert.equal(validInboxKey(key,""),false);assert.equal(validInboxKey(null,hash),false);
});
