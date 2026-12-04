import React,{useState} from "react";
import {Plus,Camera,Check,ListTodo,BookOpen} from "lucide-react";
import {onColour} from "./appearance.js";
import "./CalendarNavigation.css";

export default function PlannerExtras({day,notes,setNotes,photos,onPhoto,palette,mode="legacy"}){
  const [journal,setJournal]=useState("");
  const d=notes?.[day]||{},todos=d.todos||[];
  const update=fn=>setNotes(previous=>{const current=previous?.[day]||{};return {...previous,[day]:{...current,...fn(current)}}});
  const addJournal=e=>{e.preventDefault();const text=journal.trim();if(!text)return;update(current=>({journal:[...(current.journal||[]),{id:globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random(),text,createdAt:new Date().toISOString()}]}));setJournal("")};
  if(mode==="legacy"&&!todos.length)return null;
  return <aside className="ft-planner-extras" style={{"--cal-surface":palette.surface,"--cal-frame":palette.frame,"--cal-grid":palette.grid,"--cal-text":palette.text,"--cal-muted":palette.muted,"--cal-accent":palette.accent,"--cal-on-accent":onColour(palette.accent)}}>
    {mode==="legacy"&&<details className="ft-planner-card"><summary>Previous daily to-do entries ({todos.length})</summary><div className="ft-planner-todos">{todos.map((item,i)=><button key={i} type="button" aria-pressed={!!item.done} onClick={()=>update(current=>({todos:(current.todos||[]).map((t,j)=>i===j?{...t,done:!t.done}:t)}))}><span className="ft-planner-check">{item.done&&<Check size={14}/>}</span><span>{item.text}</span></button>)}</div></details>}
    {mode==="journal"&&<section className="ft-planner-card"><h3><BookOpen size={17}/>Journal</h3>{(d.journal||[]).length?(d.journal||[]).map(entry=><p key={entry.id} style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",margin:0,fontSize:13}}>{entry.text}</p>):<p className="ft-planner-empty">No journal entries yet.</p>}<form className="ft-daily-journal-form" onSubmit={addJournal}><textarea aria-label="Journal entry" placeholder="What happened today?" rows={4} value={journal} onChange={e=>setJournal(e.target.value)}/><button type="submit" disabled={!journal.trim()}>Save entry</button></form></section>}
    {mode==="photos"&&<section className="ft-planner-card">
      <h3><Camera size={17}/>My photo journal</h3>
      {photos.length>0&&<div className="ft-planner-journal">{photos.map(photo=><img key={photo.key} src={photo.dataUrl} alt="" loading="lazy"/>)}</div>}
      <label className="ft-planner-photo-add"><Plus size={18}/> Add photo<input type="file" accept="image/*" aria-label="Add journal photo" onChange={e=>{const file=e.target.files?.[0];if(file){const reader=new FileReader();reader.onload=()=>onPhoto(day,reader.result);reader.readAsDataURL(file);}e.target.value="";}}/></label>
    </section>}
  </aside>;
}
