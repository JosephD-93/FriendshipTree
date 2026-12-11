import {normalizeAppearance} from "./appearance.js";
import {photoLayout} from "./calendarPhotoModel.js";
import {readRouteStyle} from "./minimalAdventureMap.js";
import {equal} from "../services/recordExchangeCore.js";
export const PREFERENCES_EVENT="ft-shared-preferences-changed";
const choice=(v,options,fallback)=>options.includes(v)?v:fallback;
const json=(storage,k)=>{const raw=storage.getItem(k);return raw===null?null:JSON.parse(raw)};
const ids=["palette","hourFormat","hourPosition","photoLayout","routeStyle","mapDetail","taskSorting"];
export const PREFERENCE_LABELS={palette:"Colour palette and custom palettes",hourFormat:"Hour format",hourPosition:"Hour label position",photoLayout:"Calendar photo placement",routeStyle:"Journey drawing style",mapDetail:"Map detail",taskSorting:"Task sorting gesture"};
// Explicit allowlist. No whole settings object, login/permission/device state,
// dark-mode override, screen geometry, view history, or private vault metadata.
export function preferenceRows(storage,{appearance,taskMethod}={}){
 const values={palette:normalizeAppearance(appearance??json(storage,"ft_settings")?.designAppearance),
 hourFormat:choice(storage.getItem("ft_daily_hour_format_v1"),["12","24"],"24"),
 hourPosition:choice(storage.getItem("ft_daily_hour_position_v1"),["center","boundary"],"center"),
 photoLayout:photoLayout(json(storage,"ft_calendar_photo_layout_v1")),
 routeStyle:readRouteStyle(storage),mapDetail:storage.getItem("ft_adventure_simple_map")==="off"?"detailed":"simple",
 taskSorting:choice(taskMethod??json(storage,"ft_task_sort_method"),["swipe","tap","both"],"both")};
 return ids.map(id=>({id,value:values[id]}));
}
export function validatePreferenceRows(rows){
 if(!Array.isArray(rows)||rows.length!==ids.length||new Set(rows.map(r=>r.id)).size!==ids.length||rows.some(r=>!ids.includes(r.id)||Object.keys(r).sort().join(",")!=="id,value"))throw Error("Incomplete or unknown shared preferences");
 const v=Object.fromEntries(rows.map(r=>[r.id,r.value]));
 if(!equal(v.palette,normalizeAppearance(v.palette))||new Set(v.palette.custom.map(p=>p.id)).size!==v.palette.custom.length||!equal(v.photoLayout,photoLayout(v.photoLayout))||!["12","24"].includes(v.hourFormat)||!["center","boundary"].includes(v.hourPosition)||!["detailed","smoothed","cartoon"].includes(v.routeStyle)||!["simple","detailed"].includes(v.mapDetail)||!["swipe","tap","both"].includes(v.taskSorting))throw Error("Invalid shared preference values");
 return v;
}
export function writePreferenceRows(storage,rows){
 const v=validatePreferenceRows(rows),settings=json(storage,"ft_settings")??{};
 if(!settings||typeof settings!=="object"||Array.isArray(settings))throw Error("Invalid local settings");
 const writes=[["ft_settings",JSON.stringify({...settings,designAppearance:v.palette})],["ft_daily_hour_format_v1",v.hourFormat],["ft_daily_hour_position_v1",v.hourPosition],["ft_calendar_photo_layout_v1",JSON.stringify(v.photoLayout)],["ft_adventure_route_style_v2",v.routeStyle],["ft_adventure_simple_route",v.routeStyle==="detailed"?"off":"on"],["ft_adventure_simple_map",v.mapDetail==="detailed"?"off":"on"],["ft_task_sort_method",JSON.stringify(v.taskSorting)]];
 const old=writes.map(([k])=>[k,storage.getItem(k)]);try{for(const [k,value] of writes)storage.setItem(k,value)}catch(e){for(const [k,value] of old)try{if(value===null)storage.removeItem(k);else storage.setItem(k,value)}catch{}throw e;}return v;
}
export function preferenceDescription(row){if(!row)return "Missing";const v=row.value;if(row.id==="palette")return v.selected+" ("+v.custom.length+" custom palettes)";if(row.id==="photoLayout")return v.placement+", "+v.overlap+"% overlap, "+v.angle+"° angle";return String(v);}
