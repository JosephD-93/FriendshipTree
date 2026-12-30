import {eventError} from "./eventEditor.js";
import {weekMinutes} from "./calendarWeek.js";
import {associatedSections,activitySectionFields} from "./lifeSections.js";
export function activityKind(draft,repeat="none",endpoint="end"){
 if(repeat!=="none")return "routine";
 if(endpoint==="deadline"||!draft.startTime||!draft.endTime||endpoint==="none")return "task";
 return "event";
}
export function activityDuration(draft,endpoint="end"){
 const start=weekMinutes(draft.startTime),end=weekMinutes(draft.endTime);
 if(endpoint==="end"&&start!==null&&end!==null){
  const days=(Date.parse((draft.endDate||draft.date)+"T00:00:00Z")-Date.parse(draft.date+"T00:00:00Z"))/86400000;
  return days*1440+end-start;
 }
 return Number(draft.durationMinutes)||30;
}
export function activityError(draft,repeat="none",endpoint="end",weekdays=[],count=3){
 if(!draft.title?.trim())return "Enter an activity name.";
 if(!/^\d{4}-\d{2}-\d{2}$/.test(draft.date||""))return "Choose a date.";
 if(draft.endDate&&draft.endDate<draft.date)return "The second date must not be before the start date.";
 if(endpoint==="end"&&draft.endTime&&!draft.startTime)return "Choose a start time, or change End to Deadline.";
 if(endpoint==="deadline"&&draft.startTime&&draft.endTime&&(!draft.endDate||draft.endDate===draft.date)&&draft.endTime<draft.startTime)return "Deadline must not be before the start.";
 const kind=activityKind(draft,repeat,endpoint);
 if(kind==="event")return eventError(draft);
 if(kind==="routine"){
  if(endpoint==="deadline")return "Recurring deadlines are not supported yet. Choose End or None.";
  if(draft.endDate&&draft.endDate!==draft.date)return "Routines currently support single-day occurrences.";
  if(repeat==="fixed"&&!weekdays.length)return "Choose at least one weekday.";
  if(repeat!=="fixed"&&(!Number.isInteger(Number(count))||Number(count)<1||Number(count)>(repeat==="weekly"?30:365)))return "Enter a valid repeat frequency.";
 }
 if(kind==="task"&&endpoint!=="deadline"&&draft.endDate&&draft.endDate!==draft.date)return "Set both times for a multi-day activity, or choose Deadline.";
 const duration=activityDuration(draft,endpoint),start=weekMinutes(draft.startTime);
 if(!Number.isInteger(duration)||duration<1||duration>1439||(start!==null&&start+duration>1439))return "Choose a duration ending before midnight, or set both times and extend the event date.";
 return "";
}
export function activityTaskDetails(draft,endpoint){
 return {text:draft.title.trim(),assignedDay:draft.date,preferred:draft.date,scheduledDay:draft.date,time:draft.startTime||"",deadline:endpoint==="deadline"?(draft.endDate||draft.date):"",deadlineTime:endpoint==="deadline"?draft.endTime||null:null,durationMinutes:activityDuration(draft,endpoint),notes:draft.notes||"",location:draft.location||"",peopleIds:draft.peopleIds||[],color:draft.color,...activitySectionFields(associatedSections(draft))};
}
export function activityRoutine(draft,repeat,weekdays,count,id){
 return {id,title:draft.title.trim(),mode:repeat,weekdays,count:Number(count),startDay:draft.date,time:draft.startTime||"",durationMinutes:activityDuration(draft),notes:draft.notes||"",location:draft.location||"",peopleIds:draft.peopleIds||[],color:draft.color,...activitySectionFields(associatedSections(draft))};
}
