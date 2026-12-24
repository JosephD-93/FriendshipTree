import {packageServingChoices} from "./foodServingModel.js";
import {declaredIngredientComposition,declaredCompositionFromText} from "./preparedFoodComposition.js";
// Nutrient amounts are per 100 g (or explicitly per 100 ml) in these units.
// IDs, rather than translated nutrient names, identify USDA fields.
import {EXTRA_NUTRIENTS} from "./nutrientGroups.js";
export const RECIPE_NUTRIENTS=[
 ["kcal","Energy","kcal",1008,"energy-kcal"],["protein","Protein","g",1003,"proteins"],["carbs","Carbohydrate","g",1005,"carbohydrates"],["fat","Fat","g",1004,"fat"],["fiber","Fibre","g",1079,"fiber"],["sugar","Sugar","g",2000,"sugars"],["saturated","Saturated fat","g",1258,"saturated-fat"],["monounsaturated","Monounsaturated fat","g",1292,"monounsaturated-fat"],["polyunsaturated","Polyunsaturated fat","g",1293,"polyunsaturated-fat"],
 ["sodium","Sodium","mg",1093,"sodium"],["calcium","Calcium","mg",1087,"calcium"],["iron","Iron","mg",1089,"iron"],["magnesium","Magnesium","mg",1090,"magnesium"],["phosphorus","Phosphorus","mg",1091,"phosphorus"],["potassium","Potassium","mg",1092,"potassium"],["zinc","Zinc","mg",1095,"zinc"],["copper","Copper","mg",1098,"copper"],["manganese","Manganese","mg",1101,"manganese"],["selenium","Selenium","µg",1103,"selenium"],["vitaminA","Vitamin A (RAE)","µg",1106,null],["vitaminC","Vitamin C","mg",1162,"vitamin-c"],["vitaminD","Vitamin D","µg",1114,"vitamin-d"],["vitaminE","Vitamin E","mg",1109,"vitamin-e"],["vitaminK","Vitamin K","µg",1185,"vitamin-k"],["b1","Thiamin (B1)","mg",1165,"vitamin-b1"],["b2","Riboflavin (B2)","mg",1166,"vitamin-b2"],["b3","Niacin (B3)","mg",1167,"vitamin-pp"],["b5","Pantothenic acid (B5)","mg",1170,"pantothenic-acid"],["b6","Vitamin B6","mg",1175,"vitamin-b6"],["folate","Folate (total)","µg",1177,null],["b12","Vitamin B12","µg",1178,"vitamin-b12"],["choline","Choline","mg",1180,null],["cholesterol","Cholesterol","mg",1253,"cholesterol"],...EXTRA_NUTRIENTS];
