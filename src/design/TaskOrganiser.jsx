import {gestureHaptic} from "./haptics.js";
import {designVariables} from "./appearance.js";
import {DesignDialogHeader} from "./DesignControls.jsx";
import React,{useState,useRef,useEffect} from "react";
import {createPortal} from "react-dom";
import {Plus,ChevronLeft,ChevronRight,Settings,X,Check,ShoppingCart,Inbox,Pencil,GripVertical} from "lucide-react";
import {TASK_CATEGORIES,newTask,assignTask,completeTask,effectiveCategory,severity,taskScore,togglePlanDate,swipeCategory,taskDay,tasksForDay,updateTaskDetails,taskQueueItems,dragTaskAssignment,undoDragTaskAssignment} from "./taskOrganiser.js";
import {calendarDateKey} from "./calendarWeek.js";
import {TaskTemplateFields,RoutinesPanel} from "./TaskRoutines.jsx";
import LifeSectionField from "./LifeSectionField.jsx";
import {sectionLabel} from "./lifeSections.js";
import TaskDragHandle from "./TaskDragHandle.jsx";
import "./TaskOrganiser.css";
export function RoutineIcon({size=30,color="#85d4a4"}){return <svg width={size} height={size} viewBox="0 0 64 64" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <path d="M11 32 A21 21 0 0 1 47 17"/><path d="M40 17 L49 18 L48 9"/>
 <path d="M53 32 A21 21 0 0 1 17 47"/><path d="M24 47 L15 46 L16 55"/>
 <path d="M32 18 V32 L42 38"/><circle cx="32" cy="32" r="3" fill={color} stroke="none"/>
 </svg>}
