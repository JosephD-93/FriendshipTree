import {relationRings} from "./mapSiteBoundaries.js";
import {calendarDateKey} from "./calendarWeek.js";
import {locationAncestors,boundaryAwareIds,locationClearance} from "./locationBoundaries.js";
import {parseCoords,distanceMetres,detectedVisits,readableLocationName,parseCoords as coordsFromLabel} from "./locationHistory.js";
export function importPaths(raw){const entries=Array.isArray(raw)?raw:raw?.semanticSegments||[];const days=new Map();for(const segment of entries){for(const point of segment.timelinePath||[]){const c=parseCoords(point.point),d=new Date(point.time);if(!c||!Number.isFinite(+d))continue;const day=calendarDateKey(d);if(!days.has(day))days.set(day,[]);days.get(day).push({...c,t:+d,...(Number.isFinite(point.accuracyMeters)&&point.accuracyMeters>0?{accuracy:point.accuracyMeters}:{})});}}return [...days].map(([day,points])=>({day,points:mergePoints([],points)}));}
export function mergePoints(a,b){return [...new Map([...a,...b].map(p=>[p.t+":"+p.lat+":"+p.lng,p])).values()].sort((x,y)=>x.t-y.t);}
export function journeySegments(points,maxGap=30*60000){const segments=[];let current=[],distance=0,gaps=0;for(const p of points){const last=current.at(-1);if(last&&p.t-last.t>maxGap){if(current.length>1)segments.push(current);current=[];gaps++;}else if(last)distance+=distanceMetres(last,p);current.push(p);}if(current.length>1)segments.push(current);return {segments,distance,gaps};}
export function dayPlaces(visits,places,day,includeHidden=false){const records=visits.filter(v=>v.day===day);const active=includeHidden?places.map(p=>p.status==="hidden"?{...p,status:"unknown"}:p):places;const mapped=detectedVisits(records,active);const rows=mapped.map(v=>{const p=places.find(p=>p.id===v.placeId),c=p&&Number.isFinite(p.lat)?p:Number.isFinite(v.lat)?v:coordsFromLabel(v.label);return {...v,...(c?{lat:c.lat,lng:c.lng}:{}),name:(p?.status==="recognised"?String(p.name||"").trim():readableLocationName(p?.name))||readableLocationName(v.label)||"Unidentified stop",status:p?.status||"unknown",dimensionId:p?.dimensionId,ancestorIds:p?locationAncestors(p,places):[],boundary:p?.boundary,radius:p?.radius,hidden:p?.status==="hidden"};});return rows.sort((a,b)=>a.start-b.start||a.end-b.end);}
export function mapBounds(view){const half=view.span/2,lonHalf=view.span*2/3/Math.max(.1,Math.cos(view.lat*Math.PI/180));return {s:Math.max(-85,view.lat-half),n:Math.min(85,view.lat+half),w:Math.max(-180,view.lng-lonHalf),e:Math.min(180,view.lng+lonHalf)};}
export function validRegion(b){return b&&[b.s,b.n,b.w,b.e].every(Number.isFinite)&&b.n>b.s&&b.e>b.w&&b.n-b.s<=.1&&b.e-b.w<=.17&&b.s>=-85&&b.n<=85&&b.w>=-180&&b.e<=180;}
export function overpassQuery(b){if(!validRegion(b))throw Error("Zoom into a town-sized area first (about 10 km or less).");const box=[b.s,b.w,b.n,b.e].map(n=>n.toFixed(5)).join(",");return '[out:json][timeout:25];(way["highway"]('+box+');way["building"]('+box+');relation["building"]["type"="multipolygon"]('+box+');way["amenity"~"^(school|college|university|kindergarten|parking)$"]('+box+');relation["amenity"~"^(school|college|university|kindergarten|parking)$"]["type"="multipolygon"]('+box+');way["waterway"~"river|stream|canal"]('+box+');way["railway"~"rail|light_rail|tram"]('+box+');way["natural"="water"]('+box+');node["railway"="station"]["name"]('+box+');way["leisure"~"park|pitch|sports_centre|fitness_centre"]('+box+');node["name"]["amenity"]('+box+');node["name"]["shop"]('+box+');node["name"]["leisure"]('+box+');node["name"]["place"~"city|town|village|hamlet|suburb"]('+box+'););out geom;';}
const good=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
const siteAmenity=t=>/^(school|college|university|kindergarten)$/.test(t?.amenity||"");
const areaKind=t=>t?.building&&t.building!=="no"?"building":siteAmenity(t)?"site":t?.amenity==="parking"?"parking":null;
const shape=(id,points,tags={},kind)=>{const ps=points.filter(good);if(!ps.length)return null;return {id,points:ps,name:String(tags.name||"").slice(0,100),kind:kind||(tags.place?"settlement":tags.highway?"road":tags.waterway?"waterway":tags.railway&&ps.length>1?"railway":tags.natural==="water"&&ps.length>2?"water":ps.length>2&&areaKind(tags)?areaKind(tags):tags.leisure&&ps.length>1?"park":ps.length===1?"poi":"line"),road:tags.highway||"",...(tags.highway?Object.fromEntries(["oneway","junction","access","motor_vehicle","motorcycle","motorcar"].filter(k=>typeof tags[k]==="string").map(k=>[k,tags[k]])):{}),bounds:{s:Math.min(...ps.map(p=>p.lat)),n:Math.max(...ps.map(p=>p.lat)),w:Math.min(...ps.map(p=>p.lng)),e:Math.max(...ps.map(p=>p.lng))}};};
export function mapFeatures(raw){
 const out=[];
 if(Array.isArray(raw?.elements)){
  for(const e of raw.elements){
   if(e.type==="relation"){
    const kind=areaKind(e.tags);if(!kind)continue;
    const rings=relationRings(e.members),hasHoles=e.members?.some(m=>m.role==="inner"),inners=hasHoles?relationRings(e.members,"inner"):[];
    // Incomplete relations are not shown as solid land or offered as boundaries.
    if(!rings.length||hasHoles&&(!inners.length||rings.length!==1))continue;
    for(const [i,ring] of rings.entries()){
     const s=shape(e.type+":"+e.id+":"+i,ring,e.tags,kind);
     if(s)out.push({...s,complexOutline:!!hasHoles||rings.length!==1,...(hasHoles?{holes:inners}:{})});
    }continue;
   }
   const s=shape(e.type+":"+e.id,e.geometry?.map(p=>({lat:p.lat,lng:p.lon??p.lng}))||[{lat:e.lat,lng:e.lon}],e.tags);if(s)out.push(s);
  }
 }else if(raw?.type==="FeatureCollection"){
  for(const [i,f] of raw.features.entries()){
   const g=f.geometry,p=f.properties||{};if(!g)continue;
   const convert=coords=>coords.map(c=>({lng:c[0],lat:c[1]}));
   if(g.type==="Polygon"||g.type==="MultiPolygon"){
    const polygons=g.type==="Polygon"?[g.coordinates]:g.coordinates;
    for(const [j,rings] of polygons.entries()){
     if(!rings.length)continue;
     const s=shape(i+":"+j,convert(rings[0]),p,areaKind(p)||"park");
     if(s)out.push({...s,complexOutline:rings.length>1||polygons.length>1,...(rings.length>1?{holes:rings.slice(1).map(convert)}:{})});
    }
   }else{
    const groups=g.type==="Point"?[[g.coordinates]]:g.type==="LineString"?[g.coordinates]:g.type==="MultiLineString"?g.coordinates:[];
    for(const [j,coords] of groups.entries()){const s=shape(i+":"+j,convert(coords),p);if(s)out.push(s);}
   }
  }
 }else throw Error("Choose an OpenStreetMap Overpass JSON or GeoJSON FeatureCollection.");
 if(!out.length)throw Error("No supported map features found.");if(out.length>30000)throw Error("Map area too large. Choose a smaller region.");return out;
}
export const MAP_DETAIL_VERSION=2;
export function visibleFeatures(regions,bounds,limit=7000){
 const seen=new Set(),out=[];
 for(const r of [...regions].sort((a,b)=>(b.detailVersion||0)-(a.detailVersion||0)||(b.createdAt||0)-(a.createdAt||0))){
  for(const f of r.features||[]){
   const b=f.bounds;if(!b||b.n<bounds.s||b.s>bounds.n||b.e<bounds.w||b.w>bounds.e)continue;
   const key=f.id+":"+f.points[0]?.lat+":"+f.points[0]?.lng;if(seen.has(key))continue;seen.add(key);out.push(f);
  }
 }
 // At broad zoom, preserve streets and landmarks before filling the budget
 // with detailed building footprints. At site zoom show all nearby outlines.
 const broad=bounds.n-bounds.s>.015;
 if(broad)out.sort((a,b)=>Number(a.kind==="building")-Number(b.kind==="building"));
 return out.slice(0,limit);
}
export function suggestedRegions(visits,limit=8){const buckets=new Map();for(const v of visits){const p=Number.isFinite(v.lat)&&Number.isFinite(v.lng)?v:parseCoords(v.label);if(!p)continue;const lat=Math.round(p.lat/.06)*.06,lng=Math.round(p.lng/.09)*.09,key=lat.toFixed(3)+","+lng.toFixed(3);const old=buckets.get(key)||{key,lat,lng,span:.06,count:0};old.count++;buckets.set(key,old);}return [...buckets.values()].sort((a,b)=>b.count-a.count).slice(0,limit);}

