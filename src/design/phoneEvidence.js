export const PHONE_EVIDENCE_KEY="ft_adventure_phone_optin_v1";
const DAY=86400000,WINDOW=30*60000;
export function phoneNumber(value){
 let s=String(value||"").trim();if(!/^[+\d\s().-]+$/.test(s))return "";
 const plus=s.startsWith("+")||s.startsWith("00");s=s.replace(/\D/g,"");if(s.startsWith("00"))s=s.slice(2);
 if(s.startsWith("44")&&s.length===12)return "0"+s.slice(2);
 if(plus)return s.length>=8&&s.length<=15?"+"+s:"";
 return s.length>=7&&s.length<=15?s:"";
}
export function readPhoneOptIn(storage){try{const r=JSON.parse(storage.getItem(PHONE_EVIDENCE_KEY)||"{}");return {calls:r?.calls===true,sms:r?.sms===true}}catch{return {calls:false,sms:false}}}
export function phoneDayBounds(day,now=Date.now()){const a=new Date(day+"T00:00:00"),b=new Date(a);b.setDate(b.getDate()+1);return {since:+a,until:Math.min(+b,now+1)}}
export function phoneSessions(day,records={},people=[],now=Date.now(),businessLinks={}){
 const {since,until}=phoneDayBounds(day,now),index=new Map(),out=[],buckets=new Map(),seen=new Set();
 for(const p of people){const n=phoneNumber(p.phone);if(n){if(!index.has(n))index.set(n,[]);index.get(n).push(p.id)}}
 const identity=n=>index.get(n)?.length===1?index.get(n)[0]:"";
 const label=n=>"Number ending "+n.slice(-4);
 const valid=(r,source)=>r&&typeof r.id==="string"&&r.id.startsWith(source+":")&&Number.isFinite(r.ts)&&r.ts>=since&&r.ts<until&&phoneNumber(r.number);
 for(const r of records.calls||[]){const n=valid(r,"calls");if(!n||seen.has(r.id)||!["incoming","outgoing","missed"].includes(r.direction))continue;seen.add(r.id);
  const seconds=Number.isFinite(r.durationSeconds)&&r.durationSeconds>=0&&r.durationSeconds<=DAY/1000?r.durationSeconds:null;
  const outcome=r.direction==="missed"?"missed":seconds===0?"not-connected":seconds>0?"connected":"unknown";
  out.push({id:"native:"+r.id,app:"native.phone",kind:"call",start:r.ts,end:r.ts,personId:identity(n),sender:label(n),phoneKey:n,businessSuggestion:!index.has(n)?businessLinks[n]||"": "",direction:r.direction,outcome,source:"phone",durationSeconds:outcome==="connected"?seconds:null});
 }
 const sms=[...(records.sms||[])].sort((a,b)=>a.ts-b.ts);
 for(const r of sms){const n=valid(r,"sms");if(!n||seen.has(r.id)||!["incoming","outgoing"].includes(r.direction))continue;seen.add(r.id);
  let s=buckets.get(n);if(!s||r.ts-s.end>WINDOW){s={id:"native:"+r.id,app:"native.sms",kind:"message",start:r.ts,end:r.ts,personId:identity(n),sender:label(n),source:"phone",incomingCount:0,outgoingCount:0};buckets.set(n,s);out.push(s)}
  s.end=r.ts;s[r.direction+"Count"]++;
 }
 return out.sort((a,b)=>a.start-b.start);
}
export function socialEvidenceLabel(r){
 if(r.kind==="message"){if(r.incomingCount>0&&r.outgoingCount>0)return "Two-way exchange";if(r.outgoingCount>0)return "Outgoing messages only";return "Incoming contact only";}
 if(r.outcome==="missed")return "Missed call";if(r.outcome==="not-connected")return "Call attempt · no connected duration";if(r.outcome==="connected")return "Recorded call duration";if(r.interrupted)return "Call observation interrupted";if(r.estimated)return "Observed notification interval · estimated";return "Call outcome / duration unverified";
}

export const BUSINESS_LINK_KEY="ft_phone_business_links_local_v1";
export function readBusinessLinks(storage){try{const a=JSON.parse(storage.getItem(BUSINESS_LINK_KEY)||"{}");return Object.fromEntries(Object.entries(a).filter(([k,v])=>phoneNumber(k)===k&&typeof v==="string"&&v.trim()).map(([k,v])=>[k,v.slice(0,120)]))}catch{return {}}}
export function updateBusinessLinks(links,key,name,remember){const n=phoneNumber(key);if(!n)return links;const next={...links};if(remember&&String(name||"").trim())next[n]=String(name).trim().slice(0,120);else delete next[n];return next}
