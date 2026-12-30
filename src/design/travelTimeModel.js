import {markSyncHint} from "../services/syncMutationJournal.js";
import {markBackupMutation} from "../services/backupMutationJournal.js";
// Travel instants never depend on the device timezone. Legacy day/minute records are untouched.
export const TRAVEL_KEY="ft_travel_records_v1";
export const TRAVEL_EVENT="ft-travel-records";
const MIN=60000, HOUR=60*MIN;
const stops=[[-720,"#e53935"],[-480,"#f28b30"],[-240,"#e8ce39"],[0,"#45bd65"],[180,"#32b9aa"],[480,"#448ce5"],[660,"#5e5bd7"],[840,"#ae56d6"]];
export function zoneColour(minutes){
 if(!Number.isFinite(minutes))return null;
 const n=Math.max(-720,Math.min(840,minutes)),i=stops.findIndex(([v])=>v>=n);
 if(i<=0)return stops[0][1]; const [a,ac]=stops[i-1],[b,bc]=stops[i];const t=(n-a)/(b-a);
 return "#"+[1,3,5].map(k=>Math.round(parseInt(ac.slice(k,k+2),16)*(1-t)+parseInt(bc.slice(k,k+2),16)*t).toString(16).padStart(2,"0")).join("");
}
const formatters=new Map();
export function zonedParts(ms,zone){
 let formatter=formatters.get(zone);
 if(!formatter){formatter=new Intl.DateTimeFormat("en-GB",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});if(formatters.size>=64)formatters.delete(formatters.keys().next().value);formatters.set(zone,formatter);}
 const parts=Object.fromEntries(formatter.formatToParts(ms).map(p=>[p.type,p.value]));
 const day=parts.year+"-"+parts.month+"-"+parts.day,time=parts.hour+":"+parts.minute;
 const offset=(Date.parse(day+"T"+time+":"+parts.second+"Z")-Math.floor(ms/1000)*1000)/MIN;
 return {day,time,offset,colour:zoneColour(offset),zone};
}
export function offsetLabel(n){return "UTC"+(n===0?"+0":(n<0?"−":"+")+Math.floor(Math.abs(n)/60)+(Math.abs(n)%60?":"+String(Math.abs(n)%60).padStart(2,"0"):""))}
const clean=(x,max=120)=>typeof x==="string"?x.trim().slice(0,max):"";
function instant(value,zone){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)||!clean(zone)||!Number.isFinite(Date.parse(value)))throw Error("Use an ISO date/time with a UTC offset and an IANA timezone.");
 const ms=Date.parse(value),p=zonedParts(ms,zone),expected=value.slice(0,16);
 // Reject impossible civil dates and mismatched local offsets, including DST gaps.
 if(p.day+"T"+p.time!==expected)throw Error("Local time and timezone do not agree: "+value+" ("+zone+")");
 return ms;
}
// Compact deterministic identifier; independent of mutable descriptions.
export function importIdentity(value){
 let h=14695981039346656037n;for(const c of String(value)){h^=BigInt(c.codePointAt(0));h=BigInt.asUintN(64,h*1099511628211n);}
 return h.toString(16).padStart(16,"0");
}
export function activityLocation(raw){
 const text=typeof raw.location==="string"?raw.location.trim():"",provided=raw.locationUrl||raw.locationLink||raw.url||"",match=text.match(/https?:\/\/[^\s<>]+/i),link=typeof provided==="string"&&provided.trim()?provided.trim():match?.[0]||"";
 let locationUrl="";if(link){try{const u=new URL(link);if(["http:","https:"].includes(u.protocol)&&!u.username&&!u.password&&link.length<=2048)locationUrl=link}catch{}}
 const location=clean(locationUrl&&match?.[0]===locationUrl?text.replace(match[0],"").replace(/\s*[-–—:,(]+\s*$/,"").trim():text,200);
 return {location,...(locationUrl?{locationUrl}:{})};
}
export function normaliseRecord(raw){
 if(!raw||typeof raw!=="object")throw Error("Invalid import record.");
 if(raw.type==="timezone"){
  const zone=clean(raw.zone),at=clean(raw.at,40),atMs=instant(at,zone);
  return {type:"timezone",id:"timezone:"+atMs,zone,at,atMs};
 }
 if(["hotel","train","activity"].includes(raw.type)){
  const type=raw.type,title=clean(raw.title),start=clean(raw.start,40),end=clean(raw.end,40),startZone=clean(raw.startZone||raw.zone),endZone=clean(raw.endZone||raw.zone||startZone);
  if(!title)throw Error("A title is required for "+type+".");
  const startMs=instant(start,startZone),endMs=instant(end,endZone);
  if(endMs<=startMs||endMs-startMs>(type==="hotel"?90*24:72)*HOUR)throw Error("Invalid "+type+" duration.");
  const origin=clean(raw.origin),destination=clean(raw.destination),location=clean(raw.location,200);
  if(type==="train"&&(!origin||!destination))throw Error("Train origin and destination are required.");
  if(type!=="train"&&startZone!==endZone)throw Error("Only trains may have different endpoint time zones.");
  // Stable identity derives from the booking's original start and name, never from private references.
  const originalStart=type==="activity"&&raw.originalStart?clean(raw.originalStart,40):start,originalMs=instant(originalStart,startZone);
  return {type,id:type+":"+originalMs+":"+importIdentity(title.toLowerCase()),title,start,end,startZone,endZone,startMs,endMs,origin,destination,...(type==="activity"?activityLocation(raw):{location}),notes:clean(raw.notes,type==="activity"?4000:300),...(type==="activity"&&originalStart!==start?{originalStart}:{} )};
 }
 if(raw.type!=="flight")throw Error("Unsupported record type: "+String(raw.type));
 const number=clean(raw.number,20).toUpperCase().replace(/\s/g,""),origin=clean(raw.origin),destination=clean(raw.destination),departure=clean(raw.departure,40),arrival=clean(raw.arrival,40),departureZone=clean(raw.departureZone),arrivalZone=clean(raw.arrivalZone);
 if(!number||!origin||!destination)throw Error("Flight number, origin and destination are required.");
 const scheduledStart=instant(departure,departureZone),scheduledEnd=instant(arrival,arrivalZone);
 if(scheduledEnd<=scheduledStart||scheduledEnd-scheduledStart>48*HOUR)throw Error("Scheduled flight duration must be positive and no more than 48 hours.");
 const actualDeparture=clean(raw.actualDeparture,40),actualArrival=clean(raw.actualArrival,40);
 const startMs=actualDeparture?instant(actualDeparture,departureZone):scheduledStart;
 // Until arrival is recorded, a departure delay shifts the projected arrival by the same amount.
 const endMs=actualArrival?instant(actualArrival,arrivalZone):scheduledEnd+(startMs-scheduledStart);
 if(endMs<=startMs||endMs-startMs>48*HOUR)throw Error("Updated flight duration must be positive and no more than 48 hours.");
 return {type:"flight",id:"flight:"+number+":"+scheduledStart,number,origin,destination,departure,arrival,departureZone,arrivalZone,startMs,endMs,terminal:clean(raw.terminal,40),seat:clean(raw.seat,20),notes:clean(raw.notes,300),...(actualDeparture?{actualDeparture}:{}),...(actualArrival?{actualArrival}:{}),...((actualDeparture||actualArrival)&&clean(raw.actualSource,200)?{actualSource:clean(raw.actualSource,200)}:{})};
}
export function parseTravelImport(text){
 if(typeof text!=="string"||text.length>250000)throw Error("Import is too large.");
 const doc=JSON.parse(text);
 if(doc?.format!=="friendshiptree-import"||![1,2].includes(doc.version)||!Array.isArray(doc.records)||!doc.records.length||doc.records.length>200)throw Error("Expected a FriendshipTree import v1 or v2 with 1–200 records.");
 const rows=doc.records.map(normaliseRecord),ids=new Set();
 for(const row of rows){if(ids.has(row.id))throw Error("Duplicate record in file: "+row.id);ids.add(row.id)}
 return rows;
}
export function flightDiscrepancies(row,now=Date.now()){
 const dep=row.actualDeparture?Math.round((Date.parse(row.actualDeparture)-Date.parse(row.departure))/MIN):null;
 const arr=row.actualArrival?Math.round((Date.parse(row.actualArrival)-Date.parse(row.arrival))/MIN):null;
 return {departureMinutes:dep,arrivalMinutes:arr,departureUnconfirmed:dep===null&&now>Date.parse(row.departure)+15*MIN,arrivalUnconfirmed:arr===null&&now>row.endMs+15*MIN};
}
export function planTravelImport(existing,incoming){
 const byId=new Map(existing.map(r=>[r.id,r]));
 return incoming.map(row=>{
  const current=byId.get(row.id);
  if(!current)return {row,status:"new"};
  if(JSON.stringify(current)===JSON.stringify(row))return {row,status:"duplicate"};
  // Only sourced actual times may update a matching original booking. Preserve local notes,
  // seat, terminal and previously verified actual times not supplied in the new report.
  if(row.type==="flight"&&current.type==="flight"&&row.actualSource&&
    ["number","origin","destination","departure","arrival","departureZone","arrivalZone"].every(k=>current[k]===row[k])&&
    (!row.actualDeparture||!current.actualDeparture||Date.parse(row.actualDeparture)===Date.parse(current.actualDeparture))&&
    (!row.actualArrival||!current.actualArrival||Date.parse(row.actualArrival)===Date.parse(current.actualArrival))){
    try{
      const updated=normaliseRecord({...current,actualDeparture:row.actualDeparture||current.actualDeparture,actualArrival:row.actualArrival||current.actualArrival,actualSource:row.actualSource});
      // Exact matching actual instants count as already applied, regardless of local metadata/source.
      if((!row.actualDeparture||Date.parse(current.actualDeparture)===Date.parse(row.actualDeparture))&&(!row.actualArrival||Date.parse(current.actualArrival)===Date.parse(row.actualArrival))&&(row.actualDeparture||row.actualArrival))return {row,status:"duplicate"};
      if((row.actualDeparture||row.actualArrival)&&JSON.stringify(updated)!==JSON.stringify(current))return {row,status:"update",previous:current,updated};
    }catch{}
  }
  return {row,status:"conflict"};
 });
}
export function readTravelRecords(storage=localStorage){
 const value=storage.getItem(TRAVEL_KEY);if(value===null)return [];
 const raw=JSON.parse(value);if(!Array.isArray(raw))throw Error("Invalid stored travel records.");
 return raw.map(normaliseRecord);
}
export function validateTravelRecords(rows){
 if(!Array.isArray(rows)||rows.length>50000)throw Error("Invalid travel record collection");
 const checked=rows.map(normaliseRecord);if(new Set(checked.map(r=>r.id)).size!==checked.length)throw Error("Duplicate travel record IDs");return checked;
}
export function saveTravelRecords(rows,storage=localStorage,{fromSync=false}={}){
 const checked=validateTravelRecords(rows),before=storage.getItem(TRAVEL_KEY),after=JSON.stringify(checked);
 storage.setItem(TRAVEL_KEY,after);markBackupMutation(TRAVEL_KEY,before,after,storage);if(!fromSync)markSyncHint(TRAVEL_KEY,before,after,storage);
 if(typeof window!=="undefined")window.dispatchEvent(new Event(TRAVEL_EVENT));
}
export const durationMinutes=r=>(r.endMs-r.startMs)/MIN;
export function flightMarks(r){
 const marks=[];
 for(let t=r.startMs;t<r.endMs;t+=HOUR)marks.push({elapsed:(t-r.startMs)/MIN,...zonedParts(t,r.departureZone)});
 marks.push({elapsed:durationMinutes(r),...zonedParts(r.endMs,r.arrivalZone)});
 return marks;
}
export const isItinerary=r=>["hotel","train","activity"].includes(r?.type);
export function travelForDay(rows,day){
 return rows.filter(r=>{if(r.type==="timezone")return zonedParts(r.atMs,r.zone).day===day;
 const a=zonedParts(r.startMs,r.departureZone||r.startZone).day,b=zonedParts(r.endMs,r.arrivalZone||r.endZone).day;
 return (day>=a&&day<=b)||day===a||day===b;});
}
export function travelZoneChanges(rows){
 return rows.flatMap(r=>r.type==="timezone"?[{ms:r.atMs,zone:r.zone}]:r.type==="flight"?[{ms:r.startMs,zone:r.departureZone},{ms:r.endMs,zone:r.arrivalZone}]:r.type==="train"&&r.startZone!==r.endZone?[{ms:r.startMs,zone:r.startZone},{ms:r.endMs,zone:r.endZone}]:[]).sort((a,b)=>a.ms-b.ms);
}
export function itineraryDayCards(rows,day,startMs,endMs,minuteAt){
 return rows.filter(r=>isItinerary(r)&&r.startMs<endMs&&r.endMs>startMs).flatMap(r=>{
  const a=Math.max(startMs,r.startMs),b=Math.min(endMs,r.endMs),start=minuteAt(a),end=minuteAt(b);
  if(end<=start)return [];
  return [{id:r.id+":"+day,kind:"itinerary",itinerary:r,start,end,elapsed:(b-a)/MIN,continuesFrom:r.startMs<a,continuesTo:r.endMs>b,title:r.title,detail:r.type==="train"?r.origin+" → "+r.destination:r.location}];
 });
}
export function zoneAt(rows,ms,home="Europe/London"){
 const changes=travelZoneChanges(rows).filter(r=>r.ms<=ms);
 return changes.at(-1)?.zone||home;
}

/** First instant of a civil day in the named reference zone, independent of device settings. */
export function travelDayBoundary(day,zone){
 const target=Date.parse(day+"T00:00:00Z");
 if(!Number.isFinite(target))throw Error("Invalid calendar day.");
 let lo=target-36*HOUR,hi=target+36*HOUR;
 while(hi-lo>1000){const mid=Math.floor((lo+hi)/2000)*1000;if(zonedParts(mid,zone).day<day)lo=mid;else hi=mid;}
 return hi;
}
export function travelGridDay(rows,day,zone){
 const startMs=travelDayBoundary(day,zone),next=new Date(Date.parse(day+"T00:00:00Z")+24*HOUR).toISOString().slice(0,10),endMs=travelDayBoundary(next,zone);
 const minuteAt=ms=>{if(ms===endMs)return 1440;const p=zonedParts(ms,zone);return Number(p.time.slice(0,2))*60+Number(p.time.slice(3))+((ms%MIN+MIN)%MIN)/MIN};
 const flights=rows.filter(r=>r.type==="flight"&&r.startMs<endMs&&r.endMs>startMs).flatMap(r=>{
  const a=Math.max(startMs,r.startMs),b=Math.min(endMs,r.endMs),start=minuteAt(a),end=minuteAt(b);
  if(end<=start)return [];
  return [{id:r.id+":"+day,kind:"flight",flight:r,start,end,elapsed:(b-a)/MIN,continuesFrom:r.startMs<a,continuesTo:r.endMs>b,title:r.origin+" → "+r.destination,detail:r.number}];
 });
 const changes=travelZoneChanges(rows).filter(c=>c.ms>=startMs&&c.ms<endMs&&zoneAt(rows,c.ms-1,zone)!==c.zone);
 const itinerary=itineraryDayCards(rows,day,startMs,endMs,minuteAt);
 const active=flights.length>0||itinerary.length>0||changes.length>0;
 // The existing grid uses device civil minutes, not a travel-aware variable-length day.
 // Only expose additional clock labels, never reinterpret old minute-only records.
 const stampAt=minute=>{const ms=startMs+minute*MIN;return zonedParts(ms,zoneAt(rows,ms,zone))};
 return {flights,itinerary,changes:changes.map(c=>({...c,minute:minuteAt(c.ms),stamp:zonedParts(c.ms,c.zone)})),active,zone,stampAt,regular:endMs-startMs===24*HOUR};
}

export function observedZoneRecord(zone,ms=Date.now()){
 const p=zonedParts(ms,zone),n=p.offset,offset=(n<0?"-":"+")+String(Math.floor(Math.abs(n)/60)).padStart(2,"0")+":"+String(Math.abs(n)%60).padStart(2,"0");
 return normaliseRecord({type:"timezone",zone,at:p.day+"T"+p.time+offset});
}

export function flightStatus(row){return row.actualDeparture&&row.actualArrival?"Actual":row.actualArrival?"Arrival recorded":row.actualDeparture?"Departure recorded · estimated arrival":"Scheduled"}
export function localFlightInstant(value,zone){
 const v=String(value||"").trim();if(!v)return "";
 if(/(?:Z|[+-]\d{2}:\d{2})$/.test(v)){instant(v,zone);return v;}
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v))throw Error("Enter a valid local date and time.");
 const nominal=Date.parse(v+"Z");if(!Number.isFinite(nominal))throw Error("Invalid local time.");
 const offsets=new Set([-36,-12,0,12,36].map(h=>zonedParts(nominal+h*HOUR,zone).offset));
 const matches=[...offsets].filter(n=>{const p=zonedParts(nominal-n*MIN,zone);return p.day+"T"+p.time===v;});
 if(matches.length!==1)throw Error(matches.length?"This local time occurs twice. Enter the time including its UTC offset (e.g. +01:00).":"This local time does not exist in that timezone.");
 const n=matches[0],offset=(n<0?"-":"+")+String(Math.floor(Math.abs(n)/60)).padStart(2,"0")+":"+String(Math.abs(n)%60).padStart(2,"0");
 return v+offset;
}
export function updateFlightTimes(rows,expected,actualDeparture,actualArrival){
 const current=rows.find(r=>r.id===expected.id);
 if(!current||JSON.stringify(current)!==JSON.stringify(expected))throw Error("Flight changed on another device. Reopen the details and try again.");
 if(current.type!=="flight")throw Error("Not a flight.");
 const updated=normaliseRecord({...current,actualDeparture:localFlightInstant(actualDeparture,current.departureZone),actualArrival:localFlightInstant(actualArrival,current.arrivalZone),actualSource:"Manually confirmed"});
 return rows.map(r=>r.id===updated.id?updated:r);
}

// Preserve the imported identity and reject stale edits rather than overwriting another update.
export function updatePlannedActivity(rows,expected,changes){const current=rows.find(r=>r.id===expected.id);if(!current||JSON.stringify(current)!==JSON.stringify(expected)||current.type!=="activity")throw Error("Activity changed. Reopen details.");const updated=normaliseRecord({...current,...changes,type:"activity",title:current.title,startZone:current.startZone,endZone:current.endZone,originalStart:current.originalStart||current.start});return rows.map(r=>r.id===current.id?updated:r);}
