import {daySegments,opportunity,readRules} from "./availabilityModel.js";
import {calendarDateKey,weekMinutes,weekTime} from "./calendarWeek.js";
export const visibleSocialPerson=p=>p?.type==="friend"&&p.id!=="me"&&!p.hidden&&!p.private&&!p.isPrivate&&!["hidden","private","camouflaged","alias"].includes(p.visibility);
const cleanText=s=>typeof s==="string"?s.trim().slice(0,200):"";
export function activityPreferences(person){return {activities:cleanText(person?.socialActivityPreferences),intention:cleanText(person?.sharedIntentions)};}
function addDays(day,i){const d=new Date(day+"T12:00:00");d.setDate(d.getDate()+i);return calendarDateKey(d);}
function busyTasks(tasks,day){return tasks.filter(t=>!t.done&&!t.scrapped&&t.scheduledDay===day&&weekMinutes(t.time)!==null).map(t=>{const start=weekMinutes(t.time),end=Math.min(1439,start+Math.max(1,Number(t.durationMinutes)||30));return {startTime:weekTime(start),endTime:weekTime(end)};});}
export function socialOpportunities({people=[],selectedIds=[],events={},tasks=[],from,today,nowMinute=0,days=14,minMinutes=30,limit=8}={}){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(from||"")||!/^\d{4}-\d{2}-\d{2}$/.test(today||""))return [];
 const start=from<today?today:from,eligible=people.filter(visibleSocialPerson),chosen=eligible.filter(p=>selectedIds.includes(p.id));
 if(selectedIds.length&&chosen.length!==new Set(selectedIds).size)return [];
 const groups=selectedIds.length?[chosen]:eligible.filter(p=>readRules(p.availabilitySchedule).some(r=>r.kind!=="busy")).map(p=>[p]),rows=[];
 for(let i=0;i<Math.max(1,Math.min(31,days));i++){
  const date=addDays(start,i),own=[...(Array.isArray(events[date])?events[date]:[]),...busyTasks(tasks,date)];
  for(const group of groups){
   const groupRows=[];
   for(const s of daySegments(group,date,own)){
    const rank=opportunity(s);if(!["confirmed","typical","join"].includes(rank))continue;
    const a=Math.max(s.start,date===today?nowMinute:0,420),b=Math.min(s.end,1380);if(b<=a)continue;
    const join=s.states.find(x=>x.kind==="join"),certainty=s.states.every(x=>x.certainty==="confirmed")?"confirmed":"typical",title=join?cleanText(join.title)||"Joinable activity":"",key=group.map(p=>p.id).sort().join(":");
    const prev=groupRows.at(-1);if(prev&&prev.end===a&&prev.rank===rank&&prev.certainty===certainty&&prev.activity===title){prev.end=b;continue;}
    groupRows.push({id:date+":"+key+":"+a,date,start:a,end:b,rank,certainty,activity:title,people:group,personIds:group.map(p=>p.id)});
   }
   rows.push(...groupRows.filter(r=>r.end-r.start>=minMinutes));
  }
 }
 return rows.sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start||Number(b.certainty==="confirmed")-Number(a.certainty==="confirmed")||b.end-b.start-(a.end-a.start)).slice(0,limit);
}
export function opportunityDraft(row){const names=row.people.map(p=>p.label||"Friend").join(", ");return {title:row.activity||"Time with "+names,peopleIds:row.personIds,notes:"Suggested from recorded "+row.certainty+" availability. Check with everyone before treating this as a commitment.",dimensionId:"social",activityKind:"join"};}
