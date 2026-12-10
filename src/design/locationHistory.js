import {calendarDateKey} from "./calendarWeek.js";
import {boundaryAwareIds,chooseBoundaryPlace} from "./locationBoundaries.js";
export const VISITS_KEY="ft_activity_visits_v1",PLACES_KEY="ft_recognised_places_v1",LOCATION_EVENT="ft-location-history-changed";
export function parseCoords(value){if(typeof value!=="string")return null;const m=value.match(/^\s*(-?\d+(?:\.\d+)?)\s*°?\s*,\s*(-?\d+(?:\.\d+)?)\s*°?\s*$/);if(!m)return null;const lat=Number(m[1]),lng=Number(m[2]);return Math.abs(lat)<=90&&Math.abs(lng)<=180?{lat,lng}:null;}
export function distanceMetres(a,b){if(!a||!b||![a.lat,a.lng,b.lat,b.lng].every(Number.isFinite))return Infinity;const rad=Math.PI/180,dlat=(b.lat-a.lat)*rad,dlng=(b.lng-a.lng)*rad,h=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlng/2)**2;return 6371000*2*Math.asin(Math.sqrt(Math.min(1,h)));}
export function visitKey(v){return [v.placeId,v.day,v.start,v.end].join(":");}
export function mergeImports(old,next){const result=new Map(old.map(v=>[visitKey(v),v]));for(const v of next){const key=visitKey(v),previous=result.get(key);result.set(key,previous?.source==="device-location"&&v.source!=="device-location"?{...v,...previous}:v);}return [...result.values()].sort((a,b)=>b.day.localeCompare(a.day)||b.start-a.start);}
export function importVisits(raw){const entries=Array.isArray(raw)?raw:raw?.semanticSegments||raw?.timelineObjects;if(!Array.isArray(entries))throw Error("Unsupported Timeline JSON.");const result=[];for(const x of entries){const v=x?.visit||x?.placeVisit;if(!v)continue;const p=v.topCandidate||v.location||v,id=p.placeId||v.placeId;if(!id)continue;const a=new Date(x.startTime||v.duration?.startTimestamp),b=new Date(x.endTime||v.duration?.endTimestamp);if(!Number.isFinite(+a)||!Number.isFinite(+b)||b<=a||b-a>366*86400000)continue;const loc=p.placeLocation?.latLng||p.placeLocation||"",coords=parseCoords(loc)||(Number.isFinite(p.latitudeE7)&&Number.isFinite(p.longitudeE7)?{lat:p.latitudeE7/1e7,lng:p.longitudeE7/1e7}:null);const visitId=String(id)+":"+a.toISOString()+":"+b.toISOString();let cursor=new Date(a);while(cursor<b){const next=new Date(cursor);next.setHours(24,0,0,0);const end=new Date(Math.min(+next,+b)),startMinute=cursor.getHours()*60+cursor.getMinutes(),endMinute=+end===+next?1440:end.getHours()*60+end.getMinutes();if(endMinute>startMinute)result.push({day:calendarDateKey(cursor),start:startMinute,end:endMinute,startMs:+cursor,endMs:+end,visitId,placeId:String(id),label:p.name||p.address||(typeof loc==="string"&&loc?loc:String(id)),...(coords||{}),hierarchy:Number(v.hierarchyLevel)||0,confidence:Number(p.probability??v.probability??0)});cursor=end;}}
return mergeImports([],result);}
export function readArray(storage,key){try{const x=JSON.parse(storage.getItem(key));return Array.isArray(x)?x:[]}catch{return []}}
export function getPlaces(storage){return readArray(storage,PLACES_KEY);}
export function writeLocations(key,items){localStorage.setItem(key,JSON.stringify(items));window.dispatchEvent(new Event(LOCATION_EVENT));}
export function placeIndex(visits,places=[]){const map=new Map();for(const v of visits){let p=map.get(v.placeId);if(!p){p={id:v.placeId,name:v.label||v.placeId,status:"unknown",radius:75,aliases:[v.placeId],records:[]};map.set(v.placeId,p)}const c=Number.isFinite(v.lat)&&Number.isFinite(v.lng)?v:parseCoords(v.label);if(c&&!Number.isFinite(p.lat)){p.lat=c.lat;p.lng=c.lng;}p.records.push(v);}
const aliases=new Set(places.flatMap(p=>(p.aliases||[p.id]).filter(x=>x!==p.id)));for(const p of places)map.set(p.id,{...map.get(p.id),...p,aliases:p.aliases||[p.id]});return [...map.values()].filter(p=>!aliases.has(p.id));}
export function matchPlace(visit,places){const active=places.filter(p=>p.status==="recognised"),hidden=places.filter(p=>p.status==="hidden");if(hidden.some(p=>p.id===visit.placeId||(p.aliases||[]).includes(visit.placeId)))return null;const exact=active.filter(p=>p.id===visit.placeId||(p.aliases||[]).includes(visit.placeId));if(exact.length===1)return exact[0];if(exact.length>1)return null;if(visit.reviewOnly)return null;const coords=Number.isFinite(visit.lat)?visit:parseCoords(visit.label);const aware=boundaryAwareIds(active);if(aware.size){const candidate=chooseBoundaryPlace(coords,active,0);if(candidate&&aware.has(candidate.id))return chooseBoundaryPlace(coords,active,Math.max(0,visit.meanAccuracy??visit.accuracy??35));return candidate;}const nearby=active.filter(p=>distanceMetres(coords,p)<=Number(p.radius||75));return nearby.length===1?nearby[0]:null;}
export function recordsForPlace(place,visits,places){if(!place)return [];if(place.status!=="recognised")return visits.filter(v=>place.id===v.placeId||(place.aliases||[]).includes(v.placeId));return visits.filter(v=>matchPlace(v,places)?.id===place.id);}
export function unionVisits(records){const sorted=[...records].sort((a,b)=>a.day.localeCompare(b.day)||a.start-b.start||a.end-b.end),out=[];for(const v of sorted){const last=out.at(-1);if(last&&last.day===v.day&&v.start<=last.end){last.end=Math.max(last.end,v.end);last.fragments=[...last.fragments,...visitFragments(v)];last.ids=[...new Set([...last.ids,v.visitId||visitKey(v)])];last.endMs=Math.max(last.endMs||0,v.endMs||0)||undefined;last.startMs=Math.min(last.startMs||Infinity,v.startMs||Infinity);if(!Number.isFinite(last.startMs))delete last.startMs;}else out.push({...v,fragments:visitFragments(v),ids:[v.visitId||visitKey(v)]});}return out;}
export function placeStats(records){const intervals=unionVisits(records);let count=0,last=null;for(const v of intervals){const previousDay=last&&new Date(last.day+"T12:00:00");if(previousDay)previousDay.setDate(previousDay.getDate()+1);if(!last||!(last.day===v.day&&last.end>=v.start||last.end===1440&&v.start===0&&calendarDateKey(previousDay)===v.day))count++;last=v;}const minutes=intervals.reduce((n,v)=>n+(Number.isFinite(v.startMs)&&Number.isFinite(v.endMs)?(v.endMs-v.startMs)/60000:v.end-v.start),0);return {count,minutes,average:count?minutes/count:0,latest:intervals.at(-1)?.day||"",intervals};}
// Resolve recorded coordinates even when a device visit only carries its saved ID.
export function visitCoordinates(v,places=[]){
 const p=places.find(p=>p.id===v.placeId||(p.aliases||[]).includes(v.placeId));
 return [v,parseCoords(v.label),parseCoords(v.placeId),p,parseCoords(p?.name)].find(c=>c&&Number.isFinite(c.lat)&&Number.isFinite(c.lng)&&Math.abs(c.lat)<=90&&Math.abs(c.lng)<=180)||null;
}
export function readableLocationName(label){
 const s=String(label||"").trim();
 return s&&!parseCoords(s)&&!/^[+-]?\d+(?:\.\d+)?(?:\s*°)?$/.test(s)&&!/^(?:geo:|ChIJ|0x[\da-f]+:)/i.test(s)?s:"";
}
export function normaliseLocationVisits(visits,places=[],includeHidden=false){
 const clusters=[],out=[];
 for(const v of [...visits].sort((a,b)=>a.day.localeCompare(b.day)||a.start-b.start||a.end-b.end||String(a.placeId).localeCompare(String(b.placeId)))){
  const hidden=places.some(p=>p.status==="hidden"&&(p.id===v.placeId||(p.aliases||[]).includes(v.placeId)));
  if(hidden){if(includeHidden)out.push({...v,hidden:true});continue}
  const coords=visitCoordinates(v,places),p=matchPlace({...v,...(coords?{lat:coords.lat,lng:coords.lng}:{})},places);
  const located={...v,...(coords?{lat:coords.lat,lng:coords.lng}:{}),fragments:visitFragments(v)};
  if(p){out.push({...located,placeId:p.id,label:String(p.name||"").trim()||"Unnamed location"});continue}
  // Unknown IDs are often GPS jitter rather than different places. Keep the first
  // centre fixed, so a chain of nearby points cannot merge a moving journey.
  let cluster=clusters.find(c=>c.day===v.day&&c.ids.has(v.placeId));
  if(!cluster&&coords&&!v.modelInferred){
   const nearby=clusters.filter(c=>c.day===v.day&&c.coords&&distanceMetres(coords,c.coords)<=75);
   if(nearby.length===1&&!nearby[0].modelInferred)cluster=nearby[0];
  }
  if(!cluster){cluster={day:v.day,id:v.placeId,ids:new Set(),coords,modelInferred:v.modelInferred,name:readableLocationName(v.label)};clusters.push(cluster)}
  cluster.ids.add(v.placeId);if(!cluster.coords&&coords)cluster.coords=coords;
  out.push({...located,placeId:cluster.id,label:cluster.name||"Unidentified stop"});
 }
 return out;
}
export function detectedVisits(visits,places){
 const buckets=new Map();
 for(const v of normaliseLocationVisits(visits,places)){if(!buckets.has(v.placeId))buckets.set(v.placeId,[]);buckets.get(v.placeId).push(v)}
 return [...buckets.values()].flatMap(unionVisits);
}

