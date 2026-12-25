import {applyJournalLocationEvidence} from "./journalLocationEvidence.js";
import {applyPhotoLocationEvidence} from "./photoLocationEvidence.js";
import {distanceMetres} from "./locationHistory.js";
import {calendarDateKey} from "./calendarWeek.js";
import {JOURNEY_MODES} from "./adventureModel.js";
const normal=s=>String(s||"").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const overlaps=(a,b)=>a.start<b.end&&b.start<a.end;
const known=r=>r.status==="recognised"&&!r.ambiguous&&!r.reviewOnly;
const locked=r=>r.manualEdit||r.manualReview||r.corrected||r.source==="google-maps-timeline";
const hasCoords=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lng);
const ordered=rows=>rows.slice().sort((a,b)=>a.start-b.start||a.end-b.end);
const minute=t=>{const d=new Date(t);return d.getHours()*60+d.getMinutes()};
const at=(day,m)=>{const d=new Date(day+"T00:00:00");d.setMinutes(m);return +d};
const sameName=(a,b)=>{a=normal(a);b=normal(b);return !!a&&!!b&&(a===b||a.length>=4&&b.startsWith(a+" ")||b.length>=4&&a.startsWith(b+" "))};
const nearby=(p,q)=>distanceMetres(p,q)<=Math.min(500,Math.max(50,Number(p.radius)||75))+Math.max(30,Math.min(150,q.accuracy||50));
const baseFields={logged:[],suggestions:[],overlapping:[],fragments:[],bestEstimate:true,modelInferred:true,finished:true};
function clip(r,start,end){return {...r,id:r.id+":estimate:"+start+":"+end,start,end,fragments:(r.fragments||[]).map(f=>({...f,start:Math.max(start,f.start),end:Math.min(end,f.end)})).filter(f=>f.end>f.start),suggestions:(r.suggestions||[]).filter(s=>s.start>=start&&s.end<=end)};}
function merchantPlace(payment,places,points,stay){
 const candidates=places.filter(p=>p.status==="recognised"&&sameName(payment.merchant,p.name));
 const local=points.filter(p=>hasCoords(p)&&Number.isFinite(p.t)&&Math.abs(p.t-payment.t)<=8*60000&&Number.isFinite(p.accuracy)&&p.accuracy>0&&p.accuracy<=150);
 const strong=local.filter(p=>p.accuracy<=45&&Math.abs(p.t-payment.t)<=2*60000);
 const supported=candidates.filter(p=>local.some(q=>nearby(p,q))||hasCoords(stay)&&nearby(p,stay));
 const place=supported.length===1?supported[0]:supported.length===0&&candidates.length===1?candidates[0]:null;
 if(place&&hasCoords(place)&&strong.length&&strong.every(q=>!nearby(place,q)))return {conflict:true};
 if(candidates.length>1&&!place)return {conflict:true};
 return {place,point:local.slice().sort((a,b)=>Math.abs(a.t-payment.t)-Math.abs(b.t-payment.t)||a.accuracy-b.accuracy)[0]};
}
function modeForGap(day,start,end,motion){
 const scores=new Map();
 for(const m of motion){if(!Object.hasOwn(JOURNEY_MODES,m.mode)||m.mode==="unknown")continue;const overlap=Math.max(0,Math.min(at(day,end),m.end)-Math.max(at(day,start),m.start));scores.set(m.mode,(scores.get(m.mode)||0)+overlap);}
 const ranked=[...scores].sort((a,b)=>b[1]-a[1]);return ranked[0]?.[1]>=(end-start)*30000&&(!ranked[1]||ranked[0][1]>ranked[1][1]*1.5)?ranked[0][0]:"unknown";
}
const anchor=r=>!r.journey&&!r.ambiguous&&!r.reviewOnly&&(!r.journalEvidence||r.walletEvidence||r.photoEvidence||r.fragments?.length||!r.bestEstimate)&&(known(r)||r.walletEvidence)&&!!r.placeId;
// Display-layer only: no new GPS, merchant links, saved places, or manual corrections.
export function bestEstimateDay({day,stays=[],journeys=[],places=[],points=[],wallet=[],photos=[],journalStatements=[],motion=[],edits=[],reviews=[],now=Date.now()}){
 const protectedRows=[...edits,...reviews].filter(r=>r.day===day).map(r=>({...r,start:Math.min(r.start,r.originalStart??r.start),end:Math.max(r.end,r.originalEnd??r.end)}));
 const limit=now>=at(day,1440)?1440:now<at(day,0)?0:minute(now);
 const payments=wallet.filter(p=>Number.isFinite(p.t)&&p.t<now&&calendarDateKey(new Date(p.t))===day&&typeof p.merchant==="string"&&normal(p.merchant)).sort((a,b)=>a.t-b.t);
 const blocked=r=>protectedRows.some(p=>overlaps(p,r));
 let ss=applyPhotoLocationEvidence({day,photos,places,points,stays:ordered(stays),journeys,blocked,limit}),js=ordered(journeys);
 for(const p of payments){
  const m=minute(p.t),instant={start:m,end:m+1};
  if(m>=limit||blocked(instant)||js.some(j=>overlaps(j,instant)))continue;
  const current=ss.filter(s=>overlaps(s,instant));
  if(current.some(locked)||current.length>1)continue;
  const stay=current[0],match=merchantPlace(p,places,points,stay);
  if(match.conflict)continue;
  const place=match.place;
  if(stay&&known(stay)){
   if(place?.id===stay.placeId||sameName(stay.name,p.merchant))ss=ss.map(s=>s===stay?{...s,walletEvidence:true,recognitionReason:s.recognitionReason||"Payment supports recorded location"}:s);
   continue;
  }
  if(stay?.ambiguous&&stay.alternatives?.some(a=>a.status==="recognised"&&a.id!==place?.id))continue;
  // Expand to an existing uncertain stay only when its approximate location agrees.
  const agrees=stay&&place&&hasCoords(stay)&&nearby(place,stay)&&stay.end-stay.start<=60;
  const wanted=agrees?{start:stay.start,end:stay.end}:{start:Math.max(0,m-2),end:Math.min(limit,m+3)};
  const barriers=[...ss.filter(s=>s!==stay),...js,...protectedRows];
  let start=Math.max(wanted.start,stay?.start??0),end=Math.min(wanted.end,stay?.end??limit);
  for(const r of barriers){if(r.end<=m)start=Math.max(start,r.end);else if(r.start>m)end=Math.min(end,r.start);else if(overlaps(r,instant)){end=start;break;}}
  if(end<=start||blocked({start,end}))continue;
  const name=place?.name||p.merchant.trim(),coords=place&&hasCoords(place)?{lat:place.lat,lng:place.lng,radius:place.radius,boundary:place.boundary}:!place&&match.point?{lat:match.point.lat,lng:match.point.lng,locationEstimated:true}:{};
  const id=place?.id||"wallet-merchant:"+normal(p.merchant);
  if(stay)ss=ss.flatMap(s=>s!==stay?[s]:[...(s.start<start?[clip(s,s.start,start)]:[]),...(s.end>end?[clip(s,end,s.end)]:[])]);
  ss=ordered([...ss,{...baseFields,...coords,id:day+":wallet:"+m+":"+id,day,start,end,placeId:id,name,title:name,status:place?"recognised":"unknown",walletEvidence:true,recognitionReason:agrees?"Payment and approximate GPS support this stay":place?"Payment matches a saved merchant; duration estimated":"Merchant notification; location and duration estimated",fragments:stay?.fragments||[]}]);
 }
 ss=applyJournalLocationEvidence({day,stays:ss,journeys:js,statements:journalStatements,points,blocked,limit});
 // A very short unidentified arrival fragment can belong to the immediately
 // following saved stay even though it has only one recognised stay anchor.
 ss=stitchArrivalStays({day,stays:ss,journeys:js,places,points,motion,payments,blocked,limit});
 // Connect matching compatible journey fragments across missing GPS (max 20 min).
 const joined=[];
 for(const j of js){
  const a=joined.at(-1),gap=a?j.start-a.end:Infinity;
  const compatible=a&&(a.mode===j.mode||a.mode==="unknown"||j.mode==="unknown"||a.mode==="vehicle"&&["car","bus","train"].includes(j.mode)||j.mode==="vehicle"&&["car","bus","train"].includes(a.mode));
  const paymentBetween=a&&payments.some(p=>minute(p.t)>=a.end&&minute(p.t)<j.start);
  if(a&&gap>=0&&gap<=20&&compatible&&(!(a.points?.length&&j.points?.length)||a.points.at(-1).t<=j.points[0].t)&&!locked(a)&&!locked(j)&&!paymentBetween&&!blocked({start:a.start,end:j.end})&&!ss.some(s=>overlaps(s,{start:a.start,end:j.end}))){
   const mode=a.mode==="unknown"||a.mode==="vehicle"&&j.mode!=="unknown"?j.mode:a.mode;
   joined[joined.length-1]={...a,id:day+":estimated-journey:"+a.start+":"+j.end,end:j.end,mode,name:JOURNEY_MODES[mode],to:j.to,points:[...(a.points||[]),...(j.points||[])],distance:Number.isFinite(a.distance)&&Number.isFinite(j.distance)?a.distance+j.distance:null,averageSpeed:null,bestEstimate:true,recognitionReason:"Compatible movement fragments joined through a GPS gap",estimatedGapMinutes:(a.estimatedGapMinutes||0)+(j.estimatedGapMinutes||0)+gap};
  }else joined.push(j);
 }
 js=joined;
 // Fill bounded blank intervals between place anchors; never extrapolate into
 // the start/end of the day or silently erase an intervening observation.
 const added=[];
 for(let i=1;i<ss.length;i++){
  const a=ss[i-1],b=ss[i],start=a.end,end=b.start,gap=end-start,range={start,end};
  if(!anchor(a)||!anchor(b)||gap<=0||gap>120||end>limit||blocked(range)||payments.some(p=>minute(p.t)>=start&&minute(p.t)<end))continue;
  const inGap=js.filter(j=>overlaps(j,range));
  if(inGap.length){
   // A single compatible observed journey can be connected to both place anchors.
   // Keep its real distance and GPS points; only the missing times are estimated.
   const j=inGap[0];
   if(inGap.length===1&&a.placeId!==b.placeId&&!locked(j)&&j.start>=start&&j.end<=end&&j.start-start<=20&&end-j.end<=20&&(j.start>start||j.end<end)&&(!j.from||sameName(j.from,a.name))&&(!j.to||sameName(j.to,b.name))){
    js=js.map(r=>r!==j?r:{...j,id:day+":estimated-journey:"+start+":"+end,start,end,from:a.name,to:b.name,name:a.name+" → "+b.name,bestEstimate:true,averageSpeed:null,estimatedGapMinutes:(j.estimatedGapMinutes||0)+j.start-start+end-j.end,recognitionReason:"Observed travel connected to adjacent location anchors; missing times estimated"});
   }
   continue;
  }
  if(a.placeId===b.placeId){
   if(gap>90||!(a.walletEvidence||b.walletEvidence)||motion.some(m=>["car","vehicle","cycling","running","train","bus"].includes(m.mode)&&m.start<at(day,end)&&m.end>at(day,start)))continue;
   const place=places.find(p=>p.id===a.placeId)||a;
   if(hasCoords(place)&&points.some(p=>p.t>=at(day,start)&&p.t<at(day,end)&&p.accuracy>0&&p.accuracy<=45&&distanceMetres(place,p)>Math.max(150,(place.radius||75)+p.accuracy+50)))continue;
   added.push({...baseFields,id:day+":estimated-stay:"+start+":"+end,day,start,end,placeId:a.placeId,name:a.name,title:a.name,status:a.status,lat:a.lat,lng:a.lng,walletEvidence:true,recognitionReason:"Matching locations on either side of a gap, supported by payment"});
  }else{
   if(hasCoords(a)&&hasCoords(b)&&distanceMetres(a,b)<50)continue;
   const mode=modeForGap(day,start,end,motion);
   js.push({id:day+":estimated-journey:"+start+":"+end,day,start,end,journey:true,mode,name:a.name+" → "+b.name,from:a.name,to:b.name,points:[],distance:null,averageSpeed:null,bestEstimate:true,estimatedGapMinutes:gap,recognitionReason:"Travel inferred between two location anchors; times and route unverified"});
  }
 }
 const combined=[];
 for(const s of ordered([...ss,...added])){
  const a=combined.at(-1);
  if(a&&a.end===s.start&&anchor(a)&&anchor(s)&&a.placeId===s.placeId&&(a.bestEstimate||s.bestEstimate)&&!locked(a)&&!locked(s)&&!blocked({start:a.start,end:s.end})&&!js.some(j=>overlaps(j,{start:a.start,end:s.end}))){
   combined[combined.length-1]={...a,id:day+":estimated-stay:"+a.start+":"+s.end+":"+a.placeId,end:s.end,bestEstimate:true,modelInferred:true,walletEvidence:a.walletEvidence||s.walletEvidence,recognitionReason:"Same location joined using payment and location evidence",fragments:[...(a.fragments||[]),...(s.fragments||[])],logged:[...(a.logged||[]),...(s.logged||[])],suggestions:[...(a.suggestions||[]),...(s.suggestions||[])],overlapping:[...(a.overlapping||[]),...(s.overlapping||[])]};
  }else combined.push(s);
 }
 return {stays:combined,journeys:ordered(js)};
}

