import {zonedParts} from "./travelTimeModel.js";
export const PAYMENT_LINK_KEY="ft_daily_payment_links_v1",PAYMENT_LINK_EVENT="ft-daily-payment-links-changed";
const text=v=>String(v??"").trim();
const norm=v=>text(v).normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
export function paymentMinute(v){const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(v||"");return m?Number(m[1])*60+Number(m[2]):null;}
function receiptMinute(r,day,axis){if(!Number.isFinite(r?.paidMs))return null;try{const stamp=zonedParts(r.paidMs,r.zone);if(stamp.day!==day)return null;const m=paymentMinute(stamp.time);if(axis){const elapsed=(r.paidMs-axis.startMs)/60000,actual=axis.stampAt(elapsed);if(elapsed<0||elapsed>=axis.length||actual.day!==day||actual.time!==stamp.time)return null;}return m;}catch{return null}}
const unambiguous=(m,axis)=>m!==null&&(!axis||axis.civilCandidates(m).length===1)?m:null;
export function paymentEntries(day,expenses=[],receipts=[],axis=null){
 const links=new Set(expenses.filter(e=>!e.excluded&&e.kind==="purchase"&&!e.estimated&&e.grabId).map(e=>e.grabId));
 const out=expenses.filter(e=>e.day===day&&!e.excluded&&["purchase","withdrawal","refund"].includes(e.kind)).map(e=>{
 const receipt=e.grabId?receipts.find(r=>r.id===e.grabId):null;
 const explicit=paymentMinute(e.time),minute=unambiguous(explicit??receiptMinute(receipt,day,axis),axis);
 return {id:"expense:"+e.id,recordId:e.id,day,merchant:e.merchant,location:e.location||"",category:e.category,kind:e.kind,amount:e.originalAmount??e.amount,currency:e.originalAmount!=null?e.originalCurrency:e.currency,estimated:!!e.estimated,minute,source:e.source,grabId:e.grabId||"",timeBasis:explicit!==null?"Recorded transaction clock time":minute!==null?"Linked receipt payment timestamp":"Time unavailable or ambiguous"};
 });
 for(const r of receipts){if(links.has(r.id)||r.status!=="completed"||r.amount==null)continue;const minute=receiptMinute(r,day,axis);if(r.day!==day&&minute===null)continue;out.push({id:"receipt:"+r.id,recordId:r.id,day,merchant:r.service,location:"",category:"Transport",kind:"receipt",amount:r.amount,currency:r.currency,estimated:false,minute:unambiguous(minute,axis),source:"receipt",grabId:r.id,timeBasis:minute===null?"Payment time unknown":"Receipt payment timestamp; not ride time"});}
 return out.sort((a,b)=>(a.minute??Infinity)-(b.minute??Infinity)||a.id.localeCompare(b.id));
}
function target(kind,r,start,end,label){return {id:kind+":"+String(r.id),kind,label:text(label),start,end,planned:kind==="activity"&&r.plannerStatus!=="completed"&&!r.locationDetected&&!r.confirmed,placeId:r.placeId||"",bookingId:r.bookingId||""};}
export function paymentTargets({day,stays=[],journeys=[],events=[]}){
 const valid=r=>r&&r.id!=null&&!r.private&&!r.protected&&!r.privacyVersion&&!r.ambiguous&&!r.reviewOnly;
 return [...stays.filter(valid).map(r=>target("place",r,r.start,r.end,r.name||r.title)),...journeys.filter(valid).map(r=>target("journey",r,r.start,r.end,r.name||r.title||r.mode)),...events.filter(r=>valid(r)&&r.plannerStatus!=="scrapped"&&r.date===day&&!r.privateTask&&!r.personal).map(r=>target("activity",r,paymentMinute(r.startTime),paymentMinute(r.endTime),r.title))].filter(r=>r.label&&Number.isFinite(r.start)&&Number.isFinite(r.end)&&r.end>r.start);
}
export function paymentSuggestions(entry,targets){
 const labels=[norm(entry.merchant),norm(entry.location)].filter(Boolean);
 const transport=entry.category==="Transport"||!!entry.grabId;
 return targets.flatMap(t=>{
 const exact=entry.grabId&&t.kind==="journey"&&t.bookingId&&entry.grabId==="grab:"+t.bookingId;
 const overlap=entry.minute!==null&&entry.minute>=t.start&&entry.minute<t.end;
 const named=labels.includes(norm(t.label));
 if(exact)return [{...t,reason:"Matching Grab booking reference",rank:3}];
 if(!overlap||entry.estimated||entry.kind!=="purchase"&&entry.kind!=="withdrawal"||transport&&t.kind==="place")return [];
 return [{...t,rank:named?2:1,reason:named?"Name and recorded time agree":t.planned?"Time overlaps planned activity":"Time overlaps record; location not confirmed"}];
 }).sort((a,b)=>b.rank-a.rank||a.start-b.start||a.id.localeCompare(b.id));
}
export function readPaymentLinks(storage=globalThis.localStorage){try{const v=JSON.parse(storage?.getItem(PAYMENT_LINK_KEY)||"{}");return v&&typeof v==="object"&&!Array.isArray(v)?v:{}}catch{return {}}}
export function savePaymentLink(entry,kind,target,storage=globalThis.localStorage){if(!entry?.id||!entry.day||!["place","activity","journey"].includes(kind)||target&&target.kind!==kind)throw Error("Invalid payment link.");const all=readPaymentLinks(storage),key=entry.day+"|"+entry.id,record={...all[key]};if(target)record[kind]={id:target.id,label:target.label};else delete record[kind];if(Object.keys(record).length)all[key]=record;else delete all[key];storage.setItem(PAYMENT_LINK_KEY,JSON.stringify(all));if(typeof window!=="undefined")window.dispatchEvent(new Event(PAYMENT_LINK_EVENT));}
export const linksForPayment=(entry,book)=>book[entry.day+"|"+entry.id]||{};
export function paymentAmount(entry){try{return new Intl.NumberFormat("en-GB",{style:"currency",currency:entry.currency,currencyDisplay:"narrowSymbol"}).format(entry.amount)}catch{return String(entry.amount)+" "+entry.currency;}}
