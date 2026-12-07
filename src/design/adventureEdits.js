import {JOURNEY_MODES} from "./adventureModel.js";
import {distanceMetres,readArray} from "./locationHistory.js";
export const ADVENTURE_EDITS_KEY="ft_adventure_edits_v1",ADVENTURE_EDITS_EVENT="ft-adventure-edits-changed";
export function readAdventureEdits(storage){return readArray(storage,ADVENTURE_EDITS_KEY)}
export function saveAdventureEdit(edits,edit){
 if(!edit.day||!Number.isInteger(edit.start)||!Number.isInteger(edit.end)||edit.start<0||edit.end>1440||edit.start>=edit.end||!["stay","journey"].includes(edit.kind))throw Error("Invalid record range.");
 if(edit.kind==="journey"&&!Object.hasOwn(JOURNEY_MODES,edit.mode))throw Error("Choose a transport method.");
 if(edit.kind==="stay"&&!String(edit.name||"").trim())throw Error("Choose or name a location.");
 if(edits.some(e=>e.day===edit.day&&e.id!==edit.id&&e.start<edit.end&&e.end>edit.start&&(e.start<edit.start||e.end>edit.end)))throw Error("Include the entire previously corrected record when joining.");
 return [...edits.filter(e=>e.id!==edit.id&&!(e.day===edit.day&&e.start>=edit.start&&e.end<=edit.end)),edit];
}
export function undoAdventureEdit(edits,id){
 const edit=edits.find(e=>e.id===id);
 return edit?[...edits.filter(e=>e.id!==id),...(edit.previous||[])]:edits;
}
export function applyAdventureEdits(day,stays,journeys,edits,places=[],points=[]){
 let rows=[...stays,...journeys];
 for(const e of edits.filter(e=>e.day===day).sort((a,b)=>a.start-b.start)){
  const covered=rows.filter(r=>r.start<e.end&&r.end>e.start);
  rows=rows.flatMap(r=>{
   if(r.end<=e.start||r.start>=e.end)return [r];
   const clip=(start,end)=>{
    const p=(r.points||[]).filter(p=>{const d=new Date(p.t),m=d.getHours()*60+d.getMinutes();return m>=start&&m<=end});
    return {...r,id:r.id+":clip:"+start+":"+end,start,end,...(r.journey?{points:p,distance:null,averageSpeed:null}:{}),suggestions:(r.suggestions||[]).filter(x=>x.start>=start&&x.end<=end)};
   };
   return [...(r.start<e.start?[clip(r.start,e.start)]:[]),...(r.end>e.end?[clip(e.end,r.end)]:[])];
  });
  const base={id:e.id,day,start:e.start,end:e.end,manualEdit:true,finished:true,logged:[],suggestions:[],overlapping:[],fragments:covered.flatMap(r=>r.fragments||[]),corrected:true};
  if(e.kind==="journey"){
   const recorded=covered.filter(r=>r.journey&&r.start>=e.start&&r.end<=e.end);
   const ps=points.filter(p=>{const d=new Date(p.t),m=d.getHours()*60+d.getMinutes();return m>=e.start&&m<=e.end});
   const distance=recorded.some(r=>Number.isFinite(r.distance))?recorded.reduce((n,r)=>n+(r.distance||0),0):null;
   rows.push({...base,journey:true,mode:e.mode,name:e.from&&e.to?e.from+" → "+e.to:JOURNEY_MODES[e.mode],from:e.from,to:e.to,points:ps,distance,averageSpeed:null});
  }else{
   const place=places.find(p=>p.id===e.placeId&&p.status==="recognised"),original=covered.find(r=>!r.journey&&r.placeId===e.placeId);
   rows.push({...base,placeId:place?.id||e.id,name:e.name,title:e.name,status:"recognised",lat:place?.lat??original?.lat,lng:place?.lng??original?.lng,manualReview:true,logged:original?.logged||[],suggestions:original?.suggestions||[]});
  }
 }
 rows.sort((a,b)=>a.start-b.start||a.end-b.end);
 return {stays:rows.filter(r=>!r.journey),journeys:rows.filter(r=>r.journey)};
}
export function makeAdventureEdit(day,rows,draft,edits){
 if(!rows.length)throw Error("Select a record.");
 const start=Math.min(...rows.map(r=>r.start)),end=Math.max(...rows.map(r=>r.end)),previous=edits.filter(e=>e.day===day&&e.start>=start&&e.end<=end);
 return {id:"edited:"+day+":"+start+":"+end,day,start,end,kind:draft.kind,mode:draft.mode,from:String(draft.from||"").trim().slice(0,100),to:String(draft.to||"").trim().slice(0,100),name:String(draft.name||"").trim().slice(0,100),placeId:draft.placeId||"",previous};
}
export function journeyEndpoints(j,stays,places){
 const nameAt=(p)=>{if(!p)return "";const near=places.filter(s=>s.status==="recognised"&&distanceMetres(s,p)<=Math.max(75,Number(s.radius)||75)+35);return near.length===1?near[0].name:""};
 const before=stays.filter(s=>s.status==="recognised"&&s.end<=j.start&&j.start-s.end<=20).sort((a,b)=>b.end-a.end)[0];
 const after=stays.filter(s=>s.status==="recognised"&&s.start>=j.end&&s.start-j.end<=20).sort((a,b)=>a.start-b.start)[0];
 return {from:j.from||before?.name||nameAt(j.points?.[0]),to:j.to||after?.name||nameAt(j.points?.at(-1))};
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
