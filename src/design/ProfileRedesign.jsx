import React,{useState,useEffect,useRef,useId} from "react";
import {createPortal} from "react-dom";
import {CalendarDays,ChevronRight,Heart,Users,UserRound,MessageCircle,Coffee,PartyPopper,Plane,HeartHandshake,Camera,Plus,X,Phone,Mail,MapPin,BookUser,Cake,Pencil,Sprout,Leaf,TreeDeciduous,TreePine,Sparkles,Home} from "lucide-react";
import {birthdayRing,profileScoreProgress,personEvents,PROFILE_ACTIVITIES,localDateTime,facebookContactLabel} from "./profileModel.js";
import {loadProfileGalleryPreview,PROFILE_PREVIEW_LIMIT} from "../services/photoDatabase.js";
import {displayPhoto,createThumbnail} from "../services/photoThumbnails.js";
import "./ProfileRedesign.css";
import PrivateGallery from "./PrivateGallery.jsx";
import RelationshipCheckins from "./RelationshipCheckins.jsx";
import ProfileAvailability from "./ProfileAvailability.jsx";

const tokens=p=>({...p.designTokens,"--pp-bg":p.bg,"--pp-frame":p.headerBg,"--pp-cell":p.cellBg,"--pp-border":p.border,"--pp-text":p.bodyText,"--pp-muted":p.secondText,"--pp-accent":p.accent,"--pp-on":p.accentText||p.bg});
const Icons=[MessageCircle,Coffee,PartyPopper,Plane,HeartHandshake];
// Only the phone-book tile owns this transient state. No profile or photo state is changed.
export function ProfilePhoneBook({nodeId,callButton,messageButton}){
  const [open,setOpen]=useState(false);
  const root=useRef(null),trigger=useRef(null),menuId=useId();
  useEffect(()=>setOpen(false),[nodeId]);
  useEffect(()=>{
    if(!open)return;
    const outside=e=>{if(!root.current?.contains(e.target))setOpen(false)};
    const escape=e=>{if(e.key==="Escape"){setOpen(false);trigger.current?.focus()}};
    document.addEventListener("pointerdown",outside,true);
    document.addEventListener("keydown",escape);
    return()=>{document.removeEventListener("pointerdown",outside,true);document.removeEventListener("keydown",escape)};
  },[open]);
  return <div className="ft-profile-phonebook" ref={root}>
    <button ref={trigger} type="button" className="ft-profile-phonebook-trigger" aria-expanded={open} aria-controls={open?menuId:undefined} onClick={()=>setOpen(v=>!v)}><svg className="ft-profile-keypad" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{[[5,4],[12,4],[19,4],[5,9.5],[12,9.5],[19,9.5],[5,15],[12,15],[19,15],[12,20.5]].map(([x,y])=><circle key={x+","+y} cx={x} cy={y} r="1.85"/>)}</svg><span>Contact</span></button>
    {open&&<div id={menuId} role="group" aria-label="Phone contact actions" className="ft-profile-phonebook-pop" onClick={()=>setOpen(false)}>{callButton}{messageButton}</div>}
  </div>;
}

// The display name never replaces the link used by the Messenger shortcut.
export function FacebookContactRow({node,palette,onSave,onOpen}){
  const handles=node.socialHandles||{};
  const destination=typeof handles.messenger==="string"?handles.messenger.trim():"";
  const [editing,setEditing]=useState(false),[name,setName]=useState(""),[link,setLink]=useState("");
  useEffect(()=>setEditing(false),[node.id]);
  const begin=()=>{setLink(destination);setName(destination?facebookContactLabel(node):"");setEditing(true)};
  const save=e=>{e.preventDefault();onSave(link.trim(),name.trim());setEditing(false)};
  return <div className="ft-facebook-contact" style={tokens(palette)}>
    <div className="ft-facebook-contact-row"><span className="ft-facebook-brand" aria-hidden="true">f</span>
      <button type="button" className="ft-facebook-name" onClick={destination?onOpen:begin} title={destination?"Open saved Facebook profile":"Add Facebook profile"}>{destination?facebookContactLabel(node):"Facebook / Messenger"}</button>
      <button type="button" className="ft-facebook-edit" onClick={editing?()=>setEditing(false):begin} aria-label={editing?"Cancel Facebook edit":"Edit Facebook account name and link"} aria-expanded={editing}>{editing?<X size={16}/>:<Pencil size={15}/>}</button>
    </div>
    {editing&&<form className="ft-facebook-contact-form" onSubmit={save}>
      <label>Facebook account name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Name as shown on Facebook"/></label>
      <label>Profile link or username<input value={link} onChange={e=>setLink(e.target.value)} placeholder="Paste Facebook link" autoCapitalize="none" autoCorrect="off"/></label>
      <small>Confirm the name shown on Facebook. The link is kept separately.</small>
      <div><button type="button" onClick={()=>setEditing(false)}>Cancel</button><button type="submit">Save</button></div>
    </form>}
  </div>;
}

