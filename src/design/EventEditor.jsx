import React,{useState} from "react";
import {createPortal} from "react-dom";
import {onColour,resolvePalette} from "./appearance.js";
import {eventPeople,eventError,eventColourChoices,eventGroupIndex,eventGroupSections,groupRing} from "./eventEditor.js";
import {X,Search,Check,CalendarDays,Clock,MapPin,Users} from "lucide-react";
import "./EventEditor.css";
export default function EventEditor({draft,setDraft,nodes,links,resolveHubColor,palette,darkMode,colors,onEvent,onClose}){
  const [query,setQuery]=useState(""),[sort,setSort]=useState("name"),[expanded,setExpanded]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState("");
  const p=palette||resolvePalette(null,darkMode);
  const people=eventPeople(nodes),selected=Array.isArray(draft.peopleIds)?draft.peopleIds:[];
  const found=people.filter(person=>person.label.toLowerCase().includes(query.trim().toLowerCase()));
  const index=React.useMemo(()=>eventGroupIndex(nodes,links,resolveHubColor),[nodes,links,resolveHubColor]);
  const sections=sort==="group"?eventGroupSections(found,index):[{id:"all",people:found}];
  const patch=values=>{setDraft(prev=>({...prev,...values}));setError("");};
  const toggle=id=>patch({peopleIds:selected.includes(id)?selected.filter(x=>x!==id):[...selected,id]});
  const date=new Date(draft.date+"T12:00:00");
  const submit=async e=>{e.preventDefault();if(saving)return;const issue=eventError(draft);if(issue){setError(issue);return;}setSaving(true);try{await onEvent({...draft,title:draft.title.trim(),id:"evt_"+Date.now()});onClose();}catch(e){setError(e?.message||"Could not save event");setSaving(false);}};
  return createPortal(<div className="ft-event-overlay" style={{"--ee-bg":p.background,"--ee-panel":p.frame,"--ee-field":p.surface,"--ee-border":p.grid,"--ee-text":p.text,"--ee-muted":p.muted,"--ee-accent":p.accent,"--ee-on-accent":onColour(p.accent),colorScheme:darkMode?"dark":"light"}} onClick={e=>{if(e.target===e.currentTarget&&!saving)onClose();}}>
    <form className="ft-event-sheet" role="dialog" aria-modal="true" aria-labelledby="ft-event-title" onSubmit={submit}>
      <header className="ft-event-head"><div><h2 id="ft-event-title">New event</h2><div className="ft-event-date"><CalendarDays size={15}/>{Number.isNaN(date.getTime())?draft.date:date.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"})}</div></div><button type="button" className="ft-event-icon" aria-label="Close event editor" disabled={saving} onClick={onClose}><X size={22}/></button></header>
      <div className="ft-event-content">
        <label className="ft-event-label">Title<input required value={draft.title} onChange={e=>patch({title:e.target.value})} placeholder="What are you planning?"/></label>
        <div className="ft-event-times"><label className="ft-event-label"><span><Clock size={14}/> Start</span><input required type="time" step="60" value={draft.startTime} onChange={e=>patch({startTime:e.target.value})}/></label><label className="ft-event-label">End<input required type="time" step="60" value={draft.endTime} onChange={e=>patch({endTime:e.target.value})}/></label></div>
        <label className="ft-event-label"><span><MapPin size={14}/> Location</span><input value={draft.location} onChange={e=>patch({location:e.target.value})} placeholder="Add a location (optional)"/></label>
        <label className="ft-event-label">Notes<textarea rows={3} value={draft.notes} onChange={e=>patch({notes:e.target.value})} placeholder="Anything to remember?"/></label>
        <section className="ft-event-section"><div className="ft-event-label">Event colour</div><div className="ft-event-colours">{eventColourChoices(palette,colors).map(c=><button type="button" key={c} aria-label={"Colour "+c} aria-pressed={draft.color===c} onClick={()=>patch({color:c})} style={{"--swatch":c,color:onColour(c)}}>{draft.color===c&&<Check size={18}/>}</button>)}</div></section>
        <section className="ft-event-section">
          <button className="ft-event-people-toggle" type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}><span><Users size={17}/> People <small>{selected.length?selected.length+" selected":"Optional"}</small></span><span>{expanded?"−":"+"}</span></button>
          {selected.length>0&&<div className="ft-event-chips">{selected.map(id=>{const person=people.find(x=>x.id===id);return <button key={id} type="button" onClick={()=>toggle(id)} aria-label={"Remove "+(person?.label||"person")}>{person?.label||"Unknown person"} <X size={12}/></button>})}</div>}
          {expanded&&<>
            <div className="ft-event-sort" role="group" aria-label="Sort people">
              <button type="button" aria-pressed={sort==="name"} onClick={()=>setSort("name")}>A–Z</button>
              <button type="button" aria-pressed={sort==="group"} onClick={()=>setSort("group")}>By group</button>
            </div>
            <label className="ft-event-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search people" aria-label="Search people"/></label>
            <div className="ft-event-people">{sections.map(section=><React.Fragment key={section.id}>
              {sort==="group"&&<div className="ft-event-group-heading" style={{"--group-colour":section.color||p.muted}}>
                <span className="ft-event-group-avatar">{section.img?<img src={section.img} alt="" loading="lazy"/>:<Users size={15}/>}</span><span>{section.label}</span><small>{section.people.length}</small>
              </div>}
              {section.people.map(person=>{
                const memberships=index.memberships.get(person.id)||[];
                const ring=groupRing(memberships.map(g=>g.color),p.grid);
                return <button type="button" key={person.id} aria-pressed={selected.includes(person.id)} onClick={()=>toggle(person.id)}>
                  <span className="ft-event-avatar-ring" style={{background:ring}} title={memberships.map(g=>g.label).join(", ")||"No group"}><span className="ft-event-avatar">{person.img?<img src={person.img} alt="" loading="lazy"/>:person.label[0]}</span></span>
                  <span className="ft-event-person-name">{person.label}</span><span className="ft-event-check">{selected.includes(person.id)&&<Check size={14}/>}</span>
                </button>;
              })}
            </React.Fragment>)}{!found.length&&<p>No matching people.</p>}</div>
          </>}
        </section>
        {error&&<p role="alert" className="ft-event-error">{error}</p>}
      </div>
      <footer className="ft-event-footer"><button type="button" disabled={saving} onClick={onClose}>Cancel</button><button type="submit" disabled={saving}>{saving?"Saving…":"Save event"}</button></footer>
    </form>
  </div>,document.body);
}
