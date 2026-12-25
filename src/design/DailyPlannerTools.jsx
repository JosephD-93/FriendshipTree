import React,{useState,useEffect} from "react";
import DailySettingsStudio from "./DailySettingsStudio.jsx";
import {SymptomDaily,SYMPTOM_EDIT_EVENT} from "./SymptomDaily.jsx";
import {gestureHaptic} from "./haptics.js";
import {BookOpen,Camera,Map,Apple,Minimize2,ListTodo,Settings,X,Smile,HeartPulse} from "lucide-react";
import DailyLogControls from "./DailyLogControls.jsx";
import ExerciseOverview from "./ExerciseOverview.jsx";
import PageGuide from "./PageGuide.jsx";
import {Dumbbell} from "lucide-react";
import {BacteriumIcon} from "./LogControls.jsx";
import {onColour} from "./appearance.js";
import "./CalendarNavigation.css";
import CalendarCompressionButton from "./CalendarCompressionButton.jsx";
const tools=[["journal","Journal",BookOpen],["photos","Photo journal",Camera],["adventure","Adventure",Map],["condense","Condensed timeline",Minimize2],["tasks","Tasks",ListTodo],["mood","Mood",Smile],["symptoms","Symptoms & medication",BacteriumIcon],["food","Food log",Apple],["health","Health & activity",Dumbbell],["settings","Calendar settings",Settings]];
export default function DailyPlannerTools({day,palette:p,condensed,onCondense,journal,photos,adventure,tasks,settings,mood,visibleTools=null,foodDiaryEntries=[],healthData,exerciseEvents=[]}){
 const [panel,setPanel]=useState(null),[mapOpen,setMapOpen]=useState(false);
 const symptomEnabled=!!day&&(!visibleTools||visibleTools.includes("symptoms"));
 useEffect(()=>{if(!symptomEnabled)return;const open=()=>setPanel("symptoms");window.addEventListener(SYMPTOM_EDIT_EVENT,open);return()=>window.removeEventListener(SYMPTOM_EDIT_EVENT,open)},[symptomEnabled]);
 const photoControl=React.isValidElement(photos)&&Array.isArray(photos.props.children)?photos.props.children.find(c=>c?.props?.className==="ft-photo-journal-view-toggle"):null;
 const contents={journal,photos,tasks,settings:visibleTools?settings:<DailySettingsStudio palette={p} settings={settings} condensed={condensed} onCondense={onCondense} photoControl={photoControl}/>,mood,food:<DailyLogControls key={day} day={day} palette={p} foodDiaryEntries={foodDiaryEntries} onClose={()=>setPanel(null)}/>};
 const theme={"--cal-surface":p.surface,"--cal-frame":p.frame,"--cal-bg":p.background,"--cal-grid":p.grid,"--cal-text":p.text,"--cal-muted":p.muted,"--cal-accent":p.accent,"--cal-on-accent":onColour(p.accent)};
 return <div className="ft-daily-tools" style={theme}>
 <div className="ft-daily-tool-row" role="group" aria-label="Daily planner tools">{tools.filter(([id])=>(!visibleTools||visibleTools.includes(id))&&!(id==="food"&&panel==="food")).map(([id,label,Icon])=>id==="condense"?<CalendarCompressionButton key={id} compressed={condensed} onToggle={onCondense}/>:id==="adventure"?<button key={id} type="button" aria-label="Adventure" title="Open Adventure and automated activities" aria-pressed={mapOpen} onClick={()=>setMapOpen(v=>!v)}><Icon size={23}/></button>:<button key={id} type="button" aria-label={label} title={label} aria-pressed={id==="condense"?condensed:id==="adventure"?mapOpen:panel===id} onClick={()=>{gestureHaptic("tick");setPanel(v=>v===id?null:id)}}><Icon size={23}/></button>)}</div>
 {panel==="health"&&<ExerciseOverview key={day} day={day} healthData={healthData} events={exerciseEvents} palette={p} initialPage="today" onClose={()=>setPanel(null)}/>}
 {!visibleTools&&<div style={{display:"flex",justifyContent:"flex-end"}}><PageGuide page="daily" palette={p}/></div>}
 {panel&&panel!=="symptoms"&&panel!=="health"&&<section className={"ft-daily-tool-panel"+(panel==="food"?" ft-daily-food-panel":"")}>{panel!=="food"&&<header><strong>{tools.find(t=>t[0]===panel)?.[1]}</strong><button type="button" aria-label="Close panel" onClick={()=>setPanel(null)}><X size={18}/></button></header>}{contents[panel]}</section>}
 {symptomEnabled&&<section className="ft-daily-tool-panel" hidden={panel!=="symptoms"} style={panel==="symptoms"?undefined:{display:"none"}}><header><strong>Symptoms &amp; medication</strong><button type="button" aria-label="Close symptoms" onClick={()=>setPanel(null)}><X size={18}/></button></header><SymptomDaily day={day} condensed={condensed} listen embedded active={panel==="symptoms"}/></section>}
 {mapOpen&&adventure(()=>setMapOpen(false))}
 </div>
}