export const RECIPE_FIELDS=RECIPE_NUTRIENTS.map(([id,label,unit])=>[id,label,unit]);
const number=v=>v==null||v===""||typeof v==="boolean"?null:Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
const masses={g:1,mg:0.001,ug:0.000001};
const unitKey=s=>String(s||"").toLowerCase().replace(/[µμ]/g,"u").replace(/mcg/g,"ug").trim();
export function convertNutrient(value,from,to){
 const n=number(value),a=unitKey(from),b=unitKey(to);if(n===null)return null;
 if(a===b)return n;if(a==="kj"&&b==="kcal")return n/4.184;
 if(masses[a]&&masses[b])return n*masses[a]/masses[b];return null;
}
export function usdaProfile(food){
 const id=String(food?.fdcId||"");if(!/^\d+$/.test(id)||!food.description)return null;
 const nutrients={};
 for(const [key,,unit,nid] of RECIPE_NUTRIENTS){
  if(nid==null)continue;
  const row=(food.foodNutrients||[]).find(r=>Number(r.nutrient?.id??r.nutrientId)===nid);
  if(!row)continue;const n=convertNutrient(row.amount??row.value,row.nutrient?.unitName??row.unitName,unit);if(n!==null)nutrients[key]=n;
 }
 // Some Foundation foods use metabolizable energy calculated by Atwater factors.
 if(nutrients.kcal===undefined){for(const nid of [2048,2047]){const row=(food.foodNutrients||[]).find(r=>Number(r.nutrient?.id??r.nutrientId)===nid);if(row){const n=convertNutrient(row.amount??row.value,row.nutrient?.unitName??row.unitName,"kcal");if(n!==null){nutrients.kcal=n;break}}}}
 return {id:"usda:"+id,source:"USDA FoodData Central",sourceId:id,url:"https://fdc.nal.usda.gov/food-details/"+id+"/nutrients",name:food.description,detail:food.dataType||"",basis:"g",nutrients,updatedAt:new Date().toISOString()};
}
export function openFoodProfile(product){
 const id=String(product?.code||"");if(!/^\d{4,24}$/.test(id)||!product.product_name)return null;
 const n=product.nutriments||{},nutrients={};
 for(const [key,,unit,,field] of RECIPE_NUTRIENTS){if(!field)continue;const v=convertNutrient(n[field+"_100g"],key==="kcal"?"kcal":"g",unit);if(v!==null)nutrients[key]=v}
 if(nutrients.kcal===undefined){const v=convertNutrient(n.energy_100g,"kJ","kcal");if(v!==null)nutrients.kcal=v}
 // OFF uses _100g for its per-100-g or per-100-ml normalization.
 // User must confirm the actual basis printed on the label; never infer density.
 const declared=declaredIngredientComposition(product.ingredients)||declaredCompositionFromText(product.ingredients_text);
 return { ...(declared?{composition:declared.rows,compositionSource:declared.source}:{}),portionChoices:packageServingChoices(product),id:"off:"+id,source:"Open Food Facts",sourceId:id,url:"https://world.openfoodfacts.org/product/"+id,name:product.product_name,detail:product.brands||"",basis:null,nutrients,updatedAt:new Date().toISOString(),license:"ODbL"};
}
import {combineReference,cleanReference,EMPTY_CALC} from "./compositeNutrition.js";
export function calculateRecipe(rows,servings=1,reference=null){
 const count=Number(servings);if(!Number.isFinite(count)||count<=0)throw Error("Enter a positive number of servings");
 if(!Array.isArray(rows))throw Error("Add at least one ingredient");if(!rows.length){if(reference&&Object.keys(cleanReference(reference).values).length)return combineReference({...EMPTY_CALC,servings:count},reference);throw Error("Add at least one ingredient or a known per-serving reference");}
 const totals={},coverage={},missing=[],estimated={},direct={};
 for(const row of rows){
  const amount=number(row.amount);if(amount===null||amount<=0||!["g","ml"].includes(row.unit))throw Error("Confirm the weight or volume for "+(row.name||"each ingredient"));
  const profile=row.profile?.basis===row.unit?row.profile:null, fallback=row.equivalentProfile?.basis===row.unit?row.equivalentProfile:null;
  if(!profile&&!fallback){missing.push(row.name);continue}
  for(const [id] of RECIPE_FIELDS){
   const primary=number(profile?.nutrients?.[id]),alternate=number(fallback?.nutrients?.[id]),n=primary??alternate;if(n===null)continue;
   const v=n*amount/100,approx=primary===null||row.matchQuality==="equivalent"||row.amountEstimated===true||profile?.offline===true;
   totals[id]=(totals[id]||0)+v;coverage[id]=(coverage[id]||0)+1;
   if(approx)estimated[id]=(estimated[id]||0)+1;else direct[id]=(direct[id]||0)+v;
  }
 }
 const perServing={},partial={};for(const [id,v] of Object.entries(totals)){(coverage[id]===rows.length?perServing:partial)[id]=v/count}
 const result={perServing,partial,coverage,missing,estimated,direct:Object.fromEntries(Object.entries(direct).map(([k,v])=>[k,v/count])),servings:count,ingredientCount:rows.length};return reference?combineReference(result,reference):result;
}
const fractions={"¼":0.25,"½":0.5,"¾":0.75,"⅓":1/3,"⅔":2/3,"⅛":0.125};
const parseAmount=s=>{let total=0;for(const p of s.trim().split(/\s+/)){if(fractions[p])total+=fractions[p];else if(/^\d+\/\d+$/.test(p)){const [a,b]=p.split("/").map(Number);if(!b)return null;total+=a/b}else if(/^\d+(\.\d+)?$/.test(p))total+=Number(p);else return null}return total>0?total:null};
export function parseIngredientLine(line){
 const original=String(line||"").trim();const s=original.replace(/([\d])([¼½¾⅓⅔⅛])/g,"$1 $2");
 const m=s.match(/^([\d.¼½¾⅓⅔⅛]+(?:\s+\d+\/\d+|\s+[¼½¾⅓⅔⅛]|\/\d+)?)\s*(kilograms?|kg|grams?|g|millilit(?:res?|ers?)|ml|lit(?:res?|ers?)|l|ounces?|oz|pounds?|lbs?)\b\s*(.+)$/i);
 if(!m)return {original,name:original,amount:"",unit:"g",profile:null};
 const amount=parseAmount(m[1]),u=m[2].toLowerCase(),factor=/^(kg|kilogram|l$|lit)/.test(u)?1000:/^(oz|ounce)/.test(u)?28.349523125:/^(lb|pound)/.test(u)?453.59237:1;
 return {original,name:m[3].trim(),amount:amount===null?"":Number((amount*factor).toFixed(3)),unit:/^(ml|millilit|l$|lit)/.test(u)?"ml":"g",profile:null};
}
export function recipeFromStructuredData(data){
 const queue=Array.isArray(data)?[...data]:[data];let inspected=0;
 while(queue.length&&inspected++<500){const node=queue.shift();if(!node||typeof node!=="object")continue;
  const types=Array.isArray(node["@type"])?node["@type"]:[node["@type"]];
  if(types.some(t=>t==="Recipe"||t==="https://schema.org/Recipe"||t==="http://schema.org/Recipe")&&Array.isArray(node.recipeIngredient)){
   const lines=node.recipeIngredient.filter(v=>typeof v==="string"&&v.trim()).slice(0,100);
   if(lines.length)return {name:typeof node.name==="string"?node.name.slice(0,200):"",yieldText:Array.isArray(node.recipeYield)?node.recipeYield.join(" / "):String(node.recipeYield||""),rows:lines.map(parseIngredientLine)};
  }
  if(Array.isArray(node["@graph"]))queue.push(...node["@graph"]);if(Array.isArray(node.mainEntity))queue.push(...node.mainEntity);else if(node.mainEntity)queue.push(node.mainEntity);
 }
 return null;
}
export function makeRecipePreset({id,name,icon,kind="meal",rows,servings,portions={},sourceUrl="",reference=null,groupPortionsMode}){
 if(!id||!name?.trim())throw Error("Name the recipe");
 const result=calculateRecipe(rows,servings,reference);
 return {id,name:name.trim().slice(0,200),icon,kind,ingredients:[],portions,nutrition:result.perServing,recipe:{servings:result.servings,...(groupPortionsMode==="estimated"||groupPortionsMode==="manual"?{groupPortionsMode}:{}),rows:rows.map(r=>({name:r.name,amount:Number(r.amount),unit:r.unit,original:r.original||"",...(r.textName?{textName:r.textName,textPortionEligible:!!r.textPortionEligible,textMeasure:r.textMeasure||"",textSize:r.textSize||"",textQuantity:r.textQuantity||null,textMatchConfirmed:!!r.textMatchConfirmed,textPortionConfirmed:!!r.textPortionConfirmed,learnedPortion:!!r.learnedPortion,learnedMatch:!!r.learnedMatch}:{}),profile:r.profile?{...r.profile,nutrients:{...r.profile.nutrients}}:null,matchQuality:r.matchQuality==="equivalent"?"equivalent":"direct",amountEstimated:!!r.amountEstimated,lookupQuery:r.lookupQuery||"",equivalentProfile:r.equivalentProfile?{...r.equivalentProfile,nutrients:{...r.equivalentProfile.nutrients}}:null})),sourceUrl,...(reference?{reference:cleanReference(reference),quality:result.quality}:{}),coverage:result.coverage,ingredientCount:result.ingredientCount,partial:result.partial,estimated:result.estimated,direct:result.direct},favourite:false};
}

