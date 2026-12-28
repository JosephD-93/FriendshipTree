import {combineEquivalentSleep,sleepOrigins} from "../services/healthObservationMerge.js";
import {calendarDateKey} from "./calendarWeek.js";
import {sleepBlocks} from "./dailyActivityModel.js";
export const SLEEP_ARCHIVE_KEY="ft_calendar_measured_sleep_v1";
const valid=s=>Number.isFinite(Date.parse(s?.start))&&Date.parse(s.end)>Date.parse(s.start);
const key=s=>[Date.parse(s.start),Date.parse(s.end),String(s.state||"asleep").toLowerCase()].join(":");
export function normalizeSleepSamples(samples=[]){return samples.map(s=>{
 const source=s.sourceId;
 const origins=sleepOrigins({origins:s.origins,origin:typeof source==="string"?"health-connect:"+source:s.origin});
 return {start:s.startDate||s.start,end:s.endDate||s.end,state:String(s.sleepState||s.state||"asleep").toLowerCase().replace(/^core$/,"light"),...(origins.length?{origins}:{})};
 }).filter(valid);}
export function mergeSleepSegments(...lists){
 const result=new Map();
 for(const list of lists)for(const s of list||[])if(valid(s)){const k=key(s),prior=result.get(k);result.set(k,prior?combineEquivalentSleep(prior,s):s);}
 return [...result.values()].sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
}
// Group contiguous overnight stages by the local date at the end of the session.
export function archiveSleepSegments(archive={},segments=[]){
 const groups=[];for(const s of mergeSleepSegments(segments)){
  const last=groups.at(-1);
  if(last&&Date.parse(s.start)-last.end<3600000){last.segments.push(s);last.end=Math.max(last.end,Date.parse(s.end));}
  else groups.push({end:Date.parse(s.end),segments:[s]});
 }
 const next={...archive},byDay={};
 for(const g of groups){const day=calendarDateKey(new Date(g.end));(byDay[day]??=[]).push(...g.segments);}
 for(const [day,incoming] of Object.entries(byDay)){
  const old=archive[day]||[],combined=mergeSleepSegments(old,incoming);
  // A complete updated overnight record replaces earlier stages in its time span.
  // Empty/partial queries must not remove an older recorded session.
  const previousMain=sleepBlocks({sleepSegments:old},day).find(b=>b.kind==="sleep");
  const newMain=sleepBlocks({sleepSegments:incoming},day).find(b=>b.kind==="sleep");
  if(newMain&&(!previousMain||Date.parse(newMain.bedtime)<=Date.parse(previousMain.bedtime)&&Date.parse(newMain.waketime)>=Date.parse(previousMain.waketime))){
   const start=Date.parse(newMain.bedtime),end=Date.parse(newMain.waketime);
   const incomingKeys=new Set(incoming.map(key));
   next[day]=mergeSleepSegments(old.filter(s=>Date.parse(s.end)<=start||Date.parse(s.start)>=end||incomingKeys.has(key(s))),incoming);
  }else next[day]=combined;
 }
 return next;
}
export function readSleepArchive(storage){try{return JSON.parse(storage.getItem(SLEEP_ARCHIVE_KEY)||"{}")||{}}catch{return {}}}
export function rememberSleep(storage,segments){const archive=archiveSleepSegments(readSleepArchive(storage),segments);try{const encoded=JSON.stringify(archive);if(storage.getItem(SLEEP_ARCHIVE_KEY)!==encoded){storage.setItem(SLEEP_ARCHIVE_KEY,encoded);if(typeof window!=="undefined")window.dispatchEvent(new Event("ft-measured-sleep-changed"));}}catch{}return archive;}
export function measuredSleepWindow(day,now=Date.now()){
 const start=new Date(day+"T12:00:00");start.setDate(start.getDate()-1);
 const end=new Date(day+"T23:59:59.999");return {startDate:start.toISOString(),endDate:new Date(Math.min(+end,now)).toISOString()};
}
