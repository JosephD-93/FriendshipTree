import test from "node:test";
import assert from "node:assert/strict";
import {exchangeStack,getStackSyncStatus} from "./stackDriveSync.js";
const a="social:a",b="social:b",p=(row,col)=>({row,col}),nodes=[{id:"a"},{id:"b"}],initial={[a]:p(0,0),[b]:p(0,1)};
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};};
function remote(){
  let folder=false,counter=0,failAfterUpload=false,hide=null,identity="account";
  const files=new Map();
  const request=async(raw,options={})=>{
    const url=new URL(raw),path=url.pathname;
    if(path.endsWith("/about"))return {user:{permissionId:identity,emailAddress:"user@example.com"}};
    if(path.endsWith("/generateIds"))return {ids:["id"+(++counter)]};
    if(url.searchParams.get("alt")==="media"){const id=decodeURIComponent(path.split("/").pop());if(!files.has(id)||hide===id)throw Error("not found");return structuredClone(files.get(id));}
    if(url.searchParams.get("uploadType")==="multipart"){
      const parts=options.body.split("\r\n\r\n");
      const meta=JSON.parse(parts[1].split("\r\n--")[0]),value=JSON.parse(parts[2].split("\r\n--")[0]);
      if(files.has(meta.id))throw Error("already exists");
      files.set(meta.id,value);
      if(failAfterUpload){failAfterUpload=false;hide=meta.id;throw Error("connection lost");}
      return {id:meta.id};
    }
    if(options.method==="POST"){folder=true;return {id:"folder"};}
    const q=url.searchParams.get("q")||"";
    if(q.includes("name='FriendshipTree Stack Sync v1'"))return {files:folder?[{id:"folder",name:"FriendshipTree Stack Sync v1"}]:[]};
    if(q.includes("'folder' in parents"))return {files:[...files.keys()].filter(id=>id!==hide).map(id=>({id,name:"stack-change-"+id+".json"}))};
    throw Error("Unexpected request "+raw);
  };
  return {request,files,fail:()=>{failAfterUpload=true;},unhide:()=>{hide=null;},hide:id=>{hide=id;},switch:()=>{identity="other";}};
}
const client=(r,layout=initial)=>{
  let current=structuredClone(layout);const st=storage();
  return {st,get:()=>current,move:(key,value)=>{current={...current,[key]:value};},sync:(mode="sync",confirm=true)=>exchangeStack({request:r.request,account:"account",storage:st,mode,getCurrent:()=>current,getNodes:()=>nodes,apply:next=>{current=next;},confirmJoin:()=>confirm})};
};
test("seed, join and two-way exchange preserve separate edits",async()=>{const r=remote(),phone=client(r),tab=client(r,{[a]:p(3,0),[b]:p(3,1)});await phone.sync("seed");await tab.sync("join");assert.deepEqual(tab.get(),initial);phone.move(a,p(1,0));await phone.sync();tab.move(b,p(2,1));await tab.sync();assert.deepEqual(tab.get(),{[a]:p(1,0),[b]:p(2,1)});await phone.sync();assert.deepEqual(phone.get(),tab.get());assert.equal(r.files.size,3);});
test("failed upload is retried using the same reserved ID",async()=>{const r=remote(),phone=client(r);await phone.sync("seed");phone.move(a,p(2,0));r.fail();await assert.rejects(phone.sync());assert.equal(getStackSyncStatus(phone.st,"account").pending,true);r.unhide();await phone.sync();assert.equal(r.files.size,2);assert.equal(getStackSyncStatus(phone.st,"account").pending,false);});
test("cancel join does not change device or publish",async()=>{const r=remote(),phone=client(r),tab=client(r,{[a]:p(3,0),[b]:p(3,1)});await phone.sync("seed");assert.equal((await tab.sync("join",false)).cancelled,true);assert.equal(tab.get()[a].row,3);assert.equal(r.files.size,1);});
test("account mismatch and missing previously seen entry stop changes",async()=>{const r=remote(),phone=client(r);await phone.sync("seed");r.hide("id1");await assert.rejects(phone.sync(),/missing/);r.unhide();r.switch();await assert.rejects(phone.sync(),/account changed/);assert.deepEqual(phone.get(),initial);});
test("simultaneous offline changes to same position pause without overwriting",async()=>{const r=remote(),phone=client(r),tab=client(r);await phone.sync("seed");await tab.sync("join");phone.move(a,p(1,0));tab.move(a,p(2,0));await phone.sync();await assert.rejects(tab.sync(),/conflicting/);assert.equal(tab.get()[a].row,2);assert.equal(phone.get()[a].row,1);});
