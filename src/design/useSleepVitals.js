import {useEffect,useState,useRef,useCallback} from "react";
import {VITALS,VITAL_KEY,readVitals,vitalMean,sleepHistory} from "./sleepInsights.js";
import {sleepBlocks} from "./dailyActivityModel.js";
import {HEALTH_RECORD_EVENT} from "./healthRecordSyncModel.js";
const plugin=()=>window.Capacitor?.Plugins?.Health||window.Capacitor?.Plugins?.CapgoHealth;
const types=VITALS.map(x=>x[0]);
export function useSleepVitals(day,today,main,archive){
 const [vitals,setVitals]=useState(()=>readVitals(localStorage)),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 useEffect(()=>{const reload=()=>setVitals(readVitals(localStorage));window.addEventListener(HEALTH_RECORD_EVENT,reload);return()=>window.removeEventListener(HEALTH_RECORD_EVENT,reload)},[]);
 const lock=useRef(false),latest=useRef({day,today,main,archive});latest.current={day,today,main,archive};
 const refresh=useCallback(async({interactive=false,history=false,archiveOverride}={})=>{
  const health=plugin(),{day,today,main,archive:currentArchive}=latest.current;const archive=archiveOverride||currentArchive;
  if(!health||day>today||!main||main.estimated||lock.current)return;
  lock.current=true;setBusy(true);setStatus("");
  try{
   let auth=await health.checkAuthorization({read:types,write:[]});
   if(interactive&&types.some(t=>!auth?.readAuthorized?.includes(t))){
    await health.requestAuthorization({read:types,write:[]});auth=await health.checkAuthorization({read:types,write:[]});
   }
   const allowed=types.filter(t=>auth?.readAuthorized?.includes(t));
   if(!allowed.length){setStatus("Allow optional recovery measurements in Health Connect.");return;}
   const days=history?[...sleepHistory(archive,day,30).map(x=>({date:x.day,main:sleepBlocks({sleepSegments:archive[x.day]},x.day).find(b=>b.kind==="sleep")})),{date:day,main}]:[{date:day,main}];
   for(const item of days){
    const b=item.main;if(!b||b.estimated||!b.bedtime||!b.waketime)continue;
    const cached=readVitals(localStorage)[item.date]||{};
    const requested=interactive?allowed:allowed.filter(t=>!Number.isFinite(cached[t]));
    if(!requested.length)continue;
    const entries=await Promise.all(requested.map(async type=>{try{
     // Resting HR is often recorded as a daily sample rather than inside the sleep session.
     const start=type==="restingHeartRate"?new Date(item.date+"T00:00:00").toISOString():b.bedtime;
     const end=type==="restingHeartRate"?new Date(Math.min(Date.now(),+new Date(item.date+"T23:59:59.999"))).toISOString():b.waketime;
     if(Date.parse(end)<=Date.parse(start))return null;
     const result=await health.readSamples({dataType:type,startDate:start,endDate:end,limit:1000,ascending:true});
     const value=vitalMean(result?.samples,type,start,end);return value==null?null:[type,value];
    }catch{return null}}));
    const fresh=Object.fromEntries(entries.filter(Boolean)),all=readVitals(localStorage);
    if(Object.keys(fresh).length){all[item.date]={...all[item.date],...fresh};try{localStorage.setItem(VITAL_KEY,JSON.stringify(all))}catch{}setVitals(all);}
   }
   if(!Object.keys(readVitals(localStorage)[day]||{}).length)setStatus("No recovery measurements shared for this night.");
  }catch{setStatus("Recovery measurements unavailable. Check Health Connect permissions.");}
  finally{lock.current=false;setBusy(false);}
 },[]);
 useEffect(()=>{if(main&&!main.estimated)void refresh();},[day,main?.bedtime,main?.waketime,main?.estimated,refresh]);
 return {vitals,busy,status,refresh};
}
