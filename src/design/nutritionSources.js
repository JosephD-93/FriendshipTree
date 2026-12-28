import {foregroundNetworkAllowed} from "./travelNetwork.js";
import {productProfileFromText} from "./productPageNutrition.js";
import {readOfflinePack} from "./offlineNutritionPack.js";
import {Capacitor,CapacitorHttp} from "@capacitor/core";
import {usdaProfile,openFoodProfile,recipeFromStructuredData} from "./recipeNutrition.js";
import {cacheKey,readNutritionCache,writeNutritionCache,nutritionUsage,recordNutritionUsage,cachedNutritionProfiles} from "./nutritionCache.js";
import {usdaServingChoices} from "./foodServingModel.js";
import {surveyComposition} from "./foodGroupEstimates.js";
export const USDA_KEY_STORAGE="ft_usda_api_key_local";
export const readUSDAKey=()=>{try{return localStorage.getItem(USDA_KEY_STORAGE)||""}catch{return ""}};
export function saveUSDAKey(value){const key=String(value||"").trim();if(key&&!/^[a-zA-Z0-9_-]{8,100}$/.test(key))throw Error("Check the USDA API key");if(key)localStorage.setItem(USDA_KEY_STORAGE,key);else localStorage.removeItem(USDA_KEY_STORAGE)}
export const getNutritionUsage=()=>nutritionUsage(localStorage,!!readUSDAKey()&&readUSDAKey()!=="DEMO_KEY");
export const getCachedProfiles=()=>cachedNutritionProfiles(localStorage);
const inFlight=new Map();
async function cached(source,query,load,ttl){
 const id=cacheKey(source,query),hit=readNutritionCache(localStorage,id);
 if(hit!==null)return hit;
 if(inFlight.has(id))return inFlight.get(id);
 const pending=Promise.resolve().then(load).then(value=>{writeNutritionCache(localStorage,id,value,ttl);return value}).finally(()=>inFlight.delete(id));
 inFlight.set(id,pending);return pending;
}
function usdaRequest(url,key){
 const personal=!!key&&key!=="DEMO_KEY",usage=nutritionUsage(localStorage,personal);
 if(usage.blockedUntil||usage.hour>=usage.limitHour||(usage.limitDay!==null&&usage.day>=usage.limitDay))throw Error("USDA limit reached on this device. Cached foods and Open Food Facts still work.");
 recordNutritionUsage(localStorage,personal,{attempt:true});
 return get(url,false,personal);
}
const UA="FriendshipTree/1.0 (https://github.com/JosephD-93/FriendshipTree)";
async function get(url,asText=false,usdaPersonal=null){
 if(!await foregroundNetworkAllowed(new URL(url).hostname))throw Error("Online nutrition paused. Use cached foods or allow foreground internet in Data usage settings.");
 const track=(status,headers)=>{if(usdaPersonal===null)return;const raw=headers?.get?headers.get("x-ratelimit-remaining"):Object.entries(headers||{}).find(([k])=>k.toLowerCase()==="x-ratelimit-remaining")?.[1];recordNutritionUsage(localStorage,usdaPersonal,{blocked:status===429,remaining:raw!=null&&String(raw).trim()!==""?Number(raw):null})};
 const headers={Accept:asText?"text/html,application/xhtml+xml":"application/json"};
 if(Capacitor.isNativePlatform()){
  const r=await CapacitorHttp.get({url,headers:{...headers,"User-Agent":UA},connectTimeout:15000,readTimeout:20000,responseType:asText?"text":"json"});
  track(r.status,r.headers);
  if(r.status<200||r.status>=300)throw Error(r.status===429?"Request limit reached. Cached foods and Open Food Facts still work.":"Source returned HTTP "+r.status);
  return asText?String(r.data):typeof r.data==="string"?JSON.parse(r.data):r.data;
 }
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
 try{const r=await fetch(url,{headers,signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer"});track(r.status,r.headers);if(!r.ok)throw Error(r.status===429?"Request limit reached":"Source returned HTTP "+r.status);return asText?await r.text():await r.json()}finally{clearTimeout(timer)}
}
export async function searchUSDA(query,key=readUSDAKey()){return searchSurveyFoods(query,key)}
export async function searchSurveyFoods(query,key=readUSDAKey()){
 const term=String(query||"").trim();if(!term)throw Error("Enter a food name");
 return cached("usda-search",term,async()=>{
  const params=new URLSearchParams({query:term,pageSize:"20",api_key:key||"DEMO_KEY"});
  for(const type of ["Survey (FNDDS)","SR Legacy","Foundation"])params.append("dataType",type);
  const data=await usdaRequest("https://api.nal.usda.gov/fdc/v1/foods/search?"+params,key);
  return (data.foods||[]).map(usdaProfile).filter(Boolean);
 },7*86400000);
}
export async function fetchSurveyFood(id,key=readUSDAKey()){
 if(!/^\d+$/.test(String(id)))throw Error("Invalid food ID");
 return cached("usda-food",id,async()=>{
  const data=await usdaRequest("https://api.nal.usda.gov/fdc/v1/food/"+id+"?"+new URLSearchParams({api_key:key||"DEMO_KEY"}),key);
  const profile=usdaProfile(data);if(!profile)throw Error("Food not found");
  return {...profile,composition:surveyComposition(data.inputFoods),portionChoices:usdaServingChoices(data)};
 });
}
export async function fetchUSDA(id,key=readUSDAKey()){return fetchSurveyFood(id,key)}
export async function findBarcode(code){
 const id=String(code||"").trim();if(!/^\d{8,14}$/.test(id))throw Error("Enter the 8–14 digits printed under the barcode");
 const local=await readOfflinePack().catch(()=>({}));
 if(local["off:"+id])return local["off:"+id];
 return cached("barcode-composition-v3",id,async()=>{
  const data=await get("https://world.openfoodfacts.org/api/v2/product/"+id+".json?fields=code,product_name,brands,nutriments,nutrition_data_per,ingredients,serving_size,serving_quantity,serving_quantity_unit,product_quantity,product_quantity_unit");
  const profile=openFoodProfile(data.product);if(data.status!==1||!profile)throw Error("Product not found in Open Food Facts");return profile;
 }).catch(error=>{const legacy=readNutritionCache(localStorage,cacheKey("barcode",id))||getCachedProfiles()["off:"+id];if(legacy)return {...legacy,cached:true};throw error});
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
export async function searchPackagedFoods(query){const term=String(query||"").trim().slice(0,100);if(!term)throw Error("Enter a product name");const params=new URLSearchParams({search_terms:term,search_simple:"1",action:"process",json:"1",page_size:"12",fields:"code,product_name,brands,nutriments,nutrition_data_per,ingredients,serving_size,serving_quantity,serving_quantity_unit,product_quantity,product_quantity_unit"});return cached("off-search-composition-v3",term,async()=>{const data=await get("https://uk.openfoodfacts.org/cgi/search.pl?"+params);return (Array.isArray(data.products)?data.products:[]).map(openFoodProfile).filter(Boolean)},7*86400000);}

export async function importProductURL(value,name){
 let url;try{url=new URL(value)}catch{throw Error("Enter a valid HTTPS product link")}
 if(url.protocol!=="https:"||url.username||url.password||url.port||!url.hostname.includes(".")||/^\d|^\[|\.local$|\.internal$|\.localhost$/.test(url.hostname))throw Error("Use a public HTTPS product page");
 const html=await get(url.href,true);if(html.length>3000000)throw Error("Product page too large; paste its nutrition table instead");
 // Do not execute page content, inject HTML, or follow embedded links.
 const title=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g," ").trim();
 const text=html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,"").replace(/<\/?(?:p|div|tr|li|h[1-6])\b[^>]*>|<br\b[^>]*>/gi,"\n").replace(/<[^>]+>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/&micro;|&#181;/gi,"µ").replace(/&amp;/gi,"&").replace(/[ \t]+/g," ");
 return productProfileFromText({name:name?.trim()||title,url:url.href,text,id:encodeURIComponent(url.href)});
}
