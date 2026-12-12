import {weekMinutes,weekTime} from "./calendarWeek.js";
const range=e=>({start:weekMinutes(e.startTime),end:weekMinutes(e.endTime)});
export function calendarStayCandidates(events,stop){
 if(!stop?.finished||stop.ambiguous)return [];
 return (events||[]).filter(e=>e.id!=null&&e.date===stop.day&&!String(e.id).startsWith("task:")&&!e.schoolDay&&!e.private&&e.plannerStatus!=="scrapped"&&range(e).start!==null&&range(e).end!==null&&Math.min(range(e).end,stop.end)>Math.max(range(e).start,stop.start));
}
export function calendarOccurrenceMatches(local,device){
 const original=local?.calendarOccurrence;if(local?.plannerStatus==="scrapped"||!original||original.nativeId==null||String(original.nativeId)!==String(device.id))return false;
 const raw=device.start?.dateTime||device.start?.date||"";return !!original.sourceStart&&!!raw&&(original.sourceStart===raw||(Number.isFinite(Date.parse(original.sourceStart))&&Date.parse(original.sourceStart)===Date.parse(raw)));
}
export function reconcileCalendarStay(events,planned,stop){
 if(!calendarStayCandidates([planned],stop).length)throw Error("Choose a finished, overlapping activity.");
 const start=weekTime(stop.start),end=weekTime(Math.min(1439,stop.end));if(weekMinutes(end)<=weekMinutes(start))throw Error("Invalid actual time.");
 const original=planned.calendarOccurrence||{nativeId:planned.device?planned.id:planned.nativeCalendarEventId??null,sourceStart:planned.device?planned.start?.dateTime||planned.start?.date||null:planned.nativeCalendarEventId!=null?new Date(planned.date+"T"+planned.startTime+":00").toISOString():null,date:planned.date,startTime:planned.startTime,endTime:planned.endTime};
 const id=planned.device?"calendar-actual:"+encodeURIComponent(String(planned.id)+":"+original.sourceStart):planned.id;
 const old=events.find(e=>e.id===id),base=old||(!planned.device?planned:{id,title:planned.title,date:planned.date,color:planned.color||"#64748b",notes:planned.description||"",peopleIds:[]});
 const evidence={id:"calendar-stay:"+stop.id,source:"visit",sourceId:stop.placeId,label:stop.name,day:stop.day,start:stop.start,end:Math.min(1439,stop.end)};
 const next={...base,id,calendarOccurrence:original,date:stop.day,startTime:start,endTime:end,locationDetected:true,activityEvidence:[...(base.activityEvidence||[]).filter(e=>e.id!==evidence.id),evidence],plannerStatus:base.plannerStatus==="completed"?"completed":"planned"};
 // Do not write native-calendar events, and do not carry a read-only device flag.
 delete next.device;
 return old?events.map(e=>e.id===id?next:e):[...events,next];
}