// Merge fragments only at the same place and on the same day. Short unobserved
// gaps are estimated continuity, not extra recorded minutes. Never bridge another stay.
export const LOCATION_CLUMP_GAP=15;
export function clumpLocationVisits(records,allRecords=records,maxGap=LOCATION_CLUMP_GAP){
 const merged=[];
 const buckets=new Map();
 for(const v of records){if(!Number.isFinite(v.start)||!Number.isFinite(v.end)||v.end<=v.start)continue;const key=v.day+"|"+v.placeId;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(v)}
 for(const group of buckets.values()){
  for(const v of unionVisits(group)){
   const prev=merged.at(-1),gap=prev?v.start-prev.end:Infinity;
   const blocked=prev&&allRecords.some(o=>o.day===v.day&&o.placeId!==v.placeId&&o.start<v.start&&o.end>prev.end);
   if(prev&&prev.day===v.day&&prev.placeId===v.placeId&&gap>=0&&gap<=(prev.modelInferred||v.modelInferred?0:maxGap)&&!blocked){
    prev.end=v.end;prev.endMs=v.endMs;prev.estimatedGapMinutes=(prev.estimatedGapMinutes||0)+gap;
    prev.fragments=[...prev.fragments,...visitFragments(v)];Object.assign(prev,locationVisitDetails(prev));prev.ids=[...new Set([...prev.ids,...v.ids])];
   }else merged.push({...v,...locationVisitDetails(v)});
  }
 }
 return merged.sort((a,b)=>a.day.localeCompare(b.day)||a.start-b.start||a.end-b.end);
}

