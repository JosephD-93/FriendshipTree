import {distanceMetres} from "./locationHistory.js";
import {boundaryAwareIds,chooseBoundaryPlace,locationClearance,locationAncestors} from "./locationBoundaries.js";
import {calendarDateKey} from "./calendarWeek.js";
const MIN=60000,R=6371000,rad=Math.PI/180;
export const LOCATION_MODEL={maxGap:5*MIN,minStay:3*MIN,unknownRadius:50,defaultAccuracy:35,maxAccuracy:100,minMargin:1.5};
const valid=p=>p&&Number.isFinite(p.t)&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180&&(p.accuracy==null||Number.isFinite(p.accuracy)&&p.accuracy>0&&p.accuracy<=LOCATION_MODEL.maxAccuracy);
const accuracy=p=>Math.max(5,Math.min(100,p.accuracy??LOCATION_MODEL.defaultAccuracy));
const xy=(p,o)=>[(p.lng-o.lng)*rad*R*Math.cos(o.lat*rad),(p.lat-o.lat)*rad*R];
const sq=x=>x*x;
export function weightedLocation(points){
 const good=points.filter(valid);if(!good.length)return null;
 const origin=good[0],w=good.map(p=>1/sq(accuracy(p))),sum=w.reduce((a,b)=>a+b,0);
 const offsets=good.map(p=>xy(p,origin)),x=offsets.reduce((a,p,i)=>a+p[0]*w[i],0)/sum,y=offsets.reduce((a,p,i)=>a+p[1]*w[i],0)/sum;
 const lat=origin.lat+y/(R*rad),lng=origin.lng+x/(R*rad*Math.max(.01,Math.cos(origin.lat*rad)));
 return {lat,lng,count:good.length};
}
// Fit an accuracy-weighted, regularised covariance ellipse using confirmed visits.
// Keep the user pin as an anchor; do not learn from unconfirmed model guesses.
export function fitLocationShape(place,points){
 const eligible=points.filter(p=>valid(p)&&distanceMetres(p,place)<=Math.max(15,Number(place.radius)||75)).slice(-400);
 const center=weightedLocation(eligible);if(!center||eligible.length<6)return null;
 const anchor=distanceMetres(center,place)<=Math.max(10,(Number(place.radius)||75)/2)?center:place;
 let xx=0,yy=0,xyCov=0,total=0;for(const p of eligible){const [x,y]=xy(p,anchor),w=1/sq(accuracy(p));xx+=w*x*x;yy+=w*y*y;xyCov+=w*x*y;total+=w}
 return {lat:anchor.lat,lng:anchor.lng,xx:Math.max(64,xx/total*.75+64),yy:Math.max(64,yy/total*.75+64),xy:xyCov/total*.75,count:eligible.length};
}
export function spatialCost(point,place){
 const shape=place.shape,center=shape||place,[x,y]=xy(point,center),noise=sq(accuracy(point));
 const spread=sq(Math.max(8,Math.min(35,(Number(place.radius)||50)/3)));
 const xx=(shape?.xx??spread)+noise,yy=(shape?.yy??spread)+noise,off=shape?.xy||0,det=Math.max(1,xx*yy-off*off);
 return .5*(yy*x*x-2*off*x*y+xx*y*y)/det+2.8+.5*Math.log(det/(2500*2500));
}
function transition(a,b,dt){
 if(a.id===b.id)return 0;
 if(a.id==="unknown"||b.id==="unknown")return 1.8;
 const speed=distanceMetres(a,b)/Math.max(1,dt/1000);
 return 2.8+Math.max(0,speed-2)*.35+Math.max(0,1-dt/MIN);
}
export function decodeLocations(points,places){
 const known=places.filter(p=>["recognised","hidden"].includes(p.status)&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)),unknown={id:"unknown"};
 const aware=boundaryAwareIds(known),ordered=points.filter(valid).sort((a,b)=>a.t-b.t||accuracy(a)-accuracy(b)),obs=[];
 // Repeated sync/import fixes must not inflate evidence or hide competing fixes.
 for(let i=0;i<ordered.length;){let j=i+1;while(j<ordered.length&&ordered[j].t===ordered[i].t)j++;
  const best=ordered[i],conflict=ordered.slice(i+1,j).some(p=>accuracy(p)<=accuracy(best)*1.5&&distanceMetres(best,p)>accuracy(best)+accuracy(p)+10);
  if(!conflict)obs.push(best);i=j;
 }
 if(!obs.length)return [];
 // Sparse Viterbi: at most six plausible known places plus an unknown state.
 const out=[];let begin=0;
 while(begin<obs.length){
  let end=begin+1;while(end<obs.length&&obs[end].t-obs[end-1].t<=LOCATION_MODEL.maxGap)end++;
  const rows=obs.slice(begin,end),back=[],options=rows.map(p=>{
   const match=aware.size?chooseBoundaryPlace(p,known,accuracy(p)):null;
   const cost=s=>{
    if(!aware.has(s.id))return spatialCost(p,s);
    const clearance=locationClearance(p,s);
    if(match?.id===s.id)return .2;
    if(!match&&clearance>=accuracy(p))return 1.4;
    return 4.8+Math.max(0,-clearance)/Math.max(10,accuracy(p));
   };
   return [...known.map(s=>({state:s,cost:cost(s)})).filter(o=>o.cost<=14).sort((a,b)=>a.cost-b.cost).slice(0,6),{state:unknown,cost:3.8}];
  });
  let costs=options[0].map(o=>o.cost);
  for(let i=1;i<rows.length;i++){
   const dt=rows[i].t-rows[i-1].t,prev=costs,links=[];
   costs=options[i].map(o=>{let best=Infinity,kBest=0;for(let k=0;k<prev.length;k++){const c=prev[k]+transition(options[i-1][k].state,o.state,dt);if(c<best){best=c;kBest=k}}links.push(kBest);return best+o.cost});back.push(links);
  }
  let j=costs.indexOf(Math.min(...costs));const path=[j];for(let i=back.length-1;i>=0;i--){j=back[i][j];path.push(j)}path.reverse();
  rows.forEach((p,i)=>{const choice=options[i][path[i]],alternatives=options[i].filter((_,j)=>j!==path[i]).map(o=>o.cost),margin=alternatives.length?Math.min(...alternatives)-choice.cost:0;out.push({...p,placeId:choice.state.id,margin})});
  begin=end;
 }
 return out;
}
function splitStay(points,place,source){
 const start=points[0].t,end=points.at(-1).t,center=weightedLocation(points);
 const strong=points.filter(p=>p.margin>=.35).length;
 const totalMargin=points.reduce((sum,p)=>sum+Math.max(-3,Math.min(3,p.margin)),0);
 const confidence=place?strong/points.length:0;
 // Only strong matches can automatically associate a known place. We retain
 // ambiguous stays as review-only rather than asserting a calibrated probability.
 const assigned=place&&confidence>=.6&&totalMargin>=4, key=assigned?place.id:"inferred:"+center.lat.toFixed(4)+","+center.lng.toFixed(4);
 const rows=[];let cursor=new Date(start);
 while(+cursor<end){const midnight=new Date(cursor);midnight.setHours(24,0,0,0);const until=new Date(Math.min(+midnight,end)),a=cursor.getHours()*60+cursor.getMinutes(),b=+until===+midnight?1440:until.getHours()*60+until.getMinutes();if(b>a)rows.push({day:calendarDateKey(cursor),start:a,end:b,startMs:+cursor,endMs:+until,placeId:key,label:assigned?place.name:"Unidentified stop",lat:center.lat,lng:center.lng,source,modelInferred:true,reviewOnly:!assigned,modelConfidence:confidence,sampleCount:points.length,meanAccuracy:Math.round(points.reduce((n,p)=>n+accuracy(p),0)/points.length)});cursor=until}
 return rows;
}
function inferFragmentedStays(rows,places,source){
 const out=[];let group=[];
 const flush=()=>{if(group.length>=3&&group.at(-1).t-group[0].t>=LOCATION_MODEL.minStay){const place=places.find(p=>p.id===group[0].placeId);if(place?.status!=="hidden")out.push(...splitStay(group,place,source))}group=[]};
 for(const p of rows){
  const first=group[0],last=group.at(-1);
  const same=first&&p.placeId===first.placeId&&p.t-last.t<=LOCATION_MODEL.maxGap;
  // Unknown stops use a fixed spatial anchor, not single-link chaining.
  const close=!first||p.placeId!=="unknown"||distanceMetres(first,p)<=LOCATION_MODEL.unknownRadius;
  const moving=last&&distanceMetres(last,p)>Math.max(35,2*(accuracy(last)+accuracy(p)))&&distanceMetres(last,p)/Math.max(1,(p.t-last.t)/1000)>2.5;
  if(!same||!close||moving)flush();group.push(p);
 }
 flush();return out;
}

