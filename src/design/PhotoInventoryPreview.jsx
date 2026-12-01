import {SyncSectionTitle} from "./SyncSettingsLayout.jsx";
import React,{useRef,useState,useEffect} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {migrateNativePhotos} from "../services/nativePhotoMigration.js";
import {photoIssueLabel,preferNativePhotoReads,setNativePhotoReads} from "../services/nativePhotoAccess.js";
import {auditPhotoDatabase} from "../services/photoInventory.js";
const NativePhotoLibrary=registerPlugin("NativePhotoLibrary");
export default function PhotoInventoryPreview({openDatabase,getPeople=()=>[],assertSafe=()=>{}}){
  const [result,setResult]=useState(null),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
  const lock=useRef(false);
  const [preferNative,setPreferNative]=useState(()=>preferNativePhotoReads());
  const native=Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("NativePhotoLibrary");
  const [migration,setMigration]=useState(null),[migrationIssues,setMigrationIssues]=useState([]),[migrationStatus,setMigrationStatus]=useState("");
  useEffect(()=>{if(native)NativePhotoLibrary.status().then(setMigration).catch(e=>setMigrationStatus(e.message||String(e)));},[native]);
  const copy=async()=>{
    if(lock.current||!window.confirm("Copy existing photos into the private Android photo library? This may temporarily use several hundred MB of extra storage. Original photos, metadata and backups will remain unchanged. Keep Settings open until verification completes."))return;
    lock.current=true;setBusy(true);setMigrationIssues([]);setMigrationStatus("Opening local library…");
    try{const db=await openDatabase();const {result,issues}=await migrateNativePhotos({db,native:NativePhotoLibrary,assertSafe,progress:(done,total,phase)=>setMigrationStatus(phase+" "+done+"/"+total)});
      setMigration(result);setMigrationIssues(issues);setMigrationStatus(issues.length?"Readable images verified; unreadable originals retained.":"Native copy verified. Original library retained.");
    }catch(e){setMigrationStatus("Migration not completed: "+(e.message||String(e))+". Original photos are unchanged; retry to reuse verified files.");}
    finally{lock.current=false;setBusy(false);}
  };
  const start=async()=>{if(lock.current)return;lock.current=true;setBusy(true);setResult(null);setStatus("Opening photo library…");try{const db=await openDatabase();const r=await auditPhotoDatabase(db,(done,total)=>setStatus("Scanning "+done+"/"+total+" photo records"));setResult(r);setStatus(r.complete?"Audit complete":"Audit incomplete; some photos could not be fingerprinted");}catch(error){setStatus("Audit failed: "+(error?.message||String(error)));}finally{lock.current=false;setBusy(false);}};
  const mb=bytes=>(bytes/1e6).toFixed(2)+" MB";
  return <div style={{marginTop:10,borderTop:"1px solid #64748b",paddingTop:8,fontSize:11}}>
    <SyncSectionTitle title="Local photo health & duplicate check"><p>Find byte-identical images in the local profile and gallery stores. No photos are uploaded, removed or modified.</p></SyncSectionTitle>
    
    <button style={{padding:"7px 10px",border:0,borderRadius:8,background:"#2563eb",color:"white",fontSize:11}} disabled={busy} onClick={start}>{busy?"Scanning…":"Audit local photos"}</button>
    {status&&<p role="status">{status}</p>}
    {result&&<div style={{marginTop:8,border:"1px solid #64748b",borderRadius:8,padding:8}}>
      <p>Photo records scanned: {result.total}</p><p>Unique readable images: {result.unique}</p><p>Extra identical references: {result.duplicates}</p><p>Readable photo bytes: {mb(result.originalBytes)} · Unique bytes: {mb(result.uniqueBytes)}</p><p>Potential reduction in cloud photo bytes: {mb(result.originalBytes-result.uniqueBytes)}</p>
      {result.issues.length>0&&<><p>Unreadable or inconsistent records: {result.issues.length}. Originals are retained.</p><ul style={{overflowWrap:"anywhere"}}>{result.issues.map((issue,i)=><li key={i}>{photoIssueLabel(issue,getPeople())} · {issue.key}: {issue.message}</li>)}</ul></>}
      <p>This is a point-in-time local estimate, not a migration or a comparison against Drive. Edited or resized images remain separate; their metadata and references are preserved.</p>
    </div>}
    {native&&<details style={{marginTop:10,borderTop:"1px solid #64748b",paddingTop:8}}><summary>Advanced native photo storage</summary>
      <SyncSectionTitle title="Verify or rebuild private native copies">Stores each unique image as binary bytes in private Android storage. Keeps all original profile and gallery associations. The app now prefers verified native image bytes for display and upload preparation and saves new images there as well. IndexedDB retains its original records and fallback image bytes. No Google Drive connection required.</SyncSectionTitle>
      <label style={{display:"block"}}><input type="checkbox" checked={preferNative} disabled={busy} onChange={e=>{setNativePhotoReads(e.target.checked);setPreferNative(e.target.checked);}}/> Prefer verified native photo reads (reopen app to refresh existing displays)</label>
      <button style={{padding:"7px 10px",border:0,borderRadius:8,background:"#2563eb",color:"white",fontSize:11}} disabled={busy} onClick={copy}>Copy and verify native photo library</button>
      {migrationStatus&&<p role="status">{migrationStatus}</p>}
      {migration&&migration.state!=="not started"&&<div style={{marginTop:8,border:"1px solid #64748b",borderRadius:8,padding:8}}>
        <p>Last verified copy: {new Date(migration.created).toLocaleString("en-GB")}</p>
        <p>{migration.records}/{migration.expected} original records copied · {migration.unique} unique binary images · {migration.issues} skipped</p>
        <p>Image bytes: {mb(migration.uniqueBytes)} native · {mb(migration.sourceBytes)} before deduplication (decoded bytes)</p>
        <p>Snapshot status: {migration.state}. This count is from the last migration, not live new-photo activity.</p>
      </div>}
      {migrationIssues.length>0&&<ul style={{overflowWrap:"anywhere"}}>{migrationIssues.map((issue,i)=><li key={i}>{photoIssueLabel(issue,getPeople())} · {issue.key}: {issue.message}</li>)}</ul>}
    </details>}
  </div>;
}
