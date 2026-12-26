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
