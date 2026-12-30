import React,{useState,useRef} from "react";
import {monthlyEventTitle,readShortTitles,rememberShortTitle,SHORT_TITLE_EVENT} from "./eventShortTitles.js";
import {readTemplates,saveTemplates,makeTemplate,applyTemplate,shiftEventStart,templateLabel} from "./eventTemplates.js";
import {createPortal} from "react-dom";
import {onColour,resolvePalette,designVariables,categoryColour} from "./appearance.js";
import {eventPeople,eventError,eventColourChoices,eventGroupIndex,eventGroupSections,groupRing} from "./eventEditor.js";
import {X,Search,Check,CalendarDays,Clock,MapPin,Users,UserRound,Plus,ChevronDown,Repeat,NotebookPen,ExternalLink,Link as LinkIcon} from "lucide-react";
import {Capacitor} from "@capacitor/core";
import {AppLauncher} from "@capacitor/app-launcher";
import {Browser} from "@capacitor/browser";
import {activityKind,activityError,activityTaskDetails,activityRoutine} from "./activityComposer.js";
import {readRoutines,saveRoutines,TEMPLATE_EVENT} from "./taskRoutines.js";
import {lifeSections,associatedSections} from "./lifeSections.js";
import {LIFE_HEX,hexDots,toggleActivitySection,editorTitle,mapsSearchUrl} from "./activityEditorDetails.js";
import {dailyActivityDraftError} from "./dailyActivityModel.js";
import "./EventEditor.css";
function FilledDateArrow({reverse=false}){return <svg width="26" height="26" viewBox="0 0 44 44" aria-hidden="true" style={{transform:reverse?"rotate(180deg)":undefined}}><path d="M10 18 H26" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round"/><path d="M25 11 Q23.7 10.2 23.7 12 V24 Q23.7 25.8 25 25 L33 19.4 Q34.6 18 33 16.6 Z" fill="currentColor"/></svg>}
function LifeHex({ids,palette:p}){return <svg width="32" height="32" viewBox="0 0 36 36" aria-hidden="true">{hexDots.map(({x,y},i)=><circle key={i} cx={x} cy={y} r="3.7" fill={ids.length?categoryColour(p,LIFE_HEX[i]):"currentColor"}/>)}</svg>}
export default function EventEditor({draft,setDraft,nodes,links,resolveHubColor,palette,darkMode,colors,onEvent,onTask,onClose,editing=false,editDetails,onRemove}){
  const [query,setQuery]=useState(""),[sort,setSort]=useState("name"),[expanded,setExpanded]=useState(false),[detail,setDetail]=useState(""),[locationMenu,setLocationMenu]=useState(false),[locationMessage,setLocationMessage]=useState(""),[saving,setSaving]=useState(false),[error,setError]=useState("");
  const p=palette||resolvePalette(null,darkMode);
  const universal=!editing&&typeof onTask==="function";
  const [extended,setExtended]=useState(()=>!!draft.endDate&&draft.endDate!==draft.date),[endpoint,setEndpoint]=useState("end"),[repeat,setRepeat]=useState("none"),[weekdays,setWeekdays]=useState([1,3,5]),[count,setCount]=useState(3);
  const kind=universal?activityKind(draft,repeat,endpoint):"event";
  const [learnTitle,setLearnTitle]=useState(true);const [shortTitlePreferences]=useState(()=>readShortTitles(localStorage));
  const original=useRef({...draft,peopleIds:[...(draft.peopleIds||[])]});
  const [initial]=useState(()=>{try{return {templates:readTemplates(localStorage),error:""}}catch(e){return {templates:[],error:"Saved templates could not be read. They have not been overwritten."}}});
  const [templates,setTemplates]=useState(initial.templates),[templateId,setTemplateId]=useState(""),[templateError,setTemplateError]=useState(initial.error),[templateMessage,setTemplateMessage]=useState(""),[newTemplate,setNewTemplate]=useState(false),[removePending,setRemovePending]=useState(false);
  const activeTemplate=templates.find(t=>t.id===templateId);
  const persistTemplates=next=>{if(initial.error){setTemplateError(initial.error);return false}try{saveTemplates(localStorage,next);setTemplates(next);setTemplateError("");return true}catch(e){setTemplateError("Could not save templates on this device. Your previous templates are unchanged.");return false}};
  const chooseTemplate=id=>{setTemplateMessage("");setRemovePending(false);setError("");if(id==="__new"){setTemplateId("");setNewTemplate(true);return;}setNewTemplate(false);setTemplateId(id);const t=templates.find(x=>x.id===id);if(t){setEndpoint("end");setDraft(prev=>applyTemplate(prev,t));}else{setDraft(prev=>({...original.current,date:prev.date,peopleIds:[...original.current.peopleIds]}));}};
  const saveTemplate=update=>{try{const id=update&&activeTemplate?activeTemplate.id:"template_"+(globalThis.crypto?.randomUUID?.()||Date.now()+"_"+Math.random().toString(36).slice(2));const t={...makeTemplate(draft,id),kind:update&&activeTemplate?.kind?activeTemplate.kind:"event"};const next=update?templates.map(x=>x.id===id?t:x):[...templates,t];if(persistTemplates(next)){setTemplateId(id);setNewTemplate(false);setRemovePending(false);setTemplateMessage(update?"Template updated. Existing events are unchanged.":"Template saved for future events.");}}catch(e){setTemplateError(e.message||"Could not save template.");}};
  const removeTemplate=()=>{if(activeTemplate&&persistTemplates(templates.filter(t=>t.id!==activeTemplate.id))){setTemplateId("");setRemovePending(false);setTemplateMessage("Template removed. Existing events are unchanged.");}};

  const people=eventPeople(nodes),selected=Array.isArray(draft.peopleIds)?draft.peopleIds:[];
  const areaIds=associatedSections(draft);
  const toggleDetail=id=>{setDetail(v=>v===id?"":id);setLocationMenu(false);};
  const launchLocation=async target=>{const address=String(draft.location||"").trim();if(!address)return;setLocationMessage("");setLocationMenu(false);try{if(target==="grab"){if(!navigator.clipboard?.writeText)throw Error("Copy the address manually before opening Grab.");await navigator.clipboard.writeText(address);if(Capacitor.getPlatform()==="android"){const result=await AppLauncher.openUrl({url:"com.grabtaxi.passenger"});if(result.completed)return;}setLocationMessage("Address copied. Open Grab and paste it into the destination field.");return;}if(Capacitor.isNativePlatform())await Browser.open({url:mapsSearchUrl(address)});else window.open(mapsSearchUrl(address),"_blank","noopener,noreferrer");}catch(e){setLocationMessage(e.message||"Could not open the destination.");}};
  const found=people.filter(person=>person.label.toLowerCase().includes(query.trim().toLowerCase()));
  const index=React.useMemo(()=>eventGroupIndex(nodes,links,resolveHubColor),[nodes,links,resolveHubColor]);
  const sections=sort==="group"?eventGroupSections(found,index):[{id:"all",people:found}];
  const patch=values=>{setDraft(prev=>({...prev,...values}));setError("");};
  const toggle=id=>patch({peopleIds:selected.includes(id)?selected.filter(x=>x!==id):[...selected,id]});
  const submit=async e=>{e.preventDefault();if(saving)return;const issue=editing?dailyActivityDraftError(draft):universal?activityError(draft,repeat,endpoint,weekdays,count):eventError(draft);if(issue){setError(issue);return;}setSaving(true);try{if(universal&&kind==="routine"){const id=globalThis.crypto?.randomUUID?.()||"routine_"+Date.now();const all=readRoutines(localStorage);saveRoutines(localStorage,[...all,activityRoutine(draft,repeat,weekdays,count,id)]);window.dispatchEvent(new Event(TEMPLATE_EVENT));}else if(universal&&kind==="task"){await onTask(activityTaskDetails(draft,endpoint));}else await onEvent({...draft,title:draft.title.trim(),shortTitle:(draft.shortTitle||"").trim(),id:editing?original.current.id:"evt_"+Date.now()});if(learnTitle&&draft.shortTitle?.trim()){try{rememberShortTitle(localStorage,draft.title,draft.shortTitle);window.dispatchEvent(new Event(SHORT_TITLE_EVENT))}catch{}}onClose();}catch(e){setError(e?.message||"Could not save event");setSaving(false);}};
  return createPortal(<div className="ft-event-overlay" style={{...designVariables(p),"--ee-bg":p.background,"--ee-panel":p.frame,"--ee-field":p.surface,"--ee-border":p.grid,"--ee-text":p.text,"--ee-muted":p.muted,"--ee-accent":p.accent,"--ee-on-accent":onColour(p.accent),colorScheme:darkMode?"dark":"light"}} onClick={e=>{if(e.target===e.currentTarget&&!saving)onClose();}}>
    <form className="ft-event-sheet" role="dialog" aria-modal="true" aria-labelledby="ft-event-title" onSubmit={submit}>
      <header className="ft-event-head ft-compose-head"><button type="button" className="ft-event-icon" aria-label="Close activity editor" disabled={saving} onClick={onClose}><X size={22}/></button><h2 id="ft-event-title">{editorTitle(kind,editing,draft,endpoint)}</h2><button className="ft-event-icon ft-compose-confirm" type="submit" disabled={saving} aria-label={saving?"Saving":editing?"Save activity":"Confirm activity"}><Check size={24}/></button></header>
      <div className="ft-event-content">
        <div className="ft-compose-card ft-compose-identity"><input className="ft-compose-name" aria-label="Activity name" required value={draft.title} onChange={e=>patch({title:e.target.value})} placeholder="Activity name"/>
</div>
        <div className="ft-compose-card">
          <div className={"ft-compose-dates"+(extended?" is-extended":"")}>
            <label className="ft-event-label"><span><CalendarDays size={15}/> {extended?"Start date":"Date"}</span><input aria-label="Start date" type="date" required value={draft.date} onChange={e=>patch({date:e.target.value,endDate:extended&&draft.endDate>=e.target.value?draft.endDate:e.target.value})}/></label>
            {extended?<><button type="button" className="ft-compose-arrow" aria-label="Use single date" onClick={()=>{setExtended(false);patch({endDate:draft.date})}}><FilledDateArrow reverse/></button><label className="ft-event-label">{endpoint==="deadline"?"Deadline date":"End date"}<input type="date" required min={draft.date} value={draft.endDate||draft.date} onChange={e=>patch({endDate:e.target.value})}/></label></>:<button type="button" className="ft-compose-arrow" aria-label="Extend to another day" onClick={()=>{setExtended(true);patch({endDate:draft.date})}}><FilledDateArrow/></button>}
          </div>
          <div className="ft-event-times">
            <label className="ft-event-label"><span><Clock size={14}/> Start</span><input aria-label="Start time" data-unused={!draft.startTime} required={!universal&&(!editing||!!draft.startTime||!!draft.endTime)} type="time" step="60" value={draft.startTime||""} onChange={e=>{if(activeTemplate&&e.target.value&&endpoint==="end"){const value=e.target.value;setDraft(prev=>shiftEventStart(prev,value));setError("");}else patch({startTime:e.target.value});}}/></label>
            <div className="ft-event-label">{universal?<label className="ft-compose-endpoint"><select aria-label="Endpoint type" value={endpoint} onChange={e=>{setEndpoint(e.target.value);if(e.target.value==="none"){setExtended(false);patch({endTime:"",endDate:draft.date})}}}><option value="end">End</option><option value="deadline">Deadline</option><option value="none">None</option></select><ChevronDown size={14}/></label>:<span>End</span>}<input aria-label={endpoint==="deadline"?"Deadline time":"End time"} data-unused={!draft.endTime||endpoint==="none"} disabled={endpoint==="none"} required={!universal&&(!editing||!!draft.startTime||!!draft.endTime)} type="time" step="60" value={draft.endTime||""} onChange={e=>patch({endTime:e.target.value})}/></div>
          </div>
        </div>
        <div className="ft-compose-tools" role="group" aria-label="Activity details">
          {[[ "life","Life categories",areaIds.length>0,<LifeHex ids={areaIds} palette={p}/>],["people","People",selected.length>0,<UserRound size={24}/>],...(universal?[["repeat","Repeat",repeat!=="none",<Repeat size={24}/>]]:[]),["location","Location",!!draft.location?.trim(),<MapPin size={24}/>],["notes","Notes",!!draft.notes?.trim(),<NotebookPen size={24}/>]].map(([id,label,filled,icon])=><button key={id} type="button" className="ft-compose-tool" aria-label={label} title={label} aria-expanded={detail===id} data-filled={filled} onClick={()=>toggleDetail(id)}>{icon}</button>)}
        </div>
        {detail==="life"&&<section className="ft-compose-detail-bar" aria-label="Life categories"><div className="ft-compose-pills">{lifeSections.filter(([id])=>areaIds.includes(id)).map(([id,label])=><button type="button" key={id} className="ft-compose-pill" style={{"--area-colour":categoryColour(p,id),color:onColour(categoryColour(p,id))}} aria-label={"Remove "+label} onClick={()=>patch(toggleActivitySection(draft,id))}>{label}<X size={13}/></button>)}</div><div className="ft-compose-category-options">{lifeSections.filter(([id])=>!areaIds.includes(id)).map(([id,label])=><button type="button" key={id} onClick={()=>patch(toggleActivitySection(draft,id))}><i style={{background:categoryColour(p,id)}}/>{label}</button>)}</div></section>}
        {detail==="repeat"&&universal&&<section className="ft-compose-detail-bar" aria-label="Repeat settings"><div className="ft-compose-row"><span><Repeat size={16}/> Repeat</span><select aria-label="Repeat" value={repeat} onChange={e=>setRepeat(e.target.value)}><option value="none">Never</option><option value="fixed">Fixed weekdays</option><option value="weekly">Times per week</option><option value="interval">Days after completion</option></select></div>{repeat==="fixed"?<div className="ft-compose-weekdays">{[[1,"M"],[2,"T"],[3,"W"],[4,"T"],[5,"F"],[6,"S"],[0,"S"]].map(([n,label])=><button key={n} type="button" aria-label={["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][n]} aria-pressed={weekdays.includes(n)} onClick={()=>setWeekdays(v=>v.includes(n)?v.filter(x=>x!==n):[...v,n])}>{label}</button>)}</div>:repeat!=="none"&&<label className="ft-event-label">{repeat==="weekly"?"Times per week":"Days between completions"}<input type="number" min="1" max={repeat==="weekly"?30:365} value={count} onChange={e=>setCount(e.target.value)}/></label>}</section>}
        {detail==="location"&&<section className="ft-compose-detail-bar" aria-label="Location details"><div className="ft-compose-location"><input aria-label="Address or location" value={draft.location||""} onChange={e=>patch({location:e.target.value})} placeholder="Address or location"/><button type="button" className="ft-compose-tool" data-filled={!!draft.location?.trim()} disabled={!draft.location?.trim()} aria-label="Open location with" aria-expanded={locationMenu} onClick={()=>setLocationMenu(v=>!v)}><LinkIcon size={22}/></button></div>{locationMenu&&<div className="ft-compose-location-choices"><button type="button" onClick={()=>launchLocation("maps")}><ExternalLink size={16}/> Google Maps</button><button type="button" onClick={()=>launchLocation("grab")}><ExternalLink size={16}/> Grab · copy address</button></div>}{locationMessage&&<small role="status">{locationMessage}</small>}</section>}
        {detail==="people"&&<section className="ft-event-section ft-compose-detail-bar" aria-label="People details">
          <div className="ft-compose-avatars">{selected.map(id=>{const person=people.find(x=>x.id===id);return <button key={id} type="button" className="ft-event-avatar" title={person?.label||"Unknown person"} aria-label={"Edit people: "+(person?.label||"Unknown person")} onClick={()=>setExpanded(true)}>{person?.img?<img src={person.img} alt=""/>:person?.label?.[0]||"?"}</button>})}<button type="button" className="ft-compose-add-person" aria-label="Add people or groups" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}><Plus size={22}/></button></div>
          {expanded&&<>
            <div className="ft-event-sort" role="group" aria-label="Sort people">
              <button type="button" aria-pressed={sort==="name"} onClick={()=>setSort("name")}>A–Z</button>
              <button type="button" aria-pressed={sort==="group"} onClick={()=>setSort("group")}>By group</button>
            </div>
            <label className="ft-event-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search people" aria-label="Search people"/></label>
            <div className="ft-event-people">{sections.map(section=><React.Fragment key={section.id}>
              {sort==="group"&&<div className="ft-event-group-heading" style={{"--group-colour":section.color||p.muted}}>
                <span className="ft-event-group-avatar">{section.img?<img src={section.img} alt="" loading="lazy"/>:<Users size={15}/>}</span><span>{section.label}</span>{section.id!=="ungrouped"&&<button type="button" aria-label={"Select group "+section.label} onClick={()=>{const ids=section.people.map(p=>p.id);patch({peopleIds:ids.every(id=>selected.includes(id))?selected.filter(id=>!ids.includes(id)):[...new Set([...selected,...ids])]})}}>{section.people.every(p=>selected.includes(p.id))?"Remove all":"Add all"}</button>}<small>{section.people.length}</small>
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
        </section>}
        {detail==="notes"&&<section className="ft-compose-detail-bar" aria-label="Notes details"><textarea className="ft-compose-notes" rows={3} aria-label="Notes" value={draft.notes||""} onChange={e=>patch({notes:e.target.value})} placeholder="Write notes here..."/></section>}
        <details className="ft-compose-advanced"><summary>Additional settings</summary>        <section className="ft-event-template">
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
        <label className="ft-event-label">Monthly short title (optional)<input maxLength={80} value={draft.shortTitle||""} placeholder={draft.title?.trim()?monthlyEventTitle({...draft,shortTitle:""},shortTitlePreferences):"Automatic"} onChange={e=>patch({shortTitle:e.target.value})}/><small>Only the monthly display is shortened; your original title stays unchanged.</small></label>
        {!!draft.shortTitle?.trim()&&<label className="ft-event-learn-title"><input type="checkbox" checked={learnTitle} onChange={e=>setLearnTitle(e.target.checked)}/> Remember for similar titles</label>}
        <section className="ft-event-section"><div className="ft-event-label">Event colour</div><div className="ft-event-colours">{eventColourChoices(palette,colors).map(c=><button type="button" key={c} aria-label={"Colour "+c} aria-pressed={draft.color===c} onClick={()=>patch({color:c})} style={{"--swatch":c,color:onColour(c)}}>{draft.color===c&&<Check size={18}/>}</button>)}</div></section>
</details>
        {editing&&editDetails}
        {editing&&onRemove&&<button type="button" className="ft-compose-remove" disabled={saving} onClick={onRemove}>Remove activity</button>}
        {error&&<p role="alert" className="ft-event-error">{error}</p>}
      </div>

    </form>
  </div>,document.body);
}
