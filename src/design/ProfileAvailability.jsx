import React,{useState,useRef,useEffect} from "react";
import {createPortal} from "react-dom";
import {CalendarDays,Plus,X,ChevronRight,Settings,Check,ChevronUp,ChevronDown,MoreHorizontal} from "lucide-react";
import AvailabilityAppearanceEditor from "./AvailabilityAppearanceEditor.jsx";
import {readAvailabilityAppearance,availabilityStyle,availabilityPaint,applyReason,changeAvailabilityKind} from "./availabilityAppearance.js";
import {DAYS,TYPES,CERTAINTY,readRules,validRule,personColor,selectAvailabilityBoundary,availabilityWakeCut,resizeAvailabilityRange,timetablePercent,dragAvailabilityRange} from "./availabilityModel.js";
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
function ExactTime({label,minute,onCommit,onStep}){
 const [value,setValue]=useState(weekTime(minute));const wheelRef=useRef(null),stepRef=useRef(onStep),swipe=useRef(null);stepRef.current=onStep;
 useEffect(()=>{const el=wheelRef.current;if(!el)return;const wheel=e=>{if(!e.deltaY)return;e.preventDefault();stepRef.current(e.deltaY<0?5:-5)};el.addEventListener("wheel",wheel,{passive:false});return()=>el.removeEventListener("wheel",wheel)},[]);
 useEffect(()=>setValue(weekTime(minute)),[minute]);
 function commit(){const m=weekMinutes(value);if(m===null){setValue(weekTime(minute));return;}if(!onCommit(m))setValue(weekTime(minute));}
 return <div className="ft-av-inline-time" ref={wheelRef}><label><span>{label}</span><input aria-label={"Exact "+label.toLowerCase()+" time (HH:MM)"} inputMode="text" value={value} onChange={e=>setValue(e.target.value)} onBlur={commit} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur() }else if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();onStep(e.key==="ArrowUp"?5:-5)}}}/></label><div className="ft-av-time-arrows" onPointerDown={e=>{swipe.current={y:e.clientY,id:e.pointerId};}} onPointerMove={e=>{const g=swipe.current;if(!g||g.id!==e.pointerId)return;const delta=g.y-e.clientY;if(Math.abs(delta)>=18){g.y=e.clientY;onStep(delta>0?5:-5)}}} onPointerUp={()=>{swipe.current=null}} onPointerCancel={()=>{swipe.current=null}}><button type="button" aria-label={label+" five minutes later"} onClick={()=>onStep(5)}><ChevronUp size={13}/></button><button type="button" aria-label={label+" five minutes earlier"} onClick={()=>onStep(-5)}><ChevronDown size={13}/></button></div></div>;
}
function AvailabilityEditor({node,onUpdate,theme,onClose,catalog,onAppearance}){
 const [dated,setDated]=useState(false),[anchor,setAnchor]=useState(()=>calendarDateKey(new Date()));
 const [selection,setSelection]=useState(null),[draft,setDraft]=useState(null),[error,setError]=useState("");
 const [appearanceOpen,setAppearanceOpen]=useState(false);
 const [menu,setMenu]=useState(false),[details,setDetails]=useState(false),[picking,setPicking]=useState(false),[expanded,setExpanded]=useState(false),[chooseWeek,setChooseWeek]=useState(false);
 const [wakeCut]=useState(cachedWakeCut),[prefs]=useState(dailyPreferences),cut=expanded?0:wakeCut;
 const pct=m=>timetablePercent(m,cut)+"%";
 const rules=readRules(node.availabilitySchedule),color=personColor(node),dates=weekDates(anchor);
 const scroll=useRef(null),closeButton=useRef(null),gesture=useRef(null),suppressClick=useRef(false);
 useEffect(()=>{closeButton.current?.focus({preventScroll:true});},[]);
 const clear=()=>{setSelection(null);setDraft(null);setError("");setDetails(false);setMenu(false);setPicking(false)};
 const close=()=>{if((draft||selection)&&!window.confirm("Discard unsaved timetable selection?"))return;onClose()};
 useEffect(()=>{const key=e=>{if(e.key==="Escape"){e.stopPropagation();if(appearanceOpen)setAppearanceOpen(false);else if(menu)setMenu(false);else if(draft||selection)clear();else close()}};document.addEventListener("keydown",key,true);return()=>document.removeEventListener("keydown",key,true)},[draft,selection,appearanceOpen,menu]);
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
 function edit(r){setMenu(false);setPicking(false);const day=r.date?dateDay(r.date):r.day;if(r.date){setDated(true);setAnchor(r.date);}setDraft({...r,day});setSelection({day,start:r.start,end:r.end});setDetails(false);setError("");if(r.start<wakeCut)setExpanded(true);}
 function begin(){clear();setPicking(true);}
 function save(e){e?.preventDefault();if(!draft)return;const r={...draft,id:draft.id||("av-"+Date.now()+"-"+Math.random().toString(36).slice(2)),title:draft.title.trim()};
   if(!validRule(r)){setError("Choose a valid start and end on the same day.");return;}
   if(!draft.id&&rules.length>=200){setError("Schedule limit reached.");return;}
   onUpdate("availabilitySchedule",JSON.stringify([...rules.filter(x=>x.id!==r.id),r]));clear();
 }
 function updateRange(next){setDraft(next);setSelection({day:next.day,start:next.start,end:next.end});setError("");}
 function changeTime(k,minute){
   if(!Number.isInteger(minute)||minute<0||minute>1440||(k==="start"?minute>=draft.end:minute<=draft.start)){setError("Start must be before end, within the same day.");return false;}
   if(k==="start"&&minute<cut)setExpanded(true);
   updateRange({...draft,[k]:minute});return true;
 }
 function startDrag(e,mode){
   if(e.button!==0||!draft)return;
   const column=e.currentTarget.closest(".ft-av-full-column"),height=column?.getBoundingClientRect().height;
   if(!height)return;
   e.stopPropagation();gesture.current={id:e.pointerId,y:e.clientY,height,mode,rule:{...draft},moved:false};suppressClick.current=false;e.currentTarget.setPointerCapture(e.pointerId);
 }
 function drag(e){
   const g=gesture.current;if(!g||g.id!==e.pointerId)return;
   const delta=e.clientY-g.y;if(!g.moved&&Math.abs(delta)<5)return;
   g.moved=true;suppressClick.current=true;
   updateRange(dragAvailabilityRange(g.rule,g.mode,delta*(1440-cut)/g.height,cut));
 }
 function finishDrag(e,cancel=false){
   const g=gesture.current;if(!g||g.id!==e.pointerId)return;
   if(cancel)updateRange(g.rule);
   gesture.current=null;
   if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
 }
 function dragProps(mode){return {onPointerDown:e=>startDrag(e,mode),onPointerMove:drag,onPointerUp:e=>finishDrag(e),onPointerCancel:e=>finishDrag(e,true)}}
 function duplicate(day){if(!draft)return;updateRange({...draft,id:"",day,date:draft.date?dates[day]:""});setMenu(false);setDetails(false);}
 function selectReason(reason){setDraft(d=>applyReason(changeAvailabilityKind(d,reason.kind,catalog),reason));setMenu(false);}
 const chooser=draft&&menu?<div className="ft-av-inline-menu" role="group" aria-label="Activity type and reason">
   <div className="ft-av-inline-menu-head"><b>Activity</b><button type="button" aria-label="Close activity options" onClick={()=>setMenu(false)}><X size={16}/></button></div>
   <div className="ft-av-full-kinds">{Object.entries(TYPES).map(([v,l])=><button type="button" key={v} aria-pressed={draft.kind===v} onClick={()=>setDraft(d=>changeAvailabilityKind(d,v,catalog))}><i className="ft-av-type-dot" style={{background:availabilityPaint({kind:v},node,catalog).color}}/>{l}</button>)}</div>
   <div className="ft-av-inline-reasons">{catalog.reasons.filter(r=>!r.archived||r.id===draft.reasonId).map(r=><button type="button" key={r.id} aria-pressed={draft.reasonId===r.id} onClick={()=>selectReason(r)}><i className="ft-av-type-dot" style={{background:availabilityPaint({kind:r.kind,reasonId:r.id},node,catalog).color}}/>{r.label}</button>)}<button type="button" onClick={()=>{setDraft(d=>({...applyReason(d,null),title:""}));setDetails(true)}}>Custom reason</button><button type="button" onClick={()=>setAppearanceOpen(true)}>Manage presets</button></div>
   <button type="button" aria-expanded={details} onClick={()=>setDetails(v=>!v)}><MoreHorizontal size={16}/> {details?"Less":"More options"}</button>
   {details&&<div className="ft-av-full-details"><label>Activity / note<input maxLength={120} value={draft.title} onChange={e=>set("title",e.target.value)} placeholder="e.g. Climbing"/></label><label>Reliability<select value={draft.certainty} onChange={e=>set("certainty",e.target.value)}>{Object.entries(CERTAINTY).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><button type="button" onClick={()=>{setExpanded(true);updateRange({...draft,start:0,end:1440,certainty:draft.kind==="busy"?draft.certainty:"possible"})}}>Whole day</button>{draft.id&&<><button type="button" onClick={()=>duplicate(draft.day)}>Duplicate</button><label>Copy to day<select value="" onChange={e=>{if(e.target.value!=="")duplicate(Number(e.target.value))}}><option value="">Select day</option>{DAYS.map((d,i)=><option key={d} value={i}>{d}</option>)}</select></label><button type="button" onClick={()=>{if(window.confirm("Remove this timetable entry?")){onUpdate("availabilitySchedule",JSON.stringify(rules.filter(r=>r.id!==draft.id)));clear()}}}>Delete</button></>}</div>}
 </div>:null;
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
        {displayed.filter(r=>(r.date?r.date===dates[i]:r.day===i)&&r.end>cut&&r!==draft).map(r=><button type="button" key={r.id} title={ruleLabel(r)+" · "+timeRange(r)} disabled={picking||!!draft} aria-label={"Edit "+ruleLabel(r)+" "+day+" "+timeRange(r)} className={"ft-av-full-rule ft-av-custom-style ft-av-"+r.kind+" ft-av-"+r.certainty+(dated&&!r.date?" inherited":"")+((picking||draft)?" selecting":"")} style={{top:pct(r.start),height:(timetablePercent(r.end,cut)-timetablePercent(r.start,cut))+"%",...availabilityStyle(r,node,catalog)}} onClick={()=>edit(r)} onContextMenu={e=>{e.preventDefault();if(!draft&&!picking){edit(r);setMenu(true);setDetails(true)}}}><small className="ft-av-rule-start">{weekTime(r.start)}</small><b className="ft-av-rule-name">{r.kind==="join"?"☆ ":""}{r.title||(r.kind==="join"?"Join":r.kind==="busy"?"Busy":"Free")}</b><small className="ft-av-rule-end">{weekTime(r.end)}</small></button>)}
        {draft?.day===i&&<><div className={"ft-av-inline-draft ft-av-custom-style ft-av-"+draft.kind+" ft-av-"+draft.certainty} style={{top:pct(draft.start),height:(timetablePercent(draft.end,cut)-timetablePercent(draft.start,cut))+"%",...availabilityStyle(draft,node,catalog)}}>
          <button type="button" className="ft-av-inline-handle top" aria-label="Drag start time" {...dragProps("start")}/>
          <button type="button" className="ft-av-inline-save" aria-label="Save activity" onClick={save}><Check size={18}/></button>
          <button type="button" className="ft-av-inline-cancel" aria-label="Cancel activity" onClick={clear}><X size={15}/></button>
          <button type="button" className="ft-av-inline-centre" aria-label="Change activity type or drag to move" {...dragProps("move")} onClick={()=>{if(suppressClick.current){suppressClick.current=false;return;}setMenu(v=>!v)}}>{draft.title||TYPES[draft.kind]} <ChevronDown size={10}/></button>
          <button type="button" className="ft-av-inline-handle bottom" aria-label="Drag end time" {...dragProps("end")}/>
        </div><div className={"ft-av-inline-side "+(i<4?"right":"left")+((draft.start+draft.end)/2>(cut+1440)/2?" upper-menu":"")} style={{top:"clamp(0px, calc("+pct((draft.start+draft.end)/2)+" - 50px), calc(100% - 100px))"}}>
          <ExactTime label="Start" minute={draft.start} onCommit={m=>changeTime("start",m)} onStep={delta=>changeTime("start",draft.start+delta)}/>
          <ExactTime label="End" minute={draft.end} onCommit={m=>changeTime("end",m)} onStep={delta=>changeTime("end",draft.end+delta)}/>
          <small className="ft-av-inline-duration">{Math.floor((draft.end-draft.start)/60)}h {(draft.end-draft.start)%60}m</small>
          <div className="ft-av-portrait-chooser">{chooser}</div>
        </div></>}
        {!draft&&selection?.day===i&&(selection.end??selection.start)>=cut&&<div className="ft-av-full-selection" style={{top:pct(selection.start),height:selection.end===null?"3px":(timetablePercent(selection.end,cut)-timetablePercent(selection.start,cut))+"%"}}/>}
      </div>)}
    </div>
  </div>
  <footer className="ft-av-full-footer ft-av-fit-footer">
    <div className="ft-av-bottom-line"><div className="ft-av-full-status" aria-live="polite">{selection?.end===null?DAYS[selection.day]+" "+weekTime(selection.start)+" · Tap end":draft?DAYS[draft.day]+" · "+timeRange(draft)+(draft.date?" · "+draft.date:""):picking?"Tap start time":""}</div>
    {!draft&&<button type="button" className="ft-av-add-circle" aria-label="New availability entry" onClick={begin}><Plus size={24}/></button>}
    <button type="button" className="ft-av-style-button" aria-label="Colours and reusable reasons" title="Colours and reusable reasons" onClick={()=>setAppearanceOpen(true)}><Settings size={19}/></button><label className="ft-av-color-circle" title="Personal calendar colour" style={{background:color}}><input aria-label="Personal calendar colour" type="color" value={color} onChange={e=>onUpdate("personalColor",e.target.value)}/></label></div>
    <div className="ft-av-landscape-chooser">{chooser}</div>
    {draft&&error&&<small role="alert">{error}</small>}
    {!draft&&error&&<small role="alert">{error}</small>}<div className="ft-av-full-legend" aria-label="Timetable key"><span><i className="ft-av-key-swatch ft-av-custom-style ft-av-busy" style={availabilityStyle({kind:"busy"},node,catalog)}/>Busy</span><span><i className="ft-av-key-swatch ft-av-custom-style ft-av-free" style={availabilityStyle({kind:"free"},node,catalog)}/>Free</span><span><i className="ft-av-key-swatch ft-av-custom-style ft-av-join" style={availabilityStyle({kind:"join"},node,catalog)}>☆</i>Joinable</span><span><i className="ft-av-key-swatch ft-av-custom-style ft-av-free ft-av-typical" style={availabilityStyle({kind:"free"},node,catalog)}/>Typical</span><span><i className="ft-av-key-swatch ft-av-custom-style ft-av-free ft-av-possible" style={availabilityStyle({kind:"free"},node,catalog)}/>Possible</span><span><i className="ft-av-key-swatch ft-av-key-blank"/>Unknown</span></div>
  </footer>
  {appearanceOpen&&<AvailabilityAppearanceEditor catalog={catalog} person={node} onClose={()=>setAppearanceOpen(false)} onSave={value=>{onAppearance?.(value);setAppearanceOpen(false)}}/>}
 </div>;
}
