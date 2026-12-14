import {gestureHaptic} from "./haptics.js";
import React,{useState,useRef,useEffect,useLayoutEffect} from "react";
import {createPortal} from "react-dom";
import {CalendarDays,Plus,X,ChevronRight,Settings,Check,ChevronDown,MoreHorizontal} from "lucide-react";
import AvailabilityAppearanceEditor,{CompactAvailabilityStyle} from "./AvailabilityAppearanceEditor.jsx";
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
function TimeWheel({label,count,value,onChange}){
 const ref=useRef(null),initial=useRef(value),rowHeight=42;
 useLayoutEffect(()=>{if(ref.current)ref.current.scrollTop=initial.current*rowHeight},[]);
 function choose(i){onChange(i);ref.current?.scrollTo({top:i*rowHeight,behavior:"auto"})}
 return <div className="ft-av-wheel-column"><small>{label}</small><div className="ft-av-wheel-window"><div className="ft-av-wheel-highlight"/><div className="ft-av-wheel" ref={ref} role="listbox" aria-label={label} tabIndex={0} onScroll={e=>onChange(Math.max(0,Math.min(count-1,Math.round(e.currentTarget.scrollTop/rowHeight))))} onKeyDown={e=>{if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();choose(Math.max(0,Math.min(count-1,value+(e.key==="ArrowUp"?-1:1))))}}}>{Array.from({length:count},(_,i)=><button type="button" key={i} role="option" aria-selected={i===value} className={i===value?"selected":""} onClick={()=>choose(i)}>{String(i).padStart(2,"0")}</button>)}</div></div></div>;
}
export function TimeDial({label,minute,min,max,onCommit,onClose,inline=false}){
 const [hour,setHour]=useState(Math.floor(minute/60)),[mins,setMins]=useState(minute%60),[typed,setTyped]=useState(null),[revision,setRevision]=useState(0);
 const chosen=hour*60+(hour===24?0:mins),parsed=typed===null?chosen:weekMinutes(typed),valid=parsed!==null&&parsed>=min&&parsed<=max;
 const syncTyped=()=>{if(typed===null)return;const m=weekMinutes(typed);if(m!==null){setHour(Math.floor(m/60));setMins(m%60);setTyped(null);setRevision(v=>v+1)}};
 return <div className={inline?"ft-av-inline-panel":"ft-av-editor-overlay"} role={inline?"region":"dialog"} aria-modal={inline?undefined:true} aria-label={label+" time"} onClick={inline?undefined:onClose}><section className="ft-av-dial-sheet" onClick={e=>e.stopPropagation()}>
  <header><b>{label} time</b><button type="button" aria-label="Cancel time adjustment" onClick={onClose}><X size={20}/></button></header>
  <div className="ft-av-dial-wheels"><TimeWheel key={"h"+revision} label="Hours" count={25} value={hour} onChange={v=>{setHour(v);setTyped(null);if(v===24)setMins(0)}}/><span>:</span><div className={hour===24?"ft-av-midnight-minutes":""}><TimeWheel key={"m"+revision+(hour===24?"midnight":"normal")} label="Minutes" count={60} value={hour===24?0:mins} onChange={v=>{setMins(v);setTyped(null)}}/></div></div>
  <label className="ft-av-dial-exact">Exact time <input aria-label="Type exact time" inputMode="text" value={typed??weekTime(chosen)} onChange={e=>setTyped(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();syncTyped()}}}/></label>
  <small>Swipe the wheels or enter HH:MM. Range: {weekTime(min)} – {weekTime(max)}</small>
  {!valid&&<small role="alert">Choose a time within the range.</small>}
  <button type="button" className="ft-av-dial-done" disabled={!valid} onClick={()=>{if(valid&&onCommit(parsed))onClose()}}><Check size={20}/> Confirm time</button>
 </section></div>;
}
const WIDE_AVAILABILITY_QUERY="(min-width: 700px) and (min-height: 500px), (min-width: 1000px)";
export function useWideAvailability(){
 const [wide,setWide]=useState(()=>window.matchMedia(WIDE_AVAILABILITY_QUERY).matches);
 useEffect(()=>{const query=window.matchMedia(WIDE_AVAILABILITY_QUERY);const update=()=>setWide(query.matches);update();query.addEventListener("change",update);return()=>query.removeEventListener("change",update)},[]);
 return wide;
}
export function ActivityPalette({draft,node,catalog,selectReason,selectParent,setStyleTarget}){
 function paletteRow(v,label,reason){
   const rule={kind:v,reasonId:reason?.id},paint=availabilityPaint(rule,node,catalog),selected=draft.kind===v&&(reason?draft.reasonId===reason.id:!draft.reasonId);
   return <div key={reason?.id||v} className={"ft-av-palette-row"+(reason?" subtype":" parent")}>
    <button type="button" className={"ft-av-paint-bar ft-av-custom-style ft-av-"+v+" ft-av-"+draft.certainty} aria-pressed={selected} style={availabilityStyle(rule,node,catalog)} onClick={()=>reason?selectReason(reason):selectParent(v)}><span>{label}{reason?.archived?" (archived)":""}</span>{selected&&<Check size={13}/>}</button>
    <button type="button" className="ft-av-palette-circle" aria-label={"Customise "+label} title={"Customise "+label} style={{background:paint.color}} onClick={()=>setStyleTarget({kind:v,id:reason?.id})}/>
   </div>
 }
 return <>   {Object.entries(TYPES).map(([v,l])=><div className="ft-av-preset-group" key={v}>{paletteRow(v,l)}
   <div className="ft-av-palette-subtypes">{catalog.reasons.filter(r=>r.kind===v&&(!r.archived||r.id===draft.reasonId)).map(r=>paletteRow(v,r.label,r))}<button type="button" className="ft-av-palette-add" onClick={()=>setStyleTarget({kind:v,add:true})}><Plus size={13}/> Add preset</button></div></div>)}
</>;
}
function AvailabilityEditor({node,onUpdate,theme,onClose,catalog,onAppearance}){
 const wide=useWideAvailability();
 const [dated,setDated]=useState(false),[anchor,setAnchor]=useState(()=>calendarDateKey(new Date()));
 const [selection,setSelection]=useState(null),[draft,setDraft]=useState(null),[error,setError]=useState("");
 const [appearanceOpen,setAppearanceOpen]=useState(false),[styleTarget,setStyleTarget]=useState(null),[timeDial,setTimeDial]=useState(null);
 const [menu,setMenu]=useState(false),[details,setDetails]=useState(false),[picking,setPicking]=useState(false),[expanded,setExpanded]=useState(false),[chooseWeek,setChooseWeek]=useState(false);
 const [wakeCut]=useState(cachedWakeCut),[prefs]=useState(dailyPreferences),cut=expanded?0:wakeCut;
 const pct=m=>timetablePercent(m,cut)+"%";
 const rules=readRules(node.availabilitySchedule),color=personColor(node),dates=weekDates(anchor);
 const scroll=useRef(null),closeButton=useRef(null),gesture=useRef(null),suppressClick=useRef(false);
 useEffect(()=>{closeButton.current?.focus({preventScroll:true});},[]);
 const clear=()=>{setSelection(null);setDraft(null);setError("");setDetails(false);setMenu(false);setTimeDial(null);setStyleTarget(null);setPicking(false)};
 const close=()=>{if((draft||selection)&&!window.confirm("Discard unsaved timetable selection?"))return;onClose()};
 useEffect(()=>{const key=e=>{if(e.key==="Escape"){e.stopPropagation();if(styleTarget)setStyleTarget(null);else if(appearanceOpen)setAppearanceOpen(false);else if(timeDial)setTimeDial(null);else if(menu)setMenu(false);else if(draft||selection)clear();else close()}};document.addEventListener("keydown",key,true);return()=>document.removeEventListener("keydown",key,true)},[draft,selection,appearanceOpen,menu,timeDial,styleTarget]);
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
   if(next.end!==null){setDraft(d=>({...initial(),kind:d?.kind||"free",certainty:d?.certainty||"typical",title:d?.id?"":d?.title||"",day:next.day,date:dated?dates[next.day]:"",start:next.start,end:next.end}));setDetails(false);setMenu(true);}
   else setDraft(null);
 }
 function edit(r){setMenu(wide);setPicking(false);const day=r.date?dateDay(r.date):r.day;if(r.date){setDated(true);setAnchor(r.date);}setDraft({...r,day});setSelection({day,start:r.start,end:r.end});setDetails(false);setError("");if(r.start<wakeCut)setExpanded(true);}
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
   const next=dragAvailabilityRange(g.rule,g.mode,delta*(1440-cut)/g.height,cut);const key=next.start+":"+next.end;const previous=g.lastRange??(g.rule.start+":"+g.rule.end);if(key!==previous){g.lastRange=key;gestureHaptic("tick")}updateRange(next);
 }
 function finishDrag(e,cancel=false){
   const g=gesture.current;if(!g||g.id!==e.pointerId)return;
   if(cancel)updateRange(g.rule);
   gesture.current=null;
   if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
 }
 function dragProps(mode){return {onPointerDown:e=>startDrag(e,mode),onPointerMove:drag,onPointerUp:e=>finishDrag(e),onPointerCancel:e=>finishDrag(e,true)}}
 function duplicate(day){if(!draft)return;updateRange({...draft,id:"",day,date:draft.date?dates[day]:""});setMenu(wide);setDetails(false);}
 function selectReason(reason){setDraft(d=>applyReason(changeAvailabilityKind(d,reason.kind,catalog),reason));setMenu(wide);}
 const popupPosition=draft?((draft.day<3?" ft-av-away-right":draft.day>3?" ft-av-away-left":" ft-av-away-"+(draft.day<4?"right":"left"))+((draft.start+draft.end)/2>(cut+1440)/2?" ft-av-away-top":" ft-av-away-bottom")):" ft-av-away-right ft-av-away-top";
 function selectParent(v){setDraft(d=>{const next=changeAvailabilityKind(d,v,catalog);return {...applyReason(next,null),title:next.reasonId?"":next.title}});setMenu(wide);}
 const chooser=draft&&menu?<div className={wide?"ft-av-inline-panel":"ft-av-editor-overlay ft-av-compact-overlay"+popupPosition} role="region" aria-label="Choose activity type and subcategory"><section className="ft-av-inline-menu ft-av-grouped-chooser ft-av-palette-chooser">
   <div className="ft-av-inline-menu-head"><b>Activity</b><button type="button" aria-label="Close activity options" onClick={()=>setMenu(false)}><X size={17}/></button></div>
   <ActivityPalette draft={draft} node={node} catalog={catalog} selectReason={selectReason} selectParent={selectParent} setStyleTarget={setStyleTarget}/>
   <button type="button" onClick={()=>{setDraft(d=>({...applyReason(d,null),title:""}));setDetails(true)}}>One-off custom reason</button>
   <button type="button" aria-expanded={details} onClick={()=>setDetails(v=>!v)}><MoreHorizontal size={16}/> {details?"Less":"More options"}</button>
   {details&&<div className="ft-av-full-details"><label>Activity / note<input maxLength={120} value={draft.title} onChange={e=>set("title",e.target.value)} placeholder="e.g. Climbing"/></label><label>Reliability<select value={draft.certainty} onChange={e=>set("certainty",e.target.value)}>{Object.entries(CERTAINTY).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><button type="button" onClick={()=>{setExpanded(true);updateRange({...draft,start:0,end:1440,certainty:draft.kind==="busy"?draft.certainty:"possible"})}}>Whole day</button>{draft.id&&<><button type="button" onClick={()=>duplicate(draft.day)}>Duplicate</button><label>Copy to day<select value="" onChange={e=>{if(e.target.value!=="")duplicate(Number(e.target.value))}}><option value="">Select day</option>{DAYS.map((d,i)=><option key={d} value={i}>{d}</option>)}</select></label><button type="button" onClick={()=>{if(window.confirm("Remove this timetable entry?")){onUpdate("availabilitySchedule",JSON.stringify(rules.filter(r=>r.id!==draft.id)));clear()}}}>Delete</button></>}</div>}
 </section></div>:null;
 function moveWeek(delta){const d=new Date(anchor+"T12:00:00");d.setDate(d.getDate()+delta*7);setAnchor(calendarDateKey(d));clear();}
 const thisWeek=dates[0]===weekDates(calendarDateKey(new Date()))[0];
 function switchView(next){if((draft||selection)&&!window.confirm("Discard unsaved timetable selection?"))return;clear();setDated(next);setChooseWeek(false);if(next)setAnchor(calendarDateKey(new Date()));}
 function changeWeek(delta){if((draft||selection)&&!window.confirm("Discard unsaved timetable selection?"))return;moveWeek(delta);setChooseWeek(false);}
 const visible=rules.filter(r=>dated?(r.date?dates.includes(r.date):true):!r.date);
 const active=selection&&selection.day;
 const displayed=visible.filter(r=>!draft?.id||r.id!==draft.id).concat(draft?[draft]:[]);
 const stop=e=>e.stopPropagation();
 const dial=draft&&timeDial?<TimeDial key={timeDial} inline={wide} label={timeDial==="start"?"Start":"End"} minute={draft[timeDial]} min={timeDial==="start"?0:draft.start+1} max={timeDial==="start"?draft.end-1:1440} onCommit={m=>changeTime(timeDial,m)} onClose={()=>setTimeDial(null)}/>:null;
 return <div className={"ft-av-fullscreen"+(wide?" ft-av-wide":"")+(wide&&draft?" ft-av-wide-editing":"")} style={{...theme,"--person":color}} role="dialog" aria-modal="true" aria-label={node.label+" availability timetable"} onPointerDown={stop} onPointerUp={stop} onTouchStart={stop} onTouchEnd={stop} onClick={stop}>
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
        </div>{!wide&&<div className={"ft-av-inline-side "+(i<4?"right":"left")+((draft.start+draft.end)/2>(cut+1440)/2?" upper-menu":"")} style={{top:"clamp(0px, calc("+pct((draft.start+draft.end)/2)+" - 78px), calc(100% - 156px))"}}>
          <button type="button" className="ft-av-dial-trigger" onClick={()=>setTimeDial("start")}><small>Start</small><b>{weekTime(draft.start)}</b></button>
          <button type="button" className="ft-av-dial-trigger" onClick={()=>setTimeDial("end")}><small>End</small><b>{weekTime(draft.end)}</b></button>
          <small className="ft-av-inline-duration">{Math.floor((draft.end-draft.start)/60)}h {(draft.end-draft.start)%60}m</small>
          <button type="button" className="ft-av-choose-trigger" onClick={()=>setMenu(true)}><small>{TYPES[draft.kind]}</small><b>{draft.title||"Choose activity"} <ChevronDown size={12}/></b></button>
        </div>}</>}
        {!draft&&selection?.day===i&&(selection.end??selection.start)>=cut&&<div className="ft-av-full-selection" style={{top:pct(selection.start),height:selection.end===null?"3px":(timetablePercent(selection.end,cut)-timetablePercent(selection.start,cut))+"%"}}/>}
      </div>)}
    </div>
  </div>
  <footer className="ft-av-full-footer ft-av-fit-footer">
    <div className="ft-av-bottom-line"><div className="ft-av-full-status" aria-live="polite">{selection?.end===null?DAYS[selection.day]+" "+weekTime(selection.start)+" · Tap end":draft?DAYS[draft.day]+" · "+timeRange(draft)+(draft.date?" · "+draft.date:""):picking?"Tap start time":""}</div>
    {!draft&&<button type="button" className="ft-av-add-circle" aria-label="New availability entry" onClick={begin}><Plus size={24}/></button>}
    <button type="button" className="ft-av-style-button" aria-label="Colours and reusable reasons" title="Colours and reusable reasons" onClick={()=>setAppearanceOpen(true)}><Settings size={19}/></button><label className="ft-av-color-circle" title="Personal calendar colour" style={{background:color}}><input aria-label="Personal calendar colour" type="color" value={color} onChange={e=>onUpdate("personalColor",e.target.value)}/></label></div>
    {wide&&draft&&<div className="ft-av-wide-time-controls"><button type="button" className="ft-av-dial-trigger" aria-pressed={timeDial==="start"} onClick={()=>setTimeDial(v=>v==="start"?null:"start")}><small>Start</small><b>{weekTime(draft.start)}</b></button><button type="button" className="ft-av-dial-trigger" aria-pressed={timeDial==="end"} onClick={()=>setTimeDial(v=>v==="end"?null:"end")}><small>End</small><b>{weekTime(draft.end)}</b></button></div>}
    {draft&&(!wide||!menu)&&<button type="button" className="ft-av-footer-choose" onClick={()=>setMenu(true)}>Activity type &amp; reason <ChevronDown size={14}/></button>}
    {wide&&dial}
    {wide&&chooser}
    {draft&&error&&<small role="alert">{error}</small>}
    {!draft&&error&&<small role="alert">{error}</small>}<div className="ft-av-full-legend" aria-label="Timetable key"><span><i className="ft-av-key-swatch ft-av-custom-style ft-av-busy" style={availabilityStyle({kind:"busy"},node,catalog)}/>Busy</span><span><i className="ft-av-key-swatch ft-av-custom-style ft-av-free" style={availabilityStyle({kind:"free"},node,catalog)}/>Free</span><span><i className="ft-av-key-swatch ft-av-custom-style ft-av-join" style={availabilityStyle({kind:"join"},node,catalog)}>☆</i>Joinable</span><span><i className="ft-av-key-swatch ft-av-custom-style ft-av-free ft-av-typical" style={availabilityStyle({kind:"free"},node,catalog)}/>Typical</span><span><i className="ft-av-key-swatch ft-av-custom-style ft-av-free ft-av-possible" style={availabilityStyle({kind:"free"},node,catalog)}/>Possible</span><span><i className="ft-av-key-swatch ft-av-key-blank"/>Unknown</span></div>
  </footer>
  {!wide&&chooser}
  {!wide&&dial}
  {styleTarget&&<div className={"ft-av-compact-style-overlay"+popupPosition}><CompactAvailabilityStyle key={styleTarget.kind+"-"+(styleTarget.id|| (styleTarget.add?"add":"group"))} catalog={catalog} person={node} target={styleTarget} onClose={()=>setStyleTarget(null)} onSave={(value,reason)=>{onAppearance?.(value);if(reason&&draft&&(styleTarget.add||draft.reasonId===reason.id)){setDraft(d=>applyReason(changeAvailabilityKind(d,reason.kind,readAvailabilityAppearance(value)),reason))}setStyleTarget(null)}}/></div>}
  {appearanceOpen&&<AvailabilityAppearanceEditor catalog={catalog} person={node} onClose={()=>setAppearanceOpen(false)} onSave={value=>{onAppearance?.(value);setAppearanceOpen(false)}}/>}
 </div>;
}
