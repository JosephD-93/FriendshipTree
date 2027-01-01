import {automaticNetworkAllowed,confirmNetworkDownload} from "./travelNetwork.js";
import {NETWORK_EVENT} from "./travelNetworkModel.js";
import React,{useEffect,useState} from "react";
import {Cloud,CloudSun,CloudMoon,Sun,Moon,CloudRain,CloudSnow,CloudFog,CloudLightning,HelpCircle,MapPin,Settings,RefreshCw,Wind,Droplets,Search,Sunrise,Sunset,Info,ChevronDown,ChevronUp,ChevronLeft,ChevronRight,Pin,X} from "lucide-react";
import {readWeatherAirports,downloadWeatherAirports} from "./weatherAirports.js";
import {zonedParts} from "./travelTimeModel.js";
import {publishCalendarWeather} from "./calendarWeatherEffect.js";
import {WEATHER_PREFS,readWeatherPrefs,readWeatherCache,saveWeatherCache,cacheFresh,weatherSlots,weatherGroups,weatherUrl,weatherReading,weatherCondition,weatherCoord,weatherTemperatureColor,weatherWaterColor,weatherTimeColor,weatherFreshness,weatherFreshnessColour,pinnedWeatherSlots,normalizeWeatherPins} from "./dailyWeatherModel.js";
const icons={sun:Sun,moon:Moon,"cloud-sun":CloudSun,"cloud-moon":CloudMoon,cloud:Cloud,fog:CloudFog,rain:CloudRain,snow:CloudSnow,storm:CloudLightning,unknown:HelpCircle};
const empty=()=>readWeatherPrefs(localStorage);
const fmt=(n,suffix="")=>Number.isFinite(n)?Math.round(n)+suffix:"—";
const placeName=place=>place&&(/^\d+[.\s]*$/.test(String(place.name||"").trim())?"":place.name);
const label=slot=>slot.place?(placeName(slot.place)||"Recorded location"):slot.reason;
const solarClock=(ms,slot)=>{if(!Number.isFinite(ms)||!slot)return null;try{const parts=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:slot.zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(ms).map(p=>[p.type,p.value]));return parts.year+"-"+parts.month+"-"+parts.day===slot.day?parts.hour+":"+parts.minute:null;}catch{return null;}};
const ico=(slot)=>icons[weatherCondition(slot?.reading?.code,slot?.reading?.isDay)]||HelpCircle;
function WeatherIcon({slot,size=19}){
 const kind=weatherCondition(slot?.reading?.code,slot?.reading?.isDay),Icon=ico(slot);
 if(kind==="sun")return <Sun size={size} color="#ffe34d" aria-hidden="true"/>;
 if(kind==="moon")return <Moon size={size} color="#ffffff" fill="#ffffff" aria-hidden="true"/>;
 if(["cloud","cloud-sun","cloud-moon","rain","snow","storm","fog"].includes(kind))return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 {kind==="cloud-sun"&&<g stroke="#ffe34d"><path d="M13 5a4 4 0 0 1 6 5M17 1v2m5 4h-2M21 2l-1.5 1.5M11 2l1.5 1.5"/></g>}
 {kind==="cloud-moon"&&<path fill="#ffffff" stroke="#ffffff" d="M17 2a5 5 0 0 0 5 7 5 5 0 1 1-5-7Z"/>}
 <path stroke="#ffffff" d="M5.5 17a4.5 4.5 0 1 1 .4-9A6 6 0 0 1 17 11a3 3 0 1 1 0 6Z"/>
 {kind==="rain"&&<path stroke="#388df0" d="m7 19-1 3m6-3-1 3m6-3-1 3"/>}
 {kind==="storm"&&<path stroke="#388df0" d="m13 16-3 4h4l-2 3"/>}
 {kind==="snow"&&<path stroke="#ffffff" d="M7 20v1m5-1v1m5-1v1"/>}
 {kind==="fog"&&<path stroke="#ffffff" d="M4 20h16m-12 3h9"/>}
 </svg>;
 return <Icon size={size} aria-hidden="true"/>;
}
const weatherInk={textShadow:"0 0 2px #50545b"};
function WeatherMetric({icon:Icon,label,value,color,p}){return <div style={{display:"flex",alignItems:"center",gap:7,minWidth:0,padding:"7px 5px",borderRadius:8,background:p.background}}><Icon size={21} color={color} style={{flexShrink:0}} aria-hidden="true"/><div style={{minWidth:0}}><small style={{display:"block",color:p.muted,fontSize:10}}>{label}</small><b style={{fontSize:13,color:color||p.text,...(color?weatherInk:{})}}>{value}</b></div></div>;}

