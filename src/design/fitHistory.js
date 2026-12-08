// Accept only documented activity segments, not samples or unrelated health readings.
import {calendarDateKey} from "./calendarWeek.js";
const modes={0:"vehicle",1:"cycling",3:"still",7:"walking",8:"running"};
function time(ns){if(typeof ns!=="string"&&typeof ns!=="number")return NaN;const n=Number(ns);return Number.isFinite(n)&&n>=946684800000000000?Math.floor(n/1000000):NaN}
export function parseFitActivitySegments(raw,now=Date.now()){
 const points=raw?.["Data Points"]??raw?.point??raw?.dataPoint;
 if(!Array.isArray(points))throw Error("Unsupported Google Fit activity JSON");
 const out=[];
 for(const p of points){if(p?.dataTypeName!=="com.google.activity.segment")continue;const code=p.fitValue?.[0]?.value?.intVal??p.value?.[0]?.intVal;if(!Number.isInteger(code)||!Object.hasOwn(modes,code))continue;
  const start=time(p.startTimeNanos),end=time(p.endTimeNanos);
  if(!Number.isFinite(start)||!Number.isFinite(end)||end-start<1000||end>now||end-start>86400000)continue;
  let cursor=start;while(cursor<end){const d=new Date(cursor),midnight=new Date(d);midnight.setHours(24,0,0,0);const stop=Math.min(+midnight,end);out.push({day:calendarDateKey(d),start:cursor,end:stop,mode:modes[code],source:"google-fit-takeout"});cursor=stop}
 }
 return dedupeFitIntervals(out)
}
export const fitIntervalKey=r=>[r.day,r.mode,r.start,r.end].join(":");
export function dedupeFitIntervals(rows){return [...new Map(rows.map(r=>[fitIntervalKey(r),r])).values()].sort((a,b)=>a.start-b.start||a.end-b.end)}
// Use historical sensor classifications only in portions with no contradictory
// live motion evidence. They never create trips independently of GPS.
export function mergeHistoricalMotion(live=[],historical=[]){
 return [...live,...historical.filter(h=>!live.some(l=>l.mode!=="car"&&l.mode!==h.mode&&Math.min(h.end,l.end)>Math.max(h.start,l.start)))];
}
