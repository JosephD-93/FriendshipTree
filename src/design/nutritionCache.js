// Device-local, bounded cache. Never stores API keys, URLs with keys or diary entries.
export const CACHE_KEY="nutrition_lookup_cache_v1", USAGE_KEY="nutrition_usda_usage_v1";
const DAY=86400000, HOUR=3600000, MAX_BYTES=1500000, MAX_ENTRIES=180;
const read=(storage,key,fallback)=>{try{return JSON.parse(storage.getItem(key))||fallback}catch{return fallback}};
const write=(storage,key,value)=>{try{storage.setItem(key,JSON.stringify(value));return true}catch{return false}};
export function cacheKey(source,query){return source+":"+String(query).trim().toLowerCase().replace(/\s+/g," ")}
export function readNutritionCache(storage,key,now=Date.now()){
 const item=read(storage,CACHE_KEY,{})[key];return item&&item.expires>now?item.value:null;
}
export function writeNutritionCache(storage,key,value,ttl=30*DAY,now=Date.now()){
 const all=read(storage,CACHE_KEY,{});all[key]={value,expires:now+ttl,at:now};
 const entries=Object.entries(all).filter(([,v])=>v.expires>now).sort((a,b)=>b[1].at-a[1].at).slice(0,MAX_ENTRIES);
 while(entries.length&&JSON.stringify(Object.fromEntries(entries)).length>MAX_BYTES)entries.pop();
 return write(storage,CACHE_KEY,Object.fromEntries(entries));
}
export function cachedNutritionProfiles(storage,now=Date.now()){
 const all=read(storage,CACHE_KEY,{}),profiles=new Map();
 // Detailed records win over search summaries. Expired records may still be
 // useful offline; their source and retrieved date are retained.
 for(const [key,item] of Object.entries(all).sort((a,b)=>a[1].at-b[1].at)){
  const values=Array.isArray(item.value)?item.value:[item.value];
  for(const p of values)if(p?.id&&p?.name&&Object.keys(p.nutrients||{}).length){
   if(!profiles.has(p.id)||key.startsWith("usda-food:")||key.startsWith("barcode:")||!profiles.get(p.id).portionChoices)profiles.set(p.id,{...p,cached:true});
  }
 }
 return Object.fromEntries(profiles);
}
export function nutritionUsage(storage,personal=false,now=Date.now()){
 const mode=personal?"personal":"demo",all=read(storage,USAGE_KEY,{}),old=all[mode]||{},attempts=(old.attempts||[]).filter(t=>t>now-DAY&&t<=now);
 const hour=attempts.filter(t=>t>now-HOUR).length,day=attempts.length;
 return {hour,day,limitHour:personal?1000:30,limitDay:personal?null:50,blockedUntil:old.blockedUntil>now?old.blockedUntil:0,remainingHeader:old.headerAt>now-HOUR&&Number.isFinite(old.remainingHeader)?old.remainingHeader:null};
}
export function recordNutritionUsage(storage,personal=false,{attempt=false,blocked=false,remaining=null}={},now=Date.now()){
 const mode=personal?"personal":"demo",all=read(storage,USAGE_KEY,{}),old=all[mode]||{},attempts=(old.attempts||[]).filter(t=>t>now-DAY&&t<=now);
 if(attempt)attempts.push(now);
 all[mode]={...old,attempts, ...(blocked?{blockedUntil:now+HOUR}:{}),...(Number.isFinite(remaining)?{remainingHeader:remaining,headerAt:now}:attempt?{remainingHeader:null}:{})};
 write(storage,USAGE_KEY,all);
}
