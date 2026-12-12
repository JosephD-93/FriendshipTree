import test from "node:test";
import assert from "node:assert/strict";
import {readVersionedJson} from "./driveVersionCache.js";
import {scanLocal} from "./photoLibraryCore.js";
import {photoWriteTransaction,putPhotoRecord,deletePhotoRecord,clearPhotoStore} from "./photoDatabase.js";
import {runCombinedSync,completionLabel} from "./combinedSync.js";

function memoryStorage(){const values=new Map();return {getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};}
test("unchanged Drive references are not retrieved again; modified, missing and unversioned files are handled",async()=>{
  const storage=memoryStorage(),calls=[];
  const request=async url=>{const id=new URL(url).pathname.split("/").pop();calls.push(id);return {id,revision:calls.length};};
  const opts={storage,account:"account-a",folder:"folder-a",kind:"refs",request};
  const a={id:"a",name:"ref-a",version:"1"},b={id:"b",name:"ref-b",version:"1"};
  assert.equal((await readVersionedJson({...opts,files:[a,b]})).fetched,2);
  calls.length=0;
  assert.equal((await readVersionedJson({...opts,files:[a,b]})).reused,2);
  assert.deepEqual(calls,[]);
  const modified=await readVersionedJson({...opts,files:[{...a,version:"2"},{id:"c",name:"ref-c"}]});
  assert.deepEqual(calls,["a","c"]);
  assert.deepEqual(modified.entries.map(x=>x.id),["a","c"]);
  calls.length=0;
  assert.equal((await readVersionedJson({...opts,files:[{...a,version:"2"},{id:"c",name:"ref-c"}]})).reused,1);
  assert.deepEqual(calls,["c"]);
  calls.length=0;
  assert.equal((await readVersionedJson({...opts,account:"account-b",files:[a]})).fetched,1);
  assert.deepEqual(calls,["a"]);
  calls.length=0;
  await readVersionedJson({...opts,files:[{...a,version:"2"}],full:true});
  assert.deepEqual(calls,["a"]);
});
test("failed cloud read cannot advance cached versions",async()=>{
  const storage=memoryStorage(),f={id:"a",name:"a",version:"1"};
  const opts={storage,account:"a",folder:"b",kind:"c",files:[f],request:async()=>({valid:true})};
  await readVersionedJson(opts);
  await assert.rejects(readVersionedJson({...opts,files:[{...f,version:"2"}],request:async()=>{throw Error("network");}}));
  assert.equal((await readVersionedJson(opts)).reused,1);
});
function indexedDBMock(){
  const maps={photos:new Map([["a",{nodeId:"a",dataUrl:"data:image/png;base64,AAE="}],["b",{nodeId:"b",dataUrl:"data:image/png;base64,AAI="}]]),gallery:new Map(),syncPhotoIndex:new Map()};
  let reads=0;
  const encode=(store,key)=>store==="syncPhotoIndex"?JSON.stringify(key):key;
  const db={objectStoreNames:{contains:n=>n in maps},get reads(){return reads;},transaction(names){
    names=Array.isArray(names)?names:[names];
    let pending=0,completed=false;
    const finish=()=>{if(!pending&&!completed){completed=true;tx.oncomplete?.();}};
    const request=action=>{const r={};pending++;queueMicrotask(()=>{r.result=action();r.onsuccess?.();pending--;queueMicrotask(finish);});return r;};
    const tx={objectStoreNames:{contains:n=>names.includes(n)},objectStore(store){
      assert.ok(names.includes(store),store);
      return {getAllKeys:()=>request(()=>[...maps[store].keys()]),getAll:()=>request(()=>structuredClone([...maps[store].values()])),
        get:key=>request(()=>{if(store!=="syncPhotoIndex")reads++;return structuredClone(maps[store].get(encode(store,key)));}),
        put:record=>request(()=>maps[store].set(encode(store,store==="syncPhotoIndex"?[record.store,record.key]:store==="photos"?record.nodeId:record.key),structuredClone(record))),
        delete:key=>request(()=>maps[store].delete(encode(store,key))),clear:()=>request(()=>maps[store].clear())};
    }};
    return tx;
  }};
  return db;
}
const done=tx=>new Promise(resolve=>{tx.oncomplete=resolve;});
test("local index skips unchanged image bytes and invalidates exactly the edited record",async()=>{
  const db=indexedDBMock(),owners=new Set(["a","b"]);
  const scan=options=>scanLocal(db,owners,["photos"],()=>{},options);
  const first=await scan();assert.equal(first.hashed,2);assert.equal(first.reused,0);
  let reads=db.reads;
  const again=await scan();assert.equal(again.reused,2);assert.equal(again.hashed,0);assert.equal(db.reads,reads);
  let tx=photoWriteTransaction(db,"photos");putPhotoRecord(tx,"photos",{nodeId:"a",dataUrl:"data:image/png;base64,AAM="});await done(tx);
  const changed=await scan();assert.equal(changed.hashed,1);assert.equal(changed.reused,1);assert.notEqual([...first.refs.keys()][0],[...changed.refs.keys()][0]);
  tx=photoWriteTransaction(db,"photos");deletePhotoRecord(tx,"photos","b");await done(tx);
  const removed=await scan();assert.equal(removed.reused,1);assert.equal(removed.refs.size,1);
  const full=await scan({full:true});assert.equal(full.hashed,1);assert.equal(full.reused,0);
  tx=photoWriteTransaction(db,"photos");clearPhotoStore(tx,"photos");await done(tx);
  assert.equal((await scan()).refs.size,0);
});
test("completion clearly distinguishes no changes, transfers, deferred photos and failure",async()=>{
  const run=overrides=>runCombinedSync({syncData:async()=>({ok:true}),allowPhotos:async()=>true,syncPhotos:async()=>({ok:true}),...overrides});
  assert.equal(completionLabel(await run({})),"Up to date");
  assert.equal(completionLabel(await run({syncPhotos:async()=>({ok:true,uploaded:2})})),"Sync complete");
  assert.match(completionLabel(await run({allowPhotos:async()=>false})),/photos waiting/);
  assert.match(completionLabel(await run({syncPhotos:async()=>({ok:true,issues:1})})),/attention/);
  assert.equal(completionLabel(await run({syncPhotos:async()=>({ok:false})})),"Sync incomplete");
});

