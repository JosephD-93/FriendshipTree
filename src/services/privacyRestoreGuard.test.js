import test from "node:test";import assert from "node:assert/strict";import {privacyRestoreGuard} from "./privacyRestoreGuard.js";import {REDACTION_KEY,NOTES_KEY} from "./journalRedaction.js";import {RECORD_REDACTION_KEY} from "./privacyRecordRedaction.js";import {PHOTO_REDACTION_KEY} from "./privacyPhotoRedaction.js";
const json=JSON.stringify,store=values=>({getItem:k=>values[k]??null});
test("incoming and existing protection apply before any restore values or photos, regardless of field order",()=>{
 const local=store({[RECORD_REDACTION_KEY]:json({ft_planner_tasks:{local:true}}),[PHOTO_REDACTION_KEY]:json({old:{blob:"a"}}),ft_task_widget_snapshot_v1:json({tasks:[{id:"local"},{id:"new"},{id:"keep"}],baseline:[{id:"new"}]})});
 const protectedEntry={id:"j",private:true,payload:{cipher:"encrypted"}};
 const incoming={ft_planner_tasks:json([{id:"local"},{id:"new"},{id:"keep"}]),[NOTES_KEY]:json({day:{journal:[{id:"j",text:"SECRET"},{id:"other",text:"keep"}]}}),[RECORD_REDACTION_KEY]:json({ft_planner_tasks:{new:true}}),[REDACTION_KEY]:json({j:{day:"day",entry:protectedEntry}}),[PHOTO_REDACTION_KEY]:json({fresh:{blob:"b"}})};
 const entries=[{store:"gallery",key:"old"},{store:"gallery",key:"fresh"},{store:"gallery",key:"keep"},{store:"photos",key:"fresh"}];
 const safe=privacyRestoreGuard(local,incoming,entries);
 assert.deepEqual(JSON.parse(safe.values.ft_planner_tasks),[{id:"keep"}]);assert.deepEqual(JSON.parse(safe.values[NOTES_KEY]).day.journal,[{id:"other",text:"keep"},protectedEntry]);assert.ok(!JSON.stringify(safe).includes("SECRET"));
 assert.deepEqual(JSON.parse(safe.values.ft_task_widget_snapshot_v1),{tasks:[{id:"keep"}],baseline:[]});assert.deepEqual(safe.photos,entries.slice(2));assert.deepEqual(safe.protectedPhotoKeys.sort(),["fresh","old"]);
 const reversed=privacyRestoreGuard(local,Object.fromEntries(Object.entries(incoming).reverse()),entries);assert.deepEqual(reversed.values,safe.values);assert.deepEqual(reversed.photos,safe.photos);
});
test("ledger-only restore guards existing public rows and never clears newer local redactions",()=>{const local=store({[RECORD_REDACTION_KEY]:json({ft_cal_events:{local:true}}),ft_cal_events:json([{id:"local"},{id:"incoming"},{id:"keep"}])});const safe=privacyRestoreGuard(local,{[RECORD_REDACTION_KEY]:json({ft_cal_events:{incoming:true}})});assert.deepEqual(JSON.parse(safe.values.ft_cal_events),[{id:"keep"}]);assert.deepEqual(JSON.parse(safe.values[RECORD_REDACTION_KEY]).ft_cal_events,{local:true,incoming:true});});