export function useDailyWeather(input){
 const [prefs,setPrefs]=useState(empty),[cache,setCache]=useState(()=>readWeatherCache(localStorage)),[status,setStatus]=useState({key:"",error:false,loading:false}),[revision,setRevision]=useState(0),[airports,setAirports]=useState(()=>readWeatherAirports(localStorage)),[airportBusy,setAirportBusy]=useState(false),[airportMessage,setAirportMessage]=useState("");
 const [pinDays,setPinDays]=useState({});
 const pinDate=pin=>pinDays[pin.id]||zonedParts(input.nowMs,pin.zone).day;
 const stepPin=(id,delta)=>setPinDays(old=>{const current=old[id]||pinDate((prefs.pins||[]).find(p=>p.id===id));return {...old,[id]:new Date(Date.parse(current+"T00:00:00Z")+delta*86400000).toISOString().slice(0,10)};});
 const resetPin=id=>setPinDays(old=>{const next={...old};delete next[id];return next;});
 const manual=React.useRef(false),paused=React.useRef(false);paused.current=!!status.paused;
 const update=patch=>setPrefs(old=>{const next={...old,...patch};try{localStorage.setItem(WEATHER_PREFS,JSON.stringify(next))}catch{}return next;});
 const slots=prefs.enabled?weatherSlots({...input,aliases:{...Object.fromEntries(Object.entries(prefs.days).map(([d,p])=>["saved-day:"+d,p])),...prefs.aliases},override:prefs.days[input.day],airports}):[];
 const pinSlots=prefs.enabled?(prefs.pins||[]).map(pin=>({pin,day:pinDate(pin),slots:pinnedWeatherSlots(pin,pinDate(pin))})):[];
 const groups=weatherGroups([...slots,...pinSlots.flatMap(p=>p.slots)]),signature=JSON.stringify(groups),enabled=prefs.enabled;
 useEffect(()=>{
  if(!enabled)return;
  const controller=new AbortController(),groupList=JSON.parse(signature),now=Date.now(),old=readWeatherCache(localStorage),missing=groupList.filter(g=>manual.current||!cacheFresh(old[g.key],g,now));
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
 const refresh=async()=>{if(!await confirmNetworkDownload("Refresh weather",[...new Set(groups.map(g=>new URL(weatherUrl(g)).hostname))]))return;manual.current=true;setRevision(v=>v+1);};
 const enrich=s=>({...s,reading:weatherReading(cache[s.requestKey]?.doc,s.ms),updated:cache[s.requestKey]?.at||null,stale:!!cache[s.requestKey]&&!cacheFresh(cache[s.requestKey],groups.find(g=>g.key===s.requestKey),Date.now())});
 const rows=slots.map(enrich),pinned=pinSlots.map(p=>({...p,rows:p.slots.map(enrich)}));
 const activeRow=rows.find(r=>input.nowMs>=r.ms&&input.nowMs<r.ms+3600000);
 const effectKind=prefs.enabled&&prefs.animations&&input.day===input.today&&!activeRow?.stale&&activeRow?.reading?weatherCondition(activeRow.reading.code,activeRow.reading.isDay):null;
 useEffect(()=>{publishCalendarWeather(effectKind?{day:input.day,kind:effectKind}:null);return()=>publishCalendarWeather(null)},[input.day,effectKind]);
 const unresolved=[...new Set(rows.map(r=>r.unresolved).filter(Boolean))];
 const setLocation=(target,place)=>{const c=weatherCoord(place);if(!c)return;const value={...c,name:place.name,zone:place.zone};if(target==="day")update({days:{...prefs.days,[input.day]:value}});else update({aliases:{...prefs.aliases,[target.trim().toLowerCase()]:value}});};
 const clearLocation=()=>{const days={...prefs.days};delete days[input.day];update({days});};
 const downloadAirports=async()=>{if(airportBusy||!await confirmNetworkDownload("Download worldwide airport directory (~13 MB)","davidmegginson.github.io"))return;setAirportBusy(true);setAirportMessage("");try{const next=await downloadWeatherAirports(localStorage);setAirports(next);setAirportMessage(Object.keys(next).length+" airport codes available offline.");}catch(e){setAirportMessage(e.message||"Airport directory unavailable; existing data retained.");}finally{setAirportBusy(false);}};
 const addPin=place=>{if((prefs.pins||[]).length>=5)return;const pin={...place,id:crypto.randomUUID()};update({pins:normalizeWeatherPins([...(prefs.pins||[]),pin])});};
 const removePin=id=>update({pins:(prefs.pins||[]).filter(p=>p.id!==id)});
 return {prefs,update,rows,pinned,stepPin,resetPin,addPin,removePin,home:input.home,unresolved,airportCount:Object.keys(airports).length,airportBusy,airportMessage,downloadAirports,setLocation,clearLocation,override:prefs.days[input.day],refresh,loading:status.key===signature&&status.loading,error:status.key===signature&&status.error,paused:status.key===signature&&status.paused,day:input.day,today:input.today,nowMs:input.nowMs};
}
export function DailyWeather({weather:w,palette:p}){
 const [settings,setSettings]=useState(false),[interval,setIntervalHours]=useState(()=>{const n=Number(localStorage.getItem("ft_daily_weather_interval"));return [1,2,3,4,6].includes(n)?n:3}),[details,setDetails]=useState(false),[query,setQuery]=useState(""),[target,setTarget]=useState("day"),[results,setResults]=useState([]),[searching,setSearching]=useState(false),[searchError,setSearchError]=useState("");
 const [selected,setSelected]=useState(null),[info,setInfo]=useState(false),[collapsed,setCollapsed]=useState(()=>localStorage.getItem("ft_daily_weather_collapsed")==="true");
 const toggle=()=>setCollapsed(v=>{localStorage.setItem("ft_daily_weather_collapsed",String(!v));return !v});
 useEffect(()=>{setTarget("day");setResults([]);setSelected(null);setQuery("");setSearchError("")},[w.day]);
 const found=w.rows.filter(r=>r.reading),headline=selected!=null?found.find(r=>r.minute===selected):w.day===w.today?found.find(r=>w.nowMs>=r.ms&&w.nowMs<r.ms+3600000):found.find(r=>r.time==="12:00")||found[0];
 const places=[...new Set(w.rows.filter(r=>r.place).map(r=>placeName(r.place)).filter(Boolean))],temps=found.filter(r=>r.place?.key===headline?.place?.key).map(r=>r.reading.temp);
 const peak=found.reduce((max,r)=>Number.isFinite(r.reading.temp)?Math.max(max,r.reading.temp):max,-Infinity),peakRow=found.find(r=>r.reading.temp===peak),sample=w.rows.filter(r=>r.minute%(interval*60)===0||r.minute===peakRow?.minute);
 const b={border:"1px solid "+p.grid,borderRadius:8,background:p.background,color:p.text,padding:"6px 9px",font:"inherit",minHeight:32};
 const lookup=async()=>{if(query.trim().length<2||searching)return;setSearching(true);setSearchError("");setResults([]);
 try{if(!await confirmNetworkDownload("Search weather location","geocoding-api.open-meteo.com"))return;const u=new URL("https://geocoding-api.open-meteo.com/v1/search");u.search=new URLSearchParams({name:query.trim(),count:"8",language:"en",format:"json"});
 const r=await fetch(u,{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error();const d=await r.json();setResults((d.results||[]).map(x=>({lat:x.latitude,lng:x.longitude,name:[x.name,x.admin1,x.country].filter(Boolean).join(", "),zone:x.timezone})).filter(weatherCoord));if(!d.results?.length)setSearchError("No matching places. Try a nearby city.");}catch{setSearchError("Location search unavailable.");}finally{setSearching(false);}};
 return <section className="ft-daily-weather" style={{background:p.surface,color:p.text,border:"1px solid "+p.grid,borderRadius:10,margin:"0 10px 8px",padding:8,display:"grid",gap:6,minWidth:0}}>
 <header style={{display:"flex",alignItems:"center",gap:8,minWidth:0}}>{headline?<WeatherIcon slot={headline} size={23}/>:<Cloud size={21} color="#ffffff"/>}<div style={{flex:1,minWidth:0}}><strong>Weather</strong>{w.prefs.enabled&&(headline?placeName(headline.place):places.join(" · "))&&<small style={{display:"block",color:weatherFreshnessColour(headline?.updated,Date.now(),w.prefs.freshHours),overflowWrap:"anywhere"}} title={headline?.updated?"Updated "+new Date(headline.updated).toLocaleString():"No downloaded weather"}>{headline?placeName(headline.place):places.join(" · ")}</small>}</div>{headline&&<b style={{fontSize:22,color:weatherTemperatureColor(headline.reading.temp),...weatherInk}}>{fmt(headline.reading.temp,"°")}</b>}<button type="button" aria-label={collapsed?"Expand weather":"Collapse weather"} aria-expanded={!collapsed} onClick={toggle} style={b}>{collapsed?<ChevronDown size={16}/>:<ChevronUp size={16}/>}</button>{w.prefs.enabled&&<button type="button" aria-label={details&&!collapsed?"Hide weather details":"Show weather details"} aria-expanded={details&&!collapsed} onClick={()=>{if(collapsed){toggle();setDetails(true)}else setDetails(v=>!v)}} style={{...b,display:"grid",gap:0,justifyItems:"center",padding:"3px 9px"}}>{details&&!collapsed?<><ChevronUp size={13}/><ChevronUp size={13} style={{marginTop:-7}}/></>:<><ChevronDown size={13}/><ChevronDown size={13} style={{marginTop:-7}}/></>}</button>}</header>
 {!collapsed&&<>{!w.prefs.enabled?<><small style={{color:p.muted}}>Use recorded and planned locations for local forecasts. Sends only approximate coordinates (~5 km grid) to Open-Meteo, never your journal or exact address.</small><button style={b} onClick={()=>w.update({enabled:true})}>Enable daily weather</button></>:<>
 {found.length>0&&<><div style={{display:"flex",overflowX:"auto",gap:3,minWidth:0}}>{sample.map(r=><button type="button" key={r.minute} title={r.time+" · "+label(r)} aria-label={r.time+" "+label(r)+" "+fmt(r.reading?.temp," degrees")} aria-pressed={headline?.minute===r.minute} onClick={()=>setSelected(r.minute)} style={{...b,flex:"1 0 42px",padding:"4px 2px",display:"grid",justifyItems:"center",gap:3,fontSize:10,borderColor:headline?.minute===r.minute?p.accent:p.grid}}><span style={{color:weatherTimeColor(r,peak),...weatherInk,fontWeight:r.reading?.temp===peak?700:500}}>{r.time}</span>{r.reading?<><WeatherIcon slot={r}/><b style={{color:weatherTemperatureColor(r.reading.temp),...weatherInk}}>{fmt(r.reading.temp,"°")}</b><span style={{color:r.reading.chance!=null?weatherWaterColor(r.reading.chance):p.muted,...(r.reading.chance!=null?weatherInk:{})}}>{r.reading.chance!=null?fmt(r.reading.chance,"%"):Number.isFinite(r.reading.rain)?r.reading.rain.toFixed(1)+" mm":"—"}</span></>:<><MapPin size={17}/><span>—</span></>}</button>)}</div></>}
 {(w.loading||headline?.updated&&["amber","red"].includes(weatherFreshness(headline.updated,Date.now(),w.prefs.freshHours)))&&<small style={{color:p.muted}}>{w.loading?"Updating…":"Cached weather · "+Math.floor((Date.now()-headline.updated)/3600000)+"h old"}</small>}
 {details&&<div style={{display:"grid",gap:6,borderTop:"1px solid "+p.grid,paddingTop:6}}>
 {headline&&<><div style={{display:"flex",justifyContent:"space-between",fontSize:11,color:p.muted}}><span>{headline.time} · {placeName(headline.place)||"Weather"}</span>{temps.filter(Number.isFinite).length>0&&<span><b style={{color:weatherTemperatureColor(Math.min(...temps.filter(Number.isFinite))),...weatherInk}}>{fmt(Math.min(...temps.filter(Number.isFinite)),"°")}</b> – <b style={{color:weatherTemperatureColor(Math.max(...temps.filter(Number.isFinite))),...weatherInk}}>{fmt(Math.max(...temps.filter(Number.isFinite)),"°")}</b></span>}</div>
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(100px,1fr))",gap:4}}>
 <WeatherMetric icon={Sunrise} label="Sunrise" value={solarClock(headline.reading.sunrise,headline)||"—"} color="#ffa13b" p={p}/>
 <WeatherMetric icon={Sun} label="UV index" value={fmt(headline.reading.uv)} color="#ffe34d" p={p}/>
 <WeatherMetric icon={Sunset} label="Sunset" value={solarClock(headline.reading.sunset,headline)||"—"} color="#e87956" p={p}/>
 <WeatherMetric icon={Wind} label="Wind" value={fmt(headline.reading.wind," mph")} color="#9bc7b9" p={p}/>
 <WeatherMetric icon={Droplets} label="Humidity" value={fmt(headline.reading.humidity,"%")} color="#a5bfe1" p={p}/>
 <WeatherMetric icon={CloudRain} label="Rain · chance / amount" value={fmt(headline.reading.chance,"%")+" · "+(Number.isFinite(headline.reading.rain)?headline.reading.rain.toFixed(1)+" mm":"—")} color={weatherWaterColor(headline.reading.chance)} p={p}/>
 </div></>}
 <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap",fontSize:11,color:p.muted}}>
 <div style={{flex:1}}/><label style={{display:"flex",alignItems:"center",gap:4}}><select aria-label="Weather time interval" style={b} value={interval} onChange={e=>{const n=Number(e.target.value);setIntervalHours(n);try{localStorage.setItem("ft_daily_weather_interval",String(n))}catch{}}}>{[1,2,3,4,6].map(n=><option key={n} value={n}>{n}h</option>)}</select></label>
 <button type="button" aria-label="Weather information" aria-expanded={info} onClick={()=>setInfo(v=>!v)} style={b}><Info size={16}/></button>
 <button type="button" aria-label="Weather settings" aria-expanded={settings} onClick={()=>setSettings(v=>!v)} style={b}><Settings size={16}/></button>
 <button type="button" style={b} onClick={w.refresh} aria-label="Refresh weather" disabled={w.loading}><RefreshCw size={15}/></button>
 {info&&<div style={{flexBasis:"100%"}}>{headline&&<div>{label(headline)}</div>}{w.loading?"Updating…":w.paused?"Wi-Fi update paused":w.error?"Some weather unavailable.":headline?.updated&&["amber","red"].includes(weatherFreshness(headline.updated,Date.now(),w.prefs.freshHours))?"Cached weather":w.day<w.today?"Historical model estimates":w.day>w.today?"Forecast · may change":"Forecast / recent model data"} · <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" style={{color:p.muted}}>Open-Meteo</a><div>Hourly weather follows recorded and planned locations; tap a time to see its area. The range is for the selected area. Orange times are daylight, white times are night, red marks the highest temperature. Rain percentages show probability, not humidity. The peak hour is included even between configured intervals.</div></div>}
 </div></div>}

 {!found.length&&!w.loading&&<small>Weather unavailable for this day or location. Forecasts extend up to 16 days; older weather is a model estimate.</small>}
 {w.pinned.map(pin=><PinnedWeather key={pin.pin.id} item={pin} w={w} p={p} interval={interval} b={b}/>)}
 {w.unresolved.length>0&&<small style={{color:p.muted}}>Unmapped planned locations: {w.unresolved.join(", ")}. Choose a nearby city in settings to remember it for future bookings.</small>}
 </>}
 {(!w.prefs.enabled||details&&settings)&&<div style={{display:"grid",gap:6,borderTop:"1px solid "+p.grid,paddingTop:6}}><label><input type="checkbox" checked={w.prefs.enabled} onChange={e=>w.update({enabled:e.target.checked})}/> Enable automatic weather</label><label><input type="checkbox" checked={w.prefs.rail} onChange={e=>w.update({rail:e.target.checked})}/> Show hourly timeline column</label><label><input type="checkbox" checked={w.prefs.animations} onChange={e=>w.update({animations:e.target.checked})}/> Weather animations for today</label>{w.prefs.enabled&&<><label>Green freshness window <select value={w.prefs.freshHours} style={b} onChange={e=>w.update({freshHours:Number(e.target.value)})}>{[1,2,3,4,6].map(n=><option key={n} value={n}>{n} hours</option>)}</select></label>{weatherCoord(w.home)&&<button type="button" style={b} disabled={(w.prefs.pins||[]).length>=5} onClick={()=>w.addPin({...w.home,name:w.home.name||"Home",zone:w.home.zone||"Europe/London"})}><Pin size={15}/> Pin home</button>}<label>Set location for<select style={{...b,width:"100%"}} value={target} onChange={e=>{setTarget(e.target.value);setResults([])}}><option value="day">This day only</option><option value="pin" disabled={(w.prefs.pins||[]).length>=5}>Pin to weather dashboard</option>{w.unresolved.map(v=><option key={v} value={v}>Remember: {v}</option>)}</select></label><div style={{display:"flex",gap:5}}><input style={{...b,flex:1,minWidth:0}} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search city or town"/><button style={b} onClick={lookup} disabled={searching||query.trim().length<2}><Search size={16}/></button></div>{searching&&<small>Searching…</small>}{searchError&&<small role="alert">{searchError}</small>}{results.map((r,i)=><button key={i} disabled={target==="pin"&&!r.zone} style={{...b,textAlign:"left"}} onClick={()=>{if(target==="pin")w.addPin(r);else w.setLocation(target,r);setResults([]);setQuery("");setTarget("day")}}>{r.name}</button>)}{w.override&&<button style={b} onClick={w.clearLocation}>Clear day override · {w.override.name}</button>}<button style={b} disabled={w.airportBusy} onClick={w.downloadAirports}>{w.airportBusy?"Downloading airport directory…":"Download worldwide airport directory (~13 MB)"}</button><small>{w.airportMessage||w.airportCount+" airport codes available offline · OurAirports public-domain data"}</small><small style={{color:p.muted}}>Location names remain on this device; only your explicit city search is sent to the geocoding service. You can disable weather at any time.</small></>}</div>}
 </>}
 </section>;
}
function PinnedWeather({item,w,p,interval,b}){
 const [selected,setSelected]=useState(null);
 useEffect(()=>setSelected(null),[item.day]);
 const found=item.rows.filter(r=>r.reading),head=found.find(r=>r.minute===selected)||found.find(r=>w.nowMs>=r.ms&&w.nowMs<r.ms+3600000)||found.find(r=>r.time==="12:00")||found[0],peak=Math.max(...found.map(r=>r.reading.temp));
 return <section style={{display:"grid",gap:6,borderTop:"1px solid "+p.grid,paddingTop:7}}><header style={{display:"flex",alignItems:"center",gap:6}}><Pin size={14}/><strong style={{flex:1,color:weatherFreshnessColour(head?.updated,Date.now(),w.prefs.freshHours)}}>{item.pin.name}</strong>{head&&<b style={{color:weatherTemperatureColor(head.reading.temp)}}>{fmt(head.reading.temp,"°")}</b>}<button type="button" style={b} aria-label={"Unpin "+item.pin.name} onClick={()=>w.removePin(item.pin.id)}><X size={14}/></button></header><div style={{display:"flex",alignItems:"center",gap:6}}><button type="button" style={b} aria-label={"Previous day for "+item.pin.name} onClick={()=>w.stepPin(item.pin.id,-1)}><ChevronLeft size={15}/></button><button type="button" style={{...b,flex:1}} title="Return to today" onClick={()=>w.resetPin(item.pin.id)}>{item.day}</button><button type="button" style={b} aria-label={"Next day for "+item.pin.name} onClick={()=>w.stepPin(item.pin.id,1)}><ChevronRight size={15}/></button></div><div style={{display:"flex",overflowX:"auto",gap:3}}>{item.rows.filter(r=>r.minute%(interval*60)===0||r.reading?.temp===peak).map(r=><button type="button" key={r.minute} aria-pressed={head?.minute===r.minute} onClick={()=>setSelected(r.minute)} style={{...b,display:"grid",justifyItems:"center",flex:"1 0 42px",padding:"4px 2px",fontSize:10,borderColor:head?.minute===r.minute?p.accent:p.grid}}><span style={{color:weatherTimeColor(r,peak)}}>{r.time}</span><WeatherIcon slot={r}/><b style={{color:weatherTemperatureColor(r.reading?.temp)}}>{fmt(r.reading?.temp,"°")}</b><span style={{color:weatherWaterColor(r.reading?.chance)}}>{fmt(r.reading?.chance,"%")}</span></button>)}</div>{!head&&<small>Weather unavailable for this date.</small>}{head&&["amber","red"].includes(weatherFreshness(head.updated,Date.now(),w.prefs.freshHours))&&<small>Cached weather · {Math.floor((Date.now()-head.updated)/3600000)}h old</small>}</section>;
}

export function DailyWeatherRail({weather:w,palette:p,height,at}){
 const marks=[];let last=-Infinity;
 for(const row of w.rows){if(!row.reading)continue;const y=at(row.minute);if(!Number.isFinite(y)||y<0||y>=height||y-last<28)continue;last=y;marks.push({...row,y});}
 return <aside aria-label="Hourly weather timeline" style={{height,position:"relative",color:p.muted,minWidth:0}}>{marks.map(r=><span key={r.minute} title={r.time+" "+label(r)+" · "+fmt(r.reading.temp,"°")} style={{position:"absolute",top:r.y,left:0,right:0,display:"grid",justifyItems:"center",fontSize:9,lineHeight:1,pointerEvents:"none"}}><WeatherIcon slot={r} size={15}/><span style={{color:weatherTemperatureColor(r.reading.temp),...weatherInk}}>{fmt(r.reading.temp,"°")}</span></span>)}</aside>;
}
