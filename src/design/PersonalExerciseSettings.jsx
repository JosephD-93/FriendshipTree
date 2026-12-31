import React,{useState,useEffect} from "react";
import {Star} from "lucide-react";
import {MUSCLE_GROUPS,MUSCLE_COLOURS,ROLE_LABELS,muscleProfile} from "./muscleTrainingModel.js";
import {variantKey,variantLabel} from "./exerciseVariants.js";
import {EXERCISE_PRESET_EVENT,readExercisePresets,presetsFor,saveExercisePreset,preferExercisePreset,deleteExercisePreset,techniqueSnapshot} from "./personalExercisePresets.js";
import "./MuscleTraining.css";
export function PersonalEmphasisEditor({name,variant,emphasis,onChange,disabled=false,selectedGroup}){
 const standard=muscleProfile(name,variant),[group,setGroup]=useState(selectedGroup||""),[open,setOpen]=useState(false);
 if(!standard)return null;
 const current=MUSCLE_GROUPS.find(g=>g[0]===(selectedGroup||group))||MUSCLE_GROUPS.find(g=>standard.roles[g[0]]>=4)||MUSCLE_GROUPS[0];
 function set(id,value){const next={...emphasis};if(value===""||Number(value)===standard.detail[id])delete next[id];else next[id]=Number(value);onChange(Object.keys(next).length?next:null);}
 return <details className="ft-personal-emphasis" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
 <summary><b>Personal muscle emphasis</b><small>{Object.keys(emphasis||{}).length||"No"} adjustments</small></summary>
 <small>Compare with the standard estimate, then adjust only if useful. Where you feel a movement is not a measurement of muscle activation.</small>
 <label className="ft-muscle-target">Muscle group <select value={current[0]} onChange={e=>setGroup(e.target.value)} disabled={!!selectedGroup}>{MUSCLE_GROUPS.map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label>
 {current[2].map(([id,label])=>{const base=standard.detail[id]||0,value=emphasis?.[id];return <div className="ft-personal-head" key={id}><i style={{background:MUSCLE_COLOURS[value??base]}}/><span><b>{label}</b><small>Standard: {ROLE_LABELS[base]}</small></span><select aria-label={"Personal emphasis "+label} disabled={disabled} value={value??""} onChange={e=>set(id,e.target.value)}><option value="">Standard</option>{ROLE_LABELS.slice(1).map((l,i)=><option value={i+1} key={i}>{l}</option>)}</select></div>})}
 {!!Object.keys(emphasis||{}).length&&<button type="button" disabled={disabled} onClick={()=>onChange(null)}>Reset all personal adjustments</button>}
 <small>Personal estimates affect the muscle map and exposure history, not measured strength or recovery. Recovery checks retain at least the standard estimated involvement.</small>
 </details>
}
export default function ExercisePresetPicker({name,variant,emphasis,onApply,disabled=false}){
 const safeRead=()=>{try{return readExercisePresets()}catch{return []}};
 const [rows,setRows]=useState(safeRead),[label,setLabel]=useState(""),[error,setError]=useState(""),[remove,setRemove]=useState(null);
 useEffect(()=>{const refresh=()=>setRows(safeRead());window.addEventListener(EXERCISE_PRESET_EVENT,refresh);window.addEventListener("storage",refresh);return()=>{window.removeEventListener(EXERCISE_PRESET_EVENT,refresh);window.removeEventListener("storage",refresh)}},[]);
 if(!muscleProfile(name))return null;
 const presets=presetsFor(name,rows);
 function act(fn){try{setRows(fn());setError("")}catch(e){setError(e.message)}}
 const match=p=>variantKey(name,variant)===variantKey(name,p.variant)&&JSON.stringify(emphasis||{})===JSON.stringify(p.emphasis||{});
 return <details className="ft-personal-emphasis"><summary className="ft-gym-favourite-summary"><span className="ft-gym-category is-favourite"><span><Star size={24} fill="currentColor"/></span><small>Favourites</small></span><small>{presets.length} saved</small></summary>
 {presets.map(p=><div className="ft-exercise-preset" key={p.id}><button type="button" className="ft-preset-select" disabled={disabled} onClick={()=>onApply(techniqueSnapshot(p))}><b>{p.label}{match(p)?" · Current":""}</b><small>{variantLabel(p.name,p.variant)}{p.emphasis?" · "+Object.keys(p.emphasis).length+" personal adjustments":""}</small></button><button type="button" aria-label={p.preferred?"Remove default "+p.label:"Make default "+p.label} aria-pressed={p.preferred} onClick={()=>act(()=>preferExercisePreset(p.id))}>{p.preferred?"★":"☆"}</button><button type="button" aria-label={"Remove "+p.label} onClick={()=>setRemove(p.id)}>×</button>{remove===p.id&&<div className="ft-preset-confirm"><small>Delete this saved setup? Completed sets are unchanged.</small><button type="button" onClick={()=>{act(()=>deleteExercisePreset(p.id));setRemove(null)}}>Delete</button><button type="button" onClick={()=>setRemove(null)}>Cancel</button></div>}</div>)}
 <label className="ft-muscle-target">Save current setup<input value={label} maxLength={60} placeholder="e.g. Narrow neutral" onChange={e=>setLabel(e.target.value)}/></label>
 <button type="button" disabled={disabled||!label.trim()||(!variant&&!Object.keys(emphasis||{}).length)} onClick={()=>act(()=>{const next=saveExercisePreset({id:crypto.randomUUID(),name,label,variant,emphasis});setLabel("");return next})}>Save favourite</button>
 <small>Star one setup to use it by default in new workouts. Applying a setup does not change completed sets or automatically increase weights. Review draft weights and reps after switching technique. Saved favourites are device-local for now.</small>
 {error&&<small role="alert">{error}</small>}
 </details>
}
