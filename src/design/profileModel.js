import {parseBirthdayDateGlobal} from "../utils/date.js";
const DAY=86400000;
const date=(y,m,d)=>Date.UTC(y,m,d);
const clamp=(x)=>Math.max(0,Math.min(1,x));
export function birthdayRing(value,now=new Date()){
  if(typeof value!=="string")return null;
  const b=parseBirthdayDateGlobal(value);
  if(!b||b.day<1||b.month<0||b.month>11||new Date(date(2000,b.month,b.day)).getUTCMonth()!==b.month)return null;
  const y=now.getFullYear(),today=date(y,now.getMonth(),now.getDate());
  const anniversary=yr=>date(yr,b.month,Math.min(b.day,new Date(date(yr,b.month+1,0)).getUTCDate()));
  const lastYear=today<anniversary(y)?y-1:y;
  const last=anniversary(lastYear),next=anniversary(lastYear+1);
  const start=(date(2000,b.month,b.day)-date(2000,0,1))/366/DAY;
  const end=(date(2000,now.getMonth(),now.getDate())-date(2000,0,1))/366/DAY;
  const elapsed=today===last?0:(end-start+1)%1;
  // Feb 29 birthdays use Feb 28 as their anniversary in non-leap years.
  const angle=start;
  const progress=today===last?0:clamp((today-last)/(next-last));
  const age=b.year&&lastYear>=b.year?lastYear-b.year:null;
  return {start:angle,arc:today===last?0:(elapsed===0?progress:elapsed),progress,age,daysUntil:today===last?0:Math.round((next-today)/DAY)};
}
export function tierProgress(score,tier,max=1000){
  if(tier==="family"||tier==="partner")return null;
  const bounds={1:[0,100],2:[100,300],3:[300,600],4:[600,1000],5:[1000,max]};
  const pair=bounds[tier];if(!pair)return null;
  const [low,high]=pair;return high<=low?Number(score)>=low?1:0:clamp((Number(score||0)-low)/(high-low));
}
// Permanent relationship categories retain their identity at every score.
// Their profile bar shows the existing overall score cap, not a tier downgrade.
export function profileScoreProgress(score,tier,max=1000){
  const value=Number(score);
  const safe=Number.isFinite(value)?Math.max(0,value):0;
  const cap=Number.isFinite(max)&&max>0?max:1000;
  const within=tierProgress(safe,tier,cap);
  return within===null?clamp(safe/cap):within;
}
export function personEvents(events,id,now=new Date()){
  const time=e=>{const v=e.start?.dateTime||e.start?.date||(e.date?e.date+"T"+(e.startTime||"00:00"):null);return v?new Date(v).getTime():NaN;};
  const end=e=>{const v=e.end?.dateTime||e.end?.date||(e.date&&e.endTime?e.date+"T"+e.endTime:null);return v?new Date(v).getTime():time(e);};
  const all=(events||[]).filter(e=>e&&(e.personId===id||e.nodeId===id||e.peopleIds?.includes(id))&&!e.cancelled&&Number.isFinite(time(e))).sort((a,b)=>time(a)-time(b));
  const upcoming=all.filter(e=>!e.completed&&end(e)>=now.getTime()),past=all.filter(e=>e.completed||end(e)<now.getTime()).reverse();
  return {upcoming,past,preview:upcoming.length?upcoming.slice(0,2):past.slice(0,1),isPast:!upcoming.length&&!!past.length};
}
export const PROFILE_ACTIVITIES=[["message","Message",1],["hangout","Hangout",50],["nightout","Night out",80],["trip","Trip away",150],["gesture","Meaningful gesture",80]];
export function localDateTime(now=new Date()){
  const p=x=>String(x).padStart(2,"0");
  return now.getFullYear()+"-"+p(now.getMonth()+1)+"-"+p(now.getDate())+"T"+p(now.getHours())+":"+p(now.getMinutes());
}

/** A Facebook destination and its human-readable label are distinct values.
 * Never guess an account name from an opaque share URL or numeric account ID.
 * An explicitly saved name is associated with the exact saved destination.
 */
export function facebookContactLabel(node){
  const handles=node?.socialHandles||{};
  const destination=typeof handles.messenger==="string"?handles.messenger.trim():"";
  if(!destination)return "";
  if(handles.messengerNameFor===destination&&typeof handles.messengerName==="string"&&handles.messengerName.trim())return handles.messengerName.trim();
  const name=[node?.contactName,node?.label].find(v=>typeof v==="string"&&v.trim()&&v.trim()!=="New Friend");
  return name?.trim()||"Facebook profile";
}
