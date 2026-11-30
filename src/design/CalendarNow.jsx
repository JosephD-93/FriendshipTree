import React,{useEffect,useState} from "react";
import {calendarNow} from "./calendarNow.js";
import "./CalendarNow.css";
export function useCalendarNow(){
  const [now,setNow]=useState(()=>calendarNow());
  useEffect(()=>{const refresh=()=>{const next=calendarNow();setNow(prev=>prev.date===next.date&&prev.minute===next.minute?prev:next)};const timer=setInterval(refresh,15000);document.addEventListener("visibilitychange",refresh);return()=>{clearInterval(timer);document.removeEventListener("visibilitychange",refresh)}},[]);
  return now;
}
export function NowLine({minute,color}){return <div aria-hidden="true" className="ft-now-line" style={{top:minute/1440*100+"%","--now-color":color||"#10b981"}}/>}
export function NowDot({minute,color,inline=false}){return <span role="img" aria-label="Current time" className={"ft-now-dot"+(inline?" ft-now-dot-inline":"")} style={{...(inline?{}:{top:minute/1440*100+"%"}),"--now-color":color||"#10b981"}}/>}
