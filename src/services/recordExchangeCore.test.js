import test from "node:test";import assert from "node:assert/strict";import {decodeCollection,planCollection,notesToRecords,recordsToNotes,makeRecordPacket} from "./recordExchangeCore.js";
const wrap=(records,parent=null)=>({version:1,kind:"record-collection",seedId:"seed",collection:"tasks",parent,records});const journal=entries=>decodeCollection(entries,"seed","tasks");const task=(id,text)=>({id,text});
test("first sync unions distinct records but never replaces conflicting copies",()=>{const j=journal([{id:"a",value:wrap([task("a","phone")])}]);const p=planCollection({local:[task("b","tablet")],journal:j});assert.equal(p.ok,true);assert.deepEqual(p.records.map(r=>r.id).sort(),["a","b"]);assert.equal(planCollection({local:[task("a","different")],journal:j}).ok,false);});
test("three-way sync preserves independent edits and confirmed deletions",()=>{const a=task("a","original"),b=task("b","old");const j=journal([{id:"a",value:wrap([a,b])},{id:"b",value:wrap([task("a","new"),b],"a")}]);const p=planCollection({local:[a,task("c","new local")],journal:j,baseHead:"a"});assert.equal(p.ok,true);assert.deepEqual(p.records.sort((a,b)=>a.id.localeCompare(b.id)),[task("a","new"),task("c","new local")]);assert.equal(planCollection({local:[task("a","conflicting"),b],journal:j,baseHead:"a"}).ok,false);assert.throws(()=>planCollection({local:[],journal:j,baseHead:"missing"}),/missing/);});
test("concurrent branches and bad record IDs cannot overwrite records",()=>{assert.throws(()=>journal([{id:"a",value:wrap([])},{id:"b",value:wrap([],"a")},{id:"c",value:wrap([],"a")}]),/Concurrent/);assert.throws(()=>journal([{id:"a",value:wrap([task("x","1"),task("x","2")])}]),/duplicate/);assert.deepEqual(recordsToNotes(notesToRecords({"2026-12-11":"note"})),{"2026-12-11":"note"});});

test("provider cache omission cannot delete a previously synced observation",()=>{const row={id:"2026-01-01",value:[{start:"2026-01-01T01:00Z",end:"2026-01-01T02:00Z",state:"deep"}]};const j=decodeCollection([{id:"a",value:{...wrap([row]),collection:"sleepArchive"}}],"seed","sleepArchive");const p=planCollection({local:[],journal:j,baseHead:"a",collection:"sleepArchive"});assert.equal(p.ok,true);assert.deepEqual(p.records,[row]);assert.equal(p.upload,false);assert.equal(p.apply,true);});

test("one edited record emits only one upsert and reads legacy snapshots",()=>{const before=Array.from({length:100},(_,i)=>task(String(i),"Original "+i)),after=before.map(r=>r.id==="12"?task("12","Edited"):r);const delta=makeRecordPacket({seedId:"seed",collection:"tasks",parent:"a",before,after});assert.equal(delta.version,2);assert.deepEqual(delta.upserts,[task("12","Edited")]);assert.deepEqual(delta.removals,[]);assert.equal(delta.order,undefined);assert.ok(JSON.stringify(delta).length<JSON.stringify(after).length/10);const j=journal([{id:"a",value:wrap(before)},{id:"b",value:delta}]);assert.deepEqual(j.records,after);assert.deepEqual(j.recordsAt("a"),before);assert.equal(planCollection({local:before,journal:j,baseHead:"a"}).upload,false);});
test("delta preserves additions, deletions and explicit reorder",()=>{const before=[task("a","A"),task("b","B"),task("c","C")],after=[task("d","D"),before[2],before[0]];const delta=makeRecordPacket({seedId:"seed",collection:"tasks",parent:"a",before,after});assert.deepEqual(delta.removals,["b"]);assert.deepEqual(delta.upserts,[task("d","D")]);assert.deepEqual(delta.order,["d","c","a"]);assert.deepEqual(journal([{id:"a",value:wrap(before)},{id:"b",value:delta}]).records,after);assert.throws(()=>journal([{id:"a",value:wrap(before)},{id:"b",value:{...delta,removals:["unknown"]}}]),/no predecessor/);assert.throws(()=>journal([{id:"a",value:wrap(before)},{id:"b",value:{...delta,order:["a"]}}]),/order/);});
test("empty first cloud can use delta root; duplicate edits and divergent branches fail closed",()=>{const root=makeRecordPacket({seedId:"seed",collection:"tasks",parent:null,before:[],after:[task("a","A")]});assert.deepEqual(journal([{id:"a",value:root}]).records,[task("a","A")]);assert.throws(()=>journal([{id:"a",value:{...root,upserts:[task("a","A"),task("a","B")]}}]),/duplicate/);const b=makeRecordPacket({seedId:"seed",collection:"tasks",parent:"a",before:[task("a","A")],after:[task("a","B")]});assert.throws(()=>journal([{id:"a",value:root},{id:"b",value:b},{id:"c",value:b}]),/Concurrent/);});