function visitFragments(v){return Array.isArray(v.fragments)&&v.fragments.length?v.fragments.map(f=>({...f})): [{start:v.start,end:v.end,source:v.source||"imported location history",placeId:v.placeId}];}
export function locationVisitDetails(v){
 const fragments=visitFragments(v).filter(f=>Number.isFinite(f.start)&&Number.isFinite(f.end)&&f.end>f.start).sort((a,b)=>a.start-b.start||a.end-b.end);
 const coverage=[];for(const f of fragments){const a=Math.max(v.start,f.start),b=Math.min(v.end,f.end);if(b<=a)continue;const last=coverage.at(-1);if(last&&a<=last.end)last.end=Math.max(last.end,b);else coverage.push({start:a,end:b})}
 const recordedMinutes=coverage.reduce((n,f)=>n+f.end-f.start,0);
 return {visitStart:v.start,visitEnd:v.end,fragments,recordedMinutes,...(v.modelInferred?{modelInferred:true,sampleCount:v.sampleCount,meanAccuracy:v.meanAccuracy,modelConfidence:v.modelConfidence,confidenceLevel:v.confidenceLevel,timingEvidence:v.timingEvidence,reviewOnly:v.reviewOnly,siteContinuity:!!v.siteContinuity,...(v.wifiEvidence?{wifiEvidence:true}:{})}:{}),estimatedGapMinutes:Math.max(0,v.end-v.start-recordedMinutes)};
}

