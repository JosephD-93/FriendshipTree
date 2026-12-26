import {useEffect,useRef,useState} from "react";
import {App} from "@capacitor/app";
import {HEALTH_RECORD_EVENT} from "./healthRecordSyncModel.js";
import {readSleepArchive,rememberSleep,normalizeSleepSamples,measuredSleepWindow} from "./sleepArchive.js";
const plugin=()=>window.Capacitor?.Plugins?.Health||window.Capacitor?.Plugins?.CapgoHealth;
export function useMeasuredSleep(day,today,latestSegments,axis=null){
 const travelStart=axis?.startMs,travelEnd=axis?.endMs;
 const [state,setState]=useState(()=>({archive:readSleepArchive(localStorage),busy:false,status:""}));
 const refreshRef=useRef(null);
 useEffect(()=>{const reload=()=>setState(p=>({...p,archive:readSleepArchive(localStorage)}));window.addEventListener(HEALTH_RECORD_EVENT,reload);return()=>window.removeEventListener(HEALTH_RECORD_EVENT,reload)},[]);
 useEffect(()=>{if(latestSegments?.length){const archive=rememberSleep(localStorage,latestSegments);setState(p=>({...p,archive}));}else setState(p=>({...p,archive:readSleepArchive(localStorage)}));},[latestSegments]);
 useEffect(()=>{
  let active=true,listener,sequence=0;
  const refresh=async({interactive=false,history=false}={})=>{
   const seq=++sequence,health=plugin();if(!health||(Number.isFinite(travelStart)?travelStart>Date.now():day>today))return;
   if(active)setState(p=>({...p,busy:true,status:""}));
   try{
    if(interactive){const permission=await health.checkAuthorization({read:["sleep"],write:[]});if(!permission?.readAuthorized?.includes("sleep"))await health.requestAuthorization({read:["sleep"],write:[]});}
    const window=Number.isFinite(travelStart)&&Number.isFinite(travelEnd)?{startDate:new Date(travelStart-18*3600000).toISOString(),endDate:new Date(Math.min(travelEnd+18*3600000,Date.now())).toISOString()}:measuredSleepWindow(day);
    const result=await health.readSamples({dataType:"sleep",...window,limit:1000,ascending:true});
    let archive=rememberSleep(localStorage,normalizeSleepSamples(result?.samples||[]));
    if(history){for(let i=0;i<30;i+=5){const end=new Date(day+"T12:00:00");end.setDate(end.getDate()-i);const start=new Date(end);start.setDate(start.getDate()-5);try{const r=await health.readSamples({dataType:"sleep",startDate:start.toISOString(),endDate:end.toISOString(),limit:1000,ascending:true});archive=rememberSleep(localStorage,normalizeSleepSamples(r?.samples||[]));}catch{}}}
    if(active&&seq===sequence)setState({archive,busy:false,status:""});return archive;
   }catch(e){if(active&&seq===sequence)setState(p=>({...p,busy:false,status:interactive?"Measured sleep unavailable for this date.":""}));}
  };
  refreshRef.current=refresh;refresh();
  const resume=()=>{if(document.visibilityState!=="hidden")refresh()};
  document.addEventListener("visibilitychange",resume);
  if(window.Capacitor?.isNativePlatform?.())App.addListener("appStateChange",s=>{if(s.isActive)refresh()}).then(l=>{if(active)listener=l;else l.remove()}).catch(()=>{});
  return()=>{active=false;refreshRef.current=null;document.removeEventListener("visibilitychange",resume);listener?.remove()};
 },[day,today,travelStart,travelEnd]);
 return {archive:state.archive,segments:state.archive[day]||[],busy:state.busy,status:state.status,available:!!plugin(),refresh:options=>refreshRef.current?.(options)};
}
