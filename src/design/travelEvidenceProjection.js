import {estimateJourneys,applyJourneyCorrections} from "./adventureModel.js";
import {zoneAt,zonedParts,travelZoneChanges} from "./travelTimeModel.js";
// Do not turn offset-free EXIF or journal text into an invented instant.
export function explicitInstant(v){
 if(typeof v==="number")return Number.isFinite(v)&&v>=0?v:null;
 if(typeof v!=="string"||!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(v))return null;
 const ms=Date.parse(v);return Number.isFinite(ms)?ms:null;
}
export const minuteOf=p=>Number(p.time.slice(0,2))*60+Number(p.time.slice(3));
export function projectInterval(axis,a,b){
 if(!axis||axis.fallback||a===null||b===null||!Number.isFinite(a)||!Number.isFinite(b)||a>=b||a>=axis.endMs||b<=axis.startMs)return null;
 const start=Math.max(a,axis.startMs),end=Math.min(b,axis.endMs);
 return {start:axis.elapsedAt(start),end:axis.elapsedAt(end),startMs:start,endMs:end,startStamp:axis.stampAt(axis.elapsedAt(start)),endStamp:axis.stampAt(axis.elapsedAt(end)),continuesFrom:a<start,continuesTo:b>end};
}
export function photoInstant(photo){
 const v=(photo.journalTimeSource?photo.date:"")||photo.captureDate||photo.takenAt||photo.dateTaken||(photo.sourceType==="daily-journal"?photo.date:"");
 return explicitInstant(v);
}
export function historicalPhotoDay(photo,rows,fallback){
 const ms=photoInstant(photo);
 if(ms===null||!rows.length)return fallback(photo);
 const earliest=Math.min(...travelZoneChanges(rows).map(r=>r.ms));
 if(ms<earliest)return fallback(photo);
 return zonedParts(ms,zoneAt(rows,ms)).day;
}
export function projectPhoto(photo,axis){
 const ms=photoInstant(photo);if(!axis||ms===null||ms<axis.startMs||ms>=axis.endMs)return photo;
 const elapsed=axis.elapsedAt(ms),stamp=axis.stampAt(elapsed);
 return {...photo,travelView:{elapsed,minute:minuteOf(stamp),stamp}};
}
export function exactSleepSegments(archive,latest,axis){
 if(!axis)return latest||[];
 const seen=new Map();
 for(const s of [...Object.values(archive||{}).flat(),...(latest||[])]){
  const a=explicitInstant(s?.start),b=explicitInstant(s?.end);
  if(a===null||b===null||b<=a||b<=axis.startMs-18*3600000||a>=axis.endMs+18*3600000)continue;
  seen.set([a,b,s.state].join(":"),s);
 }
 return [...seen.values()].sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
}
export function recordedLocationIntervals(axis,visits=[],journeys=[]){
 const seen=new Set(),out=[];
 for(const [kind,rows] of [["stay",visits],["journey",journeys]]){
  for(const row of rows){const p=projectInterval(axis,explicitInstant(row.startMs),explicitInstant(row.endMs));if(!p)continue;
   const id=[kind,row.placeId||row.mode||"",p.startMs,p.endMs].join(":");if(seen.has(id))continue;seen.add(id);
   out.push({...p,id,kind,title:row.label||row.name||(kind==="stay"?"Recorded visit":"Recorded journey"),mode:row.mode,placeId:row.placeId});
  }
 }
 return out.sort((a,b)=>a.start-b.start||a.end-b.end);
}

/** Read-only inference on actual travel day bounds. Existing reviews/edits stay untouched.
 * Booked flight windows are excluded rather than classified from sparse GPS as road travel.
 */
export function inferHistoricalJourneys({axis,day,points=[],recorded=[],regions=[],places=[],corrections=[]}){
 if(!axis||axis.fallback)return [];
 const exclusions=[...recorded,...axis.flights,...(axis.itinerary||[]).filter(c=>c.itinerary.type==="train")].map(({start,end})=>({start,end}));
 const candidates=estimateJourneys(day,points,exclusions,regions,places,axis);
 return applyJourneyCorrections(candidates,corrections).flatMap(row=>{
  const view=projectInterval(axis,row.startMs,row.endMs);
  return view?[{...row,...view,kind:"journey",title:row.name,inferred:true}]:[];
 });
}
