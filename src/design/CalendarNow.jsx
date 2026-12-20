import React,{useEffect,useState} from "react";
import {calendarNow} from "./calendarNow.js";
import "./CalendarNow.css";
export function useCalendarNow(){
  const [now,setNow]=useState(()=>calendarNow());
  useEffect(()=>{let timer;const refresh=()=>{clearTimeout(timer);if(document.hidden)return;const next=calendarNow();setNow(prev=>prev.date===next.date&&prev.minute===next.minute?prev:next);timer=setTimeout(refresh,60000-Date.now()%60000+40)};refresh();document.addEventListener("visibilitychange",refresh);window.addEventListener("focus",refresh);return()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",refresh);window.removeEventListener("focus",refresh)}},[]);
  return now;
}
export function NowLine({minute,color}){return <div aria-hidden="true" className="ft-now-line" style={{top:minute/1440*100+"%","--now-color":color||"#10b981"}}/>}
export function NowDot({minute,color,inline=false}){return <span role="img" aria-label="Current time" className={"ft-now-dot"+(inline?" ft-now-dot-inline":"")} style={{...(inline?{}:{top:minute/1440*100+"%"}),"--now-color":color||"#10b981"}}/>}
