import React,{useState} from "react";
import {Plus,X} from "lucide-react";
import {TYPES,personColor} from "./availabilityModel.js";
import {readAvailabilityAppearance,availabilityPaint} from "./availabilityAppearance.js";

function StyleFields({value,fallback,onChange,label}){
 return <div className="ft-av-style-fields">
  <label className="ft-av-style-colour" title={label+" colour"}><span className="ft-av-color-circle" style={{background:value.color||fallback.color}}><input type="color" value={value.color||fallback.color} aria-label={label+" colour"} onChange={e=>onChange({...value,color:e.target.value})}/></span><button type="button" onClick={()=>onChange({...value,color:null})}>Inherit colour</button></label>
  <label className="ft-av-style-opacity">Opacity <b>{value.opacity??fallback.opacity}%</b><input type="range" min="0" max="100" step="5" aria-label={label+" opacity"} value={value.opacity??fallback.opacity} onChange={e=>onChange({...value,opacity:Number(e.target.value)})}/></label>
 </div>;
}
export default function AvailabilityAppearanceEditor({catalog,person,onSave,onClose,initialKind="busy"}){
 const [value,setValue]=useState(()=>readAvailabilityAppearance(catalog)),[name,setName]=useState(""),[kind,setKind]=useState(Object.hasOwn(TYPES,initialKind)?initialKind:"busy"),[error,setError]=useState("");
 const setType=(k,v)=>setValue(old=>({...old,types:{...old.types,[k]:v}}));
 const setReason=(id,v)=>setValue(old=>({...old,reasons:old.reasons.map(r=>r.id===id?v:r)}));
 function add(){
  const label=name.trim();
  if(!label){setError("Enter a reason name.");return;}
  if(value.reasons.some(r=>r.kind===kind&&r.label.toLowerCase()===label.toLowerCase())){setError("That reason already exists.");return;}
  if(value.reasons.length>=100){setError("Reason limit reached.");return;}
  setValue(old=>({...old,reasons:[...old.reasons,{id:"reason-"+Date.now()+"-"+Math.random().toString(36).slice(2),kind,label,color:null,opacity:null,archived:false}]}));setName("");setError("");
 }
 return <div className="ft-av-style-backdrop" role="dialog" aria-modal="true" aria-label="Availability colours and reasons">
  <section className="ft-av-style-sheet">
   <header><strong>Activity colours &amp; presets</strong><button type="button" aria-label="Cancel appearance changes" onClick={onClose}><X size={20}/></button></header>
   <div className="ft-av-style-scroll">
    <h3>Activity types</h3><small>Shared across profiles. Inherited colour uses the person's colour.</small>
    {Object.entries(TYPES).map(([k,label])=>{const v=value.types[k];return <div className="ft-av-style-item" key={k}><b>{label}</b><StyleFields label={label} value={v} fallback={{color:personColor(person),opacity:50}} onChange={next=>setType(k,next)}/><span className="ft-av-style-preview" style={{backgroundColor:availabilityPaint({kind:k},person,value).color,opacity:v.opacity/100}}/></div>})}
    <h3>Reusable subcategories</h3><small>Each type and subcategory combination has its own colour and opacity. Shared across profiles; archived presets retain existing entries.</small>
    {Object.entries(TYPES).map(([group,label])=><div key={group} className="ft-av-settings-group"><h3>{label}</h3>{value.reasons.filter(r=>r.kind===group).map(r=>{const fallback=availabilityPaint({kind:r.kind},person,value);return <div className="ft-av-style-item" key={r.id}><div className="ft-av-reason-head"><input aria-label="Reason name" maxLength={80} value={r.label} onChange={e=>setReason(r.id,{...r,label:e.target.value})}/><small>{TYPES[r.kind]}</small></div><StyleFields value={r} label={r.label} fallback={fallback} onChange={next=>setReason(r.id,next)}/><div className="ft-av-reason-actions"><button type="button" onClick={()=>setReason(r.id,{...r,opacity:null})}>Inherit opacity</button><button type="button" onClick={()=>setReason(r.id,{...r,archived:!r.archived})}>{r.archived?"Restore":"Archive"}</button></div></div>})}</div>)}
    <div className="ft-av-reason-add"><input aria-label="New subcategory name" placeholder="e.g. Evening shift" maxLength={80} value={name} onChange={e=>setName(e.target.value)}/><select aria-label="Parent activity type" value={kind} onChange={e=>setKind(e.target.value)}>{Object.entries(TYPES).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select><button type="button" onClick={add}><Plus size={16}/> Add preset</button></div>
    {error&&<small role="alert">{error}</small>}
   </div>
   <footer><button type="button" onClick={onClose}>Cancel</button><button type="button" className="ft-av-full-save" onClick={()=>{if(value.reasons.some(r=>!r.label.trim())){setError("Give every reason a name.");return;}onSave(JSON.stringify(readAvailabilityAppearance(value)));}}>Save</button></footer>
  </section>
 </div>;
}
