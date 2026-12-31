import {zonedParts,localFlightInstant} from "./travelTimeModel.js";
import {calendarDateKey} from "./calendarWeek.js";
export const GRAB_KEY="ft_grab_receipts_v1",GRAB_EVENT="ft-grab-receipts-changed";
const clean=(v,max=200)=>typeof v==="string"?v.trim().slice(0,max):"";
const time=(value,zone)=>{if(!value)return null;if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})?$/.test(value))throw Error("Use ISO date/time values with a time zone.");const ms=Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/.test(value)?value:localFlightInstant(value,zone));if(!Number.isFinite(ms))throw Error("Invalid receipt time.");return ms};
const point=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180?{lat:p.lat,lng:p.lng}:null;
export function normaliseGrabReceipt(r,now=Date.now()){
 if(!r||typeof r!=="object"||r.private||r.privacyVersion)throw Error("Invalid public Grab receipt.");
 const id=clean(r.bookingId,100),service=clean(r.service,80),zone=clean(r.zone,80);if(!id||!service||!zone)throw Error("Booking/transaction ID, service and time zone are required.");
 const mode=/grab\s*bike|motorbike|motorcycle|scooter|xe\s*om/i.test(service)?"scooter":/grab\s*car|grab\s*taxi|justgrab/i.test(service)?"car":/^grab$/i.test(service)?"unknown":null;
 if(!mode)throw Error("Only passenger ride receipts or unclassified Grab payments are supported (not food or delivery).");
 const status=clean(r.status||"unknown",30).toLowerCase();if(!["completed","unknown","cancelled","refunded"].includes(status))throw Error("Invalid ride status.");
 const startMs=time(r.start,zone),endMs=time(r.end,zone),paidMs=time(r.paidAt,zone);if([startMs,endMs,paidMs].every(v=>v===null))throw Error("Supply at least one recorded timestamp.");if([startMs,endMs,paidMs].some(v=>v!==null&&v>now))throw Error("Receipt timestamps cannot be in the future.");if(startMs!==null&&endMs!==null&&(endMs<=startMs||endMs-startMs>24*3600000))throw Error("Invalid ride duration.");
 const day=zonedParts(startMs??endMs??paidMs,zone).day;const amount=r.amount===undefined||r.amount===null?null:Number(r.amount),currency=clean(r.currency,3).toUpperCase();if(amount!==null&&(!Number.isFinite(amount)||amount<0||!/^([A-Z]{3})$/.test(currency)))throw Error("Use a non-negative amount and three-letter currency.");
 return {id:"grab:"+id,bookingId:id,service,mode,status,zone,day,startMs,endMs,paidMs,amount,currency:amount===null?"":currency,from:clean(r.from),to:clean(r.to),fromPoint:point(r.fromPoint),toPoint:point(r.toPoint),distance:Number.isFinite(r.distanceMetres)&&r.distanceMetres>=0?r.distanceMetres:null};
}
export function parseGrabReceipts(text,now=Date.now()){const data=JSON.parse(text),rows=Array.isArray(data)?data:data.records;if(!Array.isArray(rows)||!rows.length||rows.length>200)throw Error("Supply 1–200 receipt records.");const out=rows.map(r=>normaliseGrabReceipt(r,now));if(new Set(out.map(r=>r.id)).size!==out.length)throw Error("Duplicate booking IDs in this import.");return out}
export function planGrabImport(existing,incoming){return incoming.map(row=>{const old=existing.find(r=>r.id===row.id);return {row,status:!old?"new":JSON.stringify(old)===JSON.stringify(row)?"duplicate":"conflict"}})}
export function readGrabReceipts(storage=localStorage){try{const r=JSON.parse(storage.getItem(GRAB_KEY)||"[]");return Array.isArray(r)?r:[]}catch{return []}}
export function writeGrabReceipts(rows,storage=localStorage){storage.setItem(GRAB_KEY,JSON.stringify(rows));window.dispatchEvent(new Event(GRAB_EVENT))}
export function grabJourneysForDay(rows,day){
 return rows.filter(r=>r.status==="completed"&&["car","scooter"].includes(r.mode)&&Number.isFinite(r.startMs)&&Number.isFinite(r.endMs)&&r.endMs>r.startMs).flatMap(r=>{
 const a=zonedParts(r.startMs,r.zone),b=zonedParts(r.endMs,r.zone);if(day<a.day||day>b.day)return [];
 const minute=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5));const start=day===a.day?minute(a.time):0,end=day===b.day?minute(b.time):1440;if(end<=start)return [];
 return [{id:r.id+":"+day,day,start,end,startMs:r.startMs,endMs:r.endMs,journey:true,mode:r.mode,name:r.mode==="scooter"?"Scooter / motorbike":"Car",source:"grab-receipt",evidence:"Completed Grab receipt",provider:"Grab",bookingId:r.bookingId,from:day===a.day?r.from:"",to:day===b.day?r.to:"",fromPoint:day===a.day?r.fromPoint:null,toPoint:day===b.day?r.toPoint:null,amount:day===a.day?r.amount:null,currency:r.currency,distance:day===a.day&&day===b.day?r.distance:null}];
 });
}
export function grabReceiptsForDay(rows,day){return rows.filter(r=>r.day===day||Number.isFinite(r.paidMs)&&zonedParts(r.paidMs,r.zone).day===day)}