import {createDriveRecordIndex,metadataStamp,receiptMatches} from "./driveRecordIndex.js";
test("record feed initializes with a cursor before listing, then requests changes only",async()=>{const storage=memoryStorage(),calls=[];let token=0;const file=(id,version="1",parents=["folder"])=>({id,name:"records-v1-tasks-"+id+".json",version,parents});let pending=[];const request=async url=>{const u=new URL(url);calls.push(u.pathname);if(u.pathname.endsWith("startPageToken"))return {startPageToken:"start"};if(u.pathname.endsWith("/files"))return {files:[file("a")]};if(u.pathname.endsWith("/changes")){const changes=pending;pending=[];return {changes,newStartPageToken:"t"+(++token)};}throw Error("unexpected")};const opts={request,storage,account:"account",folder:"folder",seed:"seed",now:()=>1000};let index=createDriveRecordIndex(opts);assert.deepEqual((await index.read()).files.map(f=>f.id),["a"]);assert.deepEqual(calls,["/drive/v3/changes/startPageToken","/drive/v3/files","/drive/v3/changes"]);calls.length=0;pending=[{fileId:"a",file:file("a","2")},{fileId:"b",file:file("b")},{fileId:"unrelated",file:file("unrelated","1",["other"])}];index=createDriveRecordIndex(opts);const changed=await index.read();assert.deepEqual(calls,["/drive/v3/changes"]);assert.deepEqual(changed.files.map(f=>[f.id,f.version]),[["a","2"],["b","1"]]);pending=[{fileId:"a",removed:true},{fileId:"b",file:file("b","2",["elsewhere"])}];assert.deepEqual((await index.read()).files,[]);});
test("invalid cursor falls back to fresh listing, not stale metadata",async()=>{const storage=memoryStorage();let fail=false;const request=async url=>{const u=new URL(url);if(u.pathname.endsWith("startPageToken")){if(fail)throw Error("unsupported");return {startPageToken:"start"};}if(u.pathname.endsWith("/files"))return {files:[{id:fail?"new":"old",name:"records-v1-tasks-file.json",version:"1"}]};if(fail)throw Error("expired");return {changes:[],newStartPageToken:"next"};};const index=createDriveRecordIndex({request,storage,account:"a",folder:"f",seed:"s",now:()=>1000});assert.equal((await index.read()).files[0].id,"old");fail=true;const r=await index.read();assert.equal(r.mode,"full");assert.equal(r.files[0].id,"new");});
test("dirty marker shortcut requires identical local text, cloud versions, head and seed",()=>{const metadata=metadataStamp([{id:"a",name:"a",version:"1"}]),match={head:"h",stamp:"[]",metadata,seed:"s"};assert.ok(receiptMatches(match,match));for(const [k,v] of [["stamp","[1]"],["head","other"],["metadata",null],["seed","other"]])assert.equal(receiptMatches(match,{...match,[k]:v}),false);assert.equal(metadataStamp([{id:"a",name:"a"}]),null);});

