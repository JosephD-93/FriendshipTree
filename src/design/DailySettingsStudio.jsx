import React,{useState} from "react";
import {useTravelEvidenceRail,setTravelEvidenceRail} from "./TravelEvidenceRail.jsx";
import {useChristmasSnow} from "./ChristmasSnow.jsx";
import {setSnowEnabled} from "./christmasSnow.js";
import {CalendarDays,Clock,Camera,MapPin,Smile,HeartPulse,Minimize2,SlidersHorizontal,ChevronDown,Settings,Snowflake} from "lucide-react";
import {DesignCard,DesignButton} from "./DesignControls.jsx";
import {CalendarFormat} from "./CalendarNavigation.jsx";
import {CalendarPhotoSettings} from "./CalendarPhotoView.jsx";
import {HourLabelSettings} from "./DailyActivityGrid.jsx";
import {useMoodLane,setMoodLane} from "./StateOfMind.jsx";
import {useLocationLane,toggleLocationLane} from "./useLocationLane.js";
import {useSymptomLane,setSymptomLane} from "./useSymptomLane.js";
import {gestureHaptic} from "./haptics.js";
import {LogInfo} from "./LogControls.jsx";
import {designVariables} from "./appearance.js";
import "./DailySettingsStudio.css";
function Toggle({label,Icon,value,change}){return <button type="button" role="switch" aria-checked={value} className="ft-daily-studio-toggle" onClick={()=>{change(!value);gestureHaptic("tick")}}><Icon size={18}/><span>{label}</span><i aria-hidden="true"/></button>}
export default function DailySettingsStudio({palette:p,settings,condensed,onCondense,photoControl}){
 const [advanced,setAdvanced]=useState(false),mood=useMoodLane(),location=useLocationLane(),symptoms=useSymptomLane(),snow=useChristmasSnow(),evidence=useTravelEvidenceRail();
 // Identify shared controls by component identity, not array position or minified names.
 const children=React.isValidElement(settings)&&settings.type==="div"?React.Children.toArray(settings.props.children):React.Children.toArray(settings);
 const quick=children.filter(c=>[CalendarFormat,HourLabelSettings,CalendarPhotoSettings].includes(c?.type)),other=children.filter(c=>!quick.includes(c));
 const visual=quick.filter(c=>c.type!==CalendarPhotoSettings),photos=quick.filter(c=>c.type===CalendarPhotoSettings);
 return <div className="ft-daily-settings-studio" style={{...designVariables(p),"--ds-accent":p.accent,"--ds-text":p.text,"--ds-muted":p.muted,"--ds-grid":p.grid,"--ds-surface":p.surface,"--ds-frame":p.frame}}>
 <DesignCard palette={p} style={{display:"grid",gap:8}}>
 <strong className="ft-daily-studio-heading"><SlidersHorizontal size={17}/> Timeline visibility</strong>
 <Toggle label="Condensed timeline" Icon={Minimize2} value={condensed} change={onCondense}/>
 <Toggle label="Location column" Icon={MapPin} value={location} change={toggleLocationLane}/>
 <Toggle label="Travel evidence strip" Icon={MapPin} value={evidence} change={setTravelEvidenceRail}/>
 <Toggle label="Mood markers" Icon={Smile} value={mood} change={setMoodLane}/>
 <Toggle label="Symptoms column" Icon={HeartPulse} value={symptoms} change={setSymptomLane}/>
 <Toggle label="Christmas snowfall" Icon={Snowflake} value={snow} change={setSnowEnabled}/>
 <div className="ft-daily-studio-preview" aria-label="Illustrative preview of timeline visibility"><div className="ft-daily-studio-preview-hour">8<br/>9</div><div className="ft-daily-studio-preview-main"><span>Example activity</span>{mood&&<Smile size={17}/>}</div>{symptoms&&<div className="ft-daily-studio-preview-rail"><HeartPulse size={17}/></div>}{location&&<div className="ft-daily-studio-preview-rail"><MapPin size={17}/></div>}</div>
 <small style={{color:p.muted}}>{condensed?"Condensed timeline":"Timed calendar"}</small><LogInfo label="About timeline visibility">Visibility changes apply immediately. Records are not deleted.</LogInfo>
 </DesignCard>
 {visual.length>0&&<section className="ft-daily-studio-group"><strong className="ft-daily-studio-heading"><Clock size={17}/> Layout and time</strong>{visual}</section>}
 {(photos.length>0||photoControl)&&<section className="ft-daily-studio-group"><strong className="ft-daily-studio-heading"><Camera size={17}/> Photos</strong>{photoControl}{photos}</section>}
 <DesignButton palette={p} aria-expanded={advanced} onClick={()=>{setAdvanced(v=>!v);gestureHaptic("tick")}} style={{width:"100%",display:"flex",justifyContent:"space-between",alignItems:"center"}}><span className="ft-daily-studio-heading"><Settings size={17}/> Advanced calendar settings</span><ChevronDown size={18} style={{transform:advanced?"rotate(180deg)":"none"}}/></DesignButton>
 {advanced&&<div className="ft-daily-studio-group">{other}</div>}
 </div>
}
