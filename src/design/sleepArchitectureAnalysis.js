import {stageSummary,median} from "./sleepInsights.js";
import {sleepBlocks} from "./dailyActivityModel.js";
import {quantile,sleepCycles} from "./healthDashboardModel.js";
import {calendarDateKey} from "./calendarWeek.js";
export const stageReference={light:{label:"Light",lo:52,hi:67,color:"#729ca9",role:"N1 and N2 support sleep continuity, learning and memory."},deep:{label:"Deep",lo:13,hi:23,color:"#8290bc",role:"Slow-wave sleep is associated with physical recovery and memory consolidation."},rem:{label:"REM",lo:20,hi:25,color:"#b2b9de",role:"REM is associated with memory integration and emotional processing."}};
export const stageReferenceSource="https://doi.org/10.3389/fcomp.2022.971793";
const valid=n=>Number.isFinite(n)&&n>0;
export function architectureNight(sleep,segments){
 if(!sleep||!valid(sleep.minutes)||!sleep.start||!sleep.end)return null;
 const summary=stageSummary(segments,{bedtime:sleep.start,waketime:sleep.end});
 if(!summary||!valid(summary.total)||!valid(summary.classified)||!valid(summary.span)||summary.classified/summary.total<.9||summary.minutes.unknown/summary.span>.1)return null;
 const percentages=Object.fromEntries(Object.keys(stageReference).map(k=>[k,100*summary.minutes[k]/summary.classified]));
 return {minutes:summary.total,start:sleep.start,end:sleep.end,percentages,summary,cycles:sleepCycles(summary.timeline),efficiency:summary.efficiency};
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
