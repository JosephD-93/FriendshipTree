import {weekMinutes} from "./calendarWeek.js";
export const defaultLocationConditions=()=>({mode:"suggest",weekdays:[],fromDate:"",toDate:"",startTime:"",endTime:"",minMinutes:10,maxMinutes:null});
export function validateLocationConditions(raw){
 const c={...defaultLocationConditions(),...raw},min=Number(c.minMinutes),max=c.maxMinutes==null||c.maxMinutes===""?null:Number(c.maxMinutes);
 if(!["suggest","automatic","off"].includes(c.mode))throw Error("Choose a valid activity rule mode.");
 if(!Array.isArray(c.weekdays)||c.weekdays.some(d=>!Number.isInteger(d)||d<0||d>6))throw Error("Choose valid days of the week.");
 const date=d=>!d||/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T12:00:00"));
 if(!date(c.fromDate)||!date(c.toDate)||c.fromDate&&c.toDate&&c.fromDate>c.toDate)throw Error("Choose a valid date range.");
 const a=c.startTime?weekMinutes(c.startTime):0,b=c.endTime?weekMinutes(c.endTime):1440;
 if(a===null||b===null||b<=a)throw Error("Choose an end time after the start time (within one day).");
 if(!Number.isInteger(min)||min<1||min>1440||max!==null&&(!Number.isInteger(max)||max<min||max>1440))throw Error("Enter a valid duration range.");
 return {...c,weekdays:[...new Set(c.weekdays)],minMinutes:min,maxMinutes:max};
}
// Match only the portion of the stay that intersects the rule's time window.
// Date and weekday filters refer to the local calendar date.
export function conditionalVisitRange(visit,conditions){
 if(!conditions)return {start:visit.start,end:visit.end};
 let c;try{c=validateLocationConditions(conditions)}catch{return null}
 if(c.mode==="off"||c.fromDate&&visit.day<c.fromDate||c.toDate&&visit.day>c.toDate)return null;
 const day=new Date(visit.day+"T12:00:00").getDay();
 if(c.weekdays.length&&!c.weekdays.includes(day))return null;
 const start=Math.max(visit.start,c.startTime?weekMinutes(c.startTime):0),end=Math.min(visit.end,c.endTime?weekMinutes(c.endTime):1440);
 const duration=end-start;
 return duration>=c.minMinutes&&(c.maxMinutes===null||duration<=c.maxMinutes)?{start,end}:null;
}
export const automaticallyStageLocation=template=>!template.detection?.conditions||template.detection.conditions.mode==="automatic";
