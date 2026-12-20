import {socialEvidenceLabel} from "./phoneEvidence.js";
export function reviewState(r){
 if(r.gap)return "unidentified";
 if(r.ambiguous||r.reviewOnly)return "uncertain";
 if(r.manualEdit||r.manualReview||r.corrected)return "confirmed";
 if(r.bestEstimate)return "uncertain";
 if(r.journey)return ["unknown","vehicle"].includes(r.mode)?"uncertain":"inferred";
 return r.status==="recognised"?"inferred":"unidentified";
}
export const needsReview=r=>!r.gap&&r.finished!==false&&["uncertain","unidentified"].includes(reviewState(r));
export function recordSources(r){
 const ids=new Set(),e=String(r.evidence||"");
 if(r.points?.length||["device-location","inferred-route"].includes(r.source)||r.fragments?.some(f=>["device-location","inferred-route"].includes(f.source)))ids.add("gps");
 if(r.walletEvidence)ids.add("wallet");
 if(r.photoEvidence)ids.add("photo");
 if(r.journalEvidence)ids.add("journal");
 if(r.wifiEvidence||r.fragments?.some(f=>f.source==="wifi-connection"))ids.add("wifi");
 if(r.carBookended||r.carCoverage>0||/bluetooth/i.test(e))ids.add("bluetooth");
 if(/Android activity recognition|Activity recognition/.test(e))ids.add("motion");
 if(/Health Connect workout/.test(e))ids.add("health");
 if(/Historical Google Fit/.test(e))ids.add("fit");
 if(r.source==="google-maps-timeline"||r.fragments?.some(f=>f.source==="google-maps-timeline"))ids.add("history");
 return [...ids];
}
export const SOCIAL_REVIEW_KEY="ft_adventure_social_review_local_v1";
const dayKey=t=>new Date(t).toLocaleDateString("sv-SE");
const minute=t=>{const d=new Date(t);return d.getHours()*60+d.getMinutes()};
const allowed=new Set(["com.whatsapp","com.facebook.orca","com.instagram.android","com.google.android.apps.messaging","native.phone","native.sms"]);
export function socialDisplayName(r){return r.recipientType==="business"?[r.businessName,r.purpose].filter(Boolean).join(" · ")||"Business call":r.recipientType==="other"?r.purpose||"Other call":r.person?.label||r.sender||"Unidentified contact"}
export function socialRows(day,status,decisions={},people=[],now=Date.now()){
 const nodes=new Map(people.map(p=>[p.id,p])),out=new Map();
 for(const s of status?.sessions||[]){
  if(s.dismissed||!s.id||!allowed.has(s.app)||!Number.isFinite(s.start)||!Number.isFinite(s.end)||s.end<s.start||s.start>now)continue;
  const d=decisions[s.id];if(d?.state==="dismissed")continue;
  const ts=d?.ts??s.start;if(dayKey(ts)!==day||ts>now)continue;
  const recipientType=d?.recipientType||(s.businessSuggestion?"business":"person"),personId=recipientType==="person"?(d?.personId??s.personId??status?.links?.[s.identity]??""):"",person=nodes.get(personId),kind=d?.kind||(s.kind==="call"?(s.video?"video":"call"):"message");
  const measured=s.source==="phone"&&s.outcome==="connected"&&Number.isFinite(s.durationSeconds);const duration=d?.state==="confirmed"?d.duration:measured?s.durationSeconds/60:(s.kind==="call"&&s.closed&&!s.interrupted&&Number.isFinite(s.estimatedDurationSeconds)?s.estimatedDurationSeconds/60:null);
  out.set(s.id,{id:s.id,app:s.app,identity:s.identity,sender:s.sender,phoneKey:s.phoneKey,businessSuggestion:s.businessSuggestion,recipientType,businessName:d?.businessName??s.businessSuggestion??"",purpose:d?.purpose||"",personId,person,ts,start:minute(ts),kind,duration,source:s.source||"social",direction:s.direction,outcome:s.outcome,interrupted:s.interrupted,incomingCount:s.incomingCount??(kind==="message"&&s.source!=="phone"?1:0),outgoingCount:s.outgoingCount??0,endMs:s.end,estimated:!d&&!measured&&duration!=null,state:d?.state==="confirmed"||person?.interactionLog?.some(e=>e.evidenceId===s.id)?"confirmed":person?"uncertain":"unidentified"});
 }
 for(const [id,d] of Object.entries(decisions))if(!out.has(id)&&d.state==="confirmed"&&dayKey(d.ts)===day&&d.ts<=now)out.set(id,{...d,id,person:nodes.get(d.personId),start:minute(d.ts),estimated:false});
 const result=[...out.values()];
 // Overlapping Google Messages and native SMS evidence might describe the same
 // exchange; flag, rather than erase, because RCS and SMS can be different.
 return result.map(r=>({...r,evidenceLabel:socialEvidenceLabel(r),possibleDuplicate:r.kind==="message"&&!!r.personId&&result.some(o=>o.id!==r.id&&o.kind==="message"&&o.personId===r.personId&&((r.source==="historical"||o.source==="historical")&&r.app===o.app||[r.app,o.app].includes("native.sms")&&[r.app,o.app].includes("com.google.android.apps.messaging"))&&r.ts<=(o.endMs??o.ts)+120000&&o.ts<=(r.endMs??r.ts)+120000)})).sort((a,b)=>a.ts-b.ts||a.id.localeCompare(b.id));
}
export function validateSocialReview(d,day,now=Date.now()){
 const recipientType=d.recipientType||"person",businessName=String(d.businessName||"").trim().slice(0,120),purpose=String(d.purpose||"").trim().slice(0,240);
 const external=recipientType==="business"||recipientType==="other";
 if(!["person","business","other"].includes(recipientType)||(!external&&!d.personId)||(external&&(!["call","video"].includes(d.kind)||!(purpose||recipientType==="business"&&businessName)))||!["message","call","video","inPerson"].includes(d.kind)||!Number.isFinite(d.ts)||dayKey(d.ts)!==day||d.ts>now)throw Error("Choose a person, or enter a business name or purpose for a call, and a valid time.");
 if(d.duration!=null&&(!Number.isFinite(d.duration)||d.duration<0||d.duration>1440||d.ts+d.duration*60000>now))throw Error("Choose a completed duration.");
 if(["call","video"].includes(d.kind)&&(d.duration==null||d.duration<=0))throw Error("Enter the call duration, or dismiss if no call took place.");
 return {...d,recipientType,personId:external?"":d.personId,businessName:recipientType==="business"?businessName:"",purpose:external?purpose:""};
}

