import React,{useState,useRef,useEffect} from "react";
import {BookOpen,Camera,Map,MapPin,EyeOff,FoldVertical,ListTodo,Settings,X} from "lucide-react";
import {useLocationLane,toggleLocationLane} from "./useLocationLane.js";
import {onColour} from "./appearance.js";
import "./CalendarNavigation.css";
const Stars=()=> <svg viewBox="0 0 26 24" width="23" height="23" aria-hidden="true"><path fill="currentColor" d="M9 2C10 8 12 10 18 11C12 12 10 14 9 20C8 14 6 12 0 11C6 10 8 8 9 2ZM20 12C20.6 15.4 21.6 16.4 25 17C21.6 17.6 20.6 18.6 20 22C19.4 18.6 18.4 17.6 15 17C18.4 16.4 19.4 15.4 20 12Z"/></svg>;
const tools=[["journal","Journal",BookOpen],["photos","Photo journal",Camera],["detection","Activity detection",Stars],["adventure","Adventure",Map],["condense","Condensed timeline",FoldVertical],["tasks","Tasks",ListTodo],["settings","Calendar settings",Settings]];
export default function DailyPlannerTools({palette:p,condensed,onCondense,journal,photos,detection,adventure,tasks,settings,visibleTools=null}){
 const locationOn=useLocationLane();
 const [panel,setPanel]=useState(null),[mapOpen,setMapOpen]=useState(false);
 const contents={journal,photos,detection,tasks,settings};
 const [flash,setFlash]=useState(0),timer=useRef(null),sequence=useRef(0);useEffect(()=>()=>clearTimeout(timer.current),[]);
 const unavailable=()=>{clearTimeout(timer.current);setFlash(++sequence.current);timer.current=setTimeout(()=>setFlash(0),720)};
 const theme={"--cal-surface":p.surface,"--cal-frame":p.frame,"--cal-bg":p.background,"--cal-grid":p.grid,"--cal-text":p.text,"--cal-muted":p.muted,"--cal-accent":p.accent,"--cal-on-accent":onColour(p.accent)};
 return <div className="ft-daily-tools" style={theme}>
 <div className="ft-daily-tool-row" role="group" aria-label="Daily planner tools">{tools.filter(([id])=>!visibleTools||visibleTools.includes(id)).map(([id,label,Icon])=>id==="adventure"?<div key={id} className="ft-adventure-split" role="group" aria-label="Adventure controls"><button type="button" aria-label="Adventure" title="Open Adventure map" aria-pressed={mapOpen} onClick={()=>setMapOpen(v=>!v)}><Icon size={23}/></button><button type="button" className="ft-adventure-location-toggle" aria-label="Show location history on timeline" aria-pressed={locationOn} title={locationOn?"Hide locations":"Show locations"} onClick={toggleLocationLane}>{locationOn?<MapPin size={15}/>:<EyeOff size={15}/>}</button></div>:<button key={id==="detection"?"detection:"+flash:id} type="button" className={id==="detection"&&flash?"ft-detection-unavailable":undefined} aria-label={label} title={label} aria-pressed={id==="condense"?condensed:id==="adventure"?mapOpen:panel===id} onClick={()=>id==="detection"&&!detection?unavailable():id==="condense"?onCondense():id==="adventure"?setMapOpen(v=>!v):setPanel(v=>v===id?null:id)}><Icon size={23}/></button>)}</div>
 {panel&&<section className="ft-daily-tool-panel"><header><strong>{tools.find(t=>t[0]===panel)?.[1]}</strong><button type="button" aria-label="Close panel" onClick={()=>setPanel(null)}><X size={18}/></button></header>{contents[panel]}</section>}
 {mapOpen&&adventure(()=>setMapOpen(false))}
 </div>
}
