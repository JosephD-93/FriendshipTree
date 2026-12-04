import React,{useState} from "react";
import {CalendarDays,Plus,X} from "lucide-react";
import {DAYS,TYPES,CERTAINTY,readRules,validRule,personColor} from "./availabilityModel.js";
import {weekMinutes,weekTime} from "./calendarWeek.js";
import "./Availability.css";
const initial=()=>({id:"",day:0,date:"",kind:"free",certainty:"typical",start:"18:00",end:"21:00",title:"",whole:false});
export default function ProfileAvailability({node,onUpdate}){
  const [open,setOpen]=useState(false),[draft,setDraft]=useState(null),[error,setError]=useState("");
  const rules=readRules(node.availabilitySchedule),color=personColor(node);
  function save(e){e.preventDefault();const r={id:draft.id||("av-"+Date.now()+"-"+Math.random().toString(36).slice(2)),day:Number(draft.day),date:draft.date,kind:draft.kind,certainty:draft.certainty,start:draft.whole?0:weekMinutes(draft.start),end:draft.whole?1440:weekMinutes(draft.end),title:draft.title.trim()};
    if(!validRule(r)){setError("Choose a valid date or day and an end time after the start. Use separate entries across midnight.");return;}
    if(!draft.id&&rules.length>=200){setError("Schedule limit reached.");return;}
    onUpdate("availabilitySchedule",JSON.stringify([...rules.filter(x=>x.id!==r.id),r]));setDraft(null);setError("");
  }
  const set=(k,v)=>setDraft(d=>({...d,[k]:v}));
  return <section className="ft-profile-details ft-av-profile">
    <header className="ft-profile-section-heading"><button type="button" className="ft-av-heading" onClick={()=>setOpen(v=>!v)} aria-expanded={open}><CalendarDays size={17}/> Availability <small>{rules.length?rules.length+" entries":"Not recorded"}</small></button><button type="button" onClick={()=>{setOpen(true);setDraft(initial());setError("")}} aria-label="Add availability"><Plus size={18}/></button></header>
    {open&&<div className="ft-av-profile-body">
      <label className="ft-av-color">Personal calendar colour <input type="color" value={color} onChange={e=>onUpdate("personalColor",e.target.value)}/></label>
      <div className="ft-av-mini-week" aria-label="Typical weekly schedule">{DAYS.map((d,i)=><button type="button" key={d} onClick={()=>{setDraft({...initial(),day:i});setError("")}}><b>{d}</b><span className="ft-av-mini-track">{rules.filter(r=>!r.date&&r.day===i).map(r=><i key={r.id} className={"ft-av-mini-mark ft-av-"+r.kind+" ft-av-"+r.certainty} style={{top:r.start/1440*100+"%",height:(r.end-r.start)/1440*100+"%","--person":color}}/>)}</span></button>)}</div>
      <small>Tap a day to add a regular activity or free period. Unrecorded time is unknown.</small>
      {rules.slice().sort((a,b)=>(a.date||"").localeCompare(b.date||"")||a.day-b.day||a.start-b.start).map(r=><div className="ft-av-rule" key={r.id} style={{"--person":color}}><button type="button" onClick={()=>{setDraft({...r,start:weekTime(r.start),end:r.end===1440?"23:59":weekTime(r.end),whole:r.start===0&&r.end===1440});setError("")}}><b>{r.title||TYPES[r.kind]}</b><small>{r.date||DAYS[r.day]} · {r.start===0&&r.end===1440?"All day":weekTime(r.start)+"–"+weekTime(r.end)} · {CERTAINTY[r.certainty]}</small></button><button type="button" aria-label={"Remove "+(r.title||TYPES[r.kind])} onClick={()=>onUpdate("availabilitySchedule",JSON.stringify(rules.filter(x=>x.id!==r.id)))}><X size={15}/></button></div>)}
      {draft&&<form className="ft-av-editor" onSubmit={save}>
        <label>Type<select value={draft.kind} onChange={e=>set("kind",e.target.value)}>{Object.entries(TYPES).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label>Activity / note<input maxLength={120} placeholder="e.g. Work or climbing" value={draft.title} onChange={e=>set("title",e.target.value)}/></label>
        <label>Repeats weekly on<select disabled={!!draft.date} value={draft.day} onChange={e=>set("day",Number(e.target.value))}>{DAYS.map((d,i)=><option key={d} value={i}>{d}</option>)}</select></label>
        <label>Or one specific date<input type="date" value={draft.date} onChange={e=>set("date",e.target.value)}/></label>
        <label>Reliability<select value={draft.certainty} onChange={e=>set("certainty",e.target.value)}>{Object.entries(CERTAINTY).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label className="ft-av-checkbox"><input type="checkbox" checked={draft.whole} onChange={e=>set("whole",e.target.checked)}/> Whole day / no exact time</label>
        {!draft.whole&&<div className="ft-av-times"><label>From<input type="time" required value={draft.start} onChange={e=>set("start",e.target.value)}/></label><label>To<input type="time" required value={draft.end} onChange={e=>set("end",e.target.value)}/></label></div>}
        {error&&<small role="alert">{error}</small>}<div className="ft-av-actions"><button type="button" onClick={()=>setDraft(null)}>Cancel</button><button type="submit">Save</button></div>
      </form>}
    </div>}
  </section>;
}
