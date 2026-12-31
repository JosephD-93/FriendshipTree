import {calendarDateKey} from "./calendarWeek.js";
import {parseCoords} from "./locationHistory.js";
import {JOURNEY_MODES} from "./adventureModel.js";
const modes={walking:"walking",on_foot:"walking",running:"running",cycling:"cycling",on_bicycle:"cycling",in_passenger_vehicle:"vehicle",in_vehicle:"vehicle",driving:"vehicle",in_bus:"bus",in_train:"train",in_rail_vehicle:"train",in_subway:"train",in_tram:"train",motorcycling:"scooter",in_motorcycle:"scooter",in_motorbike:"scooter"};
const normal=s=>String(s||"").toLowerCase().trim().replace(/[\s-]+/g,"_");
const date=v=>typeof v==="string"&&/^\d{13}$/.test(v)?Number(v):typeof v==="number"?v:Date.parse(v);
const point=v=>{if(!v)return null;const p=parseCoords(v.latLng||v.point||v);if(p)return p;const lat=v.latitudeE7/1e7,lng=v.longitudeE7/1e7;return Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180?{lat,lng}:null};
export function importTimelineJourneys(raw,now=Date.now()){
 const entries=Array.isArray(raw)?raw:raw?.semanticSegments||raw?.timelineObjects;
 if(!Array.isArray(entries))throw Error("Unsupported Timeline JSON.");
 const result=[];
 for(const x of entries){
  const a=x.activity||x.activitySegment;if(!a)continue;
  const type=normal(a.topCandidate?.type||a.activityType),mode=modes[type];if(!mode)continue;
  const start=date(x.startTime||a.duration?.startTimestamp||a.duration?.startTimestampMs),end=date(x.endTime||a.duration?.endTimestamp||a.duration?.endTimestampMs);
  if(!Number.isFinite(start)||!Number.isFinite(end)||end-start<60000||end-start>7*86400000||end>now)continue;
  const probability=Number(a.topCandidate?.probability??a.confidence);
  if(Number.isFinite(probability)&&probability>=0&&probability<.5)continue;
  const distance=Number(a.distanceMeters??a.distance),from=point(a.start||a.startLocation),to=point(a.end||a.endLocation);
  let cursor=start;
  while(cursor<end){
   const d=new Date(cursor),day=calendarDateKey(d),next=new Date(d);next.setHours(24,0,0,0);
   const stop=Math.min(+next,end),finish=new Date(stop),s=d.getHours()*60+d.getMinutes(),e=stop===+next?1440:Math.max(s+1,Math.min(1440,finish.getHours()*60+finish.getMinutes()+(finish.getSeconds()||finish.getMilliseconds()?1:0)));
   if(e>s)result.push({id:"maps:"+start+":"+end+":"+day,day,start:s,end:e,startMs:cursor,endMs:stop,journey:true,mode,name:JOURNEY_MODES[mode],source:"google-maps-timeline",evidence:"Imported Google Maps Timeline",...(Number.isFinite(distance)&&distance>=0&&distance<=10000000&&cursor===start&&stop===end?{distance}:{}),...(cursor===start&&from?{fromPoint:from}:{}),...(stop===end&&to?{toPoint:to}:{})});
   cursor=stop;
  }
 }
 const sorted=[...new Map(result.map(r=>[r.id,r])).values()].sort((a,b)=>a.day.localeCompare(b.day)||a.startMs-b.startMs);
 for(let i=1;i<sorted.length;i++){const a=sorted[i-1],b=sorted[i];if(a.day===b.day&&a.endMs<=b.startMs&&a.end>b.start&&a.end-b.start<=1&&a.start<b.start)a.end=b.start;}
 return sorted;
}
const overlap=(a,b)=>Math.max(0,Math.min(a.end,b.end)-Math.max(a.start,b.start));
export function applyTimelineJourneys(day,gps=[],imported=[],stays=[],points=[]){
 const rows=imported.filter(r=>r.day===day&&["google-maps-timeline","grab-receipt"].includes(r.source)&&Object.hasOwn(JOURNEY_MODES,r.mode)&&r.end>r.start&&r.start>=0&&r.end<=1440);
 let result=gps.slice();
 for(const row of rows){
  // Do not overwrite confirmed stays, competing imported modes or explicit
  // journey corrections. Uncertain overlapping stays remain available for review.
  if(stays.some(s=>overlap(s,row)>0)||rows.some(r=>r.id!==row.id&&overlap(r,row)>0&&!(row.source==="grab-receipt"&&r.source==="google-maps-timeline")&&!(row.source==="google-maps-timeline"&&r.source==="grab-receipt")))continue;
  if(row.source==="google-maps-timeline"&&rows.some(r=>r.source==="grab-receipt"&&overlap(r,row)>0))continue;
  const matches=result.filter(j=>overlap(j,row)>0);
  if(matches.some(j=>j.corrected||j.start<row.start||j.end>row.end))continue;
  const observed=points.filter(p=>Number.isFinite(p.t)&&p.t>=row.startMs&&p.t<=row.endMs);
  const distance=Number.isFinite(row.distance)?row.distance:matches.length&&matches.every(j=>Number.isFinite(j.distance))?matches.reduce((n,j)=>n+j.distance,0):null;
  result=result.filter(j=>!matches.includes(j));
  result.push({...row,points:observed,distance,averageSpeed:Number.isFinite(distance)?distance/((row.endMs-row.startMs)/3600000)/1000:null});
 }
 return result.sort((a,b)=>a.start-b.start||a.end-b.end);
}
