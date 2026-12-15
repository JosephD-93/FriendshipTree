import {SymptomDaily,SymptomIcon} from "./SymptomDaily.jsx";
import {DesignDialogHeader,DesignButton} from "./DesignControls.jsx";
import React,{useState} from "react";
import {designVariables} from "./appearance.js";
import {createPortal} from "react-dom";
import {CalendarPlus,ListTodo,BookOpen,Camera,ShoppingCart,X,Plus,Film,Apple} from "lucide-react";
import {AddLogIcon} from "./LogControls.jsx";
import {SchoolDayTemplatePanel} from "./SchoolDayTemplates.jsx";
import {TaskDetails} from "./TaskOrganiser.jsx";
import {newTask,shoppingTaskTexts,taskDay} from "./taskOrganiser.js";
import "./TaskOrganiser.css";
import CalendarPhotoImport from "./CalendarPhotoImport.jsx";
import WatchJournal from "./WatchJournal.jsx";
import QuickFoodDrink from "./QuickFoodDrink.jsx";
class TaskEditorBoundary extends React.Component{
 constructor(props){super(props);this.state={error:null}}
 static getDerivedStateFromError(error){return {error}}
 componentDidCatch(error){console.error("Calendar task editor failed",error)}
 render(){return this.state.error?<div role="alert" className="ft-task-editor-fields"><strong>Could not open the task editor</strong><small>{this.state.error?.message||String(this.state.error)}</small><button type="button" onClick={this.props.onBack}>Back to Add menu</button></div>:this.props.children}
}
const options=[["event","Event",CalendarPlus],["food","Add food or drink",Apple],["symptom","Symptoms & medication",SymptomIcon],["school","Work timetable",BookOpen],["task","Task",ListTodo],["journal","Journal entry",BookOpen],["photo","Photo journal",Camera],["watch","Film or series",Film],["shopping","Shopping item",ShoppingCart]];
export default function CalendarAddMenu({day,onClose,onEvent,onTaskSave,onShopping,onText,onPhoto,palette,onSchoolDays}){
 const [kind,setKind]=useState(null),[text,setText]=useState(""),[date,setDate]=useState(day||taskDay()),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [task,setTask]=useState(null),[rows,setRows]=useState([{name:"",amount:""}]);
 const shoppingTexts=shoppingTaskTexts(rows);
 const changeRow=(index,key,value)=>setRows(prev=>prev.map((r,i)=>i===index?{...r,[key]:value}:r));
 const continueShopping=()=>setRows(prev=>[...prev,{name:"",amount:""}]);
 const startTask=()=>{try{const target=date||day||taskDay();setError("");setTask({...newTask("","plan",target),preferred:target,scheduledDay:target});setKind("task")}catch(e){setError("Could not start task: "+(e?.message||String(e)))}};
 const backToMenu=()=>{setTask(null);setKind(null);setError("")};
 const submitShopping=async(e,next=false)=>{e.preventDefault();if(!date||!shoppingTexts.length||busy)return;setBusy(true);try{await onShopping(date,shoppingTexts);if(next){setRows([{name:"",amount:""}]);setBusy(false)}else onClose()}catch(e){setError(e.message||"Shopping items could not be saved");setBusy(false)}};
 const submit=async e=>{e.preventDefault();if(!text.trim())return;await onText(kind,date,text.trim());onClose()};
 return createPortal(<div className="ft-task-overlay" onPointerDown={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()} onTouchStart={e=>e.stopPropagation()} onTouchEnd={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();if(e.target===e.currentTarget&&!busy)onClose()}} style={{...designVariables(palette),"--task-bg":palette.frame,"--task-text":palette.text,"--task-grid":palette.grid,"--task-surface":palette.surface,"--task-muted":palette.muted}}><section className="ft-task-dialog ft-design-dialog" role="dialog" aria-label={task?"Add task":"Add to calendar"}><DesignDialogHeader palette={palette} title={task?"Add task":kind?options.find(o=>o[0]===kind)?.[1]:"Add to calendar"} onClose={onClose}/>{!task&&<label>Date <input type="date" value={date} onChange={e=>setDate(e.target.value)} required/></label>}
 {task?<TaskEditorBoundary key={task.id} onBack={backToMenu}><TaskDetails embedded task={task} palette={palette} onSaveNext onCancel={backToMenu} onSave={async(details,next)=>{try{await onTaskSave(task,details);if(next)startTask();else onClose()}catch(e){setError(e?.message||"Task could not be saved")}}}/></TaskEditorBoundary>:!kind?options.map(([id,label,Icon])=><DesignButton palette={palette} style={{justifyContent:"flex-start"}} className="ft-calendar-add-option" key={id} aria-label={id==="task"?"Add task":label} onClick={e=>{e.stopPropagation();if(id==="event"){if(date){onEvent(date);onClose()}}else if(id==="task"){startTask()}else setKind(id)}}><AddLogIcon icon={id==="symptom"?({size})=><SymptomIcon kind="headache" size={size}/>:Icon}/>{label}</DesignButton>):kind==="symptom"?<SymptomDaily key={date} day={date}/>:kind==="food"?<QuickFoodDrink key={date} day={date} palette={palette} initialOpen/>:kind==="school"?<SchoolDayTemplatePanel key={date} day={date} palette={palette} onApply={onSchoolDays} onSaved={onClose}/>:kind==="watch"?<WatchJournal key={date} day={date} palette={palette} addOnly onSaved={onClose}/>:kind==="photo"?<CalendarPhotoImport day={date} onPhoto={onPhoto} onSaved={onClose}/>:kind==="shopping"?<form onSubmit={submitShopping} style={{display:"grid",gap:8}}><div className="ft-shopping-rows">{rows.map((row,i)=><div className="ft-shopping-entry" key={i}><input autoFocus={i===rows.length-1} aria-label={"Shopping item "+(i+1)} placeholder="Item" value={row.name} onChange={e=>changeRow(i,"name",e.target.value)}/><input aria-label={"Amount for item "+(i+1)+" (optional)"} placeholder="e.g. 300g" value={row.amount} onChange={e=>changeRow(i,"amount",e.target.value)}/></div>)}</div><button type="button" className="ft-shopping-continue" aria-label="Continue adding shopping items" disabled={busy||!rows.at(-1).name.trim()} onClick={e=>submitShopping(e,true)}>More <span aria-hidden="true">↓</span></button><button className="ft-task-primary" disabled={busy||!date||!shoppingTexts.length}>Save {shoppingTexts.length>1?shoppingTexts.length+" items":"item"}</button></form>:<form onSubmit={submit} style={{display:"grid",gap:8}}><textarea autoFocus rows={kind==="journal"?5:2} value={text} onChange={e=>setText(e.target.value)} placeholder={kind==="journal"?"What happened today?":"Add "+kind} required/><button className="ft-task-primary" disabled={!text.trim()||!date}>Save</button></form>}
 {error&&<p role="alert">{error}</p>}</section></div>,document.body);
}
