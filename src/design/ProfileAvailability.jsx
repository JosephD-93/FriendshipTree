import React,{useState,useRef,useEffect} from "react";
import {createPortal} from "react-dom";
import {CalendarDays,Plus,X,ChevronRight,Settings} from "lucide-react";
import AvailabilityAppearanceEditor from "./AvailabilityAppearanceEditor.jsx";
import {readAvailabilityAppearance,availabilityStyle,availabilityPaint,applyReason,changeAvailabilityKind} from "./availabilityAppearance.js";
import {DAYS,TYPES,CERTAINTY,readRules,validRule,personColor,selectAvailabilityBoundary,availabilityWakeCut,resizeAvailabilityRange,timetablePercent} from "./availabilityModel.js";
import {weekMinutes,weekTime,weekDates,calendarDateKey,weekLabel} from "./calendarWeek.js";
import {sleepBlocks,hourLabel,hourLabelMinute,visibleHourLabels} from "./dailyActivityModel.js";
import "./Availability.css";
const initial=()=>({id:"",day:0,date:"",kind:"free",certainty:"typical",start:1080,end:1260,title:""});
const boundaries=Array.from({length:49},(_,i)=>i*30);
function dailyPreferences(){
 try{return {format:localStorage.getItem("ft_daily_hour_format_v1")==="12"?"12":"24",position:localStorage.getItem("ft_daily_hour_position_v1")==="boundary"?"boundary":"center"};}catch{return {format:"24",position:"center"};}
}
function cachedWakeCut(){
 try{
  const data=JSON.parse(localStorage.getItem("ft_health_data")||"null"),now=new Date(),times=[];
  for(let i=0;i<14;i++){const d=new Date(now);d.setDate(d.getDate()-i);const main=sleepBlocks(data,calendarDateKey(d)).find(b=>b.kind==="sleep");if(main)times.push(main.end);}
  if(!times.length&&data?.sleepWaketime){const wake=new Date(data.sleepWaketime);if(Number.isFinite(+wake)&&+wake<=+now&&+now-+wake<14*86400000)times.push(wake.getHours()*60+wake.getMinutes());}
  return availabilityWakeCut(times);
 }catch{return availabilityWakeCut();}
}
const timeRange=r=>weekTime(r.start)+"–"+weekTime(r.end);
const ruleLabel=r=>r.title||TYPES[r.kind];
const dateDay=date=>(new Date(date+"T12:00:00").getDay()+6)%7;
export default function ProfileAvailability({node,onUpdate,theme,appearance,onAppearance}){
 const [open,setOpen]=useState(false);
 const rules=readRules(node.availabilitySchedule),color=personColor(node),catalog=readAvailabilityAppearance(appearance);
 return <section className="ft-profile-details ft-av-profile">
   <header className="ft-profile-section-heading"><button type="button" className="ft-av-heading" onClick={()=>setOpen(true)}><CalendarDays size={17}/> Availability <small>{rules.length?rules.length+" entries":"Not recorded"}</small></button><button type="button" aria-label="Expand availability timetable" onClick={()=>setOpen(true)}><ChevronRight size={18}/></button></header>
   <button type="button" className="ft-av-preview-button" aria-label="Open full-screen weekly timetable" onClick={()=>setOpen(true)}>
    <span className="ft-av-mini-week">{DAYS.map((d,i)=><span className="ft-av-preview-day" key={d}><b>{d}</b><span className="ft-av-mini-track">{rules.filter(r=>!r.date&&r.day===i).map(r=><i key={r.id} className={"ft-av-mini-mark ft-av-custom-style ft-av-"+r.kind+" ft-av-"+r.certainty} style={{top:r.start/1440*100+"%",height:(r.end-r.start)/1440*100+"%",...availabilityStyle(r,node,catalog)}}/>)}</span></span>)}</span>
    <small>Tap to expand and edit timetable</small>
   </button>
   {open&&createPortal(<AvailabilityEditor node={node} onUpdate={onUpdate} theme={theme} catalog={catalog} onAppearance={onAppearance} onClose={()=>setOpen(false)}/>,document.body)}
 </section>;
}
function AvailabilityEditor({node,onUpdate,theme,onClose,catalog,onAppearance}){
 const [dated,setDated]=useState(false),[anchor,setAnchor]=useState(()=>calendarDateKey(new Date()));
 const [selection,setSelection]=useState(null),[draft,setDraft]=useState(null),[error,setError]=useState("");
 const [appearanceOpen,setAppearanceOpen]=useState(false);
 const [details,setDetails]=useState(false),[picking,setPicking]=useState(false),[expanded,setExpanded]=useState(false),[chooseWeek,setChooseWeek]=useState(false);
 const [wakeCut]=useState(cachedWakeCut),[prefs]=useState(dailyPreferences),cut=expanded?0:wakeCut;
 const pct=m=>timetablePercent(m,cut)+"%";
 const rules=readRules(node.availabilitySchedule),color=personColor(node),dates=weekDates(anchor);
 const scroll=useRef(null),closeButton=useRef(null);
 useEffect(()=>{closeButton.current?.focus({preventScroll:true});},[]);
 const clear=()=>{setSelection(null);setDraft(null);setError("");setDetails(false);setPicking(false)};
 const close=()=>{if((draft||selection)&&!window.confirm("Discard unsaved timetable selection?"))return;onClose()};
 useEffect(()=>{const key=e=>{if(e.key==="Escape"){e.stopPropagation();if(appearanceOpen)setAppearanceOpen(false);else close()}};document.addEventListener("keydown",key,true);return()=>document.removeEventListener("keydown",key,true)},[draft,selection,appearanceOpen]);
 const set=(k,v)=>{setError("");setDraft(d=>({...d,[k]:v}))};
 function tap(day,minute){
   if(draft&&selection?.day===day){
     const resized=resizeAvailabilityRange(draft,day,minute);
     if(resized!==draft){setDraft(resized);setSelection({day,start:resized.start,end:resized.end});setError("");}
     return;
   }
   if(draft)return;
   const next=selectAvailabilityBoundary(selection,day,minute);
   if(!next)return;setSelection(next);setError("");setPicking(next.end===null);
   if(next.end!==null){setDraft(d=>({...initial(),kind:d?.kind||"free",certainty:d?.certainty||"typical",title:d?.id?"":d?.title||"",day:next.day,date:dated?dates[next.day]:"",start:next.start,end:next.end}));setDetails(false);}
   else setDraft(null);
 }
 function edit(r){setPicking(false);const day=r.date?dateDay(r.date):r.day;if(r.date){setDated(true);setAnchor(r.date);}setDraft({...r,day});setSelection({day,start:r.start,end:r.end});setDetails(false);setError("");if(r.start<wakeCut)setExpanded(true);}
 function begin(){clear();setPicking(true);}
 function save(e){e.preventDefault();if(!draft)return;const r={...draft,id:draft.id||("av-"+Date.now()+"-"+Math.random().toString(36).slice(2)),title:draft.title.trim()};
   if(!validRule(r)){setError("Choose a valid start and end on the same day.");return;}
   if(!draft.id&&rules.length>=200){setError("Schedule limit reached.");return;}
   onUpdate("availabilitySchedule",JSON.stringify([...rules.filter(x=>x.id!==r.id),r]));clear();
 }
 function changeTime(k,value){const m=weekMinutes(value);if(m===null){setError("Enter a time as HH:MM.");return;}setError("");const next={...draft,[k]:m};setDraft(next);setSelection({day:next.day,start:next.start,end:next.end});}
 function moveWeek(delta){const d=new Date(anchor+"T12:00:00");d.setDate(d.getDate()+delta*7);setAnchor(calendarDateKey(d));clear();}
 const thisWeek=dates[0]===weekDates(calendarDateKey(new Date()))[0];
 function switchView(next){if((draft||selection)&&!window.confirm("Discard unsaved timetable selection?"))return;clear();setDated(next);setChooseWeek(false);if(next)setAnchor(calendarDateKey(new Date()));}
 function changeWeek(delta){if((draft||selection)&&!window.confirm("Discard unsaved timetable selection?"))return;moveWeek(delta);setChooseWeek(false);}
 const visible=rules.filter(r=>dated?(r.date?dates.includes(r.date):true):!r.date);
 const active=selection&&selection.day;
 const displayed=visible.filter(r=>!draft?.id||r.id!==draft.id).concat(draft?[draft]:[]);
 const stop=e=>e.stopPropagation();
 return <div className="ft-av-fullscreen" style={{...theme,"--person":color}} role="dialog" aria-modal="true" aria-label={node.label+" availability timetable"} onPointerDown={stop} onPointerUp={stop} onTouchStart={stop} onTouchEnd={stop} onClick={stop}>
  <header className="ft-av-full-head ft-av-compact-head">
   <strong className="ft-av-person-name" title={node.label}>{node.label}</strong>
   <div className="ft-av-compact-modes"><button type="button" aria-pressed={!dated} onClick={()=>{if(dated)switchView(false)}}>Typical</button><div className="ft-av-week-nav">{dated&&<button type="button" aria-label="Previous week" onClick={()=>changeWeek(-1)}>‹</button>}<button type="button" aria-pressed={dated} onClick={()=>dated?setChooseWeek(v=>!v):switchView(true)}>{!dated||thisWeek?"This week":weekLabel(anchor)}</button>{dated&&<button type="button" aria-label="Next week" onClick={()=>changeWeek(1)}>›</button>}</div></div>
   <button ref={closeButton} type="button" onClick={close} aria-label="Close timetable"><X size={20}/></button>
  </header>
  {dated&&chooseWeek&&<div className="ft-av-week-picker"><label>Choose week <input type="date" value={anchor} onChange={e=>{if(e.target.value&&(!(draft||selection)||window.confirm("Discard unsaved timetable selection?"))){setAnchor(e.target.value);clear();setChooseWeek(false)}}}/></label></div>}
  <div className="ft-av-full-scroll ft-av-fit-scroll" ref={scroll}>
    <div className="ft-av-full-grid ft-av-fit-grid" style={{"--hours":(1440-cut)/60}}>
      <div className="ft-av-full-axis-head"><button type="button" className="ft-av-early-toggle" aria-label={expanded?"Hide earlier hours":"Show earlier hours"} aria-expanded={expanded} onClick={()=>{if(expanded&&selection&&selection.start<wakeCut){setError("Finish or cancel this selection before hiding earlier hours.");return;}setExpanded(v=>!v);if(scroll.current)scroll.current.scrollTop=0;}}>{hourLabel(wakeCut,prefs.format)}{expanded?" ▲":" ▾"}</button></div>
      {DAYS.map((day,i)=><div key={day} className={"ft-av-full-day"+(active===i?" selected":"")}><b>{day}</b>{dated&&<small>{dates[i].slice(8)}</small>}</div>)}
      <div className="ft-av-full-axis">{visibleHourLabels(cut,prefs.position).map(m=><span key={m} className={"ft-av-fit-hour"+(m%120?" ft-av-odd-hour":"")} style={{top:pct(hourLabelMinute(m,prefs.position))}}>{hourLabel(m,prefs.format)}</span>)}</div>
      {DAYS.map((day,i)=><div className="ft-av-full-column" key={day}>
        {boundaries.filter(m=>m>=cut).map(m=><button key={m} type="button" className={"ft-av-boundary ft-av-fit-boundary"+(m%60?" half":"")+(m===1440?" last":"")} style={{top:pct(m),height:30/(1440-cut)*100+"%"}} aria-label={day+" "+weekTime(m)} onClick={()=>tap(i,m)}/>)}
        {displayed.filter(r=>(r.date?r.date===dates[i]:r.day===i)&&r.end>cut).map(r=><button type="button" key={r.id||"draft"} title={ruleLabel(r)+" · "+timeRange(r)} disabled={picking||!!draft} aria-label={"Edit "+ruleLabel(r)+" "+day+" "+timeRange(r)} className={"ft-av-full-rule ft-av-custom-style ft-av-"+r.kind+" ft-av-"+r.certainty+(dated&&!r.date?" inherited":"")+((picking||draft)?" selecting":"")+(draft&&r===draft?" editing":"")} style={{top:pct(r.start),height:(timetablePercent(r.end,cut)-timetablePercent(r.start,cut))+"%",...availabilityStyle(r,node,catalog)}} onClick={()=>edit(r)}><small className="ft-av-rule-start">{weekTime(r.start)}</small><b className="ft-av-rule-name">{r.kind==="join"?"☆ ":""}{r.title||(r.kind==="join"?"Join":r.kind==="busy"?"Busy":"Free")}</b><small className="ft-av-rule-end">{weekTime(r.end)}</small></button>)}
        {selection?.day===i&&(selection.end??selection.start)>=cut&&<div className="ft-av-full-selection" style={{top:pct(selection.start),height:selection.end===null?"3px":(timetablePercent(selection.end,cut)-timetablePercent(selection.start,cut))+"%"}}/>}
      </div>)}
    </div>
  </div>
  <footer className="ft-av-full-footer ft-av-fit-footer">
    <div className="ft-av-bottom-line"><div className="ft-av-full-status" aria-live="polite">{selection?.end===null?DAYS[selection.day]+" "+weekTime(selection.start)+" · Tap end":draft?DAYS[draft.day]+" · "+timeRange(draft)+(draft.date?" · "+draft.date:""):picking?"Tap start time":""}</div>
    {!draft&&<button type="button" className="ft-av-add-circle" aria-label="New availability entry" onClick={begin}><Plus size={24}/></button>}
    <button type="button" className="ft-av-style-button" aria-label="Colours and reusable reasons" title="Colours and reusable reasons" onClick={()=>setAppearanceOpen(true)}><Settings size={19}/></button><label className="ft-av-color-circle" title="Personal calendar colour" style={{background:color}}><input aria-label="Personal calendar colour" type="color" value={color} onChange={e=>onUpdate("personalColor",e.target.value)}/></label></div>
    {draft&&<form className="ft-av-full-form" onSubmit={save}>
      <div className="ft-av-full-kinds" role="group" aria-label="Availability type">{Object.entries(TYPES).map(([v,l])=><button type="button" key={v} aria-pressed={draft.kind===v} onClick={()=>{setError("");setDraft(d=>changeAvailabilityKind(d,v,catalog))}}><i className="ft-av-type-dot" style={{background:availabilityPaint({kind:v},node,catalog).color}}/>{l}</button>)}</div>
      <label className="ft-av-preset-select"><span>Reason</span><select aria-label="Reusable reason" value={draft.reasonId||""} onChange={e=>{const reason=catalog.reasons.find(r=>r.id===e.target.value&&r.kind===draft.kind);setDraft(d=>applyReason(d,reason));}}><option value="">No preset / custom</option>{catalog.reasons.filter(r=>r.kind===draft.kind&&(!r.archived||r.id===draft.reasonId)).map(r=><option key={r.id} value={r.id}>{r.label}{r.archived?" (archived)":""}</option>)}</select></label>
      {details&&<div className="ft-av-full-details"><label>Activity / note<input maxLength={120} value={draft.title} onChange={e=>set("title",e.target.value)} placeholder="e.g. Climbing"/></label><label>Reliability<select value={draft.certainty} onChange={e=>set("certainty",e.target.value)}>{Object.entries(CERTAINTY).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><label>From<input type="text" inputMode="text" key={draft.id+"-start-"+draft.day+"-"+draft.start} defaultValue={weekTime(draft.start)} onBlur={e=>{changeTime("start",e.target.value);e.target.value=weekTime(weekMinutes(e.target.value)??draft.start)}} aria-label="Exact start time (HH:MM)"/></label><label>To<input type="text" inputMode="text" key={draft.id+"-end-"+draft.day+"-"+draft.end} defaultValue={weekTime(draft.end)} onBlur={e=>{changeTime("end",e.target.value);e.target.value=weekTime(weekMinutes(e.target.value)??draft.end)}} aria-label="Exact end time (HH:MM)"/></label><button type="button" onClick={()=>{setDraft(d=>({...d,start:0,end:1440,certainty:d.kind==="busy"?d.certainty:"possible"}));setSelection({day:draft.day,start:0,end:1440})}}>Whole day / no exact time</button></div>}
      {error&&<small role="alert">{error}</small>}
      <div className="ft-av-full-actions"><button type="button" aria-expanded={details} onClick={()=>setDetails(v=>!v)}>{details?"Less":"Details"}</button>{draft.id&&<button type="button" onClick={()=>{if(window.confirm("Remove this timetable entry?")){onUpdate("availabilitySchedule",JSON.stringify(rules.filter(r=>r.id!==draft.id)));clear()}}}>Delete</button>}<button type="button" onClick={clear}>Cancel</button><button type="submit" className="ft-av-full-save">Save</button></div>
    </form>}
    {!draft&&error&&<small role="alert">{error}</small>}<div className="ft-av-full-legend" aria-label="Timetable key"><span><i className="ft-av-key-swatch ft-av-custom-style ft-av-busy" style={availabilityStyle({kind:"busy"},node,catalog)}/>Busy</span><span><i className="ft-av-key-swatch ft-av-custom-style ft-av-free" style={availabilityStyle({kind:"free"},node,catalog)}/>Free</span><span><i className="ft-av-key-swatch ft-av-custom-style ft-av-join" style={availabilityStyle({kind:"join"},node,catalog)}>☆</i>Joinable</span><span><i className="ft-av-key-swatch ft-av-custom-style ft-av-free ft-av-typical" style={availabilityStyle({kind:"free"},node,catalog)}/>Typical</span><span><i className="ft-av-key-swatch ft-av-custom-style ft-av-free ft-av-possible" style={availabilityStyle({kind:"free"},node,catalog)}/>Possible</span><span><i className="ft-av-key-swatch ft-av-key-blank"/>Unknown</span></div>
  </footer>
  {appearanceOpen&&<AvailabilityAppearanceEditor catalog={catalog} person={node} onClose={()=>setAppearanceOpen(false)} onSave={value=>{onAppearance?.(value);setAppearanceOpen(false)}}/>}
 </div>;
}
