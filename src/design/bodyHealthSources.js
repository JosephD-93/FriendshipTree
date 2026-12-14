import {healthBodyRows,metrics,bodyInstantKey} from "./bodyComposition.js";
export const HC_BODY_KEYS=["weight","height","fat","lean","bone","waterMass","bmr"];
const fallback={weight:"weight",height:"height",fat:"bodyFat"};
const finite=Number.isFinite;
const originKnown=r=>typeof r.origin==="string"&&r.origin.length>0&&r.origin!=="Health Connect";
// Join only equal instants from the same known origin. Never join by date, nearest timestamp, or across sources.
// A collision with different values is left separate. Stored records are never modified.
export function bodySessionRows(rows){
 const groups=new Map(),out=[];
 for(const r of rows){
  if(r.source!=="Health Connect"||!originKnown(r)||!bodyInstantKey(r.instant)){out.push(r);continue;}
  const k=JSON.stringify([r.origin,bodyInstantKey(r.instant)]);
  if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);
 }
 for(const [k,group] of groups){
  if(group.length===1){out.push(group[0]);continue;}
  const values={};let conflict=false;
  for(const r of group)for(const [metric,v] of Object.entries(r.values||{})){
   if(Object.hasOwn(values,metric)&&values[metric]!==v)conflict=true;values[metric]=v;
  }
  if(conflict){out.push(...group);continue;}
  out.push({...group[0],id:"hc-session:"+k,values,components:group.map(r=>r.id),matched:true});
 }
 return out.sort((a,b)=>String(a.localTime).localeCompare(String(b.localTime)));
}
export async function refreshBodyHealth({native,legacy,request=false,now=new Date()}){
 const to=now.toISOString(),from=new Date(+now-30*86400000).toISOString(),data=[],states={};
 let info=null;
 try{info=await native?.status()}catch{}
 let allowed=[],mode="unsupported";
 if(info?.supported){
  mode="native";allowed=info.allowed||[];
  if(request&&HC_BODY_KEYS.some(k=>!allowed.includes(k))){try{info=await native.authorize();allowed=info.allowed||[]}catch{/* keep existing permissions */}}
 }else if(legacy){
  mode="legacy";
  const types=Object.values(fallback);
  try{let auth=await legacy.checkAuthorization({read:types,write:[]});if(request&&types.some(t=>!auth?.readAuthorized?.includes(t))){try{await legacy.requestAuthorization({read:types,write:[]})}catch{}auth=await legacy.checkAuthorization({read:types,write:[]})}
   allowed=Object.keys(fallback).filter(k=>auth?.readAuthorized?.includes(fallback[k]));
  }catch{mode="unsupported"}
 }
 for(const key of HC_BODY_KEYS){
  if(mode==="unsupported"||mode==="legacy"&&!fallback[key]){states[key]={state:"unsupported"};continue;}
  if(!allowed.includes(key)){states[key]={state:"permission"};continue;}
  try{
   const result=mode==="native"?await native.read({key,from,to}):await legacy.readSamples({dataType:fallback[key],startDate:from,endDate:to,limit:1000,ascending:true});
   if(!Array.isArray(result?.samples)||mode==="legacy"&&result.samples.length>=1000)throw Error("Incomplete result");
   const samples=mode==="legacy"&&key==="height"?result.samples.map(s=>({...s,value:s.value*100})):result.samples;
   const records=healthBodyRows(samples,key);data.push(...records);
   states[key]={state:records.length?"available":samples.length?"invalid":"empty",count:records.length};
  }catch(e){states[key]={state:e?.code==="PERMISSION"?"permission":"error"}}
 }
 return {data,states,mode,from,to};
}
export const BODY_AUDIT_KEY="ft_body_source_audit_local_v1";
export function readBodyAudit(storage=localStorage){try{return JSON.parse(storage.getItem(BODY_AUDIT_KEY)||"null")}catch{return null}}
const derivedKeys=new Set(["bmi","fatMass","lean","water","ffmi","fmi"]);
const usable=(r,k)=>finite(r.values?.[k])||typeof r.values?.[k]==="string"&&r.values[k].trim()!=="";
const newest=rows=>[...rows].sort((a,b)=>String(a.localTime).localeCompare(String(b.localTime))).at(-1);
export function bodySourceAudit(raw,view,receipt){
 const keys=[...metrics.map(m=>[m[0],m[1]]),["ffmi","Fat-free mass index"],["fmi","Fat mass index"]];
 return keys.map(([key,label])=>{
  const hc=raw.filter(r=>r.source==="Health Connect"&&usable(r,key)),fit=raw.filter(r=>r.source==="Fitdays export"&&usable(r,key));
  const byOrigin=new Map();for(const r of hc){const name=r.origin||"Unknown origin";const prior=byOrigin.get(name);if(!prior||r.localTime>prior)byOrigin.set(name,r.localTime);}
  const last=newest(view.filter(r=>usable(r,key)));
  const direct=HC_BODY_KEYS.includes(key),read=receipt?.states?.[key]?.state;
  return {key,label,direct,read:direct?(read||"unchecked"):"not-exposed",hcCount:hc.length,fitCount:fit.length,origins:[...byOrigin].map(([name,time])=>({name,time})),latest:last?{time:last.localTime,source:last.source,origin:last.origin||"",calculated:derivedKeys.has(key)&&!(last.components||[last.id]).some(id=>raw.some(r=>r.id===id&&usable(r,key)))}:null,derived:derivedKeys.has(key)};
 });
}
