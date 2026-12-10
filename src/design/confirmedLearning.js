import {weekMinutes,weekTime,calendarDateKey} from "./calendarWeek.js";
import {validRoutine} from "./taskRoutines.js";
const DAY=86400000;
const norm=s=>String(s||"").trim().toLowerCase().replace(/\s+/g," ");
const middle=xs=>{const a=xs.slice().sort((x,y)=>x-y);return Math.round((a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2)};
const date=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(+new Date(d+"T12:00:00"))&&calendarDateKey(new Date(d+"T12:00:00"))===d?new Date(d+"T12:00:00"):null;
const dayNumber=d=>{const x=date(d);return x?Date.UTC(x.getFullYear(),x.getMonth(),x.getDate())/DAY:NaN};
const monday=d=>dayNumber(d)-(date(d).getDay()+6)%7;
const validRange=r=>date(r.day)&&Number.isInteger(r.start)&&Number.isInteger(r.end)&&r.start>=0&&r.end<=1440&&r.end>r.start;
const overlaps=(a,b)=>a.day===b.day&&Math.min(a.end,b.end)>Math.max(a.start,b.start);
export function confirmedPlaceRanges({places=[],reviews=[],edits=[]}={}){
 const resolve=id=>{if(!id)return null;const matches=places.filter(p=>p.status==="recognised"&&(p.id===id||(p.aliases||[]).includes(id)));return matches.length===1?matches[0].id:null};
 const rows=[...reviews.filter(r=>r.action==="assign").map(r=>({...r,placeId:resolve(r.targetId),source:"stay correction"})),...edits.filter(e=>e.kind==="stay").map(e=>({...e,placeId:resolve(e.placeId),source:"manual stay edit"}))].filter(r=>r.placeId&&validRange(r));
 // Ignore conflicting confirmations, and portions explicitly hidden or corrected to a journey.
 const exclusions=[...reviews.filter(r=>r.action==="ignore"),...edits.filter(e=>e.kind==="journey")].filter(validRange);
 return rows.filter(r=>!exclusions.some(e=>overlaps(r,e))&&!rows.some(o=>o.placeId!==r.placeId&&overlaps(r,o))).map(({day,start,end,placeId,source})=>({day,start,end,placeId,source}));
}
export function confirmedPlaceFor(record,ranges=[]){
 if(!validRange(record))return null;
 const matches=new Set(ranges.filter(r=>r.day===record.day&&r.start<=record.start&&r.end>=record.end).map(r=>r.placeId));
 // Even a partial contradictory correction makes the association uncertain.
 if(matches.size!==1)return null;
 const id=[...matches][0];return ranges.some(r=>r.placeId!==id&&overlaps(r,record))?null:id;
}
export function completedTaskExamples(tasks=[],now=Date.now()){
 const today=calendarDateKey(new Date(now)),limit=dayNumber(today)-90;
 return tasks.flatMap(t=>{const day=t.completedDay,start=weekMinutes(t.time),duration=Number(t.durationMinutes),end=start===null?null:start+duration;
  if(!t.done||t.scrapped||t.learnedAutoCompleted||!norm(t.text)||t.category==="shopping"||!date(day)||dayNumber(day)<limit||day>today||!Number.isInteger(start)||!Number.isInteger(duration)||duration<5||end>1439||+new Date(day+"T"+weekTime(end)+":00")>now)return [];
  return [{...t,day,start,end,duration}];
 });
}
export function discoverTaskRoutines({tasks=[],routines=[],templates=[],now=Date.now()}={}){
 const groups=new Map(),today=calendarDateKey(new Date(now)),currentWeek=monday(today);
 for(const t of completedTaskExamples(tasks,now)){
  if(t.routineId||routines.some(r=>norm(r.title)===norm(t.text)||t.templateId&&r.templateId===t.templateId))continue;
  const key=JSON.stringify([norm(t.text),t.dimensionId||"",t.templateId||""]);
  if(!groups.has(key))groups.set(key,{key,title:t.text,dimensionId:t.dimensionId,templateId:t.templateId,days:new Map()});
  const g=groups.get(key);if(!g.days.has(t.day))g.days.set(t.day,[]);g.days.get(t.day).push(t);
 }
 const out=[];
 for(const g of groups.values()){
  const samples=[...g.days.values()].filter(a=>a.length===1).map(a=>a[0]).sort((a,b)=>a.day.localeCompare(b.day));
  if(samples.length<3)continue;
  const startWeek=monday(samples[0].day),weeks=[];
  // Only full elapsed weeks, starting after the first observed week. Never
  // treat a partial first/current week as a missed occurrence.
  for(let w=startWeek+7;w<currentWeek;w+=7)weeks.push(w);
  if(weeks.length<3)continue;
  const byWeek=weeks.map(w=>samples.filter(t=>monday(t.day)===w));
  if(byWeek.filter(a=>a.length).length/weeks.length<.75)continue;
  const counts=byWeek.map(a=>a.length),count=middle(counts);
  if(count<1||count>7)continue;
  const weekdays=[0,1,2,3,4,5,6].filter(d=>byWeek.filter(a=>a.some(t=>date(t.day).getDay()===d)).length/weeks.length>=.75);
  const fixed=weekdays.length===count&&byWeek.every(a=>a.length===0||a.every(t=>weekdays.includes(date(t.day).getDay())));
  const duration=middle(samples.map(t=>t.duration)),starts=samples.map(t=>t.start),stable=Math.max(...starts)-Math.min(...starts)<=60;
  const template=templates.find(t=>t.id===g.templateId&&t.kind==="task");
  out.push({key:g.key,title:g.title,dimensionId:g.dimensionId,templateId:template?.id||null,mode:fixed?"fixed":"weekly",weekdays:fixed?weekdays:[],count,durationMinutes:duration,time:stable?weekTime(middle(starts)):"",examples:samples.length,weeks:weeks.length,activeWeeks:byWeek.filter(a=>a.length).length,lastDay:samples.at(-1).day});
 }
 return out.sort((a,b)=>b.examples-a.examples||b.lastDay.localeCompare(a.lastDay)).slice(0,30);
}
export function makeDiscoveredRoutine(existing,p,startDay,id){
 if(existing.some(r=>norm(r.title)===norm(p.title)||p.templateId&&r.templateId===p.templateId))throw Error("A matching routine already exists.");
 const r={id,title:p.title,dimensionId:p.dimensionId||null,templateId:p.templateId||null,mode:p.mode,count:p.count,weekdays:p.weekdays,startDay,time:p.mode==="fixed"?p.time:"",durationMinutes:p.durationMinutes,notes:"",paused:true,learnedFrom:{examples:p.examples,weeks:p.weeks}};
 if(!validRoutine(r)||!date(startDay)||!Number.isInteger(r.durationMinutes)||r.durationMinutes<5||r.durationMinutes>1439)throw Error("Invalid discovered routine.");
 return [...existing,r];
}
export function schoolDaySuggestions({day,events=[],places=[],ranges=[],stays=[],templates=[],now=Date.now()}={}){
 if(!date(day)||day>calendarDateKey(new Date(now))||events.some(e=>e.date===day&&e.schoolDay&&e.plannerStatus!=="scrapped"))return [];
 const groups=new Map(),weekday=date(day).getDay(),cut=dayNumber(day)-90;
 for(const e of events){if(!e.schoolDay||e.plannerStatus==="scrapped"||!date(e.date)||e.date>=day||dayNumber(e.date)<cut||date(e.date).getDay()!==weekday)continue;
  // A planned school block alone is not training. Require at least two
  // explicitly confirmed teaching periods (not registration, break or lunch).
  const slots=e.schoolDay.slots||[],confirmed=slots.filter(s=>s.confirmed&&s.subjectId&&!["break","lunch","registration"].includes(s.subjectId));
  if(e.plannerStatus!=="completed"&&confirmed.length<2)continue;
  const start=weekMinutes(e.startTime),end=weekMinutes(e.endTime),placeId=confirmedPlaceFor({day:e.date,start,end},ranges);
  if(!placeId)continue;
  const template=templates.find(t=>t.id===e.schoolDay.templateId);
  if(!template)continue;
  const key=JSON.stringify([placeId,template.id]);if(!groups.has(key))groups.set(key,{placeId,template,days:new Set()});groups.get(key).days.add(e.date);
 }
 const found=[];
 for(const g of groups.values()){
  if(g.days.size<3)continue;
  const place=places.find(p=>p.id===g.placeId&&p.status==="recognised");if(!place)continue;
  if([...groups.values()].some(o=>o.placeId===g.placeId&&o.template.id!==g.template.id))continue;
  const start=weekMinutes(g.template.slots[0]?.start),end=weekMinutes(g.template.slots.at(-1)?.end);if(start===null||end===null||end<=start)continue;
  const matching=stays.filter(s=>s.day===day&&s.placeId===g.placeId&&s.status==="recognised"&&!s.gap&&!s.journey&&!s.ambiguous&&!s.reviewOnly&&Math.min(end,s.end)-Math.max(start,s.start)>=Math.min(60,(end-start)/2));
  if(matching.length)found.push({placeId:g.placeId,placeName:place.name,template:g.template,examples:g.days.size});
 }
 return found.length===1?found:[];
}
