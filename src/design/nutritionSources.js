import {Capacitor,CapacitorHttp} from "@capacitor/core";
import {usdaProfile,openFoodProfile,recipeFromStructuredData} from "./recipeNutrition.js";
import {surveyComposition} from "./foodGroupEstimates.js";
export const USDA_KEY_STORAGE="ft_usda_api_key_local";
export const readUSDAKey=()=>{try{return localStorage.getItem(USDA_KEY_STORAGE)||""}catch{return ""}};
export function saveUSDAKey(value){const key=String(value||"").trim();if(key&&!/^[a-zA-Z0-9_-]{8,100}$/.test(key))throw Error("Check the USDA API key");if(key)localStorage.setItem(USDA_KEY_STORAGE,key);else localStorage.removeItem(USDA_KEY_STORAGE)}
const UA="FriendshipTree/1.0 (https://github.com/JosephD-93/FriendshipTree)";
async function get(url,asText=false){
 const headers={Accept:asText?"text/html,application/xhtml+xml":"application/json"};
 if(Capacitor.isNativePlatform()){
  const r=await CapacitorHttp.get({url,headers:{...headers,"User-Agent":UA},connectTimeout:15000,readTimeout:20000,responseType:asText?"text":"json"});
  if(r.status<200||r.status>=300)throw Error(r.status===429?"Request limit reached. Try later or use a USDA API key.":"Source returned HTTP "+r.status);
  return asText?String(r.data):typeof r.data==="string"?JSON.parse(r.data):r.data;
 }
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
 try{const r=await fetch(url,{headers,signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer"});if(!r.ok)throw Error(r.status===429?"Request limit reached":"Source returned HTTP "+r.status);return asText?await r.text():await r.json()}finally{clearTimeout(timer)}
}
export async function searchUSDA(query,key=readUSDAKey()){
 if(!String(query||"").trim())throw Error("Enter an ingredient name");
 const params=new URLSearchParams({query:query.trim(),pageSize:"15",api_key:key||"DEMO_KEY"});
 for(const t of ["Foundation","SR Legacy","Survey (FNDDS)"])params.append("dataType",t);
 const data=await get("https://api.nal.usda.gov/fdc/v1/foods/search?"+params);
 return (data.foods||[]).map(usdaProfile).filter(Boolean);
}
export async function searchSurveyFoods(query,key=readUSDAKey()){if(!String(query||"").trim())throw Error("Enter a food name");const params=new URLSearchParams({query:query.trim(),pageSize:"20",api_key:key||"DEMO_KEY"});for(const type of ["Survey (FNDDS)","SR Legacy","Foundation"])params.append("dataType",type);const data=await get("https://api.nal.usda.gov/fdc/v1/foods/search?"+params);return (data.foods||[]).map(usdaProfile).filter(Boolean);}
export async function fetchSurveyFood(id,key=readUSDAKey()){if(!/^\d+$/.test(String(id)))throw Error("Invalid food ID");const data=await get("https://api.nal.usda.gov/fdc/v1/food/"+id+"?"+new URLSearchParams({api_key:key||"DEMO_KEY"}));const profile=usdaProfile(data);if(!profile)throw Error("Food not found");return {...profile,composition:surveyComposition(data.inputFoods),portionChoices:(data.foodPortions||[]).filter(p=>Number.isFinite(p.gramWeight)&&p.gramWeight>0).slice(0,20).map(p=>({grams:p.gramWeight,label:p.portionDescription||p.modifier||p.measureUnit?.name||"Recorded portion"}))};}
export async function fetchUSDA(id,key=readUSDAKey()){
 if(!/^\d+$/.test(String(id)))throw Error("Invalid USDA food ID");
 const data=await get("https://api.nal.usda.gov/fdc/v1/food/"+id+"?"+new URLSearchParams({api_key:key||"DEMO_KEY"}));
 const profile=usdaProfile(data);if(!profile)throw Error("Food not found");return profile;
}
export async function findBarcode(code){
 const id=String(code||"").trim();if(!/^\d{8,14}$/.test(id))throw Error("Enter the 8–14 digits printed under the barcode");
 const data=await get("https://world.openfoodfacts.org/api/v2/product/"+id+".json?fields=code,product_name,brands,nutriments,nutrition_data_per");
 const profile=openFoodProfile(data.product);if(data.status!==1||!profile)throw Error("Product not found in Open Food Facts");return profile;
}
export async function importRecipeURL(value){
 let url;try{url=new URL(value)}catch{throw Error("Enter a valid HTTPS recipe link")}
 if(url.protocol!=="https:"||url.username||url.password||url.port||!url.hostname.includes(".")||/^\d|^\[|\.local$|\.internal$|\.localhost$/.test(url.hostname))throw Error("Use a public HTTPS recipe website");
 const html=await get(url.href,true);if(html.length>3000000)throw Error("Recipe page is too large; paste ingredients instead");
 // Do not execute page content, render HTML, load images or follow embedded links.
 const matches=html.matchAll(/<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi);
 for(const m of matches){try{const recipe=recipeFromStructuredData(JSON.parse(m[1].trim()));if(recipe)return {...recipe,sourceUrl:url.href}}catch{}}
 throw Error("No structured recipe found. Copy and paste the ingredient list instead.");
}

// Legacy full-text endpoint; explicit user search only, with barcode lookup as fallback.
export async function searchPackagedFoods(query){const term=String(query||"").trim().slice(0,100);if(!term)throw Error("Enter a product name");const params=new URLSearchParams({search_terms:term,search_simple:"1",action:"process",json:"1",page_size:"12",fields:"code,product_name,brands,nutriments,nutrition_data_per"});const data=await get("https://uk.openfoodfacts.org/cgi/search.pl?"+params);return (Array.isArray(data.products)?data.products:[]).map(openFoodProfile).filter(Boolean);}
