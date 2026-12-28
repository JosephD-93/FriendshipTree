// Shared server/app validation: no browser APIs or native dependencies.
import {importIdentity,normaliseRecord} from "./travelTimeModel.js";
import {RECIPE_FIELDS,makeRecipePreset} from "./recipeNutrition.js";
import {GROUPS,defaultLibrary} from "./foodLibrary.js";
import {makeGymRoutine} from "./gymRoutines.js";
import {hasMealIcon} from "./mealIcons.js";
export const EXTRA_TYPES=["recipe","nutrition","workout","habit"];
export const isExtra=r=>EXTRA_TYPES.includes(r?.type);
const clean=(x,max=200)=>{if(typeof x!=="string"||!x.trim()||x.trim().length>max)throw Error("Missing or invalid text field");return x.trim()};
const lower=x=>String(x||"").trim().toLowerCase();
const num=(x,min,max)=>{if(typeof x!=="number"||!Number.isFinite(x)||x<min||x>max)throw Error("Invalid numeric value");return x};
const obj=x=>x&&typeof x==="object"&&!Array.isArray(x);
const id=(type,parts)=>"import-"+type+":"+importIdentity(JSON.stringify(parts));
const icon=x=>{if(x==null)return "meal";if(!hasMealIcon(x))throw Error("Unknown meal icon");return x;};
const fields=(raw,allowed,max)=>{if(raw==null)return {};if(!obj(raw))throw Error("Expected numeric fields");const values={};for(const [k,v] of Object.entries(raw)){if(!allowed.includes(k))throw Error("Unknown measurement: "+k);values[k]=num(v,0,max)}return Object.fromEntries(Object.entries(values).sort(([a],[b])=>a.localeCompare(b)));};
const nutrients=raw=>fields(raw,RECIPE_FIELDS.map(x=>x[0]),1000000);
const portions=raw=>fields(raw,GROUPS.map(x=>x[0]),1000);
export function normaliseExtra(r){
 const name=clean(r.name,r.type==="workout"?80:200);
 if(r.type==="recipe"){
  if(!Array.isArray(r.ingredients)||!r.ingredients.length||r.ingredients.length>100)throw Error("Recipe requires 1–100 weighed ingredients");
  const ingredients=r.ingredients.map(x=>{const n=clean(x.name);if(!["g","ml"].includes(x.unit))throw Error("Ingredient units must be g or ml");return {name:n,amount:num(x.amount,.001,100000),unit:x.unit}});
  return {type:r.type,id:id(r.type,[lower(name)]),name,ingredients,servings:num(r.servings,.001,1000),icon:icon(r.icon),portions:portions(r.portions)};
 }
 if(r.type==="nutrition"){
  const at=normaliseRecord({type:"timezone",at:r.at,zone:r.zone}),mealCategory=r.mealCategory;
  if(!["breakfast","lunch","dinner","snack"].includes(mealCategory))throw Error("Choose a meal category");
  const nutrition=nutrients(r.nutrition),source=Object.keys(nutrition).length?clean(r.nutritionSource,200):"";
  if(Object.keys(nutrition).length&&typeof r.estimated!=="boolean")throw Error("Mark nutrition as estimated or source-reported");
  return {type:r.type,id:id(r.type,[lower(name),at.atMs,mealCategory]),name,at:at.at,zone:at.zone,mealCategory,nutrition,nutritionSource:source,estimated:r.estimated===true,portions:portions(r.portions),icon:icon(r.icon)};
 }
 if(r.type==="workout"){
  if(!Array.isArray(r.exercises))throw Error("Workout requires exercises");
  // Routine targets only. No exercise journal or completed sets are created.
  const exercises=r.exercises.map(e=>{const out={name:clean(e.name,100),loadType:e.loadType,kg:e.loadType==="bodyweight"?null:num(e.kg,0,1000),reps:num(e.reps,1,500)};if(e.repMin!=null||e.repMax!=null){out.repMin=num(e.repMin,1,500);out.repMax=num(e.repMax,1,500)}return out;});
  const routine=makeGymRoutine({id:id(r.type,[lower(name)]),name,exercises,restSeconds:r.restSeconds??90,step:r.step??2.5});
  return {type:r.type,...routine};
 }
 if(r.type==="habit"){
  if(r.habits!==undefined){
   if(r.listName!=null||r.target!=null||r.unit!=null)throw Error("Choose a new habit list or a single habit, not both");
   if(!Array.isArray(r.habits)||!r.habits.length||r.habits.length>30)throw Error("Habit list requires 1–30 targets");
   const listName=clean(name,80),habits=r.habits.map(h=>{if(!obj(h)||Object.keys(h).some(k=>!["label","target","unit"].includes(k)))throw Error("Invalid habit target");return {label:clean(h.label,100),target:num(h.target,.001,100000),unit:clean(h.unit,40)};});
   if(new Set(habits.map(h=>lower(h.label))).size!==habits.length)throw Error("Repeated habit name");
   return {type:r.type,id:id("habit-list",[lower(listName)]),name:listName,habits};
  }
  const listName=clean(r.listName,120),unit=clean(r.unit,40),target=num(r.target,.001,100000);
  return {type:r.type,id:id(r.type,[lower(listName),lower(name)]),name,listName,target,unit};
 }
 throw Error("Unsupported record type");
}
export function extraObject(r){
 if(r.type==="recipe")return makeRecipePreset({id:r.id,name:r.name,icon:r.icon,rows:r.ingredients,servings:r.servings,portions:r.portions,groupPortionsMode:"manual"});
 if(r.type==="workout"){const {type,...routine}=r;return routine;}
 if(r.type==="habit"&&Array.isArray(r.habits))return {id:r.id,name:r.name,icon:"📋",color:"#10b981",categories:r.habits.map(h=>({id:id("habit-item",[r.id,lower(h.label)]),label:h.label,icon:"✓",target:h.target,unit:h.unit,pointsPerServing:0,pointsPerOverServing:0}))};
 if(r.type==="habit")return {id:r.id,label:r.name,icon:"✓",target:r.target,unit:r.unit,pointsPerServing:0,pointsPerOverServing:0};
 if(r.type==="nutrition"){
  const has=Object.keys(r.nutrition).length>0;
  return {id:r.id,kind:r.mealCategory==="snack"?"snack":"meal",mealCategory:r.mealCategory,day:r.at.slice(0,10),time:r.at.slice(11,16),timestamp:Date.parse(r.at),note:r.name,iconId:r.icon,portions:r.portions,nutrition:r.nutrition,...(has?{recipeReference:{partial:{},estimated:r.estimated?Object.fromEntries(Object.keys(r.nutrition).map(k=>[k,1])):{},direct:r.estimated?{}:r.nutrition,sources:[{name:r.name,source:r.nutritionSource,matchQuality:r.estimated?"equivalent":"direct"}]}}:{})};
 }
 throw Error("Unsupported extra record");
}
const read=(storage,k,defaultValue)=>{const raw=storage.getItem(k);return raw===null?defaultValue:JSON.parse(raw)};
export function readExtraState(storage){
 const lib=read(storage,"ft_food_library_v1",defaultLibrary()),logs=read(storage,"ft_quick_log_v1",[]),routines=read(storage,"ft_gym_routines_v1",[]),lists=read(storage,"ft_health_lists",[]);
 if(!obj(lib)||![lib.presets,logs,routines,lists].every(Array.isArray))throw Error("Existing records need review before import");
 return {library:lib,logs,routines,lists};
}
// Exact content comparison independent of property order.
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
export const sameExtra=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export function planExtra(r,state={}){
 const value=extraObject(r),newList=r.type==="habit"&&Array.isArray(r.habits);
 if(newList){const lists=state.lists||[],existing=lists.find(l=>l.id===r.id);if(existing)return {row:r,status:sameExtra(existing,value)?"duplicate":"conflict"};return {row:r,status:lists.some(l=>lower(l.name)===lower(r.name))?"conflict":"new"};}
 const list=r.type==="habit"?(state.lists||[]).filter(l=>lower(l.name)===lower(r.listName)):null;
 if(list&&list.length!==1)return {row:r,status:"conflict",reason:"Choose an existing, uniquely named habit list: "+r.listName};
 const items=r.type==="recipe"?state.library?.presets||[]:r.type==="nutrition"?state.logs||[]:r.type==="workout"?state.routines||[]:list[0].categories||[];
 const existing=items.find(x=>x.id===r.id);
 if(existing)return {row:r,status:sameExtra(existing,value)?"duplicate":"conflict"};
 // Same named recipe/routine/habit with a different ID needs manual review.
 if(r.type!=="nutrition"&&items.some(x=>lower(x.name||x.label)===lower(r.name)))return {row:r,status:"conflict",reason:"An existing item has the same name"};
 return {row:r,status:"new"};
}
export function addImportedHabits(lists,rows){
 let next=lists;
 for(const r of rows){if(r.type!=="habit"||planExtra(r,{lists:next}).status!=="new")continue;
 if(Array.isArray(r.habits)){next=[...next,extraObject(r)];continue;}
 next=next.map(l=>lower(l.name)===lower(r.listName)?{...l,categories:[...(l.categories||[]),extraObject(r)]}:l);}
 return next;
}
