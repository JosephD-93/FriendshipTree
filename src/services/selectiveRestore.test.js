import test from "node:test";
import assert from "node:assert/strict";
import {planRecordRestore,readLocalPhotos,listLocalRestorePackages} from "./selectiveRestore.js";
import {applyPendingRestore} from "./restoreJournal.js";
const nodes=[{id:"me"},{id:"a",type:"friend"}],links=[{source:"me",target:"a"}];
const base={format:"FriendshipTreeBackupPackage",version:5,nodes,links,dimensions:{},localStorageData:{ft_cal_events:'[{"id":"event"}]',ft_planner_notes:'{}',ft_pin:"secret",ft_gcal_token:"secret",ft_settings:'{"theme":{"darkMode":true},"apiKey":"secret"}'},photoFiles:[],galleryFiles:[],counts:{profilePhotos:0,galleryPhotos:0}};
const storage=values=>({getItem:k=>values[k]??null});
const local=storage({ft_nodes:JSON.stringify([{id:"me"}]),ft_cal_events:"[]",ft_settings:'{"theme":{"darkMode":false}}'});
test("selective restore includes only requested collections",()=>{const plan=planRecordRestore(base,["calendar"],local);assert.deepEqual(Object.keys(plan.values),["ft_cal_events","ft_planner_notes"]);assert.ok(!JSON.stringify(plan.values).includes("secret"));});
test("appearance retains local unrelated settings and excludes unknown backup fields",()=>{const p=planRecordRestore(base,["appearance"],local);assert.deepEqual(JSON.parse(p.values.ft_settings),{theme:{darkMode:true}});});
test("graph restore uses canonical records and strips inline photo bytes",()=>{const m={...base,nodes:[nodes[0],{...nodes[1],img:"data:image/jpeg;base64,YWJj",photos:[{}]}]};const p=planRecordRestore(m,["graph"],local);assert.deepEqual(JSON.parse(p.values.ft_nodes),nodes);assert.deepEqual(JSON.parse(p.values.ft_links),links);});
test("graph cannot drop existing local nodes",()=>assert.throws(()=>planRecordRestore(base,["graph"],storage({ft_nodes:'[{"id":"me"},{"id":"tablet-only"}]'})),/missing 1/));
test("graph rejects dangling connections",()=>assert.throws(()=>planRecordRestore({...base,links:[{source:"a",target:"missing"}]},["graph"],local),/missing person/));
test("malformed selected collection is rejected",()=>assert.throws(()=>planRecordRestore({...base,localStorageData:{ft_cal_events:"{}"}},["calendar"],local),/Invalid saved structure/));
test("missing values do not clear device collections",()=>{const p=planRecordRestore(base,["health"],local);assert.deepEqual(p.values,{});assert.ok(p.missing.length>0);});
test("local listing excludes unsafe path components",async()=>{const r=await listLocalRestorePackages({readdir:async({path})=>({files:path.endsWith("Downloads")?[{name:"valid",type:"directory"},{name:"..",type:"directory"},{name:"other",type:"file"}]:[]})});assert.deepEqual(r.map(x=>x.name),["valid"]);});
test("empty photo selection does not read filesystem",async()=>assert.deepEqual(await readLocalPhotos({}, "test",base,["me"]),[]));
test("normal startup does not open a journal when no marker exists",async()=>assert.equal(await applyPendingRestore(storage({}),null),null));
test("photo listing mismatch blocks restoration before reading data",async()=>{const m={...base,photoFiles:["photos/profile-00001-a.json"],counts:{profilePhotos:1,galleryPhotos:0}};await assert.rejects(readLocalPhotos({readdir:async()=>({files:[]})},"test",m,["me","a"]),/missing or duplicated/);});


