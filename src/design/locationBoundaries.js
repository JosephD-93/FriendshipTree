// Small local polygons for named places. Existing locations retain circular boundaries.
const RAD=Math.PI/180,R=6371000;
const validPoint=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=85&&Math.abs(p.lng)<=180;
const project=(p,o)=>[(p.lng-o.lng)*RAD*R*Math.cos(o.lat*RAD),(p.lat-o.lat)*RAD*R];
export function boundaryPoints(value){
 return Array.isArray(value)&&value.length>=3&&value.length<=64&&value.every(validPoint)?value:null;
}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const onSegment=(a,b,p)=>Math.abs(cross(a,b,p))<1e-6&&p[0]>=Math.min(a[0],b[0])-1e-6&&p[0]<=Math.max(a[0],b[0])+1e-6&&p[1]>=Math.min(a[1],b[1])-1e-6&&p[1]<=Math.max(a[1],b[1])+1e-6;
function intersects(a,b,c,d){
 const x=cross(a,b,c),y=cross(a,b,d),z=cross(c,d,a),w=cross(c,d,b);
 return x*y<0&&z*w<0||onSegment(a,b,c)||onSegment(a,b,d)||onSegment(c,d,a)||onSegment(c,d,b);
}
export function validLocationBoundary(value){
 const p=boundaryPoints(value);if(!p)return false;
 const points=p.map(q=>project(q,p[0])),n=points.length;
 if(points.some(q=>Math.hypot(...q)>5000))return false;
 let area=0;
 for(let i=0;i<n;i++){
  const a=points[i],b=points[(i+1)%n];if(Math.hypot(a[0]-b[0],a[1]-b[1])<1)return false;
  area+=a[0]*b[1]-a[1]*b[0];
  for(let j=i+2;j<n;j++){if(i===0&&j===n-1)continue;if(intersects(a,b,points[j],points[(j+1)%n]))return false}
 }
 return Math.abs(area)/2>=10;
}
export function locationClearance(point,place){
 if(!validPoint(point)||!validPoint(place))return -Infinity;
 const vertices=boundaryPoints(place.boundary);
 if(!vertices){
  const [x,y]=project(place,point);
  return Math.max(0,Number(place.radius)||75)-Math.hypot(x,y);
 }
 const points=vertices.map(p=>project(p,point));let inside=false,nearest=Infinity;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const [ax,ay]=points[j],[bx,by]=points[i],dx=bx-ax,dy=by-ay;
  const t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));
  nearest=Math.min(nearest,Math.hypot(ax+t*dx,ay+t*dy));
  if((ay>0)!==(by>0)&&ax-ay*dx/(by-ay)>0)inside=!inside;
 }
 return inside?nearest:-nearest;
}
export function locationAncestors(place,places){
 const ids=[],seen=new Set([place?.id]);let p=place;
 while(p?.parentId&&!seen.has(p.parentId)){
  const parent=places.find(x=>x.id===p.parentId&&x.status==="recognised");
  if(!parent)break;ids.push(parent.id);seen.add(parent.id);p=parent;
 }
 return ids;
}
export function isLocationAncestor(id,place,places){return locationAncestors(place,places).includes(id)}
export function chooseBoundaryPlace(point,places,uncertainty=0){
 const strong=places.filter(p=>locationClearance(point,p)>=Math.max(0,uncertainty));
 if(strong.length===1)return strong[0];
 if(!strong.length)return null;
 // Select a child only when the alternatives are its ancestors; if two children
 // overlap, prefer a sufficiently supported common parent, never an arbitrary child.
 const deepest=strong.find(p=>strong.every(q=>q.id===p.id||isLocationAncestor(q.id,p,places)));
 if(deepest)return deepest;
 const common=strong.filter(p=>strong.every(q=>q.id===p.id||isLocationAncestor(p.id,q,places)));
 return common.find(p=>common.every(q=>q.id===p.id||isLocationAncestor(q.id,p,places)))||null;
}
export function boundaryAwareIds(places){
 return new Set(places.filter(p=>boundaryPoints(p.boundary)||p.parentId||places.some(q=>q.parentId===p.id)).map(p=>p.id));
}
export function sameCustomArea(a,b,places=[]){
 const active=places.filter(p=>p.status==="recognised"),ids=boundaryAwareIds(active);
 return active.some(p=>ids.has(p.id)&&locationClearance(a,p)>=Math.max(5,a.accuracy??35)&&locationClearance(b,p)>=Math.max(5,b.accuracy??35));
}
