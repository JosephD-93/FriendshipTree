// Explicit allowlist: do not automatically export API credentials, PINs, diagnostics,
// session tokens, device state, backup timestamps or other incidental storage keys.
import {guardJournalRaw,NOTES_KEY} from "./journalRedaction.js";
import {guardPrivacyRecordRaw} from "./privacyRecordRedaction.js";
export const AUTO_KEYS=[
  "ft_nodes","ft_links","ft_dimensions","ft_settings","ft_activities","ft_cal_events","ft_cal_recurring","ft_travel_records_v1","ft_event_templates","ft_school_day_templates_v1","ft_task_routines","ft_activity_goals","ft_reflection_history","ft_relationship_checkins_v1","ft_activity_contributions_v1","ft_personal_values_v1","ft_personal_experiments_v1","ft_adventure_edits_v1","ft_journey_corrections_v1",
  "ft_privacy_access_v1","ft_privacy_tasks_v1","ft_journal_redactions_v1","ft_privacy_record_redactions_v1","ft_privacy_photo_redactions_v1","ft_planner_notes","ft_planner_tasks","ft_food_diary","ft_quick_log_v1","ft_food_library_v1","ft_drink_presets_v1","ft_cronometer_history_v1","ft_health_data","ft_body_composition_v1","ft_state_of_mind_v1","ft_calendar_measured_sleep_v1","ft_sleep_vitals_v1","ft_heart_chart_cache_v1","ft_health_summary_archive_v1","ft_exercise_journal_v1","ft_gym_routines_v1","ft_health_lists","ft_list_scores","ft_habit_categories",
  "ft_habit_history_v2","ft_habit_today","ft_habit_today_v2","ft_habit_last_reset","ft_ideas","ft_flower_presets",
  "ft_fallenLeaves","ft_feed_positions","ft_mole_pos","ft_calendar_layout","ft_planner_preference",
  "ft_daily_hour_format_v1","ft_daily_hour_position_v1","ft_calendar_photo_layout_v1","ft_adventure_route_style_v2","ft_adventure_simple_route","ft_adventure_simple_map","ft_task_sort_method"
];
function stripPhotoData(value){
  if(typeof value==="string"&&/^data:image\//i.test(value))return null;
  if(Array.isArray(value))return value.map(stripPhotoData);
  if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,stripPhotoData(v)]));
  return value;
}
export function buildAutoPayload(storage,appVersion){
  const localStorageData={};
  for(const key of AUTO_KEYS){
    const stored=storage.getItem(key),raw=key===NOTES_KEY?guardJournalRaw(stored,storage):guardPrivacyRecordRaw(key,stored,storage);
    if(raw==null)continue;
    if(["ft_daily_hour_format_v1","ft_daily_hour_position_v1","ft_adventure_route_style_v2","ft_adventure_simple_route","ft_adventure_simple_map"].includes(key)){localStorageData[key]=raw;continue;}
    try{localStorageData[key]=JSON.stringify(stripPhotoData(JSON.parse(raw)));}
    catch{if(!/^data:image\//i.test(raw))localStorageData[key]=raw;}
  }
  const nodes=JSON.parse(localStorageData.ft_nodes||"null");
  const links=JSON.parse(localStorageData.ft_links||"null");
  const dimensions=JSON.parse(localStorageData.ft_dimensions||"null");
  if(!Array.isArray(nodes)||!Array.isArray(links)||!dimensions||typeof dimensions!=="object"||Array.isArray(dimensions))throw new Error("Local records are not ready for automatic backup");
  return JSON.stringify({appVersion,localStorageData,nodes,links,dimensions});
}
