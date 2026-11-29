import test from "node:test";import assert from "node:assert/strict";
import {exchangeDetails,getDetailSyncStatus} from "./detailDriveSync.js";
import {makeSeed} from "./stackSyncCore.js";
const a={id:"a",type:"friend",label:"A",notes:"original"},me={id:"me",label:"Me"};
const seed=makeSeed({"social:a":{row:0,col:0}},["a","me"],"phone");
function remote(){
  let counter=0;const files=new Map([["s",{name:"stack-change-s.json",value:seed}]]);
  const request=async(raw,options={})=>{
    const url=new URL(raw),path=url.pathname;
    if(path.endsWith("/about"))return {user:{permissionId:"account",emailAddress:"example@example.com"}};
    if(path.endsWith("/generateIds"))return {ids:["id"+(++counter)]};
    if(url.searchParams.get("alt")==="media"){const f=files.get(path.split("/").pop());if(!f)throw Error("not found");return structuredClone(f.value);}
    if(url.searchParams.get("uploadType")==="multipart"){
      const parts=options.body.split("\r\n\r\n"),meta=JSON.parse(parts[1].split("\r\n--")[0]),value=JSON.parse(parts[2].split("\r\n--")[0]);
      if(files.has(meta.id))throw Error("already exists");files.set(meta.id,{name:meta.name,value});return {id:meta.id};
    }
    const q=url.searchParams.get("q")||"";
    if(q.includes("name='FriendshipTree Stack Sync v1'"))return {files:[{id:"folder",name:"FriendshipTree Stack Sync v1"}]};
    if(q.includes("'folder' in parents"))return {files:[...files].map(([id,f])=>({id,name:f.name}))};
    throw Error("Unexpected request "+raw);
  };return {request,files};
}
function client(r,node=a){
  const map=new Map([["friendshiptree_stack_sync_v1:account",JSON.stringify({folderId:"folder",seedId:"s",knownIds:["s"],baseline:{},pending:null})]]);
  const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  let current=[me,{...node}];
  return {storage,get:()=>current[1],edit:fields=>{current=[me,{...current[1],...fields}];},sync:(confirm=true,automatic=false)=>exchangeDetails({request:r.request,account:"account",storage,getNodes:()=>current,apply:next=>{current=next;},confirmInitial:()=>confirm,automatic})};
}
test("manual initial review, two-way distinct field edits, no duplicate upload",async()=>{const r=remote(),phone=client(r),tab=client(r,{...a,notes:"old tablet"});await phone.sync();await tab.sync();assert.equal(tab.get().notes,"original");phone.edit({notes:"phone note"});tab.edit({label:"Tablet name"});await phone.sync();await tab.sync(true,true);await phone.sync(true,true);assert.equal(phone.get().label,"Tablet name");assert.equal(tab.get().notes,"phone note");const count=r.files.size;await phone.sync();assert.equal(r.files.size,count);});
test("cancel initial review does not overwrite or upload",async()=>{const r=remote(),phone=client(r),tab=client(r,{...a,notes:"keep tablet"});await phone.sync();const count=r.files.size;assert.equal((await tab.sync(false)).cancelled,true);assert.equal(tab.get().notes,"keep tablet");assert.equal(r.files.size,count);assert.equal(getDetailSyncStatus(tab.storage,"account"),null);});
test("same field conflict preserves local values",async()=>{const r=remote(),phone=client(r),tab=client(r);await phone.sync();await tab.sync();phone.edit({notes:"phone"});tab.edit({notes:"tablet"});await phone.sync();await assert.rejects(tab.sync(),/Details conflict/);assert.equal(tab.get().notes,"tablet");assert.equal(phone.get().notes,"phone");});
test("automatic sync cannot perform first-link overwrite",async()=>{const r=remote(),phone=client(r);await assert.rejects(phone.sync(true,true),/initial details/);assert.equal(r.files.size,1);});
