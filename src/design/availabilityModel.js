import {weekMinutes} from "./calendarWeek.js";
export const DAYS=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
export const TYPES={busy:"Unavailable",join:"Joinable activity",free:"Available"};
export const CERTAINTY={confirmed:"Confirmed",typical:"Typical",possible:"Possible"};
const colors=["#b995e9","#69b9ef","#e6a0bd","#e6b875","#92c69d","#e48989"];
export function personColor(p){if(/^#[0-9a-f]{6}$/i.test(p?.personalColor||""))return p.personalColor;let h=0;for(const c of String(p?.id||""))h=(h*31+c.charCodeAt(0))>>>0;return colors[h%colors.length];}
export function validRule(r){return !!r&&typeof r.id==="string"&&Object.hasOwn(TYPES,r.kind)&&Object.hasOwn(CERTAINTY,r.certainty)&&Number.isInteger(r.start)&&Number.isInteger(r.end)&&r.start>=0&&r.end<=1440&&r.end>r.start&&(r.date?/^\d{4}-\d{2}-\d{2}$/.test(r.date):Number.isInteger(r.day)&&r.day>=0&&r.day<7)&&typeof r.title==="string"&&r.title.length<=120;}
export function readRules(value){try{const a=JSON.parse(value||"[]");return Array.isArray(a)?a.filter(validRule).slice(0,200):[];}catch{return [];}}
export function rulesForDate(rules,date){const day=(new Date(date+"T12:00:00").getDay()+6)%7;return rules.filter(r=>r.date===date||(!r.date&&r.day===day));}
const touches=(r,a,b)=>r.start<b&&r.end>a;
const unknown={kind:"unknown",certainty:"possible",title:""};
export function stateAt(rules,date,a,b){
  const applicable=rulesForDate(rules,date).filter(r=>touches(r,a,b));
  const dated=applicable.filter(r=>r.date);
  // A date-specific entry overrides a weekly rule only over the time it covers.
  // Split at boundaries before calling this function; partial positive slots are not assumed free.
  const chosen=dated.length?dated:applicable;
  const busy=chosen.find(r=>r.kind==="busy");if(busy)return busy;
  const full=chosen.filter(r=>r.start<=a&&r.end>=b);
  const order={confirmed:0,typical:1,possible:2};
  return full.sort((x,y)=>(x.kind==="join"?0:1)-(y.kind==="join"?0:1)||order[x.certainty]-order[y.certainty])[0]||unknown;
}
export function ownBusy(events,a,b){return (events||[]).some(e=>{if(e.plannerStatus==="scrapped"||e.transparent===true||e.showAs==="free")return false;const start=weekMinutes(e.startTime),end=weekMinutes(e.endTime);if(start===null)return true;return start<b&&Math.min(1440,end!==null&&end>start?end:start+30)>a;});}
export function daySegments(people,date,events=[]){
  const rules=people.map(p=>rulesForDate(readRules(p.availabilitySchedule),date));
  const cuts=new Set([0,1440]);
  for(const list of rules)for(const r of list){cuts.add(r.start);cuts.add(r.end);}
  for(const e of events){const a=weekMinutes(e.startTime),b=weekMinutes(e.endTime);if(a!==null){cuts.add(a);cuts.add(Math.min(1440,b!==null&&b>a?b:a+30));}}
  const points=[...cuts].sort((a,b)=>a-b);
  return points.slice(0,-1).map((start,i)=>{const end=points[i+1];return {start,end,ownBusy:ownBusy(events,start,end),states:rules.map((list,j)=>({...stateAt(list,date,start,end),person:people[j]}))};});
}
export function opportunity(segment){
  const {states,ownBusy:busy}=segment;
  if(!states.length)return "none";
  if(busy||states.some(s=>s.kind==="busy"))return "blocked";
  if(states.some(s=>s.kind==="unknown"||s.certainty==="possible"))return "possible";
  // Multiple simultaneous independent activities do not prove a shared opportunity.
  const joins=states.filter(s=>s.kind==="join");
  if(joins.length>1)return "possible";
  if(joins.length===1)return "join";
  return states.every(s=>s.certainty==="confirmed")?"confirmed":"typical";
}

/** Select two half-hour boundaries on the same day, in either order. */
export function selectAvailabilityBoundary(selection,day,minute){
  if(!Number.isInteger(day)||day<0||day>6||!Number.isInteger(minute)||minute<0||minute>1440||minute%30!==0)return selection;
  if(!selection||selection.end!==null||selection.day!==day)return {day,start:minute,end:null};
  if(minute===selection.start)return selection;
  return {day,start:Math.min(selection.start,minute),end:Math.max(selection.start,minute)};
}

/** Cached sleep sessions are preferred; never manufacture a wake-time history from duration totals. */
export function availabilityWakeCut(wakeTimes=[],fallback=420){
 const valid=wakeTimes.filter(m=>Number.isFinite(m)&&m>=60&&m<=720).sort((a,b)=>a-b);
 if(!valid.length)return fallback;
 const mid=Math.floor(valid.length/2),median=valid.length%2?valid[mid]:(valid[mid-1]+valid[mid])/2;
 return Math.max(60,Math.min(720,Math.floor(median/60)*60));
}
export function resizeAvailabilityRange(rule,day,minute){
 if(!rule||day!==rule.day||!Number.isInteger(minute)||minute<0||minute>1440||minute%30!==0)return rule;
 if(minute<rule.start)return {...rule,start:minute};
 if(minute>rule.end)return {...rule,end:minute};
 if(minute===rule.start||minute===rule.end)return rule;
 return minute-rule.start<=rule.end-minute?{...rule,start:minute}:{...rule,end:minute};
}
export function timetablePercent(minute,cut=0){return Math.max(0,Math.min(100,(minute-cut)/(1440-cut)*100));}

/** Snap the drag displacement, not the existing exact time, and keep a valid same-day range. */
export function dragAvailabilityRange(rule,mode,delta,cut=0){
 if(!rule||!Number.isFinite(delta)||!["start","end","move"].includes(mode))return rule;
 const step=Math.round(delta/5)*5,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const lower=Math.min(rule.start,Math.max(0,cut));
 if(mode==="start")return {...rule,start:clamp(rule.start+step,lower,rule.end-1)};
 if(mode==="end")return {...rule,end:clamp(rule.end+step,rule.start+1,1440)};
 const offset=clamp(step,lower-rule.start,1440-rule.end);
 return {...rule,start:rule.start+offset,end:rule.end+offset};
}