export const INFERRED_VISITS_KEY="ft_inferred_location_visits_local_v1";
export function readEffectiveVisits(storage){
 const original=readArray(storage,VISITS_KEY),inferred=readArray(storage,INFERRED_VISITS_KEY);
 // Preserve imported/native visit history as fallback; a point-derived stay may
 // supersede an overlapping record only if it covers most of that record.
 const days=new Map();for(const v of inferred){if(!days.has(v.day))days.set(v.day,[]);days.get(v.day).push(v)}
 const places=getPlaces(storage);
 return applyStayReviews([...original.filter(v=>!(days.get(v.day)||[]).some(i=>!i.reviewOnly&&(i.placeId===v.placeId||matchPlace(v,places)?.id===i.placeId)&&Math.min(i.end,v.end)-Math.max(i.start,v.start)>=.8*(v.end-v.start))),...inferred],readArray(storage,STAY_REVIEW_KEY),places);
}

export const STAY_REVIEW_KEY="ft_stay_reviews_v1";
export function makeStayReview(stay,action,targetId=null){
 if(!["ignore","assign"].includes(action)||action==="assign"&&!targetId||!stay.day||!Number.isFinite(stay.start)||stay.end<=stay.start)throw Error("Invalid stay review.");
 return {id:stay.id,day:stay.day,start:stay.start,end:stay.end,sourceIds:[...new Set([stay.placeId,...(stay.fragments||[]).map(f=>f.placeId)].filter(Boolean))],lat:stay.lat,lng:stay.lng,action,targetId,name:stay.name};
}
export function applyStayReviews(visits,reviews,places=[]){
 const byDay=new Map();for(const r of reviews){if(!byDay.has(r.day))byDay.set(r.day,[]);byDay.get(r.day).push(r)}
 return visits.flatMap(v=>{
  let pieces=[v];for(const r of byDay.get(v.day)||[]){
   if(!r.sourceIds?.includes(v.placeId)&&!r.sourceIds?.includes(matchPlace(v,places)?.id)&&!(v.modelInferred&&distanceMetres(v,r)<=30)&&!pieces.some(p=>r.sourceIds?.includes(p.placeId)))continue;
   const target=r.action==="assign"?places.find(p=>p.id===r.targetId&&p.status==="recognised"):null;
   if(r.action==="assign"&&!target)continue;
   pieces=pieces.flatMap(p=>{
    const a=Math.max(p.start,r.start),b=Math.min(p.end,r.end);if(b<=a)return [p];
    const part=(start,end)=>({...p,start,end,startMs:undefined,endMs:undefined,fragments:(p.fragments||[{start:p.start,end:p.end,source:p.source,placeId:p.placeId}]).map(f=>({...f,start:Math.max(f.start,start),end:Math.min(f.end,end)})).filter(f=>f.end>f.start)});
    return [...(p.start<a?[part(p.start,a)]:[]),...(target?[{...part(a,b),placeId:target.id,label:target.name,lat:target.lat,lng:target.lng,reviewOnly:false,manualReview:true}]:[]),...(b<p.end?[part(b,p.end)]:[])];
   });
  }return pieces;
 });
}
