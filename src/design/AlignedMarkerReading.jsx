import React,{useState} from "react";
import {alignedMarkerGeometry,markerTone,markerStatus,markerReferenceLabel} from "./alignedHealthMarkers.js";
const label=v=>Number.isFinite(v)?String(Number(v.toPrecision(4))):"—";
export default function AlignedMarkerReading({name,value,displayValue,unit,reference,source,onSelect,children}){
 const [open,setOpen]=useState(false),g=alignedMarkerGeometry(value,reference),tone=markerTone(value,reference),status=markerStatus(value,reference),band=reference?.type==="band",threshold=reference?.type==="threshold";
 const activate=onSelect|| (children?()=>setOpen(v=>!v):null);
 return <div className="ft-aligned-marker-reading" data-tone={tone}>
 <div className="ft-aligned-marker-name">{activate?<button type="button" onClick={activate} aria-expanded={children?open:undefined} className="ft-aligned-marker-name-button">{name}</button>:<span>{name}</span>}{source&&<small>{source}</small>}</div>
 <div className="ft-aligned-marker-value" aria-label={String(value)+" "+(unit||"")+". "+status} title={status}><strong>{displayValue??String(value)}</strong>{unit&&<small>{unit}</small>}</div>
 <div className="ft-aligned-marker-range" data-reference-kind={reference?.kind||"none"} title={markerReferenceLabel(reference)+" · "+status}>
 {g?<><div className="ft-age-track" role="img" aria-label={markerReferenceLabel(reference)+". "+status}>
 {band&&<i className="ft-age-band"/>}{threshold&&<i className="ft-body-threshold-zone" style={{width:"50%"}}/>}<i className="ft-age-centre" style={{left:"50%"}}/>{g.pos!==null&&<em style={{left:g.pos+"%"}}/>}</div>
 <div className="ft-aligned-marker-labels">{band?<><span>{label(reference.lo)}</span><span>{label(g.centre)}</span><span>{reference.upperExclusive?"<":""}{label(reference.hi)}</span></>:<><span/><span>{threshold?"≥":""}{label(g.centre)}</span><span/></>}</div>
 </>:<><div className="ft-aligned-marker-empty" aria-label="No numeric reference">—</div><small>No range</small></>}
 </div>
 {open&&children&&<div className="ft-aligned-marker-history">{children}</div>}
 </div>
}
