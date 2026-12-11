export const ROUTE_STYLES=["detailed","smoothed","cartoon"];
export function readRouteStyle(storage){const v=storage.getItem("ft_adventure_route_style_v2");return ROUTE_STYLES.includes(v)?v:storage.getItem("ft_adventure_simple_route")==="off"?"detailed":"cartoon";}
export function nextRouteStyle(style){return ROUTE_STYLES[(ROUTE_STYLES.indexOf(style)+1)%ROUTE_STYLES.length];}
// Chronological links use recorded GPS where present; missing portions remain explicitly dashed.
const valid=r=>Number.isFinite(r.start)&&Number.isFinite(r.end)&&r.end>r.start;
const coords=p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng);
export function adventureMapLinks(allStays,displayStays,markers,journeys=[],points=[]){
 const rows=allStays.filter(valid).slice().sort((a,b)=>a.start-b.start||a.end-b.end||String(a.id).localeCompare(String(b.id))),display=new Map(displayStays.map(s=>[s.id,s])),ids=new Set(markers.filter(coords).map(m=>m.id)),orders={},links=[];
 for(const [i,r] of rows.entries()){const p=display.get(r.id);if(p&&ids.has(p.placeId))(orders[p.placeId]??=[]).push(i+1)}
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i],p=display.get(a.id),q=display.get(b.id);
  if(!p||!q||!ids.has(p.placeId)||!ids.has(q.placeId)||p.placeId===q.placeId||a.ambiguous||b.ambiguous||a.reviewOnly||b.reviewOnly||a.end>b.start)continue;
  if(rows.some((o,j)=>j!==i&&j!==i-1&&(o.start<a.end&&o.end>a.start||o.start<b.end&&o.end>b.start)))continue;
  const between=journeys.filter(j=>valid(j)&&j.start>=a.end-2&&j.end<=b.start+2&&j.start<b.start&&j.end>a.end);
  const measured=between.length===1?between[0]:null;
  const start=a.end,end=b.start,day=a.day||b.day;
  const fixes=points.length?points:between.flatMap(j=>j.points||[]);
  const runs=routeRuns(fixes,day,start,end);
  links.push({id:a.id+">"+b.id,from:p.placeId,to:q.placeId,order:i,start,end,minutes:measured?Math.round(measured.end-measured.start):Math.round(end-start),supported:!!measured,runs});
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