export function insideRegion(p,b){return !!(b&&p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&p.lat>=b.s&&p.lat<=b.n&&p.lng>=b.w&&p.lng<=b.e);}
export function regionCoverage(r){if(validRegion(r.bounds))return r.bounds;if(r.source==="import")return null;if(!r.centre||!Number.isFinite(r.centre.span)||!Number.isFinite(r.centre.lat)||!Number.isFinite(r.centre.lng))return null;const b=mapBounds(r.centre);if(!validRegion(b))return null;const fs=(r.features||[]).map(f=>f.bounds).filter(x=>x&&[x.s,x.n,x.w,x.e].every(Number.isFinite));if(!fs.length)return null;const intersection={s:Math.max(b.s,Math.min(...fs.map(x=>x.s))),n:Math.min(b.n,Math.max(...fs.map(x=>x.n))),w:Math.max(b.w,Math.min(...fs.map(x=>x.w))),e:Math.min(b.e,Math.max(...fs.map(x=>x.e)))};return validRegion(intersection)?intersection:null;}
export function missingMapPlan({visits=[],places=[],regions=[],paths=[],towns=[],limit=12}={}){
 const coverage=regions.map(regionCoverage).filter(Boolean),hidden=new Set(places.filter(p=>p.status==="hidden").flatMap(p=>[p.id,...(p.aliases||[])])),known=new Set(places.filter(p=>p.status==="recognised").flatMap(p=>[p.id,...(p.aliases||[])]));
 const coords=v=>Number.isFinite(v.lat)&&Number.isFinite(v.lng)?v:parseCoords(v.label);
 const records=visits.filter(v=>!hidden.has(v.placeId)).flatMap(v=>{const p=coords(v);return p&&good(p)&&Math.abs(p.lat)<85?[{...p,day:v.day||"",placeId:v.placeId,visit:true,weight:known.has(v.placeId)?3:1}]:[]});
 const route=paths.flat().filter(p=>good(p)&&Math.abs(p.lat)<85).map(p=>({...p,weight:.2,route:true}));
 const pins=places.filter(p=>p.status==="recognised"&&good(p)&&Math.abs(p.lat)<85).map(p=>({...p,weight:5,pin:true}));
 const all=[...records,...pins,...route],remaining=all.filter(p=>!coverage.some(b=>insideRegion(p,b)));
 // Candidate cells are deliberately smaller than the eventual request. Greedy selection
 // re-scores the uncovered points after each choice, avoiding duplicate area downloads.
 const cells=new Map();for(const p of remaining){const lat=Math.round(p.lat/.025)*.025,lonStep=.025/Math.max(.1,Math.cos(lat*Math.PI/180)),lng=Math.round(p.lng/lonStep)*lonStep;const key=lat.toFixed(5)+","+lng.toFixed(5);if(!cells.has(key)){const span=Math.min(.045,.17*Math.max(.1,Math.cos(lat*Math.PI/180))*.74),view={lat,lng,span},bounds=mapBounds(view);if(validRegion(bounds))cells.set(key,{key,view,bounds});}}
 // Cap the expensive search to candidate cells with local demand; never request remote data here.
 const candidates=[...cells.values()];const counts=new Map();for(const p of remaining){const lat=Math.round(p.lat/.025)*.025,step=.025/Math.max(.1,Math.cos(lat*Math.PI/180)),lng=Math.round(p.lng/step)*step,key=lat.toFixed(5)+","+lng.toFixed(5);counts.set(key,(counts.get(key)||0)+p.weight);}
 candidates.sort((a,b)=>(counts.get(b.key)||0)-(counts.get(a.key)||0)||a.key.localeCompare(b.key));const pool=candidates.slice(0,250),planned=[];let left=remaining;
 while(left.length&&planned.length<limit&&pool.length){let best=null,bestPoints=[],score=0;for(const c of pool){const hits=left.filter(p=>insideRegion(p,c.bounds)),value=hits.reduce((n,p)=>n+p.weight,0);if(value>score){best=c;bestPoints=hits;score=value;}}if(!best)break;
 const town=towns.filter(t=>insideRegion(t,best.bounds)).sort((a,b)=>distanceMetres(a,best.view)-distanceMetres(b,best.view))[0],pin=pins.filter(p=>insideRegion(p,best.bounds)).sort((a,b)=>distanceMetres(a,best.view)-distanceMetres(b,best.view))[0];
 const visitPoints=bestPoints.filter(p=>p.visit),routePoints=bestPoints.filter(p=>p.route);
 planned.push({...best,name:town?.name||pin?.name||"Area near "+best.view.lat.toFixed(2)+", "+best.view.lng.toFixed(2),visits:visitPoints.length,days:new Set(visitPoints.map(p=>p.day).filter(Boolean)).size,places:new Set(visitPoints.map(p=>p.placeId).filter(Boolean)).size,routePoints:routePoints.length,recognised:bestPoints.filter(p=>p.pin).length,score});
 left=left.filter(p=>!insideRegion(p,best.bounds));pool.splice(pool.indexOf(best),1);
 }
 return {areas:planned,visitsTotal:records.length,visitsCovered:records.filter(p=>coverage.some(b=>insideRegion(p,b))).length,routeTotal:route.length,routeCovered:route.filter(p=>coverage.some(b=>insideRegion(p,b))).length,remaining:left.length};
}

 // Exact rectangular subdivision: children cover the parent without gaps.
 export function splitMapBounds(b){const lat=(b.s+b.n)/2,lng=(b.w+b.e)/2;return [{s:b.s,n:lat,w:b.w,e:lng},{s:b.s,n:lat,w:lng,e:b.e},{s:lat,n:b.n,w:b.w,e:lng},{s:lat,n:b.n,w:lng,e:b.e}];}
 export function mapViewForBounds(b){const lat=(b.s+b.n)/2,lng=(b.w+b.e)/2;return {lat,lng,span:Math.max(b.n-b.s,(b.e-b.w)*.75*Math.max(.1,Math.cos(lat*Math.PI/180)))};}
 export function transformMapView(view,from,to,ratio=1){
  const cos=Math.max(.1,Math.cos(view.lat*Math.PI/180)),scale=240/view.span;
  const anchorLat=view.lat+(120-from[1])/scale,anchorLng=view.lng+(from[0]-160)/(scale*cos);
  const span=Math.max(.0002,Math.min(170,view.span/(Number.isFinite(ratio)&&ratio>0?ratio:1))),nextScale=240/span;
  const lat=Math.max(-85,Math.min(85,anchorLat-(120-to[1])/nextScale));
  const lng=Math.max(-180,Math.min(180,anchorLng-(to[0]-160)/(nextScale*Math.max(.1,Math.cos(lat*Math.PI/180)))));
  return {lat,lng,span};
 }

