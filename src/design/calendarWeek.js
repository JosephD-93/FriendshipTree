const atNoon=key=>new Date(key+"T12:00:00");
export function calendarDateKey(date){return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");}
export function weekDates(anchor){const date=atNoon(anchor);date.setDate(date.getDate()-((date.getDay()+6)%7));return Array.from({length:7},(_,i)=>{const day=new Date(date);day.setDate(day.getDate()+i);return calendarDateKey(day);});}
export function weekLabel(anchor){const dates=weekDates(anchor),first=atNoon(dates[0]),last=atNoon(dates[6]);const fmt=(date,options)=>date.toLocaleDateString("en-GB",options);return first.getFullYear()!==last.getFullYear()?fmt(first,{day:"numeric",month:"short",year:"numeric"})+" – "+fmt(last,{day:"numeric",month:"short",year:"numeric"}):first.getMonth()!==last.getMonth()?fmt(first,{day:"numeric",month:"short"})+" – "+fmt(last,{day:"numeric",month:"short",year:"numeric"}):first.getDate()+"–"+fmt(last,{day:"numeric",month:"short",year:"numeric"});}
export function sortedWeekEvents(events=[]){return [...events].sort((a,b)=>(a.startTime||"").localeCompare(b.startTime||"")||String(a.title||"").localeCompare(String(b.title||"")));}

export function weekMinutes(time){if(typeof time!=="string")return null;const m=/^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(time);if(!m)return null;const h=Number(m[1]),min=Number(m[2]);return h>=0&&h<=24&&min>=0&&min<60&&(h!==24||min===0)?h*60+min:null;}
export function weekTime(minutes){return String(Math.floor(minutes/60)).padStart(2,"0")+":"+String(minutes%60).padStart(2,"0");}
export function weekTimelineEvents(events=[]){
  const timed=events.map(event=>{const start=weekMinutes(event.startTime),end=weekMinutes(event.endTime);return {event,start,end:start===null?null:Math.min(1440,end!==null&&end>start?end:start+30)};}).filter(e=>e.start!==null&&e.start<1440).sort((a,b)=>a.start-b.start||a.end-b.end);
  const groups=[];let group=[],until=-1;
  for(const item of timed){if(group.length&&item.start>=until){groups.push(group);group=[];until=-1;}group.push(item);until=Math.max(until,item.end);}
  if(group.length)groups.push(group);
  return groups.flatMap(items=>{const lanes=[];const placed=items.map(item=>{let lane=lanes.findIndex(end=>end<=item.start);if(lane<0)lane=lanes.length;lanes[lane]=item.end;return {...item,lane};});return placed.map(item=>({...item,lanes:lanes.length}));});
}

// Display only: retain original minutes for storage, positioning and editing.
export function shortEventDuration(start,end){return Number.isFinite(start)&&Number.isFinite(end)&&end>start&&end-start<=30?"("+Math.max(5,Math.round((end-start)/5)*5)+")":null;}
export function roundedSleepTime(stamp){const d=new Date(stamp);if(!stamp||!Number.isFinite(+d))return "Unknown";const n=Math.round((d.getHours()*60+d.getMinutes())/10)*10;return weekTime(n%1440);}
export function roundedSleepDuration(mins){if(mins==null||!Number.isFinite(mins))return "";const n=Math.round(mins/10)*10;return Math.floor(n/60)+"h "+n%60+"m";}
