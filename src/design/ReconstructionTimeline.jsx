import React,{useMemo,useState,useRef} from "react";
import {Check,CheckCheck,X,MapPin,Wifi,Bluetooth,Footprints,Activity,Camera,CreditCard,Phone,MessageCircle,Utensils,CarFront,Bike,Pause,ZoomIn,ZoomOut} from "lucide-react";
import {weekTime} from "./calendarWeek.js";
import {reconstructionTimeline,reconstructionLanes,quickConfirmable} from "./reconstructionTimeline.js";
const time=r=>weekTime(r.start)+(r.end>r.start?"–"+weekTime(r.end):"");
const railDefs=[["wifi","Connections",Wifi],["motion","Phone motion",Footprints],["health","Health activity",Activity],["markers","Other evidence",MessageCircle]];
const iconFor=r=>r.kind==="wifi"?Wifi:r.kind==="bluetooth"?Bluetooth:r.kind==="health"||r.kind==="exercise"?Activity:r.kind==="wallet"?CreditCard:r.kind==="photo"?Camera:r.kind==="food"?Utensils:r.kind==="social"?(/call/i.test(r.detail)?Phone:MessageCircle):/vehicle|car/i.test(r.title)?CarFront:/cycl/i.test(r.title)?Bike:/still/i.test(r.title)?Pause:Footprints;
const status=r=>r.state==="confirmed"?"Confirmed":r.state==="inferred"?"Estimated":r.state==="observed"?"Recorded evidence":r.state==="planned"?"Planned":"Needs review";
export default function ReconstructionTimeline({model,records,places,onOpen,onReview,onConfirmRecords,canConfirmRecords=true}){
 const projection=useMemo(()=>reconstructionTimeline(model.entries,records,places),[model.entries,records,places]);
 const [scale,setScale]=useState(2.5),[visible,setVisible]=useState({wifi:true,motion:true,health:true,markers:true}),[selected,setSelected]=useState(null),[notice,setNotice]=useState("");
 const scroller=useRef(null);
 const dayspan=Math.min(1440,Math.max(60,Math.ceil(model.limit/60)*60)),height=dayspan*scale;
 const eligible=r=>canConfirmRecords&&quickConfirmable(r,records,places,model.limit);
 const allEligible=projection.groups.flatMap(g=>g.members.filter(eligible));
 const show=r=>{setSelected(r);setNotice("")};
 const active=selected&&(projection.groups.find(g=>g.id===selected.id)||model.entries.find(r=>r.id===selected.id));
 const doConfirm=rows=>{try{onConfirmRecords(rows);setNotice(rows.length+" record"+(rows.length===1?"":"s")+" confirmed. Original evidence retained.");setSelected(null)}catch(e){setNotice(e.message||String(e))}};
 const bulk=()=>{if(allEligible.length&&window.confirm("Confirm "+allEligible.length+" recognised location / journey estimates for this day as shown? Unknown locations, conflicts, unverified social contacts and other suggestions remain for individual review."))doConfirm(allEligible)};
 const zoom=direction=>{const minute=(scroller.current?.scrollTop||0)/scale,next=Math.max(1.2,Math.min(8,scale*direction));setScale(next);requestAnimationFrame(()=>{if(scroller.current)scroller.current.scrollTop=minute*next})};
 const lanes=rows=>reconstructionLanes(rows,scale);
 const shape=(r,lane,count)=>({top:r.start*scale,height:Math.max(1,(r.end-r.start)*scale),left:(lane/count*100)+"%",width:(100/count)+"%"});
 const track=(rows,render)=>{const positioned=lanes(rows),count=Math.max(1,...positioned.map(p=>p.lane+1));return positioned.map(({row,lane})=>render(row,shape(row,lane,count)))};
 const bubble=(r,style,activity=false)=>{
  const isPoint=r.start===r.end,confirmed=r.state==="confirmed",members=r.members||[r],needs=members.filter(m=>m.state!=="confirmed"),quick=needs.length>0&&needs.every(eligible);
  const label=r.candidate?"Possible: "+r.candidate.title:r.title;
  return <div key={r.id} className={"ft-recon-bubble"+(activity?" activity":"")+(isPoint?" point":"")} data-state={r.state} style={style}>
   <button type="button" className="ft-recon-bubble-label" aria-label={label+" "+time(r)+" "+status(r)} onClick={()=>show(r)} title={label+" "+time(r)}>{isPoint?<Utensils size={13}/>:<><b>{label}</b>{(r.end-r.start)*scale>=32&&<small>{time(r)}</small>}</>}</button>
   {!activity&&<button type="button" className="ft-recon-tick" data-confirmed={confirmed} aria-label={confirmed?"Confirmed: "+label:"Confirm or review "+label} onClick={()=>{if(confirmed){show(r);return}if(quick&&onConfirmRecords){if(window.confirm("Confirm "+label+" "+time(r)+" as shown?"))doConfirm(needs)}else{show(r)}}}><Check size={13}/></button>}
  </div>;
 };
 return <section className="ft-recon-timeline">
 <div className="ft-recon-toolbar"><strong>Reconstructed day</strong><button type="button" aria-label="Zoom out" onClick={()=>zoom(.7)}><ZoomOut size={18}/></button><button type="button" aria-label="Zoom in" onClick={()=>zoom(1.4)}><ZoomIn size={18}/></button><button type="button" aria-label="Confirm eligible estimates for this day" disabled={!onConfirmRecords||!allEligible.length} onClick={bulk}><CheckCheck size={21}/></button></div>
 <small>{model.queue.length} to review · {allEligible.length} eligible for bulk confirmation</small>
 <div className="ft-recon-toolbar ft-recon-jumps">{[["00:00",0],["Morning",480],["Afternoon",720],["Evening",1080]].map(([label,m])=><button type="button" key={m} disabled={m>=dayspan} onClick={()=>{if(scroller.current)scroller.current.scrollTop=m*scale}}>{label}</button>)}</div>
 <div className="ft-recon-toggles">{railDefs.map(([id,label,I])=><button key={id} type="button" aria-label={"Show "+label} aria-pressed={visible[id]} data-rail={id} onClick={()=>setVisible(v=>({...v,[id]:!v[id]}))}><I size={15}/></button>)}</div>
 <div className="ft-recon-grid" style={{"--recon-rails":railDefs.filter(([id])=>visible[id]).length}}>
 <div className="ft-recon-head"><span/><span>Activity</span><span><MapPin size={15}/></span>{railDefs.filter(([id])=>visible[id]).map(([id,label,I])=><span key={id} title={label} data-rail={id}><I size={15}/></span>)}</div>
 <div className="ft-recon-scroll" ref={scroller}>
 <div className="ft-recon-body" style={{height}}>
 {Array.from({length:Math.floor(dayspan/30)},(_,i)=>i*30).map(m=><div key={m} className="ft-recon-hour" style={{top:m*scale}}><small>{weekTime(m)}</small></div>)}
 <div className="ft-recon-time-spacer"/>
 <div className="ft-recon-track ft-recon-main">{track(projection.groups,(r,s)=>bubble(r,s))}<div className="ft-recon-inner">{track(projection.activities,(r,s)=>bubble(r,s,true))}</div></div>
 <div className="ft-recon-track ft-recon-place">{track(projection.groups.filter(r=>r.kind==="location"),(r,s)=>{const name=r.candidate?.title||r.title,num=name.match(/^\s*(\d+[a-z]?)\b/i)?.[1];return <button key={r.id} type="button" className="ft-recon-place-bar" data-state={r.state} style={s} title={name+" "+time(r)} aria-label={name+" "+time(r)} onClick={()=>show(r)}>{(r.end-r.start)*scale>=14?(num||name)+(r.candidate?"?":""):""}</button>})}</div>
 {railDefs.filter(([id])=>visible[id]).map(([id])=><div className="ft-recon-track ft-recon-rail" data-rail={id} key={id}>{track(projection.rails[id],(r,s)=>{const I=iconFor(r);return <button key={r.id} type="button" className={"ft-recon-evidence-bar"+(r.start===r.end?" point":"")} data-state={r.state} style={s} onClick={()=>show(r)} title={r.title+" "+time(r)} aria-label={r.title+" "+time(r)}>{(r.end-r.start)*scale>=15||r.start===r.end?<I size={12}/>:null}</button>})}</div>)}
 </div></div></div>
 {active&&<section className="ft-recon-details" aria-label="Selected reconstruction details"><div className="ft-recon-toolbar"><strong>{active.candidate?"Possible: "+active.candidate.title:active.title}</strong><button type="button" aria-label="Close details" onClick={()=>setSelected(null)}><X size={18}/></button></div><small>{time(active)} · {status(active)}</small>{active.candidate&&<small>Linked Wi-Fi covers {Math.round(active.candidate.coverage*100)}% of this interval. This is a suggestion, not a confirmed visit.</small>}
 {(active.members||[active]).map(r=><div key={r.id} className="ft-recon-detail-row"><small>{r.title} · {time(r)} · {status(r)}</small><small>{r.detail}</small>{eligible(r)&&onConfirmRecords?<button type="button" onClick={()=>{if(window.confirm("Confirm "+r.title+" "+time(r)+" as shown?"))doConfirm([r])}}><Check size={16}/> Confirm</button>:null}{(r.recordId||r.socialId)&&<button type="button" onClick={()=>onOpen(r)}>Edit / review original record</button>}{r.kind==="suggestion"&&<button type="button" onClick={()=>onReview(r)}>Review suggested activity</button>}</div>)}
 {active.members&&model.entries.filter(r=>!["location","journey"].includes(r.kind)&&(r.start===r.end?r.start>=active.start&&r.start<active.end:r.start<active.end&&r.end>active.start)).length>0&&<details><summary>Overlapping evidence</summary>{model.entries.filter(r=>!["location","journey"].includes(r.kind)&&(r.start===r.end?r.start>=active.start&&r.start<active.end:r.start<active.end&&r.end>active.start)).map(r=><div key={r.id} className="ft-recon-detail-row"><small>{time(r)} · {r.title}</small><small>{r.detail}</small></div>)}</details>}
 </section>}
 {notice&&<small role="status">{notice}</small>}
 <small>White: location and phone evidence · Red: health · Amber: unresolved · Green tick: confirmed. Raw observations are never confirmed as activities.</small>
 </section>;
}