import {makeReplayCheckpoint,checkpointTail,readCheckpointedJournal,loadReplayCheckpoint,saveReplayCheckpoint} from "./recordReplayCheckpoint.js";
import {makeRecordPacket,planCollection,decodeCollection} from "./recordExchangeCore.js";
const checkpointFile=(id,version="1")=>({id,name:"records-v1-tasks-"+id+".json",version});
const snapshot=(records,parent=null)=>({version:1,kind:"record-collection",seedId:"seed",collection:"tasks",parent,records});
const packet=(parent,before,after)=>makeRecordPacket({seedId:"seed",collection:"tasks",parent,before,after});
test("materialized checkpoint resumes a long history using only newly appended revisions",async()=>{
 const records=[{id:"x",text:"old"}],files=Array.from({length:300},(_,i)=>checkpointFile("r"+i)),head="r299",next=[{id:"x",text:"new"},{id:"y",text:"added"}],delta=packet(head,records,next);
 const checkpoint=makeReplayCheckpoint({seed:"seed",collection:"tasks",head,records,files});
 const storage=memoryStorage();await saveReplayCheckpoint(storage,"account","folder","tasks",checkpoint);assert.equal(await loadReplayCheckpoint(storage,"other","folder","tasks"),null);
 const current=[...files,checkpointFile("r300")],calls=[];
 const {journal,covered}=await readCheckpointedJournal({checkpoint:await loadReplayCheckpoint(storage,"account","folder","tasks"),seed:"seed",collection:"tasks",baseHead:head,files:current,fetchEntries:async subset=>{calls.push(...subset.map(f=>f.id));return [{id:"r300",value:delta}];}});
 assert.equal(covered,300);assert.deepEqual(calls,["r300"]);assert.deepEqual(journal.records,next);assert.deepEqual(journal.recordsAt(head),records);
 const plan=planCollection({local:[...records,{id:"z",text:"local"}],journal,baseHead:head,collection:"tasks"});assert.equal(plan.ok,true);assert.deepEqual(plan.records.map(r=>r.id),["x","y","z"]);
 const unchanged=await readCheckpointedJournal({checkpoint,seed:"seed",collection:"tasks",baseHead:head,files,fetchEntries:async()=>{throw Error("No download should occur")}});assert.equal(unchanged.covered,300);assert.deepEqual(unchanged.journal.records,records);
});
test("checkpoint invalidates on removal, modification, move, missing version, pending upload or different base",()=>{
 const files=[checkpointFile("a"),checkpointFile("b")],checkpoint=makeReplayCheckpoint({seed:"seed",collection:"tasks",head:"b",records:[],files}),opts={seed:"seed",collection:"tasks",baseHead:"b",files};
 assert.equal(checkpointTail(checkpoint,opts).files.length,0);
 for(const patch of [{files:[files[1]]},{files:[checkpointFile("a","2"),files[1]]},{files:[{...files[0],name:"renamed"},files[1]]},{files:[{...files[0],version:null},files[1]]},{baseHead:"a"},{seed:"other"},{pending:{id:"p"}}])assert.equal(checkpointTail(checkpoint,{...opts,...patch}),null);
});
test("checkpoint cannot conceal old-ancestor branches or new roots; fallback reads complete history",async()=>{
 const records=[{id:"x",text:"old"}],files=[checkpointFile("a"),checkpointFile("b")],checkpoint=makeReplayCheckpoint({seed:"seed",collection:"tasks",head:"b",records,files}),opts={checkpoint,seed:"seed",collection:"tasks",baseHead:"b",files:[...files,checkpointFile("c")]};
 await assert.rejects(readCheckpointedJournal({...opts,fetchEntries:async()=>[{id:"c",value:packet("a",records,[])}]}),/Missing collection predecessor/);
 await assert.rejects(readCheckpointedJournal({...opts,fetchEntries:async()=>[{id:"c",value:snapshot([])}]}),/Concurrent/);
 const full=[{id:"a",value:snapshot([])},{id:"b",value:packet("a",[],records)}];let requested=[];const r=await readCheckpointedJournal({...opts,files,baseHead:"a",fetchEntries:async subset=>{requested=subset;return full;}});assert.equal(r.covered,0);assert.deepEqual(requested,files);assert.deepEqual(r.journal.records,records);assert.deepEqual(r.journal.records,decodeCollection(full,"seed","tasks").records);
});

