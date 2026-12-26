import {sleepBlocks} from "./dailyActivityModel.js";
import {historicalTravelDay} from "./historicalTravelDay.js";
import {readTravelRecords} from "./travelTimeModel.js";
import {exactSleepSegments} from "./travelEvidenceProjection.js";
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const finite=n=>typeof n==="number"&&Number.isFinite(n);
export const mean=values=>{const a=values.filter(finite);return a.length?a.reduce((s,n)=>s+n,0)/a.length:null};
export const median=values=>{const a=values.filter(finite).sort((a,b)=>a-b);return a.length?(a[Math.floor((a.length-1)/2)]+a[Math.ceil((a.length-1)/2)])/2:null};
const rgb=(a,b,t)=>"#"+a.match(/../g).map((v,i)=>Math.round(parseInt(v,16)+(parseInt(b.slice(i*2,i*2+2),16)-parseInt(v,16))*clamp(t)).toString(16).padStart(2,"0")).join("");
export function sleepPaint(n,min=420,max=540){
 if(!finite(n)||n<0)return {fill:0,color:"#697580",glow:0};
 if(n<min)return {fill:clamp(n/min),color:rgb("536074","8ba4c3",n/min),glow:0};
 if(n<=max){const t=(n-min)/(max-min);return {fill:1,color:rgb("8ba4c3","70b9ba",t),glow:t};}
 const t=clamp((n-max)/120);return {fill:1,color:rgb("70b9ba","8795c5",t),glow:1-.7*t};
}
export function readinessPaint(n){
 if(!finite(n)||n<0)return {fill:0,color:"#697580",glow:0};
 if(n<15)return {fill:clamp(n/30),color:"#ef6464",glow:0,flicker:"very-low"};
 if(n<30)return {fill:clamp(n/30),color:"#f39a58",glow:0,flicker:"low"};
 if(n<65)return {fill:1,color:"#e6c45c",glow:0,flicker:n<50?"below":"steady"};
 return {fill:1,color:rgb("a1d4a0","46db83",(n-65)/35),glow:0,flicker:"steady"};
}
export const VITALS=[["heartRate","Sleeping heart rate","bpm"],["restingHeartRate","Resting heart rate","bpm"],["heartRateVariability","HRV","ms"],["respiratoryRate","Respiratory rate","/min"],["oxygenSaturation","Blood oxygen","%"]];
export const VITAL_KEY="ft_sleep_vitals_v1";
export function readVitals(storage){try{return JSON.parse(storage.getItem(VITAL_KEY)||"{}")||{}}catch{return {}}}
export function vitalMean(samples,type,start,end){
 const a=Date.parse(start),b=Date.parse(end);
 const seen=new Set(),values=[];
 for(const s of samples||[]){const t=Date.parse(s.startDate||s.start),e=Date.parse(s.endDate||s.end),v=s.value;
  if(!finite(v)||v<=0||!finite(t)||t>b||Math.max(t,finite(e)?e:t)<a)continue;
  const key=[t,e,v].join(":");if(seen.has(key))continue;seen.add(key);
  values.push(type==="oxygenSaturation"&&v<=1?v*100:v);
 }return mean(values);
}
const asleep=new Set(["asleep","sleeping","light","core","deep","rem"]);
export function stageSummary(segments,block){
 if(!block||block.estimated)return null;
 const a=Date.parse(block.bedtime),b=Date.parse(block.waketime);
 if(!(b>a))return null;
 const normalized=(segments||[]).map(s=>({a:Math.max(a,Date.parse(s.start)),b:Math.min(b,Date.parse(s.end)),state:String(s.state||"unknown").toLowerCase()})).filter(s=>s.b>s.a);
 const points=[...new Set([a,b,...normalized.flatMap(s=>[s.a,s.b])])].sort((x,y)=>x-y);
 const minutes={light:0,deep:0,rem:0,awake:0,asleep:0,unknown:0};const timeline=[];
 for(let i=1;i<points.length;i++){
  const start=points[i-1],end=points[i],states=new Set(normalized.filter(s=>s.a<=start&&s.b>=end).map(s=>s.state==="core"?"light":s.state));
  const specific=["light","deep","rem","awake"].filter(s=>states.has(s));
  const state=specific.length===1?specific[0]:specific.length>1?"unknown":[...states].some(s=>asleep.has(s))?"asleep":"unknown";
  minutes[state]+=(end-start)/60000;
  const last=timeline.at(-1);if(last?.state===state)last.end=end;else timeline.push({start,end,state});
 }
 const total=minutes.light+minutes.deep+minutes.rem+minutes.asleep,span=(b-a)/60000;
 return {minutes,total,span,timeline,efficiency:minutes.unknown===0?100*total/span:null,awake:timeline.some(s=>s.state==="awake")?minutes.awake:null,classified:minutes.light+minutes.deep+minutes.rem};
}
function storedTravel(){try{return readTravelRecords(globalThis.localStorage)}catch{return [];}}
export function sleepHistory(archive,day,days=30,travelRows=storedTravel()){
 const start=new Date(day+"T12:00:00");start.setDate(start.getDate()-days);
 if(!travelRows.length)return Object.keys(archive||{}).filter(d=>d<day&&new Date(d+"T12:00:00")>=start).sort().flatMap(d=>{const blocks=sleepBlocks({sleepSegments:archive[d]},d),main=blocks.find(b=>b.kind==="sleep");return main?[{day:d,mins:main.mins,bedtime:main.bedtime,waketime:main.waketime}]:[]});
 const results=[],seen=new Set(),shift=(d,n)=>new Date(Date.parse(d+"T00:00:00Z")+n*86400000).toISOString().slice(0,10);
 for(let i=days;i>=1;i--){
  const d=shift(day,-i),axis=historicalTravelDay(travelRows,d);
  let blocks;
  if(axis&&!axis.fallback){const nearby=Object.fromEntries(Array.from({length:5},(_,k)=>shift(d,k-2)).filter(k=>archive?.[k]).map(k=>[k,archive[k]]));blocks=sleepBlocks({sleepSegments:exactSleepSegments(nearby,[],axis)},d,null,axis);}
  else blocks=sleepBlocks({sleepSegments:archive?.[d]||[]},d);
  const main=blocks.find(b=>b.kind==="sleep"&&b.countsAsNight!==false);
  if(!main||seen.has(main.id))continue;
  seen.add(main.id);results.push({day:d,mins:main.mins,bedtime:main.bedtime,waketime:main.waketime});
 }
 return results;
}

