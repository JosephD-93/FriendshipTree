import React,{useState,useRef,useEffect} from "react";
import {createPortal} from "react-dom";
import {Plus,ChevronLeft,ChevronRight,Settings,X,Check,ShoppingCart,Inbox} from "lucide-react";
import {TASK_CATEGORIES,newTask,assignTask,completeTask,effectiveCategory,severity,taskScore,togglePlanDate,swipeCategory,taskDay,tasksForDay} from "./taskOrganiser.js";
import {calendarDateKey} from "./calendarWeek.js";
import "./TaskOrganiser.css";
export function TaskIcon({category,level=1,size=30}){
 const c=TASK_CATEGORIES.find(c=>c.id===category)?.color||"#94a3b8",n=Math.min(3,level);
 if(category==="shopping")return <ShoppingCart size={size} color={c} strokeWidth={3}/>;
 if(category==="inbox")return <Inbox size={size} color={c}/>;
 return <svg width={size} height={size} viewBox="0 0 64 64" fill="none" stroke={c} strokeWidth={n===1?7:4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 {category==="now"?<>{Array.from({length:n},(_,i)=>{const x=32+(i-(n-1)/2)*9;return <path key={i} d={`M${x} 9 V${49-Math.abs(x-32)} L32 52`}/>})}<path d="M14 34 L32 52 L50 34" strokeWidth="6"/></>:category==="plan"?<path d="M10 32 H52 M35 15 L52 32 L35 49"/>:category==="sort"?<>{Array.from({length:n},(_,i)=>{const x=(i-(n-1)/2)*8;return <path key={i} d={`M${32+x} 8 V22 L${12+x} 42 L12 53 M${32+x} 22 L${52+x} 42 L52 53`}/>})}<path d="M12 35 V53 H30 M34 53 H52 V35" strokeWidth="5.5"/></>:<circle cx="32" cy="32" r="19"/>}
 </svg>;
}
export function TaskSettings({method,onMethod}){return <div className="ft-task-settings"><strong>Task sorting method</strong><div role="group" aria-label="Task sorting method">{[["swipe","Swipe"],["tap","Tap"],["both","Both"]].map(([id,label])=><button key={id} type="button" aria-pressed={method===id} onClick={()=>onMethod(id)}>{label}</button>)}</div><small>Swipe left: Now · right: Plan · down-left: Sort · down-right: Whenever. Shopping is selected directly.</small></div>}
function PlanPicker({task,onCancel,onSave,palette}){
 const [month,setMonth]=useState(()=>new Date((task.preferred||taskDay())+"T12:00:00")),[dates,setDates]=useState(()=>[task.preferred,task.deadline].filter(Boolean));
 const y=month.getFullYear(),m=month.getMonth(),offset=(new Date(y,m,1).getDay()+6)%7,count=new Date(y,m+1,0).getDate();
 return createPortal(<div className="ft-task-overlay" style={{"--task-bg":palette.frame,"--task-text":palette.text,"--task-grid":palette.grid,"--task-surface":palette.surface,"--task-muted":palette.muted}}><section className="ft-task-dialog" role="dialog" aria-label="Plan task"><header><strong>Plan: {task.text}</strong><button onClick={onCancel} aria-label="Cancel"><X size={20}/></button></header><div className="ft-task-month"><button onClick={()=>setMonth(new Date(y,m-1,1))}><ChevronLeft/></button><strong>{month.toLocaleDateString("en-GB",{month:"long",year:"numeric"})}</strong><button onClick={()=>setMonth(new Date(y,m+1,1))}><ChevronRight/></button></div><div className="ft-task-date-grid">{["M","T","W","T","F","S","S"].map((d,i)=><small key={"h"+i}>{d}</small>)}{Array.from({length:offset},(_,i)=><span key={"o"+i}/>)}{Array.from({length:count},(_,i)=>{const date=calendarDateKey(new Date(y,m,i+1));return <button key={date} type="button" aria-pressed={dates.includes(date)} data-between={dates.length===2&&date>dates[0]&&date<dates[1]||undefined} onClick={()=>setDates(p=>togglePlanDate(p,date))}>{i+1}</button>})}</div><p>Preferred: {dates[0]||"Select date"}<br/>Deadline: {dates[1]||"Select date"}</p><small>Tap a selected date to remove it and choose another.</small><button className="ft-task-primary" disabled={dates.length!==2} onClick={()=>onSave(dates)}>Save dates</button></section></div>,document.body);
}
function TaskRow({task,today,method,onAssign,onComplete}){
 const [preview,setPreview]=useState(null),[shift,setShift]=useState([0,0]);const timer=useRef(null),gesture=useRef(null),current=useRef(null);
 const category=effectiveCategory(task,today),target=preview||category;
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const cycle=()=>{clearTimeout(timer.current);const options=TASK_CATEGORIES.map(c=>c.id),next=options[(options.indexOf(current.current||category)+1)%options.length];current.current=next;setPreview(next);timer.current=setTimeout(()=>{current.current=null;setPreview(null);onAssign(next)},3000)};
 const start=e=>{if(method==="tap"||task.done)return;e.currentTarget.setPointerCapture(e.pointerId);clearTimeout(timer.current);current.current=null;gesture.current={x:e.clientX,y:e.clientY};};
 const move=e=>{if(!gesture.current)return;const dx=e.clientX-gesture.current.x,dy=e.clientY-gesture.current.y;setShift([Math.max(-110,Math.min(110,dx)),Math.max(0,Math.min(65,dy))]);setPreview(swipeCategory(dx,dy))};
 const end=e=>{if(!gesture.current)return;const g=gesture.current;gesture.current=null;const next=swipeCategory(e.clientX-g.x,e.clientY-g.y);setShift([0,0]);setPreview(null);if(next)onAssign(next);else if(method==="both")cycle()};
 return <div className="ft-task-row-wrap"><div className="ft-task-row" style={{transform:`translate(${shift[0]}px,${shift[1]}px)`,"--target":TASK_CATEGORIES.find(c=>c.id===target)?.color||"#94a3b8"}} data-preview={!!preview||undefined}>
 <button className="ft-task-check" aria-label={task.done?"Reopen task":"Complete task"} aria-pressed={task.done} onClick={onComplete}>{task.done&&<Check size={17}/>}</button><div className="ft-task-text"><span style={{textDecoration:task.done?"line-through":"none"}}>{task.text}</span><small>{task.category==="plan"?`${task.preferred} → ${task.deadline}`:severity(task,today)>1&&!task.done?`${severity(task,today)-1} days carried forward`:task.createdDay}</small></div>
 {!task.done&&<><button className="ft-task-handle" aria-label="Sort task" title="Sort task" onClick={method==="tap"?cycle:undefined} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={()=>{gesture.current=null;setShift([0,0]);setPreview(null)}}><TaskIcon category={target} level={preview?1:severity(task,today)}/></button>{method!=="tap"&&<button className="ft-task-shop" aria-label="Move to shopping" title="Move to shopping" onClick={()=>onAssign("shopping")}><ShoppingCart size={16}/></button>}</>}
 </div></div>;
}
export default function TaskOrganiser({tasks,setTasks,method,palette,day,compact=false}){
 const [text,setText]=useState(""),[plan,setPlan]=useState(null),[showDone,setShowDone]=useState(false);const today=taskDay();
 const add=(e)=>{e.preventDefault();if(!text.trim())return;setTasks(p=>[newTask(text,"inbox",today),...p]);setText("")};
 const assign=(task,category)=>{if(category==="plan"){setPlan(task);return;}setTasks(p=>p.map(t=>t.id===task.id?assignTask(t,category,today):t))};
 const complete=task=>setTasks(p=>p.map(t=>t.id===task.id?completeTask(t,today):t));
 const visible=compact?tasksForDay(tasks,day,today):tasks,sections=compact?TASK_CATEGORIES.filter(c=>["now","plan","sort"].includes(c.id)):[{id:"inbox",label:"Inbox",color:"#94a3b8"},...TASK_CATEGORIES];
 return <section className="ft-task-organiser" style={{"--task-bg":palette.frame,"--task-text":palette.text,"--task-grid":palette.grid,"--task-surface":palette.surface,"--task-muted":palette.muted}}>
 <header><strong>{compact?"Tasks for this day":"Task organiser"}</strong>{!compact&&<small>{taskScore(tasks)} points</small>}</header>
 {!compact&&<form className="ft-task-input" onSubmit={add}><input value={text} onChange={e=>setText(e.target.value)} placeholder="Quick add to Inbox" aria-label="New task"/><button disabled={!text.trim()} aria-label="Add task"><Plus/></button></form>}
 <div className="ft-task-sections">{sections.map(c=>{const items=visible.filter(t=>!t.done&&effectiveCategory(t,today)===c.id).sort((a,b)=>c.id==="inbox"||c.id==="shopping"?b.createdAt.localeCompare(a.createdAt):severity(b,today)-severity(a,today)||a.createdAt.localeCompare(b.createdAt));return <section key={c.id} className="ft-task-section" style={{borderTopColor:c.color}}><header><TaskIcon category={c.id} size={23}/><strong>{c.label}</strong><small>{items.length}</small></header>{items.length?items.map(t=><TaskRow key={t.id} task={t} today={today} method={method} onAssign={category=>assign(t,category)} onComplete={()=>complete(t)}/>):<small>No tasks</small>}</section>})}</div>
 <button className="ft-task-done-toggle" onClick={()=>setShowDone(v=>!v)}>{showDone?"Hide":"Show"} completed ({visible.filter(t=>t.done).length})</button>{showDone&&visible.filter(t=>t.done).map(t=><TaskRow key={t.id} task={t} today={today} method={method} onComplete={()=>complete(t)}/>)}
 {plan&&<PlanPicker task={plan} palette={palette} onCancel={()=>setPlan(null)} onSave={dates=>{setTasks(p=>p.map(t=>t.id===plan.id?assignTask(t,"plan",today,dates):t));setPlan(null)}}/>}
 </section>;
}
