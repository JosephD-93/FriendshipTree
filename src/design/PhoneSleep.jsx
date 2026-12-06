import React,{useEffect,useState} from "react";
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
 const [state,setState]=useState({day:null,value:null});
 useEffect(()=>{
  let active=true,sequence=0,listener;
  const refresh=async()=>{
   const seq=++sequence;
   if(!available()||!enabled()||day>calendarDateKey(new Date())){if(active)setState({day,value:null});return;}
   try{
    const {granted}=await plugin.status();
    if(!granted){if(active&&seq===sequence)setState({day,value:null});return;}
    const result=await plugin.read(phoneSleepWindow(day));
    if(!active||seq!==sequence)return;
    if(!result.granted){setState({day,value:null});return;}
    const estimate=estimatePhoneSleep(result.events||[],day),previous=cached(day);
    // Keep a derived estimate only; Android retains detailed usage events for a short period.
    const value=estimate?.mins!=null?estimate:previous?.mins!=null?previous:estimate||previous;
    if(value)try{localStorage.setItem(cacheKey(day),JSON.stringify(value))}catch{}
    setState({day,value});
   }catch{if(active&&seq===sequence)setState({day,value:null})}
  };
  refresh();const timer=setInterval(()=>{if(document.visibilityState!=="hidden")refresh()},60_000);
  document.addEventListener("visibilitychange",refresh);window.addEventListener(EVENT,refresh);
  if(available())App.addListener("appStateChange",s=>{if(s.isActive)refresh()}).then(l=>{if(active)listener=l;else l.remove()}).catch(()=>{});
  return()=>{active=false;clearInterval(timer);document.removeEventListener("visibilitychange",refresh);window.removeEventListener(EVENT,refresh);listener?.remove()};
 },[day]);
 return state.day===day?state.value:null;
}
export function PhoneSleepSettings({palette:p}){
 const [on,setOn]=useState(enabled),[granted,setGranted]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let active=true,listener;const refresh=()=>{if(available())plugin.status().then(r=>{if(active)setGranted(r.granted)}).catch(()=>{})};refresh();if(available())App.addListener("appStateChange",s=>{if(s.isActive)refresh()}).then(l=>{if(active)listener=l;else l.remove()}).catch(()=>{});return()=>{active=false;listener?.remove()}},[]);
 const toggle=async v=>{try{setEnabled(v);setOn(v);setError("");if(v&&!granted)await plugin.openSettings();}catch(e){setError(e.message||String(e))}};
 return <section style={{background:p.surface,color:p.text,border:"1px solid "+p.grid,borderRadius:9,padding:10,display:"grid",gap:7}}><strong>Sleep fallback · phone use</strong><label><input type="checkbox" checked={on} disabled={!available()} onChange={e=>toggle(e.target.checked)}/> Estimate sleep when Health Connect has no overnight record</label><small style={{color:p.muted}}>{!available()?"Requires the updated Android app.":granted?"Usage Access granted. Enable only on the phone you use in the morning.":"Allow Usage Access for FriendshipTree in Android settings."} Only screen and unlock timestamps are used; no app names or contents are read. Estimated sleep stays separate from Health Connect.</small>{on&&!granted&&available()&&<button type="button" onClick={()=>plugin.openSettings().catch(e=>setError(e.message))}>Open Usage Access settings</button>}{error&&<small role="alert">{error}</small>}</section>;
}
