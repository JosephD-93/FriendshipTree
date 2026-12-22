import React,{useState} from "react";
import {Info} from "lucide-react";
import {rangeStatus,rangeGeometry} from "./nutritionReferenceModel.js";
const fmt=v=>Number(v.toPrecision(4)).toLocaleString("en-GB");
const colours={below:"#c6a266",met:"#529d88",above:"#c86b6b","possible-above":"#c6a266",partial:"#8996a3",neutral:"#8996a3",unknown:"#8996a3"};
export default function NutrientRange({id,n,reference:r,unit,dailyValues=[],average=false}){
 const [open,setOpen]=useState(false),status=rangeStatus(n,r,{average}),g=rangeGeometry(n,r);
 const limits=[{p:g.low,v:r.low,label:"Target"},{p:g.high,v:r.high,label:"Training band end"},{p:g.limit,v:r.limit,label:r.limitKind||"Limit"},{p:g.point,v:r.point,label:"Goal"}].filter(x=>x.p!==null);
 const dailyOver=average&&Number.isFinite(r.limit)?dailyValues.filter(day=>Number.isFinite(day[id]?.value)&&day[id].value>r.limit):[];
 const text={below:"Below reference",met:r.limit!==undefined&&r.low===undefined?"Within recommended maximum":"Target met",above:"Above "+(r.limitKind||"limit"),"possible-above":"Estimated above limit",partial:"Incomplete intake",neutral:r.point!==undefined?"Compared with goal":"Outside training band",unknown:"No recorded value"}[status];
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
 {open&&<div className="ft-nutrient-reference-info"><strong>{r.source}</strong><small>{r.note||"Population reference for adults. Not an individual diagnosis or a safety threshold."}</small>{r.url&&<a href={r.url} target="_blank" rel="noreferrer">View source</a>}{r.reference&&<><small>Underlying reference: {r.reference.source}. {r.reference.note}</small>{r.reference.url&&<a href={r.reference.url} target="_blank" rel="noreferrer">View population reference</a>}</>}<small>Recorded dietary intake only. Missing foods, supplements and nutrients may affect totals. A single day below target does not establish deficiency.</small></div>}
 </div>
}
