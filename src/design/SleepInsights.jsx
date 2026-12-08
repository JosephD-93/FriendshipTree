import React,{useEffect,useState,useRef} from "react";
import {sleepBlocks} from "./dailyActivityModel.js";
import {normalizeSleepSamples,readSleepArchive,rememberSleep,measuredSleepWindow} from "./sleepArchive.js";
import {personalRange,VITAL_TYPES,summarizeVitals,readVitalArchive,rememberVitals} from "./sleepInsightsModel.js";
import "./SleepInsights.css";
const health=()=>window.Capacitor?.Plugins?.Health||window.Capacitor?.Plugins?.CapgoHealth;
const time=t=>new Date(t).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"});
const fmt=n=>n==null?"Unavailable":Math.round(n/60)+"h "+Math.round(n%60)+"m";
const minFmt=n=>n==null?"Unavailable":Math.floor(Math.round(n)/60)+"h "+Math.round(n)%60+"m";
const stages=[["awake","Awake","#c6a57e"],["rem","REM","#b0a1ce"],["light","Light","#86a9d0"],["deep","Deep","#657daf"],["asleep","Unspecified sleep","#879a93"],["inbed","In bed","#a89989"],["unknown","Unrecorded","#58625d"]];
const dateOffset=(day,n)=>{const d=new Date(day+"T12:00:00");d.setDate(d.getDate()+n);return d.toLocaleDateString("sv-SE")};
function Compare({value,history,format=String}){const r=personalRange(history);return <div className="ft-sleep-compare">{r.count?<small>{r.count} prior nights · median {format(r.median)}</small>:<small>No prior measured nights yet</small>}{r.low!=null&&<><div className="ft-sleep-range">{value!=null&&<i style={{left:Math.max(0,Math.min(100,(value-r.low)/(r.high-r.low||1)*100))+"%"}}/>}</div><small>{format(r.low)}–{format(r.high)} usual range (10th–90th percentile){value!=null?" · "+(value<r.low?"Below your range":value>r.high?"Above your range":"Within your range"):""}</small></>}</div>}
export default function SleepInsights({day,main,blocks,onRefresh}){
 const [archive,setArchive]=useState(()=>readSleepArchive(localStorage)),[vitals,setVitals]=useState(()=>readVitalArchive(localStorage)),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),lock=useRef(false);
 const insights=main.insights,prior=Object.keys(archive).filter(d=>d<day&&d>=dateOffset(day,-30)).sort(),history=prior.map(d=>sleepBlocks({sleepSegments:archive[d]},d).find(b=>b.kind==="sleep")).filter(Boolean);
 const validHistory=history.filter(b=>!b.estimated&&b.mins>0),nightKey=main.bedtime+"|"+main.waketime,currentVitals=vitals[day]?.key===nightKey?vitals[day].metrics||{}:{};
 useEffect(()=>setArchive(readSleepArchive(localStorage)),[main.bedtime,main.waketime,main.mins,main.insights?.classified]);
 const load=async()=>{
  if(lock.current)return;const api=health();if(!api){setStatus("Health Connect unavailable on this device.");return}
  lock.current=true;setBusy(true);setStatus("Requesting sleep and optional vital permissions…");
  try{
   const types=["sleep",...VITAL_TYPES.map(v=>v[0])];await api.requestAuthorization({read:types,write:[]});
   const permission=await api.checkAuthorization({read:types,write:[]}),authorized=permission?.readAuthorized||[];
   if(!authorized.includes("sleep")){setStatus("Allow sleep access in Health Connect to read historical measurements.");return}
   let next=readSleepArchive(localStorage),failed=0;
   // Read in small date chunks to avoid sample limits and preserve prior nights.
   for(let offset=0;offset<30;offset+=5){setStatus("Loading sleep history · "+Math.min(offset+5,30)+"/30 days");try{
    const start=new Date(dateOffset(day,-offset-4)+"T12:00:00");start.setDate(start.getDate()-1);
    const end=measuredSleepWindow(dateOffset(day,-offset)).endDate;
    const result=await api.readSamples({dataType:"sleep",startDate:start.toISOString(),endDate:end,limit:1000,ascending:true});
    next=rememberSleep(localStorage,normalizeSleepSamples(result?.samples||[]));setArchive(next);
   }catch{failed++}}
   const nights=[day,...Object.keys(next).filter(d=>d<day&&d>=dateOffset(day,-30)).sort().reverse()].slice(0,30);
   let collected=0,readErrors=0;const requested=VITAL_TYPES.filter(v=>authorized.includes(v[0]));
   for(const [i,d] of nights.entries()){
    const night=sleepBlocks({sleepSegments:next[d]||[]},d).find(b=>b.kind==="sleep");if(!night||night.estimated||!requested.length)continue;
    setStatus("Reading overnight vitals · "+(i+1)+"/"+nights.length+" nights");
    const values={};for(const [type] of requested){
     try{const result=await api.readSamples({dataType:type,startDate:night.bedtime,endDate:night.waketime,limit:10000,ascending:true});const rows=result?.samples||[];const v=summarizeVitals(type,rows,Date.parse(night.bedtime),Date.parse(night.waketime));if(v){values[type]=v;collected++}}
     catch{readErrors++}
    }
    setVitals(rememberVitals(localStorage,d,night,values));
   }
   await onRefresh?.();setStatus("History checked. "+collected+" night/metric summaries retrieved."+(failed||readErrors?" Some requests failed or were unavailable.":"")+(requested.length<4?" Some vital permissions are unavailable or not granted.":""));
  }catch(e){setStatus("Could not refresh sleep history: "+(e.message||"Health Connect error"))}finally{lock.current=false;setBusy(false)}
 };
 const totalDay=blocks.filter(b=>!b.estimated).reduce((n,b)=>n+(b.mins||0),0),naps=blocks.filter(b=>b.kind==="nap");
 const span=insights?.timeline?.length?insights.timeline.at(-1).end-insights.timeline[0].start:0,origin=insights?.timeline?.[0]?.start;
 const stageRows=stages.filter(([id])=>insights?.minutes?.[id]>0||insights?.stagesComplete&&["awake","rem","light","deep"].includes(id));
 return <div className="ft-sleep-insights">
 <section className="ft-sleep-insight-card"><strong>Sleep duration</strong><div className="ft-sleep-insight-value">{minFmt(main.mins)}{main.estimated?"*":""}</div>{main.estimated?<small>Estimated from phone inactivity; excluded from measured trends.</small>:<><small>{main.mins<420?"Below the usual adult sleep guidance":main.mins>540?"Above the usual adult sleep guidance":"Within the usual adult sleep guidance"} · NHS: around 7–9 hours</small><Compare value={main.mins} history={validHistory.map(b=>b.mins)} format={minFmt}/></>}
 <small>Measured sleep attributed to this date: {minFmt(totalDay)} · {naps.length} recorded nap{naps.length===1?"":"s"}{naps.length?" ("+minFmt(naps.reduce((n,b)=>n+b.mins,0))+")":""}</small></section>
 {insights?.stageData?<section className="ft-sleep-insight-card"><strong>Sleep stages</strong><small>{Math.round(insights.classified/Math.max(1,main.mins)*100)}% of asleep minutes classified · {Math.round(insights.coverage*100)}% session coverage</small>
 {span>0&&<div className="ft-sleep-stage-chart"><svg viewBox="0 0 300 104" role="img" aria-label="Sleep stage timeline">{stages.slice(0,4).map(([id,label,color],i)=><g key={id}><text x="1" y={14+24*i} fill="currentColor" fontSize="10">{label}</text><line x1="42" x2="298" y1={10+24*i} y2={10+24*i} stroke="currentColor" opacity=".14"/>{insights.timeline.filter(s=>s.state===id).map((s,j)=><rect key={j} x={42+256*(s.start-origin)/span} y={3+24*i} width={Math.max(.5,256*(s.end-s.start)/span)} height="14" rx="1" fill={color}/>)}</g>)}</svg><div className="ft-sleep-axis"><small>{time(origin)}</small><small>{time(origin+span)}</small></div></div>}
 {stageRows.map(([id,label,color])=><div className="ft-sleep-stage" key={id}><div><span style={{color}}>●</span> {label}<strong>{minFmt(insights.minutes[id])}{["light","deep","rem"].includes(id)&&main.mins?" · "+Math.round(100*insights.minutes[id]/main.mins)+"%":""}</strong></div><div className="ft-sleep-stage-track"><i style={{background:color,width:Math.min(100,100*insights.minutes[id]/Math.max(1,insights.span))+"%"}}/></div>{["light","deep","rem"].includes(id)&&insights.stagesComplete&&<Compare value={100*insights.minutes[id]/main.mins} history={validHistory.filter(b=>b.insights?.stagesComplete).map(b=>100*b.insights.minutes[id]/b.mins)} format={n=>Math.round(n)+"%"}/>}</div>)}
 <small>Stage proportions vary with age, device and night. Compare trends, not a universal pass/fail threshold.</small></section>:<section className="ft-sleep-insight-card"><strong>Sleep stages unavailable</strong><small>{main.estimated?"Phone inactivity cannot determine sleep stages.":"The source reported sleep without stage-level measurements. Refresh Health Connect or check the originating app's sharing permissions."}</small></section>}
 {insights?.stageData&&<section className="ft-sleep-insight-card"><strong>Sleep continuity</strong>{[["Efficiency",insights.efficiency,"%","efficiency"],["Awake after falling asleep",insights.awakeAfterSleep," min","awakeAfterSleep"],["Awakenings of 5+ minutes",insights.interruptions,"","interruptions"]].map(([label,v,unit,key])=><div key={key}><strong>{label}: {v==null?"Insufficient data":Math.round(v)+unit}</strong><Compare value={v} history={validHistory.map(b=>b.insights?.[key])} format={n=>Math.round(n)+unit}/></div>)}<small>Efficiency here is recorded asleep time divided by recorded session span, not necessarily actual time in bed.</small></section>}
 <section className="ft-sleep-insight-card"><strong>Overnight vital signs</strong>{VITAL_TYPES.map(([id,label,unit])=>{const v=currentVitals[id],past=prior.map(d=>vitals[d]?.metrics?.[id]).filter(x=>v&&x?.source===v.source).map(x=>x.value);return <div key={id}><div className="ft-sleep-metric"><span>{label}</span><strong>{v?Math.round(v.value*10)/10+" "+unit:"Not available"}</strong></div>{v&&<><small>{v.count} readings · {v.source}</small><Compare value={v.value} history={past} format={n=>Math.round(n*10)/10+" "+unit}/></>}</div>})}<small>Sample averages from the recorded sleep session. Personal ranges are descriptive, not medical thresholds. HRV and sleeping pulse vary widely by person and device.</small></section>
 <button type="button" disabled={busy} onClick={load}>{busy?"Reading Health Connect…":"Refresh sleep history & overnight vitals"}</button>{status&&<small role="status">{status}</small>}
 <small>Personal ranges use up to 30 prior measured nights; at least 7 are needed for a range. Wearables estimate sleep stages; these insights are not a diagnosis or a validated sleep score.</small>
 </div>;
}
