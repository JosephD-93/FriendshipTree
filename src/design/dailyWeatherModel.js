import {travelDayBoundary,zonedParts} from "./travelTimeModel.js";
import {airportForLabel} from "./weatherAirports.js";
// Local-only location resolution. Never send labels, events, or full GPS history to weather services.
const H=3600000,D=24*H,finite=Number.isFinite;
export const WEATHER_PREFS="ft_daily_weather_preferences_local_v1";
export const WEATHER_CACHE="ft_daily_weather_cache_local_v1";
const clean=v=>typeof v==="string"?v.trim().toLowerCase():"";
export function weatherCoord(v){
 if(!v||!finite(v.lat)||!finite(v.lng)||Math.abs(v.lat)>90||Math.abs(v.lng)>180)return null;
 // Approximately 5 km latitude grid; no exact address is transmitted.
 return {lat:Math.round(v.lat*20)/20,lng:Math.round(v.lng*20)/20};
}
export function weatherPlace(v,source,name){
 const c=weatherCoord(v);return c?{...c,source,name:name||v.name||v.label||"Recorded area",key:c.lat+","+c.lng}:null;
}
const dayUTC=ms=>new Date(ms).toISOString().slice(0,10);
const civilMinute=t=>{const m=/^(\d{1,2}):(\d{2})$/.exec(t||"");return m&&+m[1]<24&&+m[2]<60?+m[1]*60 + +m[2]:null;};
function civilStamp(ms){const d=new Date(ms);return {time:String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0"),day:[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};}
function matches(p,label){return [p.id,p.name,p.label,...(p.aliases||[])].some(v=>clean(v)&&clean(v)===clean(label));}
function resolve(label,places,aliases,source){
 if(!clean(label))return null;
 const alias=Object.hasOwn(aliases||{},clean(label))?aliases[clean(label)]:null, candidates=places.filter(p=>p.status==="recognised"&&matches(p,label)&&weatherCoord(p));
 const c=alias|| (candidates.length===1?candidates[0]:null);
 return weatherPlace(c,source,alias?.name||c?.name||label);
}
export function namedWeatherPlace(v,places=[],aliases={},override,home){
 const c=weatherCoord(v);if(!c)return null;const same=x=>{const p=weatherCoord(x);return p&&p.lat===c.lat&&p.lng===c.lng;};
 const known=[override,...Object.values(aliases),...places.filter(p=>p.status==="recognised"),home].filter(x=>same(x)&&typeof x.name==="string"&&x.name.trim()&&!/^\d+[.\s]*$/.test(x.name.trim()));
 const name=known[0]?.name||v.name||v.label||(same(home)?"Home area":"Unnamed area");
 return weatherPlace(v,"Current area",name);
}
export const weatherFreshness=(at,now=Date.now(),hours=3)=>!finite(at)||at<=0||at>now?"unknown":now-at>=24*H?"red":now-at>=hours*H?"amber":"green";
export const weatherFreshnessColour=(at,now,hours)=>({green:"#36b96f",amber:"#e6ab37",red:"#e05b57",unknown:"#9299a3"})[weatherFreshness(at,now,hours)];
export function normalizeWeatherPins(raw){return (Array.isArray(raw)?raw:[]).filter(p=>p&&typeof p.id==="string"&&typeof p.name==="string"&&weatherCoord(p)&&validZone(p.zone)).slice(0,5).map(p=>({...weatherCoord(p),id:p.id,name:p.name.slice(0,120),zone:p.zone}));}
function validZone(zone){try{if(!zone)return false;new Intl.DateTimeFormat("en",{timeZone:zone});return true}catch{return false}}
export function pinnedWeatherSlots(pin,day){
 const next=new Date(Date.parse(day+"T00:00:00Z")+D).toISOString().slice(0,10),a=travelDayBoundary(day,pin.zone),b=travelDayBoundary(next,pin.zone),place=weatherPlace(pin,"Pinned");
 const out=[];for(let ms=a;ms<b;ms+=H){const stamp=zonedParts(ms,pin.zone);out.push({minute:(ms-a)/60000,ms,time:stamp.time,day:stamp.day,zone:pin.zone,place});}return out;
}
function recorded(v,places){
 const p=places.find(p=>matches(p,v.placeId));
 if(v.ambiguous||v.reviewOnly||p?.status==="hidden"||v.status==="hidden")return null;
 return weatherPlace(weatherCoord(v)?v:p,"Recorded",p?.name||v.name||v.label);
}
export function weatherSlots({day,axis,today,nowMs=Date.now(),stays=[],visits=[],points=[],places=[],travel=[],events=[],home,override,aliases={},current,airports}){
 const slots=[],limit=axis?axis.length:1440,seen=new Set();
 const rows=travel.filter(r=>finite(r.startMs)&&finite(r.endMs)).sort((a,b)=>a.startMs-b.startMs);
 for(let minute=0;minute<limit;minute+=60){
  const ms=axis?axis.startMs+minute*60000:+new Date(day+"T"+String(Math.floor(minute/60)).padStart(2,"0")+":00");
  if(!finite(ms)||seen.has(ms))continue;seen.add(ms);
  const stamp=axis?axis.stampAt(minute):civilStamp(ms),wall=civilMinute(stamp.time);
  if(!axis&&stamp.day!==day)continue;
  const result={minute,ms,time:stamp.time,day:stamp.day,zone:stamp.zone||Intl.DateTimeFormat().resolvedOptions().timeZone,place:null,reason:"Location unknown"};
  const past=ms<nowMs-H/2,traveling=rows.find(r=>["flight","train"].includes(r.type)&&r.startMs<=ms&&r.endMs>ms);
  let place=weatherPlace(override,"Selected location");
  if(!place&&traveling&&!past){slots.push({...result,reason:"In transit"});continue;}
  if(!place&&past){
   const valid=visits.filter(v=>finite(v.startMs)&&finite(v.endMs)?v.startMs<=ms&&v.endMs>ms:!axis&&v.day===day&&v.start<=wall&&v.end>wall).map(v=>recorded(v,places)).filter(Boolean);
   const stay=(!axis?stays:[]).filter(v=>v.start<=wall&&v.end>wall).map(v=>recorded(v,places)).filter(Boolean);
   const candidates=stay.length?stay:valid;
   if(candidates.length&&new Set(candidates.map(v=>v.key)).size===1)place=candidates[0];
   if(!place&&!candidates.length){const gps=points.filter(p=>finite(p.t)&&p.t<=nowMs&&Math.abs(p.t-ms)<=H/2&&weatherCoord(p)).sort((a,b)=>Math.abs(a.t-ms)-Math.abs(b.t-ms))[0];place=gps?{...namedWeatherPlace(gps,places,aliases,override,home),source:"Recorded GPS"}:null;}
  }
  if(!place&&traveling){slots.push({...result,reason:"In transit"});continue;}
  if(!place&&day>=today){
   const event=events.filter(e=>{const a=civilMinute(e.startTime),b=civilMinute(e.endTime);return a!==null&&a<=wall&&wall<(b!==null&&b>a?b:a+30);}).find(e=>e.placeId||e.location);
   const active=rows.find(r=>["hotel","activity"].includes(r.type)&&r.startMs<=ms&&r.endMs>ms&&r.location);
   const last=rows.filter(r=>["flight","train"].includes(r.type)&&r.endMs<=ms&&ms-r.endMs<=7*D).sort((a,b)=>b.endMs-a.endMs)[0];
   const next=rows.find(r=>["flight","train"].includes(r.type)&&r.startMs>ms&&r.startMs-ms<=D);
   const label=event?.placeId||event?.location||active?.location||last?.destination||next?.origin;
   // Recent GPS can override a plan only around the present, never future travel.
   if(day===today&&Math.abs(ms-nowMs)<=H&&weatherCoord(current)&&finite(current.t)&&nowMs-current.t<=2*H&&current.t<=nowMs)place=namedWeatherPlace(current,places,aliases,override,home);
   if(!place&&day===today&&!past&&!event&&!active&&(!last||last.endMs<=nowMs)&&(!next||next.startMs>ms)&&current&&finite(current.t)&&nowMs-current.t<=2*H&&current.t<=nowMs)place={...namedWeatherPlace(current,places,aliases,override,home),source:"Current area (assumed)"};
   if(!place&&label){place=resolve(label,places,aliases,event||active?"Planned":"Travel destination (assumed)");const flightEndpoint=!event&&!active&&(last||next)?.type==="flight";if(!place&&flightEndpoint){const airport=airportForLabel(label,airports);place=weatherPlace(airport,"Airport area (assumed)",airport?airport.name+" ("+airport.code+")":null);}if(!place){slots.push({...result,reason:"Choose location",unresolved:String(label)});continue;}}
   if(!place&&day===today&&!past&&current&&finite(current.t)&&nowMs-current.t<=2*H&&current.t<=nowMs)place={...namedWeatherPlace(current,places,aliases,override,home),source:"Current area (assumed)"};
   if(!place&&!past)place=weatherPlace(home,"Home (assumed)","Home area");
  }
  slots.push({...result,place,reason:place?null:result.reason});
 }
 return slots;
}
export function weatherGroups(slots,now=Date.now()){
 const today=dayUTC(now),groups=new Map();
 for(const s of slots){if(!s.place)continue;const date=dayUTC(s.ms);
  const delta=(Date.parse(date)-Date.parse(today))/D;
  if(delta>15||date<"1940-01-01")continue;
  const historical=delta< -7,key=s.place.key+"|"+date+"|"+(historical?"archive":"forecast");
  if(!groups.has(key))groups.set(key,{key,date,historical,lat:s.place.lat,lng:s.place.lng});
  s.requestKey=key;
 }
 return [...groups.values()];
}
export function weatherUrl(g){
 const vars=["temperature_2m","weather_code","wind_speed_10m","relative_humidity_2m","precipitation","is_day",...(g.historical?[]:["precipitation_probability","uv_index"])];
 // Archive does not offer is_day consistently; derive day/night only when provided.
 if(g.historical)vars.splice(vars.indexOf("is_day"),1);
 const params=new URLSearchParams({latitude:String(g.lat),longitude:String(g.lng),start_date:g.date,end_date:g.date,timezone:"GMT",timeformat:"unixtime",hourly:vars.join(","),daily:"sunrise,sunset",wind_speed_unit:"mph"});
 return "https://"+(g.historical?"archive-api.open-meteo.com/v1/archive":"api.open-meteo.com/v1/forecast")+"?"+params;
}
export function weatherReading(doc,ms){
 const h=doc?.hourly;if(!Array.isArray(h?.time))return null;
 const i=h.time.indexOf(Math.floor(ms/H)*3600);
 if(i<0||!finite(h.temperature_2m?.[i]))return null;
 const get=k=>finite(h[k]?.[i])?h[k][i]:null;
 return {temp:get("temperature_2m"),code:get("weather_code"),wind:get("wind_speed_10m"),humidity:get("relative_humidity_2m"),rain:get("precipitation"),chance:get("precipitation_probability"),uv:get("uv_index"),isDay:get("is_day"),sunrise:finite(doc.daily?.sunrise?.[0])?doc.daily.sunrise[0]*1000:null,sunset:finite(doc.daily?.sunset?.[0])?doc.daily.sunset[0]*1000:null};
}
export function weatherCondition(code,isDay){
 if(code===0)return isDay===0?"moon":"sun";
 if(code===1||code===2)return isDay===0?"cloud-moon":"cloud-sun";
 if(code===3)return "cloud";
 if(code===45||code===48)return "fog";
 if([71,73,75,77,85,86].includes(code))return "snow";
 if(code>=95)return "storm";
 if(code>=51&&code<=82)return "rain";
 return "unknown";
}
export function readWeatherPrefs(storage){try{const p=JSON.parse(storage.getItem(WEATHER_PREFS)||"{}");return {enabled:p.enabled===true,rail:p.rail===true,animations:p.animations===true,aliases:p.aliases||{},days:p.days||{},pins:normalizeWeatherPins(p.pins),freshHours:[1,2,3,4,6].includes(p.freshHours)?p.freshHours:3};}catch{return {enabled:false,rail:false,animations:false,aliases:{},days:{},pins:[],freshHours:3};}}
export function readWeatherCache(storage){try{return JSON.parse(storage.getItem(WEATHER_CACHE)||"{}")||{};}catch{return {};}}
export function cacheFresh(entry,g,now){return !!g&&!!entry&&finite(entry.at)&&now-entry.at<(g.historical?30*D:H)&&now>=entry.at;}
export function saveWeatherCache(storage,cache){try{storage.setItem(WEATHER_CACHE,JSON.stringify(Object.fromEntries(Object.entries(cache).sort((a,b)=>b[1].at-a[1].at).slice(0,70))));}catch{}}


/** Presentation only: no additional weather requests. */
export function weatherTemperatureColor(temp){
 if(!Number.isFinite(temp))return "#9299a3";
 const stops=[[-20,"#549fe8"],[0,"#ffffff"],[15,"#ffe34d"],[25,"#ff941f"],[35,"#c51f32"],[45,"#8d224c"],[55,"#59216f"]];
 if(temp<=stops[0][0])return stops[0][1];
 for(let i=1;i<stops.length;i++){const [hi,b]=stops[i],[lo,a]=stops[i-1];if(temp<=hi){const t=(temp-lo)/(hi-lo);return "#"+[1,3,5].map(j=>Math.round(parseInt(a.slice(j,j+2),16)*(1-t)+parseInt(b.slice(j,j+2),16)*t).toString(16).padStart(2,"0")).join("");}}
 return stops[stops.length-1][1];
}
export function weatherWaterColor(chance){
 if(!Number.isFinite(chance)||chance<=5)return "#9299a3";
 if(chance<=20)return "#ffffff";
 if(chance<=50)return "#83cfff";
 return "#388df0";
}
export function weatherTimeColor(row,peak){
 const r=row?.reading;
 if(!r)return "#9299a3";
 if(Number.isFinite(peak)&&r.temp===peak)return "#f05252";
 const daylight=r.isDay===0||r.isDay===1?r.isDay===1:Number.isFinite(r.sunrise)&&Number.isFinite(r.sunset)&&Number.isFinite(row.ms)&&row.ms>=r.sunrise&&row.ms<r.sunset;
 return daylight?"#ffa13b":"#ffffff";
}
