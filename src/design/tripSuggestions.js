import {distanceMetres,normaliseLocationVisits,unionVisits,visitCoordinates} from "./locationHistory.js";
import {zonedParts} from "./travelTimeModel.js";
import {tripDays} from "./scrapbookCollections.js";
export const TRIPS_KEY="ft_saved_trip_scrapbooks_v1",TRIP_PREFS_KEY="ft_trip_suggestions_v1";
const DAY=86400000;
const number=(v,d,min,max)=>Number.isFinite(Number(v))&&v!==""?Math.max(min,Math.min(max,Number(v))):d;
export function tripPreferences(raw={}){return {enabled:raw.enabled!==false,distanceKm:number(raw.distanceKm,50,5,1000),minutes:number(raw.minutes,120,30,720),excludeRoutine:raw.excludeRoutine!==false};}
const validDay=d=>typeof d==="string"&&tripDays(d,d).length===1;
const publicRow=r=>r&&!r.private&&!r.privacyVersion&&!r.hidden&&!r.reviewOnly&&!r.ambiguous;
const daysApart=(a,b)=>(Date.parse(b)-Date.parse(a))/DAY;
export function tripSuggestions({visits=[],places=[],home,travel=[],today,now=Date.now(),preferences={},saved=[],dismissed=[]}={}){
 const prefs=tripPreferences(preferences);if(!prefs.enabled||!validDay(today))return [];
 const since=new Date(Date.parse(today)-365*DAY).toISOString().slice(0,10);
 const evidence=new Map(),homeDays=new Set(),routine=new Map(),rows=normaliseLocationVisits(visits.filter(v=>publicRow(v)&&validDay(v.day)&&v.day>=since&&v.day<=today&&Number.isFinite(v.start)&&Number.isFinite(v.end)&&v.end>v.start),places);
 const add=(day,kind,label)=>{if(!validDay(day)||day<since||day>today)return;let e=evidence.get(day);if(!e){e={kinds:new Set(),labels:new Set()};evidence.set(day,e)}e.kinds.add(kind);if(label)e.labels.add(label)};
 const hasHome=home&&Number.isFinite(home.lat)&&Number.isFinite(home.lng);
 if(hasHome){
  for(const r of rows){const c=visitCoordinates(r,places),dist=distanceMetres(home,c);if(!Number.isFinite(dist))continue;if(dist<2000&&r.end-r.start>=60)homeDays.add(r.day);
   if(dist>=prefs.distanceKm*1000){const key=r.placeId+"|"+new Date(r.day+"T12:00:00Z").getUTCDay();if(!routine.has(key))routine.set(key,new Set());routine.get(key).add(r.day)}}
  const grouped=new Map();for(const r of rows){const dist=distanceMetres(home,visitCoordinates(r,places));if(!Number.isFinite(dist)||dist<prefs.distanceKm*1000)continue;const key=r.placeId+"|"+new Date(r.day+"T12:00:00Z").getUTCDay();if(prefs.excludeRoutine&&routine.get(key)?.size>=3)continue;const k=r.day+"|"+r.placeId;if(!grouped.has(k))grouped.set(k,[]);grouped.get(k).push(r)}
  for(const list of grouped.values()){const mins=unionVisits(list).reduce((n,v)=>n+v.end-v.start,0);if(mins>=prefs.minutes)add(list[0].day,"Away from home",places.find(p=>p.id===list[0].placeId)?.name||"")}
 }
 // Bookings are suggestions, not proof a journey was taken. Future records are ignored.
 const zones=travel.filter(r=>publicRow(r)&&r.type==="timezone"&&Number.isFinite(r.atMs)&&r.atMs<=now).slice().sort((a,b)=>a.atMs-b.atMs);
 for(const r of travel){if(!publicRow(r)||!["flight","hotel","train"].includes(r.type)||!Number.isFinite(r.startMs)||!Number.isFinite(r.endMs)||r.startMs>now)continue;
  try{const a=zonedParts(r.startMs,r.departureZone||r.startZone).day,b=zonedParts(Math.min(r.endMs,now),r.arrivalZone||r.endZone).day;const ds=tripDays(a,b);if(!ds.length)continue;
   // A routine local rail booking alone does not establish a trip.
   if(r.type==="train"){if(r.startZone===r.endZone&&!ds.some(d=>evidence.has(d))&&!travel.some(h=>publicRow(h)&&h.type==="hotel"&&h.startMs<=r.endMs+DAY&&h.endMs>=r.startMs-DAY))continue;}
   const kind=r.type==="hotel"?"Hotel booking":r.type==="flight"?(r.actualArrival?"Flight arrival recorded":"Flight booking"):"Train booking";
   for(const d of ds)add(d,kind,r.type==="hotel"?r.location||r.title:r.destination);
  }catch{}
 }
 for(let i=1;i<zones.length;i++){const r=zones[i];if(r.zone===zones[i-1].zone)continue;try{const d=zonedParts(r.atMs,r.zone).day;if(evidence.has(d))add(d,"Recorded time-zone change","")}catch{}}
 // Only bridge one missing day, and never bridge a known day at home.
 const groups=[];for(const d of [...evidence.keys()].sort()){const prev=groups.at(-1),gap=prev?daysApart(prev.end,d):Infinity,between=gap===2?new Date(Date.parse(prev.end)+DAY).toISOString().slice(0,10):null;
  if(prev&&(gap===1||gap===2&&!homeDays.has(between))&&daysApart(prev.start,d)<93&&!(homeDays.has(prev.end)&&homeDays.has(d)&&gap>1)){prev.end=d;prev.days.push(d)}else groups.push({start:d,end:d,days:[d]})}
 return groups.map(g=>{const kinds=[...new Set(g.days.flatMap(d=>[...evidence.get(d).kinds]))],labels=[...new Set(g.days.flatMap(d=>[...evidence.get(d).labels]))];return {...g,id:"suggest:"+g.start+":"+g.end,title:labels.length===1?labels[0]:labels.length>1?labels[0]+" and more":"Trip "+g.start,kinds,labels,confidence:kinds.includes("Away from home")&&kinds.length>1?"Multiple sources":"Review evidence"};}).filter(g=>!saved.some(t=>t.start<=g.start&&t.end>=g.end)&&!dismissed.some(d=>d.start===g.start&&d.end===g.end)).reverse();
}
export function normaliseSavedTrip(draft,saved=[],id){const title=String(draft.title||"").trim().slice(0,100),start=draft.start,end=draft.end;if(!title||!tripDays(start,end).length)throw Error("Enter a name and valid dates (up to 93 days).");const parentId=draft.parentId||"",parent=saved.find(t=>t.id===parentId);if(parentId&&(!parent||parent.id===id||parent.start>start||parent.end<end||parent.start===start&&parent.end===end))throw Error("Choose a larger containing trip.");if(saved.some(t=>t.id!==id&&t.start===start&&t.end===end&&t.parentId===parentId))throw Error("A trip with these dates already exists.");if(id&&saved.some(t=>t.parentId===id&&(t.start<start||t.end>end||t.id===parentId||t.start===start&&t.end===end)))throw Error("Keep the parent dates wider than its smaller trips.");return {id,title,start,end,parentId,coverKey:typeof draft.coverKey==="string"?draft.coverKey:""};}
