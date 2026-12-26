import React,{useEffect,useState} from "react";
import {Plane,Globe,Check,Upload,Undo2} from "lucide-react";
import {TRAVEL_KEY,TRAVEL_EVENT,readTravelRecords,saveTravelRecords,parseTravelImport,planTravelImport,flightMarks,durationMinutes,travelForDay,zonedParts,offsetLabel,zoneAt,observedZoneRecord} from "./travelTimeModel.js";
const duration=n=>Math.floor(n/60)+"h "+(n%60?Math.round(n%60)+"m":"");
const card=p=>({border:"1px solid "+p.grid,borderRadius:10,padding:10,display:"grid",gap:6,background:p.surface,color:p.text});
export function useTravel(){
 const [data,setData]=useState({rows:[],error:""});
 useEffect(()=>{const refresh=()=>{try{setData({rows:readTravelRecords(),error:""})}catch(e){setData({rows:[],error:e.message})}};refresh();const storage=e=>{if(e.key===TRAVEL_KEY||e.key===null)refresh()};window.addEventListener(TRAVEL_EVENT,refresh);window.addEventListener("storage",storage);return()=>{window.removeEventListener(TRAVEL_EVENT,refresh);window.removeEventListener("storage",storage)}},[]);
 return data;
}
function Stamp({stamp}){return <span style={{color:stamp.colour,fontWeight:600}}>{stamp.day} · {stamp.time} · {offsetLabel(stamp.offset)}</span>}
export function Flight({row,palette:p}){
 const [open,setOpen]=useState(false),marks=flightMarks(row),total=durationMinutes(row);
 return <article style={card(p)}><button type="button" onClick={()=>setOpen(v=>!v)} aria-expanded={open} style={{display:"flex",alignItems:"center",gap:8,color:p.text,background:"transparent",border:0,textAlign:"left"}}><Plane size={20}/><span style={{flex:1}}><b>{row.origin} → {row.destination}</b><br/><small>{row.number} · Scheduled · {duration(total)}</small></span><span>{open?"−":"+"}</span></button><small><Stamp stamp={marks[0]}/><br/><Stamp stamp={marks.at(-1)}/></small>
 {open&&<><small style={{color:p.muted}}>Elapsed-time scale · departure clock until arrival; arrival clock then changes. No estimated in-flight zone crossings.</small><div style={{position:"relative",height:Math.max(48,total*.6)+24,margin:"8px 0",fontSize:11}}><div aria-hidden="true" style={{position:"absolute",left:90,top:0,height:Math.max(48,total*.6),width:5,borderRadius:5,background:marks[0].colour}}/>{marks.map((mark,i)=><div key={i} style={{position:"absolute",top:mark.elapsed/total*Math.max(48,total*.6),left:0,right:0,display:"flex",alignItems:"center",gap:8,transform:"translateY(-50%)"}}><span style={{width:82,color:mark.colour,fontWeight:600}}>{mark.time} {offsetLabel(mark.offset)}</span><span style={{width:7,height:7,borderRadius:"50%",background:mark.colour}}/><span style={{color:p.muted}}>{i===0?"Departure":i===marks.length-1?"Arrival · "+mark.day:duration(mark.elapsed)}</span></div>)}</div>{row.seat&&<small>Seat {row.seat}</small>}{row.terminal&&<small>Terminal {row.terminal}</small>}{row.notes&&<small>{row.notes}</small>}</>}
 </article>
}
function TravelRow({row,palette}){return row.type==="flight"?<Flight row={row} palette={palette}/>:<article style={card(palette)}><b><Globe size={16}/> Time-zone change</b><Stamp stamp={zonedParts(row.atMs,row.zone)}/><small>{row.zone}</small></article>}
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
export default function TravelImport({palette:p}){
 const {rows,error:storageError}=useTravel(),[raw,setRaw]=useState(""),[preview,setPreview]=useState(null),[error,setError]=useState(""),[notice,setNotice]=useState(""),[undo,setUndo]=useState([]);
 const prepare=()=>{try{setPreview(planTravelImport(readTravelRecords(),parseTravelImport(raw)));setError("");setNotice("")}catch(e){setError(e.message);setPreview(null)}};
 const confirm=()=>{try{const existing=readTravelRecords(),latest=planTravelImport(existing,parseTravelImport(raw));if(JSON.stringify(latest)!==JSON.stringify(preview))throw Error("Records changed. Preview the import again.");const add=latest.filter(x=>x.status==="new").map(x=>x.row);saveTravelRecords([...existing,...add]);setUndo(add);setNotice("Imported "+add.length+" record(s). Existing records were not replaced.");setPreview(null);setRaw("")}catch(e){setError(e.message)}};
 const undoImport=()=>{try{const current=readTravelRecords(),same=new Map(undo.map(r=>[r.id,JSON.stringify(r)]));saveTravelRecords(current.filter(r=>same.get(r.id)!==JSON.stringify(r)));setUndo([]);setNotice("Last import undone. Any subsequently changed records were kept.")}catch(e){setError(e.message)}};
 const file=async e=>{try{const f=e.target.files?.[0];if(!f)return;if(f.size>250000)throw Error("Import is too large.");setRaw(await f.text());setPreview(null);setError("")}catch(e){setError(e.message)}};
 const exportRecords=()=>{const blob=new Blob([JSON.stringify({format:"friendshiptree-import",version:1,records:rows},null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="friendshiptree-travel.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 return <section style={{display:"grid",gap:10}}><DeviceZoneSuggestion palette={p} rows={rows}/><small>Paste a FriendshipTree import from ChatGPT, or select its JSON file. Version 1 currently supports flights and time-zone changes. Travel records are included in planner sync when enabled on both devices. Export a copy for additional protection.</small><label style={{display:"grid",gap:5}}><span><Upload size={16}/> Import file</span><input type="file" accept=".json,application/json" onChange={file}/></label><textarea aria-label="FriendshipTree import JSON" rows={6} value={raw} onChange={e=>{setRaw(e.target.value);setPreview(null)}} placeholder="Paste import JSON here"/><button type="button" className="ft-task-primary" disabled={!raw.trim()||!!storageError} onClick={prepare}>Preview import</button>
 {preview&&<section style={{...card(p),border:"2px solid #e8ce39"}}><strong>Review import</strong>{preview.map(({row,status})=><div key={row.id}><small style={{color:status==="new"?"#45bd65":status==="conflict"?"#f28b30":p.muted}}>{status==="new"?"New":status==="duplicate"?"Already imported":"Conflict · will not replace"}</small><TravelRow row={row} palette={p}/></div>)}<button type="button" className="ft-task-primary" disabled={!preview.some(x=>x.status==="new")} onClick={confirm}><Check size={18}/> Confirm new records</button></section>}
 {(error||storageError)&&<p role="alert">{error||storageError}</p>}{notice&&<small role="status">{notice}</small>}{undo.length>0&&<button type="button" onClick={undoImport}><Undo2 size={16}/> Undo last import</button>}
 {rows.length>0&&<><button type="button" onClick={exportRecords}>Export travel records</button><strong>Saved travel</strong>{rows.slice().sort((a,b)=>(a.startMs??a.atMs)-(b.startMs??b.atMs)).map(row=><TravelRow key={row.id} row={row} palette={p}/>)}</>}
 </section>
}
