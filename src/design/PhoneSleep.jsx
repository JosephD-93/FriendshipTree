import React,{useEffect,useState,useRef} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {App} from "@capacitor/app";
import {phoneSleepWindow,estimatePhoneSleep} from "./phoneSleepModel.js";
import {calendarDateKey} from "./calendarWeek.js";
const plugin=registerPlugin("PhoneSleep"),KEY="ft_phone_sleep_enabled_v1",EVENT="ft-phone-sleep-settings";
const available=()=>Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("PhoneSleep");
const enabled=()=>{try{return localStorage.getItem(KEY)==="1"}catch{return false}};
function setEnabled(v){localStorage.setItem(KEY,v?"1":"0");window.dispatchEvent(new Event(EVENT));}
const cacheKey=day=>"ft_phone_sleep_estimate_v1:"+day;
function cached(day){try{return JSON.parse(localStorage.getItem(cacheKey(day))||"null")}catch{return null}}
export function usePhoneSleep(day){
 const [state,setState]=useState({day:null,value:null,status:"",busy:false});
 const refreshRef=useRef(null);
 useEffect(()=>{
  let active=true,sequence=0,listener;
  const refresh=async({interactive=false}={})=>{
   const seq=++sequence;
   const finish=(value,status)=>{if(active&&seq===sequence)setState({day,value,status,busy:false});return {value,status}};
   if(day>calendarDateKey(new Date()))return finish(null,"");
   if(!available())return finish(null,"Phone sleep needs the updated Android APK.");
   if(!enabled()){
    if(!interactive||!window.confirm("Use this phone's screen and unlock timestamps to estimate missing sleep? Only enable on the phone you use in the morning."))return finish(null,"Tap to enable phone sleep estimation.");
    setEnabled(true);
    // setEnabled dispatches a refresh event. The new explicit request must win.
    return refresh({interactive:true});
   }
   if(active)setState(p=>({day,value:p.day===day?p.value:null,status:"",busy:true}));
   try{
    const {granted}=await plugin.status();
    if(!granted){
     if(interactive)await plugin.openSettings();
     return finish(null,"Allow Usage Access for FriendshipTree.");
    }
    const result=await plugin.read(phoneSleepWindow(day));
    if(!result.granted)return finish(null,"Allow Usage Access for FriendshipTree.");
    const estimate=estimatePhoneSleep(result.events||[],day),previous=cached(day);
    if(!active||seq!==sequence)return {value:null,status:""};
    // Keep derived estimates only, not raw usage events.
    const value=estimate?.mins!=null?estimate:previous?.mins!=null?previous:estimate||previous;
    if(value)try{localStorage.setItem(cacheKey(day),JSON.stringify(value))}catch{}
    return finish(value,value?"":result.events?.length?"No morning unlock found. Tap to retry.":"No phone history available for this date.");
   }catch(e){return finish(cached(day),"Phone sleep unavailable: "+(e?.message||"read failed"))}
  };
  refreshRef.current=refresh;refresh();
  const auto=()=>refresh();
  const timer=setInterval(()=>{if(document.visibilityState!=="hidden")auto()},60_000);
  document.addEventListener("visibilitychange",auto);window.addEventListener(EVENT,auto);
  if(available())App.addListener("appStateChange",s=>{if(s.isActive)auto()}).then(l=>{if(active)listener=l;else l.remove()}).catch(()=>{});
  return()=>{active=false;refreshRef.current=null;clearInterval(timer);document.removeEventListener("visibilitychange",auto);window.removeEventListener(EVENT,auto);listener?.remove()};
 },[day]);
 const current=state.day===day?state:{value:null,status:"",busy:false};
 return {...current,available:available(),refresh:options=>refreshRef.current?.(options)};
}
export function PhoneSleepSettings({palette:p}){
 const [on,setOn]=useState(enabled),[granted,setGranted]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let active=true,listener;const refresh=()=>{if(available())plugin.status().then(r=>{if(active)setGranted(r.granted)}).catch(()=>{})};refresh();if(available())App.addListener("appStateChange",s=>{if(s.isActive)refresh()}).then(l=>{if(active)listener=l;else l.remove()}).catch(()=>{});return()=>{active=false;listener?.remove()}},[]);
 const toggle=async v=>{try{setEnabled(v);setOn(v);setError("");if(v&&!granted)await plugin.openSettings();}catch(e){setError(e.message||String(e))}};
 return <section style={{background:p.surface,color:p.text,border:"1px solid "+p.grid,borderRadius:9,padding:10,display:"grid",gap:7}}><strong>Sleep fallback · phone use</strong><label><input type="checkbox" checked={on} disabled={!available()} onChange={e=>toggle(e.target.checked)}/> Estimate sleep when Health Connect has no overnight record</label><small style={{color:p.muted}}>{!available()?"Requires the updated Android app.":granted?"Usage Access granted. Enable only on the phone you use in the morning.":"Allow Usage Access for FriendshipTree in Android settings."} Only screen and unlock timestamps are used; no app names or contents are read. Estimated sleep stays separate from Health Connect.</small>{on&&!granted&&available()&&<button type="button" onClick={()=>plugin.openSettings().catch(e=>setError(e.message))}>Open Usage Access settings</button>}{error&&<small role="alert">{error}</small>}</section>;
}
