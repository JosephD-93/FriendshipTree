import {findMealModels,modelRows,profileReference} from "./compositeNutrition.js";
import {preferredProfile,supplementRows} from "./personalFoodModel.js";
import {findLocalProfiles} from "./nutritionSeed.js";
import {makeRecipePreset,RECIPE_FIELDS} from "./recipeNutrition.js";
import {readPersonalServings} from "./foodServingModel.js";
import {compositionRows,estimateFoodGroups} from "./foodGroupEstimates.js";
// Count distinct supported source fields, not estimated values or unknowns.
export function nutrientCount(values={},estimated={}){
 return new Set(RECIPE_FIELDS.map(([id])=>id).filter(id=>typeof values?.[id]==="number"&&Number.isFinite(values[id])&&values[id]>=0&&!estimated?.[id])).size;
}
export function savedNutrientCount(preset){
 return nutrientCount(preset?.nutrition,preset?.recipe?.estimated||preset?.nutritionProvenance?.estimated);
}
export function servingChoices(profile,basis){
 if(!profile||!["g","ml"].includes(basis)||profile.basis&&profile.basis!==basis)return [];
 const choices=[...readPersonalServings(profile.id,basis),...(profile.portionChoices||[])].flatMap((p,i)=>{
  const unit=p.unit||"g",amount=Number(p.amount??p.grams);
  return unit===basis&&Number.isFinite(amount)&&amount>0?[{id:String(i),label:p.label||"Reference portion",amount,unit}]:[];
 });
 const fixed=[30,100].map(amount=>({id:"fixed-"+amount,label:amount+" "+basis,amount,unit:basis}));return [...choices,...fixed.filter(f=>!choices.some(p=>p.amount===f.amount&&p.label===f.label))];
}
export function consumedAmount(portion,quantity,custom){
 const n=portion?Number(portion.amount)*Number(quantity):Number(custom);
 return Number.isFinite(n)&&n>0&&n<=10000?n:null;
}
export function scaledSourceNutrients(profile,amount){
 const n=Number(amount);
 return Object.fromEntries(RECIPE_FIELDS.map(([id,label,unit])=>[id,{id,label,unit,value:n>0&&Number.isFinite(n)&&typeof profile?.nutrients?.[id]==="number"&&Number.isFinite(profile.nutrients[id])&&profile.nutrients[id]>=0?profile.nutrients[id]*n/100:null}]));
}
const norm=s=>String(s||"").toLowerCase().replace(/[’\x27]/g,"").replace(/[^a-z0-9]+/g," ").trim();
export function foodQueryMatches(name,query){const words=norm(query).split(" ").filter(Boolean),text=norm(name);return words.length>0&&words.every(w=>text.includes(w));}
export function localFoodChoices(query,profiles={}){
 if(norm(query).length<2)return [];
 const models=findMealModels(query).map(model=>({id:"model:"+model.id,name:model.name,source:"UK meal model",detail:model.reference?.weight?model.reference.weight+" g · estimated composition":"1 burger · estimated composition",model,count:nutrientCount(model.reference?.values)}));
 const preferred=preferredProfile(query,profiles);
 const matches=[...new Map([...findLocalProfiles(query),...Object.values(profiles).filter(p=>foodQueryMatches([p.name,p.detail,...(p.aliases||[]),...(p.preferredNames||[])].join(" "),query))].filter(p=>p?.id&&Object.keys(p.nutrients||{}).length).map(p=>[p.id,p])).values()].map(profile=>profileChoice(profile)).sort((a,b)=>{const score=x=>Number(norm(x.name)===norm(query))*100+Number(foodQueryMatches(x.name,query))*20+Math.min(x.count,40)/4;return score(b)-score(a)||a.name.localeCompare(b.name)});
 return [...(preferred?[profileChoice(preferred)]:[]),...models,...matches.filter(m=>m.id!==preferred?.id)].slice(0,20);
}
export function profileChoice(profile){return {id:profile.id,name:profile.name,source:profile.source==="Open Food Facts"?"OFF":profile.source==="USDA FoodData Central"?"USDA":profile.source||"Saved profile",detail:profile.detail||"Choose serving",profile,count:nutrientCount(profile.nutrients)};}
export function modelPreset(model,id=()=>crypto.randomUUID()){
 const rows=modelRows(model),portions=estimateFoodGroups(rows,1).portions;
 return makeRecipePreset({id:id(),name:model.name,icon:model.icon,rows,servings:1,reference:model.reference,sourceUrl:model.sourceUrl,portions,groupPortionsMode:"estimated"});
}
export function profilePreset(profile,amount,basis,id=()=>crypto.randomUUID(),profiles={}){
 const n=Number(amount);if(!Number.isFinite(n)||n<=0||n>10000||!["g","ml"].includes(basis))throw Error("Choose a valid serving amount and unit");
 if(profile.basis&&profile.basis!==basis)throw Error("Use the source's stated weight or volume basis");
 const p={...profile,basis};const rows=supplementRows(compositionRows(p,n),profiles);
 // Reference is the complete selected food profile. Ingredient reconstruction
 // is for food groups and missing nutrients, never added on top of it.
 const reference=basis==="g"?profileReference(p,n):{quality:"reported",source:p.source+" · "+p.name,url:p.url,values:Object.fromEntries(Object.entries(p.nutrients||{}).filter(([,v])=>typeof v==="number"&&Number.isFinite(v)&&v>=0).map(([k,v])=>[k,v*n/100]))};
 const portions=estimateFoodGroups(rows,1).portions;
 return makeRecipePreset({id:id(),name:p.name,icon:"meal",rows,servings:1,reference,sourceUrl:p.url||"",portions,groupPortionsMode:"estimated"});
}
