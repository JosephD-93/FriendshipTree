import {originalPhotoInstant,photoGps} from "./photoExif.js";
import {photoDay,photoMinute,localStamp} from "./calendarPhotoModel.js";
import {distanceMetres,matchPlace} from "./locationHistory.js";
// Only independent, explicitly enabled original metadata. Journal estimates and
// receipt timestamps cannot corroborate themselves or establish a whole visit.
export function photoLocationAnchors(day,photos,places){
 const result=[];
 for(const photo of photos||[]){if(photo.photoLocationEvidence!=="yes")continue;const instant=originalPhotoInstant(photo),gps=photoGps(photo);if(!instant||!gps||localStamp(instant).slice(0,10)!==day||photoDay(photo)!==day||Math.abs(photoMinute(photo)-(instant.getHours()*60+instant.getMinutes()))>1)continue;
 const place=matchPlace({...gps,accuracy:25},places);if(place)result.push({id:photo.key,t:+instant,minute:instant.getHours()*60+instant.getMinutes(),place,...gps});}
 return result.filter(p=>!result.some(q=>q.minute===p.minute&&q.place.id!==p.place.id));
}
export function applyPhotoLocationEvidence({day,photos,places,points,stays,journeys,blocked,limit}){
 let rows=stays.slice();const overlaps=(a,b)=>a.start<b.end&&b.start<a.end;
 for(const p of photoLocationAnchors(day,photos,places)){
  const instant={start:p.minute,end:p.minute+1};if(p.minute>=limit||blocked(instant)||journeys.some(j=>overlaps(j,instant)))continue;
  if(points.some(q=>Number.isFinite(q.t)&&Math.abs(q.t-p.t)<=120000&&q.accuracy>0&&q.accuracy<=45&&distanceMetres(q,p)>Math.max(100,q.accuracy+50)))continue;
  const current=rows.filter(s=>overlaps(s,instant));if(current.length>1||current.some(s=>s.manualEdit||s.manualReview||s.corrected||s.ambiguous||s.source==="google-maps-timeline"))continue;
  const stay=current[0];if(stay){if(stay.placeId===p.place.id)rows=rows.map(s=>s===stay?{...s,photoEvidence:true,recognitionReason:s.recognitionReason||"Original photo GPS supports this location"}:s);else if(stay.status!=="recognised"&&Number.isFinite(stay.lat)&&Number.isFinite(stay.lng)&&matchPlace({...stay,reviewOnly:false},places)?.id===p.place.id)rows=rows.map(s=>s===stay?{...s,placeId:p.place.id,name:p.place.name,title:p.place.name,status:"recognised",reviewOnly:false,bestEstimate:true,photoEvidence:true,recognitionReason:"Original photo GPS agrees with recorded stop coordinates"}:s);continue;}
  rows.push({id:day+":photo:"+p.id,day,...instant,placeId:p.place.id,name:p.place.name,title:p.place.name,status:"recognised",lat:p.lat,lng:p.lng,bestEstimate:true,modelInferred:true,finished:true,photoEvidence:true,recognitionReason:"Original photo GPS at capture time; duration unknown",logged:[],suggestions:[],overlapping:[],fragments:[]});
 }
 return rows.sort((a,b)=>a.start-b.start||a.end-b.end);
}
