// Read-only monthly synthesis of user-authored reflections, not inferred sentiment.
export function monthlyReflectionSummary(records,month){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error("Invalid month");
 const latest=new Map();
 for(const row of Array.isArray(records)?records:[]){
  if(row?.kind!=="daily-review"||typeof row.day!=="string"||!row.day.startsWith(month+"-")||!["morning","evening"].includes(row.period))continue;
  const key=row.day+":"+row.period,previous=latest.get(key);
  if(!previous||String(row.createdAt)>String(previous.createdAt))latest.set(key,row);
 }
 const entries=[...latest.values()].sort((a,b)=>a.day.localeCompare(b.day)||a.period.localeCompare(b.period));
 const fields={};
 for(const row of entries)for(const [key,value] of Object.entries(row.answers||{})){
  if(typeof value!=="string"||!value.trim())continue;
  (fields[key]??=[]).push({day:row.day,text:value.trim(),period:row.period});
 }
 return {month,days:new Set(entries.map(r=>r.day)).size,mornings:entries.filter(r=>r.period==="morning").length,evenings:entries.filter(r=>r.period==="evening").length,fields};
}
