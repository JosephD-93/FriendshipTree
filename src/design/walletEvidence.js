import {distanceMetres} from "./locationHistory.js";
import {calendarDateKey} from "./calendarWeek.js";
const normal=s=>String(s||"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export function walletEvidenceForDay(records=[],day,stops=[],places=[],points=[]){
 return records.filter(r=>Number.isFinite(r.t)&&typeof r.merchant==="string"&&calendarDateKey(new Date(r.t))===day).sort((a,b)=>a.t-b.t).map(r=>{
  const d=new Date(r.t),minute=d.getHours()*60+d.getMinutes(),merchant=normal(r.merchant);
  const nearbyPoints=points.filter(p=>Number.isFinite(p.t)&&Math.abs(p.t-r.t)<=5*60000&&Number.isFinite(p.accuracy)&&p.accuracy>0&&p.accuracy<=65);
  const near=places.filter(p=>p.status==="recognised"&&merchant&&normal(p.name)===merchant&&nearbyPoints.some(q=>distanceMetres(p,q)<=Math.min(500,Math.max(25,Number(p.radius)||75))+q.accuracy));
  const relevant=stops.filter(s=>s.start<=minute&&s.end>minute);
  const confirmed=relevant.filter(s=>!s.ambiguous&&!s.reviewOnly&&s.status==="recognised"&&normal(s.name)===merchant);
  return {...r,minute,nearby:near.map(p=>({id:p.id,name:p.name})),stayId:relevant.length===1?relevant[0].id:null,supported:near.length===1&&confirmed.length===1&&confirmed[0].placeId===near[0].id};
 });
}
