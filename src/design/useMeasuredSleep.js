import {useEffect,useRef,useState} from "react";
import {App} from "@capacitor/app";
import {readSleepArchive,rememberSleep,normalizeSleepSamples,measuredSleepWindow} from "./sleepArchive.js";
const plugin=()=>window.Capacitor?.Plugins?.Health||window.Capacitor?.Plugins?.CapgoHealth;
export function useMeasuredSleep(day,today,latestSegments){
 const [state,setState]=useState(()=>({archive:readSleepArchive(localStorage),busy:false,status:""}));
 const refreshRef=useRef(null);
 useEffect(()=>{if(latestSegments?.length){const archive=rememberSleep(localStorage,latestSegments);setState(p=>({...p,archive}));}else setState(p=>({...p,archive:readSleepArchive(localStorage)}));},[latestSegments]);
 useEffect(()=>{
  let active=true,listener,sequence=0;
  const refresh=async({interactive=false}={})=>{
   const seq=++sequence,health=plugin();if(!health||day>today)return;
   if(active)setState(p=>({...p,busy:true,status:""}));
   try{
    if(interactive){const permission=await health.checkAuthorization({read:["sleep"],write:[]});if(!permission?.readAuthorized?.includes("sleep"))await health.requestAuthorization({read:["sleep"],write:[]});}
    const result=await health.readSamples({dataType:"sleep",...measuredSleepWindow(day),limit:1000,ascending:true});
    const archive=rememberSleep(localStorage,normalizeSleepSamples(result?.samples||[]));
    if(active&&seq===sequence)setState({archive,busy:false,status:""});
   }catch(e){if(active&&seq===sequence)setState(p=>({...p,busy:false,status:interactive?"Measured sleep unavailable for this date.":""}));}
  };
  refreshRef.current=refresh;refresh();
  const resume=()=>{if(document.visibilityState!=="hidden")refresh()};
  document.addEventListener("visibilitychange",resume);
  if(window.Capacitor?.isNativePlatform?.())App.addListener("appStateChange",s=>{if(s.isActive)refresh()}).then(l=>{if(active)listener=l;else l.remove()}).catch(()=>{});
  return()=>{active=false;refreshRef.current=null;document.removeEventListener("visibilitychange",resume);listener?.remove()};
 },[day,today]);
 return {segments:state.archive[day]||[],busy:state.busy,status:state.status,available:!!plugin(),refresh:options=>refreshRef.current?.(options)};
}
