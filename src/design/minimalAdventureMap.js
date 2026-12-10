// Chronological links are straight/curved diagrams, never GPS routes.
const valid=r=>Number.isFinite(r.start)&&Number.isFinite(r.end)&&r.end>r.start;
const coords=p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng);
export function adventureMapLinks(allStays,displayStays,markers,journeys=[]){
 const rows=allStays.filter(valid).slice().sort((a,b)=>a.start-b.start||a.end-b.end||String(a.id).localeCompare(String(b.id))),display=new Map(displayStays.map(s=>[s.id,s])),ids=new Set(markers.filter(coords).map(m=>m.id)),orders={},links=[];
 for(const [i,r] of rows.entries()){const p=display.get(r.id);if(p&&ids.has(p.placeId))(orders[p.placeId]??=[]).push(i+1)}
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i],p=display.get(a.id),q=display.get(b.id);
  if(!p||!q||!ids.has(p.placeId)||!ids.has(q.placeId)||p.placeId===q.placeId||a.ambiguous||b.ambiguous||a.reviewOnly||b.reviewOnly||a.end>b.start)continue;
  if(rows.some((o,j)=>j!==i&&j!==i-1&&(o.start<a.end&&o.end>a.start||o.start<b.end&&o.end>b.start)))continue;
  const between=journeys.filter(j=>valid(j)&&j.start>=a.end-2&&j.end<=b.start+2&&j.start<b.start&&j.end>a.end);
  const measured=between.length===1?between[0]:null;
  links.push({id:a.id+">"+b.id,from:p.placeId,to:q.placeId,order:i,minutes:measured?Math.round(measured.end-measured.start):Math.round(b.start-a.end),supported:!!measured});
 }
 return {orders,links};
}
export function minimalMapView(markers){const points=markers.filter(coords);if(!points.length)return null;const lats=points.map(p=>p.lat),lngs=points.map(p=>p.lng),a=Math.min(...lats),b=Math.max(...lats),c=Math.min(...lngs),d=Math.max(...lngs),lat=(a+b)/2,cos=Math.max(.1,Math.cos(lat*Math.PI/180));return {lat,lng:(c+d)/2,span:Math.max(.004,(b-a)*1.85,(d-c)*cos*1.45)}}
export const minimalMarkerRadius=p=>Math.max(8,Math.min(20,(p.markerRadius||3.5)*2));
export function arrowGeometry(a,b,ra,rb,lane=0){
 const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);if(d<ra+rb+10)return null;
 const ux=dx/d,uy=dy/d,offset=Math.max(-36,Math.min(36,lane*18)),nx=-uy,ny=ux;
 const start=[a[0]+ux*(ra+2),a[1]+uy*(ra+2)],end=[b[0]-ux*(rb+4),b[1]-uy*(rb+4)],control=[(a[0]+b[0])/2+nx*offset,(a[1]+b[1])/2+ny*offset];
 const middle=[(start[0]+2*control[0]+end[0])/4,(start[1]+2*control[1]+end[1])/4],tangent=[end[0]-start[0],end[1]-start[1]],len=Math.hypot(...tangent),vx=tangent[0]/len,vy=tangent[1]/len;
 const tip=[middle[0]+vx*5,middle[1]+vy*5],base=[middle[0]-vx*4,middle[1]-vy*4];
 return {path:"M"+start.join(",")+" Q"+control.join(",")+" "+end.join(","),arrow:[tip,[base[0]-vy*4,base[1]+vx*4],[base[0]+vy*4,base[1]-vx*4]].map(p=>p.join(",")).join(" "),label:[middle[0]+nx*12,middle[1]+ny*12]};
}
// Keep place labels inside the viewport and away from the other markers/labels.
export function minimalLabels(markers,xy){
 const items=markers.map(p=>({p,xy:xy(p),r:minimalMarkerRadius(p)})).filter(o=>o.xy[0]>=0&&o.xy[0]<=320&&o.xy[1]>=0&&o.xy[1]<=240);
 const occupied=items.map(({xy:[x,y],r})=>({x:x-r-2,y:y-r-2,w:2*r+4,h:2*r+4})),out=[];
 const overlaps=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
 for(const {p,xy:[x,y],r} of items){const name=String(p.name||"Unidentified").slice(0,25),w=Math.max(64,name.length*5.9),h=27;
  const choices=[[x-w/2,y+r+4],[x-w/2,y-r-h-4],[x+r+4,y-h/2],[x-r-w-4,y-h/2]];
  const box=choices.map(([a,b])=>({x:Math.max(3,Math.min(317-w,a)),y:Math.max(3,Math.min(237-h,b)),w,h})).find(o=>!occupied.some(b=>overlaps(o,b)));
  if(box){occupied.push(box);out.push({id:p.id,name,x:box.x+w/2,y:box.y+10})}
 }return out;
}
