import React,{useMemo,useState} from "react";
import {Users} from "lucide-react";
import {personColor,daySegments,opportunity,TYPES,CERTAINTY} from "./availabilityModel.js";
import {weekTime} from "./calendarWeek.js";
import {readAvailabilityAppearance,availabilityStyle} from "./availabilityAppearance.js";
import "./Availability.css";
export function AvailabilityControls({people,ids,setIds,mode,setMode,activityColours,setActivityColours,toolbarExtras=null}){
  const [open,setOpen]=useState(false),[query,setQuery]=useState("");
  const selected=people.filter(p=>ids.includes(p.id));
  return <div className="ft-av-controls">
    <div className={toolbarExtras?"ft-daily-tool-row":"ft-av-toolbar"} role="group" aria-label="Weekly calendar tools">{!toolbarExtras&&<span>{selected.length?selected.length+" selected":"Compare availability"}</span>}<button type="button" aria-label="Compare availability" title="Compare availability" aria-expanded={open} aria-pressed={open||selected.length>0} onClick={()=>setOpen(v=>!v)}><Users size={23}/></button>{toolbarExtras}</div>
    {open&&<div className="ft-av-picker"><input aria-label="Find a friend" placeholder="Find a friend" value={query} onChange={e=>setQuery(e.target.value)}/>{people.filter(p=>(p.label||"").toLowerCase().includes(query.toLowerCase())).map(p=><label key={p.id}><input type="checkbox" checked={ids.includes(p.id)} onChange={e=>setIds(old=>e.target.checked?[...old,p.id]:old.filter(id=>id!==p.id))}/><i style={{background:personColor(p)}}/>{p.label}</label>)}<button type="button" onClick={()=>{setIds([]);setOpen(false)}}>Clear selection</button></div>}
    {!!selected.length&&<><div className="ft-av-modes" role="group" aria-label="Availability display mode">{[["individual","Individual"],["blocked","Blocked out"],["overlap","Overlap"],["opportunities","Opportunities"]].map(([v,l])=><button type="button" key={v} aria-pressed={mode===v} onClick={()=>setMode(v)}>{l}</button>)}</div><div className="ft-av-legend">{selected.map(p=><span key={p.id}><i style={{background:personColor(p)}}/>{p.label}</span>)}<span>■ Blocked</span><span>▧ Typical</span><span>⋯ Uncertain</span><span>☆ Joinable</span></div>{mode==="individual"&&<label className="ft-av-colour-mode"><input type="checkbox" checked={activityColours} onChange={e=>setActivityColours(e.target.checked)}/> Activity colours (person colour on edge)</label>}<small className="ft-av-help">Blank or dotted time is not confirmed. Activities are opportunities, not invitations.</small></>}
  </div>;
}
function summary(s){return weekTime(s.start)+"–"+weekTime(s.end)+" · "+(s.ownBusy?"Your calendar is busy; ":"")+s.states.map(x=>x.person.label+": "+(x.kind==="unknown"?"Unknown":(x.title||TYPES[x.kind])+" ("+CERTAINTY[x.certainty]+")")).join("; ");}
export function AvailabilityLayer({people,date,events,mode,appearance,activityColours=false}){
  const segments=useMemo(()=>daySegments(people,date,events),[people,date,events]);
  const catalog=useMemo(()=>readAvailabilityAppearance(appearance),[appearance]);
  return <div className="ft-av-layer" aria-label="Friend availability">{segments.map(s=>{
    const rank=opportunity(s),top=s.start*.8,height=(s.end-s.start)*.8,style={top,height};
    if(mode==="individual")return <div key={s.start} className="ft-av-segment" style={style} title={summary(s)}>{s.states.map(x=><div key={x.person.id} className={"ft-av-block ft-av-"+(s.ownBusy?"busy":x.kind)+" ft-av-"+x.certainty+(!s.ownBusy&&x.kind!=="unknown"?" ft-av-custom-style":"")+(activityColours?" ft-av-owner-edge":"")} style={s.ownBusy||x.kind==="unknown"?{"--person":personColor(x.person)}:availabilityStyle(x,x.person,catalog,!activityColours&&x.kind!=="busy")}>{height>=24&&x.kind==="join"&&!s.ownBusy&&<span>☆ {x.title||"Activity"}</span>}</div>)}</div>;
    if(rank==="blocked")return mode==="overlap"?null:<div key={s.start} className="ft-av-segment ft-av-block ft-av-busy" style={style} title={summary(s)}/>;
    if(mode==="overlap"&&rank==="possible")return null;
    const kind=rank==="join"?"join":rank==="possible"?"unknown":"free", certainty=rank==="confirmed"?"confirmed":rank==="possible"?"possible":s.states.some(x=>x.certainty!=="confirmed")?"typical":"confirmed";
    return <div key={s.start} className={"ft-av-segment ft-av-block ft-av-"+kind+" ft-av-"+certainty+(mode==="opportunities"&&rank==="join"?" ft-av-highlight":"")} style={{...style,"--person":people.length===1?personColor(people[0]):"var(--wk-accent)"}} title={summary(s)}>{height>=24&&rank==="join"&&<span>☆ {s.states.find(x=>x.kind==="join")?.title||"Joinable"}</span>}</div>;
  })}</div>;
}
