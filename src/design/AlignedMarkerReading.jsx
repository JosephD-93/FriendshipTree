import React,{useState} from "react";
import {ArrowUp,ArrowDown,ArrowRight,LineChart} from "lucide-react";
import {alignedMarkerGeometry,markerTone,markerStatus,markerReferenceLabel} from "./alignedHealthMarkers.js";
import {markerUnits,selectedUnit,convertMarkerValue,convertMarkerReference,formatMarkerUnitValue,markerTrend,CONVERSION_SOURCE,HBA1C_SOURCE} from "./markerTrendModel.js";
import MarkerHistoryDialog from "./MarkerHistoryDialog.jsx";
const label=v=>Number.isFinite(v)?String(Number(v.toPrecision(4))):"—";
export default function AlignedMarkerReading({id,name,value,displayValue,unit,reference,source,onSelect,points=[],latest,preferred,onUnit,disabled=false,body=false}){
 const [open,setOpen]=useState(false);
 const options=markerUnits(id,unit),transform=selectedUnit(id,unit,preferred),converted=convertMarkerValue(value,transform),r=convertMarkerReference(reference,transform);
 const g=alignedMarkerGeometry(converted,r),tone=markerTone(value,reference),status=markerStatus(value,reference),band=r?.type==="band",threshold=r?.type==="threshold";
 const trend=markerTrend(points,latest),Icon=trend?.direction==="up"?ArrowUp:trend?.direction==="down"?ArrowDown:trend?ArrowRight:LineChart;
 const next=()=>onUnit?.(options[(options.findIndex(o=>o.unit===transform.unit)+1)%options.length].unit);
 const hasHistory=points.length>1,desc=trend?trend.direction+" · "+trend.description:"Show recorded history (no comparable change)";
 return <div className="ft-aligned-marker-reading" data-tone={tone}>
 <div className="ft-aligned-marker-name">{onSelect?<button type="button" onClick={onSelect} className="ft-aligned-marker-name-button">{name}</button>:<span>{name}</span>}{source&&<small>{source}</small>}</div>
 <div className="ft-aligned-marker-value" title={status}><strong aria-label={String(value)+" "+(unit||"")+". "+status}>{formatMarkerUnitValue(value,transform,displayValue)}</strong>{transform.unit&&(options.length>1?<button type="button" disabled={disabled||converted===null} className="ft-marker-unit" onClick={next} title={"Switch "+name+" display unit"} aria-label={"Switch "+name+" unit, currently "+transform.unit}>{transform.unit}</button>:<small>{transform.unit}</small>)}</div>
 <button type="button" className="ft-marker-trend" data-trend={trend?.tone||"neutral"} disabled={!points.length} aria-label={name+" history · "+desc} title={desc} onClick={()=>setOpen(true)}><Icon size={trend?.size||14} strokeWidth={2.4}/>{hasHistory&&<small>{points.length}</small>}</button>
 <div className="ft-aligned-marker-range" data-reference-kind={r?.kind||"none"} title={markerReferenceLabel(reference)+" · "+status}>
 {g?<><div className="ft-age-track" role="img" aria-label={markerReferenceLabel(reference)+". "+status}>
 {band&&<i className="ft-age-band"/>}{threshold&&<i className="ft-body-threshold-zone" style={{width:"50%"}}/>}<i className="ft-age-centre" style={{left:"50%"}}/>{g.pos!==null&&<em style={{left:g.pos+"%"}}/>}</div>
 <div className="ft-aligned-marker-labels">{band?<><span>{label(r.lo)}</span><span>{label(g.centre)}</span><span>{r.upperExclusive?"<":""}{label(r.hi)}</span></>:<><span/><span>{threshold?"≥":""}{label(g.centre)}</span><span/></>}</div>
 </>:<><div className="ft-aligned-marker-empty" aria-label="No numeric reference">—</div><small>No range</small></>}
 </div>

 {open&&<MarkerHistoryDialog name={name} points={points} originalUnit={unit} transform={transform} trend={trend} close={()=>setOpen(false)} body={body} conversionSource={options.length>1&&id.startsWith("known:")?(id==="known:hba1c"?HBA1C_SOURCE:id==="known:vitd"?"https://wwwn.cdc.gov/Nchs/Nhanes/VitaminD/AnalyticalNote.aspx":CONVERSION_SOURCE):null}/>}
 </div>
}
