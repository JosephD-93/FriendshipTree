import {weekMinutes,weekTime,calendarDateKey} from "./calendarWeek.js";
export const SCHOOL_KEY="ft_school_day_templates_v1";
export const SCHOOL_TEMPLATE_EVENT="friendshiptree:school-templates";
const clone=x=>JSON.parse(JSON.stringify(x));
export const LESSON_MOODS=[{label:"Angry",color:"#e36b69",mouth:"M-12 10 Q0 -12 12 10"},{label:"Sad",color:"#dc9b65",mouth:"M-12 8 Q0 -7 12 8"},{label:"Neutral",color:"#a5ada8",mouth:"M-12 3 H12"},{label:"Happy",color:"#82b99a",mouth:"M-12 -2 Q0 15 12 -2"},{label:"Grinning",color:"#3fc78b",mouth:"M-13 -1 H13 Q0 24 -13 -1 Z"}];
export const canConfirmSchool=(event,now=Date.now())=>{const end=weekMinutes(event.endTime),d=new Date(event.date+"T00:00:00");if(end===null||!Number.isFinite(+d))return false;d.setMinutes(end);return +d<=now};
export function setSchoolAttendance(event,attended,now=Date.now()){if(!event.schoolDay||event.plannerStatus==="scrapped"||attended&&!canConfirmSchool(event,now))return event;return {...event,plannerStatus:attended?"completed":"planned",schoolDay:{...event.schoolDay,attendance:attended?"confirmed":"unconfirmed"}}}
export function schoolAttendance(event){return event.schoolDay?.attendance==="confirmed"||event.plannerStatus==="completed"&&event.schoolDay?.attendance!=="unconfirmed"}
const subjects=[["science","Science","#459b78"],["maths","Maths","#618bc7"],["food","Food technology","#c4934d"],["other","Other","#9274ad"],["registration","Registration","#87929a"],["break","Break","#87929a"],["lunch","Lunch","#87929a"]].map(([id,name,color])=>({id,name,color}));
export function sampleTemplates(){return [["school-a","Work · School day A",[["08:30","09:00","Registration","registration"],["09:00","10:00","Period 1"],["10:00","11:00","Period 2"],["11:00","11:15","Break","break"],["11:15","12:15","Period 3"],["12:15","13:00","Lunch","lunch"],["13:00","14:00","Period 4"],["14:00","15:15","Period 5"]]],["school-b","Work · School day B",[["08:30","08:45","Registration","registration"],["08:45","09:35","Period 1"],["09:35","10:25","Period 2"],["10:25","10:45","Break","break"],["10:45","11:35","Period 3"],["11:35","12:25","Period 4"],["12:25","13:15","Lunch","lunch"],["13:15","14:15","Period 5"],["14:15","15:15","Period 6"]]]].map(([id,title,rows])=>({id,title,subjects:clone(subjects),slots:rows.map(([start,end,label,subjectId],i)=>({id:"p"+i,start,end,label,subjectId:subjectId||"",className:"",topic:"",room:"",confirmed:false}))}))}
export function validateTemplate(t){
 if(!t?.title?.trim())throw Error("Enter a work template name.");
 if(!Array.isArray(t.subjects)||!t.subjects.length||t.subjects.some(s=>!s.id||!s.name?.trim()||!/^#[0-9a-f]{6}$/i.test(s.color))||new Set(t.subjects.map(s=>s.id)).size!==t.subjects.length)throw Error("Give each subject a name and colour.");
 if(!Array.isArray(t.slots)||!t.slots.length||t.slots.length>30||new Set(t.slots.map(s=>s.id)).size!==t.slots.length)throw Error("Add 1–30 periods.");
 const rows=[...t.slots].sort((a,b)=>String(a.start).localeCompare(String(b.start)));
 for(let i=0;i<rows.length;i++){const s=rows[i],a=weekMinutes(s.start),b=weekMinutes(s.end);if(!s.id||!s.label?.trim()||a===null||b===null||b<=a||b>1439)throw Error("Each period needs a name and valid start/end.");if(i&&a<weekMinutes(rows[i-1].end))throw Error("Periods cannot overlap.");if(s.subjectId&&!t.subjects.some(x=>x.id===s.subjectId))throw Error("Invalid subject.");}
 return {...clone(t),title:t.title.trim(),slots:clone(rows)};
}
export function readSchoolTemplates(storage){try{const raw=storage.getItem(SCHOOL_KEY);return raw===null?sampleTemplates():validateSchoolTemplates(JSON.parse(raw))}catch{return sampleTemplates()}}
export function validateSchoolTemplates(rows){if(!Array.isArray(rows)||rows.length>1000||rows.some(r=>typeof r?.id!=="string"||!r.id)||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error("Invalid or duplicate school templates");return rows.map(validateTemplate)}
export function saveSchoolTemplates(storage,rows){storage.setItem(SCHOOL_KEY,JSON.stringify(validateSchoolTemplates(rows)));if(typeof window!=="undefined")window.dispatchEvent(new Event(SCHOOL_TEMPLATE_EVENT));}
const validDay=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||"")&&Number.isFinite(+new Date(d+"T12:00:00"))&&calendarDateKey(new Date(d+"T12:00:00"))===d;
export function schoolDates(first,last=first,weekdays=[1,2,3,4,5],alternate=false){
 if(!validDay(first)||!validDay(last)||last<first)throw Error("Choose a valid date range.");if(first===last)return [first];
 const start=new Date(first+"T12:00:00"),end=new Date(last+"T12:00:00"),monday=new Date(start);monday.setDate(start.getDate()-(start.getDay()+6)%7);
 const dates=[];for(let d=new Date(start),n=0;d<=end;d.setDate(d.getDate()+1),n++){if(n>=366)throw Error("Choose a range of at most one year.");const weeks=Math.floor((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(monday.getFullYear(),monday.getMonth(),monday.getDate()))/604800000);if(weekdays.includes(d.getDay())&&(!alternate||weeks%2===0))dates.push(calendarDateKey(d))}return dates;
}
export function applySchoolDays(events,template,dates,idFor){
 const t=validateTemplate(template),out=[...events],skipped=[];for(const day of new Set(dates)){if(!validDay(day))throw Error("Invalid date.");if(out.some(e=>e.date===day&&e.schoolDay&&e.plannerStatus!=="scrapped")){skipped.push(day);continue}out.push({id:idFor(day),date:day,title:t.title,startTime:t.slots[0].start,endTime:t.slots.at(-1).end,color:"#52616c",peopleIds:[],notes:"",location:"",plannerStatus:"planned",schoolDay:{templateId:t.id,placeId:t.placeId||"",subjects:clone(t.subjects),slots:t.slots.map(s=>({...s,confirmed:false,mood:null})),collapsed:false,attendance:"unconfirmed"}})}return {events:out,added:out.length-events.length,skipped};
}
export function updateSchoolDay(event,draft){const t=validateTemplate(draft);return {...event,title:t.title,startTime:t.slots[0].start,endTime:t.slots.at(-1).end,schoolDay:{...event.schoolDay,placeId:t.placeId||"",subjects:t.subjects,slots:t.slots},plannerStatus:event.plannerStatus}}
export const subjectFor=(event,s)=>event.schoolDay.subjects.find(x=>x.id===s.subjectId);
export function newPeriod(slots,id){const start=Math.min(1380,weekMinutes(slots.at(-1)?.end)??480);return {id,start:weekTime(start),end:weekTime(Math.min(1439,start+45)),label:"Period "+(slots.length+1),subjectId:"",className:"",topic:"",room:"",confirmed:false}}

// Display period independently of the assigned subject, preserving custom labels.
export function schoolPeriodFields(event,slot){
 const label=String(slot.label||"").trim(),match=/^period\s+(\d+)$/i.exec(label);
 const type=match?match[1]:/^registration$/i.test(label)?"Reg":label;
 const subject=subjectFor(event,slot)?.name||"";
 const nonLesson=/^(reg(?:istration)?|lunch|break)$/i.test(label);
 return {time:slot.start,type,className:slot.className||"",subject:nonLesson&&subject.toLowerCase()===label.toLowerCase()?"":subject,topic:slot.topic||"",room:slot.room||""};
}