import {acknowledgeRecordHeads,mergeAcknowledgedHeads,validateDeviceAcknowledgement} from "./recordDeviceAcknowledgement.js";
test("device acknowledgement updates one ledger and does nothing when heads are unchanged",async()=>{const storage=memoryStorage(),calls=[],files=new Map();const uuid=()=>"12345678-1234-1234-1234-123456789abc";let creates=0;const request=async(url,opt={})=>{const u=new URL(url),id=u.pathname.split("/").at(-1);calls.push([u.pathname,opt.method||"GET"]);if(u.pathname.endsWith("generateIds"))return {ids:["file"+(++creates)]};if(opt.method==="POST"){const parts=opt.body.split("\r\n");const meta=JSON.parse(parts[3]),value=JSON.parse(parts[7]);files.set(meta.id,{meta,value});return {id:meta.id};}const f=files.get(id);if(!f)throw Error("not found");if(opt.method==="PATCH"){f.value=JSON.parse(opt.body);return {id};}return u.searchParams.get("alt")==="media"?f.value:f.meta;};const opts={request,storage,account:"a",folder:"folder",seed:"seed",uuid};assert.equal((await acknowledgeRecordHeads({...opts,completed:{tasks:"r1"}})).changed,true);assert.equal(files.size,1);calls.length=0;assert.equal((await acknowledgeRecordHeads({...opts,completed:{tasks:"r1"}})).changed,false);assert.equal(calls.length,0);await acknowledgeRecordHeads({...opts,completed:{mood:"r2"}});assert.equal(files.size,1);assert.deepEqual(files.get("file1").value.heads,{tasks:"r1",mood:"r2"});assert.equal(creates,1);});
test("acknowledgements validate collection IDs and retain previous heads",()=>{assert.deepEqual(mergeAcknowledgedHeads({tasks:"a"},{mood:"b"}),{tasks:"a",mood:"b"});assert.throws(()=>mergeAcknowledgedHeads({},{"ft_gcal_token":"x"}));assert.throws(()=>validateDeviceAcknowledgement({version:1},{seed:"s",device:"bad"}));});

test("fresh post-upload listing bypasses a delayed change feed and invalidates its old cursor",async()=>{
 const storage=memoryStorage(),calls=[];
 const file=id=>({id,name:"records-v1-googleHistory-"+id+".json",version:"1"});
 let visible=[file("a")];
 const request=async url=>{const p=new URL(url).pathname;calls.push(p);if(p.endsWith("startPageToken"))return {startPageToken:"start"};if(p.endsWith("/files"))return {files:visible};if(p.endsWith("/changes"))return {changes:[],newStartPageToken:"next"};throw Error("unexpected request");};
 const opts={request,storage,account:"account",folder:"folder",seed:"seed",now:()=>1000},index=createDriveRecordIndex(opts);
 assert.deepEqual((await index.read()).files.map(f=>f.id),["a"]);
 visible=[file("a"),file("new")];
 assert.deepEqual((await index.read()).files.map(f=>f.id),["a"]);
 calls.length=0;
 assert.deepEqual((await index.read({fresh:true})).files.map(f=>f.id),["a","new"]);
 assert.deepEqual(calls,["/drive/v3/files"]);
 calls.length=0;
 assert.deepEqual((await createDriveRecordIndex(opts).read()).files.map(f=>f.id),["a","new"]);
 assert.equal(calls[0],"/drive/v3/changes/startPageToken");
});