export const MAP_VIEW_KEY="ft_location_map_view_v2";
export function readMapView(storage){
 try{const state=JSON.parse(storage.getItem(MAP_VIEW_KEY)||"null");if(!state)return null;const v=state.view;return {...state,view:v&&Number.isFinite(v.lat)&&Number.isFinite(v.lng)&&Number.isFinite(v.span)&&Math.abs(v.lat)<=85&&Math.abs(v.lng)<=180&&v.span>=.0002&&v.span<=170?v:null};}catch{return null}
}
export function mapNameSuggestions(place,regions,limit=4){
 if(!Number.isFinite(place?.lat)||!Number.isFinite(place?.lng))return [];
 const bounds={s:place.lat-.003,n:place.lat+.003,w:place.lng-.006,e:place.lng+.006};
 const found=new Map();
 for(const f of visibleFeatures(regions,bounds)){
  if(!f.name||!["poi","building","park"].includes(f.kind))continue;
  const distance=Math.min(...f.points.map(p=>distanceMetres(place,p)));
  if(distance>100)continue;
  const existing=found.get(f.name);if(!existing||distance<existing.distance)found.set(f.name,{name:f.name,kind:f.kind,distance:Math.round(distance)});
 }
 return [...found.values()].sort((a,b)=>a.distance-b.distance).slice(0,limit);
}
export function measureMapPointers(points){
 const a=[...points];if(!a.length)return null;
 if(a.length===1)return {mid:a[0],dist:1,count:1};
 return {mid:[(a[0][0]+a[1][0])/2,(a[0][1]+a[1][1])/2],dist:Math.max(1,Math.hypot(a[1][0]-a[0][0],a[1][1]-a[0][1])),count:2};
}

