import {importIdentity,normaliseRecord,zonedParts} from "./travelTimeModel.js";
import {makeRecipePreset,RECIPE_FIELDS} from "./recipeNutrition.js";
import {makeGymRoutine} from "./gymRoutines.js";
export const EXTENDED_TYPES=["food","recipe","workout","habit"];
export const isExtendedImport=r=>EXTENDED_TYPES.includes(r?.type);
const text=(v,max,label)=>{if(typeof v!=="string"||!v.trim()||v.trim().length>max)throw Error("Enter "+label+" (up to "+max+" characters).");return v.trim();};
const num=(v,min,max,label,int=false)=>{if(typeof v!=="number"||!Number.isFinite(v)||v<min||v>max||int&&!Number.isInteger(v))throw Error("Invalid "+label+".");return v;};
const arr=(v,min,max,label)=>{if(!Array.isArray(v)||v.length<min||v.length>max)throw Error("Invalid "+label+" count.");return v;};
const key=v=>v.trim().toLowerCase().replace(/\s+/g," ");
const identifier=(type,parts)=>"import-"+type+":"+importIdentity(JSON.stringify(parts));
const shape=(v,allowed)=>{if(!v||typeof v!=="object"||Array.isArray(v)||Object.keys(v).some(k=>!allowed.includes(k)))throw Error("Unexpected import fields.");};
const nutritionKeys=new Set(RECIPE_FIELDS.map(x=>x[0]));
function nutrition(raw){
 if(raw==null)return {};
 if(typeof raw!=="object"||Array.isArray(raw))throw Error("Invalid nutrient amounts.");
 const result={};
 for(const [k,v] of Object.entries(raw).sort(([a],[b])=>a.localeCompare(b))){if(!nutritionKeys.has(k))throw Error("Unknown nutrient: "+k);result[k]=num(v,0,10000000,k);}
 return result;
}
export function normaliseExtendedImport(r){
 const type=r?.type;
 if(type==="food"){
  shape(r,["type","id","name","at","zone","mealCategory","nutrition","nutritionSource","nutritionEstimated"]);
  const name=text(r.name,200,"food name"),at=text(r.at,40,"consumption timestamp"),zone=text(r.zone,100,"timezone");
  const stamp=normaliseRecord({type:"timezone",at,zone}),mealCategory=r.mealCategory;
  if(!["breakfast","lunch","dinner","snack"].includes(mealCategory))throw Error("Choose a meal category.");
  const nutrients=nutrition(r.nutrition),nutritionSource=Object.keys(nutrients).length?text(r.nutritionSource,200,"nutrient source"):"";
  if(Object.keys(nutrients).length&&typeof r.nutritionEstimated!=="boolean")throw Error("Mark nutrient values as estimated or supplied.");
  return {type,id:identifier(type,[key(name),stamp.atMs,mealCategory]),name,at,zone,mealCategory,nutrition:nutrients,nutritionSource,nutritionEstimated:Object.keys(nutrients).length?r.nutritionEstimated:false};
 }
 if(type==="recipe"){
  shape(r,["type","id","name","servings","ingredients"]);
  const name=text(r.name,200,"recipe name"),servings=num(r.servings,0.01,1000,"servings");
  const ingredients=arr(r.ingredients,1,100,"ingredient").map(i=>{shape(i,["name","amount","unit"]);if(!["g","ml"].includes(i.unit))throw Error("Confirm ingredient weight or volume in g or ml.");return {name:text(i.name,200,"ingredient name"),amount:num(i.amount,.001,1000000,"ingredient quantity"),unit:i.unit};});
  return {type,id:identifier(type,[key(name)]),name,servings,ingredients};
 }
 if(type==="workout"){
  shape(r,["type","id","name","exercises","restSeconds","step"]);
  const name=text(r.name,80,"routine name"),exercises=arr(r.exercises,1,12,"exercise").map(e=>{
   shape(e,["name","loadType","kg","reps","repMin","repMax"]);if(!["external","assisted","bodyweight"].includes(e.loadType))throw Error("Choose exercise load type.");
   const kg=e.loadType==="bodyweight"?null:num(e.kg,0,1000,"weight or assistance");
   if(e.loadType==="bodyweight"&&e.kg!=null)throw Error("Bodyweight exercise cannot have a separate load.");
   const reps=num(e.reps,1,500,"repetitions",true),range=e.repMin!=null||e.repMax!=null?{repMin:num(e.repMin,1,500,"minimum repetitions",true),repMax:num(e.repMax,1,500,"maximum repetitions",true)}:{};
   return {name:text(e.name,100,"exercise name"),loadType:e.loadType,kg,reps,...range};
  });
  const id=identifier(type,[key(name)]),native=makeGymRoutine({id,name,exercises,restSeconds:r.restSeconds??90,step:r.step??2.5});
  return {type,...native};
 }
 if(type==="habit"){
  shape(r,["type","id","name","habits"]);
  const name=text(r.name,80,"habit list name"),habits=arr(r.habits,1,30,"habit").map(h=>{
   shape(h,["label","target","unit"]);return {label:text(h.label,100,"habit name"),target:num(h.target,.01,100000,"daily target"),unit:text(h.unit,40,"unit")};
  });
  if(new Set(habits.map(h=>key(h.label))).size!==habits.length)throw Error("Repeated habit name.");
  return {type,id:identifier(type,[key(name)]),name,habits};
 }
 throw Error("Unsupported expanded import.");
}
export function extendedNative(row){
 if(row.type==="food"){
  const timestamp=Date.parse(row.at),p=zonedParts(timestamp,row.zone),n=row.nutrition,estimated=row.nutritionEstimated;
  return {id:row.id,kind:row.mealCategory==="snack"?"snack":"meal",day:p.day,time:p.time,timestamp,note:row.name,mealCategory:row.mealCategory,iconId:"meal",nutrition:n,importedNutritionSource:row.nutritionSource,importedNutritionEstimated:estimated,...(Object.keys(n).length?{recipeReference:{partial:{},estimated:estimated?Object.fromEntries(Object.keys(n).map(k=>[k,1])):{},direct:estimated?{}:{...n},sources:[{name:row.name,source:row.nutritionSource}]}}:{})};
 }
 if(row.type==="recipe")return makeRecipePreset({id:row.id,name:row.name,icon:"meal",rows:row.ingredients.map(i=>({...i,profile:null})),servings:row.servings});
 if(row.type==="workout")return makeGymRoutine(row);
 if(row.type==="habit")return {id:row.id,name:row.name,icon:"📋",color:"#10b981",categories:row.habits.map(h=>({id:identifier("habit-item",[row.id,key(h.label)]),label:h.label,icon:"⭐",target:h.target,unit:h.unit,pointsPerServing:0,pointsPerOverServing:0}))};
 throw Error("Unsupported expanded import.");
}
const storageArray=(s,k)=>{const raw=s.getItem(k);const rows=raw===null?[]:JSON.parse(raw);if(!Array.isArray(rows)||rows.some(r=>!r||typeof r.id!=="string"))throw Error("Invalid stored "+k);return rows;};
export function readExtendedImportState(storage,records){
 const types=new Set(records?records.map(r=>r.type):EXTENDED_TYPES),out={};
 if(types.has("recipe")){
  const raw=storage.getItem("ft_food_library_v1"),library=raw===null?{}:JSON.parse(raw);
  if(!library||typeof library!=="object"||Array.isArray(library)||library.presets!=null&&(!Array.isArray(library.presets)||library.presets.some(r=>!r||typeof r.id!=="string")))throw Error("Invalid food library.");
  out.recipe=library.presets||[];
 }
 for(const [type,k] of [["food","ft_quick_log_v1"],["workout","ft_gym_routines_v1"],["habit","ft_health_lists"]])if(types.has(type))out[type]=storageArray(storage,k);
 return out;
}

const stable=v=>v&&typeof v==="object"?Array.isArray(v)?v.map(stable):Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const equal=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
export function planExtendedImport(row,state={}){
 const rows=state[row.type]||[],expected=extendedNative(row),existing=rows.find(r=>r.id===row.id);
 if(existing)return {row,status:equal(existing,expected)?"duplicate":"conflict"};
 if(row.type!=="food"&&rows.some(r=>typeof r.name==="string"&&key(r.name)===key(row.name)))return {row,status:"conflict"};
 return {row,status:"new"};
}
export function extendedAdditions(rows,state,now=Date.now()){
 const plan=rows.map(r=>planExtendedImport(r,state));
 if(plan.some(p=>p.status==="conflict"))throw Error("A matching record has changed. Review again.");
 const additions=plan.filter(p=>p.status==="new").map(p=>extendedNative(p.row));
 if(rows[0]?.type==="food"&&additions.some(a=>a.timestamp>now))throw Error("Food consumption must already have happened.");
 return additions;
}
