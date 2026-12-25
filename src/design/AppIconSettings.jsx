import React,{useEffect,useState,useRef} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {DesignCard,DesignButton} from "./DesignControls.jsx";
import {APP_ICONS,normalizeAppIcon,DEFAULT_APP_ICON} from "./appIconModel.js";
import hero from "./app-icons/hero.svg";
import mind from "./app-icons/mind.svg";
import side from "./app-icons/side.svg";
const images={hero,mind,side};
const native=registerPlugin("AppIcon");
export default function AppIconSettings({palette:p}){
 const supported=Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("AppIcon");
 const [selected,setSelected]=useState(DEFAULT_APP_ICON),[busy,setBusy]=useState(supported),[error,setError]=useState("");
 const live=useRef(false),pending=useRef(false);
 useEffect(()=>{
  live.current=true;
  if(supported){setBusy(true);native.getIcon().then(result=>{if(!live.current)return;setSelected(normalizeAppIcon(result.icon));if(!result.consistent)setError("Select an icon to repair the launcher selection.");}).catch(()=>{if(live.current)setError("Could not read the launcher icon. Try choosing one.");}).finally(()=>{if(live.current)setBusy(false)});}
  return ()=>{live.current=false};
 },[supported]);
 async function choose(id){
  if(!supported||pending.current)return;
  pending.current=true;setBusy(true);setError("");
  try{
   const result=await native.setIcon({icon:id});
   if(!result.consistent||result.icon!==id)throw Error("Launcher did not confirm the new icon.");
   if(live.current)setSelected(id);
  }catch(e){if(live.current){setError(e?.message||"Could not change the launcher icon.");try{const result=await native.getIcon();if(live.current)setSelected(normalizeAppIcon(result.icon));}catch{}}}
  finally{pending.current=false;if(live.current)setBusy(false)}
 }
 return <DesignCard palette={p} style={{margin:"8px 0"}}>
  <strong>App icon</strong>
  <div role="group" aria-label="App icon" style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:6,marginTop:8}}>
   {APP_ICONS.map(({id,label})=><DesignButton key={id} palette={p} selected={selected===id} aria-pressed={selected===id} aria-label={label+" app icon"} disabled={!supported||busy} onClick={()=>choose(id)} style={{minWidth:0,padding:6,display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
    <img src={images[id]} alt="" style={{display:"block",width:"100%",maxWidth:96,aspectRatio:"1"}}/>
    <span>{label}</span><span aria-hidden="true" style={{height:16,color:p.accent}}>{selected===id?"✓":""}</span>
   </DesignButton>)}
  </div>
  <small style={{display:"block",color:p.muted,marginTop:6}}>{supported?"Changes the Android home-screen and app-drawer icon on this device. Your launcher may take a moment to refresh.":"Icon previews. Changing the launcher icon requires the Android app."}</small>
  {error&&<small role="alert" style={{display:"block",color:p.text,marginTop:6}}>{error}</small>}
 </DesignCard>
}
