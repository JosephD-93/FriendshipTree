import AIImportInbox from "./AIImportInbox.jsx";
import {persistedImportMatches} from "./aiInboxModel.js";
import React,{useEffect,useState} from "react";
import {Plane,Globe,Check,Upload,Undo2,TrainFront,BedDouble,CalendarClock,ListTodo} from "lucide-react";
import {parseMixedImport,planMixedImport,isTaskImport,isTravelImport,applyTravelImportPlan,flightDiscrepancy} from "./mixedImportModel.js";
import {isExtendedImport,readExtendedImportState,extendedAdditions} from "./extendedImportModel.js";
import {readFoodLibrary,saveFoodLibrary} from "./foodLibrary.js";
import {RECIPE_FIELDS} from "./recipeNutrition.js";
import {saveQuickLogs,validLog} from "./quickLog.js";
import {readGymRoutines,saveGymRoutines} from "./gymRoutines.js";
import {TRAVEL_KEY,TRAVEL_EVENT,readTravelRecords,saveTravelRecords,parseTravelImport,planTravelImport,flightMarks,durationMinutes,travelForDay,zonedParts,offsetLabel,zoneAt,observedZoneRecord,flightStatus,updateFlightTimes,localFlightInstant,normaliseRecord,isItinerary} from "./travelTimeModel.js";
const duration=n=>Math.floor(n/60)+"h "+(n%60?Math.round(n%60)+"m":"");
const card=p=>({border:"1px solid "+p.grid,borderRadius:10,padding:10,display:"grid",gap:6,background:p.surface,color:p.text});
export function useTravel(){
 const [data,setData]=useState({rows:[],error:""});
 useEffect(()=>{const refresh=()=>{try{setData({rows:readTravelRecords(),error:""})}catch(e){setData({rows:[],error:e.message})}};refresh();const storage=e=>{if(e.key===TRAVEL_KEY||e.key===null)refresh()};window.addEventListener(TRAVEL_EVENT,refresh);window.addEventListener("storage",storage);return()=>{window.removeEventListener(TRAVEL_EVENT,refresh);window.removeEventListener("storage",storage)}},[]);
 return data;
}
function Stamp({stamp}){return <span style={{color:stamp.colour,fontWeight:600}}>{stamp.day} · {stamp.time} · {offsetLabel(stamp.offset)}</span>}
function ActualFlightEditor({row,palette:p,onClose}){
 const [expected]=useState(row);
 const [departure,setDeparture]=useState(row.actualDeparture||""),[arrival,setArrival]=useState(row.actualArrival||""),[error,setError]=useState("");
 let projected=null;try{projected=normaliseRecord({...expected,actualDeparture:localFlightInstant(departure,expected.departureZone),actualArrival:localFlightInstant(arrival,expected.arrivalZone)})}catch{}
 const save=()=>{try{saveTravelRecords(updateFlightTimes(readTravelRecords(),expected,departure,arrival));onClose()}catch(e){setError(e.message)}};
 const field=(name,value,setValue,scheduled,zone)=><div style={{display:"grid",gap:4}}><label>{name} · {zone}<input aria-label={name+" local time"} type="datetime-local" value={value.slice(0,16)} onChange={e=>setValue(e.target.value)} style={{width:"100%",boxSizing:"border-box"}}/></label><label style={{fontSize:11}}>UTC offset (optional; for repeated clock hours)<input aria-label={name+" UTC offset"} value={value.slice(16)} disabled={!value} placeholder="Auto" onChange={e=>setValue(value.slice(0,16)+e.target.value)} style={{width:"100%",boxSizing:"border-box"}}/></label><small>Scheduled: {scheduled.replace("T"," ")}</small><div style={{display:"flex",gap:6}}><button type="button" onClick={()=>setValue(scheduled)}>Use scheduled</button><button type="button" onClick={()=>setValue("")}>Clear actual</button></div></div>;
 return <section aria-label="Edit actual flight times" style={{...card(p),borderColor:"#e8ce39"}}><strong>Actual flight times</strong><small>Enter airport-local dates and times. Blank means not yet recorded. An unrecorded arrival is estimated from the departure delay.</small>{field("Actual departure",departure,setDeparture,expected.departure,expected.departureZone)}{field("Actual arrival",arrival,setArrival,expected.arrival,expected.arrivalZone)}{projected&&<small>{flightStatus(projected)} · {duration(durationMinutes(projected))}<br/>Arrival: <Stamp stamp={zonedParts(projected.endMs,projected.arrivalZone)}/></small>}{error&&<small role="alert">{error}</small>}<div style={{display:"flex",gap:6}}><button type="button" onClick={onClose}>Cancel</button><button type="button" className="ft-task-primary" onClick={save} style={{flex:1}}><Check size={16}/> Save actual times</button></div></section>;
}
export function Flight({row,palette:p,editable=true}){
 const [open,setOpen]=useState(false),[editing,setEditing]=useState(false),marks=flightMarks(row),total=durationMinutes(row),difference=flightDiscrepancy(row);
 return <article style={card(p)}><button type="button" onClick={()=>setOpen(v=>!v)} aria-expanded={open} style={{display:"flex",alignItems:"center",gap:8,color:p.text,background:"transparent",border:0,textAlign:"left"}}><Plane size={20}/><span style={{flex:1}}><b>{row.origin} → {row.destination}</b><br/><small>{row.number} · {flightStatus(row)} · {duration(total)}</small></span><span>{open?"−":"+"}</span></button><small><Stamp stamp={marks[0]}/><br/><Stamp stamp={marks.at(-1)}/></small>
 {(row.actualDeparture||row.actualArrival)&&<div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{[["Departure",difference.departure],["Arrival",difference.arrival]].filter(([,v])=>v!==null).map(([label,v])=><small key={label} style={{border:"1px solid "+(Math.abs(v)>=5?"#f28b30":p.grid),padding:"3px 6px",borderRadius:8}}>{label}: {v===0?"on time":Math.abs(v)+" min "+(v>0?"late":"early")}</small>)}</div>}{(row.actualDeparture||row.actualArrival)&&<small style={{color:p.muted}}>Scheduled: {row.departure.replace("T"," ")} → {row.arrival.replace("T"," ")} · {duration((Date.parse(row.arrival)-Date.parse(row.departure))/60000)}</small>}{editable&&!editing&&<button type="button" onClick={()=>setEditing(true)}>Edit actual times</button>}{editing&&<ActualFlightEditor row={row} palette={p} onClose={()=>setEditing(false)}/>}
 {open&&<><small style={{color:p.muted}}>Elapsed-time scale · departure clock until arrival; arrival clock then changes. No estimated in-flight zone crossings.</small><div style={{position:"relative",height:Math.max(48,total*.6)+24,margin:"8px 0",fontSize:11}}><div aria-hidden="true" style={{position:"absolute",left:90,top:0,height:Math.max(48,total*.6),width:5,borderRadius:5,background:marks[0].colour}}/>{marks.map((mark,i)=><div key={i} style={{position:"absolute",top:mark.elapsed/total*Math.max(48,total*.6),left:0,right:0,display:"flex",alignItems:"center",gap:8,transform:"translateY(-50%)"}}><span style={{width:82,color:mark.colour,fontWeight:600}}>{mark.time} {offsetLabel(mark.offset)}</span><span style={{width:7,height:7,borderRadius:"50%",background:mark.colour}}/><span style={{color:p.muted}}>{i===0?"Departure":i===marks.length-1?"Arrival · "+mark.day:duration(mark.elapsed)}</span></div>)}</div>{row.seat&&<small>Seat {row.seat}</small>}{row.terminal&&<small>Terminal {row.terminal}</small>}{row.notes&&<small>{row.notes}</small>}</>}
 </article>
}
export function ItineraryIcon({type,size=18}){const Icon=type==="hotel"?BedDouble:type==="train"?TrainFront:CalendarClock;return <Icon size={size}/>}
export function ItineraryBooking({row,palette:p,editable=false}){const [error,setError]=useState("");const remove=()=>{try{if(!window.confirm("Remove this planned booking?"))return;const rows=readTravelRecords(),current=rows.find(r=>r.id===row.id);if(!current||JSON.stringify(current)!==JSON.stringify(row))throw Error("Booking has changed. Reopen details.");saveTravelRecords(rows.filter(r=>r.id!==row.id));}catch(e){setError(e.message)}};return <article style={card(p)}><div style={{display:"flex",alignItems:"center",gap:8}}><ItineraryIcon type={row.type}/><strong>{row.title}</strong></div><small>Planned {row.type==="hotel"?"hotel reservation":row.type==="train"?"train journey":"activity"} · {duration(durationMinutes(row))}</small><small><Stamp stamp={zonedParts(row.startMs,row.startZone)}/><br/><Stamp stamp={zonedParts(row.endMs,row.endZone)}/></small>{row.origin&&<small>{row.origin} → {row.destination}</small>}{row.location&&<small>{row.location}</small>}{row.notes&&<small>{row.notes}</small>}{editable&&<button type="button" onClick={remove}>Remove planned booking</button>}{error&&<small role="alert">{error}</small>}</article>}
function TravelRow({row,palette,editable=true}){return row.type==="flight"?<Flight row={row} palette={palette} editable={editable}/>:isItinerary(row)?<ItineraryBooking row={row} palette={palette} editable={editable}/>:<article style={card(palette)}><b><Globe size={16}/> Time-zone change</b><Stamp stamp={zonedParts(row.atMs,row.zone)}/><small>{row.zone}</small></article>}
function ExtendedImportPreview({row,palette:p}){
 return <article style={card(p)}><strong>{row.name}</strong>{row.type==="food"?<><small>{row.at} · {row.mealCategory}</small>{Object.keys(row.nutrition).length?<><small>{row.nutritionEstimated?"Estimated":"Supplied"} nutrition · {row.nutritionSource}</small><div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:3}}>{Object.entries(row.nutrition).map(([key,n])=><small key={key}>{RECIPE_FIELDS.find(f=>f[0]===key)?.[1]||key}: {n} {RECIPE_FIELDS.find(f=>f[0]===key)?.[2]||""}</small>)}</div></>:<small>No nutrient values supplied.</small>}</>:row.type==="recipe"?<><small>{row.servings} servings · nutrition not calculated until ingredients are matched.</small>{row.ingredients.map((i,n)=><small key={n}>{i.amount} {i.unit} {i.name}</small>)}</>:row.type==="workout"?<><small>Reusable gym routine · {row.restSeconds}s rest target · {row.step} kg increment</small>{row.exercises.map((e,n)=><small key={n}>{e.name} · {e.reps} reps · {e.loadType==="bodyweight"?"bodyweight":e.kg+" kg"+(e.loadType==="assisted"?" assistance":"")}</small>)}<small>Not a completed session.</small></>:<><small>New daily habit tracker; no completion history or points added.</small>{row.habits.map(h=><small key={h.label}>{h.label} · {h.target} {h.unit}</small>)}</>}</article>;
}
export function DailyTravelSummary({day,palette:p}){
 const {rows,error}=useTravel(),list=travelForDay(rows,day);
 if(error)return <small role="alert">Travel records could not be read: {error}</small>;
 if(!list.length)return null;
 return <section aria-label="Travel on this day" style={{display:"grid",gap:6,padding:"6px 10px"}}><small style={{color:p.muted}}>Travel · elapsed-time view</small>{list.map(row=><TravelRow key={row.id} row={row} palette={p}/>)}</section>;
}
export function DeviceZoneSuggestion({palette:p,rows}){
 const [device,setDevice]=useState(()=>({zone:Intl.DateTimeFormat().resolvedOptions().timeZone,at:Date.now()})),[error,setError]=useState(""),[dismissed,setDismissed]=useState("");
 useEffect(()=>{const refresh=()=>setDevice({zone:Intl.DateTimeFormat().resolvedOptions().timeZone,at:Date.now()});window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);const timer=setInterval(refresh,60000);return()=>{window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);clearInterval(timer)}},[]);
 if(!device.zone)return null;
 const expected=zoneAt(rows,device.at),observed=zonedParts(device.at,device.zone),predicted=zonedParts(device.at,expected);
 if(observed.offset===predicted.offset||dismissed===device.zone)return null;
 const confirm=()=>{try{const row=observedZoneRecord(device.zone,device.at),existing=readTravelRecords();if(existing.some(r=>r.id===row.id))throw Error("A time-zone change already exists at this time.");saveTravelRecords([...existing,row]);setError("")}catch(e){setError(e.message)}};
 return <section style={{...card(p),borderColor:observed.colour}}><small>Phone detected a different time zone</small><Stamp stamp={observed}/><small>Expected {expected} · {offsetLabel(predicted.offset)}. Confirm only if this is your actual location. The observation time is not a flight arrival time.</small><div style={{display:"flex",gap:6}}><button type="button" onClick={confirm}><Check size={16}/> Confirm change</button><button type="button" onClick={()=>setDismissed(device.zone)}>Dismiss</button></div>{error&&<small role="alert">{error}</small>}</section>;
}
export default function TravelImport({palette:p,tasks=[],onImportTasks,onImportHabits,habitLists,inboxOnly=false}){
 const {rows,error:storageError}=useTravel(),[raw,setRaw]=useState(""),[preview,setPreview]=useState(null),[error,setError]=useState(""),[notice,setNotice]=useState(""),[undo,setUndo]=useState([]),[advanced,setAdvanced]=useState(false),[messageId,setMessageId]=useState(null),[archiveReady,setArchiveReady]=useState(false),[approvedId,setApprovedId]=useState(null),[savingTasks,setSavingTasks]=useState(false),[savingExtra,setSavingExtra]=useState(false);
 const localState=records=>{const ext=readExtendedImportState(localStorage,records);if(ext.habit&&Array.isArray(habitLists))ext.habit=habitLists;return ext};
 const makePlan=(value,existing=readTravelRecords())=>{const records=parseMixedImport(value);return planMixedImport(existing,tasks,records,localState(records))};
 const prepare=()=>{try{setPreview(makePlan(raw));setError("");setNotice("")}catch(e){setError(e.message);setPreview(null)}};
 const approve=()=>{if(inboxOnly&&messageId)setApprovedId(messageId)};
 const checkGroup=filter=>{const latest=makePlan(raw).filter(filter),prior=preview.filter(filter);if(JSON.stringify(latest)!==JSON.stringify(prior))throw Error("Records changed. Preview the import again.");return latest};
 const confirm=()=>{try{
  const existing=readTravelRecords(),latest=checkGroup(x=>isTravelImport(x.row));
  const add=latest.filter(x=>x.status==="new").map(x=>x.row),updates=latest.filter(x=>x.status==="update");
  if(!add.length&&!updates.length)return;
  const next=applyTravelImportPlan(existing,latest);saveTravelRecords(next);approve();
  setUndo(updates.length?[]:add);setNotice("Imported "+add.length+" travel record(s); applied "+updates.length+" actual flight time update(s). Original bookings retained.");
  setPreview(makePlan(raw,next));setError("");
 }catch(e){setError(e.message)}};
 const confirmTasks=async()=>{if(savingTasks)return;setSavingTasks(true);try{
  if(!onImportTasks)throw Error("Task import is unavailable in this window.");
  const latest=checkGroup(x=>isTaskImport(x.row)),add=latest.filter(x=>x.status==="new").map(x=>x.row);
  if(!add.length)return;
  await onImportTasks(add);approve();setPreview(old=>old.map(x=>add.some(r=>r.id===x.row.id)?{...x,status:"duplicate"}:x));setNotice("Added "+add.length+" tasks or shopping items.");setError("");
 }catch(e){setError(e.message)}finally{setSavingTasks(false)}};
 const confirmExtra=async type=>{if(savingExtra)return;setSavingExtra(true);try{
  const latest=checkGroup(x=>x.row.type===type),rows=latest.filter(x=>x.status==="new").map(x=>x.row);
  if(!rows.length)return;
  const state=localState(rows),add=extendedAdditions(rows,state);
  if(type==="food"){const existing=state.food;if(!existing.every(validLog)||!add.every(validLog))throw Error("Food logs require review.");saveQuickLogs([...add,...existing].sort((a,b)=>b.timestamp-a.timestamp));}
  else if(type==="recipe"){const library=readFoodLibrary();saveFoodLibrary({...library,presets:[...library.presets,...add]});}
  else if(type==="workout")saveGymRoutines([...readGymRoutines(),...add]);
  else if(type==="habit"){if(!onImportHabits)throw Error("Habit import unavailable in this window.");await onImportHabits(add);}
  else throw Error("Unsupported import.");
  approve();setPreview(old=>old.map(x=>rows.some(r=>r.id===x.row.id)?{...x,status:"duplicate"}:x));setNotice("Added "+add.length+" "+({food:"food log(s)",recipe:"recipe(s)",workout:"workout routine(s)",habit:"habit list(s)"}[type])+".");setError("");
 }catch(e){setError(e.message)}finally{setSavingExtra(false)}};

 useEffect(()=>{if(!inboxOnly||!messageId||!raw){setArchiveReady(false);return;}const check=()=>setArchiveReady(persistedImportMatches(raw,localStorage));check();const timer=setInterval(check,1000);return()=>clearInterval(timer);},[inboxOnly,messageId,raw,rows,tasks,preview]);
 const clearPreview=()=>{setRaw("");setPreview(null);setMessageId(null);setApprovedId(null);setArchiveReady(false);setAdvanced(false);};
 const undoImport=()=>{try{const current=readTravelRecords(),same=new Map(undo.map(r=>[r.id,JSON.stringify(r)]));saveTravelRecords(current.filter(r=>same.get(r.id)!==JSON.stringify(r)));setUndo([]);setPreview(null);setNotice("Last travel import undone. Any subsequently changed records were kept.")}catch(e){setError(e.message)}};
 const file=async e=>{try{const f=e.target.files?.[0];if(!f)return;if(f.size>250000)throw Error("Import is too large.");setRaw(await f.text());setPreview(null);setError("")}catch(e){setError(e.message)}};
 const exportRecords=()=>{const blob=new Blob([JSON.stringify({format:"friendshiptree-import",version:2,records:rows},null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="friendshiptree-travel.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 return <section style={{display:"grid",gap:10}}>{inboxOnly&&<AIImportInbox palette={p} standalone archiveReady={archiveReady?messageId:null} approvedId={approvedId} approvedRaw={raw} onReset={clearPreview} onArchived={id=>{if(id===messageId){clearPreview();setNotice("Import saved and message archived.");}}} onLoad={(payload,id)=>{try{const next=makePlan(payload);if(raw.trim()&&!window.confirm("Replace the current unconfirmed import preview?"))return;setRaw(payload);setPreview(next);setMessageId(id);setApprovedId(null);setArchiveReady(false);setError("");setNotice("Received from AI inbox. Review and confirm below.");}catch(e){setError(e.message)}}}/>} {!inboxOnly&&<><DeviceZoneSuggestion palette={p} rows={rows}/><small>Paste a FriendshipTree import from ChatGPT, or select its JSON file. Supports travel, tasks, shopping, food, recipes, gym routines and habit lists. All changes require confirmation. Travel bookings are planned records; workout routines and habit targets are not completed activity.</small><label style={{display:"grid",gap:5}}><span><Upload size={16}/> Import file</span><input type="file" accept=".json,application/json" onChange={file}/></label><textarea aria-label="FriendshipTree import JSON" rows={6} value={raw} onChange={e=>{setRaw(e.target.value);setPreview(null)}} placeholder="Paste import JSON here"/><button type="button" className="ft-task-primary" disabled={!raw.trim()||!!storageError} onClick={prepare}>Preview import</button></>}
 {inboxOnly&&raw&&<><button type="button" aria-expanded={advanced} onClick={()=>setAdvanced(v=>!v)}>{advanced?"Hide":"Show"} import JSON</button>{advanced&&<textarea aria-label="Received import JSON" readOnly rows={5} value={raw}/>}</>}
 {preview&&<section style={{...card(p),border:"2px solid #e8ce39"}}><strong>Review import</strong>{preview.map(({row,status,replacement})=><div key={row.id}><small style={{color:status==="new"||status==="update"?"#45bd65":status==="conflict"?"#f28b30":p.muted}}>{status==="new"?"New":status==="update"?"Actual times to review":status==="duplicate"?"Already imported":"Conflict · will not replace"}</small>{isTaskImport(row)?<article style={card(p)}><strong><ListTodo size={16}/> {row.text}</strong><small>{row.type==="shopping"?"Shopping list · ":""}{row.day}{row.time?" · "+row.time+" · "+row.durationMinutes+" min":""}{row.deadline?" · due "+row.deadline:""}</small>{row.notes&&<small>{row.notes}</small>}</article>:isExtendedImport(row)?<ExtendedImportPreview row={row} palette={p}/>:<TravelRow row={replacement||row} palette={p} editable={false}/>}</div>)}
 {preview.some(x=>isTravelImport(x.row)&&["new","update"].includes(x.status))&&<button type="button" className="ft-task-primary" disabled={savingTasks||savingExtra} onClick={confirm}><Check size={18}/> Confirm travel bookings and actual times</button>}
 {preview.some(x=>isTaskImport(x.row)&&x.status==="new")&&<button type="button" className="ft-task-primary" disabled={!onImportTasks||savingTasks||savingExtra} onClick={confirmTasks}><Check size={18}/> Confirm tasks and shopping</button>}
 {["food","recipe","workout","habit"].map(type=>preview.some(x=>x.row.type===type&&x.status==="new")&&<button type="button" key={type} className="ft-task-primary" disabled={savingTasks||savingExtra||type==="habit"&&!onImportHabits} onClick={()=>confirmExtra(type)}><Check size={18}/> Confirm {({food:"food logs",recipe:"recipes",workout:"workout routines",habit:"habit lists"})[type]}</button>)}
 </section>}

 {(error||storageError)&&<p role="alert">{error||storageError}</p>}{notice&&<small role="status">{notice}</small>}{!inboxOnly&&undo.length>0&&<button type="button" onClick={undoImport}><Undo2 size={16}/> Undo last travel import</button>}
 {!inboxOnly&&rows.length>0&&<><button type="button" onClick={exportRecords}>Export travel records</button><strong>Saved travel</strong>{rows.slice().sort((a,b)=>(a.startMs??a.atMs)-(b.startMs??b.atMs)).map(row=><TravelRow key={row.id} row={row} palette={p}/>)}</>}
 </section>
}
