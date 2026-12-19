import React,{useState,useEffect} from "react";
import {Footprints,Bike,CarFront,Bus,TrainFront,Route,Activity,Link2} from "lucide-react";
import {JOURNEY_MODES} from "./adventureModel.js";
import {journeyEndpoints} from "./adventureEdits.js";
import {weekTime} from "./calendarWeek.js";
import RailJourneyImport from "./RailJourneyImport.jsx";
import {railMinute,railTime} from "./railJourneyModel.js";
const icons={walking:Footprints,running:Activity,cycling:Bike,car:CarFront,bus:Bus,train:TrainFront,vehicle:Route,unknown:Route};
export default function JourneyRecordEditor({day,points=[],record,rows,stays,places,onSave,onClose,onJoin,onUndo,joining,formId,editorKey,onDraftStatus}){
 const j=record.journey,combined=rows.length>1,ends=journeyEndpoints(combined?{...record,from:"",to:"",start:Math.min(...rows.map(r=>r.start)),end:Math.max(...rows.map(r=>r.end)),points:rows.flatMap(r=>r.points||[])}:record,stays,places);
 const [initial]=useState(()=>({kind:j?"journey":record.gap?"journey":"stay",mode:j?record.mode:"unknown",name:record.gap?"":record.name||"",placeId:record.placeId||"",start:Math.min(...rows.map(r=>r.start)),end:Math.max(...rows.map(r=>r.end)),...ends}));
 const [draft,setDraft]=useState(initial);
 const dirty=Object.keys(initial).some(k=>draft[k]!==initial[k]),valid=draft.kind==="journey"?Number.isInteger(draft.start)&&Number.isInteger(draft.end)&&draft.start>=0&&draft.end<=1440&&draft.start<draft.end:!!draft.name.trim();
 useEffect(()=>{onDraftStatus?.({key:editorKey,dirty:dirty||combined,valid})},[editorKey,dirty,combined,valid,onDraftStatus]);
 const update=(key,value)=>setDraft(d=>({...d,[key]:value,...(["from","to","start","end","mode"].includes(key)?{railService:null}:{})}));
 return <form id={formId} className="ft-location-edit ft-adventure-inline-editor" aria-label="Journey details" onSubmit={e=>{e.preventDefault();if(valid)onSave(draft)}}>
 <div className="ft-location-row"><strong>{combined?"Combine records":draft.kind==="journey"?"Edit journey":"Edit location"}</strong>{!dirty&&!combined&&!record.manualEdit&&!record.corrected&&!record.gap&&valid&&<button type="submit" className="ft-adventure-confirm-current">Confirm as shown</button>}</div>
 <small>{weekTime(Math.min(...rows.map(r=>r.start)))}–{weekTime(Math.max(...rows.map(r=>r.end)))}{combined?" · "+rows.length+" records":""}</small>
 {(record.gap||combined)&&<div className="ft-location-row">{["journey","stay"].map(k=><button type="button" key={k} aria-pressed={draft.kind===k} onClick={()=>update("kind",k)}>{k==="journey"?"One journey":"One stay"}</button>)}</div>}
 {draft.kind==="journey"?<>
 <small>{record.corrected?"Confirmed":record.source==="google-maps-timeline"?"Imported Google Maps classification":record.learned?"Suggested from previous confirmations":record.evidence?"Suggested · "+record.evidence:"How did you travel?"}</small>
 <div className="ft-journey-mode-grid">{Object.entries(JOURNEY_MODES).map(([mode,label])=>{const Icon=icons[mode]||Route;return <button type="button" key={mode} aria-pressed={draft.mode===mode} onClick={()=>update("mode",mode)}><Icon size={22}/><span>{label}</span></button>})}</div>
 <div className="ft-journey-endpoints"><label>From<input value={draft.from||""} onChange={e=>update("from",e.target.value)} placeholder="Unknown"/></label><label>To<input value={draft.to||""} onChange={e=>update("to",e.target.value)} placeholder="Unknown"/></label></div>
 {!combined&&<div className="ft-journey-endpoints"><label>Departure<input type="time" value={draft.start===null?"":railTime(draft.start)} onChange={e=>update("start",railMinute(e.target.value))}/></label><label>Arrival<input type="time" value={draft.end===null?"":railTime(draft.end)} onChange={e=>update("end",railMinute(e.target.value))}/></label></div>}
 {draft.mode==="train"&&!combined&&<RailJourneyImport day={day} record={record} stays={stays} points={points} from={draft.from} to={draft.to} start={draft.start??initial.start} end={draft.end??initial.end} onSelect={c=>setDraft(d=>({...d,from:c.from,to:c.to,start:c.start,end:c.end,railService:{rid:c.rid,toc:c.toc,fromCode:c.fromCode,toCode:c.toCode,actual:true}}))}/>}
 </>:<><label>Saved location<select value={draft.placeId} onChange={e=>{const p=places.find(p=>p.id===e.target.value);setDraft(d=>({...d,placeId:e.target.value,name:p?.name||d.name}))}}><option value="">This record only</option>{places.filter(p=>p.status==="recognised").map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Location name on this record<input value={draft.name} onChange={e=>update("name",e.target.value)}/></label><small>Does not rename the saved location everywhere.</small></>}
 {combined&&rows.some(r=>!r.journey&&!r.gap)&&<small>Includes location stays. Only confirm if the entire selected interval belongs together.</small>}
 {!combined&&<button type="button" onClick={onJoin}><Link2 size={16}/> {joining?"Cancel joining":"Join with another record"}</button>}
 {record.manualEdit&&!combined&&<button type="button" onClick={onUndo}>Undo correction</button>}
 {j&&!combined&&<details><summary>Recorded details</summary><small>{Number.isFinite(record.distance)?(record.distance/1000).toFixed(2)+" km observed":"Distance unavailable"}{Number.isFinite(record.averageSpeed)?" · "+record.averageSpeed.toFixed(1)+" km/h":""}</small><small>Original evidence retained. Imported distances are Google Maps estimates; missing GPS sections are not reconstructed.</small></details>}
 </form>;
}
