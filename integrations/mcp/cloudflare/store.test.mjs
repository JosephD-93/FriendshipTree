import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createD1Inbox,digestHex,validInboxKey} from "./store.mjs";
function localD1(){
 const db=new DatabaseSync(":memory:");db.exec(readFileSync(new URL("./migrations/0001_inbox.sql",import.meta.url),"utf8"));
 const prepare=(sql,args=[])=>({sql,args,bind:(...next)=>prepare(sql,next),async run(){return {meta:db.prepare(sql).run(...args)}},async all(){return {results:db.prepare(sql).all(...args)}},async first(){return db.prepare(sql).get(...args)??null}});
 return {prepare,async batch(stmts){db.exec("BEGIN");try{const out=stmts.map(({sql,args})=>sql.startsWith("SELECT")?{results:db.prepare(sql).all(...args)}:{meta:db.prepare(sql).run(...args)});db.exec("COMMIT");return out}catch(e){db.exec("ROLLBACK");throw e}},close:()=>db.close()};
}
const doc=text=>JSON.stringify({format:"friendshiptree-import",version:2,records:[{type:"task",text,day:"2026-12-28"}]});
test("D1 adapter retains stable receipts, guards capacity and expires pending data",async()=>{
 const db=localD1();let now=1000;const inbox=createD1Inbox(db,{now:()=>now,maxPending:2,ttlMs:100});
 try{
 const a=await inbox.enqueue(doc("A"));assert.equal(a.duplicate,false);
 assert.deepEqual(await inbox.enqueue(doc("A")),{...a,duplicate:true});
 assert.equal((await inbox.list())[0].count,1);
 assert.equal(JSON.parse(await inbox.get(a.id)).records[0].text,"A");
 assert.equal(await inbox.archive(a.id),true);assert.equal(await inbox.get(a.id),null);
 assert.equal((await inbox.enqueue(doc("A"))).duplicate,true);
 await inbox.enqueue(doc("B"));await assert.rejects(inbox.enqueue(doc("C")),/capacity/);
 now+=101;assert.equal((await inbox.list()).length,0);assert.equal((await inbox.enqueue(doc("A"))).duplicate,false);
 }finally{db.close();}
});
test("separate inbox access key digest rejects invalid or missing keys",async()=>{
 const hash=await digestHex("test-only");
 assert.equal(await validInboxKey("test-only",hash),true);
 assert.equal(await validInboxKey("wrong",hash),false);
 assert.equal(await validInboxKey("",hash),false);
});
