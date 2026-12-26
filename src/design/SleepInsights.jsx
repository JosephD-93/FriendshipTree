import React,{useState,useEffect} from "react";
import GoogleHealthHistory from "./GoogleHealthHistory.jsx";
import SleepArchitectureAnalysis from "./SleepArchitectureAnalysis.jsx";
import {MorningCheckIn} from "./StateOfMind.jsx";
import PrivateActivities from "./PrivateActivities.jsx";
import HealthDashboard,{HealthDisplaySettings} from "./HealthDashboard.jsx";
import {readGoogleHistory,HEALTH_EVENT} from "./googleHealthSync.js";
import {Moon} from "lucide-react";
import {mixColour,onColour,contrastRatio} from "./appearance.js";
import {sleepPaint,readinessPaint,stageSummary,sleepHistory,mean,median,VITALS,sleepPrefs,sleepDurationTarget,SLEEP_TARGET_KEY} from "./sleepInsights.js";
import {roundedSleepDuration,roundedSleepTime} from "./calendarWeek.js";
const fmt=n=>Number.isFinite(n)?roundedSleepDuration(n):"—";
const val=(n,unit)=>Number.isFinite(n)?(Math.round(n*10)/10)+" "+unit:"—";
const palette={deep:"#8290bc",rem:"#b2b9de",light:"#729ca9",awake:"#b3a18d",asleep:"#8799ad",unknown:"#555e67"};
// Slow, genuinely irregular flicker. Only the tiny icon dims; text stays readable.
function ReadinessBolt({paint}){
 const mode=paint.flicker||"steady",[pulse,setPulse]=useState(false);
 useEffect(()=>{
  setPulse(false);
  if(mode==="steady")return;
  let timer,stopped=false;
  const schedule=()=>{timer=setTimeout(()=>{if(stopped)return;setPulse(true);timer=setTimeout(()=>{if(stopped)return;setPulse(false);schedule();},mode==="very-low"?180+Math.random()*220:250+Math.random()*350);},mode==="below"?6500+Math.random()*10500:mode==="low"?3500+Math.random()*6500:4500+Math.random()*8500);};
  schedule();return()=>{stopped=true;clearTimeout(timer)};
 },[mode]);
 return <svg className={"ft-readiness-bolt "+mode+(pulse?" pulse":"")} viewBox="0 0 24 24" width="15" height="15" fill="none" style={{color:paint.color}} aria-hidden="true"><circle cx="12" cy="12" r="10.4" stroke="currentColor" strokeWidth="1.7"/><path d="M13 4.8 7.3 12.5h4.3l-.7 6.7 5.8-8.5h-4.2z" fill="currentColor" stroke="currentColor" strokeLinejoin="round" strokeWidth=".6"/></svg>;
}
export function SleepBars({main,readiness,palette:p,cardColour}){
 const visible=main?.dayMins??main?.mins,sleep=sleepPaint(visible),score=main?.countsAsNight===false?null:readiness?.score,paint=readinessPaint(score),label="FriendshipTree readiness estimate"+(readiness?.source?" · "+readiness.source:"");
 const track=p?mixColour(p.surface,cardColour||p.health,.18):"#222b36",fill=p?mixColour(track,cardColour||p.health,.55):sleep.color,text=onColour(track),fillText=onColour(fill);const durationText=contrastRatio(text,fill)>=4.5?text:fillText;const readyText=contrastRatio(paint.color,track)>=4.5?paint.color:text;
 return <span className="ft-sleep-bars" style={{"--sleep-meter-track":track,"--sleep-meter-text":text,"--sleep-meter-border":p?.grid||"#536074"}}><span className="ft-sleep-meter" aria-label={"Sleep duration: "+fmt(visible)} title={"Sleep on this date: "+fmt(visible)+(main?.dayMins!=null?" · whole session "+fmt(main.mins):"")} style={{color:durationText,boxShadow:sleep.glow?"0 0 "+(sleep.glow*5)+"px "+fill:"none"}}><span className="ft-sleep-meter-fill" style={{width:sleep.fill*100+"%",background:fill}}/><Moon size={15} aria-hidden="true"/><b>{fmt(visible)}</b></span><span className="ft-sleep-meter ft-readiness-meter" aria-label={label+": "+(score??"—")} title={label+": "+(score??"—")}><ReadinessBolt paint={paint}/><b style={{color:readyText}}>{score??"—"}</b></span></span>;
}
export function SleepInsights({day,main,blocks,segments,archive,vitals,readiness,busy,status,onRefresh,onHistory,palette:p,tasks=[],events=[],exerciseEvents=[],cachedWorkouts=null}){
 const [prefs,setPrefs]=useState(()=>sleepPrefs(localStorage)),[period,setPeriod]=useState(30),[durationTarget,setDurationTarget]=useState(()=>sleepDurationTarget(localStorage));
 const history=sleepHistory(archive,day,prefs.days),trend=sleepHistory(archive,day,period),avg=mean(history.map(x=>x.mins)),stages=stageSummary(segments,main),daily=vitals[day]||{},nap=blocks.filter(b=>b.kind==="nap").reduce((a,b)=>a+(b.dayMins??b.mins),0);
 const [google,setGoogle]=useState(readGoogleHistory);
 useEffect(()=>{const fn=()=>setGoogle(readGoogleHistory());window.addEventListener(HEALTH_EVENT,fn);return()=>window.removeEventListener(HEALTH_EVENT,fn);},[]);
 const g=google[day]||{},gSleep=g.sleep,googleMeasured=!!gSleep?.start&&!!gSleep?.end&&Number.isFinite(gSleep?.minutes),useGoogle=googleMeasured&&(main.estimated||!stages?.classified&&gSleep.segments?.length>0);
 const dashboardSleep=useGoogle?{...gSleep,usual:median(Object.entries(google).filter(([d])=>d<day&&Date.parse(day)-Date.parse(d)<=30*86400000).map(([,r])=>r.sleep?.minutes))}:{start:main.bedtime,end:main.waketime,minutes:main.mins,napMinutes:nap,usual:median(history.map(x=>x.mins))};
 const dashboardEstimated=main.estimated&&!useGoogle,dashboardSegments=useGoogle?gSleep.segments||[]:segments;
 const googleVitals=r=>({restingHeartRate:r?.["daily-resting-heart-rate"],heartRateVariability:r?.["daily-heart-rate-variability"],respiratoryRate:r?.["daily-respiratory-rate"],oxygenSaturation:r?.["daily-oxygen-saturation"],nonRemHeartRate:r?.nonRemHeartRate,temperature:r?.["daily-sleep-temperature-derivations"]});
 const dashboardVitals={...daily,...Object.fromEntries(Object.entries(googleVitals(g)).filter(([k,v])=>!Number.isFinite(daily[k])&&Number.isFinite(v)))};
 const dashboardHistory=Object.fromEntries(Object.keys({...google,...vitals}).map(d=>[d,Object.fromEntries(Object.keys(dashboardVitals).map(k=>[k,Number.isFinite(daily[k])?vitals[d]?.[k]:googleVitals(google[d])[k]]))]));
 const set=(key,value)=>{const next={...prefs,[key]:value};setPrefs(next);try{localStorage.setItem("ft_sleep_comparison_v1",JSON.stringify(next))}catch{}};
 const row=(name,value,detail)=><div className="ft-sleep-insight-row" key={name}><span>{name}{detail&&<small style={{color:p.muted}}>{detail}</small>}</span><b>{value}</b></div>;
 const section=(title,children)=><section className="ft-sleep-insight-section" style={{borderColor:p.grid,background:p.surface}}><strong>{title}</strong>{children}</section>;
 const delta=Number.isFinite(avg)&&Number.isFinite(main.mins)?Math.round(main.mins-avg):null;
 return <div className="ft-sleep-insights">
 {main.travelElapsed&&<small>{fmt(main.dayMins)} on this local date · {fmt(main.mins)} whole recorded session. {main.countsAsNight===false?"Continues on the next date; not counted as a second complete night.":""}{main.flightMins>0?" "+fmt(main.flightMins)+" overlaps the booked flight window.":""}</small>}
 <HealthDashboard day={day} sleep={dashboardSleep} segments={dashboardSegments} vitals={dashboardVitals} history={dashboardHistory} readiness={readiness} estimated={dashboardEstimated} onRefreshVitals={onRefresh} busyVitals={busy} externalSettings awakeInStagePlot exerciseEvents={exerciseEvents} cachedWorkouts={cachedWorkouts} sourceControl={<GoogleHealthHistory day={day} auto controlsOnly compact/>}/>
 <MorningCheckIn day={day} events={events}/>
 <div className="ft-pa-footer"><PrivateActivities day={day} icon/></div>
 <SleepArchitectureAnalysis day={day} sleep={dashboardSleep} segments={dashboardSegments} archive={archive} google={google} source={useGoogle?"Google Health":"Health Connect"} days={prefs.days} estimated={dashboardEstimated} tasks={tasks} events={events}/>
 {status&&<small role="status">{status}</small>}
 {section("Sleep history",<><div className="ft-sleep-periods">{[7,30,90].map(n=><button type="button" key={n} aria-pressed={period===n} onClick={()=>setPeriod(n)} style={{color:p.text,borderColor:p.grid,background:period===n?p.grid:"transparent"}}>{n} days</button>)}</div>{row("Recorded average",fmt(mean(trend.map(x=>x.mins))),trend.length+" / "+period+" nights")}{trend.length>0&&<div className="ft-sleep-history" aria-label="Measured sleep duration history">{trend.map(x=><i key={x.day} title={x.day+": "+fmt(x.mins)} style={{height:Math.min(100,x.mins/600*100)+"%",background:sleepPaint(x.mins).color}}/>)}</div>}<button type="button" disabled={busy} onClick={onHistory} style={{color:p.text,borderColor:p.grid}}>{busy?"Importing history…":"Import available sleep and recovery history"}</button><small style={{color:p.muted}}>Health Connect may limit access to older records. Missing nights are excluded.</small></>)}

 {section("Comparison settings",<><label>Personal baseline <span className="ft-sleep-periods" role="group" aria-label="Personal baseline">{[14,30,90].map(n=><button type="button" key={n} aria-pressed={prefs.days===n} onClick={()=>set("days",n)} style={{background:prefs.days===n?p.grid:"transparent",color:p.text,borderColor:p.grid}}>{n} days</button>)}</span></label><label>Comparison population <span className="ft-sleep-periods" role="group" aria-label="Comparison population">{[["general","General"],["active","Active"],["athletic","Athletic"]].map(([value,label])=><button type="button" key={value} aria-pressed={prefs.population===value} onClick={()=>set("population",value)} style={{background:prefs.population===value?p.grid:"transparent",color:p.text,borderColor:p.grid}}>{label}</button>)}</span></label><small style={{color:p.muted}}>{prefs.population==="general"?"General adult guidance is shown. Age-matched stage/vital benchmarks require verified reference data.":"No verified age-matched dataset for this group is installed. Personal baselines remain available; no fabricated benchmarks."}</small></>)}
 {section("Estimated sleep duration target",<><small style={{color:p.muted}}>Used by the duration range in Sleep* on the calendar. Bedtime and wake-time ranges use your personal median ±60 minutes.</small>{[["min","Minimum"],["max","Maximum"]].map(([key,label])=><div key={key} className="ft-sleep-insight-row"><span>{label}</span><span className="ft-sleep-periods" role="group" aria-label={label+" sleep duration"}>{[-30,30].map((delta,i)=>{const next=durationTarget[key]+delta,disabled=key==="min"?next<180||next>=durationTarget.max:next>840||next<=durationTarget.min;return <React.Fragment key={delta}>{i===1&&<b style={{minWidth:64,textAlign:"center"}}>{fmt(durationTarget[key])}</b>}<button type="button" aria-label={(delta<0?"Decrease ":"Increase ")+label.toLowerCase()+" by 30 minutes"} disabled={disabled} style={{color:p.text,borderColor:p.grid,background:p.surface,minWidth:36,minHeight:36,opacity:disabled?.4:1}} onClick={()=>{const value={...durationTarget,[key]:next};localStorage.setItem(SLEEP_TARGET_KEY,JSON.stringify(value));setDurationTarget(value)}}>{delta<0?"−":"+"}</button></React.Fragment>})}</span></div>)}</>)}
 <HealthDisplaySettings/>
 </div>;
}
