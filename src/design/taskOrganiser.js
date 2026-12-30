import {calendarDateKey,weekMinutes} from "./calendarWeek.js";
import {sectionId,activitySectionFields} from "./lifeSections.js";
export const TASK_CATEGORIES=[{id:"now",label:"Now",color:"#ef4444"},{id:"plan",label:"Plan",color:"#3b82f6"},{id:"sort",label:"Sort",color:"#eab308"},{id:"whenever",label:"Whenever",color:"#9ca3af"},{id:"shopping",label:"Shopping",color:"#10b981"}];
export const TASK_POINTS={categorise:2,schedule:3,now:20,plan:15,sort:10,whenever:5,shopping:0,earlyPlan:5,earlyDeadline:5,allNow:10};
export const taskDay=()=>calendarDateKey(new Date());
export function makeTaskId(cryptoProvider=globalThis.crypto){try{const id=cryptoProvider?.randomUUID?.();if(id)return id}catch{}return Date.now()+"-"+Math.random()}
export function newTask(text,category="inbox",day=taskDay(),id=makeTaskId()){return {id,text:text.trim(),category,createdAt:new Date().toISOString(),createdDay:day,assignedDay:day,done:false,awards:{}};}
export function dayDistance(a,b){return Math.round((Date.parse(b+"T12:00:00Z")-Date.parse(a+"T12:00:00Z"))/86400000);}
export function effectiveCategory(task,today){return task.category==="plan"&&task.deadline&&task.deadline<=today&&!task.done?"now":task.category;}
export function severity(task,today){const category=effectiveCategory(task,today);return ["now","sort"].includes(category)?Math.max(1,1+dayDistance(task.category==="plan"?task.deadline:task.assignedDay||task.createdDay,today)):1;}
export function assignTask(task,category,today,dates=[]){if(!TASK_CATEGORIES.some(c=>c.id===category)||task.done)return task;const ordered=[...new Set(dates)].sort();if(category==="plan"&&ordered.length>2)return task;const awards={...task.awards};if(category!=="shopping"&&!awards.categorise)awards.categorise=TASK_POINTS.categorise;if(category==="plan"&&ordered.length===2&&!awards.schedule)awards.schedule=TASK_POINTS.schedule;return {...task,category,assignedDay:task.category===category?task.assignedDay:today,preferred:category==="plan"?(ordered[0]||null):null,deadline:category==="plan"?(ordered[1]||null):null,awards};}
export function completeTask(task,today){if(task.done)return {...task,done:false,completedDay:null,completedAt:null,awards:{...task.awards,completion:0,earlyPlan:0,earlyDeadline:0}};const awards={...task.awards,completion:TASK_POINTS[task.category]||0,earlyPlan:task.category==="plan"&&task.preferred&&today<task.preferred?TASK_POINTS.earlyPlan:0,earlyDeadline:task.category==="plan"&&task.deadline&&today<task.deadline?TASK_POINTS.earlyDeadline:0};return {...task,done:true,completedDay:today,completedAt:new Date().toISOString(),awards};}
export function taskScore(tasks){const base=tasks.reduce((sum,t)=>sum+Object.values(t.awards||{}).reduce((s,n)=>s+n,0),0);const days=new Set(tasks.filter(t=>t.category==="now"&&t.done&&t.completedDay).map(t=>t.completedDay));let bonus=0;for(const day of days){const due=tasks.filter(t=>t.category==="now"&&t.assignedDay<=day&&(!t.done||t.completedDay>=day));if(due.length&&due.every(t=>t.done&&t.completedDay===day))bonus+=TASK_POINTS.allNow;}return base+bonus;}
export function togglePlanDate(dates,date){return dates.includes(date)?dates.filter(d=>d!==date):dates.length<2?[...dates,date].sort():dates;}
export function swipeCategory(dx,dy){if(Math.abs(dx)<42||dy< -30)return null;return dy>30&&dy>Math.abs(dx)*.45?(dx<0?"sort":"whenever"):(dx<0?"now":"plan");}
// Location evidence is a record of something that happened, not an outstanding to-do.
export function isLocationActivity(t){return !!(t.locationDetected||t.activityEvidence?.some(e=>e.source==="visit"));}
export function taskQueueItems(tasks){return tasks.filter(t=>!t.scrapped&&!isLocationActivity(t));}
export function tasksForDay(tasks,day,today){return tasks.filter(t=>{if(t.scrapped)return false;if(t.done)return t.completedDay===day;if(t.scheduledDay&&t.time)return t.scheduledDay===day;const cat=effectiveCategory(t,today);if(cat==="now"||cat==="sort"){const assigned=t.category==="plan"?t.deadline:t.assignedDay;return day===(assigned>today?assigned:today);}return cat==="inbox"?day===today:cat==="plan"&&(t.preferred===day||t.deadline===day||day===today&&(!t.preferred&&!t.deadline||!!t.preferred&&t.preferred<today));});}

export function updateTaskDetails(task,details,today=taskDay()){
 const duration=Number(details.durationMinutes)||30,start=weekMinutes(details.time);const next={...task,text:details.text.trim(),time:details.time||null,notes:details.notes||"",...(details.templateId!==undefined?{templateId:details.templateId}:{}),...(Array.isArray(details.dimensionIds)?activitySectionFields(details.dimensionIds):details.dimensionId!==undefined?{dimensionId:sectionId(details.dimensionId),...(sectionId(details.dimensionId)!==sectionId(task.dimensionId)?{dimensionIds:sectionId(details.dimensionId)?[sectionId(details.dimensionId)]:[]}:{})}:{}),...(details.location!==undefined?{location:details.location,color:details.color,peopleIds:details.peopleIds}:{}),...(details.scheduledDay!==undefined?{scheduledDay:details.time?details.scheduledDay:null,durationMinutes:Math.max(1,Math.min(start===null?1439:1439-start,duration))}:{})};
 if(["now","sort"].includes(task.category))next.assignedDay=details.assignedDay||task.assignedDay||today;
 if(task.category==="plan"){
  const preferred=details.preferred||null,deadline=details.deadline||null;
  if(preferred&&deadline&&preferred>deadline)return task;
  next.preferred=preferred;next.deadline=deadline;if(details.deadlineTime!==undefined)next.deadlineTime=deadline?details.deadlineTime:null;
  if(preferred&&deadline&&!task.done)next.awards={...task.awards,schedule:TASK_POINTS.schedule};
 }
 return next;
}

// Keep each shopping item independently checkable, including its optional amount.
export function shoppingTaskTexts(rows){return rows.flatMap(row=>{const name=String(row?.name??"").trim(),amount=String(row?.amount??"").trim();return name?[amount?name+" · "+amount:name]:[];});}

// Direct drag sorting is a single categorisation action, without forcing the editor.
export function dragTaskAssignment(task,category,today){
 if(!task||task.done||task.scrapped||isLocationActivity(task)||task.category===category)return task;
 return assignTask(task,category,today);
}
// Undo only the exact assignment that is still present; never overwrite newer edits.
export function undoDragTaskAssignment(task,before,after){
 if(!task||!before||!after||task.id!==after.id||before.id!==after.id||JSON.stringify(task)!==JSON.stringify(after))return task;
 return before;
}
