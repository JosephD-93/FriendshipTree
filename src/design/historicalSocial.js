export const HISTORICAL_SOCIAL_KEY="ft_historical_social_local_v1",HISTORICAL_SOCIAL_EVENT="ft-historical-social-changed";
const packages={WhatsApp:"com.whatsapp",Messenger:"com.facebook.orca",Instagram:"com.instagram.android"};
const MAX=100000,WINDOW=30*60000;
export function readHistoricalSocial(storage){try{const value=JSON.parse(storage.getItem(HISTORICAL_SOCIAL_KEY)||"[]");return Array.isArray(value)?value:[]}catch{return []}}
export function mergeHistoricalSocial(existing,rows,self,personId,platform,now=Date.now()){
 if(!personId||!Object.hasOwn(packages,platform)||new Set(rows.map(r=>r.sender)).size!==2||!rows.some(r=>r.sender===self))throw Error("Select your name and the correct two-person profile.");
 const incoming=new Map();
 for(const r of rows){if(!Number.isFinite(r.ts)||r.ts<=0||r.ts>now||r.platform!==platform)continue;const direction=r.sender===self?"outgoing":"incoming",key=r.ts+":"+direction;const v=incoming.get(key);if(v)v.count++;else incoming.set(key,{ts:r.ts,direction,count:1})}
 if(!incoming.size)throw Error("No valid historical messages.");
 const group=existing.find(r=>r.personId===personId&&r.app===packages[platform]),merged=new Map((group?.rows||[]).map(r=>[r.ts+":"+r.direction,r]));
 let added=0;for(const [k,r] of incoming){const old=merged.get(k);if(!old||r.count>old.count){added+=r.count-(old?.count||0);merged.set(k,r)}}
 const next=[...existing.filter(r=>r!==group),{personId,app:packages[platform],rows:[...merged.values()].sort((a,b)=>a.ts-b.ts||a.direction.localeCompare(b.direction))}];
 if(next.reduce((n,g)=>n+g.rows.length,0)>MAX)throw Error("Local history limit reached (100,000 distinct timestamp/direction observations). Remove unused imports first.");
 return {groups:next,added,observed:[...incoming.values()].reduce((n,r)=>n+r.count,0)};
}
export function saveHistoricalSocial(storage,groups){storage.setItem(HISTORICAL_SOCIAL_KEY,JSON.stringify(groups));if(typeof window!=="undefined")window.dispatchEvent(new Event(HISTORICAL_SOCIAL_EVENT))}
export function historicalSessions(groups,day,people,now=Date.now()){
 const ids=new Set(people.map(p=>p.id)),begin=+new Date(day+"T00:00:00"),end=new Date(begin);end.setDate(end.getDate()+1);const until=Math.min(+end,now+1),out=[];
 for(const g of groups){if(!ids.has(g.personId)||!Object.values(packages).includes(g.app))continue;let session=null;
  for(const r of g.rows||[]){if(!Number.isFinite(r.ts)||r.ts<begin||r.ts>=until||!["incoming","outgoing"].includes(r.direction)||!Number.isInteger(r.count)||r.count<1)continue;
   if(!session||r.ts-session.end>WINDOW){session={id:["history",g.app,encodeURIComponent(g.personId),r.ts].join(":"),app:g.app,personId:g.personId,source:"historical",kind:"message",start:r.ts,end:r.ts,incomingCount:0,outgoingCount:0};out.push(session)}
   session.end=r.ts;session[r.direction+"Count"]+=r.count;
  }
 }
 return out;
}
