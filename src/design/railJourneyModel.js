// Station data is kept separate from application code; see railStations.LICENSE.md.
import {distanceMetres} from "./locationHistory.js";
export const railMinute=value=>{const m=/^(\d{2}):?(\d{2})$/.exec(String(value||""));return m&&+m[1]<24&&+m[2]<60?+m[1]*60 + +m[2]:null};
export const railTime=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
const coord=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng);
export function parseRailStations(csv){
 return csv.split(/\r?\n/).slice(1).map(line=>{const m=/^(?:"((?:[^"]|"")*)"|([^,]*)),([^,]+),([^,]+),([A-Z]{3}),/.exec(line);return m?{name:(m[1]||m[2]).replace(/""/g,'"'),lat:Number(m[3]),lng:Number(m[4]),code:m[5]}:null}).filter(s=>coord(s));
}
const norm=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]/g,"").replace(/(railwaystation|trainstation|station)$/,"");
export function stationOptions(stations,points,name){
 const p=points.filter(coord),n=norm(name);
 return stations.map(s=>{const metres=p.length?Math.min(...p.map(x=>distanceMetres(s,x))):null;const named=!!n&&(n===norm(s.name)||n===s.code.toLowerCase());return {...s,metres,named,score:named?-1000:metres??Infinity}}).filter(s=>s.named||s.metres!==null&&s.metres<=3500).sort((a,b)=>a.score-b.score).slice(0,5);
}
export function journeyStationOptions(stations,record,stays,points,from,to,start,end){
 const minute=p=>{const d=new Date(p.t);return d.getHours()*60+d.getMinutes()};
 const near=m=>points.filter(p=>coord(p)&&Math.abs(minute(p)-m)<=12).sort((a,b)=>Math.abs(minute(a)-m)-Math.abs(minute(b)-m)).slice(0,4);
 const before=stays.filter(s=>s.end<=start&&start-s.end<=20).sort((a,b)=>b.end-a.end)[0];
 const after=stays.filter(s=>s.start>=end&&s.start-end<=20).sort((a,b)=>a.start-b.start)[0];
 return {from:stationOptions(stations,[record.fromPoint,record.points?.[0],before,...near(start)].filter(Boolean),from),to:stationOptions(stations,[record.toPoint,record.points?.at(-1),after,...near(end)].filter(Boolean),to)};
}
export function metricCandidates(groups){
 return (groups||[]).flatMap(g=>{const a=g.serviceAttributesMetrics||{},rids=a.rids||a.matched_services||[];return Array.isArray(rids)?rids.filter(r=>typeof r==="string").map(rid=>({rid,toc:a.toc_code,start:railMinute(a.gbtt_ptd),end:railMinute(a.gbtt_pta)})):[]}).filter(c=>c.start!==null&&c.end!==null&&c.end>c.start);
}
export function detailCandidate(candidate,detail,from,to,day){
 const d=detail?.serviceAttributesDetails;if(!d||d.date_of_service!==day||d.rid!==candidate.rid||!Array.isArray(d.locations))return null;
 const i=d.locations.findIndex(l=>l.location===from),j=d.locations.findIndex((l,k)=>k>i&&l.location===to);
 if(i<0||j<0)return null;
 const a=d.locations[i],b=d.locations[j],start=railMinute(a.actual_td),end=railMinute(b.actual_ta);
 // Missing actual reports do not prove the service ran.
 if(start===null||end===null||end<=start)return null;
 return {...candidate,start,end,actual:true,locations:d.locations.slice(i,j+1)};
}
export function rankRailCandidates(candidates,{start,end,points=[],stations=[],from,to}){
 const byCode=new Map(stations.map(s=>[s.code,s]));
 return candidates.map(c=>{let routeMatches=0,routeChecks=0;
 for(const l of (c.locations||[]).slice(1,-1)){const s=byCode.get(l.location),m=railMinute(l.actual_ta)||railMinute(l.actual_td);if(!s||m===null)continue;const near=points.filter(p=>{const d=new Date(p.t);return coord(p)&&Math.abs(d.getHours()*60+d.getMinutes()-m)<=3});if(!near.length)continue;routeChecks++;if(near.some(p=>distanceMetres(s,p)<1800))routeMatches++;}
 const timeError=Math.abs(c.start-start)+Math.abs(c.end-end);
 const score=timeError+(routeChecks-routeMatches)*10-routeMatches*4+(c.actual?0:20);
 return {...c,score,timeError,routeMatches,routeChecks};
 }).sort((a,b)=>a.score-b.score||a.start-b.start);
}
