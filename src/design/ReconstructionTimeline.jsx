import React,{useMemo,useState,useRef,useLayoutEffect} from "react";
import {Check,CheckCheck,X,Maximize2,Minimize2,CalendarDays,ChevronRight,Layers,Wifi,Bluetooth,Footprints,Activity,Camera,CreditCard,Phone,MessageCircle,Utensils,CarFront,Bike,Pause,ZoomIn,ZoomOut} from "lucide-react";
import {weekTime} from "./calendarWeek.js";
import {reconstructionTimeline,reconstructionLanes,quickConfirmable,reconstructionClusterLanes,reconstructionColumns,reconstructionConnectionLabel,RECONSTRUCTION_JUMPS} from "./reconstructionTimeline.js";
const time=r=>weekTime(r.start)+(r.end>r.start?"–"+weekTime(r.end):"");
const railDefs=[["wifi","Connections",Wifi],["motion","Phone motion",Footprints],["health","Health activity",Activity],["markers","Other evidence",MessageCircle]];
const iconFor=r=>r.kind==="wifi"?Wifi:r.kind==="bluetooth"?Bluetooth:r.kind==="health"||r.kind==="exercise"?Activity:r.kind==="wallet"?CreditCard:r.kind==="photo"?Camera:r.kind==="food"?Utensils:r.kind==="social"?(/call/i.test(r.detail)?Phone:MessageCircle):/vehicle|car/i.test(r.title)?CarFront:/cycl/i.test(r.title)?Bike:/still/i.test(r.title)?Pause:Footprints;
const status=r=>r.state==="confirmed"?"Confirmed":r.state==="inferred"?"Estimated":r.state==="observed"?"Recorded evidence":r.state==="planned"?"Planned":"Needs review";
export default function ReconstructionTimeline({model,records,places,onOpen,onReview,onConfirmRecords,canConfirmRecords=true,day,fullScreen=false,onExpand,onCollapse,activeRecordId,joining=false,onCancelJoin,editorOpen=false,externalNotice=""}){
 const projection=useMemo(()=>reconstructionTimeline(model.entries,records,places),[model.entries,records,places]);
 const [scale,setScale]=useState(2.5),[visible,setVisible]=useState({wifi:true,motion:true,health:true,markers:true,activities:false}),[selected,setSelected]=useState(null),[notice,setNotice]=useState("");
 const scroller=useRef(null);
 // One CSS update per animation frame, rather than re-rendering every record
 // during a scroll. Each bar clamps the shared viewport midpoint to its bounds.
 useLayoutEffect(()=>{
  const el=scroller.current;if(!el)return;
  let frame=0;
  const measure=()=>{frame=0;el.style.setProperty("--recon-mid",(el.scrollTop+el.clientHeight/2)+"px")};
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure)};
  measure();el.addEventListener("scroll",schedule,{passive:true});
  const resize=typeof ResizeObserver!=="undefined"?new ResizeObserver(schedule):null;
  resize?.observe(el);
  return()=>{el.removeEventListener("scroll",schedule);resize?.disconnect();cancelAnimationFrame(frame)};
 },[fullScreen,scale]);
 const dayspan=Math.min(1440,Math.max(60,Math.ceil(model.limit/60)*60)),height=dayspan*scale;
 const eligible=r=>canConfirmRecords&&quickConfirmable(r,records,places,model.limit);
 const allEligible=projection.groups.flatMap(g=>g.members.filter(eligible));
 const show=r=>{setNotice("");const members=r.members||[r];if(fullScreen&&members.length===1&&(r.kind==="location"||r.kind==="journey")&&members[0].recordId){setSelected(null);onOpen(members[0]);return}setSelected(r)};
 const active=selected&&(projection.groups.find(g=>g.id===selected.id)||model.entries.find(r=>r.id===selected.id));
 const doConfirm=rows=>{try{onConfirmRecords(rows);setNotice(rows.length+" record"+(rows.length===1?"":"s")+" confirmed. Original evidence retained.");setSelected(null)}catch(e){setNotice(e.message||String(e))}};
 const bulk=()=>{if(allEligible.length&&window.confirm("Confirm "+allEligible.length+" recognised location / journey estimates for this day as shown? Unknown locations, conflicts, unverified social contacts and other suggestions remain for individual review."))doConfirm(allEligible)};
 const zoom=direction=>{const minute=(scroller.current?.scrollTop||0)/scale,next=Math.max(1.2,Math.min(8,scale*direction));setScale(next);requestAnimationFrame(()=>{if(scroller.current)scroller.current.scrollTop=minute*next})};
 const lanes=rows=>reconstructionLanes(rows,scale);
 const shape=(r,lane,count)=>({top:r.start*scale,"--recon-start":r.start*scale+"px",height:Math.max(1,(r.end-r.start)*scale),left:(lane/count*100)+"%",width:(100/count)+"%"});
 const track=(rows,render)=>{if(fullScreen)return reconstructionClusterLanes(rows,scale).map(({row,lane,count})=>render(row,shape(row,lane,count)));const positioned=lanes(rows),count=Math.max(1,...positioned.map(p=>p.lane+1));return positioned.map(({row,lane})=>render(row,shape(row,lane,count)))};
 const bubble=(r,style,activity=false)=>{
  const isPoint=r.start===r.end,confirmed=r.state==="confirmed",members=r.members||[r],needs=members.filter(m=>m.state!=="confirmed"),quick=needs.length>0&&needs.every(eligible);
  const label=r.candidate?"Possible: "+r.candidate.title:r.title;
  return <div key={r.id} className={"ft-recon-bubble"+(activity?" activity":"")+(isPoint?" point":"")} data-state={r.state} data-selected={members.some(m=>m.recordId&&m.recordId===activeRecordId)||selected?.id===r.id} style={style}>
   <button type="button" className="ft-recon-bubble-label" aria-label={label+" "+time(r)+" "+status(r)} onClick={()=>show(r)} title={label+" "+time(r)}>{isPoint?<Utensils size={13}/>:<span className="ft-recon-centred-label" style={{"--recon-label-half":(r.end-r.start)*scale>=32?"25px":"9px"}}><b>{label}</b>{(r.end-r.start)*scale>=32&&<small>{time(r)}</small>}</span>}</button>
   {!activity&&<button type="button" className="ft-recon-tick" data-confirmed={confirmed} aria-label={confirmed?"Confirmed: "+label:"Confirm or review "+label} onClick={()=>{if(confirmed){show(r);return}if(quick&&onConfirmRecords){if(window.confirm("Confirm "+label+" "+time(r)+" as shown?"))doConfirm(needs)}else{show(r)}}}><Check size={13}/></button>}
  </div>;
 };
 const nextReview=()=>{const rows=model.queue;if(!rows.length)return;const minute=(scroller.current?.scrollTop||0)/scale;const next=rows.find(r=>r.start>minute+1)||rows[0];if(scroller.current)scroller.current.scrollTop=Math.max(0,next.start*scale-18);const group=projection.groups.find(g=>g.members.some(m=>m.id===next.id));show(group||next)};
 const rails=railDefs.filter(([id])=>visible[id]);
 const columns=reconstructionColumns(projection.groups);
 return <section className={"ft-recon-timeline"+(fullScreen?" full-screen":"")} data-editor-open={editorOpen}>
 <div className="ft-recon-toolbar"><strong>{fullScreen?"Reconstruction":"Reconstructed day"}</strong>{fullScreen&&<button type="button" aria-label="Return to Adventure" onClick={onCollapse}><X size={20}/></button>}{!fullScreen&&onExpand&&<button type="button" aria-label="Open full screen reconstruction" onClick={()=>{setSelected(null);onExpand()}}><Maximize2 size={18}/></button>}<button type="button" aria-label="Zoom out" onClick={()=>zoom(.7)}><ZoomOut size={18}/></button><button type="button" aria-label="Zoom in" onClick={()=>zoom(1.4)}><ZoomIn size={18}/></button><button type="button" aria-label="Confirm eligible estimates for this day" disabled={!onConfirmRecords||!allEligible.length} onClick={bulk}><CheckCheck size={21}/></button></div>
 <div className="ft-recon-status"><small>{fullScreen&&day?new Date(day+"T12:00:00").toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"})+" · ":""}{model.queue.length} to review · {allEligible.length} eligible</small>{fullScreen&&<button type="button" disabled={!model.queue.length||joining||editorOpen} onClick={nextReview}>Next <ChevronRight size={14}/></button>}</div>{fullScreen&&joining&&<div className="ft-recon-status"><small>Tap the other record to join</small><button type="button" onClick={onCancelJoin}>Cancel</button></div>}
 <div className="ft-recon-toolbar ft-recon-jumps">{RECONSTRUCTION_JUMPS.map(([label,m])=><button type="button" key={m} aria-label={"Jump to "+label+":00"} disabled={m>dayspan&&m!==1440} onClick={()=>{if(scroller.current)scroller.current.scrollTop=Math.min(m,dayspan)*scale}}>{label}</button>)}</div>
 <div className="ft-recon-toggles">{fullScreen&&<><small>Evidence</small><button type="button" aria-label="Show activities" aria-pressed={visible.activities} onClick={()=>setVisible(v=>({...v,activities:!v.activities}))}><Layers size={15}/></button></>}{railDefs.map(([id,label,I])=><button key={id} type="button" aria-label={"Show "+label} aria-pressed={visible[id]} data-rail={id} onClick={()=>setVisible(v=>({...v,[id]:!v[id]}))}><I size={15}/></button>)}</div>
 <div className="ft-recon-grid" style={{"--recon-rails":rails.length+(fullScreen&&visible.activities?1:0),...(fullScreen?{"--recon-template":"35px minmax(0,1.15fr) minmax(0,1fr) "+(visible.activities?"minmax(42px, .65fr) ":"")+rails.map(([id])=>id==="wifi"?"29px":"22px").join(" ")}:{})}}>
 <div className="ft-recon-head"><span>{fullScreen?"Time":""}</span><span>{fullScreen?"Location":"Activity"}</span>{fullScreen?<><span>Journey</span>{visible.activities&&<span title="Activities"><CalendarDays size={15}/></span>}</>:<span>Place</span>}{railDefs.filter(([id])=>visible[id]).map(([id,label,I])=><span key={id} title={label} data-rail={id}><I size={15}/></span>)}</div>
 <div className="ft-recon-scroll" ref={scroller}>
 <div className="ft-recon-body" style={{height}}>
 {Array.from({length:Math.floor(dayspan/30)},(_,i)=>i*30).map(m=><div key={m} className="ft-recon-hour" style={{top:m*scale}}><small>{weekTime(m)}</small></div>)}
 <div className="ft-recon-time-spacer"/>
 <div className="ft-recon-track ft-recon-main">{track(fullScreen?columns.locations:projection.groups,(r,s)=>bubble(r,s))}{!fullScreen&&<div className="ft-recon-inner">{track(projection.activities,(r,s)=>bubble(r,s,true))}</div>}</div>
 {fullScreen&&<div className="ft-recon-track ft-recon-journey-track">{track(columns.journeys,(r,s)=>bubble(r,s))}</div>}
 {fullScreen&&visible.activities&&<div className="ft-recon-track ft-recon-activity-track">{track(projection.activities,(r,s)=>bubble(r,s,true))}</div>}
 {!fullScreen&&<div className="ft-recon-track ft-recon-place">{track(projection.groups.filter(r=>r.kind==="location"),(r,s)=>{const name=r.candidate?.title||r.title,num=name.match(/^\s*(\d+[a-z]?)\b/i)?.[1];return <button key={r.id} type="button" className="ft-recon-place-bar" data-state={r.state} style={s} title={name+" "+time(r)} aria-label={name+" "+time(r)} onClick={()=>show(r)}>{(r.end-r.start)*scale>=14?<span className="ft-recon-rail-label" style={{"--recon-label-half":Math.min(65,(r.end-r.start)*scale/2)+"px",maxWidth:Math.max(0,Math.min(130,(r.end-r.start)*scale-4))}}>{(num||name)+(r.candidate?"?":"")}</span>:""}</button>})}</div>}
 {railDefs.filter(([id])=>visible[id]).map(([id])=><div className="ft-recon-track ft-recon-rail" data-rail={id} key={id}>{track(projection.rails[id],(r,s)=>{const I=iconFor(r);return <button key={r.id} type="button" className={"ft-recon-evidence-bar"+(r.start===r.end?" point":"")} data-state={r.state} style={s} onClick={()=>show(r)} title={r.title+" "+time(r)} aria-label={r.title+" "+time(r)}>{r.kind==="wifi"?<span className="ft-recon-rail-label" style={{"--recon-label-half":Math.min(65,Math.max(1,(r.end-r.start)*scale/2))+"px",maxWidth:Math.max(0,Math.min(130,(r.end-r.start)*scale-4))}}>{reconstructionConnectionLabel(r,places)}</span>:(r.end-r.start)*scale>=15||r.start===r.end?<span className="ft-recon-evidence-symbol"><I size={12}/></span>:null}</button>})}</div>)}
 </div></div></div>
 {active&&!editorOpen&&<section className="ft-recon-details" aria-label="Selected reconstruction details"><div className="ft-recon-toolbar"><strong>{active.candidate?"Possible: "+active.candidate.title:active.title}</strong><button type="button" aria-label="Close details" onClick={()=>setSelected(null)}><X size={18}/></button></div><small>{time(active)} · {status(active)}</small>{active.candidate&&<small>Linked Wi-Fi covers {Math.round(active.candidate.coverage*100)}% of this interval. This is a suggestion, not a confirmed visit.</small>}
 {(active.members||[active]).map(r=><div key={r.id} className="ft-recon-detail-row"><small>{r.title} · {time(r)} · {status(r)}</small><small>{r.detail}</small>{eligible(r)&&onConfirmRecords?<button type="button" onClick={()=>{if(window.confirm("Confirm "+r.title+" "+time(r)+" as shown?"))doConfirm([r])}}><Check size={16}/> Confirm</button>:null}{(r.recordId||r.socialId)&&<button type="button" onClick={()=>{setSelected(null);onOpen(r)}}>Edit / review original record</button>}{r.kind==="suggestion"&&<button type="button" onClick={()=>onReview(r)}>Review suggested activity</button>}</div>)}
 {active.members&&model.entries.filter(r=>!["location","journey"].includes(r.kind)&&(r.start===r.end?r.start>=active.start&&r.start<active.end:r.start<active.end&&r.end>active.start)).length>0&&<details><summary>Overlapping evidence</summary>{model.entries.filter(r=>!["location","journey"].includes(r.kind)&&(r.start===r.end?r.start>=active.start&&r.start<active.end:r.start<active.end&&r.end>active.start)).map(r=><div key={r.id} className="ft-recon-detail-row"><small>{time(r)} · {r.title}</small><small>{r.detail}</small></div>)}</details>}
 </section>}
 {(notice||externalNotice)&&<small role="status">{notice||externalNotice}</small>}
 {!fullScreen&&<small>White: location and phone evidence · Red: health · Amber: unresolved · Green tick: confirmed. Raw observations are never confirmed as activities.</small>}
 </section>;
}
