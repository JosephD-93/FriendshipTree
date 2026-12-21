import {JOURNEY_MODES,saveJourneyCorrection} from "./adventureModel.js";
import {distanceMetres,readArray,parseCoords} from "./locationHistory.js";
import {recogniseRecurringRoutes,ROUTE_ACTIVITIES,learnRecurringRoute} from "./recurringRoutes.js";
import {markBackupMutation} from "../services/backupMutationJournal.js";
import {markSyncHint} from "../services/syncMutationJournal.js";
export const ADVENTURE_EDITS_KEY="ft_adventure_edits_v1",ADVENTURE_EDITS_EVENT="ft-adventure-edits-changed";
export function readAdventureEdits(storage){return readArray(storage,ADVENTURE_EDITS_KEY)}
export function persistAdventureEdits(next,storage=globalThis.localStorage){const before=storage.getItem(ADVENTURE_EDITS_KEY),after=JSON.stringify(next);storage.setItem(ADVENTURE_EDITS_KEY,after);markBackupMutation(ADVENTURE_EDITS_KEY,before,after,storage);markSyncHint(ADVENTURE_EDITS_KEY,before,after,storage);if(typeof window!=="undefined")window.dispatchEvent(new Event(ADVENTURE_EDITS_EVENT));}
const coverage=e=>({start:Math.min(e.start,e.originalStart??e.start),end:Math.max(e.end,e.originalEnd??e.end)});
export function saveAdventureEdit(edits,edit){
 const range=coverage(edit);
 if(!edit.day||!Number.isInteger(edit.start)||!Number.isInteger(edit.end)||edit.start<0||edit.end>1440||edit.start>=edit.end||!["stay","journey"].includes(edit.kind))throw Error("Invalid record range.");
 if(edit.kind==="journey"&&!Object.hasOwn(JOURNEY_MODES,edit.mode))throw Error("Choose a transport method.");
 if(edit.kind==="stay"&&!String(edit.name||"").trim())throw Error("Choose or name a location.");
 if(edits.some(e=>e.day===edit.day&&e.id!==edit.id&&coverage(e).start<range.end&&coverage(e).end>range.start&&(coverage(e).start<range.start||coverage(e).end>range.end)))throw Error("Include the entire previously corrected record when joining.");
 return [...edits.filter(e=>e.id!==edit.id&&!(e.day===edit.day&&coverage(e).start>=range.start&&coverage(e).end<=range.end)),edit];
}
export function undoAdventureEdit(edits,id){
 const edit=edits.find(e=>e.id===id);
 return edit?[...edits.filter(e=>e.id!==id),...(edit.previous||[])]:edits;
}
export const INTERNAL_MOVEMENT_OVERLAP=30;
function movementWithin(rows,start,end){return [...new Map(rows.flatMap(r=>r.journey?[r]:(r.internalMovement||[])).map(r=>({id:r.id,start:Math.max(start,r.start),end:Math.min(end,r.end),mode:r.mode||"unknown"})).filter(r=>r.end>r.start).map(r=>[r.id+":"+r.start+":"+r.end,r])).values()].sort((a,b)=>a.start-b.start);}
export function applyAdventureEdits(day,stays,journeys,edits,places=[],points=[],now=Date.now(),recognise=true){
 let rows=[...stays,...journeys];
 for(const e of edits.filter(e=>e.day===day).sort((a,b)=>a.start-b.start)){
  const range=coverage(e),covered=rows.filter(r=>r.start<range.end&&r.end>range.start);
  rows=rows.flatMap(r=>{
   if(r.end<=range.start||r.start>=range.end)return [r];
   const clip=(start,end)=>{
    const p=(r.points||[]).filter(p=>{const d=new Date(p.t),m=d.getHours()*60+d.getMinutes();return m>=start&&m<=end});
    return {...r,id:r.id+":clip:"+start+":"+end,start,end,internalMovement:movementWithin(r.journey?[]:[r],start,end),fragments:(r.fragments||[]).map(f=>({...f,start:Math.max(start,f.start),end:Math.min(end,f.end)})).filter(f=>f.end>f.start),...(r.journey?{points:p,distance:null,averageSpeed:null}:{}),suggestions:(r.suggestions||[]).filter(x=>x.start>=start&&x.end<=end)};
   };
   return [...(r.start<range.start?[clip(r.start,range.start)]:[]),...(r.end>range.end?[clip(range.end,r.end)]:[])];
  });
  const base={id:e.id,day,start:e.start,end:e.end,manualEdit:true,finished:true,logged:[],suggestions:[],overlapping:[],fragments:covered.flatMap(r=>r.fragments||[]),corrected:true,...(e.route?{route:e.route,routeInferred:!!e.routeInferred,routeDirection:e.routeDirection,routeDistance:e.routeDistance??e.route.distance}:{}),...(e.activityMode?{activityMode:e.activityMode}:{})};
  if(e.kind==="journey"){
   const recorded=covered.filter(r=>r.journey&&r.start>=e.start&&r.end<=e.end);
   const ps=points.filter(p=>{const d=new Date(p.t),m=d.getHours()*60+d.getMinutes();return m>=e.start&&m<=e.end});
   const distance=recorded.some(r=>Number.isFinite(r.distance))?recorded.reduce((n,r)=>n+(r.distance||0),0):null;
   rows.push({...base,journey:true,mode:e.mode,name:e.from&&e.to?e.from+" → "+e.to:JOURNEY_MODES[e.mode],from:e.from,to:e.to,railService:e.railService,points:ps,distance,averageSpeed:null});
  }else{
   const place=places.find(p=>p.id===e.placeId&&p.status==="recognised"),original=covered.find(r=>!r.journey&&r.placeId===e.placeId);
   rows.push({...base,placeId:place?.id||e.referenceId||e.id,name:e.name,title:e.name,status:"recognised",lat:place?.lat??e.referenceLat??original?.lat,lng:place?.lng??e.referenceLng??original?.lng,radius:place?.radius,boundary:place?.boundary,dimensionId:place?.dimensionId,manualReview:!e.routeInferred,manualEdit:!e.routeInferred,corrected:!e.routeInferred,...(e.routeInferred?{bestEstimate:true}:{}),internalMovement:movementWithin([{internalMovement:e.internalMovement||[]}],e.start,e.end),logged:e.sameLocation?[...new Map(covered.filter(r=>!r.journey).flatMap(r=>r.logged||[]).map(r=>[r.id,r])).values()]:original?.logged||[],suggestions:original?.suggestions||[]});
  }
 }
 rows.sort((a,b)=>a.start-b.start||a.end-b.end);
 if(recognise){const matches=recogniseRecurringRoutes(day,points,edits,places,rows,now).map(r=>({...r,kind:"stay",name:places.find(p=>p.id===r.placeId)?.name||r.route.name,sameLocation:true,internalMovement:movementWithin(rows.filter(x=>x.start<r.end&&x.end>r.start),r.start,r.end)}));if(matches.length)return applyAdventureEdits(day,rows.filter(r=>!r.journey),rows.filter(r=>r.journey),matches,places,points,now,false);}
 return {stays:rows.filter(r=>!r.journey),journeys:rows.filter(r=>r.journey)};
}
export function makeAdventureEdit(day,rows,draft,edits){
 if(!rows.length)throw Error("Select a record.");
 const oldStart=Math.min(...rows.map(r=>r.start)),oldEnd=Math.max(...rows.map(r=>r.end));
 const start=draft.kind==="journey"&&Number.isInteger(draft.start)?draft.start:oldStart,end=draft.kind==="journey"&&Number.isInteger(draft.end)?draft.end:oldEnd;
 const prior=edits.filter(e=>rows.some(r=>r.id===e.id)),originalStart=Math.min(oldStart,...prior.map(e=>coverage(e).start)),originalEnd=Math.max(oldEnd,...prior.map(e=>coverage(e).end));
 if(start>=oldEnd||end<=oldStart)throw Error("Corrected times must overlap the selected journey.");
 const range={start:Math.min(start,originalStart),end:Math.max(end,originalEnd)},previous=edits.filter(e=>e.day===day&&coverage(e).start>=range.start&&coverage(e).end<=range.end);
 return {id:"edited:"+day+":"+start+":"+end,day,start,end,...(start!==originalStart||end!==originalEnd?{originalStart,originalEnd}:{}),...(draft.railService?{railService:draft.railService}:{}),kind:draft.kind,mode:draft.mode,from:String(draft.from||"").trim().slice(0,100),to:String(draft.to||"").trim().slice(0,100),name:String(draft.name||"").trim().slice(0,100),placeId:draft.placeId||"",...(draft.kind==="stay"?{internalMovement:movementWithin(rows,start,end),...(Object.hasOwn(ROUTE_ACTIVITIES,draft.activityMode)?{activityMode:draft.activityMode}:{}),...(draft.route?{route:draft.route}:{})}:{}),previous};
}
// Split is an explicit correction of the boundary, retaining the current label
// in each part. Undo on either part restores the evidence for that interval.
export function splitAdventureRecord(day,row,minute,edits,now=Date.now()){
 if(!row||row.gap||row.ambiguous||row.reviewOnly||!Number.isInteger(minute)||minute<=row.start||minute>=row.end)throw Error("Choose a split time strictly inside the record.");
 const finish=new Date(day+"T00:00:00");finish.setMinutes(row.end);
 if(+finish>now)throw Error("Only completed records can be split.");
 const original=edits.find(e=>e.id===row.id&&e.day===day);
 if(row.manualEdit&&!original)throw Error("This correction changed. Select it again.");
 if(original&&(coverage(original).start!==row.start||coverage(original).end!==row.end))throw Error("Restore the original records first because this correction changed its original time range.");
 const rest=edits.filter(e=>e!==original),previous=original?.previous||[];
 if(previous.some(e=>coverage(e).start<minute&&coverage(e).end>minute))throw Error("Restore the original records first; an earlier correction crosses the split time.");
 if(rest.some(e=>e.day===day&&coverage(e).start<row.end&&coverage(e).end>row.start))throw Error("Another correction overlaps this record. Review it first.");
 const kind=row.journey?"journey":"stay";
 const make=(start,end,first)=>({
  id:"edited:"+day+":"+start+":"+end,day,start,end,kind,
  ...(row.journey?{mode:row.mode,from:first?row.from||"":"",to:first?"":row.to||""}:{name:row.name,placeId:original?.placeId||row.placeId||"",referenceId:row.placeId,referenceLat:row.lat,referenceLng:row.lng}),
  ...(kind==="stay"?{internalMovement:movementWithin([row],start,end),...(row.activityMode?{activityMode:row.activityMode}:{})}:{}),previous:previous.filter(e=>coverage(e).start>=start&&coverage(e).end<=end)
 });
 return saveAdventureEdit(saveAdventureEdit(rest,make(row.start,minute,true)),make(minute,row.end,false));
}
// Do not infer a pin from a gap, journey, ambiguous stay or a combined range.
export function newAdventurePlaceCoordinates(record,rows){
 if(rows.length!==1||record.gap||record.journey||record.ambiguous||!Number.isFinite(record.lat)||!Number.isFinite(record.lng))return "";
 const coordinates=record.lat.toFixed(6)+", "+record.lng.toFixed(6);
 return parseCoords(coordinates)?coordinates:"";
}
export function prepareNewAdventurePlace(draft,places,id){
 if(draft.kind!=="stay"||!draft.createPlace)throw Error("Choose a new location for this stay.");
 const name=String(draft.name||"").trim().slice(0,100),raw=String(draft.placeCoordinates||"").trim(),coords=raw?parseCoords(raw):null;
 if(!name)throw Error("Enter a location name.");
 if(raw&&!coords)throw Error("Enter valid latitude, longitude.");
 const existing=places.find(p=>p.status==="recognised"&&String(p.name).trim().toLowerCase()===name.toLowerCase()&&(!coords||!Number.isFinite(p.lat)||!Number.isFinite(p.lng)||distanceMetres(p,coords)<=50));
 if(existing)throw Error("This location already exists. Select it from Saved location.");
 if(!id||places.some(p=>p.id===id))throw Error("Could not create a unique place. Try again.");
 return {id,name,status:"recognised",radius:50,aliases:[],...(coords||{})};
}
export function journeyEndpoints(j,stays,places){
 const nameAt=(p)=>{if(!p)return "";const near=places.filter(s=>s.status==="recognised"&&distanceMetres(s,p)<=Math.max(75,Number(s.radius)||75)+35);return near.length===1?near[0].name:""};
 const before=stays.filter(s=>s.status==="recognised"&&s.end<=j.start&&j.start-s.end<=20).sort((a,b)=>b.end-a.end)[0];
 const after=stays.filter(s=>s.status==="recognised"&&s.start>=j.end&&s.start-j.end<=20).sort((a,b)=>a.start-b.start)[0];
 return {from:j.from||before?.name||nameAt(j.fromPoint||j.points?.[0]),to:j.to||after?.name||nameAt(j.toPoint||j.points?.at(-1))};
}

