import React,{useState,useMemo} from "react";
import {Users,CalendarPlus,ChevronDown} from "lucide-react";
import {socialOpportunities,opportunityDraft,activityPreferences} from "./socialPlanning.js";
import {weekTime} from "./calendarWeek.js";
import {displayPhoto} from "../services/photoThumbnails.js";
export default function SocialPlanningPanel({people=[],selectedIds=[],events={},tasks=[],day,now,onAdd}){
 const [open,setOpen]=useState(false),[duration,setDuration]=useState(60);
 const rows=useMemo(()=>open?socialOpportunities({people,selectedIds,events,tasks,from:day,today:now.date,nowMinute:now.minute,minMinutes:duration,limit:12}):[],[open,people,selectedIds,events,tasks,day,now.date,now.minute,duration]);
 return <section className="ft-social-planning"><button type="button" className="ft-social-planning-heading" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Users size={19}/><strong>Upcoming social opportunities</strong><ChevronDown size={16}/></button>{open&&<div className="ft-social-planning-body">
 <small>{selectedIds.length?"Shared time for everyone selected":"Individual opportunities with friends"} · next 14 days. Availability is not an invitation.</small>
 <label>Minimum time <select value={duration} onChange={e=>setDuration(Number(e.target.value))}>{[30,60,90,120,180].map(n=><option key={n} value={n}>{n} min</option>)}</select></label>
 {rows.length?rows.map(r=><article key={r.id} className="ft-social-opportunity"><div className="ft-social-faces">{r.people.map(p=>p.img?<img key={p.id} src={displayPhoto(p.img)} alt={p.label||"Friend"}/>:<span key={p.id}>{(p.label||"?")[0]}</span>)}</div><div><strong>{r.people.map(p=>p.label||"Friend").join(", ")}</strong><small>{new Date(r.date+"T12:00:00").toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"})} · {weekTime(r.start)}–{weekTime(r.end)} · {r.certainty==="confirmed"?"Recorded confirmed":"Typical; check first"}</small>{r.activity&&<small>{r.activity} · joinable, ask first</small>}{r.people.map(p=>{const a=activityPreferences(p);return a.activities||a.intention?<small key={p.id}>{p.label}: {[a.activities,a.intention].filter(Boolean).join(" · ")}</small>:null})}</div><button type="button" aria-label={"Draft plan with "+r.people.map(p=>p.label).join(", ")} onClick={()=>onAdd?.(r.date,weekTime(r.start),weekTime(Math.min(r.end,r.start+duration)),opportunityDraft(r))}><CalendarPlus size={20}/></button></article>):<small>No matching recorded availability. Add or update a friend's timetable, change the selection or try a shorter duration.</small>}
 </div>}</section>;
}
