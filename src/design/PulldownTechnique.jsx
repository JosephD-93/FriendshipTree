import React from "react";
import {PULLDOWN_FIELDS,defaultPulldown,normalizeVariant,changeVariant,variantLabel} from "./exerciseVariants.js";
import "./MuscleTraining.css";
export default function PulldownTechnique({name,variant,onChange,disabled=false,recorded=false}){
 const v=normalizeVariant(name,variant)||defaultPulldown(name);
 return <details className="ft-pulldown-technique"><summary><b>Technique</b><small>{variant?variantLabel(name,v):"Unspecified · tap to configure"}</small></summary>
 <div className="ft-variant-fields">{PULLDOWN_FIELDS.map(([id,label,options])=><label key={id}>{label}<select disabled={disabled} value={v[id]} onChange={e=>onChange(changeVariant(name,v,id,e.target.value))}>{options.map(([value,text])=><option key={value} value={value}>{text}</option>)}</select></label>)}</div>
 {!variant&&<button type="button" disabled={disabled} onClick={()=>onChange(v)}>Use shown technique</button>}
 {variant&&<button type="button" disabled={disabled} onClick={()=>onChange(null)}>Clear technique</button>}
 <small>{recorded?"Edits this completed set only.":"Applies to future sets of this exercise in this workout. Previously logged sets retain their technique."} Attachment presets adjust the grip automatically; check the actual handle and grip. A low pull path or torso lean may be more row-like. Record what you actually did, not a recommendation to force a range of motion.</small>
 </details>
}