// Descriptive, local recovery estimate. Never claim this is the provider's score.
const validNight=n=>finite(n)&&n>0&&n<=1440;
const positive=n=>finite(n)&&n>0;
const prior=(day,d,days)=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d<day&&Date.parse(day)-Date.parse(d)<=days*86400000;
function estimateRecovery(day,rows,source){
 const now=rows[day]||{},hist=Object.entries(rows).filter(([d,v])=>prior(day,d,30)&&validNight(v.mins)&&positive(v.hrv)&&positive(v.rhr));
 const recent=Object.entries(rows).filter(([d,v])=>prior(day,d,6)&&validNight(v.mins));
 const missing=[];if(!validNight(now.mins))missing.push("measured sleep");if(!positive(now.hrv))missing.push("HRV");if(!positive(now.rhr))missing.push("resting heart rate");
 if(hist.length<7)missing.push((7-hist.length)+" more baseline nights with all three measurements");
 if(recent.length<4)missing.push((4-recent.length)+" more recent sleep nights");
 if(missing.length)return {score:null,source,n:hist.length,recentN:recent.length,missing};
 const hrv=median(hist.map(([,v])=>v.hrv)),rhr=median(hist.map(([,v])=>v.rhr)),recentSleep=mean([...recent.map(([,v])=>v.mins),now.mins]);
 // Independent heuristic: recent sleep debt is not erased by one long night.
 const target=clamp(median(hist.map(([,v])=>v.mins)),420,540);
 const nights=[...recent.map(([,v])=>v.mins),now.mins];
 const debt=mean(nights.map(m=>Math.max(0,target-m)));
 const h=clamp(.65+1.5*Math.log(now.hrv/hrv)),r=clamp(.65+3*(1-now.rhr/rhr));
 const sleep=clamp(.85-.55*debt/120-.30*Math.max(0,target-now.mins)/120);
 return {score:Math.round(100*(.45*h+.30*r+.25*sleep)),source,hrv,rhr,recentSleep,target,debt,components:[{key:"hrv",score:100*h,weight:.45,value:now.hrv,baseline:hrv},{key:"rhr",score:100*r,weight:.30,value:now.rhr,baseline:rhr},{key:"sleep",score:100*sleep,weight:.25,value:now.mins,baseline:target,debt}],n:hist.length,recentN:nights.length,missing:[]};
}
function nativeRows(day,main,archive,vitals){const rows={};for(const n of sleepHistory(archive,day,30)){const v=vitals?.[n.day]||{};rows[n.day]={mins:n.mins,hrv:v.heartRateVariability,rhr:v.restingHeartRate}}if(main&&!main.estimated&&main.countsAsNight!==false){const v=vitals?.[day]||{};rows[day]={mins:main.mins,hrv:v.heartRateVariability,rhr:v.restingHeartRate}}return rows}
function googleRows(history){return Object.fromEntries(Object.entries(history||{}).map(([d,v])=>[d,{mins:v?.sleep?.minutes,hrv:v?.["daily-heart-rate-variability"],rhr:v?.["daily-resting-heart-rate"]}]))}
export function readinessEstimate(day,main,archive,vitals){const r=estimateRecovery(day,nativeRows(day,main,archive,vitals),"Health Connect");return r.score===null?null:r}
// FitVibe's published experimental model (June 2026, four calibration days).
// https://github.com/vishal-android-freak/fitvibe/blob/main/docs/calculations.md#readiness-score-0100--calibrated
// Same-date deep-sleep RMSSD only. Never silently substitute nightly average HRV.
// The published fit assigns zero weight to sleep; use measured >=3h nights for warm-up.
export function fitVibeReadiness(day,history={}){
 const valid=v=>v?.sleep?.minutes>=180&&v.sleep.minutes<=1440&&positive(v.deepSleepHrv)&&positive(v["daily-resting-heart-rate"]);
 const current=history[day],past=Object.entries(history).filter(([d,v])=>prior(day,d,30)&&valid(v)).map(([,v])=>v);
 const missing=[];
 if(!positive(current?.deepSleepHrv))missing.push("deep-sleep HRV");
 if(!positive(current?.["daily-resting-heart-rate"]))missing.push("resting heart rate");
 if(!(current?.sleep?.minutes>=180&&current.sleep.minutes<=1440))missing.push("measured sleep (at least 3 hours)");
 if(past.length<7)missing.push((7-past.length)+" more complete baseline nights");
 const info={source:"Google Health",n:past.length,missing,provisional:past.length<30};
 if(missing.length)return {...info,score:null};
 const z=(value,values)=>{const avg=mean(values),sd=Math.sqrt(mean(values.map(v=>(v-avg)**2)));return sd>0?clamp((value-avg)/sd,-3,3):0};
 const h=z(current.deepSleepHrv,past.map(v=>v.deepSleepHrv)),r=-z(current["daily-resting-heart-rate"],past.map(v=>v["daily-resting-heart-rate"]));
 return {...info,score:Math.round(100/(1+Math.exp(-.8*(.8*h+.2*r))))};
}
export function readinessFromSources(day,main,archive,vitals,google={}){
 const g=estimateRecovery(day,googleRows(google),"Google Health"),n=estimateRecovery(day,nativeRows(day,main,archive,vitals),"Health Connect");
 const gToday=googleRows(google)[day];
 const custom=g.score!==null?g:n.score!==null?n:gToday&&(validNight(gToday.mins)||positive(gToday.hrv)||positive(gToday.rhr))?g:n;
 return {...custom,fitVibe:fitVibeReadiness(day,google)};
}
export function sleepPrefs(storage){try{const x=JSON.parse(storage.getItem("ft_sleep_comparison_v1")||"{}");return {days:[14,30,90].includes(x.days)?x.days:30,population:["general","active","athletic"].includes(x.population)?x.population:"general"}}catch{return {days:30,population:"general"}}}

