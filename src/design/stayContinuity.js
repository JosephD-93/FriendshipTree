import {weekMinutes} from "./calendarWeek.js";
import {locationClearance} from "./locationBoundaries.js";
import {locationVisitDetails} from "./locationHistory.js";
export const STAY_BRIDGE_MINUTES=30, SUPPORTED_BRIDGE_MINUTES=60;
const overlap=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
const known=r=>r.status==="recognised"&&!r.ambiguous&&!r.reviewOnly;
const unique=items=>[...new Map(items.map(r=>[r.id,r])).values()];
const hasCoords=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lng);
const at=(day,m)=>{const d=new Date(day+"T00:00:00");d.setMinutes(m);return +d};
const minutes=(day,t)=>{const d=new Date(t),begin=new Date(day+"T00:00:00"),end=new Date(begin);end.setDate(end.getDate()+1);return t<=+begin?0:t>=+end?1440:d.getHours()*60+d.getMinutes()};
const isTravel=m=>["vehicle","car","cycling"].includes(m.mode);
const pointAccuracy=p=>Number.isFinite(p.accuracy)&&p.accuracy>0?p.accuracy:35;
function departure(points,place,day,start,end){
 if(!hasCoords(place))return false;
 const a=at(day,start),b=at(day,end);
 const outside=points.filter(p=>hasCoords(p)&&p.t>=a&&p.t<b&&Number.isFinite(p.accuracy)&&p.accuracy>0&&p.accuracy<=45&&locationClearance(p,place)<-(pointAccuracy(p)+35));
 return outside.some(p=>locationClearance(p,place)<-(pointAccuracy(p)+120))||outside.some((p,i)=>outside.slice(i+1).some(q=>Math.abs(q.t-p.t)>=30000));
}
function compatibleUnknown(r,place){
 if(r.manualReview||r.manualEdit)return false;
 if(r.ambiguous&&r.alternatives?.some(p=>p.status==="recognised"&&p.id!==place.id))return false;
 if(known(r))return r.placeId===place.id;
 if(!hasCoords(r)||!hasCoords(place))return true;
 return locationClearance(r,place)>=-Math.min(100,Math.max(40,(r.meanAccuracy||35)+35));
}
function wifiRows(day,wifi,places,now){
 return (wifi?.intervals||[]).flatMap(w=>{
  const link=wifi?.links?.[w.link],place=places.find(p=>p.id===w.placeId&&p.status==="recognised");
  if(!link||link.placeId!==w.placeId||!place||!Number.isFinite(w.start)||!Number.isFinite(w.end)||w.end<=w.start||!["ap","network"].includes(w.scope))return [];
  if(w.end<=at(day,0)||w.start>=at(day,1440))return [];
  const start=minutes(day,w.start),end=minutes(day,Math.min(now,w.end));
  return end>start?[{...w,place,start,end}]:[];
 });
}
function mergeCoverage(ranges,start,end){
 let sum=0,cursor=start;
 for(const r of ranges.slice().sort((a,b)=>a.start-b.start)){
  const a=Math.max(start,r.start,cursor),b=Math.min(end,r.end);
  if(b>a){sum+=b-a;cursor=b;}
 }
 return sum;
}
function clip(r,start,end){
 return {...r,id:r.id+":clip:"+start+":"+end,start,end,fragments:(r.fragments||[{start:r.start,end:r.end,source:r.source,placeId:r.placeId}]).map(f=>({...f,start:Math.max(start,f.start),end:Math.min(end,f.end)})).filter(f=>f.end>f.start),suggestions:(r.suggestions||[]).filter(x=>x.start>=start&&x.end<=end)};
}
function combine(day,place,rows,start,end,wifi=[],now=Date.now()){
 const observed=rows.filter(r=>known(r)&&r.placeId===place.id);
 const fragments=[...observed.flatMap(r=>r.fragments||[{start:r.start,end:r.end,placeId:r.placeId,source:r.source}]),...wifi.map(w=>({start:Math.max(start,w.start),end:Math.min(end,w.end),placeId:place.id,source:"wifi-connection"})).filter(f=>f.end>f.start)];
 const base=observed[0]||{};
 const r={...base,id:day+":continuity:"+place.id+":"+start+":"+end,day,start,end,startMs:undefined,endMs:undefined,placeId:place.id,name:place.name,title:place.name,label:place.name,lat:place.lat,lng:place.lng,radius:place.radius,boundary:place.boundary,status:"recognised",ambiguous:false,reviewOnly:false,modelInferred:true,siteContinuity:true,wifiEvidence:wifi.length>0||observed.some(r=>r.wifiEvidence),finished:at(day,end)<=now,fragments,logged:unique(rows.flatMap(r=>r.logged||[])),suggestions:unique(observed.flatMap(r=>r.suggestions||[])),overlapping:unique(rows.flatMap(r=>r.overlapping||[]))};
 return {...r,...locationVisitDetails(r)};
}
// A view-layer continuity pass uses resolved stays, raw route observations and
// already detected journeys. It never changes stored GPS, reviews or tasks.
export function consolidateAdventureStays({day,stays=[],journeys=[],places=[],points=[],motion=[],wifi=null,edits=[],reviews=[],events=[],now=Date.now()}){
 const placeById=new Map(places.filter(p=>p.status==="recognised").map(p=>[p.id,p])),net=wifiRows(day,wifi,places,now);
 const schoolPlans=events.filter(e=>e.date===day&&e.schoolDay?.placeId&&e.plannerStatus!=="scrapped").map(e=>({placeId:e.schoolDay.placeId,start:weekMinutes(e.startTime),end:weekMinutes(e.endTime)})).filter(r=>r.start!==null&&r.end>r.start);
 const schoolSupports=(placeId,start,end)=>schoolPlans.some(r=>r.placeId===placeId&&start>=r.start&&end<=r.end&&!schoolPlans.some(o=>o.placeId!==placeId&&overlap(start,end,o.start,o.end)>0));
 const protectedRanges=[...edits,...reviews].filter(e=>e.day===day);
 const blocked=(start,end,place,rows=[])=>protectedRanges.some(r=>overlap(start,end,r.start,r.end)>0)||journeys.some(j=>overlap(start,end,j.start,j.end)>0)||motion.some(m=>isTravel(m)&&overlap(at(day,start),at(day,end),m.start,m.end)>=60000)||net.some(w=>w.placeId!==place.id&&overlap(start,end,w.start,w.end)>0)||departure(points,place,day,start,end)||rows.some(r=>!compatibleUnknown(r,place));
 let result=stays.slice().sort((a,b)=>a.start-b.start||a.end-b.end);
 // An explicitly linked physical access point is direct indoor evidence.
 // Network-name links can be shared across sites and only support anchored gaps.
 for(const w of net.filter(w=>w.scope==="ap")){
  const cuts=[...new Set([w.start,w.end,...result.flatMap(r=>[r.start,r.end]).filter(m=>m>w.start&&m<w.end),...journeys.flatMap(r=>[r.start,r.end]).filter(m=>m>w.start&&m<w.end),...protectedRanges.flatMap(r=>[r.start,r.end]).filter(m=>m>w.start&&m<w.end)])].sort((a,b)=>a-b);
  for(let i=1;i<cuts.length;i++){
   const start=cuts[i-1],end=cuts[i],covered=result.filter(r=>overlap(start,end,r.start,r.end)>0);
   if(covered.some(known)||blocked(start,end,w.place,covered))continue;
   result=result.flatMap(r=>!overlap(start,end,r.start,r.end)?[r]:[...(r.start<start?[clip(r,r.start,start)]:[]),...(r.end>end?[clip(r,end,r.end)]:[])]);
   result.push(combine(day,w.place,covered,start,end,[w],now));
  }
  result.sort((a,b)=>a.start-b.start||a.end-b.end);
 }
 // Bridge identical recognised stays through bounded gaps and compatible
 // unidentified fragments, using confirmed Wi-Fi/motion only to extend the limit.
 let i=0;const out=[];
 while(i<result.length){
  let a=result[i],place=known(a)&&!a.manualReview&&!a.manualEdit?placeById.get(a.placeId):null;
  if(!place){out.push(a);i++;continue;}
  let j=i+1;
  for(;j<result.length;){
   let k=j;
   while(k<result.length&&!known(result[k]))k++;
   if(k===result.length)break;
   const b=result[k],gap=b.start-a.end,between=result.slice(j,k);
   if(b.placeId!==a.placeId||b.manualReview||b.manualEdit||gap<0)break;
   const support=net.filter(w=>w.placeId===place.id&&overlap(a.end,b.start,w.start,w.end)>0);
   const covered=mergeCoverage(support,a.end,b.start);
   const stationary=motion.some(m=>["walking","still"].includes(m.mode)&&overlap(at(day,a.end),at(day,b.start),m.start,m.end)>=gap*60000*.8);
   const school=gap>0&&schoolSupports(place.id,a.end,b.start);
   const max=hasCoords(place)?(covered>=gap*.8||stationary||school?SUPPORTED_BRIDGE_MINUTES:STAY_BRIDGE_MINUTES):10;
   if(gap>max||blocked(a.end,b.start,place,between))break;
   a=combine(day,place,[a,...between,b],a.start,b.end,support,now);if(school)a={...a,schoolEvidence:true};
   j=k+1;
  }
  out.push(a);i=j;
 }
 return out.map(r=>known(r)&&schoolPlans.some(p=>p.placeId===r.placeId&&overlap(p.start,p.end,r.start,r.end)>0)?{...r,schoolEvidence:true}:r);
}
