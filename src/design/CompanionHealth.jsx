import React,{useState} from "react";
import {Check,X,Plus,Download,UserRound} from "lucide-react";
import {companionJournal,addCompanion,latestCompanionEntries,recordCompanionEntry,companionExport} from "./companionHealth.js";
import {saveSymptoms} from "./symptomSession.js";
import {localDay} from "./symptomModel.js";
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random();
const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";
const blank=(day)=>({entryId:uid(),day,time:"",endDay:"",endTime:"",zone:zone(),precision:"date-only",source:"",kind:"symptom",title:"",severity:"",notes:"",reason:"",consent:false});
export default function CompanionHealth({data,day,busy,error,onClose}){
 const j=companionJournal(data),[personId,setPersonId]=useState(""),[name,setName]=useState(""),[permission,setPermission]=useState(false),[draft,setDraft]=useState(null),[notice,setNotice]=useState("");
 const person=j.people.find(p=>p.id===personId),entries=person?latestCompanionEntries(j,person.id):[];
 const patch=v=>setDraft(d=>({...d,...v}));
 async function create(){setNotice("");const id=uid();if(await saveSymptoms(d=>addCompanion(d,{id,name,consent:permission}))){setPersonId(id);setName("");setPermission(false);setDraft(blank(day));}}
 async function save(e){e.preventDefault();setNotice("");if(await saveSymptoms(d=>recordCompanionEntry(d,{...draft,personId,revisionId:uid()}))){setDraft(null);setNotice("Entry saved in the encrypted diary.");}}
 async function exportDiary(){setNotice("");if(!person||!window.confirm("Export only this person's diary and correction history? The exported file is not encrypted. Share it only with their permission."))return;try{
  const content=JSON.stringify(companionExport(data,person.id),null,2),file=new File([content],"companion-health-diary.json",{type:"application/json"});
  if(navigator.canShare?.({files:[file]})&&navigator.share){await navigator.share({files:[file],title:"Health diary"});return;}
  const url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice("Export requested. Check your downloads; keep the file private.");
 }catch(e){if(e.name!=="AbortError")setNotice(e.message||"Export unavailable on this device.");}}
 return <section className="ft-symptom-editor ft-companion-editor"><header><button type="button" aria-label="Back to my symptoms" onClick={onClose}><X size={22}/></button><strong>Someone else's health diary</strong><UserRound size={22}/></header>
 <small>Only with their permission. This diary is kept separately from your own health statistics inside the encrypted health vault. It is a personal record, not a clinical diagnosis.</small>
 <label>Person<select value={personId} onChange={e=>{setPersonId(e.target.value);setDraft(null);setNotice("")}}><option value="">Add someone</option>{j.people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
 {!person?<><label>Name or nickname<input value={name} onChange={e=>setName(e.target.value)} placeholder="Name"/></label><label className="ft-companion-check"><input type="checkbox" checked={permission} onChange={e=>setPermission(e.target.checked)}/> They have agreed that I can keep this health diary.</label><button type="button" disabled={busy||!name.trim()||!permission} onClick={create}><Plus size={18}/> Create diary</button></>:<>
 <div className="ft-companion-actions"><button type="button" disabled={busy} onClick={()=>setDraft(blank(day))}><Plus size={18}/> New entry</button><button type="button" disabled={busy||!entries.length} onClick={exportDiary}><Download size={18}/> Export diary</button></div>
 {draft&&<form className="ft-symptom-editor" onSubmit={save}><header><button type="button" aria-label="Cancel entry" onClick={()=>setDraft(null)}><X size={22}/></button><strong>{draft.recordedAt?"Correct entry":"New entry"}</strong><button className="ft-private-confirm" type="submit" aria-label="Confirm diary entry" disabled={busy||!draft.consent||!draft.title.trim()||!draft.source}><Check size={24}/></button></header>
 <label>Type<select value={draft.kind} onChange={e=>patch({kind:e.target.value,severity:""})}><option value="symptom">Symptom</option><option value="medication">Medication</option><option value="impact">Impact on daily life</option></select></label>
 <label>{draft.kind==="medication"?"Medication name":draft.kind==="impact"?"Activity affected":"Symptom"}<input required value={draft.title} onChange={e=>patch({title:e.target.value})}/></label>
 <label>Information source<select required value={draft.source} onChange={e=>patch({source:e.target.value,severity:""})}><option value="">Choose source</option><option value="reported">They told me / self-reported</option><option value="observed">I personally observed</option></select></label>
 <label>Occurrence date<input required type="date" max={localDay(Date.now())} value={draft.day} onChange={e=>patch({day:e.target.value})}/></label>
 <label>Time accuracy<select value={draft.precision} onChange={e=>patch({precision:e.target.value,time:e.target.value==="date-only"?"":draft.time})}><option value="date-only">Date only / unknown time</option><option value="exact">Known time</option><option value="approximate">Approximate time</option></select></label>
 {draft.precision!=="date-only"&&<label>Start / occurrence time<input required type="time" value={draft.time} onChange={e=>patch({time:e.target.value})}/></label>}
 <details><summary>End date and time (optional)</summary><div className="ft-symptom-fields"><label>Date<input type="date" min={draft.day} max={localDay(Date.now())} value={draft.endDay} onChange={e=>patch({endDay:e.target.value,endTime:e.target.value?draft.endTime:""})}/></label><label>Time<input type="time" disabled={!draft.endDay} value={draft.endTime} onChange={e=>patch({endTime:e.target.value})}/></label></div></details>
 <label>Time zone<input required value={draft.zone} onChange={e=>patch({zone:e.target.value})}/></label>
 {draft.kind==="symptom"&&draft.source==="reported"&&<label>Severity they reported<select value={draft.severity??""} onChange={e=>patch({severity:e.target.value})}><option value="">Not reported</option>{Array.from({length:10},(_,i)=><option key={i+1} value={i+1}>{i+1}/10</option>)}</select></label>}
 <textarea rows={4} aria-label="Notes and impact" placeholder="Their words, your observations, medication dose, or impact on daily activities…" value={draft.notes} onChange={e=>patch({notes:e.target.value})}/>
 {draft.recordedAt&&<label>Reason for correction<input required value={draft.reason} onChange={e=>patch({reason:e.target.value})}/></label>}
 <label className="ft-companion-check"><input type="checkbox" checked={draft.consent} onChange={e=>patch({consent:e.target.checked})}/> I have permission to record this information.</label>
 <small>Recorded-at time is added when saved. Backdated entries and corrections are not presented as contemporaneous records.</small></form>}
 <strong>Diary history</strong>{entries.length===0&&<small>No entries yet.</small>}{entries.map(r=><button key={r.entryId} className="ft-companion-record" type="button" disabled={busy} onClick={()=>setDraft({...r,severity:r.severity??"",reason:"",consent:false})}><strong>{r.title}</strong><small>{r.day} {r.time||"· time unknown"} · {r.precision==="approximate"?"approximate · ":""}{r.source==="reported"?"Reported":"Observed"}{r.severity!==null?" · "+r.severity+"/10":""}</small><small>Recorded {new Date(r.recordedAt).toLocaleString("en-GB")}{r.previousRevisionId?" · corrected":""}</small></button>)}
 </>}{(notice||error)&&<p role="status">{error||notice}</p>}</section>;
}
