import React,{useState} from "react";
import {createPortal} from "react-dom";
import {Footprints,Bike,CarFront,Bus,TrainFront,Route,Activity,Link2,Check} from "lucide-react";
import {JOURNEY_MODES} from "./adventureModel.js";
import {journeyEndpoints} from "./adventureEdits.js";
import {weekTime} from "./calendarWeek.js";
const icons={walking:Footprints,running:Activity,cycling:Bike,car:CarFront,bus:Bus,train:TrainFront,vehicle:Route,unknown:Route};
export default function JourneyRecordEditor({record,rows,stays,places,onSave,onJoin,onUndo,joining,actionTarget}){
 const j=record.journey,combined=rows.length>1,ends=journeyEndpoints(combined?{...record,from:"",to:"",start:Math.min(...rows.map(r=>r.start)),end:Math.max(...rows.map(r=>r.end)),points:rows.flatMap(r=>r.points||[])}:record,stays,places);
 const [initial]=useState(()=>({kind:j?"journey":record.gap?"journey":"stay",mode:j?record.mode:"unknown",name:record.gap?"":record.name||"",placeId:record.placeId||"",...ends}));
 const [draft,setDraft]=useState(initial),[confirmExisting,setConfirmExisting]=useState(false);
 const changed=combined||confirmExisting||["kind","mode","name","placeId","from","to"].some(k=>(draft[k]||"")!==(initial[k]||""));
 const valid=draft.kind!=="stay"||!!draft.name.trim();
 const update=(key,value)=>setDraft(d=>({...d,[key]:value}));
 return <section className="ft-location-edit ft-adventure-inline-editor" aria-label="Journey details">
 {changed&&actionTarget&&createPortal(<button type="button" className="ft-adventure-corner-save" disabled={!valid} aria-label="Save changes" title="Save changes" onClick={()=>onSave(draft)}><Check size={23} strokeWidth={3}/></button>,actionTarget)}
 <div className="ft-location-row"><strong>{combined?"Combine records":draft.kind==="journey"?"Edit journey":"Edit location"}</strong></div>
 <small>{weekTime(Math.min(...rows.map(r=>r.start)))}–{weekTime(Math.max(...rows.map(r=>r.end)))}{combined?" · "+rows.length+" records":""}</small>
 {(record.gap||combined)&&<div className="ft-location-row">{["journey","stay"].map(k=><button type="button" key={k} aria-pressed={draft.kind===k} onClick={()=>update("kind",k)}>{k==="journey"?"One journey":"One stay"}</button>)}</div>}
 {draft.kind==="journey"?<>
 <small>{record.corrected?"Confirmed":record.source==="google-maps-timeline"?"Imported Google Maps classification":record.learned?"Suggested from previous confirmations":record.evidence?"Suggested · "+record.evidence:"How did you travel?"}</small>
 <div className="ft-journey-mode-grid">{Object.entries(JOURNEY_MODES).map(([mode,label])=>{const Icon=icons[mode]||Route;return <button type="button" key={mode} aria-pressed={draft.mode===mode} onClick={()=>{if(mode===initial.mode&&!record.corrected)setConfirmExisting(true);else setConfirmExisting(false);update("mode",mode)}}><Icon size={22}/><span>{label}</span></button>})}</div>
 <div className="ft-journey-endpoints"><label>From<input value={draft.from||""} onChange={e=>update("from",e.target.value)} placeholder="Unknown"/></label><label>To<input value={draft.to||""} onChange={e=>update("to",e.target.value)} placeholder="Unknown"/></label></div>
 </>:<><label>Saved location<select value={draft.placeId} onChange={e=>{const p=places.find(p=>p.id===e.target.value);setDraft(d=>({...d,placeId:e.target.value,name:p?.name||d.name}))}}><option value="">This record only</option>{places.filter(p=>p.status==="recognised").map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Location name on this record<input value={draft.name} onChange={e=>update("name",e.target.value)}/></label><small>Does not rename the saved location everywhere.</small></>}
 {combined&&rows.some(r=>!r.journey&&!r.gap)&&<small>Includes location stays. Only confirm if the entire selected interval belongs together.</small>}
 {!changed&&valid&&!record.manualEdit&&<button type="button" onClick={()=>setConfirmExisting(true)}>Confirm as shown</button>}
 {!combined&&<button type="button" onClick={onJoin}><Link2 size={16}/> {joining?"Cancel joining":"Join with another record"}</button>}
 {record.manualEdit&&!combined&&<button type="button" onClick={onUndo}>Undo correction</button>}
 {j&&!combined&&record.mode==="train"&&<a href="https://www.realtimetrains.co.uk/search/detailed/" target="_blank" rel="noopener noreferrer">Look up train service (Realtime Trains)</a>}
 {j&&!combined&&<details><summary>Recorded details</summary><small>{Number.isFinite(record.distance)?(record.distance/1000).toFixed(2)+" km observed":"Distance unavailable"}{Number.isFinite(record.averageSpeed)?" · "+record.averageSpeed.toFixed(1)+" km/h":""}</small><small>Original evidence retained. Imported distances are Google Maps estimates; missing GPS sections are not reconstructed.</small></details>}
 </section>;
}
