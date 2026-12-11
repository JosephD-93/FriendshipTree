import test from "node:test";
import assert from "node:assert/strict";
import {backupLabel,backupDate,newestBackupFirst,cleanDeviceName,getBackupDeviceName} from "./backupLabels.js";
test("formats date, ordinal, 24h time and source device",()=>assert.equal(backupLabel({exportedAt:"1993-03-11T15:25:00Z",sourceDevice:"Pixel 10"},"Europe/London"),"11th Mar 93 - 15:25 - Pixel 10"));
test("handles ordinal endings and UK summer time",()=>{assert.equal(backupLabel({exportedAt:"2026-07-21T14:05:00Z",sourceDevice:"Galaxy Tab S10+"},"Europe/London"),"21st Jul 26 - 15:05 - Galaxy Tab S10+");for(const [day,suffix] of [[1,"st"],[2,"nd"],[3,"rd"],[11,"th"],[12,"th"],[13,"th"],[22,"nd"],[23,"rd"]])assert.ok(backupLabel({exportedAt:"2026-11-"+String(day).padStart(2,"0")+"T12:00:00Z"},"UTC").startsWith(day+suffix));});
test("legacy filename timestamp and unknown device",()=>assert.equal(backupLabel({name:"friendshiptree-auto-2026-11-29T07-26-00-123Z"},"UTC"),"29th Nov 26 - 07:26 - Unknown device"));
test("automatic and manual cloud names retain backup time",()=>{for(const name of ["snapshot-auto-2026-11-29T07-26-00-123Z-device-hash","snapshot-2026-11-29T07-26-00-123Z-v4.3.43"])assert.equal(backupDate({name,createdTime:"2026-11-30T00:00:00Z"}).toISOString(),"2026-11-29T07:26:00.123Z");});
test("download folder timestamp is not mistaken for backup time",()=>assert.equal(backupLabel({name:"2026-11-29T07-26-00-123Z-id"},"UTC"),"Date unknown - Unknown device"));
test("manifest source and date win over folder metadata",()=>assert.equal(backupLabel({exportedAt:"2026-11-29T07:26:00Z",sourceDevice:"Pixel 10",appProperties:{sourceDevice:"Tablet",exportedAt:"2026-11-30T00:00:00Z"}},"UTC"),"29th Nov 26 - 07:26 - Pixel 10"));
test("new metadata supports readable labels before opening manifest",()=>assert.equal(backupLabel({appProperties:{sourceDevice:"SM-X820",exportedAt:"2026-11-29T07:26:00Z"}},"UTC"),"29th Nov 26 - 07:26 - Galaxy Tab S10+"));
test("sorts by actual backup date newest first",()=>assert.deepEqual([{name:"z"},{name:"a",exportedAt:"2026-11-28T00:00:00Z"},{name:"b",exportedAt:"2026-11-29T00:00:00Z"}].sort(newestBackupFirst).map(x=>x.name),["b","a","z"]));
test("device fallback and UTF8 metadata size",async()=>{assert.equal(await getBackupDeviceName({getBackupDeviceName:async()=>({name:"Pixel 10"})}),"Pixel 10");assert.equal(await getBackupDeviceName({}),"Unknown device");assert.ok(new TextEncoder().encode(cleanDeviceName("😀".repeat(100))).length<=80);});

import {backupFolder,groupRecoveryPoints} from "./backupLabels.js";
test("backup folder normalisation matches storage and rejects dot traversal",()=>{
 assert.equal(backupFolder(" My backups "),"My backups");assert.equal(backupFolder("../"),"..-");assert.equal(backupFolder(".."),"FriendshipTree Backups");assert.equal(backupFolder("a/b"),"a-b");
});
test("current recovery list groups by installation and destination, preserving legacy and imported history",()=>{
 const make=(id,location,device,exportedAt,props={})=>({id,location,sourceDevice:device,exportedAt,appProperties:props});
 const rows=[make("local","device","Pixel 10","2026-12-11T12:00:00Z"),make("previous","device","Pixel 10","2026-12-10T12:00:00Z"),{...make("download","device","Tablet","2026-12-11T13:00:00Z"),imported:true},make("cloud","drive","Pixel 10","2026-12-10T12:00:00Z",{backupDeviceId:"a",backupKind:"full-v2"}),make("legacy","drive","Pixel 10","2026-12-11T13:00:00Z"),make("tablet","drive","Galaxy Tab S10+","2026-12-11T12:00:00Z",{backupDeviceId:"b",backupKind:"full-v2"}),make("unknown","drive","Unknown device","2026-12-11T12:00:00Z")];
 const result=groupRecoveryPoints(rows);assert.deepEqual(new Set(result.latest.map(r=>r.id)),new Set(["local","cloud","tablet"]));assert.deepEqual(new Set(result.history.map(r=>r.id)),new Set(["previous","download","legacy","unknown"]));
});
