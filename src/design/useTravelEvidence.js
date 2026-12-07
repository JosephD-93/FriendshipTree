import {useEffect,useState} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {App} from "@capacitor/app";
import {ADVENTURE_EVENT} from "./adventureStorage.js";
export const travelNative=registerPlugin("TravelEvidence");
export const travelAvailable=()=>Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("TravelEvidence");
export function useTravelEvidence(enabled=true){
 const [state,setState]=useState(null);
 useEffect(()=>{if(!enabled||!travelAvailable())return;let live=true,handle;const load=()=>travelNative.status().then(s=>{if(live)setState(s)}).catch(()=>{});load();const timer=setInterval(()=>{if(document.visibilityState!=="hidden")load()},60000);window.addEventListener(ADVENTURE_EVENT,load);window.addEventListener("ft-travel-settings-changed",load);App.addListener("appStateChange",s=>{if(s.isActive)load()}).then(h=>{if(live)handle=h;else h.remove()}).catch(()=>{});return()=>{live=false;clearInterval(timer);window.removeEventListener(ADVENTURE_EVENT,load);window.removeEventListener("ft-travel-settings-changed",load);handle?.remove()}},[enabled]);
 return state;
}
