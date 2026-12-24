// Nutrition-only projections for the existing ID-based sync. Do not share symptoms,
// medication, private activities, credentials, native queues or unrelated quick logs.
import {normalizeRecords,canonical} from "./recordExchangeCore.js";
import {defaultLibrary,GROUPS,FOOD_LIBRARY_KEY,FOOD_LIBRARY_EVENT} from "../design/foodLibrary.js";
import {nutritionPreferences,DEFAULT_PINS,DEFAULT_ROUNDING} from "../design/nutritionDisplay.js";
import {DRINKS,drinkPresets,DRINK_PRESETS_KEY,DRINK_PRESETS_EVENT} from "../design/drinkPresets.js";
import {CRONO_KEY,CRONO_EVENT} from "../design/cronometerHistory.js";
export const NUTRITION_SYNC={foodLogs:"ft_quick_log_v1",foodLibrary:FOOD_LIBRARY_KEY,drinkPresets:DRINK_PRESETS_KEY,cronometer:CRONO_KEY};
const kinds=new Set(["meal","snack","drink","alcohol","caffeine"]);
const publicFood=r=>r&&kinds.has(r.kind)&&!r.private&&!r.isPrivate&&!r.privateActivity&&!r.privateActivityId&&!r.hidden&&!r.camouflaged&&(!r.visibility||["public","visible","normal"].includes(r.visibility));
const object=v=>v!==null&&Object.getPrototypeOf(v)===Object.prototype;
const read=(s,k,fallback)=>{const raw=s.getItem(k);if(raw===null)return fallback;const v=JSON.parse(raw);if(Array.isArray(fallback)?!Array.isArray(v):!object(v))throw Error("Invalid saved nutrition data: "+k);return v;};
const row=(type,key,value)=>({id:JSON.stringify([type,String(key)]),type,key:String(key),value});
const same=(a,b)=>canonical(a)===canonical(b);
const defaults=defaultLibrary(),groupIds=GROUPS.map(g=>g[0]),cronoDefault={foods:[],days:{},aliases:{},mealAliases:{},threshold:null,overrides:{}};
function libRows(d){
 const out=[];
 for(const type of ["ingredients","presets","collections","batches","foodLearning"]){const values=d[type]??[];if(!Array.isArray(values))throw Error("Invalid food library");for(const v of values){if(!v||typeof v.id!=="string"||!v.id)throw Error("Invalid food library ID");out.push(row(type,v.id,v));}}
 for(const [id,v] of Object.entries(d.nutritionProfiles??{}))out.push(row("profile",id,v));
 const visible=d.visible??defaults.visible;if(!Array.isArray(visible))throw Error("Invalid visible groups");
 for(const id of groupIds)if(visible.includes(id)!==defaults.visible.includes(id))out.push(row("visible",id,visible.includes(id)));
 for(const id of d.drinkFavourites??[])out.push(row("favourite",id,true));
 const prefs=nutritionPreferences(d.nutritionPreferences);
 if(!same(prefs.pins,DEFAULT_PINS))out.push(row("pins","pins",prefs.pins));
 for(const [id,v] of Object.entries(prefs.rounding))if(v!==DEFAULT_ROUNDING[id])out.push(row("rounding",id,v));
 if(!prefs.estimates)out.push(row("estimates","estimates",false));
 return out;
}
function cronoRows(d){
 const out=[];if(!Array.isArray(d.foods??[]))throw Error("Invalid imported food history");
 for(const v of d.foods??[]){if(typeof v?.id!=="string"||!v.id)throw Error("Invalid imported food ID");out.push(row("food",v.id,v));}
 for(const type of ["days","aliases","mealAliases","overrides"])for(const [key,value] of Object.entries(d[type]??{}))out.push(row(type,key,value));
 if(d.threshold!=null)out.push(row("threshold","threshold",d.threshold));return out;
}
export function nutritionSyncRows(storage,collection){
 const key=NUTRITION_SYNC[collection];let rows;
 if(collection==="foodLogs")rows=read(storage,key,[]).filter(publicFood);
 else if(collection==="foodLibrary")rows=libRows(read(storage,key,{}));
 else if(collection==="drinkPresets"){const d=drinkPresets(read(storage,key,{})),base=drinkPresets();rows=DRINKS.flatMap(([k])=>d[k].flatMap((v,i)=>same(v,base[k][i])?[]:[row("drink",k+":"+i,v)]));}
 else if(collection==="cronometer")rows=cronoRows(read(storage,key,{}));
 else throw Error("Unknown nutrition collection");
 return normalizeRecords(rows).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
}
export function decodeNutritionRows(collection,rows){
 normalizeRecords(rows);
 if(collection==="foodLogs"){if(rows.some(r=>!publicFood(r)||typeof r.id!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(r.day)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)||!Number.isFinite(r.timestamp)))throw Error("Invalid food log");return rows;}
 const lib=defaultLibrary(),prefs=nutritionPreferences(),drinks=drinkPresets(),crono={...cronoDefault,foods:[],days:{},aliases:{},mealAliases:{},overrides:{}};
 for(const r of rows){
  const {type,key,value:v}=r;if(typeof key!=="string"||!key||r.id!==row(type,key,v).id||["__proto__","prototype","constructor"].includes(key))throw Error("Invalid nutrition sync record");
  if(collection==="foodLibrary"){
   if(["ingredients","presets","collections","batches","foodLearning"].includes(type)&&object(v)&&v.id===key)lib[type].push(v);
   else if(type==="profile"&&object(v))lib.nutritionProfiles[key]=v;
   else if(type==="visible"&&groupIds.includes(key)&&typeof v==="boolean")lib.visible=v?[...new Set([...lib.visible,key])]:lib.visible.filter(id=>id!==key);
   else if(type==="favourite"&&/^(coffee|tea|juice|fizzy|water):[012]$/.test(key)&&v===true)lib.drinkFavourites.push(key);
   else if(type==="pins"&&key==="pins"&&Array.isArray(v)&&same(nutritionPreferences({pins:v}).pins,v))prefs.pins=v;
   else if(type==="rounding"&&Object.hasOwn(DEFAULT_ROUNDING,key)&&nutritionPreferences({rounding:{[key]:v}}).rounding[key]===v)prefs.rounding[key]=v;
   else if(type==="estimates"&&key==="estimates"&&v===false)prefs.estimates=false;
   else throw Error("Invalid food library sync record");
  }else if(collection==="drinkPresets"){
   const [k,i]=key.split(":");if(type!=="drink"||!Object.hasOwn(drinks,k)||!/^[012]$/.test(i)||!object(v)||!same(drinkPresets({[k]:Array.from({length:3},(_,j)=>j===Number(i)?v:null)})[k][Number(i)],v))throw Error("Invalid drink preset");drinks[k][Number(i)]=v;
  }else if(collection==="cronometer"){
   if(type==="food"&&object(v)&&v.id===key)crono.foods.push(v);
   else if(type==="days"&&object(v))crono.days[key]=v;
   else if(["aliases","mealAliases","overrides"].includes(type)&&typeof v==="string")crono[type][key]=v;
   else if(type==="threshold"&&key==="threshold"&&typeof v==="number"&&Number.isFinite(v)&&v>=0)crono.threshold=v;
   else throw Error("Invalid imported nutrition record");
  }else throw Error("Unknown nutrition collection");
 }
 if(collection==="foodLibrary")return {...lib,nutritionPreferences:prefs};
 if(collection==="drinkPresets")return drinks;
 return crono;
}
export function nutritionSyncValue(storage,collection,records){
 const decoded=decodeNutritionRows(collection,records);
 if(collection==="foodLogs"){
  const unrelated=read(storage,NUTRITION_SYNC.foodLogs,[]).filter(r=>!publicFood(r));
  const ids=new Set(unrelated.map(r=>String(r.id)));if(decoded.some(r=>ids.has(String(r.id))))throw Error("Food ID overlaps a private or unrelated log; sync paused");
  return [...unrelated,...decoded].sort((a,b)=>b.timestamp-a.timestamp);
 }
 if(collection==="foodLibrary"||collection==="cronometer")return {...read(storage,NUTRITION_SYNC[collection],{}),...decoded};
 return decoded;
}
export const NUTRITION_EVENTS={foodLogs:"ft-quick-log-changed",foodLibrary:FOOD_LIBRARY_EVENT,drinkPresets:DRINK_PRESETS_EVENT,cronometer:CRONO_EVENT};
