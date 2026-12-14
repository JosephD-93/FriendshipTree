import React,{useEffect,useRef,useState} from "react";
import {X} from "lucide-react";
import {historyPoints,convertMarkerValue,convertMarkerReference,formatMarkerUnitValue} from "./markerTrendModel.js";
import {markerReferenceLabel} from "./alignedHealthMarkers.js";
const stamp=p=>Date.parse(p.time);
const label=v=>String(Number(v.toPrecision(4)));
const clinical=r=>["clinical","laboratory"].includes(r?.kind);
const interval=r=>r?.type==="band"&&Number.isFinite(r.lo)&&Number.isFinite(r.hi)&&r.hi>r.lo;
const threshold=r=>r?.type==="threshold"&&Number.isFinite(r.lo);
const sig=r=>JSON.stringify([r?.type,r?.kind,r?.lo,r?.hi,r?.median,r?.upperExclusive]);
const validBounds=r=>interval(r)?[r.lo,r.hi]:threshold(r)?[r.lo]:r?.type==="median"&&Number.isFinite(r.median)?[r.median]:[];
function HistoryGraph({points,transform}){
 const pts=historyPoints(points).map(p=>({...p,v:convertMarkerValue(p.value,transform),r:convertMarkerReference(p.reference,transform)}));
 if(!pts.length)return <small>No numeric history to graph. Original observations are listed below.</small>;
 const numbers=pts.flatMap(p=>[p.v,...validBounds(p.r)]),min=Math.min(...numbers),max=Math.max(...numbers),pad=Math.max((max-min)*.08,Math.abs(max)*.005,.01),lo=min-pad,hi=max+pad;
 const W=360,H=220,L=51,R=13,T=15,B=34,plotW=W-L-R,plotH=H-T-B,first=stamp(pts[0]),last=stamp(pts.at(-1));
 const x=t=>L+plotW*(last===first?.5:(t-first)/(last-first)),y=v=>T+plotH*(hi-v)/(hi-lo);
 const common=pts.every(p=>sig(p.r)===sig(pts[0].r))?pts[0].r:null;
 const drawBand=(r,left,width,key)=>{
  if(!r)return null;const ok=clinical(r),good=ok?"var(--ft-health-good,#68d495)":"currentColor",out=ok?"var(--ft-health-caution,#f5c368)":"currentColor";
  return <g key={key}>{interval(r)?<><rect x={left} width={width} y={T} height={y(r.hi)-T} fill={out} opacity={ok?.12:.035}/><rect x={left} width={width} y={y(r.hi)} height={y(r.lo)-y(r.hi)} fill={good} opacity={ok?.2:.1}/><rect x={left} width={width} y={y(r.lo)} height={T+plotH-y(r.lo)} fill={out} opacity={ok?.12:.035}/><path d={"M"+left+" "+y(r.lo)+"h"+width+"M"+left+" "+y(r.hi)+"h"+width} stroke={good} opacity=".55" strokeDasharray="3 3"/></>:threshold(r)?<><rect x={left} width={width} y={y(r.lo)} height={T+plotH-y(r.lo)} fill={out} opacity=".15"/><path d={"M"+left+" "+y(r.lo)+"h"+width} stroke={out} strokeDasharray="3 3"/></>:r.type==="median"&&Number.isFinite(r.median)?<path d={"M"+left+" "+y(r.median)+"h"+width} stroke="currentColor" opacity=".4" strokeDasharray="3 3"/>:null}</g>;
 };
 const groups=new Map();for(const p of pts){const k=p.group||"";if(!groups.has(k))groups.set(k,[]);groups.get(k).push(p)}
 return <svg viewBox={"0 0 "+W+" "+H} className="ft-marker-history-chart" role="img" aria-label={"Measurement history in "+transform.unit+" with recorded reference bands"}>
 {common?drawBand(common,L,plotW,"common"):pts.map((p,i)=>drawBand(p.r,Math.max(L,x(stamp(p))-3),Math.min(6,L+plotW-Math.max(L,x(stamp(p))-3)),i))}
 {[0,.25,.5,.75,1].map(f=>{const v=lo+(hi-lo)*f;return <g key={f}><path d={"M"+L+" "+y(v)+"H"+(W-R)} stroke="currentColor" opacity=".12"/><text x={L-5} y={y(v)+3} fontSize="9" textAnchor="end" fill="currentColor">{label(v)}</text></g>})}
 {[...groups.values()].map((series,i)=>{const clean=series.filter((p,j)=>!series.some((other,k)=>k!==j&&stamp(other)===stamp(p)&&other.v!==p.v));return clean.length>1&&series[0].group?<polyline key={i} points={clean.map(p=>x(stamp(p))+","+y(p.v)).join(" ")} fill="none" stroke="var(--ft-ui-accent,#84b69c)" strokeWidth="1.7" strokeDasharray={i===0?undefined:"4 2"}/>:null})}
 {pts.map((p,i)=><circle key={i} cx={x(stamp(p))} cy={y(p.v)} r={i===pts.length-1?4:2.6} fill="var(--ft-ui-accent,#84b69c)" stroke="currentColor" strokeWidth=".4"><title>{p.time+" · "+label(p.v)+" "+transform.unit+" · "+(p.source||"Source not recorded")}</title></circle>)}
 <text x={L} y={H-10} fontSize="9" fill="currentColor">{pts[0].time.slice(0,10)}</text>{last!==first&&<text x={W-R} y={H-10} fontSize="9" textAnchor="end" fill="currentColor">{pts.at(-1).time.slice(0,10)}</text>}
 </svg>;
}
export default function MarkerHistoryDialog({name,points,transform,originalUnit,trend,close,body=false,conversionSource}){
 const dialog=useRef(null),[period,setPeriod]=useState("all");
 useEffect(()=>{const el=dialog.current;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close()}},[]);
 const dated=points.filter(p=>Number.isFinite(stamp(p))).sort((a,b)=>stamp(a)-stamp(b)),end=dated.length?stamp(dated.at(-1)):0;
 const filtered=period==="all"?dated:dated.filter(p=>end-stamp(p)<=Number(period)*86400000);
 return <dialog ref={dialog} className="ft-marker-history-dialog" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===dialog.current)close()}}>
 <section className="ft-marker-history-panel"><header><strong>{name} history</strong><button type="button" onClick={close} aria-label="Close history"><X size={20}/></button></header>
 {trend&&<small>{trend.description} · Previous comparable reading {trend.previous.time.slice(0,10)}. Arrow size represents observed change, not clinical significance.</small>}
 <div className="ft-body-buttons">{[["30","30d"],["90","90d"],["365","1y"],["all","All"]].map(([k,l])=><button type="button" key={k} aria-pressed={period===k} onClick={()=>setPeriod(k)}>{l}</button>)}</div>
 <HistoryGraph points={filtered} transform={transform}/>
 <small>Green shading: recorded clinical or laboratory interval. Amber: outside it or below a screening cutoff. Grey: descriptive comparison. If references vary, narrow bands show the range at each reading only. {body?"Current body-reference settings are applied to historical readings; they are not historical clinical assessments.":"Each laboratory result retains its own reported interval."} Connections are limited to the same recorded source group; method changes may not be recorded.</small>
 <div className="ft-marker-history-records">{[...filtered].reverse().map((p,i)=><div key={i} className="ft-age-history-line"><span>{p.time.replace("T"," ").slice(0,16)}<small>{p.source||"Source not recorded"}</small>{p.reference&&<small>{markerReferenceLabel(p.reference)} · {validBounds(convertMarkerReference(p.reference,transform)).map(label).join(" – ")} {transform.unit}</small>}{p.originalReference&&<small>Report: {p.originalReference} {originalUnit}</small>}</span><strong>{formatMarkerUnitValue(p.value,transform)} {transform.unit}{transform.unit!==originalUnit&&<small>Original: {p.value} {originalUnit}</small>}</strong></div>)}</div>
 {conversionSource&&<small><a href={conversionSource} target="_blank" rel="noreferrer">Unit conversion source</a></small>}
 </section></dialog>;
}