test("deleted mood entry is an explicit incremental tombstone",()=>{const row={id:"mood-1",mood:3};const delta=makeRecordPacket({seedId:"seed",collection:"mood",parent:"a",before:[row],after:[]});assert.deepEqual(delta.removals,["mood-1"]);assert.deepEqual(decodeCollection([{id:"a",value:{...wrap([row]),collection:"mood"}},{id:"b",value:delta}],"seed","mood").records,[]);});

import {GROUP_COLLECTIONS,STORAGE_KEYS} from "./recordExchangeCore.js";
import {sampleTemplates,validateSchoolTemplates} from "../design/schoolDayModel.js";
test("school templates participate in planner delta exchange and conflicts are retained",()=>{
 const [a,b]=sampleTemplates(),changed={...a,title:"Phone school timetable"};
 assert.ok(GROUP_COLLECTIONS.planner.includes("schoolTemplates"));assert.equal(STORAGE_KEYS.schoolTemplates,"ft_school_day_templates_v1");
 const packet=makeRecordPacket({seedId:"seed",collection:"schoolTemplates",parent:"first",before:[a,b],after:[changed,b]});
 assert.deepEqual(packet.upserts,[changed]);assert.deepEqual(packet.removals,[]);
 assert.equal(validateSchoolTemplates([changed,b]).length,2);assert.throws(()=>validateSchoolTemplates([a,a]),/duplicate/);
 const j=decodeCollection([{id:"first",value:{version:1,kind:"record-collection",seedId:"seed",collection:"schoolTemplates",parent:null,records:[a,b]}},{id:"second",value:packet}],"seed","schoolTemplates");
 assert.equal(planCollection({local:[{...a,title:"Tablet school timetable"},b],journal:j,baseHead:"first",collection:"schoolTemplates"}).ok,false);
});

