import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";
import {digestHex} from "./store.mjs";
const base="https://bridge.example.test";
const env={PUBLIC_BASE_URL:base,OAUTH_ISSUER:"https://auth.example.test",OAUTH_JWKS_URL:"https://auth.example.test/jwks",OAUTH_OWNER_SUB:"owner-test",INBOX_KEY_SHA256:await digestHex("test-only"),APP_ORIGINS:"https://localhost",INBOX:{}};
const call=(path,init={})=>worker.fetch(new Request(base+path,init),env,{});
test("MCP discovers OAuth but rejects unauthenticated writes and disallowed browser origins",async()=>{
 const metadata=await call("/.well-known/oauth-protected-resource/mcp");assert.equal(metadata.status,200);assert.equal((await metadata.json()).resource,base+"/mcp");
 const body=JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"submit_import",arguments:{records:[]}}});
 const denied=await call("/mcp",{method:"POST",headers:{"Content-Type":"application/json"},body});assert.equal(denied.status,401);assert.match(denied.headers.get("WWW-Authenticate"),/resource_metadata/);
 assert.equal((await call("/inbox")).status,401);
 assert.equal((await call("/inbox",{headers:{Origin:"https://unknown.example.test"}})).status,403);
});
test("MCP tool discovery works with the actual SDK without granting access to records",async()=>{
 const response=await call("/mcp",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/list",params:{}})});
 assert.equal(response.status,200);const result=await response.json();assert.equal(result.result.tools.length,1);assert.equal(result.result.tools[0].name,"submit_import");
});

test("Site submission is opt-in, separate from OAuth and inbox access, and queues validated records",async()=>{
 const {DatabaseSync}=await import("node:sqlite");
 const {readFileSync}=await import("node:fs");
 const db=new DatabaseSync(":memory:");db.exec(readFileSync(new URL("./migrations/0001_inbox.sql",import.meta.url),"utf8"));
 const prepare=(sql,args=[])=>({sql,args,bind:(...next)=>prepare(sql,next),async run(){return {meta:db.prepare(sql).run(...args)}},async all(){return {results:db.prepare(sql).all(...args)}},async first(){return db.prepare(sql).get(...args)??null}});
 const INBOX={prepare,async batch(stmts){db.exec("BEGIN");try{const out=stmts.map(({sql,args})=>sql.startsWith("SELECT")?{results:db.prepare(sql).all(...args)}:{meta:db.prepare(sql).run(...args)});db.exec("COMMIT");return out;}catch(e){db.exec("ROLLBACK");throw e;}}};
 const key="a".repeat(64),other="b".repeat(64),hash=await digestHex(key);
 const body=JSON.stringify({records:[{type:"task",text:"Site test",day:"2026-12-27"}]});
 const submit=(token=key,extra={},config={SITE_SUBMIT_KEY_SHA256:hash})=>worker.fetch(new Request(base+"/site-import",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body,...extra}),{...env,INBOX,...config},{});
 const secured=(path,init={})=>worker.fetch(new Request(base+path,init),{...env,INBOX,SITE_SUBMIT_KEY_SHA256:hash},{});
 try{
 assert.equal((await submit(key,{},{})).status,404);
 assert.equal((await submit(key,{},{SITE_SUBMIT_KEY_SHA256:env.INBOX_KEY_SHA256})).status,404);
 assert.equal((await submit(other)).status,401);
 assert.equal((await submit("test-only")).status,401);
 assert.equal((await submit(key,{headers:{"Content-Type":"application/json",Authorization:"Bearer "+key,Origin:base}})).status,403);
 assert.equal((await secured("/site-import")).status,405);
 assert.equal((await submit(key,{body:JSON.stringify({records:[]})})).status,400);
 assert.equal((await submit(key,{body:JSON.stringify({records:[{type:"task",text:"bad",day:"invalid"}]})})).status,400);
 assert.equal((await submit(key,{headers:{Authorization:"Bearer "+key,"Content-Type":"text/plain"}})).status,415);
 const response=await submit();assert.equal(response.status,201);const receipt=await response.json();assert.equal(receipt.count,1);assert.equal(receipt.duplicate,false);
 assert.equal(receipt.status,"queued for review; not imported");
 const repeat=await submit();assert.equal(repeat.status,200);assert.equal((await repeat.json()).id,receipt.id);
 const auth={Authorization:"Bearer "+key};
 for(const path of ["/inbox","/inbox/"+receipt.id])assert.equal((await secured(path,{headers:auth})).status,401);
 assert.equal((await secured("/inbox/"+receipt.id+"/archive",{method:"POST",headers:auth})).status,401);
 assert.equal((await secured("/mcp",{method:"POST",headers:{"Content-Type":"application/json",...auth},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"submit_import",arguments:{records:[]}}})})).status,401);
 const list=await secured("/inbox",{headers:{Authorization:"Bearer test-only"}});assert.equal(list.status,200);assert.equal((await list.json()).items.length,1);
 const stored=await secured("/inbox/"+receipt.id,{headers:{Authorization:"Bearer test-only"}});assert.equal(JSON.parse((await stored.json()).payload).records[0].text,"Site test");
 const extra={records:[{type:"shopping",text:"Oats",day:"2026-12-27"},{type:"recipe",name:"Oatmeal",servings:1,ingredients:[{name:"Oats",amount:50,unit:"g"}]},{type:"nutrition",name:"Oats",at:"2026-12-27T08:00+00:00",zone:"Europe/London",mealCategory:"breakfast",nutrition:{kcal:180},nutritionSource:"Example label",estimated:false},{type:"workout",name:"Example routine",exercises:[{name:"Push-up",loadType:"bodyweight",reps:10}]},{type:"habit",name:"Read",listName:"Habits",target:15,unit:"minutes"}]};
 const submitted=await submit(key,{body:JSON.stringify(extra)});assert.equal(submitted.status,201);const receipt2=await submitted.json();assert.equal(receipt2.count,5);
 const result2=await secured("/inbox/"+receipt2.id,{headers:{Authorization:"Bearer test-only"}});assert.deepEqual(JSON.parse((await result2.json()).payload).records.map(r=>r.type),extra.records.map(r=>r.type));
 assert.equal((await submit(key,{body:JSON.stringify(extra)})).status,200);
 assert.equal((await submit(key,{body:JSON.stringify({records:[{...extra.records[2],estimated:undefined}]})})).status,400);

 const compatible={records:[{type:"shopping",name:"Beans",amount:"1 tin",day:"2026-12-27"},{type:"food",name:"Beans",at:"2026-12-27T12:00+00:00",zone:"Europe/London",mealCategory:"lunch",nutrition:{kcal:180},nutritionSource:"Example label",nutritionEstimated:true},{type:"habit",name:"Travel habits",habits:[{label:"Read",target:15,unit:"minutes"}]}]};
 const compatibleResponse=await submit(key,{body:JSON.stringify(compatible)});assert.equal(compatibleResponse.status,201);const compatibleReceipt=await compatibleResponse.json();assert.equal(compatibleReceipt.count,3);
 assert.equal((await submit(key,{body:JSON.stringify(compatible)})).status,200);
 assert.equal((await submit(key,{body:JSON.stringify({records:[{...compatible.records[2],habits:[]}]})})).status,400);
 }finally{db.close();}
});

test("Flight lookup is disabled without provider configuration and requires the existing private inbox key",async()=>{
 const body=JSON.stringify({number:"CZ304",origin:"LHR",destination:"CAN",departure:"2026-12-26T22:00+00:00",arrival:"2026-12-27T17:45+08:00"});
 const request=(token)=>call("/inbox/flight-lookup",{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body});
 assert.equal((await request()).status,401);assert.equal((await request("wrong")).status,401);assert.equal((await request("test-only")).status,503);
});

test("Flight setup check is authenticated and returns configuration only",async()=>{
 const path="/inbox/flight-provider";
 assert.equal((await call(path)).status,401);
 assert.equal((await call(path,{headers:{Authorization:"Bearer wrong"}})).status,401);
 const auth={headers:{Authorization:"Bearer test-only"}};
 const missing=await call(path,auth);assert.equal(missing.status,200);assert.deepEqual(await missing.json(),{provider:"FlightAware",configured:false});
 const configured=await worker.fetch(new Request(base+path,auth),{...env,FLIGHTAWARE_API_KEY:"not-a-real-key"},{});
 assert.equal(configured.status,200);assert.deepEqual(await configured.json(),{provider:"FlightAware",configured:true});
});
