import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inboxOrigin,cleanInboxItems,mayAutoArchive,persistedImportMatches} from "./aiInboxModel.js";
import {parseMixedImport,addImportedTasks} from "./mixedImportModel.js";
const id="9df0edaa-9792-488c-8200-63cfcca39a23";
const task={type:"task",text:"Test",day:"2026-12-27"};
const hotel={type:"hotel",title:"Example hotel",start:"2026-12-27T14:00+00:00",end:"2026-12-28T10:00+00:00",zone:"Europe/London"};
const raw=JSON.stringify({format:"friendshiptree-import",version:2,records:[task,hotel]});
const [t,h]=parseMixedImport(raw);
const storage=(tasks,travel)=>({getItem:k=>k==="ft_planner_tasks"?JSON.stringify(tasks):k==="ft_travel_records_v1"?JSON.stringify(travel):null});
test("Inbox validates message ids and exact HTTPS origins",()=>{
 assert.equal(inboxOrigin("https://example.com/"),"https://example.com");
 for(const u of ["http://example.com","https://user@example.com","https://example.com/mcp","https://example.com/?x=y"])assert.throws(()=>inboxOrigin(u));
 assert.equal(cleanInboxItems([{id,created:1,count:1},{id:"../archive",created:1,count:1},{id,created:1,count:0}]).length,1);
});
test("No archive for incomplete, conflicting, malformed or unapproved data",()=>{
 const tasks=addImportedTasks([],[t]),all=storage(tasks,[h]);
 assert.equal(persistedImportMatches(raw,all),true);
 assert.equal(mayAutoArchive({id,approvedId:id,raw,storage:all}),true);
 for(const s of [storage([],[]),storage(tasks,[]),storage([], [h]),storage([{...tasks[0],text:"Edited"}],[h])])assert.equal(mayAutoArchive({id,approvedId:id,raw,storage:s}),false);
 assert.equal(mayAutoArchive({id,approvedId:null,raw,storage:all}),false);
 assert.equal(mayAutoArchive({id,approvedId:"different",raw,storage:all}),false);
 assert.equal(mayAutoArchive({id,approvedId:id,raw:"invalid",storage:all}),false);
});
test("Native credential implementation uses Keystore and no-backup storage",()=>{
 const root="../../android/app/src/main/java/io/github/josephd93/friendshiptree/";
 const source=readFileSync(new URL(root+"InboxCredentialsPlugin.java",import.meta.url),"utf8");
 const activity=readFileSync(new URL(root+"MainActivity.java",import.meta.url),"utf8");
 assert.match(source,/AndroidKeyStore/);assert.match(source,/AES\/GCM\/NoPadding/);assert.match(source,/getNoBackupFilesDir/);
 assert.match(source,/deleteEntry\(ALIAS\)/);assert.match(activity,/registerPlugin\(InboxCredentialsPlugin.class\)/);
 assert.doesNotMatch(source,/Log\./);
});

test("Travel data saver pauses automatic updates on mobile, hotspots and unknown networks",async()=>{const {allowsAutomatic,readNetworkPrefs,usageBytes,usageInterval}=await import("./travelNetworkModel.js");const prefs={wifiOnly:true};assert.equal(allowsAutomatic(prefs,{online:true,wifi:true,metered:false}),true);assert.equal(allowsAutomatic(prefs,{online:true,wifi:true,metered:true}),false);assert.equal(allowsAutomatic(prefs,{online:true,wifi:false}),false);assert.equal(allowsAutomatic(prefs,null),false);assert.equal(allowsAutomatic({wifiOnly:false},null),true);assert.equal(usageBytes({download:200,upload:50}),250);assert.equal(usageBytes(null),null);assert.equal(readNetworkPrefs({getItem:()=>null}).wifiOnly,false);const interval=usageInterval("2026-12-28","day",new Date("2026-12-28T12:00:00").getTime());assert.equal(interval.to-interval.from,12*3600000);});

test("Seven-day network view preserves local dates and does not treat missing samples as zero",async()=>{const {usageWeekDays,sumUsageDays}=await import("./travelNetworkModel.js");const dates=usageWeekDays("2026-12-28",new Date("2026-12-28T12:00:00").getTime());assert.equal(dates.length,7);assert.equal(dates[0].day,"2026-12-22");assert.equal(dates[6].day,"2026-12-28");assert.equal(dates[6].to-dates[6].from,12*3600000);const rows=dates.map(d=>({...d,usage:{wifi:{download:100,upload:10},mobile:{download:20,upload:5}}}));assert.equal(sumUsageDays(rows,"wifi"),770);assert.equal(sumUsageDays(rows,"mobile"),175);rows[0].usage=null;assert.equal(sumUsageDays(rows,"mobile"),null);});

test("Usage widget allows selecting hotspot only for device scope without confusing it with per-client data",async()=>{const {readNetworkPrefs,visibleUsageMetrics}=await import("./travelNetworkModel.js");const prefs=readNetworkPrefs({getItem:()=>JSON.stringify({scope:"device",showWifi:false,showMobile:true,showTether:true,tetherLabel:"Phone"})});assert.deepEqual(visibleUsageMetrics(prefs),["mobile","tether"]);assert.deepEqual(visibleUsageMetrics({...prefs,scope:"app"}),["mobile"]);assert.equal(prefs.tetherLabel,"Phone");});

test("Travel policy is wired to native web requests and independent workers",()=>{const root="../../android/app/src/main/java/io/github/josephd93/friendshiptree/";const read=path=>readFileSync(new URL(path,import.meta.url),"utf8");assert.match(read(root+"MainActivity.java"),/new TravelWebViewClient/);assert.match(read(root+"TravelWebViewClient.java"),/TravelNetworkPolicy.foreground/);assert.match(read(root+"TravelWebViewClient.java"),/localhost/);assert.match(read(root+"DriveAutoWorker.java"),/TravelNetworkPolicy.requireAutomatic/);assert.match(read(root+"PhotoUploadWorker.java"),/TravelNetworkPolicy.requireAutomatic/);assert.match(read(root+"TravelNetworkPolicy.java"),/120000L/);assert.match(read(root+"TravelNetworkPolicy.java"),/NET_CAPABILITY_VALIDATED/);assert.match(read("../main.jsx"),/await initialiseNetworkPolicy/);assert.equal(JSON.parse(read("../../capacitor.config.json")).plugins.CapacitorUpdater.autoUpdate,false);});
