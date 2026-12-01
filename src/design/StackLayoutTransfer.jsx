import {SyncSectionTitle} from "./SyncSettingsLayout.jsx";
import {backupLabel} from "../services/backupLabels.js";
import React,{useState,useRef} from "react";
import {listDriveSnapshots} from "../services/driveDownload.js";
import {extractStackLayout,planStackRestore} from "../services/stackLayoutRestore.js";
export default function StackLayoutTransfer({request,connected,localNodes,current,onApply,onUndo}){
  const [source,setSource]=useState(null),[items,setItems]=useState(null),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
  const lock=useRef(false);
  const run=async task=>{if(lock.current)return;lock.current=true;setBusy(true);setMessage("");try{await task()}catch(e){setMessage(e?.message||String(e))}finally{lock.current=false;setBusy(false)}};
  const button={margin:"5px 5px 0 0",padding:"7px 10px",border:0,borderRadius:8,background:"#2563eb",color:"white",fontSize:11};
  let plan=null,planError="";
  try{if(source)plan=planStackRestore(current,source,localNodes)}catch(e){planError=e.message}
  return <div style={{marginTop:10,borderTop:"1px solid #64748b",paddingTop:8,fontSize:11}}>
    <SyncSectionTitle title="Transfer Stack layout"><p>Copy saved positions for matching people and groups only. No people, links, photos or other settings are restored.</p></SyncSectionTitle>
    
    <button style={button} disabled={!connected||busy} onClick={()=>run(async()=>{setSource(null);setItems(null);const found=await listDriveSnapshots(request);setItems(found);if(!found.length)setMessage("No visible Drive snapshots. Select a downloaded manifest instead.");})}>Find Drive layouts</button>
    <label style={{display:"block",marginTop:8}}>Or select the downloaded manifest.json:
      <input type="file" accept=".json,application/json" disabled={busy} style={{display:"block",maxWidth:"100%",marginTop:5}} onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)run(async()=>{setSource(null);if(file.size>32*1024*1024)throw new Error("Manifest too large");setSource(extractStackLayout(JSON.parse(await file.text())));});}}/>
    </label>
    {items&&<div style={{maxHeight:150,overflowY:"auto"}}>{items.map(item=><div key={item.id} style={{overflowWrap:"anywhere",padding:"4px 0"}}>{backupLabel(item)}<button style={button} disabled={busy} onClick={()=>run(async()=>{setSource(null);const manifest=await request("https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(item.manifestId)+"?alt=media");setSource(extractStackLayout(manifest,item.id));})}>Preview layout</button></div>)}</div>}
    {planError&&<p>{planError}</p>}
    {source&&plan&&<div style={{border:"1px solid #64748b",padding:8,borderRadius:8,marginTop:8}}>
      <p>Backup: {backupLabel(source)} · v{source.appVersion}</p>
      <p>{plan.matched} matching positions · {plan.changed} changes · {plan.skipped} missing on this device · {plan.retained} existing positions retained</p>
      {plan.collisions.length>0&&<p>{plan.collisions.length} overlapping cells: transfer blocked to avoid displacing existing people.</p>}
      <button style={button} disabled={busy||!plan.canApply} onClick={()=>run(async()=>{if(!window.confirm("Replace the matching Stack positions with this backup? Other app data will remain unchanged."))return;onApply(source);setSource(null);setMessage("Stack layout applied. Open Stack to check it.");})}>Apply Stack layout</button>
    </div>}
    <button style={button} disabled={busy} onClick={()=>run(async()=>{if(!window.confirm("Undo the last Stack layout transfer?"))return;onUndo();setSource(null);setMessage("Previous Stack positions restored.");})}>Undo last transfer</button>
    {message&&<p role="status">{message}</p>}
  </div>;
}