export function TaskIcon({category,level=1,size=30}){
 const c=TASK_CATEGORIES.find(item=>item.id===category)?.color||"#94a3b8";
 if(category==="routines")return <RoutineIcon size={size}/>;
 if(category==="shopping")return <ShoppingCart size={size} color={c} strokeWidth={3}/>;
 if(category==="inbox")return <Inbox size={size} color={c}/>;
 const circle=<circle cx="18" cy="18" r="10.5" fill="none" stroke="currentColor" strokeWidth="4.5"/>;
 const down=<><path d="M18 18 V26.5" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round"/><path d="M10 25.5 Q9 24.5 10.6 24.5 H25.4 Q27 24.5 26 25.5 L19.5 34 Q18 35.8 16.5 34 Z" fill="currentColor"/></>;
 const right=<><path d="M18 18 H26.5" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round"/><path d="M25.5 10 Q24.5 9 24.5 10.6 V25.4 Q24.5 27 25.5 26 L34 19.5 Q35.8 18 34 16.5 Z" fill="currentColor"/></>;
 const short=<><path d="M10 18 H26" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round"/><path d="M25 11 Q23.7 10.2 23.7 12 V24 Q23.7 25.8 25 25 L33 19.4 Q34.6 18 33 16.6 Z" fill="currentColor"/></>;
 return <svg width={size} height={size} viewBox="0 0 44 44" style={{color:c}} aria-hidden="true">{category==="now"?<>{circle}{down}</>:category==="plan"?<>{circle}{right}</>:category==="sort"?circle:short}</svg>;
}
export function TaskSettings({method,onMethod}){
 const [mode,setMode]=useState(()=>{try{return localStorage.getItem("ft-task-completed-mode")||"hide"}catch{return "hide"}});
 const [layoutMode,setLayoutMode]=useState(()=>{try{return localStorage.getItem("ft-task-layout")==="list"?"list":"grid"}catch{return "grid"}});
 const changeLayoutMode=v=>{setLayoutMode(v);try{localStorage.setItem("ft-task-layout",v);window.dispatchEvent(new Event("ft-task-layout-changed"))}catch{}};
 const change=v=>{setMode(v);try{localStorage.setItem("ft-task-completed-mode",v);window.dispatchEvent(new Event("ft-task-settings-changed"))}catch{}};
 return <div className="ft-task-settings"><strong>Task settings</strong><strong>Completed tasks</strong><div role="group" aria-label="Completed task visibility">{[["hide","Disappear"],["grey","Greyed out"],["strike","Crossed out"]].map(([v,label])=><label key={v}><input type="radio" name="calendar-task-completed" checked={mode===v} onChange={()=>change(v)}/>{label}</label>)}</div><strong>Task layout</strong><div role="group" aria-label="Task layout">{[["list","List"],["grid","Grid"]].map(([id,label])=><button key={id} type="button" aria-pressed={layoutMode===id} onClick={()=>changeLayoutMode(id)}>{label}</button>)}</div><strong>Task sorting method</strong><div role="group" aria-label="Task sorting method">{[["swipe","Swipe"],["tap","Tap"],["both","Both"]].map(([id,label])=><button key={id} type="button" aria-pressed={method===id} onClick={()=>onMethod(id)}>{label}</button>)}</div></div>
}
export function TaskDetails({task,onCancel,onSave,palette,embedded=false,onSaveNext=false,extraActions}){
 const [form,setForm]=useState({text:task.text,assignedDay:task.assignedDay||taskDay(),preferred:task.preferred||"",deadline:task.deadline||"",time:task.time||"",notes:task.notes||"",durationMinutes:task.durationMinutes||30,templateId:task.templateId||null,dimensionId:task.dimensionId||null,scheduledDay:task.scheduledDay||task.preferred||task.assignedDay||taskDay(),location:task.location||"",color:task.color,peopleIds:task.peopleIds||[],calendarKeywords:"",workoutKeywords:"",placeId:""});
 const [month,setMonth]=useState(()=>new Date((task.preferred||task.deadline||taskDay())+"T12:00:00"));
 const set=(key,value)=>setForm(p=>({...p,[key]:value}));
 const dates=[form.preferred,form.deadline].filter(Boolean),y=month.getFullYear(),m=month.getMonth(),offset=(new Date(y,m,1).getDay()+6)%7,count=new Date(y,m+1,0).getDate();
 const invalid=!!(form.preferred&&form.deadline&&form.preferred>form.deadline);
 const durationInvalid=!Number.isInteger(Number(form.durationMinutes))||Number(form.durationMinutes)<1||Number(form.durationMinutes)>1439;
 const timeInvalid=durationInvalid||!!form.time&&(!form.scheduledDay||!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.time)||Number(form.time.slice(0,2))*60+Number(form.time.slice(3))+Number(form.durationMinutes)>1439);
 const selectDate=date=>{const d=togglePlanDate(dates,date);setForm(p=>({...p,preferred:d[0]||"",deadline:d[1]||""}))};
 const scheduled=["now","sort","plan"].includes(task.category);
 const fields=<div className="ft-task-editor-fields">
 <label>Task name<input placeholder="e.g. Gym session" value={form.text} onChange={e=>set("text",e.target.value)}/></label>
 <TaskTemplateFields form={form} setForm={setForm} palette={palette}/>
 <LifeSectionField value={form.dimensionId} onChange={v=>set("dimensionId",v)}/>
 {task.category==="plan"&&<><small>Dates are optional. Tap up to two dates or enter them individually.</small><div className="ft-task-month"><button onClick={()=>setMonth(new Date(y,m-1,1))}><ChevronLeft/></button><strong>{month.toLocaleDateString("en-GB",{month:"long",year:"numeric"})}</strong><button onClick={()=>setMonth(new Date(y,m+1,1))}><ChevronRight/></button></div><div className="ft-task-date-grid">{["M","T","W","T","F","S","S"].map((d,i)=><small key={"h"+i}>{d}</small>)}{Array.from({length:offset},(_,i)=><span key={"o"+i}/>)}{Array.from({length:count},(_,i)=>{const date=calendarDateKey(new Date(y,m,i+1));return <button key={date} type="button" aria-pressed={dates.includes(date)} data-between={dates.length===2&&date>dates[0]&&date<dates[1]||undefined} onClick={()=>selectDate(date)}>{i+1}</button>})}</div><label>Preferred date<input type="date" value={form.preferred} onChange={e=>set("preferred",e.target.value)}/></label><label>Deadline<input type="date" value={form.deadline} onChange={e=>set("deadline",e.target.value)}/></label></>}
 {["now","sort"].includes(task.category)&&<label>Task date<input type="date" value={form.assignedDay} onChange={e=>set("assignedDay",e.target.value)}/></label>}
 <label>Time (optional)<input type="time" value={form.time} onChange={e=>set("time",e.target.value)}/></label><label>Duration (minutes)<input type="number" min="1" max="1439" value={form.durationMinutes} onChange={e=>set("durationMinutes",e.target.value)}/></label><div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{[15,30,60,90,120].map(n=><button type="button" key={n} aria-pressed={Number(form.durationMinutes)===n} onClick={()=>set("durationMinutes",n)}>{n<60?n+"m":n/60+"h"}</button>)}</div>{form.time&&<label>Scheduled date<input type="date" value={form.scheduledDay} onChange={e=>set("scheduledDay",e.target.value)}/></label>}
 <label>Notes (optional)<textarea rows={3} value={form.notes} onChange={e=>set("notes",e.target.value)}/></label>
 {invalid&&<small role="alert">Deadline must not be before the preferred date.</small>}
 {timeInvalid&&<small role="alert">Choose a scheduled date and valid duration ending before midnight.</small>}
 <div className="ft-task-editor-actions">{embedded&&<button type="button" onClick={onCancel}>Back</button>}{onSaveNext&&<button type="button" className="ft-task-primary" disabled={!form.text.trim()||invalid||timeInvalid} aria-label="Save and add another task" onClick={()=>onSave(form,true)}>More <span aria-hidden="true">↓</span></button>}<button type="button" className="ft-task-primary" disabled={!form.text.trim()||invalid||timeInvalid} onClick={()=>onSave(form)}>{embedded?"Save task":"Save details"}</button></div>{extraActions}</div>;
 if(embedded)return fields;
 return createPortal(<div className="ft-task-overlay" onClick={e=>e.stopPropagation()} style={{...designVariables(palette),"--task-bg":palette.frame,"--task-text":palette.text,"--task-grid":palette.grid,"--task-surface":palette.surface,"--task-muted":palette.muted}}><section className="ft-task-dialog ft-design-dialog" role="dialog" aria-label="Task details"><DesignDialogHeader palette={palette} title="Task details" onClose={onCancel}/>{fields}</section></div>,document.body);
}
function TaskRow({task,today,method,completedMode="hide",onAssign,onComplete,onEdit,onDragAssign,dropCategories,palette}){
 const [preview,setPreview]=useState(null),[shift,setShift]=useState([0,0]);const timer=useRef(null),gesture=useRef(null),current=useRef(null);
 const category=effectiveCategory(task,today),target=preview||category;
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const cycle=()=>{clearTimeout(timer.current);const options=TASK_CATEGORIES.map(c=>c.id),next=options[(options.indexOf(current.current||category)+1)%options.length];current.current=next;setPreview(next);timer.current=setTimeout(()=>{current.current=null;setPreview(null);onAssign(next)},3000)};
 const start=e=>{if(method==="tap"||task.done)return;e.currentTarget.setPointerCapture(e.pointerId);clearTimeout(timer.current);current.current=null;gesture.current={x:e.clientX,y:e.clientY,last:category};};
 const move=e=>{if(!gesture.current)return;const dx=e.clientX-gesture.current.x,dy=e.clientY-gesture.current.y;setShift([Math.max(-110,Math.min(110,dx)),Math.max(0,Math.min(65,dy))]);const next=swipeCategory(dx,dy);const effective=next||category;if(effective!==gesture.current.last){gesture.current.last=effective;gestureHaptic("tick")}setPreview(next)};
 const end=e=>{if(!gesture.current)return;const g=gesture.current;gesture.current=null;const next=swipeCategory(e.clientX-g.x,e.clientY-g.y);setShift([0,0]);setPreview(null);if(next)onAssign(next);else if(method==="both")cycle()};
 return <div className="ft-task-row-wrap"><div className={"ft-task-row"+(task.done&&completedMode==="grey"?" ft-task-completed-grey":"")} style={{transform:`translate(${shift[0]}px,${shift[1]}px)`,"--target":TASK_CATEGORIES.find(c=>c.id===target)?.color||"#94a3b8"}} data-preview={!!preview||undefined}>
 {!task.done&&<TaskDragHandle task={task} categories={dropCategories} palette={palette} onAssign={onDragAssign} Icon={TaskIcon} Grip={GripVertical}/>}
 <button className="ft-task-check" aria-label={task.done?"Reopen task":"Complete task"} aria-pressed={task.done} onClick={onComplete}>{task.done&&<Check size={17}/>}</button><button type="button" className="ft-task-text ft-task-edit-content" aria-label={"Edit "+task.text} onClick={onEdit}><span style={{textDecoration:task.done&&completedMode==="strike"?"line-through":"none"}}>{task.text}</span><small>{task.category==="plan"?([task.preferred,task.deadline].filter(Boolean).join(" → ")||"Dates optional"):severity(task,today)>1&&!task.done?`${severity(task,today)-1} days carried forward`:task.createdDay}{task.time?" · "+task.time:""}{task.durationMinutes?" · "+task.durationMinutes+"m":""}{task.dimensionId?" · "+sectionLabel(task.dimensionId):""}</small></button>
 {!task.done&&task.category!=="shopping"&&<><button className="ft-task-handle" aria-label="Sort task" title="Sort task" onClick={method==="tap"?cycle:undefined} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={()=>{gesture.current=null;setShift([0,0]);setPreview(null)}}><TaskIcon category={target} level={preview?1:severity(task,today)}/></button></>}
 </div></div>;
}
export default function TaskOrganiser({tasks,setTasks,method,palette,day,compact=false,dailyPanel=false}){
 const [text,setText]=useState(""),[editing,setEditing]=useState(null),[showDone,setShowDone]=useState(false),[openCategory,setOpenCategory]=useState(null);
 const [lastDrag,setLastDrag]=useState(null);
 const [completedMode,setCompletedMode]=useState(()=>{try{return ["hide","grey","strike"].includes(localStorage.getItem("ft-task-completed-mode"))?localStorage.getItem("ft-task-completed-mode"):"hide"}catch{return "hide"}});

 useEffect(()=>{const sync=()=>{try{setCompletedMode(localStorage.getItem("ft-task-completed-mode")||"hide")}catch{}};window.addEventListener("ft-task-settings-changed",sync);return()=>window.removeEventListener("ft-task-settings-changed",sync)},[]);
 const [layout,setLayout]=useState(()=>{try{return localStorage.getItem("ft-task-layout")==="list"?"list":"grid"}catch{return "grid"}});
 useEffect(()=>{const sync=()=>{try{setLayout(localStorage.getItem("ft-task-layout")==="list"?"list":"grid")}catch{}};window.addEventListener("ft-task-layout-changed",sync);return()=>window.removeEventListener("ft-task-layout-changed",sync)},[]);
 const today=taskDay();
 const add=(e)=>{e.preventDefault();if(!text.trim())return;setTasks(p=>[newTask(text,"inbox",today),...p]);setText("")};
 const assign=(task,category)=>{const next=assignTask(task,category,today,category==="plan"&&task.category==="plan"?[task.preferred,task.deadline].filter(Boolean):[]);setTasks(p=>p.map(t=>t.id===task.id?next:t));if(["now","sort","plan"].includes(category))setEditing(next)};
 const dragAssign=(task,category)=>{const before=tasks.find(t=>t.id===task.id);const next=dragTaskAssignment(before,category,today);if(!before||next===before)return;setTasks(p=>p.map(t=>t.id===before.id?dragTaskAssignment(t,category,today):t));setLastDrag({before,after:next,category});};
 const undoDrag=()=>{if(!lastDrag)return;setTasks(p=>p.map(t=>undoDragTaskAssignment(t,lastDrag.before,lastDrag.after)));setLastDrag(null)};
 const complete=task=>setTasks(p=>p.map(t=>t.id===task.id?completeTask(t,today):t));
 const visible=taskQueueItems(compact?tasksForDay(tasks,day,today):tasks),sections=[{id:"inbox",label:"Tasks",color:"#94a3b8"},...TASK_CATEGORIES.filter(c=>c.id!=="shopping"&&(!compact||["now","plan","sort"].includes(c.id))).map(c=>({...c,label:({plan:"Later",sort:"Today",whenever:"Someday"})[c.id]||c.label})),...(!compact?[TASK_CATEGORIES.find(c=>c.id==="shopping")]:[])];
 const dropCategories=sections.filter(c=>c.id!=="inbox");
 const undoAvailable=lastDrag&&tasks.some(t=>t.id===lastDrag.after.id&&undoDragTaskAssignment(t,lastDrag.before,lastDrag.after)!==t);
 return <section className={"ft-task-organiser"+(dailyPanel?" ft-daily-task-panel":"")} style={{...designVariables(palette),"--task-bg":palette.frame,"--task-text":palette.text,"--task-grid":palette.grid,"--task-surface":palette.surface,"--task-muted":palette.muted}}>

 <div className={"ft-task-sections"+(!compact?" ft-task-layout-"+layout:"")}>{sections.map(c=>{const items=visible.filter(t=>(completedMode!=="hide"||!t.done)&&effectiveCategory(t,today)===c.id).sort((a,b)=>c.id==="inbox"||c.id==="shopping"?b.createdAt.localeCompare(a.createdAt):severity(b,today)-severity(a,today)||a.createdAt.localeCompare(b.createdAt));return <section key={c.id} className={"ft-task-section ft-task-section-"+c.id} data-task-section={c.id} style={{"--category-color":c.color}}><header><div className="ft-task-category-tab"><TaskIcon category={c.id} size={26}/><strong>{c.label}</strong></div><button className="ft-task-category-add" aria-label={"Add to "+c.label} onClick={()=>{const task=newTask("",c.id,compact?day:today);setEditing({...task,isNew:true})}}><Plus size={16}/></button></header>{(items.length?items.map(t=><TaskRow key={t.id} task={t} today={today} method={method} completedMode={completedMode} onAssign={category=>assign(t,category)} onDragAssign={category=>dragAssign(t,category)} dropCategories={dropCategories} palette={palette} onComplete={()=>complete(t)} onEdit={()=>setEditing(t)}/>):null)}</section>})}</div>
 {!compact&&!dailyPanel&&<RoutinesPanel tasks={tasks} setTasks={setTasks} day={day||today} Icon={RoutineIcon}/>}

 {lastDrag&&createPortal(<div className="ft-task-drag-notice" style={{...designVariables(palette),"--task-bg":palette.frame,"--task-text":palette.text,"--task-grid":palette.grid}}><span role="status">Moved to {dropCategories.find(c=>c.id===lastDrag.category)?.label||lastDrag.category}</span>{undoAvailable&&<button type="button" onClick={undoDrag}>Undo</button>}<button type="button" aria-label="Dismiss sorting message" onClick={()=>setLastDrag(null)}>×</button></div>,document.body)}
 {editing&&<TaskDetails key={editing.id} task={editing} palette={palette} onSaveNext={!!editing.isNew} onCancel={()=>setEditing(null)} onSave={(details,next)=>{setTasks(p=>editing.isNew?[updateTaskDetails(newTask(details.text,editing.category,editing.createdDay,editing.id),details,today),...p]:p.map(t=>t.id===editing.id?updateTaskDetails(t,details,today):t));setEditing(next?{...newTask("",editing.category,editing.createdDay),isNew:true}:null)}}/>}
 </section>;
}
