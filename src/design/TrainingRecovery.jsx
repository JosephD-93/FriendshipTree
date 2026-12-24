import {personalTrainingBalance,recoveryCheckinHistory} from "./personalTrainingBalance.js";
import "./TrainingBalance.css";
import React,{useEffect,useMemo,useState} from "react";
import {readGoogleHistory,HEALTH_EVENT} from "./googleHealthSync.js";
import {HEALTH_RECORD_EVENT} from "./healthRecordSyncModel.js";
import {RECOVERY_EVENT,SORENESS_LEVELS,readRecoveryCheckins,setSoreness,recoverySleep,muscleRecovery} from "./trainingRecoveryModel.js";
import "./MuscleTraining.css";
const round=n=>Number(n.toFixed(2));
const statusLabel={pain:"Pain reported",caution:"Soreness reported",review:"Review before training",lessExposure:"Less recent exposure",unknown:"Unknown"};
const statusColour={pain:"#831c53",caution:"#e35d65",review:"#ef9a53",lessExposure:"#63b99a",unknown:"#788491"};
export function useTrainingRecovery(rows,day){
 const [checkins,setCheckins]=useState(readRecoveryCheckins),[sleep,setSleep]=useState(()=>recoverySleep(day,readGoogleHistory()));
 useEffect(()=>{
  const refresh=()=>{setCheckins(readRecoveryCheckins());setSleep(recoverySleep(day,readGoogleHistory()))};
  refresh();for(const event of [RECOVERY_EVENT,HEALTH_EVENT,HEALTH_RECORD_EVENT,"storage","focus"])window.addEventListener(event,refresh);
  return()=>{for(const event of [RECOVERY_EVENT,HEALTH_EVENT,HEALTH_RECORD_EVENT,"storage","focus"])window.removeEventListener(event,refresh)};
 },[day]);
 return {checkins,sleep,result:useMemo(()=>muscleRecovery(rows,{day,checkins,sleep}),[rows,day,checkins,sleep]),setCheckins};
}
export function RecoveryContext({rows,day,groups}){
 const {result,sleep}=useTrainingRecovery(rows,day),relevant=result.groups.filter(g=>!groups||groups.includes(g.id)),concerns=relevant.filter(g=>g.status==="pain"||g.status==="caution"||g.status==="review");
 return <div className="ft-recovery-context"><b>Recovery context</b>{result.wholeBody.map(t=><small key={t}>{t}.</small>)}{concerns.length>0&&<small>{concerns.map(g=>g.label).join(", ")}: review recent exposure or reported symptoms before adding demand.</small>}{!result.wholeBody.length&&!concerns.length&&<small>No specific caution identified from available signals. This does not establish readiness.</small>}{!result.hasSleep&&<small>Measured sleep unavailable.</small>}{!result.hasReadiness&&<small>Readiness estimate unavailable.</small>}<small>See Recovery for the underlying signals; no automated load change.</small></div>
}
export default function TrainingRecovery({rows,day}){
 const {result,sleep,checkins,setCheckins}=useTrainingRecovery(rows,day),[open,setOpen]=useState(null),[error,setError]=useState("");
 const balance=useMemo(()=>personalTrainingBalance(rows,{day}),[rows,day]);
 function log(id,value){try{setCheckins(setSoreness(day,id,value));setError("")}catch(e){setError(e.message)}}
 const sorted=result.groups.slice().sort((a,b)=>({pain:0,caution:1,review:2,lessExposure:3,unknown:4}[a.status]-{pain:0,caution:1,review:2,lessExposure:3,unknown:4}[b.status])||b.hard48-a.hard48||b.all48-a.all48);
 return <section className="ft-muscle-panel" aria-label="Training recovery">
 <div className="ft-muscle-topline"><strong>Recovery awareness</strong><small>{day}</small></div>
 <div className="ft-recovery-signals"><div><small>Measured sleep</small><b>{sleep.minutes===null?"—":Math.floor(sleep.minutes/60)+"h "+Math.round(sleep.minutes%60)+"m"}</b><small>{sleep.sleepSource||"Not available"}</small></div><div><small>Existing readiness estimate</small><b>{sleep.readiness===null?"—":sleep.readiness+"/100"}</b><small>{sleep.readiness!==null?sleep.readinessSource:"Insufficient data"}</small></div></div>
 {result.wholeBody.length>0&&<div className="ft-recovery-context">{result.wholeBody.map(t=><small key={t}>{t}.</small>)}<small>Consider the whole-body context before increasing training demand.</small></div>}
 <details><summary>Readiness &amp; sleep information</summary><small>Reuses the app's descriptive readiness estimate based on measured sleep, HRV and resting heart rate when enough same-source history exists. Sleep target {Math.round(sleep.target.min/60*10)/10}–{Math.round(sleep.target.max/60*10)/10} hours. The low-readiness flag is an app heuristic, not a clinical threshold. No phone-inactivity estimate substitutes for measured sleep.</small>{sleep.missing.length>0&&<small>Missing: {sleep.missing.join(", ")}.</small>}</details>
 <div className="ft-muscle-topline"><b>Muscle check-in</b><small>{Object.keys(checkins[day]||{}).length}/{result.groups.length} rated</small></div>
 <small>Tap a muscle to record soreness or pain. Blank means not rated, not zero soreness. Exposure uses gym working sets over the previous 48 hours; climbing, other exercise and unrecorded training are not included.</small>
 <small>{result.mapped}/{result.recorded} recent sets mapped{result.unknown?" · "+result.unknown+" unmapped":""}</small>
 {sorted.map(g=><div className="ft-recovery-group" key={g.id}><button type="button" className="ft-muscle-group" aria-expanded={open===g.id} onClick={()=>setOpen(v=>v===g.id?null:g.id)}><i style={{background:statusColour[g.status]}}/><b>{g.label}</b><small>{g.soreness?SORENESS_LEVELS.find(x=>x[0]===g.soreness)?.[1]:statusLabel[g.status]}</small><span>{open===g.id?"−":"+"}</span></button>{open===g.id&&<div className="ft-recovery-detail"><div className="ft-muscle-topline"><small>Last mapped session</small><b>{g.hoursSince===null?"Unknown":Math.round(g.hoursSince)+"h ago"}</b></div><div className="ft-muscle-topline"><small>Weighted sets · 24h / 48h</small><b>{round(g.all24)} / {round(g.all48)}</b></div><div className="ft-muscle-topline"><small>Demanding / explicitly rated* · 48h</small><b>{round(g.hard48)} / {round(g.rated48)}</b></div><small>*Default white ratings are not treated as confirmed easy effort.</small><div className="ft-muscle-topline"><small>7-day exposure / prior median</small><b>{round(balance?.groups.find(x=>x.id===g.id)?.sets||0)} / {balance?.groups.find(x=>x.id===g.id)?.typical==null?"—":round(balance.groups.find(x=>x.id===g.id).typical)}</b></div><small>Reported soreness · last 14 days</small><div className="ft-recovery-history" role="img" aria-label={"Soreness history for "+g.label}>{recoveryCheckinHistory(checkins,g.id,day).map(h=><span key={h.day} title={h.day+" · "+(h.level||"Not rated")} style={{background:SORENESS_LEVELS.find(x=>x[0]===h.level)?.[2]||"transparent"}}/>)}</div><div className="ft-recovery-history-label"><span>13 days ago</span><span>{day}</span></div><small>Blank = not rated. Prior volume and soreness do not predict a safe training load.</small><label>Current soreness<select value={g.soreness||""} onChange={e=>log(g.id,e.target.value)}><option value="">Not rated</option>{SORENESS_LEVELS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>{g.reasons.map(t=><small key={t}>{t}</small>)}</div>}</div>)}
 {error&&<small role="alert">{error}</small>}
 <small>These observations inform decisions, not a prediction of muscle repair or safe training intensity. Pain, severe or worsening symptoms deserve appropriate assessment. <a href="https://bjsm.bmj.com/content/50/5/281">Subjective monitoring evidence</a>.</small>
 </section>
}
