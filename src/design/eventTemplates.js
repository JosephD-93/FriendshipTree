import {eventError} from "./eventEditor.js";
import {sectionId,associatedSections,activitySectionFields} from "./lifeSections.js";
import {weekMinutes,weekTime} from "./calendarWeek.js";
import {activityError,activityDuration} from "./activityComposer.js";

export const TEMPLATE_KEY="ft_event_templates";
export function readTemplates(storage){
 const raw=storage.getItem(TEMPLATE_KEY);
 if(raw===null)return [];
 const parsed=JSON.parse(raw);
 if(!Array.isArray(parsed))throw Error("Invalid saved event templates");
 return parsed.filter(t=>typeof t?.id==="string"&&typeof t?.title==="string"&&(t.kind==="task"||t.locationTriggered?validTaskTemplate(t):!eventError(t)));
}
export function saveTemplates(storage,templates){storage.setItem(TEMPLATE_KEY,JSON.stringify(templates));}
export function makeTemplate(draft,id){
 const issue=eventError(draft);if(issue)throw Error(issue);
 return {id,title:draft.title.trim(),...(draft.shortTitle?.trim()?{shortTitle:draft.shortTitle.trim()}:{}),startTime:draft.startTime,endTime:draft.endTime,location:draft.location||"",notes:draft.notes||"",color:draft.color,...activitySectionFields(associatedSections(draft)),peopleIds:[...new Set(Array.isArray(draft.peopleIds)?draft.peopleIds:[])]};
}
export function applyTemplate(draft,template){
 return {...draft,title:template.title,shortTitle:template.shortTitle||"",startTime:template.startTime,endTime:template.endTime,location:template.location||"",notes:template.notes||"",color:template.color||draft.color,...activitySectionFields(Array.isArray(template.dimensionIds)?associatedSections(template):sectionId(template.dimensionId)?[sectionId(template.dimensionId)]:associatedSections(draft)),peopleIds:[...(template.peopleIds||[])]};
}
export function shiftEventStart(draft,startTime){
 const start=weekMinutes(startTime),oldStart=weekMinutes(draft.startTime),oldEnd=weekMinutes(draft.endTime);
 if(start===null||oldStart===null||oldEnd===null||oldEnd<=oldStart||start+oldEnd-oldStart>1439)return {...draft,startTime};
 return {...draft,startTime,endTime:weekTime(start+oldEnd-oldStart)};
}
export function templateDuration(t){const n=Number(t.durationMinutes);return Number.isInteger(n)&&n>0?n:weekMinutes(t.endTime)-weekMinutes(t.startTime);}
export function validTaskTemplate(t){const n=templateDuration(t),s=weekMinutes(t.startTime);return !!t.title?.trim()&&Number.isInteger(n)&&n>=1&&n<=1439&&(!t.startTime||s!==null&&s+n<=1439);}
export function makeTaskTemplate(form,id){const duration=Number(form.durationMinutes),start=weekMinutes(form.time);const t={id,kind:"task",title:form.text.trim(),startTime:form.time||"",endTime:form.time&&start!==null?weekTime(start+duration):"",durationMinutes:duration,notes:form.notes||"",location:form.location||"",color:form.color,...activitySectionFields(associatedSections(form)),peopleIds:[...(form.peopleIds||[])],detection:{calendarKeywords:form.calendarKeywords||"",workoutKeywords:form.workoutKeywords||"",placeId:form.placeId||""}};if(!validTaskTemplate(t))throw Error("Enter a name and valid duration; start time is optional.");return t;}
export function applyTaskTemplate(form,t){return {...form,templateId:t.id,...activitySectionFields(Array.isArray(t.dimensionIds)?associatedSections(t):sectionId(t.dimensionId)?[sectionId(t.dimensionId)]:associatedSections(form)),text:t.title,time:t.startTime||"",durationMinutes:templateDuration(t),notes:t.notes||"",location:t.location||"",color:t.color,peopleIds:t.peopleIds||[],calendarKeywords:t.detection?.calendarKeywords||"",workoutKeywords:t.detection?.workoutKeywords||"",placeId:t.detection?.placeId||""};}
export function durationLabel(mins){const h=Math.floor(mins/60),m=mins%60;return [h?h+"h":"",m?m+"m":""].filter(Boolean).join(" ");}
export function templateLabel(t){return [t.title,t.startTime,durationLabel(templateDuration(t))].filter(Boolean).join(" · ");}

// Reusable composer settings are date-free; do not create a live activity.
export function makeComposerTemplate(draft,id,{kind,endpoint="end",repeat="none",weekdays=[],count=3}){
 const issue=activityError(draft,repeat,endpoint,weekdays,count);if(issue)throw Error(issue);
 if(draft.endDate&&draft.endDate!==draft.date)throw Error("Save a single-day template; select the date range when using it.");
 if(kind==="event")return {...makeTemplate(draft,id),kind:"event",composer:{endpoint:"end",repeat:"none"}};
 const duration=activityDuration(draft,endpoint),t=makeTaskTemplate({text:draft.title,time:draft.startTime,durationMinutes:duration,notes:draft.notes,location:draft.location,color:draft.color,dimensionId:draft.dimensionId,peopleIds:draft.peopleIds},id);
 return {...t,...activitySectionFields(associatedSections(draft)),endTime:draft.endTime||"",composer:{endpoint,repeat,weekdays:[...weekdays],count:Number(count)}};
}
