import {visitCoordinates} from "./locationHistory.js";
import {weekMinutes} from "./calendarWeek.js";

const DAY=86400000,HOUR=3600000;
export const WEATHER_PREF_KEY="ft_daily_weather_local_v1";
export const WEATHER_CACHE_KEY="ft_daily_weather_cache_local_v1";
const utcDay=ms=>new Date(ms).toISOString().slice(0,10);
const localInstant=(day,minute)=>{const d=new Date(day+"T00:00:00");d.setMinutes(minute);return +d;};
const nameKey=s=>String(s||"").trim().toLowerCase();
const coord=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
export function coarseWeatherLocation(p){
 if(!coord(p))return null;
 const lat=Math.round(p.lat*20)/20,lng=Math.round(p.lng*20)/20;
 return {lat,lng,key:lat.toFixed(2)+","+lng.toFixed(2)};
}
function safeLabel(s,fallback="Recorded location"){return typeof s==="string"&&s.trim()?s.trim().slice(0,140):fallback;}
export function readWeatherPrefs(storage){
 try{const p=JSON.parse(storage.getItem(WEATHER_PREF_KEY)||"null")||{};return {enabled:p.enabled===true,rail:p.rail===true,aliases:Array.isArray(p.aliases)?p.aliases.filter(x=>typeof x?.name==="string"&&coord(x)).slice(0,100):[],days:Array.isArray(p.days)?p.days.filter(x=>typeof x?.day==="string"&&coord(x)).slice(0,60):[]};}catch{return {enabled:false,rail:false,aliases:[],days:[]};}
}
export function saveWeatherPrefs(storage,p){storage.setItem(WEATHER_PREF_KEY,JSON.stringify(p));}
const placeFor=(id,places)=>places.find(p=>p.status!=="hidden"&&(p.id===id||(p.aliases||[]).includes(id)));
function locate(label,places,aliases,source,id){
 const manual=aliases.find(p=>nameKey(p.name)===nameKey(label));
 const matching=places.filter(p=>p.status==="recognised"&&nameKey(p.name)===nameKey(label));
 const p=manual||placeFor(id,places)||(matching.length===1?matching[0]:null);
 return coord(p)?{...coarseWeatherLocation(p),label:safeLabel(manual?.label||p.name||label),source}:{label:safeLabel(label,"Unresolved destination"),unresolved:true,source};
}
function recordedAt(ms,visits,places){
 const candidates=visits.filter(v=>!v.reviewOnly&&!v.ambiguous&&!places.some(p=>p.status==="hidden"&&(p.id===v.placeId||(p.aliases||[]).includes(v.placeId)))).flatMap(v=>{
 const a=Number.isFinite(v.startMs)?v.startMs:localInstant(v.day,v.start),b=Number.isFinite(v.endMs)?v.endMs:localInstant(v.day,v.end);
 const c=visitCoordinates(v,places);return c&&a<=ms&&ms<b?[{v,c,a,b}]:[];
 }).sort((a,b)=>Number(!!b.v.manualReview)-Number(!!a.v.manualReview)||a.b-a.a-(b.b-b.a));
 const best=candidates[0];if(!best)return null;
 const cell=coarseWeatherLocation(best.c);
 // Conflicting location evidence must not choose a random site.
 if(candidates.some(x=>coarseWeatherLocation(x.c).key!==cell.key))return {label:"Conflicting recorded locations",unresolved:true,source:"recorded"};
 return {...cell,label:safeLabel(placeFor(best.v.placeId,places)?.name||best.v.label),source:best.v.modelInferred?"estimated location":"recorded location"};
}
export function weatherLocationAt({ms,day,nowMs,today,visits=[],places=[],events=[],travel=[],points=[],home,prefs={},axis}){
 const aliases=prefs.aliases||[];
 const override=(prefs.days||[]).find(x=>x.day===day);
 if(override)return {...coarseWeatherLocation(override),label:override.label,source:"manual"};
 const past=ms<=nowMs;
 if(past){
 const record=recordedAt(ms,visits,places);if(record)return record;
 // Nearby timestamped GPS evidence only, not stale last-known locations.
 const point=points.filter(p=>coord(p)&&Number.isFinite(p.t)&&Math.abs(p.t-ms)<=45*60000&&p.t<=nowMs&&(!Number.isFinite(p.accuracy)||p.accuracy<=1000)).sort((a,b)=>Math.abs(a.t-ms)-Math.abs(b.t-ms))[0];
 if(point)return {...coarseWeatherLocation(point),label:"Recorded area",source:"GPS history"};
 }
 const legs=travel.filter(r=>["flight","train"].includes(r.type)&&Number.isFinite(r.startMs)&&Number.isFinite(r.endMs)).sort((a,b)=>a.startMs-b.startMs);
 const moving=legs.find(r=>r.startMs<=ms&&ms<r.endMs);
 if(moving)return {label:moving.type==="flight"?"In flight":"On train",transit:true,source:"planned travel"};
 if((!past||day===today)&&!axis?.ambiguous){
 const eventInstant=minute=>axis?axis.startMs+axis.elapsedForCivil(minute)*60000:localInstant(day,minute);
 const event=events.find(e=>e.plannerStatus!=="scrapped"&&e.date===day&&weekMinutes(e.startTime)!=null&&eventInstant(weekMinutes(e.startTime))<=ms&&eventInstant(weekMinutes(e.endTime)??weekMinutes(e.startTime)+30)>ms&&(e.schoolDay?.placeId||e.placeId||typeof e.location==="string"&&e.location.trim()));
 if(event)return locate(event.location||placeFor(event.schoolDay?.placeId||event.placeId,places)?.name,places,aliases,"planned activity",event.schoolDay?.placeId||event.placeId);
 }
 const activity=travel.find(r=>r.type==="activity"&&r.location&&r.startMs<=ms&&ms<r.endMs);
 if(activity)return locate(activity.location,places,aliases,"planned activity");
 const hotel=travel.find(r=>r.type==="hotel"&&r.startMs<=ms&&ms<r.endMs);
 if(hotel)return locate(hotel.location||hotel.title,places,aliases,"planned hotel");
 const previous=legs.filter(r=>r.endMs<=ms&&ms-r.endMs<14*DAY).sort((a,b)=>b.endMs-a.endMs)[0];
 const next=legs.find(r=>r.startMs>ms&&r.startMs-ms<24*HOUR);
 if(next&&(!previous||next.origin!==previous.destination))return locate(next.origin,places,aliases,"planned departure");
 if(previous)return locate(previous.destination,places,aliases,"planned arrival");
 if(day<today)return {label:"No recorded location",unresolved:true,source:"unknown"};
 if(day===today&&!axis){
 // Carry today's most recent actual location into the next two hours only.
 const recent=visits.filter(v=>v.day===day&&!v.reviewOnly&&!v.ambiguous&&Number.isFinite(v.end)&&localInstant(day,v.end)<=ms&&ms-localInstant(day,v.end)<2*HOUR).sort((a,b)=>b.end-a.end)[0];
 if(recent){const r=recordedAt(localInstant(day,recent.end)-1,visits,places);if(r&&!r.unresolved)return {...r,source:"recent location estimate"};}
 }
 if(coord(home)&&!places.some(p=>p.status==="hidden"&&p.id===home.placeId))return {...coarseWeatherLocation(home),label:"Home",source:"home fallback"};
 return {label:"Choose a weather location",unresolved:true,source:"unknown"};
}
export function weatherSlots({day,axis,...context}){
 const marks=axis?axis.marks.filter(m=>Number.isFinite(m.elapsed)&&m.elapsed>=0&&m.elapsed<axis.length):Array.from({length:24},(_,i)=>({elapsed:i*60,time:String(i).padStart(2,"0")+":00",day}));
 return marks.map((m,i)=>{
 const ms=axis?axis.startMs+m.elapsed*60000:localInstant(day,m.elapsed);
 const time=m.stamp?.time||m.time||String(Math.floor(m.elapsed/60)).padStart(2,"0")+":00";
 return {id:i,minute:m.elapsed,ms,time,day:m.stamp?.day||m.day||day,location:weatherLocationAt({...context,axis,day,ms})};
 });
}
export function weatherRequestGroups(slots,nowMs){
 const current=utcDay(nowMs),groups=new Map();
 for(const s of slots){
 const loc=s.location;if(!loc?.key||!Number.isFinite(s.ms))continue;
 const date=utcDay(s.ms),delta=Math.round((Date.parse(date)-Date.parse(current))/DAY);
 if(delta>15||delta<0&&Date.parse(date)<Date.parse("1940-01-01"))continue;
 const archive=delta< -6,key=loc.key+"|"+date+"|"+(archive?"archive":"forecast");
 if(!groups.has(key)&&groups.size<12)groups.set(key,{key,loc,date,archive});
 }
 return [...groups.values()];
}
export function weatherUrl(g){
 const params=new URLSearchParams({latitude:String(g.loc.lat),longitude:String(g.loc.lng),start_date:g.date,end_date:g.date,timezone:"GMT",timeformat:"unixtime",temperature_unit:"celsius",wind_speed_unit:"mph",hourly:"temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m"+(g.archive?"":",precipitation_probability,uv_index,is_day"),daily:"sunrise,sunset"});
 return (g.archive?"https://archive-api.open-meteo.com/v1/archive":"https://api.open-meteo.com/v1/forecast")+"?"+params;
}
const val=(x)=>Number.isFinite(x)?x:null;
export function parseWeatherData(doc){
 if(!Array.isArray(doc?.hourly?.time)||!doc.hourly.time.length||doc.hourly.time.length>48)throw Error("Weather data unavailable");
 const h=doc.hourly,rows=h.time.map((t,i)=>({ms:t*1000,temp:val(h.temperature_2m?.[i]),feels:val(h.apparent_temperature?.[i]),humidity:val(h.relative_humidity_2m?.[i]),rain:val(h.precipitation?.[i]),chance:val(h.precipitation_probability?.[i]),wind:val(h.wind_speed_10m?.[i]),uv:val(h.uv_index?.[i]),code:val(h.weather_code?.[i]),isDay:val(h.is_day?.[i])})).filter(r=>Number.isFinite(r.ms)&&r.temp!==null);
 if(!rows.length)throw Error("No hourly temperatures available");
 return {rows,sunrise:(doc.daily?.sunrise||[]).filter(Number.isFinite).map(t=>t*1000),sunset:(doc.daily?.sunset||[]).filter(Number.isFinite).map(t=>t*1000)};
}
export function weatherForSlot(slot,groups,data){
 const group=groups.find(g=>g.loc.key===slot.location?.key&&g.date===utcDay(slot.ms));const entry=group&&data[group.key];
 if(!entry?.data)return null;
 const row=entry.data.rows.find(r=>r.ms<=slot.ms&&slot.ms<r.ms+HOUR);
 return row?{...row,archive:group.archive,stale:!!entry.stale}:null;
}
export function weatherKind(code,isDay){
 if(code===0)return isDay===0?"night":"clear";
 if(code===1||code===2)return isDay===0?"cloud-night":"partly-cloudy";
 if(code===3)return "cloudy";
 if(code===45||code===48)return "fog";
 if([71,73,75,77,85,86].includes(code))return "snow";
 if([95,96,99].includes(code))return "thunder";
 if(code>=51&&code<=82)return "rain";
 return "unknown";
}
