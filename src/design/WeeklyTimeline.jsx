import {continuationLabel} from "./eventEditor.js";
import {calendarIdentityStyle} from "./appearance.js";
import React,{useEffect,useState} from "react";
import {CalendarPhotoRail} from "./CalendarPhotoView.jsx";
import {photoLayout} from "./calendarPhotoModel.js";
import {AvailabilityLayer} from "./AvailabilityOverlay.jsx";
import {Plus} from "lucide-react";
import {NowDot,NowLine} from "./CalendarNow.jsx";
import {calendarDateKey,weekDates,weekTime,weekTimelineEvents,shortEventDuration} from "./calendarWeek.js";
export default function WeeklyTimeline({day,events,availabilityEvents=events,birthdays,onDay,onAdd,palette,now,availabilityPeople=[],availabilityMode="blocked",appearance,activityColours=false,photos={},showPhotos=false,photoSettings}){
  const dates=weekDates(day),today=now.date,[selected,setSelected]=useState(null);
  useEffect(()=>setSelected(null),[dates[0]]);
  const collage=photoLayout(photoSettings).placement==="overlap";
  const hours=Array.from({length:24},(_,i)=>i),slots=Array.from({length:48},(_,i)=>i);
  return <div className="ft-week-timeline-scroll" aria-label="Full week timeline">
    <div className={"ft-week-timeline-grid"+(showPhotos?" with-photos":"")}>
      <div className="ft-week-axis-head">Time</div>
      {dates.map((key,index)=><button key={key} type="button" className="ft-week-timeline-date" aria-current={key===today?"date":undefined} onClick={()=>onDay(key)}><span>{new Date(key+"T12:00:00").toLocaleDateString("en-GB",{weekday:"short"})}</span><strong>{Number(key.slice(-2))}{(index===0||Number(key.slice(-2))===1)&&<small className="ft-week-month-label"> {new Date(key+"T12:00:00").toLocaleDateString("en-GB",{month:"short"})}</small>}</strong></button>)}
      <div className="ft-week-axis-head">All day</div>
      {dates.map(key=><div key={key} className="ft-week-all-day" data-today={key===today||undefined}>
        {(birthdays[key]||[]).map(p=><div key={"b-"+p.id} className="ft-week-all-item">{p.label} · Birthday</div>)}
        {(events[key]||[]).filter(e=>!e.startTime).map((e,i)=><div key={(e.id||e.title)+i} className="ft-week-all-item" style={{borderLeftColor:e.color||palette.accent}}>{continuationLabel(e)}</div>)}
      </div>)}
      <div className="ft-week-hour-axis">{hours.map(h=><span key={h} style={{top:h*48}}>{weekTime(h*60)}</span>)}</div>
      {dates.map(key=><div key={key} className={"ft-week-time-column"+(showPhotos&&photos[key]?.length?collage?" with-photos photo-overlap":" with-photos":"")} data-today={key===today||undefined}>
        {!!availabilityPeople.length&&<AvailabilityLayer people={availabilityPeople} date={key} events={availabilityEvents[key]} mode={availabilityMode} appearance={appearance} activityColours={activityColours}/>}
        {slots.map(n=><button key={n} type="button" aria-label={key+" "+weekTime(n*30)} aria-pressed={selected?.key===key&&selected?.slot===n} className="ft-week-slot" style={{top:n*24}} onClick={()=>setSelected({key,slot:n})}/>)}
        {key===now.date&&<><NowLine minute={now.minute} color={palette.accent}/><NowDot minute={now.minute} color={palette.accent}/></>}
        {weekTimelineEvents(events[key]).map(({event,start,end,lane,lanes},i)=><div key={(event.id||event.title)+i} className={"ft-week-timed-item adaptive-week-event"+((end-start)*.8<45?" compact":"")+(shortEventDuration(start,end)?" short-duration":"")} style={{top:start*.8,height:Math.max(shortEventDuration(start,end)?16:8,(end-start)*.8),left:showPhotos&&photos[key]?.length&&!collage?"calc((100% - 88px) * "+lane/lanes+")":(lane/lanes*100)+"%",width:showPhotos&&photos[key]?.length&&!collage?"calc((100% - 88px) / "+lanes+")":(100/lanes)+"%","--event-color":event.color||(event.device?"#4285f4":palette.accent),...calendarIdentityStyle(palette,event,event.color||(event.device?"#4285f4":palette.accent))}} title={event.startTime+" "+continuationLabel(event)}>{!shortEventDuration(start,end)&&<span>{event.startTime}</span>}<strong>{continuationLabel(event)}</strong>{shortEventDuration(start,end)?<span className="ft-short-duration">{shortEventDuration(start,end)}</span>:event.endTime&&<span>{event.endTime}</span>}</div>)}
        {showPhotos&&photos[key]?.length>0&&<CalendarPhotoRail photos={photos[key]} photoSettings={photoSettings} overlay={collage} scale={.8} size={80} height={1152}/>}
        {selected?.key===key&&<div className="ft-week-slot-selected" style={{top:selected.slot*24}}><button type="button" aria-label={"Add event "+key+" "+weekTime(selected.slot*30)} onClick={()=>{const start=selected.slot*30;onAdd(key,weekTime(start),weekTime(Math.min(1439,start+30)));setSelected(null)}}><Plus size={18}/></button></div>}
      </div>)}
    </div>
  </div>;
}
