import React,{useState,useMemo} from "react";
import {AvailabilityControls} from "./AvailabilityOverlay.jsx";
import {ListTodo,Flag,BookOpen,Camera} from "lucide-react";
import {tasksForDay} from "./taskOrganiser.js";
import {NowDot} from "./CalendarNow.jsx";
import {weekDates,sortedWeekEvents,weekMinutes,weekTime,shortEventDuration} from "./calendarWeek.js";
import {onColour,calendarIdentityStyle} from "./appearance.js";
import WeeklyTimeline from "./WeeklyTimeline.jsx";
import {CalendarPhotoStrip} from "./CalendarPhotoView.jsx";
import "./WeeklyCalendar.css";
export default function WeeklyCalendar({day,events,birthdays,people,onDay,onAdd,palette,now,mode="events",tasks=[],notes={},photos={},availabilityAppearance,showPhotos=false,photoSettings}){
  const today=now.date;
  const [ids,setIds]=useState([]),[availabilityMode,setAvailabilityMode]=useState("blocked"),[activityColours,setActivityColours]=useState(false);
  const selectedPeople=useMemo(()=>people.filter(p=>ids.includes(p.id)),[people,ids]);
  const marker=active=><div className={"ft-now-compact"+(active?" ft-now-compact-active":"")}><NowDot inline color={palette.accent}/><span>{weekTime(now.minute)} · Now</span></div>;
  return <section className="ft-week" aria-label="Week overview" style={{"--wk-bg":palette.background,"--wk-card":palette.surface,"--wk-frame":palette.frame,"--wk-text":palette.text,"--wk-muted":palette.muted,"--wk-grid":palette.grid,"--wk-accent":palette.accent,"--wk-on":onColour(palette.accent)}}>
    {<AvailabilityControls people={people} ids={ids} setIds={setIds} mode={availabilityMode} setMode={setAvailabilityMode} activityColours={activityColours} setActivityColours={setActivityColours}/>}
    {mode==="day"||selectedPeople.length>0?<WeeklyTimeline day={day} events={events} birthdays={birthdays} onDay={onDay} onAdd={onAdd} palette={palette} now={now} availabilityPeople={selectedPeople} availabilityMode={availabilityMode} appearance={availabilityAppearance} activityColours={activityColours} photos={showPhotos?photos:{}} showPhotos={showPhotos} photoSettings={photoSettings}/>:<div className="ft-week-grid">{weekDates(day).map((key,index)=>{
      const date=new Date(key+"T12:00:00"),list=sortedWeekEvents(events[key]),birth=birthdays[key]||[],isToday=key===today;
      const activeIndex=isToday?list.findIndex(e=>{const start=weekMinutes(e.startTime),end=weekMinutes(e.endTime);return start!==null&&start<=now.minute&&now.minute<(end!==null&&end>start?end:start+30)}):-1;
      const nextIndex=isToday&&activeIndex<0?list.findIndex(e=>{const start=weekMinutes(e.startTime);return start!==null&&start>now.minute}):-1;
      const relevant=tasksForDay(tasks,key,today),d=notes[key]||{},oldTodos=d.todos||[],total=relevant.length+oldTodos.length,done=relevant.filter(t=>t.done).length+oldTodos.filter(t=>t.done).length;
      return <article key={key} className="ft-week-day" data-today={isToday||undefined}>
        <header className="ft-week-day-head">
          <button type="button" className="ft-week-date" aria-current={isToday?"date":undefined} aria-label={date.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"})} onClick={()=>onDay(key)}><span>{date.toLocaleDateString("en-GB",{weekday:"short"})}</span><strong>{date.getDate()}{(index===0||date.getDate()===1)&&<small className="ft-week-month-label"> {date.toLocaleDateString("en-GB",{month:"short"})}</small>}</strong></button>
        </header>
        <div className="ft-week-items">
          {birth.map(p=><div key={"b-"+p.id} className="ft-week-birthday">{p.img?<img src={p.img} alt=""/>:<span className="ft-week-avatar">{(p.label||"?")[0]}</span>}<span>{p.label||"Birthday"} <small>Birthday</small></span></div>)}
          {list.map((event,i)=>{
            const color=event.color|| (event.device?"#4285f4":palette.accent),attendees=(event.peopleIds||event.nodeIds||[]).map(id=>people.find(p=>p.id===id)).filter(Boolean);
            return <React.Fragment key={(event.id||event.title)+"-"+i}>{isToday&&nextIndex===i&&marker(false)}<div className={"ft-week-event"+(shortEventDuration(weekMinutes(event.startTime),weekMinutes(event.endTime))?" short-duration":"")} style={{"--event-color":color,...calendarIdentityStyle(palette,event,color)}} title={event.title}>
              {!shortEventDuration(weekMinutes(event.startTime),weekMinutes(event.endTime))&&<span className="ft-week-time">{event.startTime?(event.startTime+(event.endTime?" – "+event.endTime:"")):"All day"}</span>}<strong>{event.title}</strong>{shortEventDuration(weekMinutes(event.startTime),weekMinutes(event.endTime))&&<span className="ft-short-duration">{shortEventDuration(weekMinutes(event.startTime),weekMinutes(event.endTime))}</span>}
              {attendees.length>0&&<span className="ft-week-attendees">{attendees.map(p=>p.img?<img key={p.id} src={p.img} alt={p.label} title={p.label}/>:<span className="ft-week-avatar" key={p.id} title={p.label}>{(p.label||"?")[0]}</span>)}</span>}
            {isToday&&activeIndex===i&&marker(true)}</div></React.Fragment>;
          })}
          {isToday&&activeIndex<0&&nextIndex<0&&marker(false)}
          {showPhotos&&photos[key]?.length>0&&<CalendarPhotoStrip photos={photos[key]} photoSettings={photoSettings}/>}{!birth.length&&!list.length&&<span className="ft-week-empty">No events</span>}
          <div className="ft-week-summary">{[[ListTodo,total?done+"/"+total:null,"Tasks"],[Flag,d.priorities?.length,"Priorities"],[BookOpen,d.journal?.length,"Journal entries"],[Camera,photos[key]?.length,"Photos"]].map(([Icon,value,label])=>value?<span key={label} title={label} aria-label={label+" "+value}><Icon size={12}/>{value}</span>:null)}</div>
        </div>
      </article>;
    })}</div>}
  </section>;
}
