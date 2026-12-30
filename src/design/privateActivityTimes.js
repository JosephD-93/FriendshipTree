const clock=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
const minute=t=>typeof t==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t)?Number(t.slice(0,2))*60+Number(t.slice(3)):null;
export function privateEndTime(start,duration=30){const m=minute(start);return m===null||m>=1439||!Number.isInteger(duration)||duration<1?"":clock(Math.min(1439,m+duration));}
export function privateActivityTimes(day,now=new Date()){const local=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");const start=day===local?clock(Math.min(1438,now.getHours()*60+now.getMinutes())):"12:00";return {start,end:privateEndTime(start)};}
