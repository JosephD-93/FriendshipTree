// Shared, conservative recognition pass. Raw observations are never modified.
const overlap=(a,b)=>Math.min(a.end,b.end)>Math.max(a.start,b.start);
const supported=j=>!!(j.learned||j.evidence)&&!["unknown","vehicle"].includes(j.mode);
export function resolveSupportedJourneys(journeys=[],stays=[]){
 const out=[];
 for(const j of journeys.slice().sort((a,b)=>a.start-b.start||a.end-b.end)){
  const a=out.at(-1),gap=a?j.start-a.end:Infinity;
  // Only join compatible evidence-supported fragments of the same journey.
  // No intervening stay, explicit correction, or overlapping GPS samples.
  const pointsA=a?.points||[],pointsB=j.points||[];
  const ordered=pointsA.length&&pointsB.length&&pointsA.at(-1).t<=pointsB[0].t;
  if(a&&gap>=0&&gap<=2&&a.mode===j.mode&&supported(a)&&supported(j)&&!a.corrected&&!j.corrected&&!a.manualEdit&&!j.manualEdit&&a.source!=="google-maps-timeline"&&j.source!=="google-maps-timeline"&&ordered&&!stays.some(s=>overlap(s,{start:a.start,end:j.end}))&&Number.isFinite(a.distance)&&Number.isFinite(j.distance)){
   const parts=[...(a.recognitionParts||[a.id]),...(j.recognitionParts||[j.id])];
   out[out.length-1]={...a,id:"supported:"+parts.join("|"),end:j.end,to:j.to,points:[...new Map([...pointsA,...pointsB].map(p=>[p.t,p])).values()],distance:a.distance+j.distance,averageSpeed:null,recognitionParts:parts,recognitionReason:"Compatible transport evidence; no intervening stay",estimatedGapMinutes:(a.estimatedGapMinutes||0)+gap};
  }else out.push(j);
 }
 return out;
}
export function recognitionSummary({stays=[],journeys=[],edits=[],day,now=Date.now()}={}){
 const rows=[...stays,...journeys].sort((a,b)=>a.start-b.start||a.end-b.end);
 const end=new Date(day+"T00:00:00");end.setMinutes(1440);
 const limit=+end<=now?1440:Math.max(0,Math.min(1440,Math.floor((now-+new Date(day+"T00:00:00"))/60000)));
 const entries=[];
 for(const r of rows){
  if(r.start>=limit||r.end>limit)continue;
  const reasons=[];
  if(r.manualEdit||r.manualReview||r.corrected)reasons.push("Explicit correction");
  if(r.wifiEvidence)reasons.push("Linked Wi-Fi");
  if(r.walletEvidence)reasons.push("Merchant payment notification");
  if(r.siteContinuity)reasons.push("Same-place continuity");
  if(r.schoolEvidence)reasons.push("Matches linked school timetable (supporting evidence)");
  if(r.learned)reasons.push("Matched previously confirmed journeys");
  if(r.evidence)reasons.push(r.evidence);
  if(r.recognitionReason)reasons.push(r.recognitionReason);
  if(r.journey&&r.points?.length)reasons.push("Recorded GPS movement");
  if(!r.journey&&r.fragments?.length)reasons.push("Recorded location fragments");
  const conflict=rows.some(o=>o.id!==r.id&&overlap(o,r));
  const review=conflict||r.bestEstimate||r.ambiguous||r.reviewOnly||(r.journey?["unknown","vehicle"].includes(r.mode):r.status!=="recognised");
  entries.push({id:r.id,start:r.start,end:r.end,name:r.name||"Unidentified",review:!!review,reasons:[...new Set([...reasons,...(conflict?["Overlapping records — review required"]:[])])],recordedMinutes:r.recordedMinutes,estimatedGapMinutes:r.estimatedGapMinutes});
 }
 return {entries,review:entries.filter(r=>r.review).length,combined:rows.filter(r=>r.recognitionParts?.length>1||r.siteContinuity).length,learned:rows.filter(r=>r.learned).length,corrections:edits.filter(e=>e.day===day).length};
}

 // Observations are shown whether or not they affected a classification.
 export function recordedEvidenceForDay(day,travel={},wallet=[],places=[],now=Date.now()){
  const begin=+new Date(day+"T00:00:00"),endDate=new Date(day+"T00:00:00");endDate.setDate(endDate.getDate()+1);
  const end=Math.min(+endDate,now),minute=t=>t>=+endDate?1440:new Date(t).getHours()*60+new Date(t).getMinutes();
  const rows=[];
  const add=(source,label,start,finish,placeId)=>{if(!Number.isFinite(start)||!Number.isFinite(finish)||finish<=start||start>=end||finish<=begin)return;rows.push({source,label,start:minute(Math.max(begin,start)),end:Math.min(1440,minute(Math.min(+endDate,finish))),startMs:Math.max(begin,start),endMs:Math.min(end,finish),placeId});};
  for(const i of travel?.wifi?.intervals||[]){const link=travel.wifi.links?.[i.link];if(!link||link.placeId!==i.placeId)continue;const place=places.find(p=>p.id===i.placeId);add("wifi","Wi-Fi: "+(link.name||"Linked network")+" → "+(place?.name||"Saved place"),i.start,i.end,i.placeId);}
  for(const i of travel?.nativeIntervals||travel?.intervals||[])add(i.source==="google-fit-takeout"?"fit":i.mode==="car"?"bluetooth":"motion",i.source==="google-fit-takeout"?"Historical Fit: "+i.mode:i.mode==="car"?"Linked car Bluetooth":"Android motion: "+i.mode,i.start,i.end);
  for(const i of travel?.fitIntervals||[])add("fit","Historical Fit: "+i.mode,i.start,i.end);
  for(const w of wallet||[])if(Number.isFinite(w.t)&&w.t>=begin&&w.t<end&&typeof w.merchant==="string")rows.push({source:"wallet",label:"Wallet: "+w.merchant,start:minute(w.t),end:minute(w.t),startMs:w.t,endMs:w.t});
  return rows.sort((a,b)=>a.startMs-b.startMs);
 }

 // Shared association of observations with a displayed location or journey.
 // A temporal match is not necessarily proof, so keep the relationship explicit.
 export function observationsForRecord(day,record,observations=[],payments=[]){
  const a=new Date(day+"T00:00:00"),b=new Date(a);a.setMinutes(record.start);b.setMinutes(record.end);
  const related=observations.filter(o=>o.source!=="wallet"&&o.startMs<+b&&o.endMs>+a&&(record.journey?o.source==="bluetooth"||o.source==="motion"||o.source==="fit":o.source==="wifi"||o.source==="motion"||o.source==="fit"));
  const rows=related.map(o=>({label:o.label,start:o.start,end:o.end,relationship:o.source==="wifi"?o.placeId===record.placeId?"Matching saved place":"Different or unidentified place":o.source==="bluetooth"&&record.carBookended?"Supports car continuity; connection gap inferred":o.source==="bluetooth"&&record.carCoverage?"Supports car classification":"Overlapping observation, not proof"}));
  if(!record.journey)for(const p of payments.filter(p=>p.stayId===record.id))rows.push({label:"Wallet: "+p.merchant,start:p.minute,end:p.minute,relationship:p.supported?"GPS and saved place agree":record.walletEvidence?"Payment used to estimate this stay; not proof of exact location or duration":"Nearby in time; not proof of visit"});
  return rows;
 }