// Keep the graph tied to the selected night's actual recorded source and clock.
export function inlineSleepStages(main,segments,googleSleep){
 const native=stageSummary(segments,main);
 if(native?.classified>0)return {summary:native,source:"Health Connect",start:main.bedtime,end:main.waketime};
 if(googleSleep?.start&&googleSleep?.end&&googleSleep?.segments?.length){
  const summary=stageSummary(googleSleep.segments,{bedtime:googleSleep.start,waketime:googleSleep.end});
  if(summary?.classified>0)return {summary,source:"Google Health",start:googleSleep.start,end:googleSleep.end};
 }
 return null;
}

// Clock medians are circular: 23:55 and 00:05 average around midnight, not noon.
const clockMinute=t=>{if(!t)return null;const d=new Date(t);return finite(+d)?d.getHours()*60+d.getMinutes():null};
const wrapClock=n=>((n%1440)+1440)%1440;
const clockOffset=(n,anchor)=>((n-anchor+2160)%1440)-720;
export function circularClockMedian(values){
 const a=values.filter(finite).map(wrapClock);if(!a.length)return null;
 const anchor=a.reduce((best,v)=>a.reduce((s,n)=>s+Math.abs(clockOffset(n,v)),0)<a.reduce((s,n)=>s+Math.abs(clockOffset(n,best)),0)?v:best,a[0]);
 return wrapClock(anchor+median(a.map(n=>clockOffset(n,anchor))));
}
export const SLEEP_TARGET_KEY="ft_sleep_duration_target_v1";
export function sleepDurationTarget(storage){try{const v=JSON.parse(storage.getItem(SLEEP_TARGET_KEY)||"null");if(finite(v?.min)&&finite(v?.max)&&v.min>=180&&v.max<=840&&v.max>v.min)return v}catch{}return {min:420,max:540}}
export function estimatedSleepComparison(main,history,target={min:420,max:540}){
 const duration=validNight(main?.mins)?main.mins:null;
 const durations=history.map(r=>r.mins).filter(validNight);
 const durationMedian=median(durations);
 const band=(name,actual,typical,lo,hi,n,clock=false)=>{
  const distance=actual==null||lo==null||hi==null?null:Math.max(lo-actual,actual-hi,0);
  const status=distance==null?"unknown":distance===0?"within":distance<=(clock?60:45)?"near":"outside";
  const min=Math.min(clock?-180:240,...[actual,typical,lo,hi].filter(finite))-15;
  const max=Math.max(clock?180:660,...[actual,typical,lo,hi].filter(finite))+15;
  return {name,actual,typical,lo,hi,n,clock,min,max,status};
 };
 const timing=(name,value,key)=>{
  const values=history.map(r=>clockMinute(r[key])).filter(finite),mid=circularClockMedian(values),raw=clockMinute(value);
  // Display on a local axis centred on the median, or on the actual clock time
  // if insufficient historical data. Never make a consistency band from one night.
  const anchor=mid??raw??0,actual=raw==null?null:clockOffset(raw,anchor),typical=mid==null?null:0;
  return {...band(name,actual,typical,values.length>=3?-60:null,values.length>=3?60:null,values.length,true),anchor};
 };
 const bars=[band("Duration",duration,durationMedian,target.min,target.max,durations.length),timing("Bedtime",main?.bedtime,"bedtime"),timing("Wake time",main?.waketime,"waketime")];
 const short=duration!=null&&(duration<target.min||(durations.length>=3&&durationMedian-duration>=45));
 const late=bars.slice(1).filter(b=>b.status==="near"||b.status==="outside"),reasons=[];
 if(short)reasons.push("Shorter sleep opportunity");
 if(late.length)reasons.push(late.length===2?"Bedtime and wake time outside your usual range":late[0].name+" outside your usual range");
 let title="Readiness uncertain",detail="Phone inactivity is not measured sleep.",status="unknown";
 if(short||late.length){title="Potentially reduced readiness";detail=reasons.join(" · ")+". Timing alone cannot assess recovery.";status="near";}
 else if(duration!=null&&duration<target.max+1&&bars.slice(1).every(b=>b.status==="within")&&durations.length>=3){title="No obvious sleep-related penalty";detail="Duration and timing are within your ranges. Recovery is not measured.";status="within";}
 else if(duration!=null&&duration>target.max){detail="Longer than the target range; longer inactivity does not necessarily mean more sleep.";}
 else if(duration!=null){detail="More comparable nights are needed for a timing assessment.";}
 return {bars,title,detail,status};
}
export const estimatedBarClock=(value,anchor)=>finite(value)?wrapClock(Math.round(value+anchor)):null;
export function inlineSleepEfficiency(main,segments,googleSleep,recorded){
 const summary=recorded?.summary||stageSummary(segments,main);
 // A generic asleep record without stage/awake information is not enough to infer efficiency.
 if(summary?.classified>0&&finite(summary.efficiency))return summary.efficiency;
 if(finite(googleSleep?.minutes)&&googleSleep.minutes>0&&finite(googleSleep?.awake)&&googleSleep.awake>=0)return 100*googleSleep.minutes/(googleSleep.minutes+googleSleep.awake);
 return null;
}
