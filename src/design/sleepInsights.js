import {sleepBlocks} from "./dailyActivityModel.js";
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
 if(n<30)return {fill:clamp(n/30),color:rgb("777b72","91ad9b",n/30),glow:0};
 const t=clamp((n-30)/70);return {fill:1,color:rgb("91ad9b","55bfb2",t),glow:t};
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
export function sleepHistory(archive,day,days=30){
 const start=new Date(day+"T12:00:00");start.setDate(start.getDate()-days);
 return Object.keys(archive||{}).filter(d=>d<day&&new Date(d+"T12:00:00")>=start).sort().flatMap(d=>{const blocks=sleepBlocks({sleepSegments:archive[d]},d),main=blocks.find(b=>b.kind==="sleep");return main?[{day:d,mins:main.mins,bedtime:main.bedtime,waketime:main.waketime}]:[]});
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
 const h=clamp(.65+Math.min(.2,now.hrv/hrv-1)*1.5),r=clamp(.65+(1-now.rhr/rhr)*3),s=clamp(.65+(recentSleep-420)/180);
 return {score:Math.round(100*(.4*h+.35*r+.25*s)),source,hrv,rhr,recentSleep,n:hist.length,recentN:recent.length+1,missing:[]};
}
function nativeRows(day,main,archive,vitals){const rows={};for(const n of sleepHistory(archive,day,30)){const v=vitals?.[n.day]||{};rows[n.day]={mins:n.mins,hrv:v.heartRateVariability,rhr:v.restingHeartRate}}if(main&&!main.estimated){const v=vitals?.[day]||{};rows[day]={mins:main.mins,hrv:v.heartRateVariability,rhr:v.restingHeartRate}}return rows}
function googleRows(history){return Object.fromEntries(Object.entries(history||{}).map(([d,v])=>[d,{mins:v?.sleep?.minutes,hrv:v?.["daily-heart-rate-variability"],rhr:v?.["daily-resting-heart-rate"]}]))}
export function readinessEstimate(day,main,archive,vitals){const r=estimateRecovery(day,nativeRows(day,main,archive,vitals),"Health Connect");return r.score===null?null:r}
export function readinessFromSources(day,main,archive,vitals,google={}){
 const g=estimateRecovery(day,googleRows(google),"Google Health"),n=estimateRecovery(day,nativeRows(day,main,archive,vitals),"Health Connect");
 if(g.score!==null)return g;if(n.score!==null)return n;
 const gToday=googleRows(google)[day];return gToday&&(validNight(gToday.mins)||positive(gToday.hrv)||positive(gToday.rhr))?g:n;
}
export function sleepPrefs(storage){try{const x=JSON.parse(storage.getItem("ft_sleep_comparison_v1")||"{}");return {days:[14,30,90].includes(x.days)?x.days:30,population:["general","active","athletic"].includes(x.population)?x.population:"general"}}catch{return {days:30,population:"general"}}}
