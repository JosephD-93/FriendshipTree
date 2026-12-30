import test from "node:test";import assert from "node:assert/strict";import {webcrypto} from "node:crypto";
if(!globalThis.crypto)Object.defineProperty(globalThis,"crypto",{value:webcrypto,configurable:true});
import {createPrivacyAccess,openPrivacyAccess,sealPrivacyRecord,openPrivacyRecord,MAX_TIERS,validPrivacyCode,privateTaskAlias} from "./privacyAccess.js";
test("hierarchical credentials only decrypt authorised records; fixed-size indistinguishable slot payloads",async()=>{
 const codes=["pattern:0-1-2-4-7-8","123456789012"],vault=await createPrivacyAccess(codes);assert.equal(vault.slots.length,MAX_TIERS);assert.equal(new Set(vault.slots.map(s=>s.payload.cipher.length)).size,1);assert.ok(!JSON.stringify(vault).includes(codes[0]));const low=await openPrivacyAccess(vault,codes[0]),high=await openPrivacyAccess(vault,codes[1]);assert.equal(low.length,1);assert.equal(high.length,2);const a=await sealPrivacyRecord(high[0],"a","journal",{text:"low"}),b=await sealPrivacyRecord(high[1],"b","journal",{text:"high"});assert.equal((await openPrivacyRecord(low,a,"journal")).value.text,"low");assert.equal(await openPrivacyRecord(low,b,"journal"),null);assert.equal((await openPrivacyRecord(high,b,"journal")).value.text,"high");assert.equal(await openPrivacyRecord(high,{...b,id:"other"},"journal"),null);assert.ok(!Object.hasOwn(b,"rank"));await assert.rejects(()=>openPrivacyAccess(vault,"999999999999"));assert.equal(validPrivacyCode("pattern:0-1-1-2-3-4"),false);assert.equal(privateTaskAlias(b),null);
});

import {authenticatePrivacy,lockPrivacy,privacyLevels,savePrivateTask,TASK_KEY,PRIVACY_KEY} from "./privacyAccess.js";
test("lower-tier access cannot overwrite higher-tier activity, and a failed credential clears previous access",async()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const codes=["123456","654321"];storage.setItem(PRIVACY_KEY,JSON.stringify(await createPrivacyAccess(codes)));
 const draft={id:"private-a",day:"2026-12-30",start:"12:00",end:"12:30",title:"Original",visibility:"hidden"};
 try{await authenticatePrivacy(codes[1],storage);await savePrivateTask(2,draft,storage);const original=storage.getItem(TASK_KEY);await authenticatePrivacy(codes[0],storage);await assert.rejects(()=>savePrivateTask(1,{...draft,title:"Replacement"},storage),/Unlock this private activity/);assert.equal(storage.getItem(TASK_KEY),original);await assert.rejects(()=>authenticatePrivacy("999999",storage));assert.deepEqual(privacyLevels(),[]);}finally{lockPrivacy();}
});
