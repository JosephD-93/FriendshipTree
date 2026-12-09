import React,{useEffect,useState} from "react";
import {googleBaseline,shiftDay} from "./googleHealth.js";
import {readGoogleHistory,syncGoogleHealth,VERIFIED_KEY,HEALTH_EVENT} from "./googleHealthSync.js";
import {RefreshCw,Download,ChevronLeft,ChevronRight,Moon,Heart,Activity,Wind,Thermometer,Droplets,Info} from "lucide-react";
import "./GoogleHealthHistory.css";
import {calendarDateKey} from "./calendarWeek.js";
const metrics=[
 ["sleep","Time asleep","min"],["daily-resting-heart-rate","Resting heart rate","bpm"],
 ["daily-heart-rate-variability","HRV (RMSSD)","ms"],["nonRemHeartRate","Non-REM heart rate","bpm"],
 ["daily-respiratory-rate","Sleeping respiratory rate","/min"],["daily-oxygen-saturation","Daily oxygen saturation","%"],
 ["daily-sleep-temperature-derivations","Sleep temperature vs provider baseline","°C"]
];
const fmt=(n,unit)=>!Number.isFinite(n)?"—":unit==="min"?Math.floor(Math.round(n)/60)+"h "+Math.round(n)%60+"m":(Math.round(n*100)/100)+" "+unit;
const deltaFmt=(n,unit)=>!Number.isFinite(n)?"":(n>0?"+":n<0?"−":"")+(Math.round(Math.abs(n)*100)/100)+" "+(unit==="%"?"pp":unit);
const stageColors={LIGHT:"#729ca9",DEEP:"#8290bc",REM:"#b2b9de",AWAKE:"#b3a18d",ASLEEP:"#8799ad"};
const metricIcons=[Moon,Heart,Activity,Heart,Wind,Droplets,Thermometer];
const labelDate=day=>new Date(day+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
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
 const range=Object.keys(history).filter(d=>d<day&&d>=shiftDay(day,-period)&&metrics.some(([k])=>Number.isFinite(k==="sleep"?history[d].sleep?.minutes:history[d][k]))).sort();
 const stages=Object.entries(sleep?.stages||{}).filter(([,n])=>Number.isFinite(n)&&n>0),stageTotal=stages.reduce((a,[,n])=>a+n,0);
 return <section className="ft-gh-panel">
 <header className="ft-gh-header"><div><strong>Google Health</strong><small>Recorded data · {labelDate(day)}</small></div><button type="button" className="ft-gh-icon" aria-label="Refresh day" title="Refresh day" disabled={busy||day>today} onClick={()=>refresh(1)}><RefreshCw size={17}/></button></header>
 {!fixedDay&&<div className="ft-gh-date"><button type="button" className="ft-gh-icon" aria-label="Previous day" onClick={()=>setSelected(shiftDay(day,-1))}><ChevronLeft size={18}/></button><label className="ft-gh-date-label"><span>{labelDate(day)}</span><input aria-label="Choose health date" type="date" value={day} max={today} onChange={e=>{if(e.target.value&&e.target.value<=today)setSelected(e.target.value)}}/></label><button type="button" className="ft-gh-icon" aria-label="Next day" disabled={day>=today} onClick={()=>setSelected(shiftDay(day,1))}><ChevronRight size={18}/></button></div>}
 <div className="ft-gh-controls"><span><Download size={14}/> Import history</span><div className="ft-gh-segments">{[7,30,90].map(n=><button type="button" key={n} disabled={busy||day>today} onClick={()=>refresh(n)}>{n} days</button>)}</div></div>
 {(busy||status)&&<div className="ft-gh-status" role="status">{busy?"Reading Google Health…":status}</div>}
 <div className="ft-gh-controls"><span>Compare with previous</span><div className="ft-gh-segments" role="group" aria-label="Personal comparison period">{[7,30,90].map(n=><button type="button" aria-pressed={period===n} key={n} onClick={()=>setPeriod(n)}>{n} days</button>)}</div></div>
 {sleep&&<div className="ft-gh-subcard"><div className="ft-gh-sleep-title"><div><small>Time asleep</small><strong>{fmt(sleep.minutes,"min")}</strong></div><div><small>Personal median</small><b>{fmt(googleBaseline(history,day,"sleep",period).median,"min")}</b></div></div>
 {stageTotal>0&&<><div className="ft-gh-stagebar" aria-label="Sleep stage proportions">{stages.map(([stage,n])=><i key={stage} title={stage+": "+fmt(n,"min")} style={{width:100*n/stageTotal+"%",background:stageColors[stage]||"#85918f"}}/>)}</div><div className="ft-gh-stage-grid">{stages.map(([stage,n])=><div key={stage}><i style={{background:stageColors[stage]||"#85918f"}}/><span>{stage.toLowerCase()}</span><b>{fmt(n,"min")}</b><small>{Math.round(100*n/stageTotal)}%</small></div>)}</div></>}
 <div className="ft-gh-sleep-extra"><span>Awake <b>{fmt(sleep.awake,"min")}</b></span><span>Awake segments <b>{sleep.awakeningSegments??"—"}</b></span><span>Naps <b>{sleep.napCount===0?"None":sleep.napCount??"—"}{Number.isFinite(sleep.napMinutes)&&" · "+fmt(sleep.napMinutes,"min")}</b></span></div></div>}
 <h4 className="ft-gh-heading">Recovery measurements</h4>
 <div className="ft-gh-metrics">{metrics.map(([key,label,unit],index)=>{if(key==="sleep"&&sleep)return null;const v=key==="sleep"?sleep?.minutes:row[key],base=googleBaseline(history,day,key,period),Icon=metricIcons[index],delta=Number.isFinite(v)&&Number.isFinite(base.median)?v-base.median:null;return <div key={key} className="ft-gh-metric"><div className="ft-gh-metric-label"><Icon size={16}/><span>{key==="daily-sleep-temperature-derivations"?"Sleep temperature deviation":label}</span></div><div className="ft-gh-metric-value">{fmt(v,unit)}</div><small className="ft-gh-metric-base">Usual {fmt(base.median,unit)} · {base.count} dates</small>{delta!==null&&<small className="ft-gh-delta">{deltaFmt(delta,unit)}</small>}</div>;})}</div>
 <details className="ft-gh-info"><summary><Info size={14}/> About these readings</summary><p>Missing values are not zero. Google Health is not added to Health Connect totals. Baselines use up to {range.length} imported dates with measurements in this window. Temperature is relative, not core body temperature. Adult sleep guidance: 7–9 hours. Differences are descriptive, not diagnoses.</p></details>
 </section>;
}
