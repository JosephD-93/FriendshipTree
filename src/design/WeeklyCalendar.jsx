import React from "react";
import {Plus} from "lucide-react";
import {calendarDateKey,weekDates,sortedWeekEvents} from "./calendarWeek.js";
import {onColour} from "./appearance.js";
import WeeklyTimeline from "./WeeklyTimeline.jsx";
import "./WeeklyCalendar.css";
export default function WeeklyCalendar({day,events,birthdays,people,onDay,onAdd,palette,mode="events"}){
  const today=calendarDateKey(new Date());
  return <section className="ft-week" aria-label="Week overview" style={{"--wk-bg":palette.background,"--wk-card":palette.surface,"--wk-frame":palette.frame,"--wk-text":palette.text,"--wk-muted":palette.muted,"--wk-grid":palette.grid,"--wk-accent":palette.accent,"--wk-on":onColour(palette.accent)}}>
    {mode==="day"?<WeeklyTimeline day={day} events={events} birthdays={birthdays} onDay={onDay} onAdd={onAdd} palette={palette}/>:<div className="ft-week-grid">{weekDates(day).map(key=>{
      const date=new Date(key+"T12:00:00"),list=sortedWeekEvents(events[key]),birth=birthdays[key]||[],isToday=key===today;
      return <article key={key} className="ft-week-day" data-today={isToday||undefined}>
        <header className="ft-week-day-head">
          <button type="button" className="ft-week-date" aria-current={isToday?"date":undefined} onClick={()=>onDay(key)}><span>{date.toLocaleDateString("en-GB",{weekday:"short"})}</span><strong>{date.getDate()}</strong></button>
          <button type="button" className="ft-week-add" aria-label={"Add event "+date.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"short"})} onClick={()=>onAdd(key)}><Plus size={18}/></button>
        </header>
        <div className="ft-week-items">
          {birth.map(p=><div key={"b-"+p.id} className="ft-week-birthday">{p.img?<img src={p.img} alt=""/>:<span className="ft-week-avatar">{(p.label||"?")[0]}</span>}<span>{p.label||"Birthday"} <small>Birthday</small></span></div>)}
          {list.map((event,i)=>{
            const color=event.color|| (event.device?"#4285f4":palette.accent),attendees=(event.peopleIds||event.nodeIds||[]).map(id=>people.find(p=>p.id===id)).filter(Boolean);
            return <div key={(event.id||event.title)+"-"+i} className="ft-week-event" style={{"--event-color":color}} title={event.title}>
              <span className="ft-week-time">{event.startTime?(event.startTime+(event.endTime?" – "+event.endTime:"")):"All day"}</span><strong>{event.title}</strong>
              {attendees.length>0&&<span className="ft-week-attendees">{attendees.map(p=>p.img?<img key={p.id} src={p.img} alt={p.label} title={p.label}/>:<span className="ft-week-avatar" key={p.id} title={p.label}>{(p.label||"?")[0]}</span>)}</span>}
            </div>;
          })}
          {!birth.length&&!list.length&&<span className="ft-week-empty">No events</span>}
        </div>
      </article>;
    })}</div>}
  </section>;
}
