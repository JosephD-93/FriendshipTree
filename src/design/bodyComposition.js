export const BODY_KEY="ft_body_composition_v1",BODY_EVENT="ft-body-composition-updated";
export const metrics=[
 ["weight","Weight","kg",1,20,500],["height","Height","cm",1,30,300],["bmi","BMI","",1,5,100],["fat","Body Fat","%",1,0,100],["fatMass","Fat Mass","kg",1,0,500],["muscleRate","Muscle Rate","%",1,0,100],["muscleMass","Muscle Mass","kg",1,0,500],["skeletal","Skeletal Muscle","%",1,0,100],["bone","Bone Mass","kg",1,0,50],["protein","Protein","%",1,0,100],["proteinMass","Protein Mass","kg",1,0,500],["water","Body Water","%",1,0,100],["waterMass","Water Weight","kg",1,0,500],["subcutaneous","Subcutaneous Fat","%",1,0,100],["visceral","Visceral Fat","",1,0,100],["age","Body Age","",0,0,150],["whr","WHR","",2,0,5],["bmr","BMR","kcal",0,100,10000],["lean","Fat-free Body Weight","kg",1,0,500],["ideal","Ideal Body Weight","kg",1,0,500],["obesity","Obesity Level",null],["bodyType","Body Type",null]
];
const months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
export function fitdaysTime(value){const m=/^([A-Za-z]{3})\.(\d{1,2}),(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(value).trim());if(!m)return null;const month=months.indexOf(m[1]),d=new Date(+m[3],month,+m[2],+m[4],+m[5],+(m[6]||0));if(month<0||d.getFullYear()!==+m[3]||d.getMonth()!==month||d.getDate()!==+m[2]||d.getHours()!==+m[4]||d.getMinutes()!==+m[5])return null;return [m[3],String(month+1).padStart(2,"0"),m[2].padStart(2,"0")].join("-")+"T"+m[4]+":"+m[5]+":"+(m[6]||"00");}
function parseValue(raw,metric){const [,label,unit,,lo,hi]=metric,s=String(raw??"").trim();if(!s||s==="--"||s==="-"||s.toLowerCase()==="n/a")return null;if(unit===null)return s.slice(0,100);const m=/^([+-]?\d+(?:\.\d+)?)\s*(kg|cm|%|kcal)?$/i.exec(s);if(!m||m[2]&&m[2].toLowerCase()!==unit.toLowerCase())return null;const v=Number(m[1]);return v>=lo&&v<=hi?v:null;}
const canonical=v=>JSON.stringify(Object.keys(v).sort().map(k=>[k,v[k]]));
export function parseFitdaysRows(rows){const header=rows[0]?.map(x=>String(x??"").trim().toLowerCase())||[],timeCol=header.indexOf("time");if(timeCol<0||!header.includes("weight")||!header.includes("body fat"))throw Error("Not a recognised Fitdays export");const out=[];let skipped=0;for(const row of rows.slice(1)){if(!row.some(v=>String(v??"").trim()))continue;const localTime=fitdaysTime(row[timeCol]);if(!localTime){skipped++;continue;}const values={};for(const m of metrics){const i=header.indexOf(m[1].toLowerCase());if(i<0)continue;const v=parseValue(row[i],m);if(v!==null)values[m[0]]=v;}if(!Number.isFinite(values.weight)){skipped++;continue;}out.push({id:"fitdays:"+localTime+":"+canonical(values),source:"Fitdays export",localTime,values});}return {records:out,skipped};}
export function readBody(storage){try{const v=JSON.parse(storage.getItem(BODY_KEY)||"[]");return Array.isArray(v)?v.filter(r=>r&&typeof r.id==="string"&&r.values&&typeof r.localTime==="string"):[]}catch{return [];}}
// Canonicalize equivalent ISO representations without collapsing sub-millisecond instants.
export function bodyInstantKey(instant){
 if(typeof instant!=="string"||!Number.isFinite(Date.parse(instant)))return null;
 const frac=/\.(\d+)(?:Z|[+-]\d{2}:\d{2})$/.exec(instant),digits=(frac?.[1]||"").replace(/0+$/,"");
 if(digits.length>3)return instant.replace(/(\.\d*?[1-9])0+(?=Z|[+-]\d{2}:\d{2}$)/,"$1");
 return new Date(instant).toISOString();
}
const hcSignature=r=>r.source==="Health Connect"&&r.origin&&r.origin!=="Health Connect"&&bodyInstantKey(r.instant)?JSON.stringify([r.origin,bodyInstantKey(r.instant),canonical(r.values)]):null;
export function mergeBody(old,incoming){
 const map=new Map(old.map(x=>[x.id,x])),seen=new Map();
 for(const r of old){const sig=hcSignature(r);if(sig&&!seen.has(sig))seen.set(sig,r.id);}
 for(const r of incoming){const sig=hcSignature(r),prior=sig&&seen.get(sig);
  if(prior&&map.has(prior)){const saved=map.get(prior);if(r.recordId&&!saved.recordId)map.set(prior,{...saved,recordId:r.recordId});continue;}
  map.set(r.id,r);if(sig)seen.set(sig,r.id);
 }
 return [...map.values()].sort((a,b)=>a.localTime.localeCompare(b.localTime)||a.id.localeCompare(b.id));
}
export function localTimestamp(iso){const d=new Date(iso);if(!Number.isFinite(+d))return null;const p=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+"T"+p(d.getHours())+":"+p(d.getMinutes())+":"+p(d.getSeconds());}
export function healthBodyRows(samples,key){const metric=metrics.find(m=>m[0]===key);if(!metric)return [];return samples.flatMap(s=>{const t=s.startDate||s.start,localTime=localTimestamp(t),v=s.value;if(!localTime||!Number.isFinite(v)||v<metric[4]||v>metric[5])return [];const origin=([s.sourceId,s.sourceName,s.source].find(v=>typeof v==="string"&&v.trim())||"Health Connect").slice(0,200);return [{id:"hc:"+key+":"+t+":"+origin+":"+v,source:"Health Connect",origin,localTime,instant:t,...(typeof s.recordId==="string"?{recordId:s.recordId}:{}),values:{[key]:v}}];});}
// Suppress only equivalent overlapping measurements in the view; preserve raw rows.
export function metricHistory(records,key){const raw=records.filter(r=>Number.isFinite(r.values[key])),fit=raw.filter(r=>r.source==="Fitdays export");const near=(a,b)=>Math.abs(Date.parse(a.localTime)-Date.parse(b.localTime))<=60000&&Math.abs(a.values[key]-b.values[key])<=.05;const filtered=raw.filter(r=>r.source==="Fitdays export"||!fit.some(f=>near(f,r)));const map=new Map();for(const r of filtered){const id=r.localTime+":"+r.values[key];if(!map.has(id)||r.source==="Fitdays export")map.set(id,r);}return [...map.values()].sort((a,b)=>a.localTime.localeCompare(b.localTime));}
export function derivedComposition(row){const v=row.values||{},out={...v};if(Number.isFinite(v.weight)&&Number.isFinite(v.fat)){if(!Number.isFinite(v.fatMass))out.fatMass=v.weight*v.fat/100;if(!Number.isFinite(v.lean))out.lean=v.weight*(1-v.fat/100);}if(Number.isFinite(v.weight)&&v.weight>0&&Number.isFinite(v.waterMass)&&v.waterMass>=0&&v.waterMass<=v.weight&&!Number.isFinite(v.water))out.water=100*v.waterMass/v.weight;return out;}

// Daily representative readings reduce bias from repeated measurements on one day.
// Keep the most recent recorded value per day, preserving metric-specific sources.
export function bodyDailyHistory(records,key){
 const byDay=new Map();for(const row of metricHistory(records,key))byDay.set(row.localTime.slice(0,10),row);
 return [...byDay.values()];
}
export function bodyTrend(records,key,days=30){
 const rows=bodyDailyHistory(records,key),latest=rows.at(-1);if(!latest)return null;
 const end=Date.parse(latest.localTime.slice(0,10)),recent=rows.filter(r=>end-Date.parse(r.localTime.slice(0,10))<days*86400000);
 const prior=rows.filter(r=>{const delta=end-Date.parse(r.localTime.slice(0,10));return delta>=days*86400000&&delta<2*days*86400000});
 const avg=a=>a.length?a.reduce((s,r)=>s+r.values[key],0)/a.length:null;
 const mean=avg(recent),previous=avg(prior);
 return {latest,mean,previous,change:recent.length>=3&&prior.length>=3?mean-previous:null,n:recent.length,priorN:prior.length};
}
