import test from "node:test";import assert from "node:assert/strict";
import {exchangeGraph} from "./graphAddDrive.js";
import {makeSeed} from "./stackSyncCore.js";
const a={id:"a",type:"friend",label:"A",x:0,y:0,notes:"Phone note"},b={id:"b",type:"hub",label:"B",x:0,y:0},me={id:"me",label:"Me"},p={row:0,col:0};
const seed=makeSeed({"social:a":p},["a","me"],"phone");
function remote(){
  let counter=0;
  const files=new Map([["s",{name:"stack-change-s.json",value:seed}]]);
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
function client(r,nodes,links){
  const map=new Map([["friendshiptree_stack_sync_v1:account",JSON.stringify({folderId:"folder",seedId:"s",knownIds:["s"],baseline:{},pending:null})]]);
  const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  let current={nodes,links,positions:{},archived:[]};
  return {get:()=>current,remove:id=>{current={...current,nodes:current.nodes.filter(n=>n.id!==id),links:current.links.filter(l=>l.source!==id&&l.target!==id)};},exchange:(confirm=true)=>exchangeGraph({request:r.request,account:"account",storage,getCurrent:()=>current,confirm:()=>confirm,stage:async(plan,ledger)=>{current={...current,nodes:plan.nextNodes,links:plan.nextLinks,positions:plan.nextPositions};for(const [k,v] of Object.entries(ledger)){if(v===null)storage.removeItem(k);else storage.setItem(k,v);}}})};
}
test("two devices exchange missing records and links without repeat uploads",async()=>{const r=remote(),phone=client(r,[me,a],[{source:"me",target:"a"}]),tab=client(r,[me,b],[{source:"me",target:"b"}]);await phone.exchange();const t=await tab.exchange();assert.equal(t.received,1);assert.equal(t.sent,1);assert.deepEqual(tab.get().positions["social:a"],p);assert.equal(tab.get().nodes.find(n=>n.id==="a").notes,"Phone note");await phone.exchange();assert.ok(phone.get().nodes.some(n=>n.id==="b"));await tab.exchange();assert.equal(r.files.size,3);});
test("cancel prevents initial upload and local additions",async()=>{const r=remote(),phone=client(r,[me,a],[]);assert.equal((await phone.exchange(false)).cancelled,true);assert.equal(r.files.size,1);});
test("a previously received person removed locally is not resurrected",async()=>{const r=remote(),phone=client(r,[me,a],[]),tab=client(r,[me],[]);await phone.exchange();await tab.exchange();tab.remove("a");await tab.exchange();assert.equal(tab.get().nodes.length,1);});
