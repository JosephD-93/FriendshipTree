import {distanceMetres} from "./locationHistory.js";
import {boundaryAwareIds,chooseBoundaryPlace,locationClearance} from "./locationBoundaries.js";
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
 const aware=boundaryAwareIds(known),obs=points.filter(valid).sort((a,b)=>a.t-b.t);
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
export function inferLocationStays(points,places=[],source="inferred-route"){
 const rows=decodeLocations(points,places),out=[];let group=[];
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
