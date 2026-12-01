import {SyncSectionTitle} from "./SyncSettingsLayout.jsx";
import {backupLabel} from "../services/backupLabels.js";
import React,{useState,useRef,useEffect} from "react";
import {RESTORE_GROUPS,listLocalRestorePackages,readLocalManifest,readLocalPhotos,planRecordRestore} from "../services/selectiveRestore.js";
import {stageRestore,stageRestoreUndo} from "../services/restoreJournal.js";
export default function SelectiveRestore({beforeStage,downloadedPackage}){
  const [items,setItems]=useState(null),[source,setSource]=useState(null),[groups,setGroups]=useState([]),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
  const lock=useRef(false);
  const fs=window.Capacitor?.Plugins?.Filesystem;
  const run=async action=>{if(lock.current)return;lock.current=true;setBusy(true);setStatus("");try{await action()}catch(e){setStatus(e?.message||String(e))}finally{lock.current=false;setBusy(false)}};
  const btn={margin:"5px 5px 0 0",padding:"8px 10px",border:0,borderRadius:8,background:"#2563eb",color:"white",fontSize:11};
  let plan=null,error="";
  try{if(source&&groups.length)plan=planRecordRestore(source.manifest,groups,localStorage)}catch(e){error=e.message;}
  const open=item=>run(async()=>{setSource(null);setGroups([]);const manifest=await readLocalManifest(fs,item.path);setSource({...item,manifest});});
  useEffect(()=>{if(downloadedPackage&&fs)void open(downloadedPackage);},[downloadedPackage]);
  const start=()=>run(async()=>{
    if(!source||!groups.length)throw new Error("Choose categories first");
    await beforeStage();
    const selected=planRecordRestore(source.manifest,groups,localStorage);
    const photos=groups.includes("photos")?await readLocalPhotos(fs,source.path,source.manifest,selected.graphIds,(done,total)=>setStatus("Validating photos "+done+"/"+total)): [];
    if(!selected.changes.length&&!photos.length)throw new Error("No selected changes found");
    if(!window.confirm("Apply "+selected.changes.length+" record collections and "+photos.length+" photo records from this backup? Matching records may be replaced. Other categories are retained. The app will restart."))return;
    await beforeStage();
    const final=planRecordRestore(source.manifest,groups,localStorage);
    if(JSON.stringify(final.values)!==JSON.stringify(selected.values)||JSON.stringify(final.graphIds)!==JSON.stringify(selected.graphIds))throw new Error("Device data changed during preparation; preview again");
    await stageRestore(final.values,photos);
    window.location.reload();
  });
  return <div style={{marginTop:10,borderTop:"1px solid #64748b",paddingTop:8,fontSize:11}}>
    <SyncSectionTitle title="Restore selected backup data"><p>Download & review a Drive snapshot above, or find an existing device package here. Restoring replaces selected record collections; photos are added or updated by ID, not deleted. A local rollback journal protects the previous selected data.</p></SyncSectionTitle>
    
    <button style={btn} disabled={busy||!fs} onClick={()=>run(async()=>{setSource(null);setGroups([]);const list=await listLocalRestorePackages(fs,localStorage.getItem("ft_backup_folder_name")||"");setItems(list);if(!list.length)setStatus("No completed or inspectable packages found in the configured backup or download folders.");})}>Find device backups</button>
    {items&&<div style={{maxHeight:180,overflowY:"auto"}}>{items.map(item=><div key={item.path} style={{overflowWrap:"anywhere",padding:"5px 0"}}>{backupLabel(item)}<button style={btn} disabled={busy} onClick={()=>open(item)}>Select</button></div>)}</div>}
    {source&&<div style={{marginTop:8,border:"1px solid #64748b",padding:8,borderRadius:8}}>
      <p>{backupLabel({...source,...source.manifest})} · v{source.manifest.appVersion||"?"}</p>
      <p>Nodes: {source.manifest.nodes.length} · Links: {source.manifest.links.length} · Profile photos: {source.manifest.counts.profilePhotos} · Gallery: {source.manifest.counts.galleryPhotos}</p>
      <button style={btn} disabled={busy} onClick={()=>setGroups(Object.keys(RESTORE_GROUPS).filter(k=>source.manifest.selection?.appData!==false||k==="photos"))}>Select all available categories</button>
      {Object.entries(RESTORE_GROUPS).map(([key,g])=><label key={key} style={{display:"block",marginTop:6}}><input type="checkbox" disabled={busy||(key!=="photos"&&source.manifest.selection?.appData===false)} checked={groups.includes(key)} onChange={e=>setGroups(prev=>e.target.checked?[...prev,key]:prev.filter(x=>x!==key))}/> {g.label}</label>)}
      {error&&<p>{error}</p>}
      {plan&&<><p>Changed collections: {plan.changes.length}. Missing collections left unchanged: {plan.missing.length}.</p><p>Selected record collections replace existing values, not a live merge. Photo records with the same ID may be replaced. Newer changes in selected collections may be overwritten.</p><button style={btn} disabled={busy||(!plan.changes.length&&!groups.includes("photos"))} onClick={start}>Apply selected data and restart</button></>}
    </div>}
    <button style={btn} disabled={busy} onClick={()=>run(async()=>{if(!window.confirm("Undo the last selective restore if its restored data has not changed?"))return;await beforeStage();await stageRestoreUndo();window.location.reload();})}>Undo last restore</button>
    {busy&&<p>Preparing restore…</p>}
    {status&&<p role="status">{status}</p>}
  </div>;
}