// Live recording can extend a row and change its generated ID. Only recover a
// selection if it still refers to one unambiguous overlapping record.
export function resolveAdventureSelection(rows,id,anchor){
 const exact=rows.find(r=>r.id===id);
 if(exact)return exact;
 if(!anchor||anchor.manualEdit)return null;
 const candidates=rows.filter(r=>{
  if(!!r.journey!==!!anchor.journey||!!r.gap!==!!anchor.gap||!!r.manualEdit!==!!anchor.manualEdit)return false;
  if(!r.journey&&!r.gap&&r.placeId!==anchor.placeId)return false;
  const overlap=Math.min(r.end,anchor.end)-Math.max(r.start,anchor.start);
  return overlap>0&&overlap>=(anchor.end-anchor.start)*.5;
 });
 return candidates.length===1?candidates[0]:null;
}

// Selection is deliberately exact: a background refresh must not expand a
// selected time range or silently replace a reference with another place.
export function sameLocationSelection(rows,anchors){
 const selected=anchors.map(a=>rows.find(r=>r.id===a.id&&r.start===a.start&&r.end===a.end&&r.placeId===a.placeId&&r.name===a.name&&!!r.gap===!!a.gap&&!!r.journey===!!a.journey&&(!r.journey||r.mode===a.mode&&r.from===a.from&&r.to===a.to)));
 return selected.every(Boolean)?selected:null;
}
export function canReferenceLocation(row){
 return !!row&&!row.gap&&!row.journey&&!row.ambiguous&&!row.reviewOnly&&row.status==="recognised"&&!!row.placeId&&!!String(row.name||"").trim();
}
export function applySameLocationSelection(day,rows,anchors,places,edits,now=Date.now()){
 const selected=sameLocationSelection(rows,anchors);
 if(!selected||selected.length<2||new Set(selected.map(r=>r.id)).size!==selected.length)throw Error("Select at least two unchanged location records.");
 const reference=selected[0];
 if(!canReferenceLocation(reference))throw Error("Select a recognised or confirmed named location first.");
 if(selected.some(r=>!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.start<0||r.end>1440||r.end<=r.start))throw Error("Select valid location, movement or gap records.");
 const saved=places.find(p=>p.id===reference.placeId&&p.status==="recognised");
 if(!saved&&!reference.manualEdit)throw Error("The reference place is no longer saved. Select it again.");
 const name=reference.name;
 const ordered=selected.slice().sort((a,b)=>a.start-b.start),groups=[];
 for(const row of ordered){
  const last=groups.at(-1);
  if(last&&row.start<last.end)throw Error("Selected records overlap. Refresh the timeline.");
  const end=new Date(day+"T00:00:00");end.setMinutes(row.end);
  if(!Number.isFinite(+end)||+end>now)throw Error("Only completed time ranges can be confirmed.");
  if(last&&last.end===row.start){last.end=row.end;last.rows.push(row);}
  else groups.push({start:row.start,end:row.end,rows:[row]});
 }
 // Mixed movement must be explicitly selected and enclosed by stays.
 // Only adjacent selected records merge. A journey, stay or unselected gap
 // between selected records stays untouched. Persist all changes atomically.
 if(selected.some(r=>r.journey)&&(groups.length!==1||groups[0].rows[0].journey||groups[0].rows.at(-1).journey||groups[0].rows[0].gap||groups[0].rows.at(-1).gap))throw Error("Select all consecutive records, with a location at both ends of the internal movement.");
 let next=edits;
 for(const group of groups){
  if(group.rows.length===1&&group.rows[0].id===reference.id)continue;
  if(rows.some(r=>r.start<group.end&&r.end>group.start&&!group.rows.some(s=>s.id===r.id)))throw Error("An unselected record overlaps this selection.");
  const edit=makeAdventureEdit(day,group.rows,{kind:"stay",name,placeId:saved?.id||""},next);
  Object.assign(edit,{sameLocation:true,internalMovement:movementWithin(group.rows,group.start,group.end),referenceId:reference.placeId,referenceLat:saved?.lat??reference.lat,referenceLng:saved?.lng??reference.lng});
  next=saveAdventureEdit(next,edit);
 }
 return next;
}

