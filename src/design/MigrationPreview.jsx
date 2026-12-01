import {SyncSectionTitle} from "./SyncSettingsLayout.jsx";
import {backupLabel} from "../services/backupLabels.js";
import React,{useRef,useState} from "react";
import {discoverMigrationBackups,inspectMigrationBackup,summariseMigrationManifest,compareNodeInventory} from "../services/migrationPreview.js";
export default function MigrationPreview({request,localNodes,accountEmail}){
  const [result,setResult]=useState(null),[summary,setSummary]=useState(null),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
  const lock=useRef(false);
  const run=async action=>{if(lock.current)return;lock.current=true;setBusy(true);setMessage("");setSummary(null);try{await action()}catch(e){setMessage(e?.message||String(e))}finally{lock.current=false;setBusy(false)}};
  const button={padding:"7px 10px",border:0,borderRadius:8,background:"#2563eb",color:"white",fontSize:11};
  const comparison=summary?compareNodeInventory(localNodes.map(n=>n.id),summary):null;
  return <div style={{marginTop:10,borderTop:"1px solid #64748b",paddingTop:8,fontSize:11}}>
    <SyncSectionTitle title="Account migration preview (read-only)"><p>Inspect existing backups before choosing what to migrate. Nothing is restored, uploaded or deleted here.</p></SyncSectionTitle>
    
    <p>Connected account: {accountEmail||"Not verified"}</p>
    <button style={button} disabled={busy||!accountEmail} onClick={()=>run(async()=>{setResult(null);const found=await discoverMigrationBackups(request);setResult(found);if(!found.candidates.length)setMessage("No backup folders visible to this app. Drive permissions may hide files uploaded elsewhere. You can select a manifest manually below.");})}>Find existing backups</button>
    <label style={{display:"block",marginTop:8}}>Or select a manifest.json from a downloaded or accessible backup:
      <input type="file" accept=".json,application/json" disabled={busy} style={{display:"block",maxWidth:"100%",marginTop:5}} onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)run(async()=>{if(file.size>32*1024*1024)throw new Error("Manifest too large to preview safely");setSummary({...summariseMigrationManifest(JSON.parse(await file.text())),listingChecked:false});});}}/>
    </label>
    {busy&&<p>Reading backup metadata…</p>}
    {message&&<p role="status">{message}</p>}
    {result&&<div style={{maxHeight:180,overflowY:"auto",marginTop:8}}>
      <p>Visible roots: {result.visibleRoots.join(", ")||"None"}</p>
      {result.candidates.map(item=><div key={item.id} style={{padding:"6px 0",borderTop:"1px solid #64748b",overflowWrap:"anywhere"}}>{backupLabel(item)}<br/><span>{item.root}</span><br/><button style={button} disabled={busy} onClick={()=>run(async()=>setSummary(await inspectMigrationBackup(request,item)))}>Inspect backup</button></div>)}
    </div>}
    {summary&&<div style={{marginTop:8,padding:8,border:"1px solid #64748b",borderRadius:8,overflowWrap:"anywhere"}}>
      <strong>{summary.kind}</strong>
      <p>{backupLabel(summary)} · v{summary.appVersion}</p>
      <p>People: {summary.people} · Nodes: {summary.nodes} · Links: {summary.links}</p>
      <p>Profile photos: {summary.profilePhotos} · Gallery photos: {summary.galleryPhotos}</p>
      <p>{summary.listingChecked?"Manifest and file listing checked. Photo contents not verified.":"Manifest only; photo files not verified."}</p>
      {comparison?<p>Compared with this device: {comparison.shared} shared node IDs, {comparison.localOnly} device-only, {comparison.backupOnly} backup-only. Shared IDs do not establish matching contents.</p>:<p>Photo-only backup: no record comparison.</p>}
    </div>}
  </div>;
}
