import React,{useEffect,useRef,useState} from "react";
import {CheckCircle2,Loader2,FileArchive} from "lucide-react";
import {indexTakeoutZip,takeoutInventory,isFitActivityFile,readTakeoutEntry} from "./takeoutZip.js";
import {parseFitActivitySegments,dedupeFitIntervals} from "./fitHistory.js";
import {saveFitMotion,clearFitMotion,getFitMotionSummary,ADVENTURE_EVENT} from "./adventureStorage.js";
import "./TakeoutHistoryPanel.css";
const MAX_BYTES=256*1024*1024,MAX_ROWS=250000;
const count=n=>n.toLocaleString("en-GB");
const dateRange=(a,b)=>a===b?a:a+" to "+b;
export default function TakeoutHistoryPanel(){
 const lock=useRef(false),picker=useRef(null);
 const [inventory,setInventory]=useState([]),[name,setName]=useState(""),[phase,setPhase]=useState("choose"),[progress,setProgress]=useState(null),[message,setMessage]=useState(""),[preview,setPreview]=useState(null),[receipt,setReceipt]=useState(null),[stored,setStored]=useState(null),[storageError,setStorageError]=useState(false);
 const busy=["index","scan","save","clear"].includes(phase);
 useEffect(()=>{let active=true,request=0;const read=()=>{const id=++request;getFitMotionSummary().then(s=>{if(active&&id===request){setStored(s);setStorageError(false)}}).catch(()=>{if(active&&id===request)setStorageError(true)})};read();window.addEventListener(ADVENTURE_EVENT,read);return()=>{active=false;window.removeEventListener(ADVENTURE_EVENT,read)}},[]);
 const select=async e=>{const file=e.target.files?.[0];e.target.value="";if(!file||lock.current)return;lock.current=true;setPhase("index");setProgress(null);setMessage("Opening archive directory…");setInventory([]);setPreview(null);setReceipt(null);setName(file.name);
  try{const entries=await indexTakeoutZip(file,(done,total)=>setProgress({done,total,unit:"files indexed"}));const inv=takeoutInventory(entries);setInventory(inv);
   const activity=entries.filter(e=>isFitActivityFile(e.name));
   if(!activity.length){setPhase("empty");setMessage("No supported Google Fit activity files found. Nothing was imported.");return}
   setPhase("scan");setProgress({done:0,total:activity.length,unit:"activity files checked"});setMessage("Checking activity data. Nothing has been saved yet.");
   let errors=0,read=0,total=0;const seen=new Map();
   for(const e of activity){total+=e.plain;if(total>MAX_BYTES)throw Error("Selected activity files exceed the 256 MB preview limit. Choose a smaller Takeout archive.");
    try{const data=parseFitActivitySegments(JSON.parse(await readTakeoutEntry(file,e)));for(const r of data){seen.set([r.day,r.mode,r.start,r.end].join(":"),r);if(seen.size>MAX_ROWS)throw Error("Too many activity intervals");}read++}catch(err){if(err.message==="Too many activity intervals")throw err;errors++}
    if((read+errors)%10===0||read+errors===activity.length){setProgress({done:read+errors,total:activity.length,unit:"activity files checked"});await new Promise(resolve=>setTimeout(resolve,0))}
   }
   const rows=dedupeFitIntervals([...seen.values()]);setPreview({rows,errors,read,files:activity.length});setPhase(rows.length?"review":"empty");setMessage(rows.length?"Ready to import. Review the results and press Import below.":"No supported activity observations found. Nothing was imported.");
  }catch(err){setPhase("error");setMessage(err.message||"Could not read archive. Nothing was imported.")}finally{lock.current=false;setProgress(null)}};
 const save=async()=>{if(lock.current||!preview?.rows.length)return;lock.current=true;setPhase("save");setProgress(null);setMessage("Saving selected observations on this device…");
  try{const result=await saveFitMotion(preview.rows,(done,total)=>setProgress({done,total,unit:"days written"}));setReceipt({...result,skipped:preview.errors,firstDay:preview.rows[0].day,lastDay:preview.rows.at(-1).day});setPreview(null);setPhase("complete");setMessage("Import complete. Check Recognition evidence on any imported date.");}catch(err){setPhase("review");setMessage("Import did not complete: "+(err.message||"Could not save historical observations")+". You can retry.")}finally{lock.current=false;setProgress(null)}};
 const clear=async()=>{if(lock.current||!window.confirm("Remove only imported Google Fit motion evidence? Live recording, GPS, confirmed activities and other history are unchanged."))return;lock.current=true;setPhase("clear");setProgress(null);setMessage("Removing imported Fit observations…");try{await clearFitMotion();setReceipt(null);setPreview(null);setInventory([]);setName("");setPhase("choose");setMessage("Imported Fit motion evidence removed.")}catch(e){setPhase("error");setMessage("Could not remove data: "+e.message)}finally{lock.current=false}};
 const step=phase==="choose"?0:phase==="index"||phase==="scan"?1:phase==="review"||phase==="empty"||phase==="error"?2:3;
 const percent=progress?.total?Math.floor(progress.done/progress.total*100):null;
 return <details className="ft-location-edit ft-takeout"><summary>Import history · Google Takeout{stored?.rows>0?" · "+count(stored.rows)+" saved":""}</summary>
 <div className="ft-takeout-steps" aria-label="Import stages">{["Choose","Analyse","Review","Import"].map((s,i)=><div key={s} className={i===step?"current":i<step?"finished":""} aria-current={i===step?"step":undefined}><span>{i<step||phase==="complete"?<CheckCircle2 size={15}/>:i+1}</span><small>{s}</small></div>)}</div>
 <div className="ft-takeout-stored"><strong>{storageError?"Saved data status unavailable":stored===null?"Checking saved data…":stored.rows?count(stored.rows)+" activity observations saved":"No Fit activity observations saved yet"}</strong>{!storageError&&stored?.rows>0&&<small>{count(stored.days)} days · {dateRange(stored.firstDay,stored.lastDay)} · Stored on this device</small>}</div>
 <small>Select the original ZIP. The app automatically analyses supported activity files. Review before saving; no upload or full extraction.</small>
 <input ref={picker} type="file" accept=".zip,application/zip,application/x-zip-compressed" disabled={busy} onChange={select} hidden aria-label="Google Takeout ZIP"/>
 <button className="ft-takeout-primary" type="button" disabled={busy} onClick={()=>picker.current?.click()}><FileArchive size={18}/>{name?"Choose another ZIP":"Choose Google Takeout ZIP"}</button>
 {name&&<small className="ft-takeout-filename">{name}</small>}
 {busy&&<div className="ft-takeout-progress" role="status" aria-live="polite"><strong><Loader2 className="ft-takeout-spinner" size={18}/>{phase==="index"?"Indexing archive":phase==="scan"?"Analysing activity files":phase==="save"?"Importing activity evidence":"Removing evidence"}</strong><div className="ft-takeout-track" role="progressbar" aria-label="Current stage progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent??undefined}><span className={percent===null?"indeterminate":""} style={percent===null?{}:{width:percent+"%"}}/></div><small>{progress?count(progress.done)+" / "+count(progress.total)+" "+progress.unit+" · "+percent+"%":message}</small>{phase==="save"&&progress?.done===progress?.total&&<small>Finishing storage transaction…</small>}<small>Keep FriendshipTree open until this stage finishes.</small></div>}
 {!busy&&message&&<div className={"ft-takeout-message "+(phase==="error"?"error":"")} role="status">{message}</div>}
 {preview&&<div className="ft-adventure-existing"><strong>{count(preview.rows.length)} unique activity observations</strong><small>{count(preview.read)} readable files · {count(preview.errors)} unreadable or unsupported files</small>{preview.rows.length>0&&<><small>{dateRange(preview.rows[0].day,preview.rows.at(-1).day)}</small><div className="ft-takeout-modes">{["vehicle","walking","running","cycling","still"].map(m=><small key={m}>{m}: {count(preview.rows.filter(r=>r.mode===m).length)}</small>)}</div><small>Existing GPS and confirmed activities are kept. Previously imported observations will not be duplicated.</small><button className="ft-takeout-primary" type="button" disabled={busy} onClick={save}>Import {count(preview.rows.length)} observations</button></>}</div>}
 {receipt&&<div className="ft-takeout-complete" role="status"><strong><CheckCircle2 size={22}/>Import complete</strong><small>{count(receipt.added)} new observations saved · {count(receipt.duplicates)} already present</small><small>{dateRange(receipt.firstDay,receipt.lastDay)} · {count(receipt.skipped)} files skipped</small><small>Open a date in Adventure → Recognition evidence → Recorded sources to check imported Fit evidence.</small></div>}
 {inventory.length>0&&<details><summary>Archive contents ({count(inventory.reduce((n,r)=>n+r.files,0))} files)</summary>{inventory.map(r=><div className="ft-adventure-existing" key={r.name}><strong>{r.name}</strong><small>{count(r.files)} files · {(r.bytes/1048576).toFixed(1)} MB · {r.supported?count(r.supported)+" activity files supported":"Inventory only — not imported"}</small></div>)}</details>}
 <small>Only Fit movement intervals are imported at present. Wallet, sleep and other health datasets are not imported yet.</small>
 <details><summary>Manage imported data</summary><button type="button" disabled={busy||!stored?.rows} onClick={clear}>Remove imported Fit motion evidence</button></details>
 </details>;
}
