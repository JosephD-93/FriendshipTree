import {distanceMetres} from "./locationHistory.js";
export const ROUTE_ACTIVITIES={unknown:"Unspecified",walking:"Walking",running:"Running",cycling:"Cycling",other:"Other"};
const good=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
const key=s=>String(s||"").trim().toLowerCase().replace(/\s+/g," ");
const minute=t=>{const d=new Date(t);return d.getHours()*60+d.getMinutes()};
const endOf=(day,end)=>{const d=new Date(day+"T00:00:00");d.setMinutes(end);return +d};
const overlap=(a,b)=>a.start<b.end&&b.start<a.end;
function clean(points,day){const out=[];for(const p of points.filter(p=>good(p)&&Number.isFinite(p.t)&&new Date(p.t).toLocaleDateString("sv-SE")===day&&(!Number.isFinite(p.accuracy)||p.accuracy<=65)).slice().sort((a,b)=>a.t-b.t)){if(out.at(-1)?.t===p.t){if((p.accuracy??35)<(out.at(-1).accuracy??35))out[out.length-1]=p}else out.push(p)}return out}
function trace(points){const path=[];let distance=0;for(const p of points){const prev=path.at(-1);if(prev){const sec=(p.t-prev.t)/1000,d=distanceMetres(prev,p);if(sec<=0)continue;if(d<8)continue;if(sec>600||d/sec>12)return null;distance+=d}path.push(p)}return path.length>=6&&distance>=200?{path,distance}:null}
export function sampleRoute(path){if(path.length<2)return [];const lengths=[0];for(let i=1;i<path.length;i++)lengths.push(lengths.at(-1)+distanceMetres(path[i-1],path[i]));const total=lengths.at(-1);if(!(total>0))return [];let i=1;return Array.from({length:32},(_,k)=>{const d=total*k/31;while(i<path.length-1&&lengths[i]<d)i++;const a=path[i-1],b=path[i],q=(d-lengths[i-1])/(lengths[i]-lengths[i-1]||1);return {lat:a.lat+(b.lat-a.lat)*q,lng:a.lng+(b.lng-a.lng)*q}})}
export function routeExamples(edits){return edits.filter(e=>e.kind==="stay"&&e.route?.placeId===e.placeId&&typeof e.route.id==="string"&&typeof e.route.name==="string"&&Array.isArray(e.route.path)&&e.route.path.length===32&&e.route.path.every(good)&&Number.isFinite(e.route.distance)&&e.route.distance>=200&&e.end>e.start).slice(-120).map(e=>({...e.route,minutes:e.end-e.start}))}
export function savedRouteChoices(edits,placeId){return [...new Map(routeExamples(edits).filter(r=>r.placeId===placeId).map(r=>[r.id,{id:r.id,name:r.name}])).values()]}
export function learnRecurringRoute({day,start,end,placeId,name,points,edits,now=Date.now()}){
 const title=String(name||"").trim().slice(0,100);if(!title||!placeId)throw Error("Choose a saved location and route name.");
 if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>1440||end<=start||endOf(day,end)>now)throw Error("Choose one completed visit.");
 const ps=clean(points,day).filter(p=>minute(p.t)>=start&&minute(p.t)<end),r=trace(ps);
 if(!r||minute(ps[0].t)-start>5||end-minute(ps.at(-1).t)>5)throw Error("Not enough continuous GPS evidence to learn this route. You can still assign the location and activity.");
 const existing=routeExamples(edits).find(r=>r.placeId===placeId&&key(r.name)===key(title));return {id:existing?.id||"route:"+encodeURIComponent(placeId)+":"+encodeURIComponent(key(title)),name:existing?.name||title,placeId,path:sampleRoute(r.path),distance:Math.round(r.distance)};
}
export function routeMatchScore(r,example){if(!r||r.distance/example.distance<.72||r.distance/example.distance>1.38)return null;const candidate=sampleRoute(r.path);if(candidate.length!==32)return null;
 const evaluate=path=>{const ds=path.map((p,i)=>distanceMetres(p,candidate[i])),avg=ds.reduce((n,x)=>n+x,0)/32,coverage=ds.filter(x=>x<=85).length/32;if(ds[0]>100||ds.at(-1)>100||avg>55||coverage<.85||Math.max(...ds)>180)return null;return coverage-avg/250};
 const a=evaluate(example.path),b=evaluate(example.path.slice().reverse());return a===null&&b===null?null:b===null||a!==null&&a>=b?{score:a,direction:"forward"}:{score:b,direction:"reverse"}}
