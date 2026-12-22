import React from "react";
import {variantFields,defaultVariant,normalizeVariant,changeVariant,variantLabel} from "./exerciseVariants.js";
import "./MuscleTraining.css";
export default function PulldownTechnique({name,variant,onChange,disabled=false,recorded=false}){
 const v=normalizeVariant(name,variant)||defaultVariant(name);
 return <details className="ft-pulldown-technique"><summary><b>Technique</b><small>{variant?variantLabel(name,v):"Unspecified · tap to configure"}</small></summary>
 <div className="ft-variant-fields">{variantFields(name).map(([id,label,options])=><label key={id}>{label}<select disabled={disabled} value={v[id]} onChange={e=>onChange(changeVariant(name,v,id,e.target.value))}>{options.map(([value,text])=><option key={value} value={value}>{text}</option>)}</select></label>)}</div>
 {!variant&&<button type="button" disabled={disabled} onClick={()=>onChange(v)}>Use shown technique</button>}
 {variant&&<button type="button" disabled={disabled} onClick={()=>onChange(null)}>Clear technique</button>}
 <small>{recorded?"Edits this completed set only.":"Applies to future sets of this exercise in this workout. Previously logged sets retain their technique."} Check that the settings match the equipment and movement you actually used. Some descriptors record technique without changing estimated muscle roles. Record what you actually did, not a recommendation to force a range of motion.</small>
 </details>
}