// Use only fixes within the interval. Do not bridge missing GPS samples as solid lines.
const MAX_GAP=5*60000;
const clock=t=>{const d=new Date(t);return d.getHours()*60+d.getMinutes()+d.getSeconds()/60+d.getMilliseconds()/60000};
const localDay=t=>{const d=new Date(t);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
export function routeRuns(points,day,start,end){
 const unique=new Map();
 for(const p of points||[]){if(!coords(p)||Math.abs(p.lat)>90||Math.abs(p.lng)>180||!Number.isFinite(p.t)||day&&localDay(p.t)!==day||clock(p.t)<start||clock(p.t)>end||Number.isFinite(p.accuracy)&&p.accuracy>65)continue;const old=unique.get(p.t);if(!old||(p.accuracy??35)<(old.accuracy??35))unique.set(p.t,p)}
 const runs=[];let run=[];
 for(const p of [...unique.values()].sort((a,b)=>a.t-b.t)){if(run.length&&p.t-run.at(-1).t>MAX_GAP){if(run.length>1)runs.push(run);run=[]}run.push(p)}if(run.length>1)runs.push(run);
 return runs;
}
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,n)=>[a[0]*n,a[1]*n];
const unit=a=>{const n=Math.hypot(...a);return n?mul(a,1/n):[0,0]};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const normal=a=>[-a[1],a[0]];
const projection=(p,a,b)=>{const v=sub(b,a),d=dot(v,v),t=d?Math.max(0,Math.min(1,dot(sub(p,a),v)/d)):0;return dist(p,add(a,mul(v,t)))};
const clean=ps=>ps.filter((p,i)=>i===0||dist(p,ps[i-1])>1e-6);
// Iterative Ramer–Douglas–Peucker, using projected screen coordinates so
// simplification naturally decreases as the user zooms in.
export function simplifyRoute(points,tolerance=2){
 const ps=clean(points);if(ps.length<3||tolerance<=0)return ps;
 const keep=new Set([0,ps.length-1]),stack=[[0,ps.length-1]];
 while(stack.length){const [a,b]=stack.pop();let best=tolerance,idx=-1;for(let i=a+1;i<b;i++){const d=projection(ps[i],ps[a],ps[b]);if(d>best){best=d;idx=i}}if(idx>=0){keep.add(idx);stack.push([a,idx],[idx,b])}}
 return ps.filter((_,i)=>keep.has(i));
}
const length=ps=>ps.slice(1).reduce((n,p,i)=>n+dist(ps[i],p),0);
function densify(ps,step){const out=[ps[0]];for(let i=1;i<ps.length;i++){const a=ps[i-1],b=ps[i],n=Math.max(1,Math.ceil(dist(a,b)/step));for(let k=1;k<=n;k++)out.push(add(a,mul(sub(b,a),k/n)))}return out}
// Offset only locally coincident, oppositely directed sections. Keep independent
// geometries when the return journey takes another road. The offset is visual.
function parallelize(ps,reverseRuns,threshold,spacing){
 if(!reverseRuns.length||ps.length<2)return ps;
 const step=Math.max(2,threshold*.8,length(ps)/600),sample=densify(ps,step),opposite=reverseRuns.flatMap(r=>{const q=simplifyRoute(r,Math.max(.1,threshold*.15));return q.slice(1).map((b,i)=>[q[i],b,unit(sub(b,q[i]))])});
 const offsets=sample.map((p,i)=>{const u=unit(sub(sample[Math.min(sample.length-1,i+1)],sample[Math.max(0,i-1)]));return opposite.some(([a,b,v])=>dot(u,v)<-.65&&projection(p,a,b)<=threshold)?spacing:0});
 return sample.map((p,i)=>{const u=unit(sub(sample[Math.min(sample.length-1,i+1)],sample[Math.max(0,i-1)]));const o=[-2,-1,0,1,2].reduce((n,k)=>n+offsets[Math.max(0,Math.min(sample.length-1,i+k))]*(3-Math.abs(k)),0)/9;return add(p,mul(normal(u),o))});
}
function atDistance(ps,d){for(let i=1;i<ps.length;i++){const n=dist(ps[i-1],ps[i]);if(n>0&&(d<=n||i===ps.length-1)){const u=unit(sub(ps[i],ps[i-1]));return {p:add(ps[i-1],mul(u,Math.max(0,Math.min(n,d)))),u}}d-=n}return null}
function arrowAt(p,u,tipAtPoint=false){const tip=tipAtPoint?p:add(p,mul(u,4)),base=add(tip,mul(u,-8)),n=mul(normal(u),3.5);return [tip,add(base,n),sub(base,n)].map(q=>q.join(",")).join(" ")}
function outsideCircle(a,b,c,r){const d=sub(b,a),v=sub(a,c),A=dot(d,d),B=2*dot(v,d),C=dot(v,v)-r*r,disc=B*B-4*A*C;if(!A||disc<0)return b;const ts=[(-B-Math.sqrt(disc))/(2*A),(-B+Math.sqrt(disc))/(2*A)].filter(t=>t>=0&&t<=1);return ts.length?add(a,mul(d,Math.max(...ts))):b}
function trimStart(ps,c,r){let i=0;while(i<ps.length&&dist(ps[i],c)<r)i++;if(i===0)return ps;if(i===ps.length)return [];return [outsideCircle(ps[i-1],ps[i],c,r),...ps.slice(i)]}
function trimEnd(ps,c,r){return trimStart(ps.slice().reverse(),c,r).reverse()}
const path=ps=>"M"+ps.map(p=>p.join(",")).join(" L");
export function roundedRoutePath(ps,radius=4){if(ps.length<3)return path(ps);let d="M"+ps[0].join(",");for(let i=1;i<ps.length-1;i++){const a=ps[i-1],b=ps[i],c=ps[i+1],r=Math.min(radius,dist(a,b)*.32,dist(b,c)*.32),before=add(b,mul(unit(sub(a,b)),r)),after=add(b,mul(unit(sub(c,b)),r));d+=" L"+before.join(",")+" Q"+b.join(",")+" "+after.join(",")}return d+" L"+ps.at(-1).join(",")}
// Suppress only overlapping unidentified markers in the minimal map. They remain in the timeline.
export function visibleAdventureMarkers(markers,xy){const known=markers.filter(p=>p.status==="recognised");return markers.filter(p=>p.status==="recognised"||!known.some(k=>dist(xy(k),xy(p))<minimalMarkerRadius(k)+minimalMarkerRadius(p)+2))}
// Build projected line pieces, preserving breaks and using two arrowheads total.
// Missing first/last fixes and internal GPS gaps are visibly dashed, not routes.
export function routeGeometry(links,markers,xy,{simplified=true,style=simplified?"smoothed":"detailed",metresPerPixel=100}={}){
 const byId=new Map(markers.map(m=>[m.id,m])),projected=links.map(l=>({...l,projected:(l.runs||[]).map(r=>clean(r.map(xy))).filter(r=>r.length>1)}));
 const threshold=Math.max(.08,Math.min(7,65/Math.max(.01,metresPerPixel)));
 return projected.flatMap(l=>{
  const a=byId.get(l.from),b=byId.get(l.to);if(!a||!b)return [];
  const from=xy(a),to=xy(b),ra=minimalMarkerRadius(a)+2,rb=minimalMarkerRadius(b)+2;
  const reverse=projected.filter(o=>o.id!==l.id&&o.from===l.to&&o.to===l.from).flatMap(o=>o.projected);
  let runs=l.projected.map(r=>{const q=parallelize(r,reverse,threshold,3.2);return style==="cartoon"?simplifyRoute(q,6):style==="smoothed"?simplifyRoute(q,2.4):q}).filter(r=>r.length>1);
  const pieces=[];let cursor=from;
  for(let i=0;i<runs.length;i++){const r=runs[i];if(dist(cursor,r[0])>.01)pieces.push({points:[cursor,r[0]],dashed:true});pieces.push({points:r,dashed:false});cursor=r.at(-1)}
  if(dist(cursor,to)>.01)pieces.push({points:[cursor,to],dashed:true});
  // Clip only at the endpoints; leave the interior and recorded gaps intact.
  while(pieces.length){const p=pieces[0];p.points=trimStart(p.points,from,ra);if(p.points.length>1&&length(p.points)>.01)break;pieces.shift()}
  while(pieces.length){const p=pieces.at(-1);p.points=trimEnd(p.points,to,rb);if(p.points.length>1&&length(p.points)>.01)break;pieces.pop()}
  if(!pieces.length)return [];
  const known=pieces.filter(p=>!p.dashed),midPieces=known.length?known:pieces,total=midPieces.reduce((n,p)=>n+length(p.points),0);let remaining=total/2,middle=null;
  for(const p of midPieces){const n=length(p.points);if(remaining<=n){middle=atDistance(p.points,remaining);break}remaining-=n}
  const last=pieces.at(-1).points,finish=atDistance(last,length(last)),arrows=[];
  if(middle&&total>18&&(!finish||dist(middle.p,finish.p)>13))arrows.push(arrowAt(middle.p,middle.u));
  if(finish)arrows.push(arrowAt(finish.p,finish.u,true));
  return [{...l,pieces:pieces.map(p=>({path:style!=="detailed"&&!p.dashed?roundedRoutePath(p.points,style==="cartoon"?18:4):path(p.points),dashed:p.dashed})),arrows,label:middle?add(middle.p,mul(normal(middle.u),10)):null,recorded:known.length>0}];
 });
}
// Unassociated recorded GPS segments remain available in both route modes;
// do not overpaint any chronological link's interval.
export function unlinkedMapPaths(paths,links,xy,simplified){
 return paths.flatMap(r=>{const out=[];let run=[];for(const p of r){const within=links.some(l=>Number.isFinite(p.t)&&clock(p.t)>=l.start&&clock(p.t)<=l.end);if(within||run.length&&p.t-run.at(-1).t>MAX_GAP){if(run.length>1)out.push(run);run=[]}if(!within)run.push(p)}if(run.length>1)out.push(run);return out.map(r=>simplified?simplifyRoute(r.map(xy),1.8):clean(r.map(xy)))});
}