export function recogniseRecurringRoutes(day,points,edits,places,rows,now=Date.now()){
 const examples=routeExamples(edits).filter(r=>places.some(p=>p.id===r.placeId&&p.status==="recognised"));if(!examples.length)return [];
 const ps=clean(points,day),explicit=edits.filter(e=>e.day===day),candidates=[];
 for(const r of examples){const a=r.path[0],b=r.path.at(-1),near=(p,q)=>distanceMetres(p,q)<=90;let tries=0,starts=0;
 for(let i=0;i<ps.length-5&&starts<80&&tries<320;i++){const p=ps[i];if(!near(p,a)&&!near(p,b))continue;if(i&&minute(p.t)===minute(ps[i-1].t)&&(near(ps[i-1],a)||near(ps[i-1],b)))continue;starts++;
 for(let j=i+5;j<ps.length&&tries<320;j++){const q=ps[j],elapsed=(q.t-p.t)/60000;if(elapsed>Math.min(240,r.minutes*1.9+10))break;if(elapsed<Math.max(3,r.minutes*.45))continue;if(!(near(p,a)&&near(q,b)||near(p,b)&&near(q,a)))continue;if(j+1<ps.length&&minute(ps[j+1].t)===minute(q.t)&&(near(ps[j+1],a)||near(ps[j+1],b)))continue;tries++;
 const start=minute(p.t),end=Math.min(1440,minute(q.t)+1),range={start,end};if(endOf(day,end)>now||explicit.some(e=>overlap(range,{start:Math.min(e.start,e.originalStart??e.start),end:Math.max(e.end,e.originalEnd??e.end)})))continue;
 const covered=rows.filter(x=>overlap(x,range));if(covered.some(x=>x.manualEdit||x.manualReview&&x.placeId!==r.placeId||x.journey&&["car","bus","train","vehicle"].includes(x.mode)||!x.journey&&x.status==="recognised"&&x.placeId!==r.placeId&&Math.min(end,x.end)-Math.max(start,x.start)>=12))continue;
 const measured=trace(ps.slice(i,j+1)),match=routeMatchScore(measured,r);if(!match)continue;const modes=new Set(covered.filter(x=>x.journey&&["walking","running","cycling"].includes(x.mode)).map(x=>x.mode));
 candidates.push({id:"route-visit:"+day+":"+start+":"+end,day,start,end,placeId:r.placeId,route:{id:r.id,name:r.name,placeId:r.placeId},routeInferred:true,routeDirection:match.direction,routeDistance:Math.round(measured.distance),routeScore:match.score,activityMode:modes.size===1?[...modes][0]:"unknown"});
 }}}
 const result=[];for(const c of candidates.sort((a,b)=>b.routeScore-a.routeScore||b.end-b.start-(a.end-a.start))){if(result.some(r=>overlap(r,c))||candidates.some(r=>r.route.id!==c.route.id&&overlap(r,c)&&r.routeScore>=c.routeScore-.08))continue;result.push(c)}return result.sort((a,b)=>a.start-b.start)
}
export function routeLabel(r){return [r.route?.name,r.activityMode&&r.activityMode!=="unknown"?ROUTE_ACTIVITIES[r.activityMode]:null].filter(Boolean).join(" · ")}