// A combined journey is a single contiguous time interval. Explicitly select
// every intervening record so an unselected stay cannot be swallowed.
export function journeySelectionRange(rows,anchors){
 const selected=sameLocationSelection(rows,anchors);
 if(!selected||selected.length<2||new Set(selected.map(r=>r.id)).size!==selected.length||!selected[0].journey)throw Error("Select a journey first, then the other records.");
 if(selected.some(r=>!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.start<0||r.end>1440||r.end<=r.start))throw Error("Invalid selected time range.");
 const ordered=selected.slice().sort((a,b)=>a.start-b.start||a.end-b.end),start=ordered[0].start,end=Math.max(...ordered.map(r=>r.end));
 let until=ordered[0].end,prior=ordered[0];
 for(const r of ordered.slice(1)){
  const delta=r.start-until;
  // Allow only tiny rounding overlaps or missing time between travel pieces.
  // A selected recognised stop must still meet its neighbours exactly.
  if(delta!==0&&(!prior.journey||!r.journey||Math.abs(delta)>2||r.end<=until))throw Error("Select every record between the journey fragments, including gaps.");
  until=Math.max(until,r.end);prior=r;
 }
 if(rows.some(r=>r.start<end&&r.end>start&&!selected.some(s=>s.id===r.id)&&!(r.gap&&r.end-r.start<=2&&ordered.some((p,i)=>i>0&&p.journey&&ordered[i-1].journey&&r.start>=ordered[i-1].end&&r.end<=p.start))))throw Error("Select every record between the journey fragments, including gaps.");
 return {selected,ordered,start,end,includesStay:ordered.some(r=>!r.journey&&!r.gap&&r.status==="recognised")};
}
export function journeySelectionDraft(rows,anchors,stays,places){
 const range=journeySelectionRange(rows,anchors),first=range.ordered[0],last=range.ordered.at(-1);
 const ends=journeyEndpoints({start:range.start,end:range.end,points:range.ordered.flatMap(r=>r.points||[])},stays,places);
 return {...range,mode:anchors[0].mode,from:first.journey&&first.from?first.from:ends.from,to:last.journey&&last.to?last.to:ends.to};
}
export function applySameJourneySelection(day,rows,anchors,draft,edits,now=Date.now()){
 const {ordered,end}=journeySelectionRange(rows,anchors);
 const finish=new Date(day+"T00:00:00");finish.setMinutes(end);
 if(!Number.isFinite(+finish)||+finish>now)throw Error("Only completed time ranges can be confirmed.");
 const edit=makeAdventureEdit(day,ordered,{kind:"journey",mode:draft.mode,from:draft.from,to:draft.to},edits);
 const journeys=ordered.filter(r=>r.journey),points=journeys.flatMap(r=>r.points||[]);
 // Learn only from complete, non-overlapping GPS examples.
 const contiguous=journeys.length===ordered.length&&journeys.every((r,i)=>r.points?.length>=2&&Number.isFinite(r.distance)&&r.distance>0&&(!i||journeys[i-1].end<=r.start&&r.start-journeys[i-1].end<=2&&journeys[i-1].points.at(-1).t<=r.points[0].t));
 if(contiguous&&points.length>=4){
  const distance=journeys.reduce((n,r)=>n+r.distance,0),seconds=(points.at(-1).t-points[0].t)/1000;
  if(seconds>0){const learned=saveJourneyCorrection([],{...edit,points,distance,averageSpeed:distance/seconds*3.6},draft.mode)[0];if(learned?.profile)edit.learning=learned;}
 }
 return saveAdventureEdit(edits,edit);
}

