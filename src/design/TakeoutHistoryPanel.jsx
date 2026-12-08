import React,{useRef,useState} from "react";
import {indexTakeoutZip,takeoutInventory,isFitActivityFile,readTakeoutEntry} from "./takeoutZip.js";
import {parseFitActivitySegments,dedupeFitIntervals} from "./fitHistory.js";
import {saveFitMotion,clearFitMotion} from "./adventureStorage.js";
const MAX_BYTES=256*1024*1024,MAX_ROWS=250000;
export default function TakeoutHistoryPanel(){
 const fileRef=useRef(null),entriesRef=useRef([]),lock=useRef(false);
 const [inventory,setInventory]=useState([]),[name,setName]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[preview,setPreview]=useState(null);
 const select=async e=>{const file=e.target.files?.[0];e.target.value="";if(!file||lock.current)return;lock.current=true;setBusy(true);setMessage("Reading ZIP directory…");setInventory([]);setPreview(null);fileRef.current=null;entriesRef.current=[];
  try{const entries=await indexTakeoutZip(file);fileRef.current=file;entriesRef.current=entries;setName(file.name);setInventory(takeoutInventory(entries));setMessage(entries.length+" files indexed. Nothing imported.")}catch(err){setMessage(err.message||"Could not inspect ZIP")}finally{lock.current=false;setBusy(false)}};
 const scan=async()=>{if(lock.current||!fileRef.current)return;lock.current=true;setBusy(true);setPreview(null);
  try{const entries=entriesRef.current.filter(e=>isFitActivityFile(e.name));let rows=[],errors=0,read=0,total=0;const seen=new Map();
   for(const e of entries){total+=e.plain;if(total>MAX_BYTES)throw Error("Selected activity files exceed the 256 MB preview limit. Choose a smaller Takeout archive.");
    try{const data=parseFitActivitySegments(JSON.parse(await readTakeoutEntry(fileRef.current,e)));for(const r of data){seen.set([r.day,r.mode,r.start,r.end].join(":"),r);if(seen.size>MAX_ROWS)throw Error("Too many activity intervals");}read++}catch(err){if(err.message==="Too many activity intervals")throw err;errors++}
    if((read+errors)%20===0){setMessage("Reading "+(read+errors)+"/"+entries.length+" activity files…");await new Promise(resolve=>setTimeout(resolve,0))}
   }
   rows=dedupeFitIntervals([...seen.values()]);setPreview({rows,errors,read,files:entries.length});setMessage("Preview ready. No records saved yet.");
  }catch(err){setMessage(err.message||"Could not read activity files")}finally{lock.current=false;setBusy(false)}};
 const save=async()=>{if(lock.current||!preview?.rows.length)return;if(!window.confirm("Import "+preview.rows.length+" historical activity observations? Existing GPS and corrections stay unchanged."))return;lock.current=true;setBusy(true);
  try{const result=await saveFitMotion(preview.rows);setPreview(null);setMessage(result.added+" new activity observations saved; "+result.duplicates+" already present. Check Recognition evidence on an imported date.")}catch(err){setMessage(err.message||"Could not save historical observations")}finally{lock.current=false;setBusy(false)}};
 const clear=async()=>{if(lock.current||!window.confirm("Remove only imported Google Fit motion evidence? Live recording, GPS, confirmed activities and other history are unchanged."))return;lock.current=true;setBusy(true);try{await clearFitMotion();setMessage("Imported Fit motion evidence removed.")}catch(e){setMessage(e.message)}finally{lock.current=false;setBusy(false)}};
 return <details className="ft-location-edit"><summary>Import history · Google Takeout</summary>
 <small>Choose the original ZIP. The archive directory is read locally; no full extraction, uploads or automatic changes. Only supported activity segment files are read when you request a preview. Other datasets are listed, not imported.</small>
 <label>Takeout ZIP<input type="file" accept=".zip,application/zip,application/x-zip-compressed" disabled={busy} onChange={select}/></label>
 {inventory.length>0&&<><strong>{name}</strong>{inventory.map(r=><div className="ft-adventure-existing" key={r.name}><strong>{r.name}</strong><small>{r.files} files · {(r.bytes/1048576).toFixed(1)} MB uncompressed · {r.supported?r.supported+" activity files supported":"Inventory only"}</small></div>)}
 <button type="button" disabled={busy||!inventory.some(r=>r.supported)} onClick={scan}>Preview Fit activity evidence</button></>}
 {preview&&<div className="ft-adventure-existing"><strong>{preview.rows.length} unique activity intervals</strong><small>{preview.read} readable files · {preview.errors} unreadable or unsupported files</small>{preview.rows.length>0&&<small>{preview.rows[0].day} to {preview.rows.at(-1).day} · {["vehicle","walking","running","cycling","still"].map(m=>m+": "+preview.rows.filter(r=>r.mode===m).length).join(" · ")}</small>}<small>These observations support existing locations and GPS journeys, not completed activities. Raw Fit data, payments and medical readings are not imported in this version.</small><button type="button" disabled={busy||!preview.rows.length} onClick={save}>Import selected activity evidence</button></div>}
 <button type="button" disabled={busy} onClick={clear}>Remove imported Fit motion evidence</button>
 {message&&<small role="status">{message}</small>}
 </details>;
}
