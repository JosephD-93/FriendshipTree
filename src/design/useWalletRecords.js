import {useEffect,useState} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {App} from "@capacitor/app";
const native=registerPlugin("WalletEvidence"),EMPTY=[];
export default function useWalletRecords(enabled=true){
 const [records,setRecords]=useState(EMPTY);
 useEffect(()=>{
  if(!enabled||Capacitor.getPlatform()!=="android"||!Capacitor.isPluginAvailable("WalletEvidence")){setRecords(EMPTY);return;}
  let live=true,handle,seq=0;
  const load=()=>{const token=++seq;native.status().then(s=>{if(live&&token===seq)setRecords(s.enabled?s.records||EMPTY:EMPTY)}).catch(()=>{});};
  load();const timer=setInterval(()=>{if(document.visibilityState!=="hidden")load()},60000);
  window.addEventListener("ft-evidence-settings-changed",load);
  App.addListener("appStateChange",s=>{if(s.isActive)load()}).then(h=>{if(live)handle=h;else h.remove()}).catch(()=>{});
  return()=>{live=false;clearInterval(timer);window.removeEventListener("ft-evidence-settings-changed",load);handle?.remove()};
 },[enabled]);
 return enabled?records:EMPTY;
}
