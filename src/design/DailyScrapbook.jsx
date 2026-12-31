import React,{useState} from "react";
import {BookOpen,MapPin,Route,Utensils,CalendarDays,PenLine,Plus} from "lucide-react";
import {linkedEntries,otherEntries} from "./linkedJournal.js";
import {groupScrapbookPhotos} from "./scrapbookCollections.js";
import {photoMinute} from "./calendarPhotoModel.js";
import {CalendarPhotoStack} from "./CalendarPhotoView.jsx";
import MemoryCollections from "./MemoryCollections.jsx";
import TripScrapbook from "./TripScrapbook.jsx";
import {designVariables} from "./appearance.js";
import "./WritingSurface.css";
import "./DailyScrapbook.css";
const icons={event:CalendarDays,place:MapPin,journey:Route,food:Utensils};
const clock=m=>m==null?"":String(Math.floor(m/60)).padStart(2,"0")+":"+String(Math.floor(m%60)).padStart(2,"0");
function Memory({entry,onEdit}){return <button type="button" className="ft-scrap-memory" onClick={()=>onEdit(entry.id)}><small>{entry.private?"Protected journal entry":entry.kind||"Memory"}{!entry.private&&entry.rating?" · "+"★".repeat(entry.rating):""}</small>{!entry.private&&<span className="ft-writing-preview">{entry.text}</span>}</button>}
export default function DailyScrapbook({day,subjects,entries,onNew,onEdit,onOpenSubject,palette:p,photos=[],notes,photosByDay,people,photoSettings,onTagPhoto,onOpenDay,visits,places,travel}){
 const [onlyMemories,setOnlyMemories]=useState(false),[mode,setMode]=useState("day");
 const {groups,unassigned}=groupScrapbookPhotos(photos,subjects,photoMinute);
 const collage=items=><CalendarPhotoStack photos={items} style={{width:"100%",height:132}} people={people} photoSettings={photoSettings} onTagPhoto={onTagPhoto}/>;
 const others=otherEntries(entries,subjects);
 return <section className="ft-scrapbook" style={{...designVariables(p),"--scrap-bg":p.surface,"--scrap-ink":p.text,"--scrap-muted":p.muted,"--scrap-line":p.grid,"--scrap-accent":p.accent}} aria-label="Daily journal and scrapbook">
 <header><BookOpen size={20}/><strong>My day in memories</strong><button type="button" aria-label="New general journal entry" onClick={()=>onNew()}><Plus size={20}/></button></header>
 <div className="ft-scrap-chips">{[["day","Today"],["collections","Collections"],["trip","Trip"]].map(([id,label])=><button type="button" key={id} aria-pressed={mode===id} onClick={()=>setMode(id)}>{label}</button>)}</div>{mode==="collections"?<MemoryCollections notes={notes} onOpenDay={onOpenDay}/>:mode==="trip"?<TripScrapbook day={day} visits={visits} places={places} travel={travel} notes={notes} photosByDay={photosByDay} people={people} photoSettings={photoSettings} onTagPhoto={onTagPhoto} onOpenDay={onOpenDay}/>:<><label className="ft-scrap-filter"><input type="checkbox" checked={onlyMemories} onChange={e=>setOnlyMemories(e.target.checked)}/> Only show written memories</label>
 {subjects.filter(s=>!onlyMemories||s.notes||linkedEntries(entries,s.key).length||groups.get(s.key)?.length).map(s=>{const Icon=icons[s.type]||CalendarDays,memories=linkedEntries(entries,s.key);return <article key={s.key} className="ft-scrap-card" style={s.color?{"--scrap-subject-colour":s.color}:undefined}><header><span className="ft-scrap-subject-icon"><Icon size={18}/></span><div><strong>{s.title}</strong><small>{s.type}{s.start!=null?" · "+clock(s.start)+(s.end!=null&&s.end>s.start?"–"+clock(s.end):""):""}</small></div><button type="button" aria-label={"Write about "+s.title} onClick={()=>onNew(s)}><PenLine size={18}/></button></header>{s.notes&&<button type="button" className="ft-scrap-memory ft-scrap-note" onClick={()=>onOpenSubject?.(s)}><small>Activity notes</small><span className="ft-writing-preview">{s.notes}</span></button>}{groups.get(s.key)?.length>0&&collage(groups.get(s.key))}{memories.map(e=><Memory key={e.id} entry={e} onEdit={onEdit}/>)}{!memories.length&&<button type="button" className="ft-scrap-prompt" onClick={()=>onNew(s)}>What stood out to you?</button>}</article>})}
 {unassigned.length>0&&<article className="ft-scrap-card"><header><strong>Other photos from this day</strong><small>{unassigned.length}</small></header>{collage(unassigned)}</article>}
 <article className="ft-scrap-card"><header><strong>Other thoughts</strong><button type="button" aria-label="Add a reflection" onClick={()=>onNew()}><PenLine size={18}/></button></header>{others.map(e=><Memory key={e.id} entry={e} onEdit={onEdit}/>)}{!others.length&&<button type="button" className="ft-scrap-prompt" onClick={()=>onNew()}>Anything else on your mind?</button>}</article></>}
 </section>
}
