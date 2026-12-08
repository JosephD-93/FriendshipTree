import {weekMinutes,weekTime} from "./calendarWeek.js";
import {defaultLocationConditions,validateLocationConditions} from "./locationConditions.js";
const norm=s=>String(s||"").trim().toLowerCase().replace(/\s+/g," ");
const median=xs=>{const a=xs.slice().sort((a,b)=>a-b);return Math.round((a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2)};
export function learnedRoutines({tasks=[],events=[],templates=[],places=[],now=Date.now()}={}){
 const groups=new Map(),cutoff=now-90*86400000;
 const records=[...tasks.filter(t=>t.done&&!t.scrapped&&!t.learnedAutoCompleted).map(t=>({...t,kind:"task",title:t.text,day:t.completedDay||t.scheduledDay,start:weekMinutes(t.time),end:weekMinutes(t.time)===null?null:weekMinutes(t.time)+Number(t.durationMinutes)})),...events.filter(e=>e.plannerStatus==="completed"&&!e.learnedAutoCompleted).map(e=>({...e,kind:"event",day:e.date,start:weekMinutes(e.startTime),end:weekMinutes(e.endTime)}))];
 for(const r of records){
  if(!r.title?.trim()||!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.start<0||r.end>1439||r.end-r.start<5)continue;
  const date=+new Date(r.day+"T12:00:00");if(!Number.isFinite(date)||date<cutoff||date>now+43200000)continue;
  const evidence=(r.activityEvidence||[]).filter(e=>e.source==="visit"&&e.day===r.day&&e.start<=r.start&&e.end>=r.end);
  const candidates=places.filter(p=>p.status==="recognised"&&evidence.some(e=>e.sourceId===p.id||(p.aliases||[]).includes(e.sourceId)));
  if(candidates.length!==1)continue;
  const place=candidates[0],key=JSON.stringify([r.kind,place.id,norm(r.title)]);
  if(!groups.has(key))groups.set(key,{kind:r.kind,place,title:r.title,dimensionId:r.dimensionId,color:r.color,days:new Map(),templateIds:new Set()});
  const g=groups.get(key);if(r.templateId)g.templateIds.add(r.templateId);
  if(!g.days.has(r.day))g.days.set(r.day,[]);g.days.get(r.day).push(r);
 }
 const result=[];
 for(const [key,g] of groups){
  const examples=[...g.days.entries()].filter(([,rs])=>rs.length===1).map(([,rs])=>rs[0]);
  if(examples.length<3)continue;
  const templateMatches=templates.filter(t=>(t.kind==="event"?"event":"task")===g.kind&&(g.templateIds.has(t.id)||norm(t.title)===norm(g.title)&&t.detection?.placeId===g.place.id));
  if(templateMatches.length>1)continue;
  const t=templateMatches[0];if(t?.detection?.placeId&&t.detection.placeId!==g.place.id)continue;
  if(t?.detection?.learnedRule)continue;
  const durations=examples.map(e=>e.end-e.start),starts=examples.map(e=>e.start),typical=median(durations),min=Math.max(5,Math.floor(Math.min(...durations)*.8)),max=Math.min(1439,Math.ceil(Math.max(...durations)*1.2));
  // Activity duration is not necessarily the full visit: suggest a narrow time
  // window only when examples are consistent; never silently enable a rule.
  const regular=Math.max(...starts)-Math.min(...starts)<=60;
  const conditions={...defaultLocationConditions(),minMinutes:min,maxMinutes:max,...(regular?{startTime:weekTime(Math.max(0,Math.min(...starts)-15)),endTime:weekTime(Math.min(1439,Math.max(...examples.map(e=>e.end))+15))}:{})};
  result.push({key,kind:g.kind,placeId:g.place.id,placeName:g.place.name,title:g.title,dimensionId:g.dimensionId,color:g.color,templateId:t?.id||"",count:examples.length,typical,min,max,conditions,weekdays:[...new Set(examples.map(e=>new Date(e.day+"T12:00:00").getDay()))],lastDay:examples.map(e=>e.day).sort().at(-1)});
 }
 return result.sort((a,b)=>b.count-a.count||b.lastDay.localeCompare(a.lastDay)).slice(0,30);
}
export function approveLearnedRoutine(templates,p,mode,id,now=Date.now()){
 if(!["suggest","automatic","off"].includes(mode))throw Error("Choose an activity rule mode.");
 const existing=p.templateId?templates.find(t=>t.id===p.templateId):null;
 if(p.templateId&&!existing)throw Error("Template changed; refresh recommendations.");
 if(existing?.detection?.placeId&&existing.detection.placeId!==p.placeId)throw Error("Template is linked to another place.");
 if(!existing&&templates.some(t=>norm(t.title)===norm(p.title)&&t.detection?.placeId===p.placeId))throw Error("Activity already exists. Refresh recommendations.");
 const t={...(existing||{id,kind:p.kind,title:p.title,durationMinutes:p.typical,startTime:"",endTime:"",dimensionId:p.dimensionId,color:p.color,notes:"",peopleIds:[]}),...(p.kind==="event"?{locationTriggered:true}:{}),locationCreatedAt:new Date(now).toISOString(),detection:{...existing?.detection,placeId:p.placeId,conditions:validateLocationConditions({...p.conditions,mode}),learnedRule:{examples:p.count,approvedAt:new Date(now).toISOString()}}};
 return existing?templates.map(x=>x.id===existing.id?t:x):[...templates,t];
}