// Keep short, spatially supported indoor interruptions within an arrival/departure
// interval. Never bridge an unbounded gap, a different confident place, or a
// reliable outside observation. Broad sites get a longer but still bounded limit.
export const SITE_CONTINUITY={ordinaryGap:15*MIN,siteGap:30*MIN,motionGap:45*MIN,maxWeak:30*MIN};
const overlapMs=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
function continuityStays(rows,places,source,options={}){
 const active=places.filter(p=>p.status==="recognised"&&Number.isFinite(p.lat)&&Number.isFinite(p.lng));
 const known=places.filter(p=>["recognised","hidden"].includes(p.status)),byId=new Map(known.map(p=>[p.id,p]));
 const aware=boundaryAwareIds(active),motion=options.motion||[],reviews=options.reviews||[];
 const siteOf=p=>active.find(s=>s.id===locationAncestors(p,active).at(-1))||p;
 const anchor=p=>{
  const chosen=byId.get(p.placeId);
  if(chosen?.status==="hidden"&&p.margin>=.35)return null;
  if(chosen?.status==="recognised"&&p.margin>=.35&&locationClearance(p,chosen)>=Math.min(10,accuracy(p)))return siteOf(chosen);
  const candidate=chooseBoundaryPlace(p,active,accuracy(p));
  return candidate?siteOf(candidate):null;
 };
 const anchors=rows.map(anchor),out=[];
 const incompatible=(p,site,i)=>{
  const chosen=byId.get(p.placeId);
  if(chosen?.status==="hidden"&&p.margin>=.35)return true;
  if(anchors[i]&&anchors[i].id!==site.id)return true;
  // Poor accuracy is not a departure; a reliable point well outside is.
  return locationClearance(p,site)<-Math.min(75,accuracy(p)+15);
 };
 const interrupted=(a,b)=>motion.some(m=>["vehicle","car","cycling"].includes(m.mode)&&overlapMs(a,b,m.start,m.end)>=2*MIN)||reviews.some(r=>overlapMs(a,b,r.startMs,r.endMs)>0);
 const limit=(site,a,b)=>{
  const broad=aware.has(site.id)||Number(site.radius)>=100;
  if(!broad)return SITE_CONTINUITY.ordinaryGap;
  // Motion can corroborate a modest extension only if most of the gap has
  // walking/stationary evidence AND there are matching fixes on both sides.
  const supports=motion.some(m=>["walking","still"].includes(m.mode)&&overlapMs(a,b,m.start,m.end)>=.8*(b-a));
  return supports?SITE_CONTINUITY.motionGap:SITE_CONTINUITY.siteGap;
 };
 let i=0;
 while(i<rows.length){
  const site=anchors[i];if(!site){i++;continue;}
  let last=i,j=i+1;
  for(;j<rows.length;j++){
   const p=rows[j],prior=rows[j-1],a=rows[last].t;
   if(calendarDateKey(new Date(p.t))!==calendarDateKey(new Date(rows[i].t))||incompatible(p,site,j)||p.t-prior.t>limit(site,prior.t,p.t)||p.t-a>SITE_CONTINUITY.motionGap||interrupted(prior.t,p.t))break;
   if(anchors[j]?.id===site.id){
    if(p.t-a>limit(site,a,p.t))break;
    last=j;
   }else if(p.t-a>SITE_CONTINUITY.maxWeak)break;
  }
  // Weak readings beside a verified stay may be included only for a short
  // observed approach/exit. Never extrapolate beyond the last real sample.
  let first=i,end=last;
  while(first>0&&!anchors[first-1]&&!incompatible(rows[first-1],site,first-1)&&rows[i].t-rows[first-1].t<=5*MIN&&rows[first].t-rows[first-1].t<=LOCATION_MODEL.maxGap&&!interrupted(rows[first-1].t,rows[first].t)&&calendarDateKey(new Date(rows[first-1].t))===calendarDateKey(new Date(rows[i].t)))first--;
  while(end+1<j&&!anchors[end+1]&&!incompatible(rows[end+1],site,end+1)&&rows[end+1].t-rows[last].t<=5*MIN&&rows[end+1].t-rows[end].t<=LOCATION_MODEL.maxGap&&!interrupted(rows[end].t,rows[end+1].t))end++;
  const part=rows.slice(first,end+1),reliable=anchors.slice(first,end+1).filter(a=>a?.id===site.id).length;
  const mixed=part.some((p,k)=>k>0&&p.t-part[k-1].t>LOCATION_MODEL.maxGap)||part.some((p,k)=>anchors[first+k]?.id!==site.id)||new Set(part.map(p=>p.placeId)).size>1;
  if(part.length>=3&&reliable>=2&&part.at(-1).t-part[0].t>=LOCATION_MODEL.minStay&&mixed){
   // Preserve the observed coverage separately from the inferred indoor gaps.
   const day=calendarDateKey(new Date(part[0].t)),minute=t=>{const d=new Date(t);return d.getHours()*60+d.getMinutes()};
   const start=minute(part[0].t),endMinute=minute(part.at(-1).t),fragments=[];
   for(let k=1;k<part.length;k++){
    const a=part[k-1],b=part[k],x=minute(a.t),y=minute(b.t);
    if(y>x&&b.t-a.t<=LOCATION_MODEL.maxGap&&anchors[first+k-1]?.id===site.id&&anchors[first+k]?.id===site.id)fragments.push({start:x,end:y,placeId:site.id,source});
   }
   // At least one actually observed interval is required; isolated sightings
   // cannot establish continuous occupancy.
   if(fragments.length&&endMinute>start&&!interrupted(part[0].t,part.at(-1).t))out.push({day,start,end:endMinute,startMs:part[0].t,endMs:part.at(-1).t,placeId:site.id,label:site.name,lat:site.lat,lng:site.lng,source,modelInferred:true,reviewOnly:false,modelConfidence:reliable/part.length,sampleCount:part.length,meanAccuracy:Math.round(part.reduce((n,p)=>n+accuracy(p),0)/part.length),siteContinuity:true,fragments});
  }
  i=Math.max(i+1,last+1);
 }
 return out;
}
// Bound a transition only when real, accurate fixes straddle the location.
 // The midpoint is an estimate, not a recorded arrival/departure; the timeline
 // keeps its observed limits so inferred minutes cannot silently earn activity credit.
 export function visitTimingEvidence(visit,rows,place){
  if(!place||visit.reviewOnly)return {};
  const first=rows.findIndex(p=>p.t===visit.startMs),last=rows.findIndex(p=>p.t===visit.endMs);
  const boundary=(outside,inside,arrival)=>{
   if(!outside||!inside||accuracy(outside)>30||accuracy(inside)>30||Math.abs(outside.t-inside.t)>5*MIN||outside.t===inside.t)return null;
   if(locationClearance(outside,place)>-accuracy(outside)||locationClearance(inside,place)<accuracy(inside))return null;
   const earliest=Math.min(outside.t,inside.t),latest=Math.max(outside.t,inside.t);
   return {earliest,latest,estimate:Math.round((earliest+latest)/2),uncertaintyMinutes:(latest-earliest)/MIN};
  };
  return {arrival:first>0?boundary(rows[first-1],rows[first],true):null,departure:last>=0?boundary(rows[last+1],rows[last],false):null};
 }
 export function locationConfidence(visit){
  if(visit.reviewOnly)return "low";
  const span=Math.max(1,visit.end-visit.start),observed=visit.fragments?.length?visit.fragments.reduce((n,f)=>n+Math.max(0,f.end-f.start),0):span;
  if(visit.modelConfidence>=.8&&visit.sampleCount>=4&&visit.meanAccuracy<=30&&observed/span>=.8)return "high";
  return "medium";
 }
 export function inferLocationStays(points,places=[],source="inferred-route",options={}){
 const rows=decodeLocations(points,places),base=inferFragmentedStays(rows,places,source),continuous=continuityStays(rows,places,source,options);
 // Only replace fragments wholly covered by a supported continuity interval.
 // If a base stay crosses its boundary, retain the original rather than
 // accidentally dropping a separately supported arrival/departure.
 const safe=continuous.filter(c=>!base.some(b=>b.day===c.day&&b.start<c.end&&b.end>c.start&&(b.start<c.start||b.end>c.end)));
 return [...base.filter(b=>!safe.some(c=>c.day===b.day&&c.start<=b.start&&c.end>=b.end)),...safe].sort((a,b)=>a.startMs-b.startMs).map(v=>({...v,confidenceLevel:locationConfidence(v),timingEvidence:visitTimingEvidence(v,rows,places.find(p=>p.id===v.placeId))}));
}
