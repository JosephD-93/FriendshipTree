import {currencyForZone,currencyCodes} from "./currencyCalculator.js";
export const DAILY_CURRENCY_KEY="ft_daily_spending_currency_v1";
export const DAILY_CURRENCY_EVENT="ft-daily-spending-currency-changed";
const validDay=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T00:00:00Z"))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;
const validCode=c=>typeof c==="string"&&/^[A-Z]{3}$/.test(c)&&currencyCodes().includes(c);
export function readDailyCurrencies(storage=globalThis.localStorage){
 try{const raw=JSON.parse(storage?.getItem(DAILY_CURRENCY_KEY)||"{}");return Object.fromEntries(Object.entries(raw).filter(([day,v])=>validDay(day)&&validCode(v?.code)&&["manual","observed","history"].includes(v.source)));}catch{return {};}
}
export function saveDailyCurrency(day,code,source="manual",storage=globalThis.localStorage){
 if(!validDay(day)||!validCode(code)||!["manual","observed","history"].includes(source))throw Error("Invalid day currency.");
 const book=readDailyCurrencies(storage),old=book[day];if(old?.source==="manual"&&source!=="manual")return old;
 if(old?.code===code&&old?.source===source)return old;
 const next={code,source};storage.setItem(DAILY_CURRENCY_KEY,JSON.stringify({...book,[day]:next}));
 if(typeof window!=="undefined")window.dispatchEvent(new Event(DAILY_CURRENCY_EVENT));return next;
}
export function clearDailyCurrency(day,storage=globalThis.localStorage){
 const book=readDailyCurrencies(storage);delete book[day];storage.setItem(DAILY_CURRENCY_KEY,JSON.stringify(book));
 if(typeof window!=="undefined")window.dispatchEvent(new Event(DAILY_CURRENCY_EVENT));
}
export function spendingCurrency({day,today,zone,deviceZone,book={},rows=[],grab=[],home="GBP"}){
 const stored=book[day];if(stored?.source==="manual"&&validCode(stored.code))return stored;
 // Today's observed device location is not a fallback for any other date.
 const active=day===today?currencyForZone(deviceZone):null;
 if(active)return {code:active,source:"observed"};
 if(stored?.source==="observed"&&validCode(stored.code))return stored;
 const historical=currencyForZone(zone);
 if(historical)return {code:historical,source:"history"};
 if(stored&&validCode(stored.code))return stored;
 // Original merchant currency is stronger evidence than the home card's billing currency.
 // Conflicting payment currencies do not establish one country.
 const evidence=new Set([...rows.filter(r=>r.day===day&&!r.excluded&&r.kind!=="transfer"&&r.kind!=="review").map(r=>r.originalCurrency||((r.method==="cash"||r.source==="receipt")?r.currency:null)),...grab.filter(r=>r.day===day&&r.status==="completed").map(r=>r.currency)].filter(validCode));
 if(evidence.size===1)return {code:[...evidence][0],source:"history"};
 return {code:validCode(home)?home:"GBP",source:"fallback"};
}
export function spendingSymbol(code){try{return new Intl.NumberFormat("en-GB",{style:"currency",currency:code,currencyDisplay:"narrowSymbol"}).formatToParts(0).find(x=>x.type==="currency")?.value||code}catch{return code||"£";}}
