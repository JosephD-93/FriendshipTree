import {calendarDateKey,weekDates,weekMinutes,weekTime} from "./calendarWeek.js";
import {newTask,completeTask} from "./taskOrganiser.js";
import {sectionId,associatedSections,activitySectionFields} from "./lifeSections.js";
export const ROUTINE_KEY="ft_task_routines";
export const TEMPLATE_EVENT="ft-activity-templates-changed";
export const shiftDay=(day,n)=>{const d=new Date(day+"T12:00:00");d.setDate(d.getDate()+n);return calendarDateKey(d)};
export function readRoutines(storage){const raw=storage.getItem(ROUTINE_KEY);if(raw==null)return [];const x=JSON.parse(raw);if(!Array.isArray(x))throw Error("Invalid routines");return x;}
export function saveRoutines(storage,routines){storage.setItem(ROUTINE_KEY,JSON.stringify(routines));}
export function validRoutine(r){return !!(r?.id&&r.title?.trim()&&/^\d{4}-\d{2}-\d{2}$/.test(r.startDay)&&["fixed","weekly","interval"].includes(r.mode)&&(r.mode==="fixed"?Array.isArray(r.weekdays)&&r.weekdays.some(n=>Number.isInteger(n)&&n>=0&&n<=6):Number.isInteger(r.count)&&r.count>=1&&r.count<=(r.mode==="weekly"?30:365)));}
export function routineTask(r,day,id){return {...newTask(r.title,"plan",day,id),preferred:day,scheduledDay:day,time:r.time||null,durationMinutes:r.durationMinutes||30,notes:r.notes||"",location:r.location||"",peopleIds:r.peopleIds||[],color:r.color,templateId:r.templateId||null,...activitySectionFields(associatedSections(r)),routineId:r.id,routineOccurrence:day};}
export function weeklyProgress(r,tasks,day){const week=weekDates(day);return tasks.filter(t=>t.routineId===r.id&&t.done&&!t.scrapped&&week.includes(t.completedDay)).length;}
export function materializeRoutines(tasks,routines,today){
 let next=tasks;const ids=new Set(tasks.map(t=>t.id));
 const add=t=>{if(ids.has(t.id))return;ids.add(t.id);next=[...next,t];};
 for(const r of routines){if(!validRoutine(r)||r.paused||r.mode==="weekly")continue;
  if(r.mode==="fixed"){for(let n=0;n<7;n++){const day=shiftDay(today,n);if(day<r.startDay||!r.weekdays.includes(new Date(day+"T12:00:00").getDay()))continue;add(routineTask(r,day,"routine:"+r.id+":"+day));}}
  else {const items=next.filter(t=>t.routineId===r.id);if(items.some(t=>!t.done&&!t.scrapped))continue;const done=items.filter(t=>t.done&&t.completedDay).sort((a,b)=>b.completedDay.localeCompare(a.completedDay))[0];const lastScrap=items.filter(t=>t.scrapped).sort((a,b)=>String(b.routineOccurrence).localeCompare(String(a.routineOccurrence)))[0];let day=done?shiftDay(done.completedDay,r.count):r.startDay;if(lastScrap&&lastScrap.routineOccurrence>=day)day=shiftDay(lastScrap.routineOccurrence,r.count);add(routineTask(r,day,"routine:"+r.id+":"+day));}
 }
 return next;
}
export function taskAsEvent(t){const start=weekMinutes(t.time),duration=Number(t.durationMinutes)||30;return {id:"task:"+t.id,taskId:t.id,...activitySectionFields(associatedSections(t)),peopleIds:t.peopleIds||[],location:t.location||"",title:t.text,date:t.done?t.completedDay:t.scheduledDay||t.preferred||t.assignedDay,startTime:start===null?null:t.time,endTime:start===null?null:weekTime(Math.min(1439,start+duration)),color:t.color||"#64748b",plannerStatus:t.scrapped?"scrapped":t.done?"completed":"planned",plannerHistory:t.plannerHistory||[],activityEvidence:t.activityEvidence||[],locationDetected:!!t.locationDetected,notes:t.notes};}
export function changeScheduledTask(t,update,today){
 const before=taskAsEvent(t),after=update(before);if(after===before)return t;
 const done=after.plannerStatus==="completed",scrapped=after.plannerStatus==="scrapped",start=weekMinutes(after.startTime),end=weekMinutes(after.endTime);
 let next=t;
 if(done!==!!t.done)next=completeTask(t,after.date||today);
 return {...next,text:after.title??t.text,...(done&&!t.done?{plannedDurationMinutes:t.plannedDurationMinutes??t.durationMinutes??30,plannedTime:t.plannedTime??t.time??null}:{}),scrapped,scheduledDay:after.date,preferred:t.category==="plan"?after.date:t.preferred,assignedDay:after.date,time:after.startTime,durationMinutes:start!==null&&end!==null?end-start:t.durationMinutes,plannerHistory:after.plannerHistory,completedDay:done?after.date:null,completedAt:done&&after.endTime?new Date(new Date(after.date+"T00:00:00").setMinutes(weekMinutes(after.endTime))).toISOString():null};
}
export function scheduledTasks(tasks,day){return tasks.filter(t=>!t.scrapped&&t.time&&(t.done?t.completedDay===day:(t.scheduledDay||t.preferred||(["now","sort"].includes(t.category)?t.assignedDay:null))===day)).map(taskAsEvent);}
