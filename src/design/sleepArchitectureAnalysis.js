import {stageSummary,median} from "./sleepInsights.js";
import {sleepBlocks} from "./dailyActivityModel.js";
import {quantile,sleepCycles,overnightAwake} from "./healthDashboardModel.js";
import {calendarDateKey} from "./calendarWeek.js";
export const stageReference={light:{label:"Light",lo:52,hi:67,color:"#729ca9",role:"N1 and N2 support sleep continuity, learning and memory."},deep:{label:"Deep",lo:13,hi:23,color:"#8290bc",role:"Slow-wave sleep is associated with physical recovery and memory consolidation."},rem:{label:"REM",lo:20,hi:25,color:"#b2b9de",role:"REM is associated with memory integration and emotional processing."}};
export const stageReferenceSource="https://doi.org/10.3389/fcomp.2022.971793";
const valid=n=>Number.isFinite(n)&&n>0;
export function architectureNight(sleep,segments){
 if(!sleep||!valid(sleep.minutes)||!sleep.start||!sleep.end)return null;
 const summary=stageSummary(segments,{bedtime:sleep.start,waketime:sleep.end});
 if(!summary||!valid(summary.total)||!valid(summary.classified)||!valid(summary.span)||summary.classified/summary.total<.9||summary.minutes.unknown/summary.span>.1)return null;
 const percentages=Object.fromEntries(Object.keys(stageReference).map(k=>[k,100*summary.minutes[k]/summary.classified]));
 return {minutes:summary.total,start:sleep.start,end:sleep.end,percentages,summary,cycles:sleepCycles(summary.timeline),awake:overnightAwake(summary.timeline),efficiency:summary.efficiency};
}
export function architectureHistory(day,archive,google,source,days=90){
 const rows=[];
 for(const d of Object.keys(source==="Google Health"?google||{}:archive||{}).sort()){
  const diff=(Date.parse(day)-Date.parse(d))/86400000;if(!(diff>0&&diff<=days))continue;
  let sleep,segments;
  if(source==="Google Health"){sleep=google[d]?.sleep;segments=sleep?.segments||[];}
  else{segments=archive[d]||[];const b=sleepBlocks({sleepSegments:segments},d).find(x=>x.kind==="sleep");if(b)sleep={start:b.bedtime,end:b.waketime,minutes:b.mins};}
  const n=architectureNight(sleep,segments);if(n)rows.push({...n,day:d});
 }
 return rows;
}
export function personalStageRanges(current,history){
 if(!current)return null;
 const comparable=history.filter(x=>Math.abs(x.minutes-current.minutes)<=60),rows=comparable.length>=7?comparable:history;
 if(rows.length<7)return null;
 return {n:rows.length,matched:rows===comparable,ranges:Object.fromEntries(Object.keys(stageReference).map(k=>{const v=rows.map(x=>x.percentages[k]);return [k,{lo:quantile(v,.1),hi:quantile(v,.9),median:median(v)}]}))};
}
export function cycleBarScale(cycles){const lengths=cycles.map(c=>c.minutes).filter(v=>Number.isFinite(v)&&v>0),complete=cycles.filter(c=>c.complete).map(c=>c.minutes).filter(v=>Number.isFinite(v)&&v>0),mid=median(complete.length?complete:lengths);return {median:mid,max:mid?Math.max(mid/.8,...lengths):1};}
export function cycleComposition(c){
 const total={light:0,deep:0,rem:0,awake:0};
 for(const s of c.segments||[]){if(Object.hasOwn(total,s.state))total[s.state]+=(s.end-s.start)/60000;}
 return total;
}
const activityGroups=[["Gym / exercise",/\b(gym|workout|run|running|swim|swimming|cycling|exercise|strength training)\b/i],["Work",/\b(work|teaching|school day|school)\b/i],["Walking / outdoors",/\b(walk|walking|hike|hiking|outdoors)\b/i]];
export function confirmedActivityDays(tasks=[],events=[]){
 const map=new Map(),add=(day,title)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(day||"")||typeof title!=="string"||!title.trim())return;const set=map.get(day)||new Set();for(const [name,regex] of activityGroups)if(regex.test(title))set.add(name);map.set(day,set);};
 for(const t of tasks)if(t.done&&!t.scrapped)add(t.completedDay,t.text);
 for(const e of events)if(e.plannerStatus==="completed"&&!e.taskId)add(e.date,e.title);
 return map;
}
export function activitySleepPatterns(history,tasks,events){
 const days=confirmedActivityDays(tasks,events),patterns=[];
 // Use local bedtime date (not wake date). Only compare days with at least one
 // completed activity; absent label means "not logged", not proof of no exposure.
 for(const [name] of activityGroups){
  const a=[],b=[];for(const n of history){const date=calendarDateKey(new Date(n.start));const tags=days.get(date);if(!tags)continue;(tags.has(name)?a:b).push(n);}
  if(a.length<7||b.length<7)continue;
  const medianMinutes=x=>median(x.map(v=>v.minutes)),diff=medianMinutes(a)-medianMinutes(b);
  patterns.push({name,withN:a.length,otherN:b.length,withMinutes:medianMinutes(a),otherMinutes:medianMinutes(b),difference:diff});
 }
 return patterns;
}

