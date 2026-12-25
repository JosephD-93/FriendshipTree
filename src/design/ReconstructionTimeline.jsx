import React,{useMemo,useState,useRef,useLayoutEffect} from "react";
import {Check,CheckCheck,X,Maximize2,Minimize2,CalendarDays,ChevronLeft,ChevronRight,Layers,List,Clock,Wifi,Bluetooth,Footprints,Activity,Camera,CreditCard,Phone,MessageCircle,Utensils,CarFront,Bike,Pause,ZoomIn,ZoomOut} from "lucide-react";
import {weekTime} from "./calendarWeek.js";
import ReconstructionStickyLabel from "./ReconstructionStickyLabel.jsx";
import CalendarCompressionButton from "./CalendarCompressionButton.jsx";
import FullScreenButton from "./FullScreenButton.jsx";
import {orderedTimelineReview,stepTimelineReview,reviewInterval,compactEvidenceOverlaps} from "./timelineReviewNavigation.js";
import {reconstructionTimeline,quickConfirmable,reconstructionClusterLanes,reconstructionColumns,reconstructionConnectionLabel,reconstructionTimeMarks} from "./reconstructionTimeline.js";
const time=r=>weekTime(r.start)+(r.end>r.start?"–"+weekTime(r.end):"");
const railDefs=[["wifi","Connections",Wifi],["motion","Phone motion",Footprints],["health","Health activity",Activity],["markers","Other evidence",MessageCircle]];
const iconFor=r=>r.kind==="wifi"?Wifi:r.kind==="bluetooth"?Bluetooth:r.kind==="health"||r.kind==="exercise"?Activity:r.kind==="wallet"?CreditCard:r.kind==="photo"?Camera:r.kind==="food"?Utensils:r.kind==="social"?(/call/i.test(r.detail)?Phone:MessageCircle):/vehicle|car/i.test(r.title)?CarFront:/cycl/i.test(r.title)?Bike:/still/i.test(r.title)?Pause:Footprints;
const status=r=>r.state==="confirmed"?"Confirmed":r.state==="inferred"?"Estimated":r.state==="observed"?"Recorded evidence":r.state==="planned"?"Planned":"Needs review";
export default function ReconstructionTimeline({model,records,places,onOpen,onReview,onConfirmRecords,onConfirmSocial,canConfirmRecords=true,day,fullScreen=false,onExpand,onCollapse,activeRecordId,joining=false,onCancelJoin,editorOpen=false,externalNotice="",reviewQueue=model.queue,deferredCount=0,onDefer,onRestoreDeferred,renderCompactRecord,compactTheme,multiActive=false,onSelectRecords,multiNotice=""}){
 const projection=useMemo(()=>reconstructionTimeline(model.entries,records,places),[model.entries,records,places]);
 const [scale,setScale]=useState(2.5),[mode,setMode]=useState("events"),[visible,setVisible]=useState({wifi:false,motion:false,health:false,markers:false,activities:false}),[selected,setSelected]=useState(null),[notice,setNotice]=useState("");
 const scroller=useRef(null),[reviewCursor,setReviewCursor]=useState(null),[confirmBusy,setConfirmBusy]=useState(false);const confirmLock=useRef(false);const compact=mode==="events"&&!!renderCompactRecord;
 const queue=useMemo(()=>orderedTimelineReview(reviewQueue),[reviewQueue]);
 const focused=reviewCursor&&queue.find(r=>r.id===reviewCursor.id);
 const reviewed=reviewCursor&&!focused&&model.entries.find(r=>r.id===reviewCursor.id&&r.state==="confirmed");
 const highlight=focused||reviewed;
 const reviewIndex=focused?queue.findIndex(r=>r.id===focused.id):-1;
 const dayspan=Math.min(1440,Math.max(60,Math.ceil(model.limit/60)*60)),height=dayspan*scale;
 const eligible=r=>canConfirmRecords&&quickConfirmable(r,records,places,model.limit);
 const allEligible=projection.groups.flatMap(g=>g.members.filter(eligible));
 const show=r=>{setNotice("");const members=r.members||[r];if(members.length===1&&((r.kind==="location"||r.kind==="journey")&&members[0].recordId||r.kind==="social"&&members[0].socialId)){setSelected(null);onOpen(members[0]);return}setSelected(r)};
 const active=selected&&(projection.groups.find(g=>g.id===selected.id)||queue.find(r=>r.id===selected.id)||model.entries.find(r=>r.id===selected.id));
 const doConfirm=rows=>{try{onConfirmRecords(rows);setNotice(rows.length+" record"+(rows.length===1?"":"s")+" confirmed. Original evidence retained.");setSelected(null)}catch(e){setNotice(e.message||String(e))}};
 const bulk=()=>{if(allEligible.length&&window.confirm("Confirm "+allEligible.length+" recognised location / journey estimates for this day as shown? Unknown locations, conflicts, unverified social contacts and other suggestions remain for individual review."))doConfirm(allEligible)};
 const zoom=direction=>{const minute=(scroller.current?.scrollTop||0)/scale,next=Math.max(1.2,Math.min(8,scale*direction));setScale(next);requestAnimationFrame(()=>{if(scroller.current)scroller.current.scrollTop=minute*next})};
 const shape=(r,lane,count)=>({top:r.start*scale,height:Math.max(1,(r.end-r.start)*scale),left:(lane/count*100)+"%",width:(100/count)+"%"});
 const track=(rows,render)=>reconstructionClusterLanes(rows,scale).map(({row,lane,count})=>render(row,shape(row,lane,count)));
 const bubble=(r,style,activity=false)=>{
  const isPoint=r.start===r.end,members=r.members||[r];
  const label=r.candidate?"Possible: "+r.candidate.title:r.title;
  return <div key={r.id} className={"ft-recon-bubble"+(activity?" activity":"")+(isPoint?" point":"")} data-state={r.state} data-kind={r.kind} data-selected={members.some(m=>m.recordId&&m.recordId===activeRecordId)||selected?.id===r.id} data-review-focus={!!focused&&members.some(m=>m.id===focused.id)} style={style}>
   <button type="button" className="ft-recon-bubble-label" aria-label={label+" "+time(r)+" "+status(r)} onClick={()=>show(r)} title={label+" "+time(r)}>{isPoint?<Utensils size={13}/>:<ReconstructionStickyLabel><b>{label}</b>{(r.end-r.start)*scale>=32&&<small>{time(r)}</small>}</ReconstructionStickyLabel>}</button>
  </div>;
 };
 const stepReview=direction=>{
  const next=stepTimelineReview(queue,reviewCursor,direction);if(!next)return;
  setReviewCursor(next);setSelected(null);setNotice("");
  if(["pendingTask","pendingEvent","workoutEvent","suggestion"].includes(next.kind))setVisible(v=>({...v,activities:true}));
  if(next.kind==="social")setVisible(v=>({...v,markers:true}));

 };
 const jumpToReview=row=>{const el=scroller.current;if(!el||!row)return;if(compact){const target=[...el.querySelectorAll("[data-compact-start]")].find(n=>Number(n.dataset.compactStart)<=row.start&&Number(n.dataset.compactEnd)>row.start);target?.scrollIntoView({block:"center",behavior:"instant"});}else{const y=(row.start+Math.min(Math.max(0,row.end-row.start),el.clientHeight/scale*.5)/2)*scale-el.clientHeight*.4;el.scrollTop=Math.max(0,y);el.scrollIntoView({block:"nearest",behavior:"instant"});}};
 useLayoutEffect(()=>{if(!highlight)return;const frame=requestAnimationFrame(()=>jumpToReview(highlight));return()=>cancelAnimationFrame(frame)},[reviewCursor?.id,compact,scale,fullScreen]);
 const reviewFocused=()=>{if(!focused)return;if(["pendingTask","pendingEvent","workoutEvent","suggestion"].includes(focused.kind)){onReview(focused);return}const group=projection.groups.find(g=>g.members.some(m=>m.id===focused.id));if(focused.recordId||focused.socialId){onOpen(focused);return}show(group||focused)};
 const confirmFocused=async()=>{if(!focused||confirmLock.current)return;confirmLock.current=true;setConfirmBusy(true);try{jumpToReview(focused);if(eligible(focused)&&onConfirmRecords){doConfirm([focused]);return}if(focused.kind==="social"&&onConfirmSocial&&await onConfirmSocial(focused)){setNotice("Interaction confirmed.");return}reviewFocused()}catch(e){setNotice(e.message||String(e))}finally{confirmLock.current=false;setConfirmBusy(false)}};
 const deferFocused=()=>{if(focused&&onDefer){onDefer(focused.id);setSelected(null)}};
 const interval=highlight?reviewInterval(highlight,dayspan,scale):null;
 const rails=railDefs.filter(([id])=>visible[id]);
 const columns=reconstructionColumns(projection.groups);
 const compactRows=records.filter(r=>r.start<model.limit).map(r=>({...r,end:Math.min(r.end,model.limit)})).filter(r=>r.end>r.start);
 const compactRails=[...(visible.activities?[["activities","Activities",CalendarDays]]:[]),...rails];
 const compactItems=id=>id==="activities"?projection.activities:projection.rails[id]||[];
 const changeMode=next=>{if(next===mode)return;setSelected(null);setMode(next)};
 return <section className={"ft-recon-timeline"+(fullScreen?" full-screen":"")+(compact?" compact-events":"")} style={compactTheme} data-editor-open={editorOpen}>
 <div className="ft-recon-toolbar" role="group" aria-label="Day in order view"><strong>Day in order</strong><CalendarCompressionButton compressed={compact} onToggle={()=>changeMode(compact?"timeline":"events")} disabled={multiActive||joining||editorOpen}/>{(fullScreen||onExpand)&&<FullScreenButton expanded={fullScreen} label={fullScreen?"Return to Adventure":"Expand Day in order"} onToggle={()=>{if(fullScreen)onCollapse?.();else{setSelected(null);onExpand?.()}}}/>}{!compact&&<><button type="button" aria-label="Zoom out" onClick={()=>zoom(.7)}><ZoomOut size={18}/></button><button type="button" aria-label="Zoom in" onClick={()=>zoom(1.4)}><ZoomIn size={18}/></button></>}<button type="button" aria-label="Confirm eligible estimates for this day" disabled={!onConfirmRecords||!allEligible.length} onClick={bulk}><CheckCheck size={21}/></button></div>
 {multiNotice&&<small role="status">{multiNotice}</small>}
 <div className="ft-recon-status ft-recon-review-nav"><small>{reviewIndex>=0?(reviewIndex+1)+" of "+queue.length+" to review":queue.length+" to review"}</small><div className="ft-recon-review-arrows"><button type="button" aria-label="Previous item to review" disabled={!queue.length||joining||editorOpen||confirmBusy} onClick={()=>stepReview(-1)}><ChevronLeft size={17}/></button><button type="button" aria-label="Next item to review" disabled={!queue.length||joining||editorOpen||confirmBusy} onClick={()=>stepReview(1)}><ChevronRight size={17}/></button></div></div>
 {focused&&!editorOpen&&!joining&&<div className="ft-recon-review-target"><button type="button" className="ft-recon-review-preview" aria-label={"Jump to "+focused.title+" at "+time(focused)} onClick={()=>jumpToReview(focused)}>{time(focused)} · {focused.title}</button><button type="button" className="ft-recon-review-confirm" aria-label="Confirm selected review item" title="Confirm or open required details" disabled={confirmBusy} onClick={confirmFocused}><Check size={20}/></button><button type="button" onClick={reviewFocused} disabled={confirmBusy}>Review</button>{onDefer&&<button type="button" onClick={deferFocused}>Later</button>}</div>}
 {deferredCount>0&&<div className="ft-recon-review-deferred"><small>{deferredCount} deferred</small><button type="button" onClick={onRestoreDeferred}>Restore to review</button></div>}{joining&&<div className="ft-recon-status"><small>Tap the other record to join</small><button type="button" onClick={onCancelJoin}>Cancel</button></div>}
 <div className="ft-recon-toggles"><small>Evidence</small><button type="button" aria-label="Show activities" aria-pressed={visible.activities} onClick={()=>setVisible(v=>({...v,activities:!v.activities}))}><Layers size={15}/></button>{railDefs.map(([id,label,I])=><button key={id} type="button" aria-label={"Show "+label} aria-pressed={visible[id]} data-rail={id} onClick={()=>setVisible(v=>({...v,[id]:!v[id]}))}><I size={15}/></button>)}</div>
 {compact?<div className="ft-recon-grid ft-compact-grid" style={{"--compact-rails":compactRails.length}}>{compactRails.length>0&&<div className="ft-compact-row ft-compact-head"><span/>{compactRails.map(([id,label,I])=><span key={id} data-rail={id} title={label}><I size={15}/></span>)}</div>}<div className="ft-recon-scroll ft-compact-scroll" ref={scroller}>{compactRows.map(m=>{const activeInterval=highlight&&compactEvidenceOverlaps(highlight,m);return <div className="ft-compact-row" key={m.id} data-compact-start={m.start} data-compact-end={m.end} data-review-focus={!!activeInterval} data-reviewed={!!reviewed&&!!activeInterval}>{renderCompactRecord(records.find(r=>r.id===m.id)||m)}{compactRails.map(([id])=><div key={id} className="ft-compact-evidence" data-rail={id}>{compactItems(id).filter(r=>compactEvidenceOverlaps(r,m)).map(r=>{const I=iconFor(r);return <button type="button" key={r.id} title={r.title+" "+time(r)} aria-label={r.title+" "+time(r)} onClick={()=>show(r)}>{r.kind==="wifi"?reconstructionConnectionLabel(r,places):<I size={14}/>}</button>})}</div>)}</div>})}{!compactRows.length&&<small>No recorded intervals yet.</small>}</div></div>:<div className="ft-recon-grid" style={{"--recon-template":"35px minmax(0,1.15fr) minmax(0,1fr) "+(visible.activities?"minmax(42px, .65fr) ":"")+rails.map(([id])=>id==="wifi"?"29px":"22px").join(" ")}}>
 <div className="ft-recon-head"><span>Time</span><span>Location</span><span>Journey</span>{visible.activities&&<span title="Activities"><CalendarDays size={15}/></span>}{railDefs.filter(([id])=>visible[id]).map(([id,label,I])=><span key={id} title={label} data-rail={id}><I size={15}/></span>)}</div>
 <div className="ft-recon-scroll" ref={scroller}>
 <div className="ft-recon-body" style={{height}}>
 {interval&&<div className="ft-recon-review-band" aria-hidden="true" data-reviewed={!!reviewed} style={interval}/> }
 {reconstructionTimeMarks(dayspan).map(({minute:m,major,terminal})=><div key={m} className="ft-recon-hour" data-major={major} data-terminal={terminal} style={{top:m*scale}}><small>{major?m/60:weekTime(m)}</small></div>)}
 <div className="ft-recon-time-spacer"/>
 <div className="ft-recon-track ft-recon-main">{track(columns.locations,(r,s)=>bubble(r,s))}</div>
 <div className="ft-recon-track ft-recon-journey-track">{track(columns.journeys,(r,s)=>bubble(r,s))}</div>
 {visible.activities&&<div className="ft-recon-track ft-recon-activity-track">{track(projection.activities,(r,s)=>bubble(r,s,true))}</div>}
 {railDefs.filter(([id])=>visible[id]).map(([id])=><div className="ft-recon-track ft-recon-rail" data-rail={id} key={id}>{track(projection.rails[id],(r,s)=>{const I=iconFor(r);return <button key={r.id} type="button" className={"ft-recon-evidence-bar"+(r.start===r.end?" point":"")} data-state={r.state} style={s} onClick={()=>show(r)} title={r.title+" "+time(r)} aria-label={r.title+" "+time(r)}>{r.kind==="wifi"?<ReconstructionStickyLabel rotated>{reconstructionConnectionLabel(r,places)}</ReconstructionStickyLabel>:(r.end-r.start)*scale>=15||r.start===r.end?<ReconstructionStickyLabel><I size={12}/></ReconstructionStickyLabel>:null}</button>})}</div>)}
 </div></div></div>}
 {active&&!editorOpen&&<section className="ft-recon-details" aria-label="Selected reconstruction details"><div className="ft-recon-toolbar"><strong>{active.candidate?"Possible: "+active.candidate.title:active.title}</strong><button type="button" aria-label="Close details" onClick={()=>setSelected(null)}><X size={18}/></button></div><small>{time(active)} · {status(active)}</small>{active.candidate&&<small>Linked Wi-Fi covers {Math.round(active.candidate.coverage*100)}% of this interval. This is a suggestion, not a confirmed visit.</small>}
 {(active.members||[active]).map(r=><div key={r.id} className="ft-recon-detail-row"><small>{r.title} · {time(r)} · {status(r)}</small><small>{r.detail}</small>{eligible(r)&&onConfirmRecords?<button type="button" onClick={()=>{if(window.confirm("Confirm "+r.title+" "+time(r)+" as shown?"))doConfirm([r])}}><Check size={16}/> Confirm</button>:null}{(r.recordId||r.socialId)&&<button type="button" onClick={()=>{setSelected(null);onOpen(r)}}>Edit / review original record</button>}{["suggestion","pendingTask","pendingEvent","workoutEvent"].includes(r.kind)&&<button type="button" onClick={()=>onReview(r)}>Review activity</button>}</div>)}
 {active.members&&model.entries.filter(r=>!["location","journey"].includes(r.kind)&&(r.start===r.end?r.start>=active.start&&r.start<active.end:r.start<active.end&&r.end>active.start)).length>0&&<details><summary>Overlapping evidence</summary>{model.entries.filter(r=>!["location","journey"].includes(r.kind)&&(r.start===r.end?r.start>=active.start&&r.start<active.end:r.start<active.end&&r.end>active.start)).map(r=><div key={r.id} className="ft-recon-detail-row"><small>{time(r)} · {r.title}</small><small>{r.detail}</small></div>)}</details>}
 </section>}
 {(notice||externalNotice)&&<small role="status">{notice||externalNotice}</small>}
 {!fullScreen&&<small>White: journeys · Green: locations · Amber: review. Evidence observations are not confirmed activities.</small>}
 </section>;
}
