import {distanceMetres,matchPlace,getPlaces,readEffectiveVisits} from "./locationHistory.js";
import {readAdventureEdits} from "./adventureEdits.js";
import {photoGps,originalPhotoInstant} from "./photoExif.js";
import {localStamp} from "./calendarPhotoModel.js";
const overlap=(a,b)=>a.start<b.end&&b.start<a.end;
const safe=r=>r&&!r.private&&!r.isPrivate&&!r.privateActivity&&!r.privateActivityId&&!r.hidden&&!r.camouflaged&&(!r.visibility||["public","visible","normal"].includes(r.visibility));
const norm=s=>String(s||"").normalize("NFKC").toLowerCase().replace(/\s+/g," ").trim();
const minute=s=>{const m=/^(\d{1,2}):([0-5]\d)$/.exec(s);if(!m||+m[1]>23)return null;return +m[1]*60+ +m[2]};
const clock=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
const read=(storage,key,fallback)=>{try{return JSON.parse(storage.getItem(key)||"null")??fallback}catch{return fallback}};
export function journalLocationStatements(day,places,notes={},reflections=[]){
 const journal=notes?.[day]?.journal||[],latest=reflections.filter(r=>r?.day===day&&r.kind==="daily-review"&&r.period==="evening").sort((a,b)=>String(b.createdAt||"").localeCompare(String(a.createdAt||"")))[0];
 const entries=[...journal.filter(safe).map(r=>({id:r.id,text:r.text,source:"journal"})),...(safe(latest)?["appreciate","reflect","understand"].flatMap(k=>typeof latest.answers?.[k]==="string"?[{id:latest.id+":"+k,text:latest.answers[k],source:"review"}]:[]):[])];
 const candidates=places.filter(p=>p.status==="recognised"&&norm(p.name).length>=4&&!p.hidden);
 const out=[];
 for(const entry of entries){if(typeof entry.text!=="string")continue;
 // Strict, offline grammar: an affirmative first-person past-tense statement,
 // with an exact saved venue name. Never use plans, negations or quoted text.
 for(const sentence of entry.text.split(/[.!?\n]+/).slice(0,200)){
  const m=/^\s*(?:i was|we were|i stayed|we stayed|i danced|we danced|i spent time|we spent time)\s+(?:at|in)\s+(.+?)(?:\s+from\s+(\d{1,2}:\d{2})\s+(?:to|until|–|-)\s+(\d{1,2}:\d{2})|\s+at\s+(\d{1,2}:\d{2}))?\s*$/i.exec(sentence);
  if(!m)continue;const name=norm(m[1]).replace(/^the /,""),matches=candidates.filter(p=>norm(p.name).replace(/^the /,"")===name);if(matches.length!==1)continue;
  const start=minute(m[2]||m[4]||""),end=m[3]?minute(m[3]):start===null?null:start+1;if(start!==null&&(end===null||end<=start||end>1440))continue;
  out.push({id:String(entry.id||entry.source)+":"+matches[0].id+":"+start,placeId:matches[0].id,name:matches[0].name,place:matches[0],start,end,source:entry.source,day});
 }}
 return out.filter((r,i)=>out.findIndex(q=>q.placeId===r.placeId&&q.start===r.start&&q.end===r.end)===i);
}
export function applyJournalLocationEvidence({day,stays,journeys,statements,points,blocked,limit}){
 let rows=stays.slice();
 for(const r of statements||[]){
  if(r.day!==day||!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.end>limit||blocked(r)||journeys.some(j=>overlap(j,r)))continue;
  if(statements.some(q=>q!==r&&q.placeId!==r.placeId&&Number.isInteger(q.start)&&overlap(q,r)))continue;
  const d=new Date(day+"T00:00:00");d.setMinutes(r.start);const a=+d;d.setMinutes(r.end);const b=+d;
  if(points.some(p=>p.t>=a&&p.t<b&&p.accuracy>0&&p.accuracy<=45&&Number.isFinite(r.place.lat)&&distanceMetres(p,r.place)>Math.max(100,(r.place.radius||75)+p.accuracy)))continue;
  const current=rows.filter(s=>overlap(s,r));if(current.length>1||current.some(s=>s.manualEdit||s.manualReview||s.corrected||s.ambiguous||s.source==="google-maps-timeline"))continue;
  const existing=current[0];
  if(existing){if(existing.placeId===r.placeId)rows=rows.map(s=>s===existing?{...s,journalEvidence:true,recognitionReason:[s.recognitionReason,"Journal or evening review supports this location"].filter(Boolean).join(" · ")}:s);
   else if(existing.status!=="recognised"&&existing.start>=r.start&&existing.end<=r.end&&matchPlace({...existing,reviewOnly:false},[r.place])?.id===r.placeId)rows=rows.map(s=>s===existing?{...s,placeId:r.placeId,name:r.name,title:r.name,status:"recognised",reviewOnly:false,bestEstimate:true,journalEvidence:true,recognitionReason:"Timed journal statement agrees with stop coordinates"}:s);continue;}
  rows.push({id:day+":journal:"+r.id,day,start:r.start,end:r.end,placeId:r.placeId,name:r.name,title:r.name,lat:r.place.lat,lng:r.place.lng,status:"recognised",bestEstimate:true,modelInferred:true,finished:true,journalEvidence:true,recognitionReason:"Explicit journal or review time; proposed, not GPS verified",logged:[],suggestions:[],overlapping:[],fragments:[]});
 }
 return rows.sort((a,b)=>a.start-b.start||a.end-b.end);
}
export function storedJournalStatements(storage,day,places,notes){return journalLocationStatements(day,places,notes??read(storage,"ft_planner_notes",{}),read(storage,"ft_reflection_history",[]));}
// Time ranges are evidence, not exact photo times. GPS limits candidates to the
// matching venue; otherwise all candidates remain selectable and unconfirmed.
export function photoTimeWindows(day,photo,places,visits,edits,statements){
 const gps=photoGps(photo),place=gps?matchPlace({...gps,accuracy:25},places):null;
 if(gps&&!place)return [];
 const rows=[...edits.filter(r=>r.kind==="stay").map(r=>({...r,source:"confirmed visit"})),...visits.filter(r=>!r.reviewOnly&&!r.ambiguous).map(r=>({...r,source:"recorded stop"})),...statements.filter(r=>r.start!==null).map(r=>({...r,source:r.source==="review"?"evening review":"journal"}))],out=[];
 for(const r of rows){if(r.day!==day||!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.start<0||r.end>1440||r.end<=r.start)continue;
  const p=places.find(p=>p.id===r.placeId)||matchPlace(r,places);if(!p||p.status!=="recognised"||place&&p.id!==place.id)continue;
  if(r.source!=="confirmed visit"&&edits.some(e=>e.day===day&&overlap(e,r)&&(e.kind!=="stay"||e.placeId!==p.id)))continue;
  const mentioned=statements.some(s=>s.placeId===p.id),mid=Math.min(1439,Math.floor((r.start+r.end)/2));
  out.push({placeId:p.id,name:p.name,start:r.start,end:r.end,stamp:day+"T"+clock(mid),label:p.name+" · "+clock(r.start)+"–"+(r.end===1440?"24:00":clock(r.end)),reason:r.source+(mentioned&&r.source!=="journal"&&r.source!=="evening review"?" + journal mention":"")+(place?" + photo GPS":""),score:(place?5:0)+(r.source==="confirmed visit"?3:r.source==="recorded stop"?2:1)+(mentioned?1:0)});
 }
 return out.sort((a,b)=>b.score-a.score||a.start-b.start).filter((r,i,a)=>a.findIndex(q=>q.placeId===r.placeId&&q.start===r.start&&q.end===r.end)===i).slice(0,8);
}
export function storedPhotoTimeWindows(storage,day,photo){try{const places=getPlaces(storage);return photoTimeWindows(day,photo,places,readEffectiveVisits(storage),readAdventureEdits(storage),storedJournalStatements(storage,day,places));}catch{return [];}}
