import React,{useEffect,useState} from "react";
import {googleBaseline,shiftDay} from "./googleHealth.js";
import {readGoogleHistory,syncGoogleHealth,VERIFIED_KEY,HEALTH_EVENT} from "./googleHealthSync.js";
import {calendarDateKey} from "./calendarWeek.js";
const metrics=[
 ["sleep","Time asleep","min"],["daily-resting-heart-rate","Resting heart rate","bpm"],
 ["daily-heart-rate-variability","HRV (RMSSD)","ms"],["nonRemHeartRate","Non-REM heart rate","bpm"],
 ["daily-respiratory-rate","Sleeping respiratory rate","/min"],["daily-oxygen-saturation","Daily oxygen saturation","%"],
 ["daily-sleep-temperature-derivations","Sleep temperature vs provider baseline","°C"]
];
const fmt=(n,unit)=>!Number.isFinite(n)?"—":unit==="min"?Math.floor(n/60)+"h "+Math.round(n%60)+"m":(Math.round(n*100)/100)+" "+unit;
const attempted=new Map();
export default function GoogleHealthHistory({day:fixedDay,auto=false}){
 const today=calendarDateKey(new Date()),[selected,setSelected]=useState(today),day=fixedDay||selected;
 const [history,setHistory]=useState(readGoogleHistory),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[period,setPeriod]=useState(30);
 const connected=!!localStorage.getItem(VERIFIED_KEY);
 useEffect(()=>{const update=()=>setHistory(readGoogleHistory());window.addEventListener(HEALTH_EVENT,update);return()=>window.removeEventListener(HEALTH_EVENT,update);},[]);
 useEffect(()=>{
  if(!auto||!connected||day>today||Date.now()-(attempted.get(day)||0)<6*3600000)return;
  attempted.set(day,Date.now());let active=true;
  syncGoogleHealth(day,1,{interactive:false}).then(()=>{if(active)setHistory(readGoogleHistory());}).catch(()=>{});
  return()=>{active=false;};
 },[day,auto,connected,today]);
 async function refresh(days){
  if(busy)return;setBusy(true);setStatus("");
  try{
   const data=await syncGoogleHealth(day,days);
   const count=Object.values(data.days).filter(row=>row.sleep?.sessionCount||metrics.some(([k])=>k!=="sleep"&&Number.isFinite(row[k]))).length;
   setHistory(readGoogleHistory());
   setStatus(count+" / "+days+" dates with data."+(Object.keys(data.failed).length?" Unavailable: "+Object.entries(data.failed).map(([k,v])=>k+" ("+v+")").join(", "):count?" Import complete.":" No measurements returned; check your wearable data."));
  }catch(e){setStatus(e?.message||"Google Health sync unavailable.");}
  finally{setBusy(false);}
 }
 if(!connected)return null;
 const row=history[day]||{},sleep=row.sleep;
 const range=Object.keys(history).filter(d=>d<day&&d>=shiftDay(day,-period)).sort();
 return <section style={{border:"1px solid currentColor",borderRadius:12,padding:10,marginTop:10}}>
 <strong>Google Health · recorded data</strong>
 {!fixedDay&&<div><input aria-label="Health date" type="date" value={day} max={today} onChange={e=>{if(e.target.value)setSelected(e.target.value)}}/></div>}
 <div style={{display:"flex",gap:6,flexWrap:"wrap",margin:"8px 0"}}><button type="button" disabled={busy||day>today} onClick={()=>refresh(1)}>Refresh day</button>{[7,30,90].map(n=><button type="button" key={n} disabled={busy||day>today} onClick={()=>refresh(n)}>Import {n} days</button>)}</div>
 {busy&&<small>Reading Google Health…</small>}{status&&<div role="status" style={{fontSize:12}}>{status}</div>}
 <label style={{fontSize:12}}>Personal comparison <select value={period} onChange={e=>setPeriod(+e.target.value)}>{[7,30,90].map(n=><option key={n} value={n}>{n} days</option>)}</select></label>
 {metrics.map(([key,label,unit])=>{const v=key==="sleep"?sleep?.minutes:row[key],base=googleBaseline(history,day,key,period);return <div key={key} style={{display:"flex",justifyContent:"space-between",gap:10,margin:"6px 0",fontSize:13}}><span>{label}<small style={{display:"block",opacity:.7}}>Usual: {fmt(base.median,unit)} · {base.count} dates</small></span><b>{fmt(v,unit)}</b></div>;})}
 {sleep&&<><div style={{fontSize:12}}>Awake: {fmt(sleep.awake,"min")} · Recorded awake segments: {sleep.awakeningSegments??"—"}</div><div style={{fontSize:12}}>Naps: {sleep.napCount} · {fmt(sleep.napMinutes,"min")}</div>{Object.entries(sleep.stages||{}).map(([stage,n])=><div key={stage} style={{fontSize:12}}>{stage.toLowerCase()}: {fmt(n,"min")}</div>)}</>}
 <small style={{opacity:.75}}>Missing values are not zero. Google Health summaries are separate from Health Connect and are not added to its totals. Baselines use {range.length} imported dates in the selected window; temperature is relative, not core body temperature. Adult sleep guidance: 7–9 hours; other comparisons are personal, not diagnostic.</small>
 </section>;
}
