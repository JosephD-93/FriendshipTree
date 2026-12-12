import React,{useState} from "react";
import {BookOpen,Camera,Map,MapPin,EyeOff,Minimize2,ListTodo,Settings,X,Smile} from "lucide-react";
import {useLocationLane,toggleLocationLane} from "./useLocationLane.js";
import {onColour} from "./appearance.js";
import "./CalendarNavigation.css";
import CalendarCompressionButton from "./CalendarCompressionButton.jsx";
const tools=[["journal","Journal",BookOpen],["photos","Photo journal",Camera],["adventure","Adventure",Map],["condense","Condensed timeline",Minimize2],["tasks","Tasks",ListTodo],["mood","Mood",Smile],["settings","Calendar settings",Settings]];
export default function DailyPlannerTools({palette:p,condensed,onCondense,journal,photos,adventure,tasks,settings,mood,visibleTools=null}){
 const locationOn=useLocationLane();
 const [panel,setPanel]=useState(null),[mapOpen,setMapOpen]=useState(false);
 const contents={journal,photos,tasks,settings,mood};
 const theme={"--cal-surface":p.surface,"--cal-frame":p.frame,"--cal-bg":p.background,"--cal-grid":p.grid,"--cal-text":p.text,"--cal-muted":p.muted,"--cal-accent":p.accent,"--cal-on-accent":onColour(p.accent)};
 return <div className="ft-daily-tools" style={theme}>
 <div className="ft-daily-tool-row" role="group" aria-label="Daily planner tools">{tools.filter(([id])=>!visibleTools||visibleTools.includes(id)).map(([id,label,Icon])=>id==="condense"?<CalendarCompressionButton key={id} compressed={condensed} onToggle={onCondense}/>:id==="adventure"?<div key={id} className="ft-adventure-split" role="group" aria-label="Adventure controls"><button type="button" aria-label="Adventure" title="Open Adventure and automated activities" aria-pressed={mapOpen} onClick={()=>setMapOpen(v=>!v)}><Icon size={23}/></button><button type="button" className="ft-adventure-location-toggle" aria-label="Show location history on timeline" aria-pressed={locationOn} title={locationOn?"Hide locations":"Show locations"} onClick={toggleLocationLane}>{locationOn?<MapPin size={15}/>:<EyeOff size={15}/>}</button></div>:<button key={id} type="button" aria-label={label} title={label} aria-pressed={id==="condense"?condensed:id==="adventure"?mapOpen:panel===id} onClick={()=>id==="condense"?onCondense():id==="adventure"?setMapOpen(v=>!v):setPanel(v=>v===id?null:id)}><Icon size={23}/></button>)}</div>
 {panel&&<section className="ft-daily-tool-panel"><header><strong>{tools.find(t=>t[0]===panel)?.[1]}</strong><button type="button" aria-label="Close panel" onClick={()=>setPanel(null)}><X size={18}/></button></header>{contents[panel]}</section>}
 {mapOpen&&adventure(()=>setMapOpen(false))}
 </div>
}
