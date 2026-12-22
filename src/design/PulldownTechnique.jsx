import React,{useRef} from "react";
import {variantFields,defaultVariant,normalizeVariant,changeVariant,variantLabel} from "./exerciseVariants.js";
import "./MuscleTraining.css";
export default function PulldownTechnique({name,variant,onChange,disabled=false,recorded=false}){
 const v=normalizeVariant(name,variant)||defaultVariant(name),details=useRef(null);
 return <details ref={details} className="ft-pulldown-technique"><summary><b>Technique</b><small>{variant?variantLabel(name,v):"Unspecified · tap to configure"}</small></summary>
 <div className="ft-variant-fields">{variantFields(name).map(([id,label,options])=><label key={id}>{label}<select disabled={disabled} value={v[id]} onChange={e=>onChange(changeVariant(name,v,id,e.target.value))}>{options.map(([value,text])=><option key={value} value={value}>{text}</option>)}</select></label>)}</div>
 {!variant&&<button type="button" disabled={disabled} onClick={()=>onChange(v)}>Use shown technique</button>}
 {variant&&<button type="button" disabled={disabled} onClick={()=>onChange(null)}>Clear technique</button>}
 <details className="ft-technique-help"><summary>ⓘ About technique</summary><small>{recorded?"Edits this completed set only.":"Changes apply to future sets, not completed sets."} Record the movement actually used. Some descriptors do not change estimated muscle involvement.</small></details><button className="ft-muscle-collapse-footer" type="button" onClick={()=>{if(details.current)details.current.open=false}}>Collapse technique <span aria-hidden="true">⌃</span></button>
 </details>
}