const exactFoodName=s=>String(s||"").normalize("NFKC").toLowerCase().trim().replace(/\s+/g," ");
export function savedIngredientMatches(rows,profiles){const available=Object.values(profiles||{}).filter(p=>p&&typeof p.id==="string"&&p.nutrients&&["g","ml"].includes(p.basis));return rows.flatMap(r=>{if(r.profile||!r.name?.trim())return [];const name=exactFoodName(r.name),matches=available.filter(p=>p.basis===r.unit&&(exactFoodName(p.name)===name||(p.aliases||[]).some(a=>exactFoodName(a)===name)));return matches.length===1?[{rowId:r.id,profile:matches[0],matchQuality:"equivalent"}]:[]});}
// Reuse actual reference quantities from saved recipes, never infer cup-to-gram density.
export function savedIngredientPortions(row,presets){const name=exactFoodName(row.name),id=row.profile?.id;const values=[];if(!name)return values;for(const preset of presets||[])for(const r of preset.recipe?.rows||[]){if(r.unit!==row.unit||!(Number(r.amount)>0)||exactFoodName(r.name)!==name||id&&r.profile?.id!==id)continue;const amount=Number(r.amount)/Number(preset.recipe.servings);if(Number.isFinite(amount)&&amount>0&&!values.some(v=>Math.abs(v.amount-amount)<1e-6))values.push({amount,unit:r.unit,source:preset.name});}return values.slice(0,6);}
export function labelNutritionProfile({id,name,basis,nutrients}){if(!id||typeof name!=="string"||!name.trim()||!["g","ml"].includes(basis))throw Error("Enter food name and label basis");const clean={};for(const [key] of RECIPE_FIELDS){const value=nutrients?.[key];if(value==null||value==="")continue;const n=number(value);if(n===null)throw Error("Enter non-negative label values");clean[key]=n;}if(!Object.keys(clean).length)throw Error("Enter at least one nutrient from the packaging");return {id:"label:"+id,source:"Manual package label",sourceId:String(id),name:name.trim().slice(0,200),basis,nutrients:clean,updatedAt:new Date().toISOString()};}
