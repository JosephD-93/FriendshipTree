import React,{useState} from "react";
import {Info} from "lucide-react";
import {rangeStatus,rangeGeometry} from "./nutritionReferenceModel.js";
const fmt=v=>Number(v.toPrecision(4)).toLocaleString("en-GB");
const colours={below:"#c6a266",met:"#529d88",above:"#c86b6b","possible-above":"#c6a266",partial:"#8996a3",neutral:"#8996a3",unknown:"#8996a3"};
export default function NutrientRange({id,n,reference:r,unit,dailyValues=[],average=false,standard,onStandard}){
 const [open,setOpen]=useState(false),status=rangeStatus(n,r,{average}),g=rangeGeometry(n,r);
 const limits=[{p:g.low,v:r.low,label:"Target"},{p:g.high,v:r.high,label:r.bandLabel||"Training band end"},{p:g.limit,v:r.limit,label:r.limitKind||"Limit"},{p:g.point,v:r.point,label:"Goal"}].filter(x=>x.p!==null);
 const dailyOver=average&&Number.isFinite(r.limit)?dailyValues.filter(day=>Number.isFinite(day[id]?.value)&&day[id].value>r.limit):[];
 const text={below:"Below reference",met:r.limit!==undefined&&r.low===undefined?"Within recommended maximum":"Target met",above:"Above "+(r.limitKind||"limit"),"possible-above":"Estimated above limit",partial:"Incomplete intake",neutral:r.point!==undefined?"Compared with goal":"Outside reference band",unknown:"No recorded value"}[status];
 return <div className="ft-nutrient-range">
 <div className="ft-nutrient-range-caption"><small style={{color:colours[status]}}>{text}{average&&n?.daysKnown!==undefined?" · "+n.daysKnown+"/"+n.daysTotal+" days":""}</small><button type="button" className="ft-food-icon-action" aria-expanded={open} aria-label={"Reference evidence for "+id} onClick={()=>setOpen(v=>!v)}><Info size={15}/></button></div>
 <div className="ft-nutrient-range-track" role="img" aria-label={text+(limits.length?", "+limits.map(x=>x.label+" "+fmt(x.v)+" "+unit).join(", "):"")}>
 {g.low!==null&&<span className="ft-range-zone low" style={{left:0,width:g.low+"%"}}/>}
 {(g.low!==null||g.limit!==null)&&<span className="ft-range-zone met" style={{left:(g.low??0)+"%",width:Math.max(0,(g.high??g.limit??100)-(g.low??0))+"%"}}/>}
 {g.limit!==null&&<span className="ft-range-zone excess" style={{left:g.limit+"%",right:0}}/>}
 {limits.map(x=><i key={x.label} className="ft-range-bound" style={{left:x.p+"%"}}/>)}
 {g.marker!==null&&<i className={"ft-range-marker"+(n?.partial||n?.estimated?" is-incomplete":"")} style={{left:g.marker+"%",color:colours[status]}}/>}
 </div>
 <div className="ft-nutrient-range-labels">{limits.map(x=><small key={x.label}>{x.label} <b>{fmt(x.v)} {unit}</b></small>)}</div>
 {dailyOver.length>0&&<small className="ft-nutrient-range-warning">{dailyOver.length} of 7 days had a recorded or estimated intake above the daily maximum.</small>}
 {open&&<div className="ft-nutrient-reference-info">{onStandard&&<ReferenceChoice id={id} standard={standard} onChange={onStandard}/>}<strong>{r.source}</strong><small>{r.note||"Population reference for adults. Not an individual diagnosis or a safety threshold."}</small>{r.url&&<a href={r.url} target="_blank" rel="noreferrer">View source</a>}{r.reference&&<><small>Underlying reference: {r.reference.source}. {r.reference.note}</small>{r.reference.url&&<a href={r.reference.url} target="_blank" rel="noreferrer">View population reference</a>}</>}<small>Recorded dietary intake only. Missing foods, supplements and nutrients may affect totals. A single day below target does not establish deficiency.</small></div>}
 </div>
}

export function ReferenceChoice({id,standard,onChange}){
 const macro=["protein","carbs","fat"].includes(id),options=macro?(id==="protein"?[["default","Use profile default"],["uk","UK RNI · 0.75 g/kg"],["efsa","EFSA PRI · 0.83 g/kg"],["training","Training · 1.4–2.0 g/kg"],["custom","Personal target"]]:[["default","Use UK guidance"],["uk","UK SACN"],["efsa","EFSA reference range"],["custom","Personal target"]]):[["default","Published reference"],["custom","Personal target"]];
 const s=standard||{mode:"default",unit:"g/day",value:null};
 return <div className="ft-food-reference-choice"><label>Calculation standard<select aria-label={"Calculation standard for "+id} value={s.mode} onChange={e=>onChange({...s,mode:e.target.value})}>{options.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>{s.mode==="custom"&&<><label>{macro?"Target":"Target in displayed nutrient unit per day"}<input type="number" min=".000001" step="any" value={s.value??""} onChange={e=>onChange({...s,value:Number(e.target.value)>0?Number(e.target.value):null})}/></label>{macro&&<label>Unit<select value={s.unit} onChange={e=>onChange({...s,unit:e.target.value})}>{["g/day","g/kg","% energy"].map(u=><option key={u}>{u}</option>)}</select></label>}</>}<small>Personal goals do not replace published limits. Energy-based gram targets require an energy goal.</small></div>
}
