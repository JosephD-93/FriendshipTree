import {markBackupMutation} from "../services/backupMutationJournal.js";
import {RECIPE_FIELDS} from "./recipeNutrition.js";
import {MEAL_CHOICES,hasMealIcon} from "./mealIcons.js";
// Food identities, portions and collections are separate from consumption records.
export const FOOD_LIBRARY_KEY="ft_food_library_v1",FOOD_LIBRARY_EVENT="ft-food-library-changed";
export const GROUPS=[
 ["beans","Beans and legumes",3],["berries","Berries",1],["fruit","Other fruits",3],["cruciferous","Cruciferous vegetables",1],["greens","Leafy greens",2],["vegetables","Other vegetables",2],["flax","Flaxseed",1],["nuts","Nuts and seeds",1],["spices","Herbs and spices",1],["grains","Whole grains",3],["beverages","Beverages",5],
 ["eggs","Eggs"],["fish","Fish"],["shellfish","Shellfish"],["poultry","Poultry"],["meat","Red meat"],["processed","Processed meat"],["dairy","Dairy"],["refined","Refined grains"],["oils","Oils and fats"],["sugar","Added sugars"],["alcohol","Alcohol"]];
export const MEALS=MEAL_CHOICES;
export const defaultLibrary=()=>({visible:GROUPS.filter(g=>g[2]).map(g=>g[0]),ingredients:[],presets:[],drinkFavourites:[],collections:[],batches:[],foodLearning:[],nutritionProfiles:{}});
export function readFoodLibrary(storage=localStorage){try{const d=JSON.parse(storage.getItem(FOOD_LIBRARY_KEY)||"null");return {...defaultLibrary(),...d,visible:Array.isArray(d?.visible)?d.visible:defaultLibrary().visible,ingredients:Array.isArray(d?.ingredients)?d.ingredients:[],presets:Array.isArray(d?.presets)?d.presets:[],drinkFavourites:Array.isArray(d?.drinkFavourites)?d.drinkFavourites:[],collections:Array.isArray(d?.collections)?d.collections:[],batches:Array.isArray(d?.batches)?d.batches:[],foodLearning:Array.isArray(d?.foodLearning)?d.foodLearning:[],nutritionProfiles:d?.nutritionProfiles&&typeof d.nutritionProfiles==="object"&&!Array.isArray(d.nutritionProfiles)?d.nutritionProfiles:{}}}catch{return defaultLibrary()}}
export function saveFoodLibrary(data,storage=localStorage){const before=storage.getItem(FOOD_LIBRARY_KEY),raw=JSON.stringify(data);storage.setItem(FOOD_LIBRARY_KEY,raw);markBackupMutation(FOOD_LIBRARY_KEY,before,raw,storage);if(typeof window!=="undefined")window.dispatchEvent(new Event(FOOD_LIBRARY_EVENT))}
export const toggleMember=(list,id)=>list.includes(id)?list.filter(x=>x!==id):[...list,id];
export const dailyDozen=()=>({id:"daily-dozen",name:"Daily Dozen (food and drink)",period:"day",source:"https://nutritionfacts.org/daily-dozen/",targets:Object.fromEntries(GROUPS.filter(g=>g[2]).map(([id,,target])=>[id,target]))});
export const positive=n=>Number.isFinite(Number(n))&&Number(n)>0;
export const NUTRIENT_FIELDS=RECIPE_FIELDS;
const nonnegative=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
export function normalisePortions(raw={}){
 const out={};for(const [id,value] of Object.entries(raw||{})){if(!GROUPS.some(g=>g[0]===id)||value===""||value==null)continue;const n=Number(value);if(!nonnegative(n))throw Error("Enter non-negative portions");if(n>0)out[id]=n}return out;
}
export function normaliseNutrition(raw={}){
 const out={};for(const [id] of NUTRIENT_FIELDS){const v=raw?.[id];if(v===""||v==null)continue;const n=Number(v);if(!nonnegative(n))throw Error("Enter non-negative nutrient amounts");out[id]=n}return out;
}
const scaleValues=(obj,scale)=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,v*Number(scale)]));
export function mealSnapshot(preset,ingredients,scale=1){
 if(!positive(scale)||!preset?.name?.trim())throw Error("Choose a meal and valid portion");
 const out={presetId:preset.id,iconId:preset.icon,ingredients:(preset.ingredients||[]).map(r=>{const item=ingredients.find(i=>i.id===r.id);if(!item||!positive(r.portions)||!positive(item.amount))throw Error("Check ingredient portions");return {id:item.id,name:item.name,group:item.group,amount:Number(item.amount)*Number(r.portions)*Number(scale),unit:item.unit,portions:Number(r.portions)*Number(scale),source:item.source||"manual",sourceKey:item.sourceKey||null}})};
 if(Object.hasOwn(preset,"portions"))out.portions=scaleValues(normalisePortions(preset.portions),scale);
 if(preset.nutrition)out.nutrition=scaleValues(normaliseNutrition(preset.nutrition),scale);
 if(preset.nutritionProvenance&&!preset.recipe)out.recipeReference={partial:scaleValues(normaliseNutrition(preset.nutritionProvenance.partial),scale),estimated:{...preset.nutritionProvenance.estimated},direct:scaleValues(normaliseNutrition(preset.nutritionProvenance.direct),scale),...(preset.nutritionProvenance.reference?{reference:preset.nutritionProvenance.reference,quality:preset.nutritionProvenance.quality}:{} )};
 if(preset.recipe)out.recipeSnapshot={...preset.recipe,rows:preset.recipe.rows.map(r=>({...r}))};
 if(preset.recipe)out.recipeReference={partial:scaleValues(normaliseNutrition(preset.recipe.partial),scale),estimated:{...preset.recipe.estimated},direct:scaleValues(normaliseNutrition(preset.recipe.direct),scale),servingsEaten:Number(scale),recipeServings:preset.recipe.servings,sourceUrl:preset.recipe.sourceUrl||"",...(preset.recipe.reference?{reference:preset.recipe.reference,quality:preset.recipe.quality}:{}),ingredientCount:preset.recipe.ingredientCount,coverage:{...preset.recipe.coverage},sources:preset.recipe.rows.map(r=>({name:r.name,amount:r.amount*Number(scale)/preset.recipe.servings,unit:r.unit,source:r.profile?.source||null,sourceId:r.profile?.sourceId||null,url:r.profile?.url||null,matchQuality:r.matchQuality||"direct",equivalentSource:r.equivalentProfile?.source||null,equivalentSourceId:r.equivalentProfile?.sourceId||null,equivalentUrl:r.equivalentProfile?.url||null}))};
 if(Array.isArray(preset.components))out.components=preset.components.map(x=>({...x}));
 return out;
}
export function logPortions(log){
 const totals={};
 if(Object.hasOwn(log,"portions"))return normalisePortions(log.portions);
 for(const i of log.ingredients||[])if(positive(i.portions)&&GROUPS.some(g=>g[0]===i.group))totals[i.group]=(totals[i.group]||0)+Number(i.portions);
 if(log.kind==="drink"&&positive(log.ml)&&["coffee","tea","water","juice"].includes(log.drinkKey))totals.beverages=(totals.beverages||0)+Number(log.ml)/250;
 return totals;
}
export function groupTotals(logs,from,to){const totals={};for(const log of logs){if(log.day<from||log.day>to)continue;for(const [id,n] of Object.entries(logPortions(log)))totals[id]=(totals[id]||0)+n}return totals}
export function logNutrition(log){return normaliseNutrition({kcal:log.kcal,...log.nutrition})}
export function dayNutrition(logs,day){const amounts={},counts={};const rows=logs.filter(r=>r.day===day);for(const r of rows)for(const [id,n] of Object.entries(logNutrition(r))){amounts[id]=(amounts[id]||0)+n;counts[id]=(counts[id]||0)+1}return {amounts,counts,entries:rows.length}}
export function reviseMealLog(rows,id,day,portions,nutrition){
 const row=rows.find(r=>r.id===id&&r.day===day&&["meal","snack"].includes(r.kind));
 if(!row)throw Error("Meal not found");
 const next={...row,portions:normalisePortions(portions),nutrition:normaliseNutrition(nutrition)};
 if(row.recipeReference){const ref={...row.recipeReference};for(const key of ["partial","estimated","direct"]){ref[key]={...ref[key]};for(const [id] of NUTRIENT_FIELDS)if(next.nutrition[id]!==logNutrition(row)[id])delete ref[key][id]}next.recipeReference=ref;}
 return rows.map(r=>r===row?next:r);
}
export function presetFromLog(log,id,name){
 if(!["meal","snack"].includes(log.kind)||!name?.trim()||!id)throw Error("Choose a name for the preset");
 return {id,name:name.trim().slice(0,200),icon:log.iconId||"meal",kind:log.kind,ingredients:[],portions:logPortions(log),nutrition:logNutrition(log),...(log.recipeReference?{nutritionProvenance:{partial:{...log.recipeReference.partial},estimated:{...log.recipeReference.estimated},direct:{...log.recipeReference.direct},...(log.recipeReference.reference?{reference:log.recipeReference.reference,quality:log.recipeReference.quality}:{} )}}:{}),components:(log.components||[]).map(x=>({...x})),favourite:false};
}
export function collectionStart(day,period){if(period!=="week")return day;const d=new Date(day+"T12:00:00");d.setDate(d.getDate()-(d.getDay()+6)%7);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}

 // Names are independent of the icon type. A composed meal is one consumption
 // record; its sides are not separately counted as meals or invented nutrients.
export function namedMealComponents(main,sides=[]){
 const normalise=(value,role)=>{
  if(!value||!hasMealIcon(value.icon)||typeof value.name!=="string"||!value.name.trim())throw Error("Choose an icon and name each dish");
  return {iconId:value.icon,name:value.name.trim().slice(0,200),role};
 };
 if(!Array.isArray(sides)||sides.length>30)throw Error("Too many side dishes");
 const parts=[normalise(main,"main"),...sides.map(s=>normalise(s,"side"))];
 return {iconId:parts[0].iconId,components:parts,description:parts.map(x=>x.name).join(" + ")};
}
