import React,{useState} from "react";
import {Plus,ChevronUp,X} from "lucide-react";
import {createPortal} from "react-dom";
import {displayPhoto} from "../services/photoThumbnails.js";
import {eventAttendeeIds} from "./dailyInlineAttendees.js";
function Face({person}){return <span className="ft-inline-face" aria-hidden="true">{person.img?<img src={displayPhoto(person.img)} alt=""/>:(person.label||"?").slice(0,1)}</span>}
const stop=e=>e.stopPropagation();
export function InlineAttendees({event,people,expanded=false,onToggle,onPerson,onAdd}){
 const ids=eventAttendeeIds(event,people),faces=ids.map(id=>people.find(p=>p.id===id)).filter(Boolean);
 if(!faces.length)return null;
 return <div className={"ft-inline-attendees"+(expanded?" expanded":"")} data-activity onPointerDown={stop} onPointerUp={stop} onKeyDown={stop} onClick={stop}>
 {!expanded?<button type="button" className="ft-inline-attendee-bubbles" aria-label={"Show people in "+event.title} title={faces.map(p=>p.label).join(", ")} aria-expanded={false} onClick={onToggle}>{faces.slice(0,2).map(p=><Face key={p.id} person={p}/>)}{faces.length>2&&<span className="ft-inline-face ft-inline-face-count">+{faces.length-2}</span>}</button>:<><div className="ft-inline-attendee-scroll" role="group" aria-label={"People in "+event.title}>{faces.map(p=><button key={p.id} type="button" className="ft-inline-person" aria-label={"Open "+p.label} onClick={()=>onPerson?.(p.id)}><Face person={p}/><small>{p.label||"Person"}</small></button>)}{onAdd&&<button type="button" className="ft-inline-person ft-inline-add-person" aria-label={"Edit people in "+event.title} onClick={onAdd}><span className="ft-inline-face"><Plus size={17}/></span><small>Add</small></button>}</div><button type="button" className="ft-inline-attendee-collapse" aria-expanded={true} aria-label={"Hide people in "+event.title} onClick={onToggle}><ChevronUp size={14}/></button></>}
 </div>;
}
export function ActivityPeoplePicker({event,people,palette,onSave,onClose}){
 const candidates=people.filter(p=>p?.id&&p.id!=="me"&&(p.type==="friend"||!p.type));
 const [ids,setIds]=useState(()=>[...new Set(event.peopleIds||event.nodeIds||[])]),[search,setSearch]=useState("");
 return createPortal(<div className="ft-daily-actions-overlay" onClick={onClose}><section className="ft-daily-actions ft-inline-people-picker" role="dialog" aria-modal="true" aria-label="Edit activity people" style={{background:palette.surface,color:palette.text,border:"1px solid "+palette.grid,borderRadius:14,padding:12}} onClick={stop}><header className="ft-daily-actions-head"><strong>People · {event.title}</strong><button type="button" aria-label="Close people picker" onClick={onClose}><X size={17}/></button></header><input aria-label="Search people" placeholder="Search people" value={search} onChange={e=>setSearch(e.target.value)}/><div className="ft-inline-picker-list">{candidates.filter(p=>(p.label||"").toLowerCase().includes(search.toLowerCase())).map(p=><label key={p.id}><Face person={p}/><span>{p.label}</span><input type="checkbox" checked={ids.includes(p.id)} onChange={e=>setIds(old=>e.target.checked?[...old,p.id]:old.filter(id=>id!==p.id))}/></label>)}</div><button type="button" onClick={()=>onSave(ids)}>Save people</button></section></div>,document.body);
}