test("restore listing includes the custom backup folder without duplicating default folders",async()=>{
  const calls=[];
  const fs={readdir:async({path})=>{calls.push(path);return {files:path==="My backups"?[{name:"snapshot",type:"directory"}]:[]}},readFile:async()=>({data:JSON.stringify(base)})};
  assert.deepEqual((await listLocalRestorePackages(fs,"My backups")).map(x=>x.path),["My backups/snapshot"]);
  assert.equal(calls.filter(p=>p==="My backups").length,1);
  calls.length=0;
  await listLocalRestorePackages(fs,"../unsafe");
  assert.ok(!calls.includes("../unsafe"));
});
test("original profile photo slots can be restored for an existing person",async()=>{
  const record={nodeId:"a_orig",dataUrl:"data:image/png;base64,AAE="};
  const name="profile-00001-a_orig.json";
  const m={...base,photoFiles:["photos/"+name],counts:{profilePhotos:1,galleryPhotos:0}};
  const result=await readLocalPhotos({readdir:async()=>({files:[name]}),readFile:async()=>({data:JSON.stringify(record)})},"test",m,["me","a"]);
  assert.equal(result[0].key,"a_orig");
  assert.deepEqual(result[0].record,record);
});

import {sampleTemplates} from "../design/schoolDayModel.js";
test("calendar recovery includes reusable school templates and rejects malformed templates",()=>{
 const rows=JSON.stringify(sampleTemplates());const key="ft_school_day_templates_v1";
 assert.equal(planRecordRestore({...base,localStorageData:{[key]:rows}},["calendar"],local).values[key],rows);
 assert.throws(()=>planRecordRestore({...base,localStorageData:{[key]:'[{"id":"broken"}]'}},["calendar"],local));
});

test("device catalogue reads lightweight indexes, never loads graph, sections or photos during discovery",async()=>{
 const name="friendshiptree-auto-2026-12-11T20-42-00-000Z",root="FriendshipTree Backups",reads=[];
 const fs={readdir:async({path})=>({files:path===root?[{name,type:"directory"}]:path===root+"/"+name?[{name:"manifest.json"},{name:"backup.incremental.json"}]:[]}),readFile:async({path})=>{reads.push(path);if(!path.endsWith("backup.incremental.json"))throw Error("heavy read");return {data:JSON.stringify({version:2,items:[{name:"photo"}],sections:[{}],manifestSize:100,sourceDevice:"Pixel 10"})};}};
 const rows=await listLocalRestorePackages(fs);assert.equal(rows.length,1);assert.equal(rows[0].exportedAt,"2026-12-11T20:42:00.000Z");assert.equal(rows[0].photoCount,1);assert.equal(rows[0].sourceDevice,"Pixel 10");assert.equal(reads.length,1);assert.ok(reads[0].endsWith("backup.incremental.json"));
});
test("calendar recovery includes planner tasks without requiring a graph restore",()=>{
 const tasks='[{"id":"test","text":"Sync Test"}]';const key="ft_planner_tasks";
 assert.equal(planRecordRestore({...base,localStorageData:{[key]:tasks}},["calendar"],local).values[key],tasks);
 assert.throws(()=>planRecordRestore({...base,localStorageData:{[key]:"{}"}},["calendar"],local),/Invalid saved structure/);
});

test("recent personal experiments and shared appearance controls restore without touching device-local settings",()=>{const entries={ft_personal_experiments_v1:'[{"id":"exp","question":"Example"}]',ft_daily_hour_format_v1:"12",ft_daily_hour_position_v1:"boundary",ft_calendar_photo_layout_v1:'{"placement":"beside","overlap":20,"angle":0}',ft_adventure_route_style_v2:"cartoon",ft_adventure_simple_route:"on",ft_adventure_simple_map:"off",ft_task_sort_method:'"tap"',ft_display_appearance_v1:'{"shape":"pill"}',ft_heart_zone_calibration_v1:'{"resting":60,"maximum":180}',ft_usda_api_key_local:"secret",ft_health_age_encrypted_local_v1:"encrypted"};const p=planRecordRestore({...base,localStorageData:entries},["calendar","appearance","health"],local);for(const key of Object.keys(entries).slice(0,8))assert.equal(p.values[key],entries[key],key);for(const key of Object.keys(entries).slice(8))assert.equal(p.values[key],undefined,key);assert.throws(()=>planRecordRestore({...base,localStorageData:{ft_adventure_route_style_v2:"invalid"}},["appearance"],local),/Invalid saved preference/);});