import {startProgress,advanceProgress,finishProgress,classifyStage,retryGroups} from "./syncProgressModel.js";
test("sync timing accumulates repeated phases and keeps category time",()=>{
 let p=startProgress(["health","photos"],1000);
 p=advanceProgress(p,{phase:"local",group:"health",now:2000});
 p=advanceProgress(p,{phase:"local",group:"health",now:2500});
 p=advanceProgress(p,{phase:"cloud",group:"health",now:4000});
 p=advanceProgress(p,{phase:"photoCloud",group:"photos",now:6000});
 p=advanceProgress(p,{phase:"photoUpload",group:"photos",now:7000});
 p=finishProgress(p,9000);
 assert.deepEqual(p.groupTimes,{health:4000,photos:3000});
 assert.deepEqual(p.phaseTimes,{prepare:1000,local:2000,cloud:2000,photoCloud:1000,photoUpload:2000});
 assert.equal(classifyStage("Checking cloud index 2/5","photos"),"photoCloud");
 assert.equal(classifyStage("Confirming device acknowledgements","health"),"ack");
 assert.deepEqual(retryGroups(["health","photos","planner"],["photos","planner"],{issues:2}),["health","photos"]);
});
test("acknowledgement errors keep their category eligible for retry and photo diagnostics persist",async()=>{
 const done=[];
 const result=await runCombinedSync({selected:["health","photos"],syncRecords:async()=>({ok:true,sent:1,acknowledgement:{error:"not saved"}}),allowPhotos:async()=>true,syncPhotos:async()=>({ok:true,issues:1,issueDetails:[{store:"photos",key:"p",message:"unreadable"}]}),onDone:id=>done.push(id)});
 assert.equal(result.ok,false);assert.deepEqual(done,["photos"]);assert.equal(result.issueDetails[0].key,"p");
 assert.deepEqual(retryGroups(["health","photos"],done,result),["health","photos"]);
});

import {acquireSyncTicket,liveSyncTickets,coordinatedRequest} from "./cloudSyncSession.js";
function ticketHarness(){
 let clock=Date.parse("2026-12-12T08:00:00Z"),seq=0,uuids=0;
 const files=new Map(),calls=[];
 const now=()=>clock,uuid=()=>"ticket-"+(++uuids);
 const request=async(url,opt={})=>{
  const u=new URL(url),method=opt.method||"GET",id=u.pathname.split("/").at(-1);calls.push({method,id});
  if(id==="generateIds")return {ids:["id-"+(++seq)]};
  if(id==="files"&&method==="POST"){const value=JSON.parse(opt.body);if(files.has(value.id))throw Error("Duplicate ID");const createdTime=new Date(clock).toISOString();const f={...value,createdTime,modifiedTime:createdTime,trashed:false};files.set(f.id,f);return structuredClone(f);}
  if(id==="files"){return {files:[...files.values()].filter(f=>!f.trashed).map(f=>structuredClone(f))};}
  const f=files.get(id);if(!f)throw Error("Not found");
  if(method==="PATCH"){Object.assign(f,JSON.parse(opt.body));return structuredClone(f);}
  return structuredClone(f);
 };
 const opts={request,folder:"folder",seed:"seed",now,uuid,sleep:async ms=>{clock+=ms;},settle:10,maxWait:100,ttl:10000,heartbeat:1000,guardInterval:0};
 return {files,calls,opts,advance:ms=>{clock+=ms;}};
}
test("simultaneous sync queues a second installation and only trashes its own ticket",async()=>{
 const h=ticketHarness(),a=await acquireSyncTicket(h.opts);
 await assert.rejects(acquireSyncTicket({...h.opts,automatic:true}),/Another device is synchronising/);
 assert.equal(h.files.get(a.id).trashed,false);
 let waited=0;
 const second=await acquireSyncTicket({...h.opts,maxWait:10000,progress:()=>waited++,sleep:async ms=>{await a.release();h.advance(ms);}});
 assert.ok(waited>0);assert.notEqual(second.id,a.id);assert.equal(h.files.get(a.id).trashed,true);
 await second.guard({force:true});await second.release();
 assert.equal(h.files.get(second.id).trashed,true);
});
test("expired ownership stops writes and a new installation can continue without deleting an abandoned ticket",async()=>{
 const h=ticketHarness(),a=await acquireSyncTicket(h.opts);
 h.advance(11000);
 const second=await acquireSyncTicket(h.opts);
 assert.equal(h.files.get(a.id).trashed,false);
 await assert.rejects(a.guard({force:true}),/expired/);
 let wrote=false;const req=coordinatedRequest(async()=>{wrote=true;},{guard:force=>a.guard({force})});
 await assert.rejects(req("url",{method:"POST"}),/expired/);assert.equal(wrote,false);
 await second.release();await a.release();
});
test("live ticket ordering is deterministic and scoped to the linked seed",()=>{
 const f=(id,createdTime,modifiedTime,seed="s")=>({id,name:"ft-sync-session-v1-"+id,parents:["f"],appProperties:{kind:"sync-session-v1",seed,ticket:id},createdTime,modifiedTime});
 const at="2026-12-12T08:00:00Z",old="2026-12-12T07:00:00Z";
 assert.deepEqual(liveSyncTickets([f("b",at,at),f("a",at,at),f("expired",old,old),f("other",at,at,"other")],{folder:"f",seed:"s",now:Date.parse(at)+1000}).map(x=>x.id),["a","b"]);
});

