// Summarise only user-authored daily reviews; do not infer emotions or grade a week.
export function weekStart(day){
 const date=new Date(day+"T12:00:00Z");
 if(!Number.isFinite(date.getTime()))throw Error("Invalid week date");
 date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
 return date.toISOString().slice(0,10);
}
export function weeklyReflectionSummary(records,day){
 const start=weekStart(day),end=new Date(start+"T12:00:00Z");end.setUTCDate(end.getUTCDate()+7);
 const until=end.toISOString().slice(0,10),latest=new Map();
 for(const row of Array.isArray(records)?records:[]){
  if(row?.kind!=="daily-review"||row.day<start||row.day>=until||!["morning","evening"].includes(row.period))continue;
  const key=row.day+":"+row.period,previous=latest.get(key);
  if(!previous||String(row.createdAt)>String(previous.createdAt))latest.set(key,row);
 }
 const days=[...new Set([...latest.values()].map(row=>row.day))].sort();
 const byField={};
 for(const row of [...latest.values()].sort((a,b)=>a.day.localeCompare(b.day)||a.period.localeCompare(b.period))){
  for(const [key,value] of Object.entries(row.answers||{})){
   if(typeof value!=="string"||!value.trim())continue;
   (byField[key]??=[]).push({day:row.day,text:value.trim()});
  }
 }
 return {start,end:until,days,reviewDays:days.length,mornings:[...latest.values()].filter(row=>row.period==="morning").length,evenings:[...latest.values()].filter(row=>row.period==="evening").length,byField};
}
