import {PHOTO_REDACTION_KEY,mergePhotoRedactions,readPhotoRedactions} from "./privacyPhotoRedaction.js";
import {normaliseRecord} from "../design/travelTimeModel.js";
import {validateGymRoutines} from "../design/gymRoutines.js";
import {validateExerciseRows} from "../design/exerciseJournal.js";
import {photoLayout} from "../design/calendarPhotoModel.js";
import {validateSchoolTemplates} from "../design/schoolDayModel.js";
import {backupIdentity,inspectIncrementalPoint,readSectionedLocalManifest} from "./incrementalLocalBackup.js";
import {newestBackupFirst,backupFolder,backupDate} from "./backupLabels.js";
import {summariseMigrationManifest} from "./migrationPreview.js";
import {fingerprintPhoto} from "./photoInventory.js";
import {RECORD_REDACTION_KEY,mergeRecordRedactions,readRecordRedactions,guardPrivacyRecordRaw} from "./privacyRecordRedaction.js";
export const RESTORE_GROUPS={
  graph:{label:"People, groups, connections and Map/Stack positions",keys:["ft_nodes","ft_links","ft_dimensions","ft_feed_positions","ft_mole_pos","ft_fallenLeaves"]},
  calendar:{label:"Calendar, activities and planner",keys:["ft_cal_events","ft_cal_recurring","ft_planner_tasks","ft_event_templates","ft_school_day_templates_v1","ft_task_routines","ft_activity_goals","ft_reflection_history","ft_relationship_checkins_v1","ft_activity_contributions_v1","ft_personal_values_v1","ft_personal_experiments_v1","ft_adventure_edits_v1","ft_journey_corrections_v1","ft_travel_records_v1","ft_activities","ft_planner_notes","ft_privacy_access_v1","ft_privacy_tasks_v1","ft_journal_redactions_v1","ft_privacy_record_redactions_v1","ft_privacy_photo_redactions_v1"]},
  health:{label:"Health, food and habits",keys:["ft_health_data","ft_body_composition_v1","ft_state_of_mind_v1","ft_calendar_measured_sleep_v1","ft_sleep_vitals_v1","ft_heart_chart_cache_v1","ft_health_summary_archive_v1","ft_exercise_journal_v1","ft_gym_routines_v1","ft_health_lists","ft_food_diary","ft_quick_log_v1","ft_food_library_v1","ft_drink_presets_v1","ft_cronometer_history_v1","ft_list_scores","ft_habit_categories","ft_habit_history_v2","ft_habit_today","ft_habit_today_v2","ft_habit_last_reset"]},
  appearance:{label:"Appearance and preferences",keys:["ft_settings","ft_flower_presets","ft_calendar_layout","ft_planner_preference","ft_daily_hour_format_v1","ft_daily_hour_position_v1","ft_calendar_photo_layout_v1","ft_adventure_route_style_v2","ft_adventure_simple_route","ft_adventure_simple_map","ft_task_sort_method"]},
  other:{label:"Ideas",keys:["ft_ideas"]},
  photos:{label:"Profile photos and galleries",keys:[]}
};
const arrays=new Set(["ft_privacy_tasks_v1","ft_planner_tasks","ft_school_day_templates_v1","ft_nodes","ft_links","ft_fallenLeaves","ft_cal_events","ft_cal_recurring","ft_event_templates","ft_task_routines","ft_activity_goals","ft_reflection_history","ft_relationship_checkins_v1","ft_activity_contributions_v1","ft_personal_values_v1","ft_personal_experiments_v1","ft_adventure_edits_v1","ft_journey_corrections_v1","ft_travel_records_v1","ft_activities","ft_health_lists","ft_food_diary","ft_quick_log_v1","ft_body_composition_v1","ft_state_of_mind_v1","ft_habit_categories","ft_flower_presets","ft_ideas"]);
const obj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const json=v=>JSON.stringify(v);
const parse=(k,raw)=>{
  if(typeof raw!=="string")throw new Error("Invalid saved value: "+k);
  if(k==="ft_habit_last_reset"){if(!/^\d{4}-\d{2}-\d{2}$/.test(raw))throw new Error("Invalid habit reset date");return raw;}
  const choices={ft_daily_hour_format_v1:["12","24"],ft_daily_hour_position_v1:["center","boundary"],ft_adventure_route_style_v2:["detailed","smoothed","cartoon"],ft_adventure_simple_route:["off","on"],ft_adventure_simple_map:["off","on"]};
  if(Object.hasOwn(choices,k)){if(!choices[k].includes(raw))throw Error("Invalid saved preference: "+k);return raw;}
  const v=JSON.parse(raw);
  if(k==="ft_task_sort_method"){if(!["swipe","tap","both"].includes(v))throw Error("Invalid task sorting preference");return v;}
  if(k==="ft_calendar_photo_layout_v1"){if(!obj(v)||v.placement!==photoLayout(v).placement||v.overlap!==photoLayout(v).overlap||v.angle!==photoLayout(v).angle)throw Error("Invalid saved photo layout");return v;}
  if(k==="ft_gym_routines_v1")return validateGymRoutines(v);
  if(k==="ft_exercise_journal_v1")return validateExerciseRows(v);
  if(k==="ft_school_day_templates_v1")return validateSchoolTemplates(v);
  if(k==="ft_travel_records_v1"){if(!Array.isArray(v))throw Error("Invalid saved travel records");const rows=v.map(normaliseRecord);if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error("Duplicate travel record IDs");return rows;}
  if(arrays.has(k)?!Array.isArray(v):["ft_calendar_layout","ft_planner_preference"].includes(k)?typeof v!=="string":!obj(v))throw new Error("Invalid saved structure: "+k);
  return v;
};
function validateGraph(nodes,links){
  const ids=new Set(nodes.map(n=>n?.id));
  if(ids.size!==nodes.length||nodes.some(n=>!obj(n)||typeof n.id!=="string"||!n.id)||!ids.has("me"))throw new Error("Invalid or incomplete people graph");
  for(const l of links)if(!obj(l)||!ids.has(l.source)||!ids.has(l.target))throw new Error("Backup has a connection to a missing person/group");
  return ids;
}
function cleanNodes(nodes){
  // The live app restores full profile pictures from IndexedDB. Do not fill localStorage with base64.
  return nodes.map(n=>{const {photos,activePhotoIdx,...rest}=n;if(typeof rest.img==="string"&&rest.img.startsWith("data:image"))delete rest.img;return rest;});
}
export function planRecordRestore(manifest,groups,storage){
  const summary=summariseMigrationManifest(manifest);
  const selected=new Set(groups);
  for(const g of selected)if(!own(RESTORE_GROUPS,g))throw new Error("Unknown restore category");
  const values={},changes=[],missing=[];
  const localNodes=parse("ft_nodes",storage.getItem("ft_nodes")||"[]");
  let graphIds=new Set(localNodes.map(n=>n.id));
  if(selected.has("graph")&&summary.appData){
    graphIds=validateGraph(manifest.nodes,manifest.links);
    const absent=localNodes.filter(n=>!graphIds.has(n.id));
    if(absent.length)throw new Error("Backup is missing "+absent.length+" existing device nodes. Graph restore blocked to avoid removing them; choose other categories or reconcile first.");
  }
  for(const group of selected){
    if(group==="photos")continue;
    if(!summary.appData)throw new Error("This backup contains no app records");
    for(const key of RESTORE_GROUPS[group].keys){
      let raw=manifest.localStorageData[key];
      if(key==="ft_nodes")raw=json(cleanNodes(manifest.nodes));
      if(key==="ft_links")raw=json(manifest.links);
      if(key==="ft_dimensions")raw=json(manifest.dimensions);
      if(raw===undefined){missing.push(key);continue;}
      const value=parse(key,raw);
      if(key==="ft_privacy_access_v1"&&storage.getItem(key)&&storage.getItem(key)!==raw)throw Error("Different privacy access configuration; automatic replacement blocked.");
      if(key==="ft_journal_redactions_v1"&&storage.getItem(key))raw=json({...value,...JSON.parse(storage.getItem(key))});
      if(key==="ft_privacy_tasks_v1"&&storage.getItem(key)){const current=JSON.parse(storage.getItem(key));raw=json([...value.filter(r=>!current.some(c=>c.id===r.id)),...current]);}
      if(key==="ft_settings"){
        // Only settings actually persisted by the current app; do not copy unknown fields.
        const allowed=["theme","groupColors","archivedLinks","collapsedGroups","minimisedNodes","gridStyle","photoBorderMode","showMapKey","showVineBorders","darknessFilter","windowThemeKey","customWindowTheme","designAppearance","vineBorderParams","surroundFlowerSettings","activeTags","strandParams","groupBorderParams","groupPhotoLayout","visibleTools","assistantCharacter","simpleMode","mapStyle","feedDragMode","feedShowNames","feedShowBorderColors"];
        const current=JSON.parse(storage.getItem(key)||"{}");
        raw=json({...current,...Object.fromEntries(Object.entries(value).filter(([k])=>allowed.includes(k)))});
      }
      if(key===RECORD_REDACTION_KEY)raw=json(mergeRecordRedactions(value,readRecordRedactions(storage)));
      if(key===PHOTO_REDACTION_KEY)raw=json(mergePhotoRedactions(value,readPhotoRedactions(storage)));
      raw=guardPrivacyRecordRaw(key,raw,storage);
      if(storage.getItem(key)!==raw){values[key]=raw;changes.push(key);}
    }
  }
  return {values,changes,missing,graphIds:[...graphIds],summary};
}
const apiPath=(root,name)=>root+"/"+name;
export async function listLocalRestorePackages(fs,customRoot="",progress=()=>{}){
  const results=[];
  const safeRoot=typeof customRoot==="string"&&customRoot.trim()&&!/[\\/:*?"<>|]/.test(customRoot)&&![".",".."].includes(customRoot.trim())?backupFolder(customRoot):"";
  const roots=[...new Set(["FriendshipTree Backups",...(safeRoot?[safeRoot]:[]),"FriendshipTree Downloads"])];
  for(const root of roots){
    let listing;
    try{listing=await fs.readdir({directory:"DOCUMENTS",path:root});}catch{continue;}
    for(const item of listing.files||[]){
      const name=typeof item==="string"?item:item.name;
      if(typeof name!=="string"||!name||!/^[A-Za-z0-9._-]+$/.test(name)||[".","..","incremental-assets"].includes(name)||(typeof item==="object"&&item.type&&item.type!=="directory"))continue;
      const path=apiPath(root,name),imported=root==="FriendshipTree Downloads";
      const entry={path,name,root,location:"device",imported,status:"Review required"};
      // Only inspect tiny index metadata here; never hydrate app data or photos
      // just to list recovery points. Older directories stay accessible.
      if(name.startsWith("friendshiptree-auto-")){
        try{
          const index=await readJson(fs,apiPath(path,"backup.incremental.json"));
          const children=await fs.readdir({directory:"DOCUMENTS",path});
          const files=new Set((children.files||[]).map(f=>typeof f==="string"?f:f.name));
          entry.incomplete=!files.has("manifest.json")||files.has("manifest.json.partial");
          entry.status=entry.incomplete?"Interrupted backup":"Indexed · review to verify";
          if([1,2].includes(index.version)){
            entry.exportedAt=index.exportedAt||backupDate({name})?.toISOString();entry.sourceDevice=index.sourceDevice;
            entry.formatVersion=index.version;entry.bytes=index.manifestSize;
            entry.photoCount=Array.isArray(index.items)?index.items.length:undefined;
            entry.sectionCount=Array.isArray(index.sections)?index.sections.length:undefined;
          }
        }catch{/* Old or interrupted package: retain name and require review. */}
      }
      results.push(entry);progress(results.length);
    }
  }
  return results.sort(newestBackupFirst);
}
async function readJson(fs,path){
  const r=await fs.readFile({directory:"DOCUMENTS",path,encoding:"utf8"});
  if(typeof r.data!=="string")throw new Error("Could not read "+path);
  if(r.data.length>40*1024*1024)throw new Error("Backup file too large to safely restore");
  return JSON.parse(r.data);
}
export async function readLocalManifest(fs,path){
  const raw=await readJson(fs,apiPath(path,"manifest.json"));
  const split=path.lastIndexOf("/");
  const m=await readSectionedLocalManifest(fs,{directory:"DOCUMENTS",folder:path.slice(0,split),name:path.slice(split+1),manifest:raw});
  summariseMigrationManifest(m);
  if(m.incrementalRecovery){const split=path.lastIndexOf("/");if(split<1)throw Error("Invalid shared recovery location");const point=await inspectIncrementalPoint(fs,{directory:"DOCUMENTS",folder:path.slice(0,split),name:path.slice(split+1)});if(!point?.complete)throw Error("Shared recovery point is incomplete");}
  return m;
}
export async function readLocalPhotos(fs,path,m,ids,progress=()=>{}){
  const s=summariseMigrationManifest(m);
  if(s.profilePhotos+s.galleryPhotos===0)return [];
  const shared=s.kind==="Shared recovery point",legacy=s.kind==="Legacy package"||shared, allowed=new Set(ids), entries=[];
  let totalBytes=0;
  const split=path.lastIndexOf("/");
  if(shared&&split<1)throw Error("Invalid shared recovery location");
  const photoRoot=shared?path.slice(0,split)+"/incremental-assets/photos":apiPath(path,"photos");
  const listing=shared?null:await fs.readdir({directory:"DOCUMENTS",path:photoRoot});
  const names=shared?s.paths.map(f=>f.slice(7)):(listing.files||[]).map(f=>typeof f==="string"?f:f.name);
  const expected=legacy?new Set(s.paths.map(p=>p.slice(7))):null;
  if(names.length!==s.profilePhotos+s.galleryPhotos||new Set(names).size!==names.length||expected&&names.some(n=>!expected.has(n)))throw new Error("Backup photo files are missing or duplicated");
  const profiles=new Set(m.profilePhotoKeys||[]),gallery=new Set(m.galleryPhotoKeys||[]),seen=new Set();
  for(const name of names){
    const match=(shared?/^(profile|gallery)-([a-f0-9]{64})\.json$/:/^(profile|photos|gallery)-\d+-[A-Za-z0-9._-]*\.json$/).exec(name);
    if(!match)throw new Error("Invalid photo filename");
    const store=match[1]==="gallery"?"gallery":"photos";
    const record=await readJson(fs,apiPath(photoRoot,name));
    if(shared&&(await backupIdentity(record)).hash!==match[2])throw Error("Recovery photo content verification failed");
    const key=store==="photos"?record?.nodeId:record?.key;
    if(typeof key!=="string"||!key||seen.has(store+":"+key))throw new Error("Invalid or duplicate photo record");
    seen.add(store+":"+key);
    if(!legacy&&!(store==="photos"?profiles:gallery).delete(key))throw new Error("Photo record not listed in manifest");
    const owner=store==="gallery"?record.nodeId:allowed.has(key)?key:key.replace(/(?:_photo_\d+|_orig)$/,"");
    if(!allowed.has(owner))throw new Error("Photo belongs to a person not present on this device; restore people first");
    await fingerprintPhoto(record.dataUrl);
    totalBytes+=record.dataUrl.length;
    if(totalBytes>80*1024*1024)throw new Error("Selected photos exceed this restore's safe memory limit; use smaller snapshots");
    entries.push({store,key,record});progress(entries.length,names.length);
  }
  if(profiles.size||gallery.size)throw new Error("Incomplete photo records");
  return entries;
}
