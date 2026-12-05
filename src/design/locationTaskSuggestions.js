import {detectedVisits,visitKey} from "./locationHistory.js";
import {weekTime} from "./calendarWeek.js";

export const LOCATION_REVIEW_KEY="ft_location_suggestion_reviews_v1";
export function locationSuggestions({visits=[],places=[],templates=[],tasks=[],reviews=[],day,now=Date.now()}){
 const seen=new Set(reviews.map(x=>x.id));
 const out=[];
 for(const visit of detectedVisits(visits.filter(v=>v.day===day),places)){
  const place=places.find(p=>p.id===visit.placeId&&p.status==="recognised");
  if(!place||!Number.isFinite(visit.start)||!Number.isFinite(visit.end)||visit.end-visit.start<5)continue;
  const endMs=Number.isFinite(visit.endMs)?visit.endMs:new Date(day+"T"+weekTime(visit.end)+":00").getTime();
  if(endMs>now)continue;
  for(const template of templates.filter(t=>t.kind==="task"&&t.detection?.placeId===place.id)){
   const id=["location",template.id,place.id,day,visit.start,visit.end].join(":");
   if(seen.has(id)||tasks.some(t=>t.activityEvidence?.some(e=>e.id===id)))continue;
   out.push({id,template,place,day,start:visit.start,end:visit.end,visit,confidence:"Place match",evidence:[{id,source:"visit",sourceId:visit.visitId||visitKey(visit),label:place.name}]});
  }
 }
 return out.sort((a,b)=>a.start-b.start);
}
export function readLocationReviews(storage){try{const v=JSON.parse(storage.getItem(LOCATION_REVIEW_KEY));return Array.isArray(v)?v:[]}catch{return []}}
export function saveLocationReview(storage,id,decision){const previous=readLocationReviews(storage);if(previous.some(x=>x.id===id))return previous;const next=[...previous,{id,decision,reviewedAt:new Date().toISOString()}];storage.setItem(LOCATION_REVIEW_KEY,JSON.stringify(next));return next}
