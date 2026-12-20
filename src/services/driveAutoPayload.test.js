import test from "node:test";
import assert from "node:assert/strict";
import {buildAutoPayload} from "./driveAutoPayload.js";
const storage=entries=>({getItem:key=>entries[key]??null});
const base={ft_nodes:JSON.stringify([{id:"one",label:"Friend",img:"data:image/png;base64,AAA"}]),ft_links:"[]",ft_dimensions:'{"health":{"weeklyScore":4}}'};
test("only recognised records are included; credentials and device state excluded",()=>{
  const payload=JSON.parse(buildAutoPayload(storage({...base,ft_ai_keys:"secret",ft_pin:"1234",ft_gcal_token:"token",ft_diag_log:"private",ft_ui_state:"{}",ft_drive_last_upload_at:"now",ft_cal_events:'[{"id":"a"}]'}),"4.3.38"));
  assert.deepEqual(Object.keys(payload.localStorageData),["ft_nodes","ft_links","ft_dimensions","ft_cal_events"]);
  assert.equal(payload.nodes[0].img,null);
  assert.equal(payload.nodes[0].label,"Friend");
  assert.equal(payload.dimensions.health.weeklyScore,4);
});
test("photo content is stripped recursively without losing record metadata",()=>{
  const p=JSON.parse(buildAutoPayload(storage({...base,ft_food_diary:'[{"id":"meal","image":"data:image/jpeg;base64,AAAA","description":"Lunch"}]'}),"4.3.38"));
  assert.deepEqual(JSON.parse(p.localStorageData.ft_food_diary),[{id:"meal",image:null,description:"Lunch"}]);
});
test("unchanged data has stable payload despite changing backup bookkeeping",()=>{
  assert.equal(buildAutoPayload(storage({...base,ft_save_meta:"a"}),"4.3.38"),buildAutoPayload(storage({...base,ft_save_meta:"b"}),"4.3.38"));
  assert.notEqual(buildAutoPayload(storage(base),"4.3.38"),buildAutoPayload(storage({...base,ft_links:'[{"id":"changed"}]'}),"4.3.38"));
});
test("missing or malformed core collections never become a new backup",()=>{
  assert.throws(()=>buildAutoPayload(storage({...base,ft_nodes:undefined}),"4.3.38"));
  assert.throws(()=>buildAutoPayload(storage({...base,ft_links:"broken"}),"4.3.38"));
  assert.throws(()=>buildAutoPayload(storage({...base,ft_dimensions:"[]"}),"4.3.38"));
});


test("automatic and manual app-data payloads include canonical planner tasks but no device widget baseline",()=>{
  const tasks=JSON.stringify([{id:"task-1",text:"Test",category:"now"}]);
  const p=JSON.parse(buildAutoPayload(storage({...base,ft_planner_tasks:tasks,ft_task_widget_snapshot_v1:'{"baseline":[]}',ft_ai_keys:"secret",ft_gcal_token:"secret"}),"4.3.38"));
  assert.equal(p.localStorageData.ft_planner_tasks,tasks);
  assert.equal(p.localStorageData.ft_task_widget_snapshot_v1,undefined);
  assert.equal(p.localStorageData.ft_ai_keys,undefined);
  assert.equal(p.localStorageData.ft_gcal_token,undefined);
});

test("saved event templates are included in app-data backups",()=>{const templates='[{"id":"t","title":"Gym","startTime":"17:00","endTime":"18:00"}]';const p=JSON.parse(buildAutoPayload(storage({...base,ft_event_templates:templates}),"4.3.65"));assert.equal(p.localStorageData.ft_event_templates,templates);});

