import React,{useState,useRef,useId,useEffect} from "react";
import {Check,CheckCheck,X,SkipForward,RefreshCw} from "lucide-react";
import {DesignButton} from "./DesignControls.jsx";
import {jpegPhotoDetails,embeddedPhotoFields} from "./photoExif.js";
import {metadataFromFile} from "../services/photoFileInfo.js";
import {jpegCaptureStamp,localStamp,journalPhotoTimeChoices} from "./calendarPhotoModel.js";
import PhotoTimeSuggestions from "./PhotoTimeSuggestions.jsx";
import {readAdventureEdits} from "./adventureEdits.js";
import {newPhotoBatch,advancePhotoBatch,photoBatchRemaining,saveVerifiedPhotoAt,preferredJournalPhotoTime,journalPhotoReady,retryPhotoRead} from "./photoImportBatch.js";
export default function CalendarPhotoImport({day,onPhoto,onSaved,initialTime="",palette,onClose,children}){
 const [draft,setDraft]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState("");const seq=useRef(0),formId=useId(),saving=useRef(false),reading=useRef(false),live=useRef(true);
 const [batch,setBatch]=useState(()=>newPhotoBatch([])),batchRef=useRef(batch),dateInput=useRef(null);
 const updateBatch=next=>{batchRef.current=next;setBatch(next)};
 useEffect(()=>{live.current=true;return()=>{live.current=false;seq.current++}},[]);
 async function inspect(file){
  const bytes=await retryPhotoRead(()=>file.slice(0,1024*1024).arrayBuffer()),details=jpegPhotoDetails(bytes),fields=embeddedPhotoFields(details),capture=details.captureDate||jpegCaptureStamp(bytes);
  const modified=new Date(file.lastModified),fallback=Number.isFinite(+modified)&&file.lastModified>0?localStamp(modified):"";
  // EXIF is the local clock at capture, not the phone's current time zone.
  const choices=journalPhotoTimeChoices(day,capture,fallback,initialTime,readAdventureEdits(localStorage));
  const preferred=preferredJournalPhotoTime(choices);
  return {meta:{...metadataFromFile(file),...fields},capture,details,useGps:false,choices,stamp:preferred?.stamp||"",source:preferred?.source||"manual",confirmed:preferred?.source==="capture"};
 }
 async function decode(file){return retryPhotoRead(()=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>typeof reader.result==="string"&&reader.result.startsWith("data:")?resolve(reader.result):reject(Error("Empty image data"));reader.onerror=()=>reject(reader.error||Error("Could not read image"));reader.onabort=()=>reject(Error("Image read interrupted"));reader.readAsDataURL(file)}))}
 async function pick(file){if(!file||reading.current)return;reading.current=true;const id=++seq.current;setBusy(true);setError("");setDraft(null);try{const info=await inspect(file),dataUrl=await decode(file);if(id!==seq.current)return;setDraft({...info,dataUrl});}catch(e){if(id===seq.current)setError(e.message||"Photo could not be read")}finally{reading.current=false;if(id===seq.current&&live.current)setBusy(false)}}
 function startBatch(files){if(reading.current||saving.current||photoBatchRemaining(batchRef.current))return;const next=newPhotoBatch(files);if(!next.files.length)return;updateBatch(next);void pick(next.files[0])}
 function advance(outcome){if(!live.current)return;const next=advancePhotoBatch(batchRef.current,outcome);updateBatch(next);setDraft(null);setError("");if(photoBatchRemaining(next))void pick(next.files[next.index]);else{setBusy(false);if(next.saved>0)onSaved?.()}}
 function skip(){if(reading.current||saving.current||!photoBatchRemaining(batchRef.current))return;advance("skipped")}
 function close(){if(reading.current||saving.current)return;if(photoBatchRemaining(batchRef.current)&&!window.confirm("Discard the "+photoBatchRemaining(batchRef.current)+" remaining photo(s)? Photos already saved will be kept."))return;onClose?.()}
 async function save(e){e.preventDefault();if(!draft||busy||saving.current||reading.current||!photoBatchRemaining(batchRef.current))return;if(!journalPhotoReady(draft)){setError("Choose or confirm the journal date and time first.");dateInput.current?.focus();return;}saving.current=true;setBusy(true);setError("");try{await onPhoto(draft.stamp.slice(0,10),draft.dataUrl,{...draft.meta,date:draft.stamp,captureDate:draft.capture||"",originalCaptureDate:draft.capture||"",journalTimeSource:draft.source,photoLocationEvidence:draft.useGps?"yes":"no"});saving.current=false;advance("saved")}catch(e){if(live.current)setError(e.message||"Photo could not be saved")}finally{saving.current=false;if(live.current&&!reading.current)setBusy(false)}}
 async function confirmVerified(){
  if(busy||saving.current||reading.current||photoBatchRemaining(batchRef.current)<2)return;
  saving.current=true;setBusy(true);setError("");
  const original=batchRef.current,files=original.files.slice(original.index),currentFile=files[0],currentDraft=draft;let failure="";
  try{
   for(const file of files){
    if(!live.current)break;
    const index=batchRef.current.files.indexOf(file,batchRef.current.index);if(index<0)continue;
    try{
     // Never replace an explicit adjustment to the currently displayed photo.
     const info=file===currentFile&&currentDraft?currentDraft:await inspect(file);
     if(info.source!=="capture"||!info.capture||!journalPhotoReady(info))continue;
     const dataUrl=info.dataUrl||await decode(file);if(!live.current)break;
     await onPhoto(info.stamp.slice(0,10),dataUrl,{...info.meta,date:info.stamp,captureDate:info.capture,originalCaptureDate:info.capture,journalTimeSource:"capture",photoLocationEvidence:info.useGps?"yes":"no"});
     updateBatch(saveVerifiedPhotoAt(batchRef.current,index));
    }catch(e){failure=e.message||"A photo could not be saved";break;}
   }
  }finally{
   saving.current=false;if(live.current){
    const next=batchRef.current;
    if(!photoBatchRemaining(next)){setDraft(null);setBusy(false);if(next.saved>0)onSaved?.();}
    else if(next.files[next.index]===currentFile&&currentDraft){setDraft(currentDraft);setBusy(false);if(failure)setError(failure);}
    else {setBusy(false);await pick(next.files[next.index]);if(failure&&live.current)setError(failure);}
   }
  }
 }
 const ready=journalPhotoReady(draft),tickColour=ready?"#22c55e":"#e3ad48";
 const confirmAll=photoBatchRemaining(batch)>1&&<button type="button" disabled={busy} aria-label="Confirm all remaining photos with original capture timestamps" title="Confirm original timestamps only" onClick={confirmVerified} style={{width:44,minHeight:44,color:"#22c55e",borderColor:"#22c55e"}}><CheckCheck size={24}/></button>;
 return <div className="ft-photo-import">{onClose&&palette?<header className="ft-design-dialog-header"><strong>Photo journal</strong><div style={{display:"flex",gap:6,flexShrink:0}}><DesignButton palette={palette} type="submit" form={formId} disabled={busy||!draft} aria-label={ready?"Confirm photo":"Choose photo date and time"} style={{padding:0,color:tickColour,borderColor:tickColour}}><Check size={24}/></DesignButton>{confirmAll}<DesignButton palette={palette} disabled={busy} aria-label="Close" onClick={close} style={{padding:0}}><X size={24}/></DesignButton></div></header>:null}{children}<label className="ft-planner-photo-add" hidden={photoBatchRemaining(batch)>0} style={photoBatchRemaining(batch)>0?{display:"none"}:undefined}>Add photos<input type="file" multiple accept="image/*" aria-label="Choose journal photos" disabled={busy||photoBatchRemaining(batch)>0} onClick={e=>{if(!photoBatchRemaining(batchRef.current))e.currentTarget.value=""}} onChange={e=>{const files=Array.from(e.target.files||[]);startBatch(files)}}/></label>{batch.total>0&&<div className="ft-photo-batch-status" role="status"><strong>{photoBatchRemaining(batch)?"Photo "+(batch.index+1)+" of "+batch.total:"Finished · "+batch.saved+" saved"}</strong><small>{batch.saved} saved{batch.skipped?" · "+batch.skipped+" skipped":""}</small><progress max={batch.total} value={batch.index} aria-label="Photos reviewed"/></div>}{busy&&<small role="status">{saving.current?"Saving photo…":"Reading photo…"}</small>}{photoBatchRemaining(batch)>0&&<div className="ft-photo-batch-actions">{!draft&&!busy&&<button type="button" onClick={()=>void pick(batch.files[batch.index])}><RefreshCw size={16}/> Retry photo</button>}<button type="button" disabled={busy} onClick={skip} aria-label="Skip current photo"><SkipForward size={16}/> Skip photo</button></div>}{draft&&<form id={formId} onSubmit={save}>{!onClose&&<div style={{display:"flex",justifyContent:"flex-end",gap:6,position:"sticky",top:0,zIndex:1,background:"var(--cal-frame,#24352c)"}}><button type="submit" disabled={busy} aria-label={ready?"Confirm photo":"Choose photo date and time"} style={{width:44,color:tickColour,borderColor:tickColour}}><Check size={22}/></button>{confirmAll}<button type="button" disabled={busy} aria-label="Skip photo" style={{width:44}} onClick={skip}><X size={22}/></button></div>}<img src={draft.dataUrl} alt={"Selected photo "+(batch.index+1)} className="ft-photo-batch-preview"/><small>{draft.capture?"Original capture: "+draft.capture.replace("T"," "):"No readable original capture timestamp. Choose a time rather than assuming receipt time."}</small>{Number.isFinite(draft.details.lat)&&<label><input type="checkbox" checked={draft.useGps} disabled={!draft.details.captureDate||draft.source!=="capture"} onChange={e=>setDraft(p=>({...p,useGps:e.target.checked}))}/> Use original photo GPS and capture time as location evidence (only if you were there)</label>}{draft.choices.map((c,i)=><button key={i} type="button" aria-pressed={draft.stamp===c.stamp&&draft.source===c.source} onClick={()=>setDraft(p=>({...p,stamp:c.stamp,source:c.source,confirmed:true,useGps:c.source==="capture"?p.useGps:false}))}>{c.label} · {c.stamp.replace("T"," ")}</button>)}<PhotoTimeSuggestions day={draft.stamp?.slice(0,10)||day} photo={draft.meta} onChoose={stamp=>setDraft(p=>({...p,stamp,source:"venue-estimate",confirmed:true,useGps:false}))}/><label>Journal date and time<input ref={dateInput} required type="datetime-local" value={draft.stamp} onChange={e=>setDraft(p=>({...p,stamp:e.target.value,source:"manual",confirmed:!!e.target.value,useGps:false}))}/>{draft.stamp&&!ready&&<button type="button" onClick={()=>setDraft(p=>({...p,confirmed:true}))}>Use this date and time</button>}</label></form>}{error&&<p role="alert">{error}</p>}</div>
}
