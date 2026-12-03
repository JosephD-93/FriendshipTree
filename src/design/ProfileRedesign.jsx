import React,{useState,useEffect} from "react";
import {createPortal} from "react-dom";
import {CalendarDays,ChevronRight,Heart,Users,UserRound,MessageCircle,Coffee,PartyPopper,Plane,HeartHandshake,Camera,Plus,X,Phone,Mail,MapPin} from "lucide-react";
import {birthdayRing,tierProgress,personEvents,PROFILE_ACTIVITIES,localDateTime} from "./profileModel.js";
import {GalleryPhotoImage} from "./GalleryPhotoImage.jsx";
import "./ProfileRedesign.css";

const tokens=p=>({"--pp-bg":p.bg,"--pp-frame":p.headerBg,"--pp-cell":p.cellBg,"--pp-border":p.border,"--pp-text":p.bodyText,"--pp-muted":p.secondText,"--pp-accent":p.accent,"--pp-on":p.accentText||p.bg});
const Icons=[MessageCircle,Coffee,PartyPopper,Plane,HeartHandshake];
const eventName=e=>e.title||e.summary||"Event";
const eventDate=e=>{const d=new Date(e.start?.dateTime||e.start?.date||(e.date+"T12:00:00"));return Number.isFinite(+d)?d.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}):"";};
function useToday(){
  const [now,setNow]=useState(()=>new Date());
  useEffect(()=>{const tick=()=>setNow(new Date());const id=setInterval(tick,60000);document.addEventListener("visibilitychange",tick);return()=>{clearInterval(id);document.removeEventListener("visibilitychange",tick);}},[]);
  return now;
}
export function ProfileHeader({node,level,maxScore,palette,events,onPhoto,onBirthday,onLevel,onName,onPlan}){
  const now=useToday(),ring=birthdayRing(node.birthday,now),progress=tierProgress(node.interactionScore,level.tier,maxScore);
  const [calendar,setCalendar]=useState(false);
  useEffect(()=>setCalendar(false),[node.id]);
  const {upcoming,past,preview,isPast}=personEvents(events,node.id,now);
  const angle=(ring?.start||0)*Math.PI*2-Math.PI/2, r=55,c=65;
  const marker=ring?{left:(c+r*Math.cos(angle))/1.3+"%",top:(c+r*Math.sin(angle))/1.3+"%"}:null;
  const Relationship=level.tier==="partner"?Heart:level.tier==="family"?Users:UserRound;
  const countdown=ring?(ring.daysUntil===0?"Birthday today":ring.daysUntil===1?"Birthday tomorrow":ring.daysUntil<30?ring.daysUntil+" days until birthday":ring.daysUntil<90?Math.round(ring.daysUntil/7)+" weeks until birthday":Math.round(ring.daysUntil/30.44)+" months until birthday"):"Set birthday";
  return <div className="ft-profile-header" style={tokens(palette)}>
    <div className="ft-profile-portrait">
      <button className="ft-profile-avatar" onClick={onPhoto} aria-label="Open profile photos">{node.img?<img src={node.img} alt=""/>:<UserRound size={48}/>}</button>
      <svg viewBox="0 0 130 130" className="ft-profile-ring" aria-hidden="true">
        <circle cx="65" cy="65" r="55" fill="none" stroke="var(--pp-accent)" strokeWidth="1.5" opacity=".7"/>
        {ring&&ring.arc>0&&<circle cx="65" cy="65" r="55" fill="none" stroke="var(--pp-accent)" strokeWidth="7" pathLength="1" strokeDasharray={ring.arc+" "+(1-ring.arc)} transform={"rotate("+(-90+ring.start*360)+" 65 65)"}/>}
      </svg>
      {marker&&<button className="ft-profile-age" style={marker} onClick={onBirthday} aria-label={node.birthday+", "+countdown} title={node.birthday+", "+countdown}>{ring.age??"•"}</button>}
      {level.tier==="partner"&&<span className="ft-profile-relationship" title={level.label}><Heart size={16} fill="currentColor"/></span>}
    </div>
    <div className="ft-profile-header-right">
      <input aria-label="Name" className="ft-profile-name" value={node.label==="New Friend"?"":node.label||""} placeholder="Name" onChange={e=>onName(e.target.value)}/>
      {node.contactName&&node.contactName!==node.label&&<small className="ft-profile-muted">{node.contactName}</small>}
      <button className={"ft-profile-calendar-preview"+(isPast?" is-past":"")} onClick={()=>setCalendar(true)}>
        <CalendarDays size={19}/><span>{preview.length?preview.map((e,i)=><span key={e.id||i} className="ft-profile-event-row"><b>{eventName(e)}</b><small>{eventDate(e)}</small></span>):<b>Plan an event</b>}{isPast&&<small>Last event</small>}</span><ChevronRight size={14}/>
      </button>
      <button className="ft-profile-score" onClick={onLevel} aria-label={level.label+", "+(node.interactionScore||0)+" points"+(progress===null?"":", "+Math.round(progress*100)+" percent through level")}>
        <span className="ft-profile-score-track"><span className="ft-profile-score-fill" style={{width:(progress===null?100:progress*100)+"%"}}/><span className="ft-profile-score-label">{node.interactionScore||0} pts</span></span><Relationship size={17}/><span className="ft-profile-level-label">{level.label}</span>
      </button>
      <button className="ft-profile-birthday-text" onClick={onBirthday}>{node.birthday?countdown:"Set birthday"}</button>
    </div>
    {calendar&&createPortal(<div className="ft-profile-modal" style={tokens(palette)} onClick={e=>{if(e.target===e.currentTarget)setCalendar(false)}}><section className="ft-profile-sheet" role="dialog" aria-modal="true" aria-label={"Calendar for "+node.label}><header><b>{node.label} · Calendar</b><button onClick={()=>setCalendar(false)} aria-label="Close"><X size={20}/></button></header><button className="ft-profile-primary" onClick={()=>{setCalendar(false);onPlan()}}><Plus size={18}/> Plan an event</button>{[["Upcoming",upcoming],["Past events",past]].map(([label,list])=><div key={label}><h3>{label}</h3>{list.length?list.map((e,i)=><div className="ft-profile-calendar-row" key={e.id||i}><b>{eventName(e)}</b><span>{eventDate(e)}</span></div>):<p className="ft-profile-muted">No events</p>}</div>)}</section></div>,document.body)}
  </div>;
}
export function ProfileGalleryStrip({node,palette,loadGallery,onOpen,revision}){
  const [items,setItems]=useState([]),[loading,setLoading]=useState(true);
  useEffect(()=>{let cancelled=false;setItems([]);setLoading(true);const load=tagged=>loadGallery(node.id,{tagged,cancelled:()=>cancelled});Promise.allSettled([load(false),load(true)]).then(results=>{if(cancelled)return;const records=results.flatMap(r=>r.status==="fulfilled"?r.value:[]);setItems([...new Map(records.map(x=>[x.key,x])).values()].sort((a,b)=>String(b.captureDate||b.date||b.key).localeCompare(String(a.captureDate||a.date||a.key))).slice(0,4));setLoading(false)});return()=>{cancelled=true};},[node.id,revision]);
  const pics=items.length?items:(node.photos||[]).slice(0,4).map((p,i)=>({key:i,dataUrl:p.cropped||p.orig}));
  return <section className="ft-profile-photos" style={tokens(palette)}><button className="ft-profile-section-heading" onClick={onOpen}><span><Camera size={16}/> Photos</span><ChevronRight size={16}/></button><div className="ft-profile-photo-strip">{pics.map(p=><div key={p.key} className="ft-profile-thumb" role="button" tabIndex={0} onClick={onOpen} onKeyDown={e=>{if(e.key==="Enter"||e.key===" ")onOpen()}}><GalleryPhotoImage record={p} src={p.dataUrl} thumbnail={p.displayThumbnail} style={{width:"100%",height:"100%",objectFit:"cover"}}/></div>)}<button className="ft-profile-thumb ft-profile-photo-add" onClick={onOpen} aria-label="Open gallery"><Plus size={20}/>{!pics.length&&<small>{loading?"Loading":"Photos"}</small>}</button></div></section>;
}
export function ProfileDetails({node,palette,onUpdate,onContactEdit,onBirthday}){
  const [editing,setEditing]=useState(false);
  useEffect(()=>setEditing(false),[node.id]);
  const fields=[["Contact details",[["Phone","phone"],["Email","email"],["Address","address"]]],["Interests and preferences",[["Likes","likes"],["Dislikes","dislikes"],["Hobbies","hobbies"]]],["Personal information",[["Occupation","occupation"]]],["Things to remember",[["Notes","notes"]]]];
  const has=(key)=>typeof node[key]==="string"&&node[key].trim();
  return <section className="ft-profile-details" style={tokens(palette)}><header className="ft-profile-section-heading"><b>Information</b><button onClick={()=>setEditing(v=>!v)}>{editing?"Done":"Edit"}</button></header>
  {fields.map(([heading,rows])=>{const shown=rows.filter(([,key])=>editing||has(key));const special=heading==="Contact details"||heading==="Personal information"&&(node.birthday||editing)||heading==="Interests and preferences"&&node.tags?.length;if(!shown.length&&!special)return null;return <div className="ft-profile-info-group" key={heading}><h3>{heading}</h3>{shown.map(([label,key])=><label key={key} className="ft-profile-info-row"><small>{label}</small>{editing?<textarea rows={key==="notes"?3:1} value={typeof node[key]==="string"?node[key]:""} onChange={e=>onUpdate(key,e.target.value)}/>:<span>{node[key]}</span>}</label>)}{heading==="Contact details"&&<>{!editing&&Object.entries(node.socialHandles||{}).filter(([,v])=>typeof v==="string"&&v.trim()).map(([k,v])=><div className="ft-profile-info-row" key={k}><small>{k}</small><span>{v}</span></div>)}<button className="ft-profile-link" onClick={onContactEdit}>Manage contact details</button></>}{heading==="Personal information"&&(node.birthday||editing)&&<button className="ft-profile-link" onClick={onBirthday}>{node.birthday||"Set birthday"}</button>}{heading==="Interests and preferences"&&!!node.tags?.length&&<div className="ft-profile-tags">{node.tags.map(t=><span key={t}>{t}</span>)}</div>}</div>})}
  </section>;
}
export function ProfileActivityRibbon({node,palette,onClose,onLog}){
  const [choice,setChoice]=useState(null),[date,setDate]=useState(()=>localDateTime());
  const [error,setError]=useState("");
  useEffect(()=>{setChoice(null);setError("");setDate(localDateTime())},[node.id]);
  return createPortal(<><div className="ft-profile-ribbon-backdrop" onClick={onClose}/><section className="ft-profile-ribbon" style={tokens(palette)} aria-label={"Log activity for "+node.label}><header><b>{choice?"Log "+choice[1]:"Log with "+node.label}</b><button aria-label="Close" onClick={onClose}><X size={18}/></button></header>{!choice?<div className="ft-profile-ribbon-icons">{PROFILE_ACTIVITIES.map((a,i)=>{const Icon=Icons[i];return <button key={a[0]} onClick={()=>{setChoice(a);setDate(localDateTime())}}><Icon size={23}/><small>{a[1]}</small></button>})}</div>:<form onSubmit={e=>{e.preventDefault();const dt=new Date(date);if(!date||!Number.isFinite(+dt)||+dt>Date.now()){setError("Choose a current or past date and time.");return}onLog(choice[2],choice[0],dt,node.id);onClose()}}><label>Date and time<input type="datetime-local" required value={date} max={localDateTime()} onChange={e=>setDate(e.target.value)}/></label>{error&&<p role="alert">{error}</p>}<div className="ft-profile-ribbon-actions"><button type="button" onClick={()=>setChoice(null)}>Back</button><button type="submit" className="ft-profile-primary">Log activity</button></div></form>}</section></>,document.body);
}