const allowFork=entries=>decodeCollection(entries,"seed","tasks",{allowConcurrent:true});
const fork=(base,left,right)=>[{id:"root",value:wrap(base)},{id:"left",value:makeRecordPacket({seedId:"seed",collection:"tasks",parent:"root",before:base,after:left})},{id:"right",value:makeRecordPacket({seedId:"seed",collection:"tasks",parent:"root",before:base,after:right})}];
test("concurrent independent changes converge in either listing order and both original revisions survive",()=>{
 const base=[task("a","A"),task("b","B")],left=[task("a","Phone"),base[1],task("c","Added")],right=[base[0],task("b","Tablet")];
 const entries=fork(base,left,right),j=allowFork(entries),reverse=allowFork([...entries].reverse());
 assert.deepEqual(j.merge,reverse.merge);assert.deepEqual(j.merge.parents,["left","right"]);assert.equal(j.head,null);
 assert.deepEqual(j.records,[task("a","Phone"),task("b","Tablet"),task("c","Added")]);
 const merged=journal([...entries,{id:"merged",value:j.merge}]);assert.equal(merged.head,"merged");assert.deepEqual(merged.records,j.records);
 assert.deepEqual(merged.recordsAt("left"),left);assert.deepEqual(merged.recordsAt("right"),right);
 const p=planCollection({local:right,journal:merged,baseHead:"right",collection:"tasks"});assert.equal(p.apply,true);assert.equal(p.upload,false);
 const next=[...merged.records,task("d","Next")],delta=makeRecordPacket({seedId:"seed",collection:"tasks",parent:"merged",before:merged.records,after:next});
 assert.deepEqual(journal([...entries,{id:"merged",value:j.merge},{id:"next",value:delta}]).records,next);
});
test("compatible same-record edits merge, genuine competing edits and deletion-versus-edit do not",()=>{
 const base=[{id:"t",text:"Old",notes:"",done:false,awards:{}}],left=[{...base[0],text:"New"}],right=[{...base[0],done:true,completedDay:"2026-12-12",awards:{completion:20}}];
 assert.deepEqual(allowFork(fork(base,left,right)).records,[{...right[0],text:"New"}]);
 assert.throws(()=>allowFork(fork(base,left,[{...base[0],text:"Other"}])),/require review/);
 assert.throws(()=>allowFork(fork(base,[],left)),/require review/);
});
test("tampered merge contents, reversed parents, multiple roots and third head fail closed",()=>{
 const entries=fork([], [task("a","A")],[task("b","B")]),j=allowFork(entries);
 assert.throws(()=>journal([...entries,{id:"merged",value:{...j.merge,records:[]}}]),/does not match/);
 assert.throws(()=>journal([...entries,{id:"merged",value:{...j.merge,parents:["right","left"]}}]),/Invalid concurrent/);
 assert.throws(()=>allowFork([{id:"a",value:wrap([])},{id:"b",value:wrap([])}]),/unique shared root/);
 assert.throws(()=>allowFork([...entries,{id:"third",value:wrap([],"root")}]),/Concurrent/);
});
test("a second divergence after a verified merge can be reconciled without deleting history",()=>{
 const entries=fork([], [task("a","A")],[task("b","B")]),first=allowFork(entries);
 const nextEntries=[...entries,{id:"merged",value:first.merge},{id:"x",value:wrap([...first.records,task("x","X")],"merged")},{id:"y",value:wrap([...first.records,task("y","Y")],"merged")}];
 const second=allowFork(nextEntries);assert.deepEqual(second.merge.parents,["x","y"]);
 assert.equal(second.records.length,4);assert.equal(journal([...nextEntries,{id:"final",value:second.merge}]).map.size,7);
});
test("unsupported collections retain the original fail-closed concurrent policy",()=>{
 const entries=fork([], [task("a","A")],[task("b","B")]).map(e=>({...e,value:{...e.value,collection:"mood"}}));
 assert.throws(()=>decodeCollection(entries,"seed","mood",{allowConcurrent:true}),/Concurrent/);
});

test("calendar revisions combine independent activities but preserve conflicting edits for review",()=>{
 const base=[{id:"a",title:"Work"},{id:"b",title:"Gym"}],left=[{...base[0],title:"School"},base[1]],right=[base[0],{...base[1],title:"Swim"}];
 const entries=fork(base,left,right).map(e=>({...e,value:{...e.value,collection:"events"}})),j=decodeCollection(entries,"seed","events",{allowConcurrent:true});
 assert.deepEqual(j.records,[left[0],right[1]]);
 assert.deepEqual(decodeCollection([...entries,{id:"merged",value:j.merge}],"seed","events").records,j.records);
});
test("opposing reorders of the same records are not silently reconciled",()=>{
 const base=[task("a","A"),task("b","B"),task("c","C")];
 assert.throws(()=>allowFork(fork(base,[base[1],base[0],base[2]],[base[0],base[2],base[1]])),/require review/);
});

