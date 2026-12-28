import React,{useState,useRef} from "react";
import {monthlyEventTitle,readShortTitles,rememberShortTitle,SHORT_TITLE_EVENT} from "./eventShortTitles.js";
import {readTemplates,saveTemplates,makeTemplate,applyTemplate,shiftEventStart,templateLabel} from "./eventTemplates.js";
import {createPortal} from "react-dom";
import {onColour,resolvePalette,designVariables} from "./appearance.js";
import {eventPeople,eventError,eventColourChoices,eventGroupIndex,eventGroupSections,groupRing} from "./eventEditor.js";
import {X,Search,Check,CalendarDays,Clock,MapPin,Users} from "lucide-react";
import LifeSectionField from "./LifeSectionField.jsx";
import "./EventEditor.css";
export default function EventEditor({draft,setDraft,nodes,links,resolveHubColor,palette,darkMode,colors,onEvent,onClose}){
  const [query,setQuery]=useState(""),[sort,setSort]=useState("name"),[expanded,setExpanded]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState("");
  const p=palette||resolvePalette(null,darkMode);
  const [learnTitle,setLearnTitle]=useState(true);const [shortTitlePreferences]=useState(()=>readShortTitles(localStorage));
  const original=useRef({...draft,peopleIds:[...(draft.peopleIds||[])]});
  const [initial]=useState(()=>{try{return {templates:readTemplates(localStorage),error:""}}catch(e){return {templates:[],error:"Saved templates could not be read. They have not been overwritten."}}});
  const [templates,setTemplates]=useState(initial.templates),[templateId,setTemplateId]=useState(""),[templateError,setTemplateError]=useState(initial.error),[templateMessage,setTemplateMessage]=useState(""),[newTemplate,setNewTemplate]=useState(false),[removePending,setRemovePending]=useState(false);
  const activeTemplate=templates.find(t=>t.id===templateId);
  const persistTemplates=next=>{if(initial.error){setTemplateError(initial.error);return false}try{saveTemplates(localStorage,next);setTemplates(next);setTemplateError("");return true}catch(e){setTemplateError("Could not save templates on this device. Your previous templates are unchanged.");return false}};
  const chooseTemplate=id=>{setTemplateMessage("");setRemovePending(false);setError("");if(id==="__new"){setTemplateId("");setNewTemplate(true);return;}setNewTemplate(false);setTemplateId(id);const t=templates.find(x=>x.id===id);if(t){setDraft(prev=>applyTemplate(prev,t));}else{setDraft(prev=>({...original.current,date:prev.date,peopleIds:[...original.current.peopleIds]}));}};
  const saveTemplate=update=>{try{const id=update&&activeTemplate?activeTemplate.id:"template_"+(globalThis.crypto?.randomUUID?.()||Date.now()+"_"+Math.random().toString(36).slice(2));const t={...makeTemplate(draft,id),kind:update&&activeTemplate?.kind?activeTemplate.kind:"event"};const next=update?templates.map(x=>x.id===id?t:x):[...templates,t];if(persistTemplates(next)){setTemplateId(id);setNewTemplate(false);setRemovePending(false);setTemplateMessage(update?"Template updated. Existing events are unchanged.":"Template saved for future events.");}}catch(e){setTemplateError(e.message||"Could not save template.");}};
  const removeTemplate=()=>{if(activeTemplate&&persistTemplates(templates.filter(t=>t.id!==activeTemplate.id))){setTemplateId("");setRemovePending(false);setTemplateMessage("Template removed. Existing events are unchanged.");}};

  const people=eventPeople(nodes),selected=Array.isArray(draft.peopleIds)?draft.peopleIds:[];
  const found=people.filter(person=>person.label.toLowerCase().includes(query.trim().toLowerCase()));
  const index=React.useMemo(()=>eventGroupIndex(nodes,links,resolveHubColor),[nodes,links,resolveHubColor]);
  const sections=sort==="group"?eventGroupSections(found,index):[{id:"all",people:found}];
  const patch=values=>{setDraft(prev=>({...prev,...values}));setError("");};
  const toggle=id=>patch({peopleIds:selected.includes(id)?selected.filter(x=>x!==id):[...selected,id]});
  const date=new Date(draft.date+"T12:00:00");
  const submit=async e=>{e.preventDefault();if(saving)return;const issue=eventError(draft);if(issue){setError(issue);return;}setSaving(true);try{await onEvent({...draft,title:draft.title.trim(),shortTitle:(draft.shortTitle||"").trim(),id:"evt_"+Date.now()});if(learnTitle&&draft.shortTitle?.trim()){try{rememberShortTitle(localStorage,draft.title,draft.shortTitle);window.dispatchEvent(new Event(SHORT_TITLE_EVENT))}catch{}}onClose();}catch(e){setError(e?.message||"Could not save event");setSaving(false);}};
  return createPortal(<div className="ft-event-overlay" style={{...designVariables(p),"--ee-bg":p.background,"--ee-panel":p.frame,"--ee-field":p.surface,"--ee-border":p.grid,"--ee-text":p.text,"--ee-muted":p.muted,"--ee-accent":p.accent,"--ee-on-accent":onColour(p.accent),colorScheme:darkMode?"dark":"light"}} onClick={e=>{if(e.target===e.currentTarget&&!saving)onClose();}}>
    <form className="ft-event-sheet" role="dialog" aria-modal="true" aria-labelledby="ft-event-title" onSubmit={submit}>
      <header className="ft-event-head"><div><h2 id="ft-event-title">New event</h2><div className="ft-event-date"><CalendarDays size={15}/>{Number.isNaN(date.getTime())?draft.date:date.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"})}</div></div><button type="button" className="ft-event-icon" aria-label="Close event editor" disabled={saving} onClick={onClose}><X size={22}/></button></header>
      <div className="ft-event-content">
        <section className="ft-event-template">
          <label className="ft-event-label">Activity template<select aria-label="Activity template" value={newTemplate?"__new":templateId} onChange={e=>chooseTemplate(e.target.value)} disabled={saving}>
            <option value="">One-off event</option>
            {templates.filter(t=>t.kind!=="task"&&!t.locationTriggered).sort((a,b)=>a.title.localeCompare(b.title,"en-GB")).map(t=><option key={t.id} value={t.id}>{templateLabel(t)}</option>)}
            <option value="__new">＋ Create a template</option>
          </select></label>
          <small>{newTemplate?"Enter your usual event details below, then save as a template. You can also save the event for this date.":activeTemplate?"Usual details filled in. Adjust this event freely; the template changes only if you update it.":"Save reusable details for an event, such as a meeting or appointment."}</small>
          {activeTemplate&&original.current.startTime!==activeTemplate.startTime&&<button className="ft-event-template-action" type="button" disabled={saving} onClick={()=>{setDraft(prev=>shiftEventStart(prev,original.current.startTime));setError("");}}>Use selected time · {original.current.startTime}</button>}
          <div className="ft-event-template-buttons">
            <button type="button" disabled={saving||!!initial.error} onClick={()=>saveTemplate(false)}>Save as {activeTemplate?"new ":""}template</button>
            {activeTemplate&&<><button type="button" disabled={saving} onClick={()=>saveTemplate(true)}>Update template</button><button type="button" disabled={saving} onClick={()=>setRemovePending(v=>!v)}>Remove template</button></>}
          </div>
          {removePending&&<div className="ft-event-template-buttons"><small>Remove this saved template? Past events will remain.</small><button type="button" onClick={removeTemplate}>Remove</button><button type="button" onClick={()=>setRemovePending(false)}>Keep</button></div>}
          {templateMessage&&<small role="status">{templateMessage}</small>}{templateError&&<p role="alert" className="ft-event-error">{templateError}</p>}
        </section>
        <LifeSectionField style={{display:"grid",gap:6,fontSize:13}} value={draft.dimensionId} onChange={v=>patch({dimensionId:v})}/>
        <label className="ft-event-label">Title<input required value={draft.title} onChange={e=>patch({title:e.target.value})} placeholder="What are you planning?"/></label>
        <label className="ft-event-label">Monthly short title (optional)<input maxLength={80} value={draft.shortTitle||""} placeholder={draft.title?.trim()?monthlyEventTitle({...draft,shortTitle:""},shortTitlePreferences):"Automatic"} onChange={e=>patch({shortTitle:e.target.value})}/><small>Only the monthly display is shortened; your original title stays unchanged.</small></label>
        {!!draft.shortTitle?.trim()&&<label className="ft-event-learn-title"><input type="checkbox" checked={learnTitle} onChange={e=>setLearnTitle(e.target.checked)}/> Remember for similar titles</label>}
        <div className="ft-event-times"><label className="ft-event-label">Start date<input type="date" required value={draft.date} onChange={e=>patch({date:e.target.value,endDate:draft.endDate&&draft.endDate>=e.target.value?draft.endDate:e.target.value})}/></label><label className="ft-event-label">End date<input type="date" required min={draft.date} value={draft.endDate||draft.date} onChange={e=>patch({endDate:e.target.value})}/></label></div><div className="ft-event-times"><label className="ft-event-label"><span><Clock size={14}/> Start</span><input required type="time" step="60" value={draft.startTime} onChange={e=>{if(activeTemplate){const value=e.target.value;setDraft(prev=>shiftEventStart(prev,value));setError("");}else patch({startTime:e.target.value});}}/></label><label className="ft-event-label">End<input required type="time" step="60" value={draft.endTime} onChange={e=>patch({endTime:e.target.value})}/></label></div>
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
