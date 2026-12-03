import test from "node:test";
import assert from "node:assert/strict";
import {runPrivateVaultExchange} from "./privateVaultDrive.js";
import {createVaultConfig,sealPrivatePhoto,openPrivatePhoto,unlockVault} from "./privateVault.js";
function device(config,records=[]){
  const map=new Map(records.map(r=>[r.id,r]));
  return {getVaultConfig:async()=>config,installVaultConfig:async c=>{assert.ok(!config);config=c},getVaultIds:async()=>[...map.keys()],getVaultRecord:async id=>map.get(id),storeVaultRecord:async r=>{assert.ok(!map.has(r.id));map.set(r.id,r)},map};
}
function drive(){
  const files=new Map();let seq=0,folder=false;
  const request=async(url,options)=>{
    if(url.includes("/generateIds?"))return {ids:["id"+ ++seq]};
    if(options?.method==="POST"&&url.includes("?fields=id")){folder=true;return {id:"private-folder"}}
    if(url.includes("?alt=media")){const id=url.split("/").at(-1).split("?")[0];if(!files.has(id))throw Error("Not found");return files.get(id).value}
    const q=new URL(url).searchParams.get("q");
    if(q.includes("'linked-folder'"))return {files:folder?[{id:"private-folder",name:"Encrypted Private Gallery v1"}]:[]};
    if(q.includes("'private-folder'"))return {files:[...files].map(([id,x])=>({id,name:x.name}))};
    throw Error("Unexpected request");
  };
  return {files,request,uploadNamed:async(name,parent,value,id)=>{assert.equal(parent,"private-folder");assert.ok(!JSON.stringify(value).includes("data:image"));files.set(id,{name,value})}};
}
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
test("private Drive exchange preserves a single shared vault and transfers only missing encrypted photos",async()=>{
  const {config,key}=await createVaultConfig("123456");
  const original="data:image/png;base64,iVBORw0KGgo=";
  const record=await sealPrivatePhoto(config,key,"person_a",original);
  const a=device(config,[record]),b=device(undefined),d=drive();
  const args={...d,account:"account",storage:storage(),verify:async()=>({permissionId:"account"}),linked:async()=>({folderId:"linked-folder"})};
  assert.deepEqual(await runPrivateVaultExchange({...args,repo:a}),{uploaded:1,downloaded:0,configured:true});
  assert.deepEqual(await runPrivateVaultExchange({...args,repo:b}),{uploaded:0,downloaded:1,configured:true});
  assert.equal(await openPrivatePhoto(await b.getVaultConfig(),await unlockVault(config,"123456"),b.map.get(record.id)),original);
  assert.deepEqual(await runPrivateVaultExchange({...args,repo:b}),{uploaded:0,downloaded:0,configured:true});
  const different=await createVaultConfig("654321");
  await assert.rejects(runPrivateVaultExchange({...args,repo:device(different.config)}),/Different private galleries/);
  assert.equal(d.files.size,2);
  await assert.rejects(runPrivateVaultExchange({...args,repo:a,verify:async()=>({permissionId:"other"})}),/Google account changed/);
});
