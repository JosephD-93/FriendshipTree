import React,{useState,useRef,useEffect} from "react";
import {createPortal} from "react-dom";
import {CalendarDays,Plus,X,ChevronRight} from "lucide-react";
import {DAYS,TYPES,CERTAINTY,readRules,validRule,personColor,selectAvailabilityBoundary} from "./availabilityModel.js";
import {weekMinutes,weekTime,weekDates,calendarDateKey} from "./calendarWeek.js";
import "./Availability.css";
const initial=()=>({id:"",day:0,date:"",kind:"free",certainty:"typical",start:1080,end:1260,title:""});
const boundaries=Array.from({length:49},(_,i)=>i*30);
const timeRange=r=>weekTime(r.start)+"–"+weekTime(r.end);
const ruleLabel=r=>r.title||TYPES[r.kind];
const dateDay=date=>(new Date(date+"T12:00:00").getDay()+6)%7;
export default function ProfileAvailability({node,onUpdate,theme}){
 const [open,setOpen]=useState(false);
 const rules=readRules(node.availabilitySchedule),color=personColor(node);
 return <section className="ft-profile-details ft-av-profile">
   <header className="ft-profile-section-heading"><button type="button" className="ft-av-heading" onClick={()=>setOpen(true)}><CalendarDays size={17}/> Availability <small>{rules.length?rules.length+" entries":"Not recorded"}</small></button><button type="button" aria-label="Expand availability timetable" onClick={()=>setOpen(true)}><ChevronRight size={18}/></button></header>
   <button type="button" className="ft-av-preview-button" aria-label="Open full-screen weekly timetable" onClick={()=>setOpen(true)}>
    <span className="ft-av-mini-week">{DAYS.map((d,i)=><span className="ft-av-preview-day" key={d}><b>{d}</b><span className="ft-av-mini-track">{rules.filter(r=>!r.date&&r.day===i).map(r=><i key={r.id} className={"ft-av-mini-mark ft-av-"+r.kind+" ft-av-"+r.certainty} style={{top:r.start/1440*100+"%",height:(r.end-r.start)/1440*100+"%","--person":color}}/>)}</span></span>)}</span>
    <small>Tap to expand and edit timetable</small>
   </button>
   {open&&createPortal(<AvailabilityEditor node={node} onUpdate={onUpdate} theme={theme} onClose={()=>setOpen(false)}/>,document.body)}
 </section>;
}
function AvailabilityEditor({node,onUpdate,theme,onClose}){
 const [dated,setDated]=useState(false),[anchor,setAnchor]=useState(()=>calendarDateKey(new Date()));
 const [selection,setSelection]=useState(null),[draft,setDraft]=useState(null),[error,setError]=useState("");
 const [details,setDetails]=useState(false),[list,setList]=useState(false),[picking,setPicking]=useState(false);
 const rules=readRules(node.availabilitySchedule),color=personColor(node),dates=weekDates(anchor);
 const scroll=useRef(null),firstHour=useRef(null),closeButton=useRef(null);
 useEffect(()=>{if(scroll.current&&firstHour.current)scroll.current.scrollTop=firstHour.current.offsetTop-40;closeButton.current?.focus({preventScroll:true});},[]);
 const clear=()=>{setSelection(null);setDraft(null);setError("");setDetails(false);setPicking(false)};
 const close=()=>{if((draft||selection)&&!window.confirm("Discard unsaved timetable selection?"))return;onClose()};
 useEffect(()=>{const key=e=>{if(e.key==="Escape"){e.stopPropagation();close()}};document.addEventListener("keydown",key,true);return()=>document.removeEventListener("keydown",key,true)},[draft,selection]);
 const set=(k,v)=>{setError("");setDraft(d=>({...d,[k]:v}))};
 function tap(day,minute){
   const next=selectAvailabilityBoundary(selection,day,minute);
   setSelection(next);setError("");setList(false);setPicking(next.end===null);
   if(next.end!==null){setDraft(d=>({...initial(),kind:d?.kind||"free",certainty:d?.certainty||"typical",title:d?.id?"":d?.title||"",day:next.day,date:dated?dates[next.day]:"",start:next.start,end:next.end}));setDetails(false);}
   else setDraft(null);
 }
 function edit(r){setPicking(false);const day=r.date?dateDay(r.date):r.day;setDated(!!r.date);if(r.date)setAnchor(r.date);setDraft({...r,day});setSelection({day,start:r.start,end:r.end});setDetails(true);setList(false);setError("");}
 function begin(){clear();setList(false);setPicking(true);}
 function save(e){e.preventDefault();if(!draft)return;const r={...draft,id:draft.id||("av-"+Date.now()+"-"+Math.random().toString(36).slice(2)),title:draft.title.trim()};
   if(!validRule(r)){setError("Choose a valid start and end on the same day.");return;}
   if(!draft.id&&rules.length>=200){setError("Schedule limit reached.");return;}
   onUpdate("availabilitySchedule",JSON.stringify([...rules.filter(x=>x.id!==r.id),r]));clear();
 }
 function changeTime(k,value){const m=weekMinutes(value);if(m===null){setError("Enter a time as HH:MM.");return;}setError("");const next={...draft,[k]:m};setDraft(next);setSelection({day:next.day,start:next.start,end:next.end});}
 function moveWeek(delta){const d=new Date(anchor+"T12:00:00");d.setDate(d.getDate()+delta*7);setAnchor(calendarDateKey(d));clear();}
 const visible=rules.filter(r=>dated?(r.date?dates.includes(r.date):true):!r.date);
 const active=selection&&selection.day;
 const stop=e=>e.stopPropagation();
 return <div className="ft-av-fullscreen" style={{...theme,"--person":color}} role="dialog" aria-modal="true" aria-label={node.label+" availability timetable"} onPointerDown={stop} onPointerUp={stop} onTouchStart={stop} onTouchEnd={stop} onClick={stop}>
  <header className="ft-av-full-head"><div><strong>{node.label} · Availability</strong><small>{dated?"Date-specific timetable":"Typical weekly timetable"}</small></div><button ref={closeButton} type="button" onClick={close} aria-label="Close timetable"><X size={22}/></button></header>
  <div className="ft-av-full-toolbar"><button type="button" aria-pressed={!dated} onClick={()=>{setDated(false);clear()}}>Typical week</button><button type="button" aria-pressed={dated} onClick={()=>{setDated(true);clear()}}>Specific dates</button>{dated&&<><button type="button" aria-label="Previous week" onClick={()=>moveWeek(-1)}>‹</button><input aria-label="Choose week" type="date" value={anchor} onChange={e=>{if(e.target.value){setAnchor(e.target.value);clear()}}}/><button type="button" aria-label="Next week" onClick={()=>moveWeek(1)}>›</button></>}</div>
  <div className="ft-av-full-scroll" ref={scroll}>
    <div className="ft-av-full-grid">
      <div className="ft-av-full-axis-head">Time</div>
      {DAYS.map((day,i)=><div key={day} className={"ft-av-full-day"+(active===i?" selected":"")}><b>{day}</b>{dated&&<small>{dates[i].slice(8)}</small>}</div>)}
      <div className="ft-av-full-axis">{boundaries.map(m=><div key={m} ref={m===480?firstHour:null} className="ft-av-time-label" style={{top:m/30*100/49+"%"}}>{m%60===0?weekTime(m):""}</div>)}</div>
      {DAYS.map((day,i)=><div className="ft-av-full-column" key={day}>
        {boundaries.map(m=><button key={m} type="button" className={"ft-av-boundary"+(m%60?" half":"")} style={{top:m/30*100/49+"%"}} aria-label={day+" "+weekTime(m)} onClick={()=>tap(i,m)}/>)}
        {visible.filter(r=>(r.date?r.date===dates[i]:r.day===i)).map(r=><button type="button" key={r.id} title={ruleLabel(r)+" · "+timeRange(r)} disabled={picking} aria-label={"Edit "+ruleLabel(r)+" "+day+" "+timeRange(r)} className={"ft-av-full-rule ft-av-"+r.kind+" ft-av-"+r.certainty+(dated&&!r.date?" inherited":"")+(picking?" selecting":"")} style={{top:r.start/30*100/49+"%",height:(r.end-r.start)/30*100/49+"%"}} onClick={()=>edit(r)}><b>{r.kind==="join"?"☆ ":""}{ruleLabel(r)}</b><small>{timeRange(r)}</small></button>)}
        {selection?.day===i&&<div className="ft-av-full-selection" style={{top:Math.min(selection.start,selection.end??selection.start)/30*100/49+"%",height:selection.end===null?"3px":Math.abs(selection.end-selection.start)/30*100/49+"%"}}/>}
      </div>)}
    </div>
  </div>
  <footer className="ft-av-full-footer">
    <div className="ft-av-full-status" aria-live="polite">{selection?.end===null?DAYS[selection.day]+" "+weekTime(selection.start)+" selected · Tap the end time":draft?DAYS[draft.day]+" · "+timeRange(draft)+(draft.date?" · "+draft.date:""):picking?"Tap a start time anywhere in the timetable.":"Tap a start time, then an end time. Tap an existing block to edit."}</div>
    {!draft&&<div className="ft-av-full-actions"><button type="button" onClick={begin}><Plus size={16}/> New selection</button><button type="button" onClick={()=>setList(v=>!v)}>{list?"Hide entries":"Edit entries"}</button><label className="ft-av-full-color">Colour <input aria-label="Personal calendar colour" type="color" value={color} onChange={e=>onUpdate("personalColor",e.target.value)}/></label></div>}
    {list&&!draft&&<div className="ft-av-full-list">{visible.length?visible.map(r=><button type="button" key={r.id} onClick={()=>edit(r)}>{r.date||DAYS[r.day]} · {timeRange(r)} · {ruleLabel(r)}</button>):<small>No entries yet.</small>}</div>}
    {draft&&<form className="ft-av-full-form" onSubmit={save}>
      <div className="ft-av-full-kinds" role="group" aria-label="Availability type">{Object.entries(TYPES).map(([v,l])=><button type="button" key={v} aria-pressed={draft.kind===v} onClick={()=>set("kind",v)}>{l}</button>)}</div>
      {details&&<div className="ft-av-full-details"><label>Activity / note<input maxLength={120} value={draft.title} onChange={e=>set("title",e.target.value)} placeholder="e.g. Climbing"/></label><label>Reliability<select value={draft.certainty} onChange={e=>set("certainty",e.target.value)}>{Object.entries(CERTAINTY).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><label>From<input type="text" inputMode="text" key={draft.id+"-start-"+draft.day+"-"+draft.start} defaultValue={weekTime(draft.start)} onBlur={e=>{changeTime("start",e.target.value);e.target.value=weekTime(weekMinutes(e.target.value)??draft.start)}} aria-label="Exact start time (HH:MM)"/></label><label>To<input type="text" inputMode="text" key={draft.id+"-end-"+draft.day+"-"+draft.end} defaultValue={weekTime(draft.end)} onBlur={e=>{changeTime("end",e.target.value);e.target.value=weekTime(weekMinutes(e.target.value)??draft.end)}} aria-label="Exact end time (HH:MM)"/></label><button type="button" onClick={()=>{setDraft(d=>({...d,start:0,end:1440,certainty:d.kind==="busy"?d.certainty:"possible"}));setSelection({day:draft.day,start:0,end:1440})}}>Whole day / no exact time</button></div>}
      {error&&<small role="alert">{error}</small>}
      <div className="ft-av-full-actions"><button type="button" aria-expanded={details} onClick={()=>setDetails(v=>!v)}>{details?"Less":"Details"}</button>{draft.id&&<button type="button" onClick={()=>{if(window.confirm("Remove this timetable entry?")){onUpdate("availabilitySchedule",JSON.stringify(rules.filter(r=>r.id!==draft.id)));clear()}}}>Delete</button>}<button type="button" onClick={clear}>Cancel</button><button type="submit" className="ft-av-full-save">Save</button></div>
    </form>}
    <small className="ft-av-full-legend">Grey: unavailable · Colour: free · ☆ joinable · Stripes: typical · Dots: possible. Unmarked time is unknown.</small>
  </footer>
 </div>;
}
