import React,{useState} from "react";
import {BookOpen,MapPin,Route,Utensils,CalendarDays,PenLine,Plus} from "lucide-react";
import {linkedEntries,otherEntries} from "./linkedJournal.js";
import {designVariables} from "./appearance.js";
import "./WritingSurface.css";
import "./DailyScrapbook.css";
const icons={event:CalendarDays,place:MapPin,journey:Route,food:Utensils};
const clock=m=>m==null?"":String(Math.floor(m/60)).padStart(2,"0")+":"+String(Math.floor(m%60)).padStart(2,"0");
function Memory({entry,onEdit}){return <button type="button" className="ft-scrap-memory" onClick={()=>onEdit(entry.id)}><small>{entry.private?"Protected journal entry":entry.kind||"Memory"}{!entry.private&&entry.rating?" · "+"★".repeat(entry.rating):""}</small>{!entry.private&&<span className="ft-writing-preview">{entry.text}</span>}</button>}
export default function DailyScrapbook({day,subjects,entries,onNew,onEdit,onOpenSubject,palette:p,photos=[]}){
 const [onlyMemories,setOnlyMemories]=useState(false);
 const others=otherEntries(entries,subjects);
 return <section className="ft-scrapbook" style={{...designVariables(p),"--scrap-bg":p.surface,"--scrap-ink":p.text,"--scrap-muted":p.muted,"--scrap-line":p.grid,"--scrap-accent":p.accent}} aria-label="Daily journal and scrapbook">
 <header><BookOpen size={20}/><strong>My day in memories</strong><button type="button" aria-label="New general journal entry" onClick={()=>onNew()}><Plus size={20}/></button></header>
 <label className="ft-scrap-filter"><input type="checkbox" checked={onlyMemories} onChange={e=>setOnlyMemories(e.target.checked)}/> Only show written memories</label>
 {subjects.filter(s=>!onlyMemories||s.notes||linkedEntries(entries,s.key).length).map(s=>{const Icon=icons[s.type]||CalendarDays,memories=linkedEntries(entries,s.key);return <article key={s.key} className="ft-scrap-card" style={s.color?{"--scrap-subject-colour":s.color}:undefined}><header><span className="ft-scrap-subject-icon"><Icon size={18}/></span><div><strong>{s.title}</strong><small>{s.type}{s.start!=null?" · "+clock(s.start)+(s.end!=null&&s.end>s.start?"–"+clock(s.end):""):""}</small></div><button type="button" aria-label={"Write about "+s.title} onClick={()=>onNew(s)}><PenLine size={18}/></button></header>{s.notes&&<button type="button" className="ft-scrap-memory ft-scrap-note" onClick={()=>onOpenSubject?.(s)}><small>Activity notes</small><span className="ft-writing-preview">{s.notes}</span></button>}{memories.map(e=><Memory key={e.id} entry={e} onEdit={onEdit}/>)}{!memories.length&&<button type="button" className="ft-scrap-prompt" onClick={()=>onNew(s)}>What stood out to you?</button>}</article>})}
 {photos.length>0&&<article className="ft-scrap-card"><header><strong>Photos from today</strong><small>{photos.length}</small></header><div className="ft-scrap-photos">{photos.map(({key,tile})=><div key={key}>{tile}</div>)}</div></article>}
 <article className="ft-scrap-card"><header><strong>Other thoughts</strong><button type="button" aria-label="Add a reflection" onClick={()=>onNew()}><PenLine size={18}/></button></header>{others.map(e=><Memory key={e.id} entry={e} onEdit={onEdit}/>)}{!others.length&&<button type="button" className="ft-scrap-prompt" onClick={()=>onNew()}>Anything else on your mind?</button>}</article>
 </section>
}