// Conservative journey estimates from recorded movement, not the mere absence of a stay.
export const JOURNEY_MODES={walking:"Walking",running:"Running",cycling:"Cycling",scooter:"Scooter / motorbike",car:"Car",bus:"Bus",train:"Train",vehicle:"Vehicle (type uncertain)",unknown:"Travel (type uncertain)"};
function lineDistance(p,a,b){
 const k=Math.cos(p.lat*Math.PI/180),x=(a.lng-p.lng)*k,y=a.lat-p.lat,dx=(b.lng-a.lng)*k,dy=b.lat-a.lat;
 const t=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
 return Math.hypot(x+t*dx,y+t*dy)*111195;
}
function nearRoute(p,features,kind){
 return features.some(f=>f.kind===kind&&f.bounds&&p.lat>=f.bounds.s-.0006&&p.lat<=f.bounds.n+.0006&&p.lng>=f.bounds.w-.001&&p.lng<=f.bounds.e+.001&&f.points.some((b,i)=>i>0&&lineDistance(p,f.points[i-1],b)<=40));
}
function journeyMode(points,distance,seconds,regions){
 // Use elapsed-time-weighted median segment speed, not a single fast GPS leg.
 const legs=points.slice(1).map((p,i)=>({seconds:(p.t-points[i].t)/1000,speed:distanceMetres(points[i],p)/((p.t-points[i].t)/1000)*3.6})).filter(l=>l.seconds>0&&Number.isFinite(l.speed)).sort((a,b)=>a.speed-b.speed);
 let weight=0;const half=legs.reduce((n,l)=>n+l.seconds,0)/2;
 const median=legs.find(l=>(weight+=l.seconds)>=half)?.speed??distance/seconds*3.6;
 const speed=median;
 // A mix of pedestrian and motorised speeds is not a reliable specific mode.
 const fast=legs.filter(l=>l.speed>=18).reduce((n,l)=>n+l.seconds,0),slow=legs.filter(l=>l.speed<10).reduce((n,l)=>n+l.seconds,0);
 if(fast>=seconds*.25&&slow>=seconds*.25)return "unknown";
 if(speed>=18){
  const features=regions.flatMap(r=>r.features||[]),samples=points.filter((_,i)=>i%Math.max(1,Math.floor(points.length/12))===0).slice(0,20);
  if(samples.length>=4&&samples.filter(p=>nearRoute(p,features,"railway")&&!nearRoute(p,features,"road")).length/samples.length>=.75)return "train";
  return "vehicle";
 }
 if(speed>=10)return "cycling";
 if(speed>=7)return "running";
 if(speed>=1.8)return "walking";
 return "unknown";
}
export function estimateJourneys(day,points=[],zones=[],regions=[],places=[],axis=null){
 const known=places.filter(p=>p.status==="recognised"),aware=boundaryAwareIds(known),areas=known.filter(p=>aware.has(p.id));
 const withinArea=(a,b)=>areas.some(p=>locationClearance(a,p)>=Math.max(5,a.accuracy??35)&&locationClearance(b,p)>=Math.max(5,b.accuracy??35));
 const midnight=axis?axis.startMs:new Date(day+"T00:00:00").getTime(),endDay=new Date(day+"T00:00:00");endDay.setDate(endDay.getDate()+1);if(axis)endDay.setTime(axis.endMs);
 const dayLength=axis?(axis.endMs-axis.startMs)/60000:1440;
 const minute=t=>Math.floor((t-midnight)/60000);
 const valid=points.filter(p=>good(p)&&Number.isFinite(p.t)&&p.t>=midnight&&p.t<+endDay&&(!Number.isFinite(p.accuracy)||p.accuracy<=65)).sort((a,b)=>a.t-b.t);
 // Prefer the best accuracy at duplicate timestamps.
 const unique=[];for(const p of valid){const last=unique.at(-1);if(last?.t===p.t){if((p.accuracy||35)<(last.accuracy||35))unique[unique.length-1]=p;}else unique.push(p);}
 const result=[];let group=[];
 const flush=()=>{
  if(group.length<2){group=[];return;}
  const a=group[0],b=group.at(-1),seconds=(b.t-a.t)/1000,distance=group.slice(1).reduce((n,p,i)=>n+distanceMetres(group[i],p),0),displacement=distanceMetres(a,b),start=Math.max(0,minute(a.t)),end=Math.min(dayLength,Math.ceil((b.t-midnight)/60000));
  if(seconds>=60&&end>start&&distance>=150&&displacement>=100&&(group.length>=3||distance>=300)){
   const mode=journeyMode(group,distance,seconds,regions);
   result.push({id:axis?"historical-journey:"+a.t+":"+b.t:day+":journey:"+start+":"+end,day,start,end,...(axis?{startMs:a.t,endMs:b.t}:{}),journey:true,mode,name:JOURNEY_MODES[mode],distance,averageSpeed:distance/seconds*3.6,points:group});
  }
  group=[];
 };
 for(let i=1;i<unique.length;i++){
  const a=unique[i-1],b=unique[i],seconds=(b.t-a.t)/1000,d=distanceMetres(a,b),speed=d/seconds;
  const start=minute(a.t),end=Math.ceil((b.t-midnight)/60000);
  const overlapsStay=zones.some(z=>z.start<end&&z.end>start);
  if(overlapsStay||withinArea(a,b)||seconds<5||seconds>300||d<Math.max(25,((a.accuracy||20)+(b.accuracy||20))*.75)||speed<.5||speed>100){flush();continue;}
  if(!group.length)group=[a,b];else if(group.at(-1).t===a.t)group.push(b);else{flush();group=[a,b];}
 }
 flush();
 // Outward minute rounding can overlap two otherwise disjoint GPS groups.
 // Keep original IDs so existing exact mode corrections remain applicable.
 for(let i=1;i<result.length;i++){
  const a=result[i-1],b=result[i];
  if(a.end>b.start&&a.end-b.start<=1&&a.start<b.start&&a.points.at(-1).t<=b.points[0].t) a.end=b.start;
 }
 return result;
}

 // Learn only from compact, explicitly corrected journey profiles. No additional sensor requests.
 export const JOURNEY_CORRECTIONS_KEY="ft_journey_corrections_v1";
 export const JOURNEY_CORRECTIONS_EVENT="ft-journey-corrections-changed";
 export function journeyProfile(j){
  const points=j.points||[],a=points[0],b=points.at(-1);
  if(!good(a)||!good(b)||!Number.isFinite(j.distance)||j.distance<150||!Number.isFinite(j.averageSpeed)||j.averageSpeed<=0||!(j.end>j.start))return null;
  const pick=p=>({lat:p.lat,lng:p.lng});
  return {from:pick(a),middle:pick(points[Math.floor(points.length/2)]),to:pick(b),distance:j.distance,speed:j.averageSpeed,minutes:j.end-j.start};
 }
 export function saveJourneyCorrection(corrections,j,mode){
  const rest=corrections.filter(c=>c.id!==j.id);
  if(!Object.hasOwn(JOURNEY_MODES,mode))return rest;
  const profile=journeyProfile(j);
  // Bound the learning data while retaining every explicit correction.
  const profiled=rest.filter(c=>c.profile);
  const remove=new Set(profiled.slice(0,Math.max(0,profiled.length-199)).map(c=>c.id));
  return [...rest.map(c=>remove.has(c.id)?{id:c.id,mode:c.mode}:c),{id:j.id,mode,...(profile?{profile}:{})}];
 }
 export function applyJourneyCorrections(journeys,corrections=[]){
  const supported=m=>["walking","running","cycling","scooter","car","bus","train"].includes(m);
  return journeys.map(j=>{
   const exact=corrections.find(c=>c.id===j.id);
   if(exact&&Object.hasOwn(JOURNEY_MODES,exact.mode))return {...j,mode:exact.mode,name:JOURNEY_MODES[exact.mode],corrected:true};
   if(j.source==="grab-receipt")return j;
   const p=journeyProfile(j);
   if(!p)return j;
   const compatible=m=>j.mode===m||j.mode==="unknown"||j.mode==="vehicle"&&["scooter","car","bus","train"].includes(m);
   const close=(a,b,max)=>Number.isFinite(distanceMetres(a,b))&&distanceMetres(a,b)<=max;
   const ratio=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&a>0&&b>0&&Math.max(a/b,b/a)<=1.5;
   const matches=corrections.filter(c=>{const q=c.profile;return q&&supported(c.mode)&&compatible(c.mode)&&close(p.from,q.from,100)&&close(p.to,q.to,100)&&close(p.middle,q.middle,200)&&ratio(p.distance,q.distance)&&ratio(p.speed,q.speed)&&ratio(p.minutes,q.minutes)});
   // Two independent explicit examples, and no competing compatible labels.
   const ids=new Set(matches.map(c=>c.id)),modes=new Set(matches.map(c=>c.mode));
   if(ids.size<2||modes.size!==1)return j;
   const mode=matches[0].mode;
   return {...j,mode,name:JOURNEY_MODES[mode],learned:true};
  });
 }
