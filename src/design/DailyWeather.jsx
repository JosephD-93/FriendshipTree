import React,{useEffect,useMemo,useState} from "react";
import {Cloud,CloudSun,CloudMoon,CloudRain,CloudSnow,CloudLightning,CloudFog,Sun,Moon,Wind,Droplets,Sunrise,Sunset,ChevronDown,RefreshCw,MapPin,Settings,Check} from "lucide-react";
import {getDay,ADVENTURE_EVENT} from "./adventureStorage.js";
import {readHome} from "./mapPeople.js";
import {WEATHER_CACHE_KEY,readWeatherPrefs,saveWeatherPrefs,weatherSlots,weatherRequestGroups,weatherUrl,parseWeatherData,weatherForSlot,weatherKind,coarseWeatherLocation} from "./dailyWeatherModel.js";
const DAY=86400000,MIN=60000;
const format=(n,suffix="")=>Number.isFinite(n)?Math.round(n)+suffix:"—";
const clock=ms=>new Date(ms).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"});
const icons={clear:Sun,night:Moon,"partly-cloudy":CloudSun,"cloud-night":CloudMoon,cloudy:Cloud,fog:CloudFog,rain:CloudRain,snow:CloudSnow,thunder:CloudLightning,unknown:Cloud};
const Icon=({row,size=20})=>{const Shape=icons[weatherKind(row?.code,row?.isDay)];return <Shape size={size} strokeWidth={1.7}/>};
const readCache=()=>{try{return JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY)||"{}")||{}}catch{return {}}};
const cacheWrite=(key,entry)=>{try{const cache={...readCache(),[key]:entry};const entries=Object.entries(cache).filter(([,v])=>v?.data&&Number.isFinite(v.saved)).sort((a,b)=>b[1].saved-a[1].saved).slice(0,96);localStorage.setItem(WEATHER_CACHE_KEY,JSON.stringify(Object.fromEntries(entries)))}catch{}};
const fresh=(entry,g,now)=>entry?.data&&now-entry.saved<(g.archive?30*DAY:30*MIN);
const pending=new Map();
async function fetchWeather(g){
 if(pending.has(g.key))return pending.get(g.key);
 const work=(async()=>{const response=await fetch(weatherUrl(g),{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error("Weather unavailable ("+response.status+")");
 const entry={data:parseWeatherData(await response.json()),saved:Date.now()};cacheWrite(g.key,entry);return entry;})();
 pending.set(g.key,work);
 try{return await work}finally{pending.delete(g.key)}
}
export function useDailyWeather({day,axis,now,visits,places,events,travel,person}){
 const [prefs,setPrefs]=useState(()=>readWeatherPrefs(localStorage)),[points,setPoints]=useState({day:null,rows:[]}),[result,setResult]=useState({key:"",data:{},busy:false,failed:0}),[revision,setRevision]=useState(0);
 const change=patch=>setPrefs(prev=>{const next={...prev,...patch};try{saveWeatherPrefs(localStorage,next)}catch{}return next;});
 const enabled=prefs.enabled&&person?.id==="me";
 useEffect(()=>{
 if(!enabled)return;
 let alive=true,timer,sequence=0;
 const days=axis?[-1,0,1].map(n=>new Date(Date.parse(day+"T00:00:00Z")+n*DAY).toISOString().slice(0,10)):[day];
 const load=()=>{const token=++sequence;Promise.all(days.map(d=>getDay(d).catch(()=>[]))).then(groups=>{if(alive&&token===sequence)setPoints({day,rows:groups.flatMap(x=>x||[])})});};
 const refresh=()=>{clearTimeout(timer);timer=setTimeout(load,2000)};
 load();window.addEventListener(ADVENTURE_EVENT,refresh);
 return()=>{alive=false;clearTimeout(timer);window.removeEventListener(ADVENTURE_EVENT,refresh)};
 },[enabled,day,axis]);
 // now.minute changes with the daily calendar clock; timestamps are absolute.
 const nowMs=Date.now(),today=now.date;
 const slots=useMemo(()=>enabled?weatherSlots({day,axis,nowMs:Date.now(),today,visits,places,events,travel,points:points.day===day?points.rows:[],home:readHome(person),prefs}):[],[enabled,day,axis,today,now.minute,visits,places,events,travel,points,person,prefs]);
 const groups=weatherRequestGroups(slots,nowMs),key=JSON.stringify(groups.map(g=>g.key).sort());
 useEffect(()=>{if(!enabled)return;const timer=setInterval(()=>setRevision(v=>v+1),30*MIN);return()=>clearInterval(timer)},[enabled]);
 useEffect(()=>{
 if(!enabled||!groups.length){setResult({key,data:{},busy:false,failed:0});return}
 let alive=true;const cache=readCache(),data={},todo=[];
 for(const g of groups){const entry=cache[g.key];if(entry?.data)data[g.key]={...entry,stale:!fresh(entry,g,Date.now())};if(!fresh(entry,g,Date.now()))todo.push(g);}
 setResult({key,data:{...data},busy:todo.length>0,failed:0});
 (async()=>{let failed=0;for(let i=0;i<todo.length&&alive;i+=3){await Promise.all(todo.slice(i,i+3).map(async g=>{try{data[g.key]=await fetchWeather(g)}catch{failed++}}));if(alive)setResult({key,data:{...data},busy:i+3<todo.length,failed});}})();
 return()=>{alive=false};
 },[enabled,key,revision]);
 const ready=result.key===key?result:{data:{},busy:enabled&&groups.length>0,failed:0};
 const hours=slots.map(s=>({...s,row:weatherForSlot(s,groups,ready.data)}));
 const unresolved=[...new Set(hours.filter(s=>s.location?.unresolved&&s.location.source!=="recorded"&&s.location.source!=="unknown").map(s=>s.location.label))];
 const assign=(target,loc)=>{const coarse=coarseWeatherLocation(loc);if(!coarse)return;const label=loc.label||loc.name||"Selected location";if(target==="day")change({days:[{...coarse,day,label},...prefs.days.filter(p=>p.day!==day)].slice(0,60)});else change({aliases:[{...coarse,name:target,label},...prefs.aliases.filter(p=>p.name!==target)].slice(0,100)});};
 return {enabled,prefs,change,hours,unresolved,places:places.filter(p=>p.status==="recognised"&&coarseWeatherLocation(p)),busy:ready.busy,failed:ready.failed,day,today,nowMs,axis,groups,data:ready.data,assign,clearDay:()=>change({days:prefs.days.filter(p=>p.day!==day)}),refresh:()=>setRevision(v=>v+1)};
}
export function DailyWeatherPanel({weather:w,palette:p}){
 const [expanded,setExpanded]=useState(false),[settings,setSettings]=useState(false),[target,setTarget]=useState("day"),[query,setQuery]=useState(""),[choices,setChoices]=useState([]),[searching,setSearching]=useState(false),[error,setError]=useState("");
 useEffect(()=>{setTarget("day");setChoices([]);setQuery("");setError("")},[w.day]);
 const button={border:"1px solid "+p.grid,borderRadius:8,background:p.surface,color:p.text,padding:"6px 8px",display:"inline-flex",alignItems:"center",justifyContent:"center",gap:5};
 if(!w.enabled)return <div style={{padding:"2px 10px 6px"}}><button type="button" style={{...button,width:"100%",justifyContent:"flex-start",fontSize:12}} onClick={()=>w.change({enabled:true})}><CloudSun size={17}/> Enable local weather <small style={{color:p.muted,marginLeft:"auto"}}>Approximate location · Open-Meteo</small></button></div>;
 const rows=w.hours.filter(h=>h.row),byNear=(ms)=>[...rows].sort((a,b)=>Math.abs(a.ms-ms)-Math.abs(b.ms-ms))[0];
 const representative=byNear(w.day===w.today?w.nowMs:new Date(w.day+"T12:00:00").getTime()),locs=[...new Set(rows.map(h=>h.location.key))],temps=rows.map(h=>h.row.temp).filter(Number.isFinite);
 const summary=representative?.row,head=representative?.location.label||w.unresolved[0]||w.hours.find(h=>h.location?.key)?.location.label||"Location unavailable";
 const daylight=locs.length===1?Object.values(w.data).flatMap(v=>v.data?.sunrise||[]).filter(ms=>ms>=w.hours[0]?.ms&&ms<(w.hours.at(-1)?.ms||0)+3600000):[];
 const dusk=locs.length===1?Object.values(w.data).flatMap(v=>v.data?.sunset||[]).filter(ms=>ms>=w.hours[0]?.ms&&ms<(w.hours.at(-1)?.ms||0)+3600000):[];
 const showTime=ms=>w.axis?w.axis.stampAt(w.axis.elapsedAt(ms)).time:clock(ms);
 const compactHours=w.hours.filter((h,i)=>i%3===0||i>0&&h.location?.label!==w.hours[i-1].location?.label);
 const search=async()=>{if(query.trim().length<2)return;setSearching(true);setError("");setChoices([]);try{const url="https://geocoding-api.open-meteo.com/v1/search?"+new URLSearchParams({name:query.trim().slice(0,100),count:"6",language:"en",format:"json"});const res=await fetch(url,{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error("City search unavailable");const j=await res.json();const found=(j.results||[]).filter(x=>Number.isFinite(x.latitude)&&Number.isFinite(x.longitude)).map(x=>({id:x.id,label:[x.name,x.admin1,x.country].filter(Boolean).join(", "),lat:x.latitude,lng:x.longitude}));setChoices(found);if(!found.length)setError("No matching cities. Try a nearby town or city.");}catch(e){setError(e.message)}finally{setSearching(false)}};
 const choose=loc=>{w.assign(target,loc);setChoices([]);setQuery("");setSettings(false);};
 return <section aria-label="Daily weather" style={{margin:"2px 10px 8px",border:"1px solid "+p.grid,borderRadius:10,color:p.text,background:p.surface,overflow:"hidden"}}>
 <div style={{display:"flex",alignItems:"center",padding:"6px 8px",gap:8}}>
 <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)} style={{border:0,background:"transparent",color:p.text,display:"flex",alignItems:"center",flex:1,minWidth:0,gap:8,textAlign:"left"}}>{summary?<Icon row={summary} size={25}/>:<Cloud size={24}/>}<span style={{display:"grid",flex:1,minWidth:0}}><b style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{head}{locs.length>1?" +"+(locs.length-1):""}</b><small style={{color:p.muted}}>{w.busy?"Updating…":summary?(representative.location.source+" · "+(summary.archive?"historical estimate":w.day<w.today?"recent model data":"forecast")+(summary.stale?" · cached":"")):w.day>w.today&&w.groups.length===0&&w.hours.some(h=>h.location?.key)?"Outside forecast range":w.failed?"Weather unavailable":"No weather for this location"}</small></span>{summary&&<span style={{fontSize:19,fontWeight:700}}>{format(summary.temp,"°")}</span>}{temps.length>0&&<small style={{color:p.muted,whiteSpace:"nowrap"}}>{format(Math.min(...temps),"°")}/{format(Math.max(...temps),"°")}</small>}<ChevronDown size={15} style={{transform:expanded?"rotate(180deg)":undefined}}/></button>
 <button type="button" aria-label="Weather settings" style={button} onClick={()=>setSettings(v=>!v)}><Settings size={16}/></button>
 </div>
 {w.unresolved.length>0&&<button type="button" style={{...button,margin:"0 8px 6px",fontSize:11}} onClick={()=>{setTarget(w.unresolved[0]);setSettings(true)}}><MapPin size={14}/> Link {w.unresolved[0]} to a weather location</button>}
 {expanded&&<div style={{display:"grid",gap:8,padding:"0 8px 8px"}}>
 <div style={{display:"flex",gap:8,overflowX:"auto",padding:"5px 0"}}>
 {compactHours.map(h=><div key={h.id} title={h.location?.label} style={{flex:"0 0 48px",textAlign:"center",fontSize:11,display:"grid",justifyItems:"center",gap:3}}><small style={{color:p.muted}}>{h.time}</small>{h.row?<><Icon row={h.row}/><b>{format(h.row.temp,"°")}</b><small style={{color:p.accent}}>{h.row.chance!=null?format(h.row.chance,"%"):h.row.rain!=null?h.row.rain.toFixed(1)+" mm":"—"}</small></>:<><span>{h.location?.transit?"✈":"—"}</span><small>{h.location?.transit?"Travel":"No data"}</small></>}<small style={{width:48,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",color:p.muted}}>{h.location?.label}</small></div>)}
 </div>
 {summary&&<div style={{display:"flex",flexWrap:"wrap",gap:10,fontSize:11,color:p.muted}}><span><Wind size={14}/> {format(summary.wind," mph")}</span><span><Droplets size={14}/> {format(summary.humidity,"%")}</span><span>Feels {format(summary.feels,"°")}</span>{summary.uv!=null&&<span>UV {format(summary.uv)}</span>}{daylight.length>0&&<span><Sunrise size={14}/> {showTime(daylight[0])}</span>}{dusk.length>0&&<span><Sunset size={14}/> {showTime(dusk[0])}</span>}</div>}
 <small style={{color:p.muted}}>Hourly model data, not an on-site measurement. Forecasts may change. <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" style={{color:p.accent}}>Open-Meteo</a></small>
 </div>}
 {settings&&<div style={{borderTop:"1px solid "+p.grid,padding:8,display:"grid",gap:8,fontSize:12}}>
 <label style={{display:"flex",justifyContent:"space-between",gap:8}}>Hourly timeline column <input type="checkbox" checked={w.prefs.rail} onChange={e=>w.change({rail:e.target.checked})}/></label>
 <label>Location selection <select style={{...button,width:"100%"}} value={target} onChange={e=>setTarget(e.target.value)}><option value="day">Override this entire day</option>{w.unresolved.map(s=><option key={s} value={s}>Link: {s}</option>)}</select></label>
 <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>{w.places.slice(0,12).map(loc=><button type="button" key={loc.id} style={button} onClick={()=>choose(loc)}>{loc.name}</button>)}</div>
 <label>Search for a public town or city (sent to Open-Meteo)<div style={{display:"flex",gap:5}}><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="e.g. Manchester, UK" style={{...button,minWidth:0,flex:1}}/><button type="button" style={button} disabled={searching||query.trim().length<2} onClick={search}>{searching?"…":"Find"}</button></div></label>
 {choices.map(loc=><button type="button" key={loc.id} style={button} onClick={()=>choose(loc)}>{loc.label}</button>)}
 {error&&<small role="alert">{error}</small>}
 {w.prefs.days.some(x=>x.day===w.day)&&<button type="button" style={button} onClick={w.clearDay}>Use automatic location again</button>}
 {w.prefs.aliases.length>0&&<details><summary>Saved destination links ({w.prefs.aliases.length})</summary>{w.prefs.aliases.map(a=><div key={a.name} style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:4}}><span>{a.name} → {a.label}</span><button type="button" style={button} onClick={()=>w.change({aliases:w.prefs.aliases.filter(x=>x.name!==a.name)})}>Remove</button></div>)}</details>}
 <small style={{color:p.muted}}>Only rounded coordinates (roughly 5 km grid) go to the weather API. Location selection and cached forecasts are stored on this device. No additional GPS permission requested.</small>
 <div style={{display:"flex",gap:6}}><button type="button" style={{...button,flex:1}} onClick={w.refresh}><RefreshCw size={14}/> Check for updates</button><button type="button" style={{...button,flex:1}} onClick={()=>{w.change({enabled:false});setSettings(false)}}>Turn off weather</button><button type="button" style={button} onClick={()=>setSettings(false)} aria-label="Done"><Check size={16}/></button></div>
 </div>}
 </section>;
}
export function DailyWeatherRail({weather:w,palette:p,height,cut,hourAt,inside}){
 if(!w.enabled||!w.prefs.rail)return null;
 return <aside aria-label="Hourly weather" style={{position:"relative",height,borderRight:"1px solid "+p.grid,color:p.muted,background:p.background,overflow:"hidden"}}>
 {w.hours.filter(h=>h.row&&h.minute>=cut&&!inside(h.minute)).map(h=><div key={h.id} title={h.time+" · "+h.location.label+" · "+format(h.row.temp,"°C")} style={{position:"absolute",top:hourAt(h.minute)+3,left:0,right:0,display:"grid",justifyItems:"center",fontSize:10,lineHeight:1.05,pointerEvents:"none"}}><Icon row={h.row} size={17}/>{format(h.row.temp,"°")}</div>)}
 </aside>;
}