import {normalizeRepairData,verifiedRepairCandidate,retainUnreadablePhoto} from "./photoRecovery.js";
import {markSyncHint,readSyncHints,acknowledgeSyncHints,describeSyncHint} from "./syncMutationJournal.js";
test("repair accepts a recognisable signature with whitespace or missing base64 padding, not arbitrary bytes",async()=>{
 const jpeg=btoa(String.fromCharCode(255,216,255,224,1,2,3));
 const broken="data:image/png;base64, "+jpeg.replace(/=+$/,"")+"\n";
 assert.equal(normalizeRepairData(broken),"data:image/jpeg;base64,"+jpeg);
 const candidate=await verifiedRepairCandidate({nodeId:"a",dataUrl:broken},{decode:async()=>true});
 assert.equal(candidate.fp.mime,"image/jpeg");
 await assert.rejects(verifiedRepairCandidate({dataUrl:broken},{decode:async()=>{throw Error("decode failed")}}),/decode failed/);
 assert.throws(()=>normalizeRepairData("data:image/jpeg;base64,invalid!!!!"));
});
test("unreadable records are cached; explicit retention is visible and mutation invalidates it",async()=>{
 const db=indexedDBMock(),owners=new Set(["a","b"]),original={nodeId:"a",dataUrl:"data:image/jpeg;base64,invalid!"};
 let tx=photoWriteTransaction(db,"photos");putPhotoRecord(tx,"photos",original);await done(tx);
 const scan=options=>scanLocal(db,owners,["photos"],()=>{},options);
 let result=await scan();assert.equal(result.issues.length,1);
 const reads=db.reads;result=await scan();assert.equal(result.issues.length,1);assert.equal(db.reads,reads);
 await retainUnreadablePhoto(db,"photos","a",original);
 result=await scan();assert.equal(result.issues.length,0);assert.equal(result.retained.length,1);
 tx=photoWriteTransaction(db,"photos");putPhotoRecord(tx,"photos",{nodeId:"a",dataUrl:"data:image/png;base64,AAE="});await done(tx);
 result=await scan();assert.equal(result.retained.length,0);assert.equal(result.issues.length,0);
});
test("two devices independently edit task description and completion; either exchange order converges",()=>{
 const base=[{id:"t",text:"Old",notes:"",done:false,awards:{}}],left=[{...base[0],text:"New"}],right=[{...base[0],done:true,completedDay:"2026-12-12",awards:{completion:20}}];
 const expected=[{...right[0],text:"New"}];
 for(const [local,remote] of [[left,right],[right,left]]){
  const journal=decodeCollection([{id:"base",value:snapshot(base)},{id:"next",value:packet("base",base,remote)}],"seed","tasks");
  const result=planCollection({local,journal,baseHead:"base",collection:"tasks"});
  assert.equal(result.ok,true);assert.deepEqual(result.records,expected);
 }
 const journal=decodeCollection([{id:"base",value:snapshot(base)},{id:"next",value:packet("base",base,[{...base[0],text:"Other"}])}],"seed","tasks");
 assert.equal(planCollection({local:left,journal,baseHead:"base",collection:"tasks"}).ok,false);
 assert.equal(planCollection({local:[],journal,baseHead:"base",collection:"tasks"}).ok,false);
});
test("persistent sync hints survive backup acknowledgements and preserve changes made during exchange",()=>{
 const storage=memoryStorage();
 markSyncHint("ft_cal_events","[]","[1]",storage);
 const before=readSyncHints(storage);assert.ok(before.ft_cal_events);
 markSyncHint("ft_cal_events","[1]","[2]",storage);
 acknowledgeSyncHints(before,["ft_cal_events"],storage);assert.notEqual(readSyncHints(storage).ft_cal_events,before.ft_cal_events);
 acknowledgeSyncHints(readSyncHints(storage),["ft_cal_events"],storage);assert.deepEqual(readSyncHints(storage),{});
});

