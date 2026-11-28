import React,{useRef,useState} from "react";
import {auditPhotoDatabase} from "../services/photoInventory.js";
export default function PhotoInventoryPreview({openDatabase}){
  const [result,setResult]=useState(null),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
  const lock=useRef(false);
  const start=async()=>{if(lock.current)return;lock.current=true;setBusy(true);setResult(null);setStatus("Opening photo library…");try{const db=await openDatabase();const r=await auditPhotoDatabase(db,(done,total)=>setStatus("Scanning "+done+"/"+total+" photo records"));setResult(r);setStatus(r.complete?"Audit complete":"Audit incomplete; some photos could not be fingerprinted");}catch(error){setStatus("Audit failed: "+(error?.message||String(error)));}finally{lock.current=false;setBusy(false);}};
  const mb=bytes=>(bytes/1e6).toFixed(2)+" MB";
  return <div style={{marginTop:10,borderTop:"1px solid #64748b",paddingTop:8,fontSize:11}}>
    <strong>Shared photo library preview (read-only)</strong>
    <p>Find byte-identical images in the local profile and gallery stores. No photos are uploaded, removed or modified.</p>
    <button style={{padding:"7px 10px",border:0,borderRadius:8,background:"#2563eb",color:"white",fontSize:11}} disabled={busy} onClick={start}>{busy?"Scanning…":"Audit local photos"}</button>
    {status&&<p role="status">{status}</p>}
    {result&&<div style={{marginTop:8,border:"1px solid #64748b",borderRadius:8,padding:8}}>
      <p>Photo records scanned: {result.total}</p><p>Unique readable images: {result.unique}</p><p>Extra identical references: {result.duplicates}</p><p>Readable photo bytes: {mb(result.originalBytes)} · Unique bytes: {mb(result.uniqueBytes)}</p><p>Potential reduction in cloud photo bytes: {mb(result.originalBytes-result.uniqueBytes)}</p>
      {result.issues.length>0&&<p>Unreadable or inconsistent records: {result.issues.length}. Resolve these before migration.</p>}
      <p>This is a point-in-time local estimate, not a migration or a comparison against Drive. Edited or resized images remain separate; their metadata and references are preserved.</p>
    </div>}
  </div>;
}
