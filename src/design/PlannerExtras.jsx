import React,{useState} from "react";
import {Plus,Camera,Check,ListTodo,BookOpen} from "lucide-react";
import {onColour} from "./appearance.js";
import "./CalendarNavigation.css";
import CalendarPhotoImport from "./CalendarPhotoImport.jsx";
import {displayPhoto} from "../services/photoThumbnails.js";
import JournalEntryEditor,{JournalMarker} from "./TierJournalEntryEditor.jsx";
import {putJournalEntry,removeJournalEntry,journalTime} from "./journalEntryModel.js";
import {usePrivacyJournals} from "./PrivacyAccess.jsx";
const EMPTY_JOURNALS=Object.freeze([]);

export default function PlannerExtras({day,notes,setNotes,photos,onPhoto,palette,mode="legacy"}){
  const [editingJournal,setEditingJournal]=useState(null);
  const d=notes?.[day]||{},todos=d.todos||[],journalEntries=usePrivacyJournals(d.journal||EMPTY_JOURNALS),legacyHidden=(d.journal||EMPTY_JOURNALS).filter(e=>e.private&&!e.privacyVersion&&e.hideMarker);
  const update=fn=>setNotes(previous=>{const current=previous?.[day]||{};return {...previous,[day]:{...current,...fn(current)}}});

  if(mode==="legacy"&&!todos.length)return null;
  return <aside className="ft-planner-extras" style={{"--cal-surface":palette.surface,"--cal-frame":palette.frame,"--cal-grid":palette.grid,"--cal-text":palette.text,"--cal-muted":palette.muted,"--cal-accent":palette.accent,"--cal-on-accent":onColour(palette.accent)}}>
    {mode==="legacy"&&<details className="ft-planner-card"><summary>Previous daily to-do entries ({todos.length})</summary><div className="ft-planner-todos">{todos.map((item,i)=><button key={i} type="button" aria-pressed={!!item.done} onClick={()=>update(current=>({todos:(current.todos||[]).map((t,j)=>i===j?{...t,done:!t.done}:t)}))}><span className="ft-planner-check">{item.done&&<Check size={14}/>}</span><span>{item.text}</span></button>)}</div></details>}
    {mode==="journal"&&<section className="ft-planner-card"><h3><BookOpen size={17}/>Journal</h3>{journalEntries.length?journalEntries.map(entry=><button className="ft-journal-list-row" type="button" key={entry.id} onClick={()=>setEditingJournal({entry})}><JournalMarker entry={entry}/><span>{entry.private?"Protected entry":entry.text}</span><small>{journalTime(entry,day)||"Untimed"}</small></button>):<p className="ft-planner-empty">No journal entries yet.</p>}{legacyHidden.length>0&&<details><summary>Older protected journal</summary>{legacyHidden.map(entry=><button type="button" className="ft-journal-list-row" key={entry.id} onClick={()=>setEditingJournal({entry})}><JournalMarker entry={entry}/><span>Protected entry</span></button>)}</details>}<button type="button" className="ft-task-primary" onClick={()=>setEditingJournal({})}><Plus size={16}/> Journal entry</button>{editingJournal&&<JournalEntryEditor key={editingJournal.entry?.id||"new"} day={day} entry={editingJournal.entry} notes={notes} palette={palette} onSave={entry=>setNotes(prev=>putJournalEntry(prev,day,entry))} onRemove={id=>setNotes(prev=>removeJournalEntry(prev,day,id))} onClose={()=>setEditingJournal(null)}/>}</section>}
    {mode==="photos"&&<section className="ft-planner-card">
      <h3><Camera size={17}/>My photo journal</h3>
      {photos.length>0&&<div className="ft-planner-journal">{photos.map(photo=><img key={photo.key} src={photo.displayThumbnail||displayPhoto(photo.dataUrl)} alt="" loading="lazy"/>)}</div>}
      <CalendarPhotoImport day={day} onPhoto={onPhoto}/>
    </section>}
  </aside>;
}