const healthPlan=(collection,local,remote,base=null)=>{
 const wrapHealth=(records,parent=null)=>({version:1,kind:"record-collection",seedId:"seed",collection,parent,records});
 const entries=[...(base?[{id:"base",value:wrapHealth(base)}]:[]),{id:"remote",value:wrapHealth(remote,base?"base":null)}];
 return planCollection({collection,local,journal:decodeCollection(entries,"seed",collection),baseHead:base?"base":null});
};
test("same Google Health account keeps observed values over missing reads, including zero",()=>{
 const row=(value,owner="account")=>({id:'["2026-12-11","daily-resting-heart-rate"]',day:"2026-12-11",field:"daily-resting-heart-rate",value,owner});
 assert.deepEqual(healthPlan("googleHistory",[row(null)],[row(62)]).records,[row(62)]);
 assert.deepEqual(healthPlan("googleHistory",[row(0)],[row(null)]).records,[row(0)]);
 assert.deepEqual(healthPlan("googleHistory",[row(null)],[row(null)],[row(62)]).records,[row(62)]);
 assert.equal(healthPlan("googleHistory",[row(60)],[row(62)]).ok,false);
 assert.throws(()=>healthPlan("googleHistory",[row(60,"a")],[row(60,"b")]),/Different Google Health accounts/);
 assert.throws(()=>healthPlan("googleHistory",[row(60,"")],[row(60,"")]),/source identity/);
});
test("sleep observation merge deduplicates identical stages, retains sources and joins disjoint naps",()=>{
 const stage={start:"2026-12-11T01:00:00Z",end:"2026-12-11T02:00:00Z",state:"deep"},nap={start:"2026-12-11T14:00:00Z",end:"2026-12-11T14:30:00Z",state:"asleep"};
 const row=value=>({id:"2026-12-11",value}),a=row([{...stage,origins:["health-connect:a"]}]),b=row([{...stage,origins:["health-connect:b"]},nap]);
 const result=healthPlan("sleepArchive",[a],[b]);assert.equal(result.ok,true);
 assert.deepEqual(result.records,[row([{...stage,origins:["health-connect:a","health-connect:b"]},nap])]);
 assert.deepEqual(healthPlan("sleepArchive",[b],[a]).records,result.records);
 assert.deepEqual(healthPlan("sleepArchive",[row([])],[a]).records,[a]);
 const different=row([{...stage,state:"light",origins:["health-connect:b"]}]);
 assert.equal(healthPlan("sleepArchive",[a],[different],[a]).ok,false);
 const corrected=row([{...stage,state:"light",origins:["health-connect:a"]}]);
 assert.deepEqual(healthPlan("sleepArchive",[a],[corrected],[a]).records,[corrected]);
});
test("missing nighttime vital does not erase an existing zero or measured value",()=>{
 const row=value=>({id:'["2026-12-11","heartRateVariability"]',day:"2026-12-11",field:"heartRateVariability",value});
 assert.deepEqual(healthPlan("sleepVitals",[row(null)],[row(42)]).records,[row(42)]);
 assert.equal(healthPlan("sleepVitals",[row(41)],[row(42)]).ok,false);
});

test("reflection and contribution collections are syncable by stable record ID",async()=>{
 const {GROUP_COLLECTIONS,STORAGE_KEYS}=await import("./recordExchangeCore.js");
 assert.ok(GROUP_COLLECTIONS.journals.includes("reflections"));
 assert.ok(GROUP_COLLECTIONS.habits.includes("activityContributions"));
 assert.equal(STORAGE_KEYS.reflections,"ft_reflection_history");
 assert.equal(STORAGE_KEYS.activityContributions,"ft_activity_contributions_v1");
 for(const collection of ["reflections","activityContributions"]){
  const rows=[{id:"a",value:"phone"},{id:"b",value:"tablet"}];
  const packet=makeRecordPacket({seedId:"seed",collection,parent:null,before:[],after:rows});
  const decoded=decodeCollection([{id:"initial",value:packet}],"seed",collection);
  assert.deepEqual(decoded.records,rows);
 }
});

