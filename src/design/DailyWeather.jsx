import {automaticNetworkAllowed,confirmNetworkDownload} from "./travelNetwork.js";
import {NETWORK_EVENT} from "./travelNetworkModel.js";
import React,{useEffect,useState} from "react";
import {Cloud,CloudSun,CloudMoon,Sun,Moon,CloudRain,CloudSnow,CloudFog,CloudLightning,HelpCircle,MapPin,Settings,RefreshCw,Wind,Droplets,Search,Sunrise,Sunset,Info,ChevronDown,ChevronUp} from "lucide-react";
import {readWeatherAirports,downloadWeatherAirports} from "./weatherAirports.js";
import {publishCalendarWeather} from "./calendarWeatherEffect.js";
import {WEATHER_PREFS,readWeatherPrefs,readWeatherCache,saveWeatherCache,cacheFresh,weatherSlots,weatherGroups,weatherUrl,weatherReading,weatherCondition,weatherCoord} from "./dailyWeatherModel.js";
const icons={sun:Sun,moon:Moon,"cloud-sun":CloudSun,"cloud-moon":CloudMoon,cloud:Cloud,fog:CloudFog,rain:CloudRain,snow:CloudSnow,storm:CloudLightning,unknown:HelpCircle};
const empty=()=>readWeatherPrefs(localStorage);
const fmt=(n,suffix="")=>Number.isFinite(n)?Math.round(n)+suffix:"—";
const placeName=place=>place&&(/^\d+[.\s]*$/.test(String(place.name||"").trim())?"":place.name);
const label=slot=>slot.place?(placeName(slot.place)||"Recorded location"):slot.reason;
const solarClock=(ms,slot)=>{if(!Number.isFinite(ms)||!slot)return null;try{const parts=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:slot.zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(ms).map(p=>[p.type,p.value]));return parts.year+"-"+parts.month+"-"+parts.day===slot.day?parts.hour+":"+parts.minute:null;}catch{return null;}};
const ico=(slot)=>icons[weatherCondition(slot?.reading?.code,slot?.reading?.isDay)]||HelpCircle;
function WeatherIcon({slot,size=19}){const Icon=ico(slot);return <Icon size={size} aria-hidden="true"/>;}
export function useDailyWeather(input){
 const [prefs,setPrefs]=useState(empty),[cache,setCache]=useState(()=>readWeatherCache(localStorage)),[status,setStatus]=useState({key:"",error:false,loading:false}),[revision,setRevision]=useState(0),[airports,setAirports]=useState(()=>readWeatherAirports(localStorage)),[airportBusy,setAirportBusy]=useState(false),[airportMessage,setAirportMessage]=useState("");
 const manual=React.useRef(false),paused=React.useRef(false);paused.current=!!status.paused;
 const update=patch=>setPrefs(old=>{const next={...old,...patch};try{localStorage.setItem(WEATHER_PREFS,JSON.stringify(next))}catch{}return next;});
 const slots=prefs.enabled?weatherSlots({...input,aliases:prefs.aliases,override:prefs.days[input.day],airports}):[];
 const groups=weatherGroups(slots),signature=JSON.stringify(groups),enabled=prefs.enabled;
 useEffect(()=>{
  if(!enabled)return;
  const controller=new AbortController(),groupList=JSON.parse(signature),now=Date.now(),old=readWeatherCache(localStorage),missing=groupList.filter(g=>!cacheFresh(old[g.key],g,now));
  setCache(old);setStatus({key:signature,error:false,loading:missing.length>0});
  if(!missing.length){manual.current=false;return;}
  const explicit=manual.current;manual.current=false;
  let live=true;
  (async()=>{if(!explicit&&!await automaticNetworkAllowed()){if(live)setStatus({key:signature,error:false,loading:false,paused:true});return;}if(!live)return;let failed=false;const next={...old};
   // Bounded concurrency: no more than four requests in flight, no periodic GPS transmission.
   for(let i=0;i<missing.length&&live;i+=4){
    if(!explicit&&!await automaticNetworkAllowed()){if(live){saveWeatherCache(localStorage,next);setCache(next);setStatus({key:signature,error:false,loading:false,paused:true});}return;}
    if(!live)return;await Promise.all(missing.slice(i,i+4).map(async g=>{try{
      const res=await fetch(weatherUrl(g),{signal:AbortSignal.any?AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]):controller.signal,credentials:"omit",redirect:"error",referrerPolicy:"no-referrer"});
      if(!res.ok)throw Error("Weather unavailable");const doc=await res.json();
      if(!Array.isArray(doc?.hourly?.time)||!doc.hourly.time.length)throw Error("No hourly data");
      next[g.key]={at:Date.now(),doc};
    }catch{failed=true;}}));
   }
   if(live){saveWeatherCache(localStorage,next);setCache(next);setStatus({key:signature,error:failed,loading:false});}
  })();
  return()=>{live=false;controller.abort();};
 },[enabled,signature,revision]);
 // Refresh once per hour while the page is open, never in the background.
 useEffect(()=>{if(!enabled)return;const id=setInterval(()=>setRevision(v=>v+1),3600000);return()=>clearInterval(id)},[enabled]);
 useEffect(()=>{if(!enabled)return;const retry=()=>setRevision(v=>v+1);window.addEventListener(NETWORK_EVENT,retry);window.addEventListener("online",retry);window.addEventListener("focus",retry);const timer=setInterval(()=>{if(document.visibilityState==="visible"&&paused.current)retry()},60000);return()=>{window.removeEventListener(NETWORK_EVENT,retry);window.removeEventListener("online",retry);window.removeEventListener("focus",retry);clearInterval(timer)}},[enabled]);
 const refresh=async()=>{if(!await confirmNetworkDownload("Refresh weather",[...new Set(groups.map(g=>new URL(weatherUrl(g)).hostname))]))return;manual.current=true;const next={...readWeatherCache(localStorage)};for(const g of groups)if(next[g.key])next[g.key]={...next[g.key],at:0};saveWeatherCache(localStorage,next);setRevision(v=>v+1);};
 const rows=slots.map(s=>({...s,reading:weatherReading(cache[s.requestKey]?.doc,s.ms),stale:!!cache[s.requestKey]&&!cacheFresh(cache[s.requestKey],groups.find(g=>g.key===s.requestKey),Date.now())}));
 const activeRow=rows.find(r=>input.nowMs>=r.ms&&input.nowMs<r.ms+3600000);
 const effectKind=prefs.enabled&&prefs.animations&&input.day===input.today&&!activeRow?.stale&&activeRow?.reading?weatherCondition(activeRow.reading.code,activeRow.reading.isDay):null;
 useEffect(()=>{publishCalendarWeather(effectKind?{day:input.day,kind:effectKind}:null);return()=>publishCalendarWeather(null)},[input.day,effectKind]);
 const unresolved=[...new Set(rows.map(r=>r.unresolved).filter(Boolean))];
 const setLocation=(target,place)=>{const c=weatherCoord(place);if(!c)return;const value={...c,name:place.name};if(target==="day")update({days:{...prefs.days,[input.day]:value}});else update({aliases:{...prefs.aliases,[target.trim().toLowerCase()]:value}});};
 const clearLocation=()=>{const days={...prefs.days};delete days[input.day];update({days});};
 const downloadAirports=async()=>{if(airportBusy||!await confirmNetworkDownload("Download worldwide airport directory (~13 MB)","davidmegginson.github.io"))return;setAirportBusy(true);setAirportMessage("");try{const next=await downloadWeatherAirports(localStorage);setAirports(next);setAirportMessage(Object.keys(next).length+" airport codes available offline.");}catch(e){setAirportMessage(e.message||"Airport directory unavailable; existing data retained.");}finally{setAirportBusy(false);}};
 return {prefs,update,rows,unresolved,airportCount:Object.keys(airports).length,airportBusy,airportMessage,downloadAirports,setLocation,clearLocation,override:prefs.days[input.day],refresh,loading:status.key===signature&&status.loading,error:status.key===signature&&status.error,paused:status.key===signature&&status.paused,day:input.day,today:input.today,nowMs:input.nowMs};
}
export function DailyWeather({weather:w,palette:p}){
 const [settings,setSettings]=useState(false),[expanded,setExpanded]=useState(false),[query,setQuery]=useState(""),[target,setTarget]=useState("day"),[results,setResults]=useState([]),[searching,setSearching]=useState(false),[searchError,setSearchError]=useState("");
 const [selected,setSelected]=useState(null),[info,setInfo]=useState(false),[collapsed,setCollapsed]=useState(()=>localStorage.getItem("ft_daily_weather_collapsed")==="true");
 const toggle=()=>setCollapsed(v=>{localStorage.setItem("ft_daily_weather_collapsed",String(!v));return !v});
 useEffect(()=>{setTarget("day");setResults([]);setSelected(null);setQuery("");setSearchError("")},[w.day]);
 const found=w.rows.filter(r=>r.reading),headline=selected!=null?found.find(r=>r.minute===selected):w.day===w.today?found.find(r=>w.nowMs>=r.ms&&w.nowMs<r.ms+3600000):found.find(r=>r.time==="12:00")||found[0];
 const places=[...new Set(w.rows.filter(r=>r.place).map(r=>placeName(r.place)).filter(Boolean))],temps=found.filter(r=>r.place?.key===headline?.place?.key).map(r=>r.reading.temp);
 const sample=expanded?w.rows:w.rows.filter(r=>r.minute%180===0);
 const b={border:"1px solid "+p.grid,borderRadius:8,background:p.background,color:p.text,padding:"6px 9px",font:"inherit",minHeight:32};
 const lookup=async()=>{if(query.trim().length<2||searching)return;setSearching(true);setSearchError("");setResults([]);
 try{if(!await confirmNetworkDownload("Search weather location","geocoding-api.open-meteo.com"))return;const u=new URL("https://geocoding-api.open-meteo.com/v1/search");u.search=new URLSearchParams({name:query.trim(),count:"8",language:"en",format:"json"});
 const r=await fetch(u,{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error();const d=await r.json();setResults((d.results||[]).map(x=>({lat:x.latitude,lng:x.longitude,name:[x.name,x.admin1,x.country].filter(Boolean).join(", ")})).filter(weatherCoord));if(!d.results?.length)setSearchError("No matching places. Try a nearby city.");}catch{setSearchError("Location search unavailable.");}finally{setSearching(false);}};
 return <section className="ft-daily-weather" style={{background:p.surface,color:p.text,border:"1px solid "+p.grid,borderRadius:10,margin:"0 10px 8px",padding:8,display:"grid",gap:6,minWidth:0}}>
 <header style={{display:"flex",alignItems:"center",gap:8,minWidth:0}}>{headline?<WeatherIcon slot={headline} size={23}/>:<CloudSun size={21}/>}<div style={{flex:1,minWidth:0}}><strong>Weather</strong>{w.prefs.enabled&&(headline?placeName(headline.place):places.join(" · "))&&<small style={{display:"block",color:p.muted,overflowWrap:"anywhere"}}>{headline?placeName(headline.place):places.join(" · ")}</small>}</div>{headline&&<b style={{fontSize:22}}>{fmt(headline.reading.temp,"°")}</b>}<button type="button" aria-label={collapsed?"Expand weather":"Collapse weather"} aria-expanded={!collapsed} onClick={toggle} style={b}>{collapsed?<ChevronDown size={16}/>:<ChevronUp size={16}/>}</button><button type="button" aria-label="Weather information" aria-expanded={info} onClick={()=>setInfo(v=>!v)} style={b}><Info size={16}/></button><button type="button" aria-label="Weather settings" aria-expanded={settings} onClick={()=>setSettings(!settings)} style={b}><Settings size={16}/></button></header>
 {(!collapsed||info||settings)&&<>{!w.prefs.enabled?<><small style={{color:p.muted}}>Use recorded and planned locations for local forecasts. Sends only approximate coordinates (~5 km grid) to Open-Meteo, never your journal or exact address.</small><button style={b} onClick={()=>w.update({enabled:true})}>Enable daily weather</button></>:<>
 {found.length>0&&<><div style={{display:"flex",flexWrap:"wrap",gap:10,fontSize:11,color:p.muted}}>{temps.length>0&&<span title="Range for selected area">{fmt(Math.min(...temps),"°")} / {fmt(Math.max(...temps),"°")}</span>}{headline&&<><span><Wind size={13}/> {fmt(headline.reading.wind," mph")}</span><span><Droplets size={13}/> {fmt(headline.reading.humidity,"%")}</span>{headline.reading.uv!=null&&<span>UV {fmt(headline.reading.uv)}</span>}{solarClock(headline.reading.sunrise,headline)&&<span title="Sunrise in journal clock"><Sunrise size={13}/> {solarClock(headline.reading.sunrise,headline)}</span>}{solarClock(headline.reading.sunset,headline)&&<span title="Sunset in journal clock"><Sunset size={13}/> {solarClock(headline.reading.sunset,headline)}</span>}</>}{places.length>1&&<span title="Hourly readings may use different locations">{places.length} areas</span>}</div><div style={{display:"flex",overflowX:"auto",gap:3,minWidth:0}}>{sample.map(r=><button type="button" key={r.minute} title={r.time+" · "+label(r)} aria-label={r.time+" "+label(r)+" "+fmt(r.reading?.temp," degrees")} aria-pressed={headline?.minute===r.minute} onClick={()=>setSelected(r.minute)} style={{...b,flex:"1 0 42px",padding:"4px 2px",display:"grid",justifyItems:"center",gap:3,fontSize:10,borderColor:headline?.minute===r.minute?p.accent:p.grid}}><span>{r.time}</span>{r.reading?<><WeatherIcon slot={r}/><b>{fmt(r.reading.temp,"°")}</b><span style={{color:p.muted}}>{r.reading.chance!=null?fmt(r.reading.chance,"%"):Number.isFinite(r.reading.rain)?r.reading.rain.toFixed(1)+" mm":"—"}</span></>:<><MapPin size={17}/><span>—</span></>}</button>)}</div></>}
 <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap",fontSize:11,color:p.muted}}><span style={{flex:1}}>{w.loading?"Updating…":w.paused||w.error||w.rows.some(r=>r.stale)?"Cached":""}</span>{info&&<div style={{flexBasis:"100%"}}>{headline&&<div>{label(headline)}</div>}{w.loading?"Updating…":w.paused?"Wi-Fi update paused · cached weather":w.error?"Some weather unavailable; cached data may be shown.":w.rows.some(r=>r.stale)?"Cached weather":w.day<w.today?"Historical model estimates":w.day>w.today?"Forecast · may change":"Forecast / recent model data"} · <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" style={{color:p.muted}}>Open-Meteo</a><div>Hourly weather follows recorded and planned locations; tap a time to see its area. The range is for the selected area.</div></div>}<button style={b} onClick={()=>setExpanded(v=>!v)} aria-pressed={expanded}>{expanded?"3 hourly":"Hourly"}</button><button style={b} onClick={w.refresh} aria-label="Refresh weather" disabled={w.loading}><RefreshCw size={15}/></button></div>
 {!found.length&&!w.loading&&<small>Weather unavailable for this day or location. Forecasts extend up to 16 days; older weather is a model estimate.</small>}
 {w.unresolved.length>0&&<small style={{color:p.muted}}>Unmapped planned locations: {w.unresolved.join(", ")}. Choose a nearby city in settings to remember it for future bookings.</small>}
 </>}
 {settings&&<div style={{display:"grid",gap:6,borderTop:"1px solid "+p.grid,paddingTop:6}}><label><input type="checkbox" checked={w.prefs.enabled} onChange={e=>w.update({enabled:e.target.checked})}/> Enable automatic weather</label><label><input type="checkbox" checked={w.prefs.rail} onChange={e=>w.update({rail:e.target.checked})}/> Show hourly timeline column</label><label><input type="checkbox" checked={w.prefs.animations} onChange={e=>w.update({animations:e.target.checked})}/> Weather animations for today</label>{w.prefs.enabled&&<><label>Set location for<select style={{...b,width:"100%"}} value={target} onChange={e=>{setTarget(e.target.value);setResults([])}}><option value="day">This day only</option>{w.unresolved.map(v=><option key={v} value={v}>Remember: {v}</option>)}</select></label><div style={{display:"flex",gap:5}}><input style={{...b,flex:1,minWidth:0}} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search city or town"/><button style={b} onClick={lookup} disabled={searching||query.trim().length<2}><Search size={16}/></button></div>{searching&&<small>Searching…</small>}{searchError&&<small role="alert">{searchError}</small>}{results.map((r,i)=><button key={i} style={{...b,textAlign:"left"}} onClick={()=>{w.setLocation(target,r);setResults([]);setQuery("");setTarget("day")}}>{r.name}</button>)}{w.override&&<button style={b} onClick={w.clearLocation}>Clear day override · {w.override.name}</button>}<button style={b} disabled={w.airportBusy} onClick={w.downloadAirports}>{w.airportBusy?"Downloading airport directory…":"Download worldwide airport directory (~13 MB)"}</button><small>{w.airportMessage||w.airportCount+" airport codes available offline · OurAirports public-domain data"}</small><small style={{color:p.muted}}>Location names remain on this device; only your explicit city search is sent to the geocoding service. You can disable weather at any time.</small></>}</div>}
 </>}
 </section>;
}
export function DailyWeatherRail({weather:w,palette:p,height,at}){
 const marks=[];let last=-Infinity;
 for(const row of w.rows){if(!row.reading)continue;const y=at(row.minute);if(!Number.isFinite(y)||y<0||y>=height||y-last<28)continue;last=y;marks.push({...row,y});}
 return <aside aria-label="Hourly weather timeline" style={{height,position:"relative",color:p.muted,minWidth:0}}>{marks.map(r=><span key={r.minute} title={r.time+" "+label(r)+" · "+fmt(r.reading.temp,"°")} style={{position:"absolute",top:r.y,left:0,right:0,display:"grid",justifyItems:"center",fontSize:9,lineHeight:1,pointerEvents:"none"}}><WeatherIcon slot={r} size={15}/><span>{fmt(r.reading.temp,"°")}</span></span>)}</aside>;
}
