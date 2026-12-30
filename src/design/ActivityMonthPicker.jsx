import React,{useState} from "react";
import {ChevronLeft,ChevronRight} from "lucide-react";
import {calendarDateKey} from "./calendarWeek.js";
export default function ActivityMonthPicker({day,dates=[],onSelect}){
 const [month,setMonth]=useState(()=>new Date((day||calendarDateKey(new Date()))+"T12:00:00"));
 const y=month.getFullYear(),m=month.getMonth(),offset=(new Date(y,m,1).getDay()+6)%7,count=new Date(y,m+1,0).getDate(),ordered=[...new Set(dates.filter(Boolean))].sort();
 return <section className="ft-activity-month-picker" aria-label="Choose dates"><div className="ft-task-month"><button type="button" aria-label="Previous month" onClick={()=>setMonth(new Date(y,m-1,1))}><ChevronLeft/></button><strong>{month.toLocaleDateString("en-GB",{month:"long",year:"numeric"})}</strong><button type="button" aria-label="Next month" onClick={()=>setMonth(new Date(y,m+1,1))}><ChevronRight/></button></div><div className="ft-task-date-grid">{["M","T","W","T","F","S","S"].map((d,i)=><small key={"h"+i}>{d}</small>)}{Array.from({length:offset},(_,i)=><span key={"o"+i}/>)}{Array.from({length:count},(_,i)=>{const date=calendarDateKey(new Date(y,m,i+1));return <button key={date} type="button" aria-label={date} aria-pressed={ordered.includes(date)} data-between={ordered.length===2&&date>ordered[0]&&date<ordered[1]||undefined} onClick={()=>onSelect(date)}>{i+1}</button>})}</div></section>;
}
