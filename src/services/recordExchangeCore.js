import {reconcileHealthObservations,verifyGoogleOwners} from "./healthObservationMerge.js";
import {mergeIndependentFields} from "./recordFieldMerge.js";
import {reconcileNativeSummary} from "./nativeSummaryMerge.js";
// Complete snapshots of one allowlisted collection, merged by record ID.
import {mergeRecords} from "./syncMerge.js";
import {reconcileHabitState} from "./habitConflictMerge.js";
export const GROUP_COLLECTIONS={
 planner:["templates","routines","tasks","events","recurring","notes","schoolTemplates","travelRecords"],
 wellbeing:["mood","body"],
 health:["sleepArchive","sleepVitals","googleHistory","heartCharts","nativeHealth","exerciseJournal","gymRoutines"],
 nutrition:["food","foodLogs","foodLibrary","drinkPresets","cronometer"],
 habits:["habitState","activityGoals","activityContributions","personalValues","personalExperiments"],
 adventure:["adventureEdits","journeyCorrections"],
 journals:["watchJournal","reflections","relationshipCheckins"],
 preferences:["sharedPreferences"]
};
export const RECORD_NAMES={travelRecords:"Flights and historical time zones",schoolTemplates:"Reusable school timetable templates",templates:"Activity templates",routines:"Routines",tasks:"Tasks and shopping",events:"Calendar activities",recurring:"Recurring calendar entries",notes:"Planner notes",mood:"State of Mind",body:"Body composition",sleepArchive:"Measured sleep stages",sleepVitals:"Nightly recovery measurements",googleHistory:"Google Health history",heartCharts:"Heart-rate chart history",nativeHealth:"Health Connect summary history",exerciseJournal:"Gym sets and climbing attempts",gymRoutines:"Reusable gym routines",food:"Original food diary",foodLogs:"Meals, snacks and drink logs",foodLibrary:"Recipes, ingredients, tracking and pinned nutrients",drinkPresets:"Custom drink presets",cronometer:"Imported Cronometer history",habitState:"Habit lists, targets, counts and scores",activityGoals:"Activity goals",activityContributions:"Activity contributions",personalValues:"Personal values and intentions",personalExperiments:"Personal experiments",reflections:"Reflection history",relationshipCheckins:"Private relationship check-ins",adventureEdits:"Reviewed location and journey edits",journeyCorrections:"Journey classifications",watchJournal:"Film and series journal",sharedPreferences:"Shared appearance and preferences"};
export const STORAGE_KEYS={travelRecords:"ft_travel_records_v1",schoolTemplates:"ft_school_day_templates_v1",templates:"ft_event_templates",routines:"ft_task_routines",tasks:"ft_planner_tasks",events:"ft_cal_events",recurring:"ft_cal_recurring",notes:"ft_planner_notes",mood:"ft_state_of_mind_v1",body:"ft_body_composition_v1",sleepArchive:"ft_calendar_measured_sleep_v1",sleepVitals:"ft_sleep_vitals_v1",googleHistory:"friendshiptree.googleHealth.history.v1",heartCharts:"ft_heart_chart_cache_v1",nativeHealth:"ft_health_summary_archive_v1",exerciseJournal:"ft_exercise_journal_v1",gymRoutines:"ft_gym_routines_v1",food:"ft_food_diary",foodLogs:"ft_quick_log_v1",foodLibrary:"ft_food_library_v1",drinkPresets:"ft_drink_presets_v1",cronometer:"ft_cronometer_history_v1",habitState:"ft_habit_history_v2",activityGoals:"ft_activity_goals",activityContributions:"ft_activity_contributions_v1",personalValues:"ft_personal_values_v1",personalExperiments:"ft_personal_experiments_v1",reflections:"ft_reflection_history",relationshipCheckins:"ft_relationship_checkins_v1",adventureEdits:"ft_adventure_edits_v1",journeyCorrections:"ft_journey_corrections_v1",watchJournal:"indexeddb:watch-journal",sharedPreferences:"virtual:shared-preferences"};
export const canonical=value=>{if(value===null||typeof value==="boolean"||typeof value==="string"||typeof value==="number"&&Number.isFinite(value))return JSON.stringify(value);if(Array.isArray(value))return "["+value.map(v=>canonical(v===undefined?null:v)).join(",")+"]";if(value&&Object.getPrototypeOf(value)===Object.prototype)return "{"+Object.keys(value).filter(k=>value[k]!==undefined).sort().map(k=>JSON.stringify(k)+":"+canonical(value[k])).join(",")+"}";throw Error("Invalid JSON record");};
export const equal=(a,b)=>a===undefined||b===undefined?a===b:canonical(a)===canonical(b);
export function normalizeRecords(value){if(!Array.isArray(value)||value.length>50000)throw Error("Invalid or oversized record collection");const seen=new Set();for(const r of value){if(!r||Object.getPrototypeOf(r)!==Object.prototype||!(typeof r.id==="string"&&r.id.length>0&&r.id.length<=12000||Number.isSafeInteger(r.id))||seen.has(String(r.id)))throw Error("Record has missing or duplicate ID; sync paused");seen.add(String(r.id));}if(canonical(value).length>4*1024*1024)throw Error("Collection exceeds current exchange limit");return JSON.parse(JSON.stringify(value));}
const validId=id=>typeof id==="string"&&id.length>0&&id.length<=12000;
const recordIndex=rows=>new Map(rows.map(r=>[String(r.id),r]));
// A v2 packet contains only edited records, explicit deletions, and ordering
// only when natural append order cannot reproduce the intended collection.
export function makeRecordPacket({seedId,collection,parent,before,after}){
 before=normalizeRecords(before);after=normalizeRecords(after);
 const old=recordIndex(before),next=recordIndex(after),upserts=after.filter(r=>!equal(old.get(String(r.id)),r)),removals=[...old.keys()].filter(id=>!next.has(id));
 const natural=new Map(old);for(const id of removals)natural.delete(id);for(const r of upserts)natural.set(String(r.id),r);
 const order=after.map(r=>String(r.id)),naturalOrder=[...natural.keys()];
 return {version:2,kind:"record-delta",seedId,collection,parent,upserts,removals,...(!equal(order,naturalOrder)?{order}:{})};
}
export const supportsConcurrentMerge=collection=>["tasks","events"].includes(collection);
const parentsOf=v=>v.version===3?v.parents:v.parent===null?[]:[v.parent];
function validatePacket(v,seed,collection){
 if(v?.version===3){
  if(!supportsConcurrentMerge(collection)||v.kind!=="record-merge"||v.seedId!==seed||v.collection!==collection||Object.keys(v).sort().join(",")!=="collection,kind,parents,records,seedId,version"||!Array.isArray(v.parents)||v.parents.length!==2||v.parents.some(id=>!validId(id))||v.parents[0]>=v.parents[1])throw Error("Invalid concurrent merge revision. Update both devices.");
  normalizeRecords(v.records);return;
 }
 if(!v||v.seedId!==seed||v.collection!==collection||v.parent!==null&&!validId(v.parent))throw Error("Invalid collection revision");
 if(v.version===1&&v.kind==="record-collection"&&Object.keys(v).sort().join(",")==="collection,kind,parent,records,seedId,version"){normalizeRecords(v.records);return;}
 if(v.version!==2||v.kind!=="record-delta"||Object.keys(v).sort().join(",")!==(Object.hasOwn(v,"order")?"collection,kind,order,parent,removals,seedId,upserts,version":"collection,kind,parent,removals,seedId,upserts,version"))throw Error("Unsupported collection revision. Update both devices.");
 normalizeRecords(v.upserts);
 if(!Array.isArray(v.removals)||v.removals.length>50000||v.removals.some(id=>!validId(id)))throw Error("Invalid record removals");const removed=new Set(v.removals);if(removed.size!==v.removals.length||v.upserts.some(r=>removed.has(String(r.id))))throw Error("Invalid record removals");
 if(Object.hasOwn(v,"order")&&(!Array.isArray(v.order)||v.order.length>50000||v.order.some(id=>!validId(id))||new Set(v.order).size!==v.order.length))throw Error("Invalid record order");
 if(canonical(v).length>5*1024*1024)throw Error("Record change packet exceeds current limit");
}
function replayPacket(index,v){
 if(v.version===1)return recordIndex(v.records);
 for(const id of v.removals){if(!index.has(id))throw Error("Record deletion has no predecessor");index.delete(id);}
 for(const r of v.upserts)index.set(String(r.id),r);
 if(index.size>50000)throw Error("Collection exceeds current exchange limit");
 if(v.order){if(v.order.length!==index.size||v.order.some(id=>!index.has(id)))throw Error("Record order does not match collection");return new Map(v.order.map(id=>[id,index.get(id)]));}
 return index;
}
export function decodeCollection(entries,seed,collection,{allowConcurrent=false}={}){
 if(!Object.hasOwn(STORAGE_KEYS,collection))throw Error("Unsupported collection");
 const map=new Map(),used=new Set();
 for(const {id,value:v} of entries){if(!validId(id)||map.has(id))throw Error("Invalid collection revision");validatePacket(v,seed,collection);map.set(id,v);}
 for(const [id,v] of map)for(const parent of parentsOf(v)){if(parent===id||!map.has(parent))throw Error("Missing collection predecessor");used.add(parent);}
 const heads=[...map.keys()].filter(id=>!used.has(id)).sort();
 if([...map.values()].some(v=>v.version===3)||heads.length>1&&allowConcurrent&&supportsConcurrentMerge(collection))return decodeMergeGraph(map,heads,seed,collection,allowConcurrent);
 if(heads.length>1||map.size&&!heads.length)throw Error("Concurrent cloud revisions; both copies retained. Resolve before continuing.");
 const head=heads[0]||null,seen=new Set(),chain=[];let cur=head;while(cur!==null){if(seen.has(cur))throw Error("Cyclic collection history");seen.add(cur);chain.push(cur);cur=map.get(cur).parent;}if(seen.size!==map.size)throw Error("Disconnected collection history");
 chain.reverse();
 const snapshots=new Map();
 const recordsAt=id=>{if(id===null)return [];if(!map.has(id))throw Error("Previously synced revision is missing; nothing overwritten");if(snapshots.has(id))return snapshots.get(id);let index=new Map();for(const step of chain){index=replayPacket(index,map.get(step));if(step===id){const rows=normalizeRecords([...index.values()]);snapshots.set(id,rows);return rows;}}throw Error("Missing collection revision");};
 return {head,map,records:recordsAt(head),recordsAt};
}
// A merge revision names both parents, leaving the original immutable revisions
// intact. Replay independently verifies its deterministic three-way result.
function decodeMergeGraph(map,heads,seed,collection,allowConcurrent){
 const ancestors=new Map(),visiting=new Set(),roots=new Set();
 function ancestry(id){
  if(ancestors.has(id))return ancestors.get(id);
  if(visiting.has(id))throw Error("Cyclic collection history");
  visiting.add(id);const all=new Set([id]),parents=parentsOf(map.get(id));
  if(!parents.length)roots.add(id);
  for(const p of parents)for(const a of ancestry(p))all.add(a);
  visiting.delete(id);ancestors.set(id,all);return all;
 }
 for(const id of map.keys())ancestry(id);
 if(roots.size!==1||!heads.length)throw Error("Concurrent cloud revisions have no unique shared root; copies retained");
 const snapshots=new Map();let replayWork=0;
 function recordsAt(id){
  if(id===null)return [];
  if(!map.has(id))throw Error("Previously synced revision is missing; nothing overwritten");
  if(snapshots.has(id))return snapshots.get(id);
  if(++replayWork>2500)throw Error("Concurrent history replay limit reached; all revisions retained");
  const v=map.get(id);let records;
  if(v.version===3){
   const verified=mergeHeads(v.parents);
   if(!equal(verified,v.records))throw Error("Concurrent merge revision does not match its parents");
   records=verified;
  }else{
   const prior=v.parent===null?[]:recordsAt(v.parent);
   records=normalizeRecords([...replayPacket(recordIndex(prior),v).values()]);
  }
  // Bound the materialized cache; the immutable graph remains authoritative.
  if(snapshots.size>=8)snapshots.delete(snapshots.keys().next().value);
  snapshots.set(id,records);return records;
 }
 function mergeHeads(parents){
  const [left,right]=parents,la=ancestry(left),ra=ancestry(right);
  if(la.has(right)||ra.has(left))throw Error("Invalid concurrent merge parents");
  const common=new Set([...la].filter(id=>ra.has(id))),nonMax=new Set();
  for(const id of common)for(const p of parentsOf(map.get(id)))if(common.has(p))nonMax.add(p);
  const bases=[...common].filter(id=>!nonMax.has(id));
  if(bases.length!==1)throw Error("Concurrent cloud revisions have ambiguous merge base; copies retained");
  const result=planCollection({local:recordsAt(left),journal:{head:right,map,records:recordsAt(right),recordsAt},baseHead:bases[0],collection});
  if(!result.ok)throw Error("Concurrent cloud revisions require review; both copies retained ("+result.conflicts.length+" conflict(s))");
  return normalizeRecords(result.records);
 }
 if(heads.length===1)return {head:heads[0],map,records:recordsAt(heads[0]),recordsAt};
 if(!allowConcurrent||heads.length!==2||!supportsConcurrentMerge(collection))throw Error("Concurrent cloud revisions; both copies retained. Resolve before continuing.");
 const records=mergeHeads(heads);
 return {head:null,map,records,recordsAt,merge:{version:3,kind:"record-merge",seedId:seed,collection,parents:heads,records}};
}
export function planCollection({local,journal,baseHead=null,collection,choices=null}){normalizeRecords(local);if(baseHead!==null&&!journal.map.has(baseHead))throw Error("Previously synced revision is missing; nothing overwritten");if(collection==="googleHistory")verifyGoogleOwners(local,journal.records);if(baseHead===journal.head&&equal(local,journal.records))return {ok:true,records:local,upload:false,apply:false,sent:0,received:0};const base=baseHead===null?null:journal.recordsAt(baseHead);// Provider history is not a user deletion log: a missing cached day must not erase a known day.
 const preserve=["sleepArchive","sleepVitals","googleHistory","heartCharts","nativeHealth"].includes(collection);const restoreMissing=rows=>{const ids=new Set(rows.map(r=>String(r.id)));return preserve?[...rows,...(base||[]).filter(r=>!ids.has(String(r.id)))]:rows;};let left=restoreMissing(local),right=restoreMissing(journal.records);if(["googleHistory","sleepVitals","sleepArchive"].includes(collection)){const health=reconcileHealthObservations({collection,base,local:left,remote:right,equal});if(!health.ok)return health;left=health.local;right=health.remote;}let result=mergeRecords({base,local:left,remote:right});if(!result.ok&&["tasks","events"].includes(collection)){
 const resolved=new Map(),conflicts=[];
 for(const c of result.conflicts){const record=mergeIndependentFields(collection,c,equal);if(record)resolved.set(c.id,record);else conflicts.push(c);}
 if(conflicts.length)return {ok:false,conflicts};
 const substitute=rows=>rows.filter(r=>!resolved.has(String(r.id))).concat([...resolved.values()]);
 result=mergeRecords({base,local:substitute(left),remote:substitute(right)});
}if(!result.ok&&collection==="habitState"&&left.length===1&&right.length===1){result=reconcileHabitState({base,local:left,remote:right,choices:choices||{},equal});}if(collection==="nativeHealth"){
 const resolved=new Map(),conflicts=[],li=new Map(left.map(r=>[String(r.id),r])),ri=new Map(right.map(r=>[String(r.id),r])),bi=new Map((base||[]).map(r=>[String(r.id),r]));
 // Also reconcile one-sided updates: a newer cache can contain missing fields.
 const overlaps=[...li.keys()].filter(id=>ri.has(id)&&!equal(li.get(id),ri.get(id))).map(id=>({id,base:bi.get(id),local:li.get(id),remote:ri.get(id)}));
 for(const c of overlaps){const outcome=reconcileNativeSummary(c,{equal,choices:choices||{}});if(outcome.ok)resolved.set(c.id,outcome.record);else conflicts.push(...outcome.conflicts);}
 if(conflicts.length)return {ok:false,conflicts};
 const substitute=rows=>rows.filter(r=>!resolved.has(String(r.id))).concat([...resolved.values()]);
 result=mergeRecords({base,local:substitute(left),remote:substitute(right)});
}if(!result.ok&&collection==="sharedPreferences"&&choices){const resolved=new Map();for(const conflict of result.conflicts){const choice=choices[conflict.id];if(!["local","remote"].includes(choice))return {ok:false,conflicts:result.conflicts};resolved.set(conflict.id,conflict[choice]);}const substitute=rows=>rows.filter(r=>!resolved.has(String(r.id))).concat([...resolved.values()].filter(Boolean));result=mergeRecords({base,local:substitute(left),remote:substitute(right)});}if(!result.ok)return {ok:false,conflicts:result.conflicts};const merged=new Map(result.records.map(r=>[String(r.id),r]));const ids=rows=>rows.map(r=>String(r.id));const baseIds=ids(base||[]),localIds=ids(local),remoteIds=ids(journal.records);const localSet=new Set(localIds),remoteSet=new Set(remoteIds),common=baseIds.filter(id=>localSet.has(id)&&remoteSet.has(id)),commonSet=new Set(common),relative=order=>order.filter(id=>commonSet.has(id));const localReordered=!equal(relative(localIds),common),remoteReordered=!equal(relative(remoteIds),common);if(localReordered&&remoteReordered&&!equal(relative(localIds),relative(remoteIds)))return {ok:false,conflicts:[{id:"collection-order"}]};const preferred=localReordered?localIds:remoteIds,other=localReordered?remoteIds:localIds;const records=[...new Set([...preferred,...other,...merged.keys()])].filter(id=>merged.has(id)).map(id=>merged.get(id));if(preserve||["watchJournal","foodLogs","foodLibrary","drinkPresets","cronometer"].includes(collection))records.sort((a,b)=>String(a.id).localeCompare(String(b.id)));return {ok:true,records,upload:!equal(records,journal.records),apply:!equal(records,local),sent:changes(journal.records,records),received:changes(local,records)};}
function changes(before,after){const a=new Map(before.map(r=>[String(r.id),r])),b=new Map(after.map(r=>[String(r.id),r]));return [...new Set([...a.keys(),...b.keys()])].filter(k=>!equal(a.get(k),b.get(k))).length;}
export function notesToRecords(value){if(!value||Object.getPrototypeOf(value)!==Object.prototype)throw Error("Invalid planner notes");return Object.entries(value).map(([id,value])=>({id,value}));}
export const recordsToNotes=records=>Object.fromEntries(records.map(r=>[r.id,r.value]));