test("persistent record queue coalesces edits, explicit deletion and recreation across reads",()=>{
 const storage=memoryStorage(),key="ft_planner_tasks",a=[{id:"a",text:"old"},{id:"b"}],b=[{id:"a",text:"new"},{id:"c"}],c=[{id:"a",text:"newer"},{id:"b"}];
 const write=(x,y)=>markSyncHint(key,JSON.stringify(x),JSON.stringify(y),storage);
 write(a,b);
 const first=readSyncHints(storage);
 assert.deepEqual(new Map(first[key].records),new Map([["b","remove"],["a","upsert"],["c","upsert"]]));
 write(b,c);
 const second=readSyncHints(storage);
 assert.deepEqual(new Map(second[key].records),new Map([["b","upsert"],["a","upsert"],["c","remove"]]));
 assert.deepEqual(describeSyncHint(second[key]),{fullScan:false,count:3,order:false});
 acknowledgeSyncHints(first,[key],storage);
 assert.deepEqual(readSyncHints(storage),second);
 acknowledgeSyncHints(second,[key],storage);
 assert.deepEqual(readSyncHints(storage),{});
});
test("queue retains order changes and independent collection acknowledgements",()=>{
 const storage=memoryStorage(),key="ft_cal_events",other="ft_planner_notes";
 markSyncHint(key,'[{"id":"a"},{"id":"b"}]','[{"id":"b"},{"id":"a"}]',storage);
 markSyncHint(other,'{"day":"old"}','{"day":"new"}',storage);
 const snapshot=readSyncHints(storage);
 assert.deepEqual(describeSyncHint(snapshot[key]),{fullScan:false,count:0,order:true});
 assert.deepEqual(snapshot[other].records,[["day","upsert"]]);
 acknowledgeSyncHints(snapshot,[key],storage);
 assert.deepEqual(readSyncHints(storage),{[other]:snapshot[other]});
});
test("queue falls back on overflow, invalid records, legacy hints and complex provider data",()=>{
 const storage=memoryStorage(),key="ft_planner_tasks";
 const many=JSON.stringify(Array.from({length:129},(_,i)=>({id:String(i)})));
 markSyncHint(key,"[]",many,storage);
 assert.equal(describeSyncHint(readSyncHints(storage)[key]).fullScan,true);
 markSyncHint(key,many,"[]",storage);
 assert.equal(readSyncHints(storage)[key].fullScan,true);
 acknowledgeSyncHints(readSyncHints(storage),[key],storage);
 markSyncHint(key,"[]",'[{"id":"x"},{"id":"x"}]',storage);
 assert.equal(readSyncHints(storage)[key].fullScan,true);
 const legacy=memoryStorage();legacy.setItem("friendshiptree_sync_mutation_hints_v1",JSON.stringify({[key]:"legacy"}));
 markSyncHint(key,"[]",'[{"id":"a"}]',legacy);
 assert.equal(readSyncHints(legacy)[key].fullScan,true);
 markSyncHint("ft_health_data","{}",'{"steps":3}',storage);
 assert.equal(readSyncHints(storage).ft_health_data.fullScan,true);
 markSyncHint("ft_gcal_token","old","new",storage);
 assert.equal(readSyncHints(storage).ft_gcal_token,undefined);
});