test("native Google authorization excludes previously granted scopes for Health and Drive", async () => {
  const {readFileSync}=await import("node:fs");
  const root=new URL("../../android/app/src/main/java/io/github/josephd93/friendshiptree/",import.meta.url);
  for(const name of ["GoogleDriveAuthorizationPlugin.java","DriveAutoWorker.java","PhotoUploadWorker.java"]){
    const source=readFileSync(new URL(name,root),"utf8");
    const requests=[...source.matchAll(/AuthorizationRequest\.builder\(\)[\s\S]*?\.build\(\)/g)].map(match=>match[0]);
    assert.ok(requests.length>0,name+" has an authorization request");
    for(const request of requests) assert.match(request,/\.setOptOutIncludingGrantedScopes\(true\)/,name+" must not combine previously granted OAuth scopes");
  }
});

test("reflection history and contribution ratings are backed up but private credentials are not",()=>{
 const history=JSON.stringify([{topicId:"connection",answer:"Good conversation",createdAt:"2026-12-15T10:00:00Z"}]);
 const ratings=JSON.stringify([{id:"climb-1",contributions:{health:3,social:2}}]);
 const p=JSON.parse(buildAutoPayload(storage({...base,ft_reflection_history:history,ft_activity_contributions_v1:ratings,ft_ai_keys:"secret"}),"4.3.38"));
 assert.equal(p.localStorageData.ft_reflection_history,history);
 assert.equal(p.localStorageData.ft_activity_contributions_v1,ratings);
 assert.equal(p.localStorageData.ft_ai_keys,undefined);
});

test("custom drink presets and favourites are included in app-data backups",()=>{
 const presets=JSON.stringify({coffee:[{ml:175,mg:75,note:"Soya milk"}]}),library=JSON.stringify({drinkFavourites:["coffee:0"]});
 const p=JSON.parse(buildAutoPayload(storage({...base,ft_drink_presets_v1:presets,ft_food_library_v1:library}),"4.3.65"));
 assert.equal(p.localStorageData.ft_drink_presets_v1,presets);assert.equal(p.localStorageData.ft_food_library_v1,library);
});

import {ordinaryBackupKey,ordinaryBackupStorage} from "./backupStoragePolicy.js";
test("full backup and legacy restore policy reject credentials and separate health vault without modifying stored values",()=>{const entries={...base,ft_food_library_v1:'{"presets":[]}',ft_usda_api_key_local:"private-key",ft_rail_api_key:"private-key",ft_health_age_encrypted_local_v1:"ciphertext",ft_pin:"1234",ft_last_backup_at:"old"};const s={length:Object.keys(entries).length,key:i=>Object.keys(entries)[i],getItem:key=>entries[key]??null};const snapshot=ordinaryBackupStorage(s);assert.equal(snapshot.ft_food_library_v1,entries.ft_food_library_v1);for(const key of ["ft_usda_api_key_local","ft_rail_api_key","ft_health_age_encrypted_local_v1","ft_pin","ft_last_backup_at"]){assert.equal(ordinaryBackupKey(key),false);assert.equal(snapshot[key],undefined);assert.ok(s.getItem(key));}assert.equal(ordinaryBackupKey("friendshiptree_record_sync_v1:account:tasks"),false);});
test("shared appearance backup includes the precise stored preference formats",()=>{const entries={...base,ft_daily_hour_format_v1:"12",ft_daily_hour_position_v1:"boundary",ft_calendar_photo_layout_v1:'{"placement":"beside","overlap":20,"angle":0}',ft_adventure_route_style_v2:"cartoon",ft_task_sort_method:'"tap"',ft_display_appearance_v1:'{"shape":"pill"}',ft_heart_zone_calibration_v1:'{"resting":60}',ft_usda_api_key_local:"secret",ft_health_age_encrypted_local_v1:"encrypted"};const p=JSON.parse(buildAutoPayload(storage(entries),"test"));for(const key of ["ft_daily_hour_format_v1","ft_daily_hour_position_v1","ft_calendar_photo_layout_v1","ft_adventure_route_style_v2","ft_task_sort_method"])assert.equal(p.localStorageData[key],entries[key]);for(const key of ["ft_display_appearance_v1","ft_heart_zone_calibration_v1","ft_usda_api_key_local","ft_health_age_encrypted_local_v1"])assert.equal(p.localStorageData[key],undefined);});
