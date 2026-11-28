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
