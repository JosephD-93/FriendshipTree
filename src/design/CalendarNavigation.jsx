import React,{useState,useEffect,useRef} from "react";
import {ChevronLeft,ChevronRight,CalendarDays,LayoutList,Columns2} from "lucide-react";
import {onColour} from "./appearance.js";
import "./CalendarNavigation.css";

export function CalendarNotebookHeader({view,onView,date,onDateStep,onToday,year,onYearStep,layout,onLayout,palette,connection,weekMode,onWeekMode,photoMode=false,contentMode=photoMode?"photos":"activities",onPhotoMode}){
  const [shownLabel,setShownLabel]=useState(null),labelTimer=useRef(null);
  useEffect(()=>()=>clearTimeout(labelTimer.current),[]);
  const switchWeek=id=>{clearTimeout(labelTimer.current);setShownLabel(id);onWeekMode(id);labelTimer.current=setTimeout(()=>setShownLabel(null),1100)};
  const dateLabel=new Date(date+"T12:00:00").toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"});
  const isToday=date===(()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")})();
  return <header className="ft-cal-notebook" style={{"--cal-bg":palette.background,"--cal-frame":palette.frame,"--cal-surface":palette.surface,"--cal-grid":palette.grid,"--cal-text":palette.text,"--cal-muted":palette.muted,"--cal-accent":palette.accent,"--cal-on-accent":onColour(palette.accent)}}>
    <nav className="ft-cal-tabs" aria-label="Calendar views">
      {[["daily","Daily"],["weekly","Weekly"],["monthly","Monthly"],["timeline","Timeline"],["tasks","Tasks"]].map(([id,label])=><button key={id} type="button" aria-current={view===id?"page":undefined} onClick={()=>onView(id)}>{label}</button>)}
    </nav>
    {view!=="tasks"&&<div className="ft-cal-nav-row">
      <div className="ft-cal-date-centre">
        <button className="ft-cal-arrow" type="button" aria-label={view==="weekly"?"Previous week":view==="monthly"?"Previous year":"Previous day"} onClick={()=>view==="monthly"?onYearStep(-1):onDateStep(view==="weekly"?-7:-1)}><ChevronLeft size={20}/></button>
        <span className="ft-cal-date-centre-label">{view==="monthly"?year:dateLabel}</span>
        <button className="ft-cal-arrow" type="button" aria-label={view==="weekly"?"Next week":view==="monthly"?"Next year":"Next day"} onClick={()=>view==="monthly"?onYearStep(1):onDateStep(view==="weekly"?7:1)}><ChevronRight size={20}/></button>
      </div>
      {(view==="monthly"||!isToday)&&<button className="ft-cal-today" type="button" onClick={onToday}>Today</button>}
      {view==="weekly"&&!photoMode&&<div className="ft-cal-week-mode" role="group" aria-label="Weekly view style">{[["day","Day"],["events","Events"]].map(([id,label])=><button key={id} type="button" aria-pressed={weekMode===id} aria-label={label+" view"} title={label+" view"} onClick={()=>switchWeek(id)}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">{(id==="day"?[4,12,20]:[8,12,16]).map(y=><path key={y} d={"M4 "+y+"H20"} stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>)}</svg><span className={"ft-cal-week-label"+(shownLabel===id?" ft-cal-week-label-visible":"")} aria-hidden="true">{label}</span></button>)}</div>}
    </div>}

    {connection}
    {view==="monthly"&&<div className="ft-cal-month-format" role="group" aria-label="Monthly layout">
      {[["stack","Stack"],["row","Row"]].map(([id,label])=><button key={id} type="button" aria-pressed={layout===id} onClick={()=>onLayout(id)}>{label}</button>)}
    </div>}
  </header>;
}
export function CalendarFormat({value,onChange,palette}){
  const options=[["auto","Adaptive",CalendarDays],["vertical","Vertical",LayoutList],["horizontal","Horizontal",Columns2]];
  return <section className="ft-cal-format" style={{"--cal-surface":palette.surface,"--cal-frame":palette.frame,"--cal-grid":palette.grid,"--cal-text":palette.text,"--cal-muted":palette.muted,"--cal-accent":palette.accent}}>
    <h3>Timeline format</h3>
    <div className="ft-cal-format-options" role="group" aria-label="Timeline format">
      {options.map(([id,label,Icon])=><button key={id} type="button" aria-pressed={value===id} onClick={()=>onChange(id)}><Icon size={18}/><span>{label}</span></button>)}
    </div>
  </section>;
}