export function applyRecurringRouteSelection(day,rows,anchors,places,edits,points,{name,activityMode="unknown"},now=Date.now()){
 const selected=sameLocationSelection(rows,anchors);if(!selected||!selected.length||new Set(selected.map(r=>r.id)).size!==selected.length||!canReferenceLocation(selected[0]))throw Error("Select the saved location first.");
 const place=places.find(p=>p.id===selected[0].placeId&&p.status==="recognised");if(!place)throw Error("Choose a saved location first.");
 if(!Object.hasOwn(ROUTE_ACTIVITIES,activityMode))throw Error("Choose a valid activity.");
 const ordered=selected.slice().sort((a,b)=>a.start-b.start),start=ordered[0].start,end=ordered.at(-1).end;
 if(ordered.some((r,i)=>i&&r.start!==ordered[i-1].end)||rows.some(r=>r.start<end&&r.end>start&&!ordered.some(s=>s.id===r.id)))throw Error("Select every consecutive record for one route. Separate visits can share a location without merging.");
 const route=learnRecurringRoute({day,start,end,placeId:place.id,name,points,edits,now}),edit=makeAdventureEdit(day,ordered,{kind:"stay",name:place.name,placeId:place.id,route,activityMode},edits);
 return saveAdventureEdit(edits,{...edit,sameLocation:true,internalMovement:movementWithin(ordered,start,end)});
}
