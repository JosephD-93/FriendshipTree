import {eventError} from "./eventEditor.js";
import {sectionId} from "./lifeSections.js";
import {weekMinutes,weekTime} from "./calendarWeek.js";

export const TEMPLATE_KEY="ft_event_templates";
export function readTemplates(storage){
 const raw=storage.getItem(TEMPLATE_KEY);
 if(raw===null)return [];
 const parsed=JSON.parse(raw);
 if(!Array.isArray(parsed))throw Error("Invalid saved event templates");
 return parsed.filter(t=>typeof t?.id==="string"&&typeof t?.title==="string"&&!eventError(t));
}
export function saveTemplates(storage,templates){storage.setItem(TEMPLATE_KEY,JSON.stringify(templates));}
export function makeTemplate(draft,id){
 const issue=eventError(draft);if(issue)throw Error(issue);
 return {id,title:draft.title.trim(),startTime:draft.startTime,endTime:draft.endTime,location:draft.location||"",notes:draft.notes||"",color:draft.color,dimensionId:sectionId(draft.dimensionId),peopleIds:[...new Set(Array.isArray(draft.peopleIds)?draft.peopleIds:[])]};
}
export function applyTemplate(draft,template){
 return {...draft,title:template.title,startTime:template.startTime,endTime:template.endTime,location:template.location||"",notes:template.notes||"",color:template.color||draft.color,dimensionId:sectionId(template.dimensionId)||sectionId(draft.dimensionId),peopleIds:[...(template.peopleIds||[])]};
}
export function shiftEventStart(draft,startTime){
 const start=weekMinutes(startTime),oldStart=weekMinutes(draft.startTime),oldEnd=weekMinutes(draft.endTime);
 if(start===null||oldStart===null||oldEnd===null||oldEnd<=oldStart||start+oldEnd-oldStart>1439)return {...draft,startTime};
 return {...draft,startTime,endTime:weekTime(start+oldEnd-oldStart)};
}
export function templateLabel(t){const mins=weekMinutes(t.endTime)-weekMinutes(t.startTime);const h=Math.floor(mins/60),m=mins%60;return t.title+" · "+t.startTime+" · "+[h?h+"h":"",m?m+"m":""].filter(Boolean).join(" ");}