export function evidenceSourceStates(status={},travel=null,healthData=null,historyCount=0){
 const state=(on,ok)=>on==null?"unknown":!on?"off":ok===true?"enabled":ok===false?"attention":"unknown";
 const {gps:g,wallet:w,social:s,rail,fit,usage,health}=status,network=travel?.wifi;
 return {gps:g?.error?"attention":state(g?.enabled,g?.running===true&&g?.permission===true),wifi:state(network?.enabled,network?.running===true&&network?.permission===true),bluetooth:state(travel?!!travel.car:null,travel?.recorderRunning===true&&travel?.bluetoothPermission===true),motion:travel?.motion==null?"unknown":state(travel.motion,travel.motion),wallet:w?.error?"attention":state(w?.enabled,w?.permission===true&&w?.connected===true),social:s?.error?"attention":state(s?.apps?Object.values(s.apps).some(Boolean):null,s?.permission===true&&s?.connected===true),rail:rail?.error?"attention":rail?.configured?"configured":rail?.configured===false?"off":"unknown",fit:fit?.error?"attention":Number.isFinite(fit?.rows)?fit.rows>0?"history":"empty":"unknown",history:historyCount>0?"history":"empty",health:health?.verified?"configured":healthData&&Object.keys(healthData).length?"history":"unknown",phone:status.phone?.error?"attention":status.phone?.enabled?status.phone.permission?"enabled":"attention":status.phone?"off":"manual",usage:usage?.error?"attention":state(usage?.enabled,usage?.granted)};
}
