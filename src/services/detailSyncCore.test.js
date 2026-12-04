import test from "node:test";import assert from "node:assert/strict";
import {detailSnapshot,readDetailJournal,planDetails,applyDetailPatches} from "./detailSyncCore.js";
const ids=["a","b"],n=(notes,label="A")=>({id:"a",type:"friend",label,notes,img:"data:image/png;base64,AA",contactId:"private"});
const f=(id,changes)=>({id,value:{version:1,kind:"detail-edit",seedId:"s",changes}});
const c=(key,value,parents=[])=>({key,value,parents});
const seed=f("s1",[c("a:notes","old"),c("a:label","A")]);
const j=files=>readDetailJournal(files,"s",ids);
const base=detailSnapshot([n("old")]);
const plan=(files,nodes,joining=false)=>planDetails({nodes,ids,journal:j(files),baseline:base,joining});
test("first link proposes shared values and preserves other local fields",()=>{const p=plan([seed],[{...n("different"),email:"a@b.test"}],true);assert.equal(p.patches[0].value,"old");assert.equal(p.changes[0].key,"a:email");});
test("independent fields merge and photos remain local",()=>{const p=plan([seed,f("t",[c("a:notes","remote",["s1"])])],[n("old","New name")]);assert.equal(p.changes[0].key,"a:label");assert.equal(p.patches[0].key,"a:notes");const next=applyDetailPatches([n("old","New name")],p.patches)[0];assert.equal(next.notes,"remote");assert.equal(next.label,"New name");assert.ok(next.img);assert.equal(next.contactId,"private");});
test("same-field edits conflict instead of overwrite",()=>{assert.equal(plan([seed,f("t",[c("a:notes","remote",["s1"])])],[n("local")]).conflicts.length,1);assert.equal(j([seed,f("t",[c("a:notes","remote",["s1"])]),f("p",[c("a:notes","local",["s1"])])]).conflicts.length,1);});
test("empty string explicitly clears; absent key never uploads deletion",()=>{assert.equal(plan([seed],[n("")]).changes[0].value,"");assert.equal(plan([seed],[{id:"a",type:"friend",label:"A"}]).changes.length,0);});
test("reject missing predecessor and out-of-scope field",()=>{assert.throws(()=>j([seed,f("x",[c("a:notes","x",["missing"])])]));assert.throws(()=>j([f("x",[c("a:img","image")])]));});
test("new field with different local and shared values blocks without initial review",()=>{const p=plan([seed,f("x",[c("a:phone","123")])],[{...n("old"),phone:"456"}]);assert.equal(p.conflicts.length,1);});
test("unshared IDs and non-text fields excluded",()=>{assert.deepEqual(detailSnapshot([n("old"),{id:"b",type:"friend",label:"B"}],["a"]),base);});

test("confirmed home coordinates are syncable profile details and unlinking is explicit",()=>{
 const homeLocation=JSON.stringify({lat:53,lng:-2,placeId:"home"});
 const node={...n("old"),homeLocation};
 assert.equal(detailSnapshot([node])["a:homeLocation"],homeLocation);
 const journal=j([seed,f("home",[c("a:homeLocation",homeLocation)])]);
 const baseline={...base,"a:homeLocation":homeLocation};
 const p=planDetails({nodes:[{...node,homeLocation:""}],ids,journal,baseline});
 assert.deepEqual(p.changes.find(x=>x.key==="a:homeLocation"),{key:"a:homeLocation",value:"",parents:["home"]});
});

test("shared availability reason and type styles are synced on the me node",()=>{
 const value=JSON.stringify({types:{free:{color:"#123456",opacity:25}},reasons:[]}),me={id:"me",type:"me",availabilityAppearance:value};
 assert.equal(detailSnapshot([me])["me:availabilityAppearance"],value);
 assert.equal(applyDetailPatches([{id:"me",type:"me"}],[{key:"me:availabilityAppearance",value,previous:undefined}])[0].availabilityAppearance,value);
});
