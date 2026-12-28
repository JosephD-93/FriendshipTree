import {airportForLabel} from "./weatherAirports.js";
const MIN=60000,rad=x=>x*Math.PI/180;
function km(a,b){const d=rad(b.lat-a.lat),l=rad(b.lng-a.lng),h=Math.sin(d/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(l/2)**2;return 6371*2*Math.asin(Math.min(1,Math.sqrt(h)))}
// GPS is only a reason to review, never an actual departure/arrival timestamp.
// Require two reasonably accurate observations at least five minutes apart.
export function flightLocationEvidence(row,points=[],airports,now=Date.now()){
 if(row?.type!=="flight")return [];
 const start=Date.parse(row.departure),end=Date.parse(row.arrival),out=[];
 const nearby=(airport,a,b)=>{
  if(!airport||b<=a)return [];
  const candidates=points.filter(p=>Number.isFinite(p.t)&&p.t>=a&&p.t<=b&&p.t<=now&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Number.isFinite(p.accuracy)&&p.accuracy>=0&&p.accuracy<=100&&km(p,airport)<=6).sort((a,b)=>a.t-b.t);
  return candidates.length>1&&candidates.at(-1).t-candidates[0].t>=5*MIN?[candidates[0],candidates.at(-1)]:[];
 };
 if(!row.actualDeparture){
  const p=nearby(airportForLabel(row.origin,airports),start+15*MIN,Math.min(start+120*MIN,end-5*MIN));
  if(p.length)out.push({kind:"departure",first:p[0].t,last:p[1].t,zone:row.departureZone,message:"Location samples near departure airport after the booked departure. Check whether the flight left later."});
 }
 if(!row.actualArrival){
  const p=nearby(airportForLabel(row.destination,airports),Math.max(start+5*MIN,end-120*MIN),end-15*MIN);
  if(p.length)out.push({kind:"arrival",first:p[0].t,last:p[1].t,zone:row.arrivalZone,message:"Location samples near destination airport before the booked arrival. Check whether the flight arrived early."});
 }
 return out;
}
