import React,{useState} from "react";
import {hapticMode,HAPTIC_KEY,gestureHaptic} from "./haptics.js";
export default function HapticSettings(){
 const [mode,setMode]=useState(hapticMode);
 return <label style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:8,padding:"10px 0"}}><span style={{flex:1}}>Gesture haptics</span><select aria-label="Gesture haptic intensity" value={mode} onChange={e=>{const next=e.target.value;try{localStorage.setItem(HAPTIC_KEY,next)}catch{return}setMode(next);gestureHaptic("activate")}}>{[["off","Off"],["soft","Soft"],["normal","Normal"],["strong","Strong"]].map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><small style={{width:"100%",opacity:.7}}>Device vibration settings still apply. Strength depends on Android hardware.</small></label>
}
