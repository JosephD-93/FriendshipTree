import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {makeDeploymentConfig} from "./prepareDeployment.mjs";
const template=readFileSync(new URL("./wrangler.example.toml",import.meta.url),"utf8"),id="12345678-1234-1234-1234-123456789abc";
test("production config targets the correct Worker and existing database, preserves runtime vars",()=>{
 const config=makeDeploymentConfig(template,id,"main");
 assert.match(config,/^name = "friendshiptree-ai"$/m);assert.match(config,/^main = "worker.mjs"$/m);
 assert.match(config,/^keep_vars = true$/m);assert.match(config,/^binding = "INBOX"$/m);
 assert.ok(config.includes(id));assert.doesNotMatch(config,/YOUR-|00000000-0000-0000-0000-000000000000|\[vars\]/);
 assert.match(config,/\[triggers\]/);assert.match(config,/migrations_dir = "migrations"/);
});
test("refuses missing database IDs, placeholders, non-production branch and wrong Worker",()=>{
 for(const invalid of [undefined,"","00000000-0000-0000-0000-000000000000","bad"])assert.throws(()=>makeDeploymentConfig(template,invalid,"main"),/FT_D1_DATABASE_ID/);
 for(const branch of [undefined,"feature/test"])assert.throws(()=>makeDeploymentConfig(template,id,branch),/main branch/);
 assert.throws(()=>makeDeploymentConfig(template.replace("friendshiptree-ai","other"),id,"main"),/Unexpected Worker/);
});
