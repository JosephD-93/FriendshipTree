import {validLocationBoundary,locationClearance} from "./locationBoundaries.js";
const same=(a,b)=>!!a&&!!b&&a.lat===b.lat&&a.lng===b.lng;
const point=p=>({lat:p.lat,lng:p.lon??p.lng});
const good=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=85&&Math.abs(p.lng)<=180;
// Relations can split a single outer ring across multiple member ways. Do not
// guess missing joins, fill in missing geometry or adopt holes as solid sites.
export function relationRings(members=[],role="outer"){
 const pending=members.filter(m=>m.type==="way"&&(m.role===role||role==="outer"&&!m.role)).map(m=>(m.geometry||[]).map(point));
 if(!pending.length||pending.some(p=>p.length<2||!p.every(good)))return [];
 const rings=[];
 while(pending.length){
  let ring=pending.shift();
  while(!same(ring[0],ring.at(-1))){
   const i=pending.findIndex(p=>same(ring.at(-1),p[0])||same(ring.at(-1),p.at(-1)));
   if(i<0)return [];
   let next=pending.splice(i,1)[0];if(!same(ring.at(-1),next[0]))next=next.slice().reverse();
   ring=ring.concat(next.slice(1));
  }
  if(ring.length<4)return [];
  rings.push(ring);
 }
 return rings;
}
function outline(points){
 if(!Array.isArray(points)||points.length<4||!points.every(good)||!same(points[0],points.at(-1)))return null;
 const ring=points.slice(0,-1).filter((p,i,a)=>!i||!same(p,a[i-1]));
 return validLocationBoundary(ring)?ring:null;
}
const area=points=>{const origin=points[0],k=Math.cos(origin.lat*Math.PI/180)*111195;let sum=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];sum+=(a.lng-origin.lng)*k*(b.lat-origin.lat)*111195-(b.lng-origin.lng)*k*(a.lat-origin.lat)*111195;}return Math.abs(sum)/2;};
export function siteBoundaryCandidates(place,regions,limit=8){
 if(!good(place))return [];
 const out=[],seen=new Set();
 for(const region of [...regions].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)))for(const f of region.features||[]){
  if(!["site","building","parking"].includes(f.kind)||f.complexOutline||seen.has(f.id))continue;
  const b=f.bounds;if(!b||place.lat<b.s||place.lat>b.n||place.lng<b.w||place.lng>b.e)continue;
  const boundary=outline(f.points);if(!boundary||locationClearance(place,{...place,boundary})<0)continue;
  const size=area(boundary);if(size<10||size>2000000)continue;
  seen.add(f.id);out.push({id:f.id,name:f.name||({site:"Unnamed site",building:"Unnamed building",parking:"Unnamed car park"}[f.kind]),kind:f.kind,boundary,area:Math.round(size)});
 }
 return out.sort((a,b)=>Number(b.kind==="site")-Number(a.kind==="site")||Number(a.kind==="parking")-Number(b.kind==="parking")||b.area-a.area).slice(0,limit);
}
