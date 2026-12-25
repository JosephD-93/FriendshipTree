import React,{useState,useEffect,useRef} from "react";
import {ChevronLeft,ChevronRight,CalendarDays,LayoutList,Columns2,Camera} from "lucide-react";
import {onColour} from "./appearance.js";
import "./CalendarNavigation.css";
import ChristmasSnow from "./ChristmasSnow.jsx";

export function CalendarNotebookHeader({view,onView,date,onDateStep,onToday,year,onYearStep,layout,onLayout,palette,connection,weekMode,onWeekMode,photoMode=false,contentMode=photoMode?"photos":"activities",onPhotoMode,monthlyContentMode=contentMode,onMonthlyPhotoMode}){
  const [shownLabel,setShownLabel]=useState(null),labelTimer=useRef(null),snowRoot=useRef(null);
  useEffect(()=>()=>clearTimeout(labelTimer.current),[]);
  const switchWeek=id=>{clearTimeout(labelTimer.current);setShownLabel(id);onWeekMode(id);labelTimer.current=setTimeout(()=>setShownLabel(null),1100)};
  const MonthlyPhotoIcon=Camera;
  const monthlyPhotoLabel=monthlyContentMode==="activities"?"Events only":monthlyContentMode==="combined"?"Photos and events":"Photos only";
  const dateLabel=new Date(date+"T12:00:00").toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"});
  const isToday=date===(()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")})();
  return <header ref={snowRoot} className="ft-cal-notebook" style={{"--cal-bg":palette.background,"--cal-frame":palette.background,"--cal-surface":palette.surface,"--cal-grid":palette.grid,"--cal-text":palette.text,"--cal-muted":palette.muted,"--cal-accent":palette.accent,"--cal-on-accent":onColour(palette.accent)}}>
    <ChristmasSnow day={date} root={snowRoot} view={view}/>
    <nav className="ft-cal-tabs" aria-label="Calendar views">
      {[["daily","Daily"],["weekly","Weekly"],["monthly","Monthly"],["timeline","Timeline"],["tasks","Tasks"]].map(([id,label])=><button key={id} type="button" aria-current={view===id?"page":undefined} onClick={()=>onView(id)}>{label}</button>)}
    </nav>
    {view!=="tasks"&&view!=="daily"&&<div className={"ft-cal-nav-row"+(view==="monthly"?" ft-cal-month-nav":"")}>
      {view==="monthly"&&<button type="button" className="ft-cal-month-photo-switch" data-content-mode={monthlyContentMode} title={monthlyPhotoLabel+" · tap to change"} aria-label={"Monthly calendar: "+monthlyPhotoLabel+". Tap to change"} onClick={onMonthlyPhotoMode}><MonthlyPhotoIcon size={21}/></button>}
      <div className="ft-cal-date-centre">
        <button className="ft-cal-arrow" type="button" aria-label={view==="weekly"?"Previous week":view==="monthly"?"Previous year":"Previous day"} onClick={()=>view==="monthly"?onYearStep(-1):onDateStep(view==="weekly"?-7:-1)}><ChevronLeft size={20}/></button>
        <span className="ft-cal-date-centre-label">{view==="monthly"?year:dateLabel}</span>
        <button className="ft-cal-arrow" type="button" aria-label={view==="weekly"?"Next week":view==="monthly"?"Next year":"Next day"} onClick={()=>view==="monthly"?onYearStep(1):onDateStep(view==="weekly"?7:1)}><ChevronRight size={20}/></button>
      </div>
      {(view==="monthly"||!isToday)&&<button className="ft-cal-today" type="button" onClick={onToday}>Today</button>}

    </div>}

    {connection}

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
