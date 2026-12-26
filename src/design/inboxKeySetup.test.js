import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto,createHash} from "node:crypto";
import {generateInboxKey,inboxKeyHash} from "./inboxKeySetup.js";
test("inbox setup makes a random 256-bit hex key and exact server-compatible SHA-256 hash",async()=>{
 const a=await generateInboxKey(webcrypto),b=await generateInboxKey(webcrypto);
 assert.match(a.key,/^[a-f0-9]{64}$/);
 assert.match(a.hash,/^[a-f0-9]{64}$/);
 assert.notEqual(a.key,b.key);
 assert.equal(a.hash,createHash("sha256").update(a.key).digest("hex"));
 assert.equal(await inboxKeyHash(a.key,webcrypto),a.hash);
});
test("inbox setup refuses insecure randomness or invalid key instead of falling back",async()=>{
 await assert.rejects(generateInboxKey({}),/unavailable/);
 await assert.rejects(inboxKeyHash("",webcrypto),/valid/);
 await assert.rejects(inboxKeyHash("x".repeat(257),webcrypto),/valid/);
});
