import React,{useState} from "react";
import {hapticMode,HAPTIC_KEY,gestureHaptic,syncWidgetHaptics} from "./haptics.js";
export default function HapticSettings(){
 const [mode,setMode]=useState(hapticMode);
 return <label style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:8,padding:"10px 0"}}><span style={{flex:1}}>Gesture haptics</span><select aria-label="Gesture haptic intensity" value={mode} onChange={e=>{const next=e.target.value;try{localStorage.setItem(HAPTIC_KEY,next)}catch{return}setMode(next);syncWidgetHaptics(next);gestureHaptic("activate")}}>{[["off","Off"],["soft","Soft"],["normal","Normal"],["strong","Strong"]].map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><span style={{display:"flex",gap:6,flexWrap:"wrap",width:"100%"}}>{[["tick","Tick"],["activate","Hold"],["maximum","Double pulse"]].map(([key,label])=><button type="button" key={key} disabled={mode==="off"} onClick={()=>gestureHaptic(key)}>{label}</button>)}</span><small style={{width:"100%",opacity:.7}}>Try each pattern. Device vibration settings still apply; strength depends on Android hardware.</small></label>
}