export function stitchArrivalStays({day,stays=[],journeys=[],places=[],points=[],motion=[],payments=[],blocked=()=>false,limit=1440}){
 const rows=ordered(stays),out=[];
 for(let i=0;i<rows.length;i++){
  const u=rows[i],s=rows[i+1],range={start:u.start,end:u.end};
  if(!s||known(u)||locked(u)||locked(s)||u.walletEvidence||u.photoEvidence||u.journalEvidence||!known(s)||u.end!==s.start||u.end-u.start>10||u.end<=u.start||s.end>limit||blocked({start:u.start,end:s.end})||rows.some(r=>r!==u&&r!==s&&overlaps(r,{start:u.start,end:s.end}))||journeys.some(j=>overlaps(j,range))){out.push(u);continue}
  const place=places.find(p=>p.id===s.placeId&&p.status==="recognised");
  const arrival=journeys.filter(j=>j.end===u.start).at(-1);
  if(!place||!arrival||u.alternatives?.some(p=>p.status==="recognised"&&p.id!==place.id)||u.ambiguous||arrival.to&&!sameName(arrival.to,place.name)){out.push(u);continue}
  const endpoint=arrival.points?.at(-1),strongEndpoint=hasCoords(place)&&hasCoords(endpoint)&&Number.isFinite(endpoint.accuracy)&&endpoint.accuracy>0&&endpoint.accuracy<=45;
  const support=!!(arrival.to&&sameName(arrival.to,place.name))||strongEndpoint&&nearby(place,endpoint)||s.wifiEvidence;
  const conflict=hasCoords(place)&&(hasCoords(u)&&!nearby(place,{...u,accuracy:u.meanAccuracy||u.accuracy||35})||strongEndpoint&&!nearby(place,endpoint)||points.some(p=>hasCoords(p)&&p.t>=at(day,u.start)&&p.t<at(day,u.end)&&p.accuracy>0&&p.accuracy<=45&&!nearby(place,p)));
  if(!support||conflict||motion.some(m=>["vehicle","car","cycling","running","train","bus"].includes(m.mode)&&m.start<at(day,u.end)&&m.end>at(day,u.start))||payments.some(p=>minute(p.t)>=u.start&&minute(p.t)<u.end&&!sameName(p.merchant,place.name))){out.push(u);continue}
  out.push({...s,id:day+":arrival-stay:"+s.placeId+":"+u.start+":"+s.end,start:u.start,startMs:undefined,bestEstimate:true,modelInferred:true,siteContinuity:true,estimatedGapMinutes:(s.estimatedGapMinutes||0)+u.end-u.start,recognitionReason:"Short unidentified arrival before matching location evidence; arrival time estimated",fragments:s.fragments?.length?s.fragments:[{start:s.start,end:s.end,source:s.source,placeId:s.placeId}],logged:[...(u.logged||[]),...(s.logged||[])],overlapping:[...(u.overlapping||[]),...(s.overlapping||[])]});
  i++;
 }
 return out;
}