import {NUTRITION_SYNC,nutritionSyncRows,decodeNutritionRows,nutritionSyncValue} from "./nutritionRecordSync.js";
const nutritionStorage=(values={})=>({getItem:key=>Object.hasOwn(values,key)?JSON.stringify(values[key]):null});
const foodRow=(id,extra={})=>({id,kind:"meal",day:"2026-12-18",time:"08:10",timestamp:1797581400000,mealCategory:"breakfast",note:"Toast",...extra});
function nutritionPlan(collection,local,remote,base=null){
 const entries=base===null?[{id:"r",value:{...wrap(remote),collection}}]:[{id:"b",value:{...wrap(base),collection}},{id:"r",value:{...wrap(remote,"b"),collection}}];
 return planCollection({collection,local,journal:decodeCollection(entries,"seed",collection),baseHead:base===null?null:"b"});
}
test("all new nutrition stores are included in live exchange, not only backups",()=>{
 for(const [collection,key] of Object.entries(NUTRITION_SYNC)){assert.ok(GROUP_COLLECTIONS.nutrition.includes(collection));assert.equal(STORAGE_KEYS[collection],key);}
});
test("first linking unions meals and drinks, preserves time, category and reorder and excludes private or unrelated logs",()=>{
 const phone=foodRow("a",{nutrition:{protein:12},recipeSnapshot:{rows:[]}}),tablet=foodRow("b",{kind:"drink",diaryPosition:650,ml:250}),privateRow=foodRow("private",{private:true}),symptom=foodRow("symptom",{kind:"symptom"});
 const s=nutritionStorage({ft_quick_log_v1:[phone,privateRow,symptom]});
 const local=nutritionSyncRows(s,"foodLogs");assert.deepEqual(local,[phone]);
 const plan=nutritionPlan("foodLogs",local,[tablet]);assert.equal(plan.ok,true);
 assert.deepEqual(plan.records,[phone,tablet]);const applied=nutritionSyncValue(s,"foodLogs",plan.records);
 assert.deepEqual(applied.sort((a,b)=>a.id.localeCompare(b.id)),[phone,tablet,privateRow,symptom]);
 assert.throws(()=>nutritionSyncValue(s,"foodLogs",[foodRow("private")]),/overlaps/);
 assert.throws(()=>decodeNutritionRows("foodLogs",[privateRow]),/Invalid/);
 const moved={...phone,time:"09:00",timestamp:1797584400000};const deletion=nutritionPlan("foodLogs",[phone,tablet],[moved],[phone]);assert.equal(deletion.ok,true);assert.deepEqual(deletion.records,[moved,tablet]);
 assert.equal(nutritionPlan("foodLogs",[{...phone,note:"A"}],[{...phone,note:"B"}],[phone]).ok,false);
});
test("library records merge independently without replacing recipes, ingredients or explicit preferences",()=>{
 const phone=nutritionStorage({ft_food_library_v1:{ingredients:[{id:"i",name:"Avocado",amount:100}],presets:[{id:"p",name:"Toast",recipe:{rows:[]},favourite:true}],collections:[{id:"c",name:"Fruit",targets:{fruit:5}}],nutritionPreferences:{pins:["protein","fiber"],rounding:{protein:5},estimates:false}}});
 const tablet=nutritionStorage({ft_food_library_v1:{ingredients:[{id:"j",name:"Bread",amount:40}],drinkFavourites:["coffee:1"],nutritionProfiles:{usda123:{id:"usda123",nutrients:{kcal:10}}}}});
 const local=nutritionSyncRows(phone,"foodLibrary"),remote=nutritionSyncRows(tablet,"foodLibrary");
 const merged=nutritionPlan("foodLibrary",local,remote);assert.equal(merged.ok,true);
 const lib=nutritionSyncValue(phone,"foodLibrary",merged.records);
 assert.equal(lib.ingredients.length,2);assert.equal(lib.presets[0].favourite,true);assert.equal(lib.collections[0].targets.fruit,5);assert.deepEqual(lib.drinkFavourites,["coffee:1"]);assert.deepEqual(lib.nutritionPreferences.pins,["protein","fiber"]);assert.equal(lib.nutritionPreferences.rounding.protein,5);assert.equal(lib.nutritionPreferences.estimates,false);
 assert.deepEqual(nutritionSyncRows(nutritionStorage({ft_food_library_v1:lib}),"foodLibrary"),merged.records);
 const removed=nutritionPlan("foodLibrary",merged.records.filter(r=>r.type!=="presets"),merged.records,merged.records);assert.equal(removed.ok,true);assert.equal(decodeNutritionRows("foodLibrary",removed.records).presets.length,0);
});
test("drink slots and imported Cronometer entries merge independently and retain defaults",()=>{
 const a=nutritionStorage({ft_drink_presets_v1:{coffee:[{ml:175,mg:80}]}});
 const b=nutritionStorage({ft_drink_presets_v1:{tea:[{ml:180}]}});
 const plan=nutritionPlan("drinkPresets",nutritionSyncRows(a,"drinkPresets"),nutritionSyncRows(b,"drinkPresets"));assert.equal(plan.ok,true);
 const drinks=decodeNutritionRows("drinkPresets",plan.records);assert.equal(drinks.coffee[0].ml,175);assert.equal(drinks.tea[0].ml,180);assert.equal(drinks.water[0].ml,250);
 const crono=nutritionStorage({ft_cronometer_history_v1:{foods:[{id:"food-1",name:"Toast",day:"2026-12-18"}],days:{"2026-12-18":{total:{"energy (kcal)":1200}}},aliases:{toast:"My toast"},threshold:1000}});
 const rows=nutritionSyncRows(crono,"cronometer"),d=decodeNutritionRows("cronometer",rows);assert.equal(d.foods.length,1);assert.equal(d.days["2026-12-18"].total["energy (kcal)"],1200);assert.equal(d.aliases.toast,"My toast");assert.equal(d.threshold,1000);
});