const eventName=e=>e.title||e.summary||"Event";
const eventDate=e=>{const d=new Date(e.start?.dateTime||e.start?.date||(e.date+"T12:00:00"));return Number.isFinite(+d)?d.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}):"";};
function useToday(){
  const [now,setNow]=useState(()=>new Date());
  useEffect(()=>{const tick=()=>setNow(new Date());const id=setInterval(tick,60000);document.addEventListener("visibilitychange",tick);return()=>{clearInterval(id);document.removeEventListener("visibilitychange",tick);}},[]);
  return now;
}
export function ProfileHeader({node,level,maxScore,palette,events,onPhoto,onBirthday,onLevel,onName,onPlan}){
  const now=useToday(),ring=birthdayRing(node.birthday,now),progress=profileScoreProgress(node.interactionScore,level.tier,maxScore);
  const [calendar,setCalendar]=useState(false);
  useEffect(()=>setCalendar(false),[node.id]);
  const {upcoming,past,preview,isPast}=personEvents(events,node.id,now);
  const angle=(ring?.start||0)*Math.PI*2-Math.PI/2, r=55,c=65;
  const marker=ring?{left:(c+r*Math.cos(angle))/1.3+"%",top:(c+r*Math.sin(angle))/1.3+"%"}:null;
  const Relationship=({1:Sprout,2:Leaf,3:TreeDeciduous,4:TreePine,5:Sparkles,family:Home,partner:Heart})[level.tier]||Users;
  const countdown=ring?(ring.daysUntil===0?"Birthday today":ring.daysUntil===1?"Birthday tomorrow":ring.daysUntil<30?ring.daysUntil+" days until birthday":ring.daysUntil<90?Math.round(ring.daysUntil/7)+" weeks until birthday":Math.round(ring.daysUntil/30.44)+" months until birthday"):"Set birthday";
  return <div className="ft-profile-header" style={tokens(palette)}>
    <button className="ft-profile-score" onClick={onLevel} aria-label={level.label+", "+(node.interactionScore||0)+" points, "+Math.round(progress*100)+" percent "+(level.tier==="partner"||level.tier==="family"?"of maximum score":"through level")}>
        <span className="ft-profile-score-track"><span className="ft-profile-score-progress"><span className="ft-profile-score-fill" style={{width:progress>0?"calc(var(--pp-fill-lead) + (100% - var(--pp-fill-lead)) * "+progress+")":"0%"}}/><span className="ft-profile-score-shine" aria-hidden="true"/></span><span className="ft-profile-score-rail" aria-hidden="true"/><svg className="ft-profile-score-cup" viewBox="0 0 30 23" width="30" height="23" aria-hidden="true"><path d="M0 .75 H10 A15 15 0 0 0 10 22.25 H0" fill="none" stroke="var(--pp-glow)" strokeWidth="1.5" strokeLinejoin="round"/></svg><span className="ft-profile-score-label">{node.interactionScore||0} pts</span><span className="ft-profile-score-type" title={level.label}><Relationship size={16}/></span></span>
    </button>
    <div className="ft-profile-portrait">
      <button className="ft-profile-avatar" onClick={onPhoto} aria-label="Open profile photos">{node.img?<img src={displayPhoto(node.img)} alt=""/>:<span className="ft-profile-initials">{(node.label||"?").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase()||"?"}</span>}</button>
      <svg viewBox="0 0 130 130" className="ft-profile-ring" aria-hidden="true">
        <circle cx="65" cy="65" r="55" fill="none" stroke="var(--pp-accent)" strokeWidth="1.5" opacity=".7"/>
        {ring&&ring.arc>0&&<circle cx="65" cy="65" r="55" fill="none" stroke="var(--pp-accent)" strokeWidth="8" pathLength="1" strokeDasharray={ring.arc+" "+(1-ring.arc)} transform={"rotate("+(-90+ring.start*360)+" 65 65)"}/>}
      </svg>
      {marker&&<button className="ft-profile-age" style={marker} onClick={onBirthday} aria-label={node.birthday+", "+countdown} title={node.birthday+", "+countdown}>{ring.age??"•"}</button>}
      {level.tier==="partner"&&<span className="ft-profile-partner-hearts" role="img" aria-label="Partner">{[[27,12,13,-22],[52,7,18,5],[76,16,14,22]].map(([x,y,size,rotation],i)=><span key={i} className="ft-profile-relationship" style={{left:x+"%",top:y+"%",transform:"translate(-50%, -50%) rotate("+rotation+"deg)"}}><Heart size={size} fill="var(--pp-bg)" strokeWidth={2.5}/></span>)}</span>}
    </div>
    <div className="ft-profile-header-right">
      <div className="ft-profile-name-row"><input aria-label="Name" className="ft-profile-name" value={node.label==="New Friend"?"":node.label||""} placeholder="Name" onChange={e=>onName(e.target.value)}/>{!ring&&<button className="ft-profile-birthday-setup" aria-label="Set birthday" title="Set birthday" onClick={onBirthday}><Cake size={15}/></button>}</div>
      {node.contactName&&node.contactName!==node.label&&<small className="ft-profile-muted">{node.contactName}</small>}
      <button className={"ft-profile-calendar-preview"+(isPast?" is-past":"")} onClick={()=>setCalendar(true)}>
        <CalendarDays size={19}/><span>{preview.length?preview.map((e,i)=><span key={e.id||i} className="ft-profile-event-row"><b>{eventName(e)}</b><small>{eventDate(e)}</small></span>):<b className="ft-profile-plan-label">Plan an event</b>}{isPast&&<small>Last event</small>}</span><ChevronRight size={14}/>
      </button>
      
      <div className="ft-profile-header-foot">{ring&&<button className="ft-profile-birthday-text" title={node.birthday} onClick={onBirthday}>{countdown}</button>}</div>
    </div>
    {calendar&&createPortal(<div className="ft-profile-modal" style={tokens(palette)} onClick={e=>{if(e.target===e.currentTarget)setCalendar(false)}}><section className="ft-profile-sheet" role="dialog" aria-modal="true" aria-label={"Calendar for "+node.label}><header><b>{node.label} · Calendar</b><button onClick={()=>setCalendar(false)} aria-label="Close"><X size={20}/></button></header><button className="ft-profile-primary" onClick={()=>{setCalendar(false);onPlan()}}><Plus size={18}/> Plan an event</button>{[["Upcoming",upcoming],["Past events",past]].map(([label,list])=><div key={label}><h3>{label}</h3>{list.length?list.map((e,i)=><div className="ft-profile-calendar-row" key={e.id||i}><b>{eventName(e)}</b><span>{eventDate(e)}</span></div>):<p className="ft-profile-muted">No events</p>}</div>)}</section></div>,document.body)}
  </div>;
}
// The profile only displays four small derivatives; repair missing previews sequentially.
export function ProfileGalleryStrip({node,palette,onOpen,revision}){
  const [items,setItems]=useState([]),[loading,setLoading]=useState(true);
  const profilePhotos=useRef(node.photos);
  profilePhotos.current=node.photos;
  useEffect(()=>{
    let cancelled=false;
    setItems([]);setLoading(true);
    const timer=setTimeout(()=>{cancelled=true;setLoading(false);},35000);
    const fallback=async()=>{
      const photos=(Array.isArray(profilePhotos.current)?profilePhotos.current:[]).slice(0,PROFILE_PREVIEW_LIMIT);
      const previews=photos.map((p,i)=>{
        const src=displayPhoto(p?.cropped||p?.orig);
        return {key:"profile-"+i,displayThumbnail:typeof src==="string"&&src.startsWith("data:image/")&&src.length<=350000?src:null};
      });
      if(cancelled)return;
      setItems([...previews]);
      for(let i=0;i<previews.length&&!cancelled;i++){
        if(previews[i].displayThumbnail)continue;
        const src=photos[i]?.cropped||photos[i]?.orig;
        const thumb=await createThumbnail(src);
        if(!cancelled&&thumb&&thumb.length<=350000){
          previews[i]={...previews[i],displayThumbnail:thumb};
          setItems([...previews]);
        }
      }
    };
    loadProfileGalleryPreview(node.id,{cancelled:()=>cancelled,onUpdate:records=>{if(!cancelled)setItems(records)}}).then(async records=>{
      if(!cancelled&&!records.length)await fallback();
    }).catch(()=>{if(!cancelled)return fallback()}).finally(()=>{
      clearTimeout(timer);
      if(!cancelled)setLoading(false);
    });
    return()=>{cancelled=true;clearTimeout(timer);};
  },[node.id,revision,node.photos?.length,node.img]);
  const pics=items;
  return <section className="ft-profile-photos" style={tokens(palette)}><button className="ft-profile-section-heading" onClick={onOpen}><span><Camera size={16}/> Photos</span><ChevronRight size={16}/></button><div className="ft-profile-photo-strip">{pics.map(p=><button type="button" key={p.key} className="ft-profile-thumb" onClick={onOpen} aria-label="Open gallery photo">{p.displayThumbnail?<PreviewThumbnail src={p.displayThumbnail}/>:loading?<span className="ft-profile-thumb-pending" aria-label="Preparing photo preview"/>:<Camera size={18}/>}</button>)}{pics.length<PROFILE_PREVIEW_LIMIT&&<button type="button" className="ft-profile-thumb ft-profile-photo-add" onClick={onOpen} aria-label="Open gallery"><Plus size={20}/>{!pics.length&&<small>{loading?"Loading…":"Photos"}</small>}</button>}</div></section>;
}
function PreviewThumbnail({src}){
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[src]);
  return failed?<Camera size={18}/>:<img src={src} alt="" loading="lazy" decoding="async" onError={()=>setFailed(true)} style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}}/>;
}
export function ProfileDetails({node,palette,onUpdate,onBirthday,availabilityAppearance,onAvailabilityAppearance}){
  const [editing,setEditing]=useState(false);
  useEffect(()=>setEditing(false),[node.id]);
  const fields=[["Interests and preferences",[["Likes","likes"],["Dislikes","dislikes"],["Hobbies","hobbies"],["Activities to do together","socialActivityPreferences"],["Shared intentions / things to try","sharedIntentions"]]],["Personal information",[["Occupation","occupation"]]],["Things to remember",[["Notes","notes"]]]];
  const has=(key)=>typeof node[key]==="string"&&node[key].trim();
  return <><section className="ft-profile-details" style={tokens(palette)}><header className="ft-profile-section-heading"><b>Information</b><button onClick={()=>setEditing(v=>!v)}>{editing?"Done":"Edit"}</button></header>
  {fields.map(([heading,rows])=>{const shown=rows.filter(([,key])=>editing||has(key));const special=heading==="Personal information"&&(node.birthday||editing)||heading==="Interests and preferences"&&node.tags?.length;if(!shown.length&&!special)return null;return <div className="ft-profile-info-group" key={heading}><h3>{heading}</h3>{shown.map(([label,key])=><label key={key} className="ft-profile-info-row"><small>{label}</small>{editing?<textarea rows={key==="notes"?3:1} value={typeof node[key]==="string"?node[key]:""} onChange={e=>onUpdate(key,e.target.value)}/>:<span>{node[key]}</span>}</label>)}{heading==="Personal information"&&(node.birthday||editing)&&<button className="ft-profile-link" onClick={onBirthday}>{node.birthday||"Set birthday"}</button>}{heading==="Interests and preferences"&&!!node.tags?.length&&<div className="ft-profile-tags">{node.tags.map(t=><span key={t}>{t}</span>)}</div>}</div>})}
  </section><div style={tokens(palette)}><ProfileAvailability key={node.id} node={node} onUpdate={onUpdate} theme={tokens(palette)} appearance={availabilityAppearance} onAppearance={onAvailabilityAppearance}/></div><RelationshipCheckins key={node.id} personId={String(node.id)} interactionLog={node.interactionLog||[]}/><PrivateGallery key={node.id} node={node} palette={palette}/></>;
}
export function ProfileActivityRibbon({node,palette,onClose,onLog}){
  const [choice,setChoice]=useState(null),[date,setDate]=useState(()=>localDateTime());
  const [error,setError]=useState("");
  useEffect(()=>{setChoice(null);setError("");setDate(localDateTime())},[node.id]);
  return createPortal(<><div className="ft-profile-ribbon-backdrop" onClick={onClose}/><section className="ft-profile-ribbon" style={tokens(palette)} aria-label={"Log activity for "+node.label}><header><b>{choice?"Log "+choice[1]:"Log with "+node.label}</b><button aria-label="Close" onClick={onClose}><X size={18}/></button></header>{!choice?<div className="ft-profile-ribbon-icons">{PROFILE_ACTIVITIES.map((a,i)=>{const Icon=Icons[i];return <button key={a[0]} onClick={()=>{setChoice(a);setDate(localDateTime())}}><Icon size={23}/><small>{a[1]}</small></button>})}</div>:<form onSubmit={e=>{e.preventDefault();const dt=new Date(date);if(!date||!Number.isFinite(+dt)||+dt>Date.now()){setError("Choose a current or past date and time.");return}onLog(choice[2],choice[0],dt,node.id);onClose()}}><label>Date and time<input type="datetime-local" required value={date} max={localDateTime()} onChange={e=>setDate(e.target.value)}/></label>{error&&<p role="alert">{error}</p>}<div className="ft-profile-ribbon-actions"><button type="button" onClick={()=>setChoice(null)}>Back</button><button type="submit" className="ft-profile-primary">Log activity</button></div></form>}</section></>,document.body);
}
