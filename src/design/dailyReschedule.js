import {dailyActivityCanEdit,changeEvent} from "./dailyActivityModel.js";
import {taskAsEvent,changeScheduledTask} from "./taskRoutines.js";
import {localFlightInstant,normaliseRecord,zonedParts} from "./travelTimeModel.js";
const MIN=60000;
const localShift=(day,time,days,minutes)=>{const ms=Date.parse(day+"T"+time+":00Z");if(!Number.isFinite(ms))throw Error("Invalid original time.");const s=new Date(ms+(days*1440+minutes)*MIN).toISOString();return {day:s.slice(0,10),time:s.slice(11,16)};};
export function rescheduleCandidates({day,events=[],tasks=[],travel=[]}){
 const result=[];
 for(const e of events)if(dailyActivityCanEdit(e)&&!e.locationDetected&&!e.private&&(e.plannerStatus||"planned")==="planned"&&e.date===day&&e.startTime&&e.endTime)result.push({key:"event:"+e.id,kind:"event",record:e,title:e.title,start:e.startTime,end:e.endTime,endDay:e.endDate||day});
 for(const t of tasks)if(!t.done&&!t.scrapped&&!t.locationDetected&&t.time&&!t.private&&(t.scheduledDay||t.preferred||(["now","sort"].includes(t.category)?t.assignedDay:null))===day){const e=taskAsEvent(t);if(e.endTime)result.push({key:"task:"+t.id,kind:"task",record:t,title:t.text,start:e.startTime,end:e.endTime,endDay:day});}
 for(const row of travel)if(row.type==="activity"){const a=zonedParts(row.startMs,row.startZone),b=zonedParts(row.endMs,row.endZone);if(a.day===day)result.push({key:"import:"+row.id,kind:"import",record:row,title:row.title,start:a.time,end:b.time,endDay:b.day});}
 return result.sort((a,b)=>a.start.localeCompare(b.start)||a.key.localeCompare(b.key));
}
export function planReschedule(candidates,keys,day,days=0,minutes=0){
 if(!Number.isInteger(days)||!Number.isInteger(minutes)||Math.abs(days)>365||Math.abs(minutes)>1440)throw Error("Invalid move.");
 const selected=[...new Set(keys)].map(key=>candidates.find(c=>c.key===key));if(!selected.length||selected.some(c=>!c))throw Error("Selection changed; select the plans again.");
 return selected.map(c=>{
 const a=localShift(day,c.start,days,minutes),b=localShift(c.endDay,c.end,days,minutes);
 let next;
 if(c.kind==="import"){const row=c.record;next=normaliseRecord({...row,originalStart:row.originalStart||row.start,start:localFlightInstant(a.day+"T"+a.time,row.startZone),end:localFlightInstant(b.day+"T"+b.time,row.endZone)});}
 else{const values={date:a.day,endDate:b.day,startTime:a.time,endTime:b.time};
 if(c.kind==="task"){if(a.day!==b.day)throw Error(c.title+" would cross midnight.");if(c.record.deadline&&a.day>c.record.deadline)throw Error(c.title+" would move beyond its deadline. Adjust the deadline separately.");next=changeScheduledTask(c.record,e=>changeEvent(e,"move",values),a.day);}
 else next=changeEvent(c.record,"move",values);
 if(next===c.record&&(days||minutes))throw Error("Could not move "+c.title);}
 return {...c,next,newDay:a.day,newStart:a.time,newEndDay:b.day,newEnd:b.time};
 });
}
export function applyReschedule(rows,plan,kind){const selected=plan.filter(c=>c.kind===kind),byId=new Map(selected.map(c=>[c.record.id,c]));for(const c of selected){const current=rows.find(r=>r.id===c.record.id);if(!current||JSON.stringify(current)!==JSON.stringify(c.record))throw Error("A selected plan changed. Reopen the move controls.");}return rows.map(r=>byId.get(r.id)?.next||r);}