test("enabled reconciliation falls back to full history for a branch from a hidden ancestor",async()=>{
 const base=[{id:"a",text:"A"},{id:"b",text:"B"}],left=[{id:"a",text:"Phone"},base[1]],right=[base[0],{id:"b",text:"Tablet"}];
 const entries=[{id:"root",value:snapshot(base)},{id:"left",value:packet("root",base,left)},{id:"right",value:packet("root",base,right)}];
 const files=entries.map(e=>checkpointFile(e.id)),checkpoint=makeReplayCheckpoint({seed:"seed",collection:"tasks",head:"left",records:left,files:files.slice(0,2)}),requests=[];
 const result=await readCheckpointedJournal({checkpoint,seed:"seed",collection:"tasks",baseHead:"left",files,allowConcurrent:true,fetchEntries:async subset=>{requests.push(subset.map(f=>f.id));return entries.filter(e=>subset.some(f=>f.id===e.id));}});
 assert.deepEqual(requests,[["right"],["root","left","right"]]);assert.equal(result.covered,0);
 assert.deepEqual(result.journal.records,[left[0],right[1]]);assert.deepEqual(result.journal.merge.parents,["left","right"]);
});

test("automatic contender does not create a waiting ticket",async()=>{
 const h=ticketHarness(),a=await acquireSyncTicket(h.opts),before=h.files.size;
 await assert.rejects(acquireSyncTicket({...h.opts,automatic:true}),/Another device is synchronising/);
 assert.equal(h.files.size,before);await a.release();
});
test("ticket cleanup still releases ownership after foreground work is cancelled",async()=>{
 const h=ticketHarness();let cancelled=false;
 const a=await acquireSyncTicket({...h.opts,request:async(...args)=>{if(cancelled)throw Error("Local activity changed");return h.opts.request(...args);},cleanupRequest:h.opts.request});
 cancelled=true;await a.release();assert.equal(h.files.get(a.id).trashed,true);
 const b=await acquireSyncTicket(h.opts);await b.release();
});
test("uncertain ticket creation is recovered and released even if work is cancelled",async()=>{
 const h=ticketHarness();let cancelled=false;
 await assert.rejects(acquireSyncTicket({...h.opts,request:async(url,options)=>{if(cancelled)throw Error("Local activity changed");const result=await h.opts.request(url,options);if(options?.method==="POST"){cancelled=true;throw Error("Local activity changed");}return result;},cleanupRequest:h.opts.request}),/Local activity changed/);
 assert.equal([...h.files.values()].filter(f=>!f.trashed).length,0);
});

import {confirmUnchangedReceipts} from "./driveRecordIndex.js";
test("batched receipt verification only acknowledges unchanged local stamps and Drive file versions",async()=>{
 const f=(collection,id,version="1")=>({id,name:"records-v1-"+collection+"-"+id+".json",version});
 const original=[f("tasks","a"),f("events","b"),f("notes","c"),f("templates","d")];
 const checks=["tasks","events","notes","templates"].map(collection=>({collection,head:null,stamp:"old",metadata:metadataStamp(original.filter(f=>f.name.startsWith("records-v1-"+collection+"-")))}));
 const latest=[f("tasks","a"),f("events","b","2"),f("notes","c"),f("templates","d"),f("templates","e")];
 const prepared=[];
 const result=await confirmUnchangedReceipts({checks,files:latest,prepare:async c=>prepared.push(c),getStamp:c=>c==="notes"?"new":"old"});
 assert.deepEqual(result.verified.map(c=>c.collection),["tasks"]);assert.deepEqual(result.retry,["events","notes","templates"]);
 assert.deepEqual(prepared,["tasks","notes"]);
});
test("queue timing stops when the device acquires sync access",()=>{
 let p=startProgress(["planner"],1000);
 p=advanceProgress(p,{phase:classifyStage("Waiting for other device to finish synchronising…"),now:2000});
 p=advanceProgress(p,{phase:classifyStage("Sync access acquired; preparing synchronisation…"),now:62000});
 p=advanceProgress(p,{phase:"local",group:"planner",now:64000});
 p=finishProgress(p,70000);assert.equal(p.phaseTimes.queue,60000);assert.equal(p.groupTimes.planner,6000);
});
