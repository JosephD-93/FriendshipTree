import {Capacitor} from "@capacitor/core";
import {Filesystem,Directory} from "@capacitor/filesystem";
import {NUTRITION_PACKS,zipEntries,archiveText} from "./nutritionPackArchive.js";
import {parseSRArchive,parseCoFIDArchive} from "./nutritionPackParsers.js";
import {parseUKProductPack} from "./ukProductPack.js";
import {usdaProfile} from "./recipeNutrition.js";
import {usdaServingChoices} from "./foodServingModel.js";
import {surveyComposition} from "./foodGroupEstimates.js";
const DB="friendshiptree-nutrition-reference-v1",STORE="packs";
const MAX_BYTES=80*1024*1024,MAX_FOODS=10000;
export function parseUSDAOfflinePack(data){
 const foods=Array.isArray(data)?data:data?.FoundationFoods||data?.SRLegacyFoods||data?.SurveyFoods||data?.FNDDSFoods;
 if(!Array.isArray(foods)||!foods.length||foods.length>MAX_FOODS)throw Error("Choose an unzipped USDA Foundation, SR Legacy or Survey JSON file (up to 10,000 foods).");
 const profiles=new Map();
 for(const food of foods){
  const p=usdaProfile(food);if(!p||!Object.keys(p.nutrients).length)continue;
  profiles.set(p.id,{...p,offline:true,detail:(p.detail||"USDA reference")+" · offline dataset",composition:surveyComposition(food.inputFoods),portionChoices:usdaServingChoices(food)});
 }
 if(!profiles.size)throw Error("No usable food nutrient records found.");
 return Object.fromEntries(profiles);
}
function database(){
 return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error("Nutrition storage is busy"));});
}
let current=null,records=null;
async function readRecords(){
 if(records)return records;
 const db=await database();
 try{return records=await new Promise((resolve,reject)=>{
  const req=db.transaction(STORE,"readonly").objectStore(STORE).openCursor(),all={};
  req.onsuccess=()=>{const cursor=req.result;if(!cursor){resolve(all);return}const v=cursor.value;
   if(v?.profiles&&v?.meta)all[cursor.key]=v;
   else if(cursor.key==="usda"&&v&&Object.keys(v).length)all.usda={profiles:v,meta:{id:"usda",version:"Imported",count:Object.keys(v).length,bytes:new Blob([JSON.stringify(v)]).size}};
   cursor.continue();};req.onerror=()=>reject(req.error);
 })}finally{db.close()}
}
export async function readOfflinePack(){
 if(current)return current;
 const all=await readRecords();return current=Object.assign({},...Object.values(all).map(x=>x.profiles));
}
export async function listOfflinePacks(){return Object.values(await readRecords()).map(x=>x.meta)}
async function persist(id,record){
 const db=await database();
 try{await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error("Offline pack could not be saved"));
  const store=tx.objectStore(STORE);if(record)store.put(record,id);else store.delete(id);
 });records=null;current=null;window.dispatchEvent(new Event("ft-nutrition-packs-changed"));}finally{db.close()}
}
async function install(id,profiles,version){
 const count=Object.keys(profiles).length;if(!count)throw Error("No usable nutrition data");
 const meta={id,version,count,bytes:new Blob([JSON.stringify(profiles)]).size,installedAt:new Date().toISOString()};
 await persist(id,{profiles,meta});return meta;
}
export async function removeOfflinePack(id){await persist(id,null)}
export async function importOfflinePack(file){
 if(!file||file.size>MAX_BYTES)throw Error("Choose an unzipped JSON file smaller than 80 MB. Start with Foundation Foods.");
 const data=JSON.parse(await file.text());
 if(data?.source==="Open Food Facts")return (await install("off-uk",parseUKProductPack(data),"Imported · "+file.name)).count;
 const profiles=parseUSDAOfflinePack(data);
 const id=data.FoundationFoods?"foundation":data.SRLegacyFoods?"sr":"usda";
 return (await install(id,profiles,"Imported · "+file.name)).count;
}
let downloading=false;
export async function downloadOfflinePack(id,onProgress=()=>{}){
 const pack=NUTRITION_PACKS.find(x=>x.id===id);if(!pack)throw Error("Unknown nutrition pack");
 if(downloading)throw Error("Another database download is in progress");
 downloading=true;let listener=null,temp=null;
 try{
  onProgress("Downloading "+pack.name+"…",null);let bytes;
  if(Capacitor.isNativePlatform()){
   temp="nutrition-"+id+"-"+Date.now()+".zip";
   listener=await Filesystem.addListener("progress",e=>{if(e.url===pack.url)onProgress("Downloading "+pack.name+"…",e.contentLength>0?Math.min(100,Math.round(e.bytes/e.contentLength*100)):null)});
   await Filesystem.downloadFile({url:pack.url,path:temp,directory:Directory.Cache,progress:true});
   const file=await Filesystem.readFile({path:temp,directory:Directory.Cache});
   if(typeof file.data!=="string"||file.data.length>30*1024*1024)throw Error("Download too large");
   const raw=atob(file.data);bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
  }else{
   const response=await fetch(pack.url,{credentials:"omit"});if(!response.ok)throw Error("Download returned HTTP "+response.status);
   bytes=new Uint8Array(await response.arrayBuffer());
  }
  if(bytes.length>20*1024*1024)throw Error("Download too large");
  onProgress("Preparing offline nutrient records…",null);
  const entries=zipEntries(bytes);
  let profiles;
  if(pack.format==="off-uk"){profiles=parseUKProductPack(JSON.parse(await archiveText(entries,"uk-product-pack.json")));}
  else if(pack.format==="json"){
   const name=[...entries.keys()].find(k=>/\.json$/i.test(k)&&/food/i.test(k));if(!name)throw Error("Missing food JSON in archive");
   profiles=parseUSDAOfflinePack(JSON.parse(new TextDecoder().decode(await entries.get(name)())));
  }else if(pack.format==="csv")profiles=await parseSRArchive(entries);
  else profiles=await parseCoFIDArchive(entries);
  onProgress("Saving "+Object.keys(profiles).length.toLocaleString()+" foods…",null);
  return await install(id,profiles,pack.version);
 }finally{
  if(listener)await listener.remove().catch(()=>{});
  if(temp)await Filesystem.deleteFile({path:temp,directory:Directory.Cache}).catch(()=>{});
  downloading=false;
 }
}
