import {DesignCard,controlStyle} from "./DesignControls.jsx";
import React,{useState,useEffect} from "react";
import {TaskDetails} from "./TaskOrganiser.jsx";
import {RoutinesPanel} from "./TaskRoutines.jsx";
import {newTask,taskDay,updateTaskDetails,completeTask} from "./taskOrganiser.js";
import {readGoals,saveGoals,sectionItems,sectionLabel,lifeSections,withAssociatedSections} from "./lifeSections.js";
import "./TaskOrganiser.css";
import WatchJournal from "./WatchJournal.jsx";
export default function SectionActivities({dimensionId,tasks,setTasks,palette}){
 const [associated,setAssociated]=useState([]),[goals,setGoals]=useState(()=>{try{return readGoals(localStorage)}catch{return []}}),[title,setTitle]=useState(""),[editing,setEditing]=useState(null),[error,setError]=useState("");
 const day=taskDay(),p=palette,items=sectionItems(tasks,dimensionId).filter(t=>!t.scrapped),mine=sectionItems(goals,dimensionId);
 function changeGoals(fn){try{const next=fn(readGoals(localStorage));saveGoals(localStorage,next);setGoals(next);setError("")}catch(e){setError(e.message||"Could not save goals")}}
 const button=controlStyle(p);
 const section={marginBottom:12,display:"grid",gap:8,"--task-bg":p.frame,"--task-surface":p.surface,"--task-grid":p.grid,"--task-text":p.text,"--task-muted":p.muted};
 return <DesignCard palette={p} frame style={section} aria-label={sectionLabel(dimensionId)+" tasks, routines and goals"} className="ft-task-organiser" >
  <strong>{sectionLabel(dimensionId)} · Tasks, routines &amp; goals</strong>
  {dimensionId==="rest"&&<details><summary>Films and series</summary><WatchJournal day={day} palette={palette}/></details>}
  <details><summary>Tasks ({items.filter(t=>!t.done).length} outstanding)</summary>{items.filter(t=>!t.done).map(t=><div key={t.id} style={{display:"flex",alignItems:"center",gap:7,padding:"6px 0"}}><button style={button} aria-label={"Complete "+t.text} onClick={()=>setTasks(prev=>prev.map(x=>x.id===t.id?completeTask(x,day):x))}>✓</button><span style={{flex:1}}>{t.text}</span><button style={button} onClick={()=>setEditing(t)}>Edit</button></div>)}<button style={button} onClick={()=>setEditing({...newTask("","inbox",day),dimensionId,isNew:true})}>+ Task</button></details>
  <div style={{"--task-bg":p.frame,"--task-surface":p.surface,"--task-grid":p.grid,"--task-text":p.text,"--task-muted":p.muted}}><RoutinesPanel tasks={tasks} setTasks={setTasks} day={day} dimensionId={dimensionId}/></div>
  <details><summary>Goals ({mine.filter(g=>!g.done).length} active)</summary>{mine.map(g=><div key={g.id} style={{display:"flex",gap:6,alignItems:"center",marginTop:6}}><button style={button} aria-pressed={!!g.done} aria-label={g.done?"Reopen goal":"Complete goal"} onClick={()=>changeGoals(all=>all.map(x=>x.id===g.id?{...x,done:!x.done,completedAt:x.done?null:new Date().toISOString()}:x))}>{g.done?"✓":"○"}</button><span style={{flex:1,textDecoration:g.done?"line-through":"none"}}>{g.title}</span></div>)}<form style={{display:"grid",gap:6,marginTop:8}} onSubmit={e=>{e.preventDefault();if(!title.trim())return;const id=globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random();changeGoals(all=>[...all,withAssociatedSections({id,title:title.trim(),dimensionId,done:false,createdAt:new Date().toISOString()},[dimensionId,...associated])]);setTitle("");setAssociated([])}}><input style={{...button,flex:1,minWidth:0}} value={title} onChange={e=>setTitle(e.target.value)} placeholder="New goal" aria-label="New goal"/><details><summary>Also supports other life areas</summary><div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:6}}>{lifeSections.filter(([id])=>id!==dimensionId).map(([id,label])=><label key={id} style={{display:"flex",gap:4,alignItems:"center"}}><input type="checkbox" checked={associated.includes(id)} onChange={e=>setAssociated(old=>e.target.checked?[...old,id]:old.filter(x=>x!==id))}/>{label}</label>)}</div></details><button style={button} disabled={!title.trim()}>Add</button></form>{error&&<small role="alert">{error}</small>}</details>
  {editing&&<TaskDetails task={editing} palette={p} onCancel={()=>setEditing(null)} onSave={details=>{setTasks(prev=>editing.isNew?[updateTaskDetails(newTask(details.text,editing.category,editing.createdDay,editing.id),details,day),...prev]:prev.map(t=>t.id===editing.id?updateTaskDetails(t,details,day):t));setEditing(null)}}/>}
 </DesignCard>
}
