import {useEffect,useState,useMemo} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {App} from "@capacitor/app";
import {ADVENTURE_EVENT,getFitMotion} from "./adventureStorage.js";
import {mergeHistoricalMotion} from "./fitHistory.js";
export const travelNative=registerPlugin("TravelEvidence");
export const travelAvailable=()=>Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("TravelEvidence");
export function useTravelEvidence(enabled=true,day=""){
 const [state,setState]=useState(null);
 useEffect(()=>{if(!enabled||!travelAvailable())return;let live=true,handle;const load=()=>travelNative.status().then(s=>{if(live)setState(s)}).catch(()=>{});load();const timer=setInterval(()=>{if(document.visibilityState!=="hidden")load()},60000);window.addEventListener(ADVENTURE_EVENT,load);window.addEventListener("ft-travel-settings-changed",load);App.addListener("appStateChange",s=>{if(s.isActive)load()}).then(h=>{if(live)handle=h;else h.remove()}).catch(()=>{});return()=>{live=false;clearInterval(timer);window.removeEventListener(ADVENTURE_EVENT,load);window.removeEventListener("ft-travel-settings-changed",load);handle?.remove()}},[enabled]);
 const [history,setHistory]=useState({day:"",rows:[]});
 useEffect(()=>{if(!enabled||!day)return;let live=true,request=0;const load=()=>{const id=++request;getFitMotion(day).then(rows=>{if(live&&id===request)setHistory({day,rows})}).catch(()=>{if(live&&id===request)setHistory({day,rows:[]})})};load();window.addEventListener(ADVENTURE_EVENT,load);return()=>{live=false;window.removeEventListener(ADVENTURE_EVENT,load)}},[enabled,day]);
 return useMemo(()=>{if(!enabled)return null;const fit=history.day===day?history.rows:[];if(!fit.length)return state;const native=state?.intervals||[];return {...state,nativeIntervals:native,fitIntervals:fit,intervals:mergeHistoricalMotion(native,fit)}},[state,history,day,enabled]);
}
