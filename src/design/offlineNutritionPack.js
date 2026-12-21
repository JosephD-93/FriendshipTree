import {usdaProfile} from "./recipeNutrition.js";
import {surveyComposition} from "./foodGroupEstimates.js";
const DB="friendshiptree-nutrition-reference-v1",STORE="packs";
const MAX_BYTES=80*1024*1024,MAX_FOODS=10000;
export function parseUSDAOfflinePack(data){
 const foods=Array.isArray(data)?data:data?.FoundationFoods||data?.SRLegacyFoods||data?.SurveyFoods||data?.FNDDSFoods;
 if(!Array.isArray(foods)||!foods.length||foods.length>MAX_FOODS)throw Error("Choose an unzipped USDA Foundation, SR Legacy or Survey JSON file (up to 10,000 foods).");
 const profiles=new Map();
 for(const food of foods){
  const p=usdaProfile(food);if(!p||!Object.keys(p.nutrients).length)continue;
  profiles.set(p.id,{...p,offline:true,detail:(p.detail||"USDA reference")+" · offline dataset",composition:surveyComposition(food.inputFoods),portionChoices:(food.foodPortions||[]).filter(x=>Number.isFinite(x.gramWeight)&&x.gramWeight>0).slice(0,20).map(x=>({grams:x.gramWeight,label:x.portionDescription||x.modifier||x.measureUnit?.name||"Recorded portion"}))});
 }
 if(!profiles.size)throw Error("No usable food nutrient records found.");
 return Object.fromEntries(profiles);
}
function database(){
 return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error("Nutrition storage is busy"));});
}
let current=null;
export async function readOfflinePack(){
 if(current)return current;
 const db=await database();
 try{return current=await new Promise((resolve,reject)=>{const req=db.transaction(STORE,"readonly").objectStore(STORE).get("usda");req.onsuccess=()=>resolve(req.result||{});req.onerror=()=>reject(req.error)})}finally{db.close()}
}
export async function importOfflinePack(file){
 if(!file||file.size>MAX_BYTES)throw Error("Choose an unzipped JSON file smaller than 80 MB. Start with Foundation Foods.");
 const profiles=parseUSDAOfflinePack(JSON.parse(await file.text())),db=await database();
 try{await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error("Offline pack could not be saved"));tx.objectStore(STORE).put(profiles,"usda")});current=profiles;return Object.keys(profiles).length}finally{db.close()}
}