export const STAGE_CHART_KEY="ft_sleep_stage_chart_v1";
export function stageChartPrefs(storage){try{const p=JSON.parse(storage.getItem(STAGE_CHART_KEY)||"{}");return {mode:p.mode==="absolute"?"absolute":"centred",grid:p.grid!==false,population:p.population!==false};}catch{return {mode:"centred",grid:true,population:true};}}
export function stagePlot(night,personal,mode="centred",population=true){
 const rows=Object.entries(stageReference).map(([key,ref])=>({key,...ref,value:night.percentages[key],minutes:night.summary.minutes[key],usual:personal?.ranges?.[key]||null}));
 const centred=mode==="centred"&&rows.every(r=>r.usual&&Number.isFinite(r.usual.median));
 const values=rows.flatMap(r=>[r.value,r.usual?.lo,r.usual?.median,r.usual?.hi,...(population?[r.lo,r.hi]:[])].filter(Number.isFinite).map(v=>centred?v-r.usual.median:v));
 const max=centred?Math.max(10,Math.ceil((Math.max(0,...values.map(Math.abs))+1)/5)*5):Math.max(80,Math.min(100,Math.ceil(Math.max(0,...values)/10)*10));
 const min=centred?-max:0,step=centred?(max<=15?5:max<=30?10:20):20;
 const ticks=centred?Array.from({length:Math.floor(max/step)*2+1},(_,i)=>(i-Math.floor(max/step))*step):Array.from({length:Math.floor(max/step)+1},(_,i)=>i*step);
 if(!ticks.includes(max))ticks.push(max);if(centred&&!ticks.includes(min))ticks.unshift(min);
 return {rows,mode:centred?"centred":"absolute",min,max,ticks};
}
export function stageValuePosition(value,row,plot){return (value-(plot.mode==="centred"?row.usual.median:0)-plot.min)/(plot.max-plot.min);}
export function stageValueStatus(row){return !row.usual?"unknown":row.value<row.usual.lo?"below":row.value>row.usual.hi?"above":"usual";}

export const CYCLE_CHART_KEY="ft_sleep_cycle_chart_v1";
export function cycleChartPrefs(storage){try{const p=JSON.parse(storage.getItem(CYCLE_CHART_KEY)||"{}");return {grid:p.grid!==false,median:p.median!==false,labels:p.labels!==false};}catch{return {grid:true,median:true,labels:true};}}
export function cyclePlot(cycles=[]){
 const validCycles=cycles.filter(c=>Number.isFinite(c.minutes)&&c.minutes>0);
 const {max,median:mid}=cycleBarScale(validCycles),median=validCycles.some(c=>c.complete)?mid:null;
 const step=max<=60?15:max<=180?30:max<=360?60:120;
 const ticks=Array.from({length:Math.floor(max/step)+1},(_,i)=>i*step);
 const rows=validCycles.map((c,i)=>{const parts=cycleComposition(c);const observed=Object.values(parts).reduce((a,b)=>a+b,0);
  if(c.minutes>observed+1e-6)parts.unknown=c.minutes-observed;
  let offset=0;const segments=Object.entries(parts).filter(([,n])=>Number.isFinite(n)&&n>0).map(([key,minutes])=>{const start=offset;offset+=minutes;return {key,minutes,start,end:offset};});
  return {...c,index:i+1,segments};});
 return {rows,max,median,ticks};
}
