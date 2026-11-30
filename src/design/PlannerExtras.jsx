import React,{useState} from "react";
import {Plus,Camera,Check,Flag,ListTodo,BookOpen} from "lucide-react";
import {onColour} from "./appearance.js";
import "./CalendarNavigation.css";

export default function PlannerExtras({day,notes,setNotes,photos,onPhoto,palette}){
  const [priority,setPriority]=useState(""),[todo,setTodo]=useState("");
  const d=notes?.[day]||{},priorities=d.priorities||[],todos=d.todos||[];
  const update=fn=>setNotes(previous=>{const current=previous?.[day]||{};return {...previous,[day]:{...current,...fn(current)}}});
  const add=(type,e)=>{
    e.preventDefault();const value=(type==="priority"?priority:todo).trim();if(!value)return;
    if(type==="priority"){update(current=>({priorities:[...(current.priorities||[]),value]}));setPriority("");}
    else{update(current=>({todos:[...(current.todos||[]),{text:value,done:false}]}));setTodo("");}
  };
  return <aside className="ft-planner-extras" style={{"--cal-surface":palette.surface,"--cal-frame":palette.frame,"--cal-grid":palette.grid,"--cal-text":palette.text,"--cal-muted":palette.muted,"--cal-accent":palette.accent,"--cal-on-accent":onColour(palette.accent)}}>
    <section className="ft-planner-card">
      <h3><Flag size={16}/>Top priorities</h3>
      {priorities.length>0?<ol className="ft-priority-list">{priorities.map((item,i)=><li key={i}>{item}</li>)}</ol>:<p className="ft-planner-empty">What matters most today?</p>}
      <form className="ft-planner-entry" onSubmit={e=>add("priority",e)}><input aria-label="Add priority" placeholder="Add a priority" value={priority} onChange={e=>setPriority(e.target.value)}/><button type="submit" aria-label="Add priority" disabled={!priority.trim()}><Plus size={20}/></button></form>
    </section>
    <section className="ft-planner-card">
      <h3><ListTodo size={17}/>To-do list</h3>
      {todos.length>0?<div className="ft-planner-todos">{todos.map((item,i)=><button key={i} type="button" aria-pressed={!!item.done} onClick={()=>update(current=>({todos:(current.todos||[]).map((t,j)=>i===j?{...t,done:!t.done}:t)}))}><span className="ft-planner-check">{item.done&&<Check size={14}/>}</span><span>{item.text}</span></button>)}</div>:<p className="ft-planner-empty">No tasks yet.</p>}
      <form className="ft-planner-entry" onSubmit={e=>add("todo",e)}><input aria-label="Add task" placeholder="Add a task" value={todo} onChange={e=>setTodo(e.target.value)}/><button type="submit" aria-label="Add task" disabled={!todo.trim()}><Plus size={20}/></button></form>
    </section>
    <section className="ft-planner-card"><h3><BookOpen size={17}/>Journal</h3>{(d.journal||[]).length?(d.journal||[]).map(entry=><p key={entry.id} style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",margin:0,fontSize:13}}>{entry.text}</p>):<p className="ft-planner-empty">No journal entries yet. Use Add to write one.</p>}</section>
    <section className="ft-planner-card">
      <h3><Camera size={17}/>My photo journal</h3>
      {photos.length>0&&<div className="ft-planner-journal">{photos.map(photo=><img key={photo.key} src={photo.dataUrl} alt="" loading="lazy"/>)}</div>}
      <label className="ft-planner-photo-add"><Plus size={18}/> Add photo<input type="file" accept="image/*" aria-label="Add journal photo" onChange={e=>{const file=e.target.files?.[0];if(file){const reader=new FileReader();reader.onload=()=>onPhoto(day,reader.result);reader.readAsDataURL(file);}e.target.value="";}}/></label>
    </section>
  </aside>;
}
