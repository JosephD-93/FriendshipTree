// Persistent, bounded record-change queue for shared persistence writes.
// Advisory only: exact local/cloud comparison remains authoritative, including
// writes outside persistence helpers, interruptions, and storage failures.
const KEY="friendshiptree_sync_mutation_hints_v1";
const keys=new Set(["ft_travel_records_v1","ft_gym_routines_v1","ft_exercise_journal_v1","ft_event_templates","ft_task_routines","ft_planner_tasks","ft_cal_events","ft_cal_recurring","ft_planner_notes","ft_school_day_templates_v1","ft_state_of_mind_v1","ft_body_composition_v1","ft_calendar_measured_sleep_v1","ft_sleep_vitals_v1","friendshiptree.googleHealth.history.v1","ft_heart_chart_cache_v1","ft_health_summary_archive_v1","ft_food_diary","ft_quick_log_v1","ft_food_library_v1","ft_drink_presets_v1","ft_cronometer_history_v1","ft_habit_history_v2","ft_activity_goals","ft_reflection_history","ft_relationship_checkins_v1","ft_activity_contributions_v1","ft_personal_values_v1","ft_personal_experiments_v1","ft_adventure_edits_v1","ft_journey_corrections_v1","ft_health_data","ft_health_lists","ft_habit_today_v2","ft_list_scores"]);
const MAX_RECORDS=128,MAX_ID=256,MAX_INPUT=2*1024*1024;
const arrays=new Set(["ft_travel_records_v1","ft_gym_routines_v1","ft_exercise_journal_v1","ft_quick_log_v1","ft_event_templates","ft_task_routines","ft_planner_tasks","ft_cal_events","ft_cal_recurring","ft_school_day_templates_v1","ft_state_of_mind_v1","ft_body_composition_v1","ft_food_diary","ft_activity_goals","ft_reflection_history","ft_relationship_checkins_v1","ft_activity_contributions_v1","ft_personal_values_v1","ft_personal_experiments_v1","ft_adventure_edits_v1","ft_journey_corrections_v1"]);
const token=e=>typeof e==="string"?e:e?.token;
export function readSyncHints(storage=globalThis.localStorage){try{const value=JSON.parse(storage.getItem(KEY)||"{}");return value&&Object.getPrototypeOf(value)===Object.prototype?value:{}}catch{return {}}}
function indexRows(key,raw){
 if(raw!==null&&(typeof raw!=="string"||raw.length>MAX_INPUT))throw Error("Requires full scan");
 const notes=key==="ft_planner_notes";
 if(!notes&&!arrays.has(key))throw Error("Requires full scan");
 const value=raw===null?(notes?{}:[]):JSON.parse(raw);
 if(notes?(!value||Object.getPrototypeOf(value)!==Object.prototype):!Array.isArray(value))throw Error("Requires full scan");
 const rows=notes?Object.entries(value):value.map(r=>{if(!r||!(typeof r.id==="string"||Number.isSafeInteger(r.id)))throw Error("Invalid ID");return [String(r.id),r];});
 const out=new Map();
 for(const [id,row] of rows){if(!id||id.length>MAX_ID||out.has(id))throw Error("Invalid ID");out.set(id,JSON.stringify(row));}
 return out;
}
export function describeSyncHint(entry){
 if(!entry)return null;
 if(typeof entry==="string"||entry.fullScan||!Array.isArray(entry.records))return {fullScan:true,count:null};
 return {fullScan:false,count:entry.records.length,order:!!entry.order};
}
export function markSyncHint(key,before,after,storage=globalThis.localStorage){
 if(!keys.has(key)||before===after)return;
 try{
  const value=readSyncHints(storage),previous=value[key],next={token:globalThis.crypto.randomUUID(),fullScan:true};
  // Legacy hints and overflow cannot prove completeness. Keep the fallback
  // until the next verified exchange instead of silently losing older IDs.
  if(!previous||(!previous.fullScan&&Array.isArray(previous.records))){
   try{
    const a=indexRows(key,before),b=indexRows(key,after),pending=new Map(previous?.records||[]);
    for(const id of a.keys())if(!b.has(id))pending.set(id,"remove");
    for(const [id,row] of b)if(a.get(id)!==row)pending.set(id,"upsert");
    const oldCommon=[...a.keys()].filter(id=>b.has(id)),newCommon=[...b.keys()].filter(id=>a.has(id));
    const order=!!previous?.order||JSON.stringify(oldCommon)!==JSON.stringify(newCommon);
    if(pending.size<=MAX_RECORDS){next.fullScan=false;next.records=[...pending];next.order=order;}
   }catch{/* Unsupported shape or large edit: keep full-scan marker. */}
  }
  value[key]=next;storage.setItem(KEY,JSON.stringify(value));
 }catch{/* Exact comparison remains authoritative. */}
}
export function acknowledgeSyncHints(snapshot,keys,storage=globalThis.localStorage){
 try{
  const value=readSyncHints(storage);
  for(const key of keys)if(token(value[key])&&token(value[key])===token(snapshot[key]))delete value[key];
  if(Object.keys(value).length)storage.setItem(KEY,JSON.stringify(value));else storage.removeItem(KEY);
 }catch{}
}
