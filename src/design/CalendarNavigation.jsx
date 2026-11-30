import React from "react";
import {ChevronLeft,ChevronRight,CalendarDays,LayoutList,Columns2} from "lucide-react";
import {onColour} from "./appearance.js";
import "./CalendarNavigation.css";

export function CalendarNotebookHeader({view,onView,date,onDateStep,onToday,year,onYearStep,layout,onLayout,palette}){
  const dateLabel=new Date(date+"T12:00:00").toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"});
  return <header className="ft-cal-notebook" style={{"--cal-bg":palette.background,"--cal-frame":palette.frame,"--cal-surface":palette.surface,"--cal-grid":palette.grid,"--cal-text":palette.text,"--cal-muted":palette.muted,"--cal-accent":palette.accent,"--cal-on-accent":onColour(palette.accent)}}>
    <nav className="ft-cal-tabs" aria-label="Calendar views">
      {[["daily","Daily"],["monthly","Monthly"]].map(([id,label])=><button key={id} type="button" aria-current={view===id?"page":undefined} onClick={()=>onView(id)}>{label}</button>)}
    </nav>
    <div className="ft-cal-nav-row">
      <button className="ft-cal-arrow" type="button" aria-label={view==="daily"?"Previous day":"Previous year"} onClick={()=>view==="daily"?onDateStep(-1):onYearStep(-1)}><ChevronLeft size={20}/></button>
      <div className="ft-cal-date-label">{view==="daily"?dateLabel:year}</div>
      <button className="ft-cal-arrow" type="button" aria-label={view==="daily"?"Next day":"Next year"} onClick={()=>view==="daily"?onDateStep(1):onYearStep(1)}><ChevronRight size={20}/></button>
      <button className="ft-cal-today" type="button" onClick={onToday}>Today</button>
    </div>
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