test("new exercise histograms and reflection context survive record exchange, including absent provider cache",()=>{const id=JSON.stringify(["exercise-v4","2026-12-20","","",false,[]]);const chart={id,value:{at:100,data:{sessions:[{start:10,end:60010,zoneHistogram:{secondsByBpm:{120:20,140:10},coveredSeconds:30,sessionSeconds:60}}]}}};const j=decodeCollection([{id:"old",value:makeRecordPacket({seedId:"seed",collection:"heartCharts",parent:null,before:[],after:[chart]})}],"seed","heartCharts");const p=planCollection({local:[],journal:j,baseHead:"old",collection:"heartCharts"});assert.deepEqual(p.records,[chart]);assert.equal(p.apply,true);const reflection={id:"r",kind:"daily-review",period:"morning",answers:{matters:"Climbing"},contextLinks:[{kind:"value",id:"connection"}]};const r=decodeCollection([{id:"root",value:makeRecordPacket({seedId:"seed",collection:"reflections",parent:null,before:[],after:[reflection]})}],"seed","reflections");assert.deepEqual(r.records,[reflection]);});
test("manual label profiles and matched ingredient estimates survive nutrition exchange",()=>{const profile={id:"label:a",name:"Example oat drink",source:"Manual package label",basis:"ml",nutrients:{protein:3,kcal:45},aliases:["Oat drink"]};const preset={id:"recipe-a",name:"Breakfast",recipe:{servings:2,rows:[{name:"Oat drink",amount:500,unit:"ml",profile,matchQuality:"equivalent"}],estimated:{protein:1},partial:{},coverage:{protein:1}}};const lib=nutritionStorage({ft_food_library_v1:{presets:[preset],nutritionProfiles:{[profile.id]:profile}}});const local=nutritionSyncRows(lib,"foodLibrary"),received=nutritionPlan("foodLibrary",[],local);const decoded=decodeNutritionRows("foodLibrary",received.records);assert.deepEqual(decoded.presets,[preset]);assert.deepEqual(decoded.nutritionProfiles[profile.id],profile);});

test("compatible independent swimming observations merge without losing known lengths",()=>{const a={id:"google-swim:a",startMs:1000,endMs:100000,poolLength:25,distanceMeters:50,lengthCount:2,activeSeconds:60,swimLengths:[{start:1000,end:31000,distanceMeters:25,strokes:null}],swimRests:[]},b={...a,swimLengths:[{start:31000,end:61000,distanceMeters:25,strokes:18}]},row=value=>({id:'["2026-12-20","swims"]',day:"2026-12-20",field:"swims",owner:"account",value});const p=healthPlan("googleHistory",[row([a])],[row([b])]);assert.equal(p.ok,true);assert.equal(p.records[0].value[0].swimLengths.length,2);assert.equal(healthPlan("googleHistory",[row([a])],[row([{...b,swimLengths:[{start:20000,end:50000}]}])]).ok,false);assert.deepEqual(healthPlan("googleHistory",[row([a])],[row([])]).records,[row([a])]);});
test("gym routine and exercise journal independent edits and deletions use stable IDs",()=>{for(const collection of ["gymRoutines","exerciseJournal"]){const a={id:"a",value:1},b={id:"b",value:2},c={id:"c",value:3};const first=healthPlan(collection,[a],[b]);assert.equal(first.ok,true);assert.deepEqual(new Set(first.records.map(r=>r.id)),new Set(["a","b"]));const next=healthPlan(collection,[b,c],[a,{...b,value:4}],[a,b]);assert.equal(next.ok,true);assert.deepEqual(new Set(next.records.map(r=>r.id)),new Set(["b","c"]));assert.equal(next.records.find(r=>r.id==="b").value,4);}});
