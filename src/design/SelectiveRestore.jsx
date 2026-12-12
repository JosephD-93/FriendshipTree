import {SyncSectionTitle} from "./SyncSettingsLayout.jsx";
import {backupLabel,groupRecoveryPoints} from "../services/backupLabels.js";
import React,{useState,useRef,useEffect} from "react";
import {HardDrive,Cloud,RefreshCw} from "lucide-react";
import {RESTORE_GROUPS,listLocalRestorePackages,readLocalManifest,readLocalPhotos,planRecordRestore} from "../services/selectiveRestore.js";
import {stageRestore,stageRestoreUndo} from "../services/restoreJournal.js";
export default function SelectiveRestore({beforeStage,downloadedPackage,connected=false,listCloud,onDownload,cloudStatus,backupRevision,blocked=false}){
  const [items,setItems]=useState(null),[source,setSource]=useState(null),[groups,setGroups]=useState([]),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[activity,setActivity]=useState(""),[history,setHistory]=useState(false);
  const lock=useRef(false);
  const fs=window.Capacitor?.Plugins?.Filesystem;
  const run=async (action,label="Preparing restore…")=>{if(lock.current)return;lock.current=true;setBusy(true);setActivity(label);setStatus("");try{await action()}catch(e){setStatus(e?.message||String(e))}finally{lock.current=false;setBusy(false);setActivity("")}};
  const btn={margin:"5px 5px 0 0",padding:"8px 10px",border:0,borderRadius:"var(--ft-ui-radius,8px)",background:"var(--ft-ui-accent,#2563eb)",color:"var(--ft-ui-on-accent,white)",fontSize:"var(--ft-ui-caption,12px)"};
  let plan=null,error="";
  try{if(source&&groups.length)plan=planRecordRestore(source.manifest,groups,localStorage)}catch(e){error=e.message;}
  const open=item=>run(async()=>{setSource(null);setGroups([]);const manifest=await readLocalManifest(fs,item.path);setSource({...item,manifest});},"Checking recovery data…");
  useEffect(()=>{if(downloadedPackage&&fs)void open(downloadedPackage);},[downloadedPackage]);
  const refresh=()=>run(async()=>{setSource(null);setGroups([]);setItems(null);const list=fs?await listLocalRestorePackages(fs,localStorage.getItem("ft_backup_folder_name")||"",n=>setActivity("Finding device backups… "+n)):[];setItems(list);if(connected&&listCloud){setActivity("Finding Drive backups…");try{const cloud=await listCloud();setItems([...list,...cloud.map(item=>({...item,location:"drive"}))]);}catch(e){setStatus("Device backups listed. Drive lookup failed: "+(e.message||String(e)));}}else setStatus("Drive not connected; showing device backups only.");},"Finding backups…");
  useEffect(()=>{setItems(null);setSource(null);setGroups([])},[backupRevision,connected]);
  const catalogue=groupRecoveryPoints(items||[]);
  const download=item=>run(async()=>{setSource(null);setGroups([]);const local=await onDownload(item);if(!local)throw Error("Download did not complete");const manifest=await readLocalManifest(fs,local.path);setSource({...local,manifest});},"Downloading and checking recovery…");
  const row=item=><div key={item.path||item.id} style={{display:"flex",alignItems:"center",gap:8,borderBottom:"1px solid var(--ft-ui-grid,#64748b)",padding:"8px 0"}}>{item.location==="drive"?<Cloud size={18}/>:<HardDrive size={18}/>}<div style={{flex:1,minWidth:0,overflowWrap:"anywhere"}}><strong>{backupLabel(item)}</strong><div>{item.location==="drive"?(item.appProperties?.backupKind==="full-v2"?"Drive · incremental data and photos":item.name?.startsWith("snapshot-auto-")?"Drive · app data only":"Drive · older snapshot"):(item.imported?"Downloaded copy":item.formatVersion===2?"Device · incremental":"Device · recovery copy")}{Number.isFinite(item.photoCount)?" · "+item.photoCount+" photos":""}</div><small>{item.status||"Review required"}</small></div><button style={btn} disabled={busy||blocked||item.incomplete} onClick={()=>item.location==="drive"?download(item):open(item)}>{item.location==="drive"?"Download & review":"Review"}</button></div>;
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
  return <div style={{marginTop:10,borderTop:"1px solid var(--ft-ui-grid,#64748b)",paddingTop:8,fontSize:"var(--ft-ui-caption,12px)"}}>
    <SyncSectionTitle title="Recovery points"><p>Current copies per device and destination. Previous, legacy and downloaded copies stay in history. Review before restoring; nothing is changed by searching.</p></SyncSectionTitle>
    <button style={{...btn,width:"100%",display:"flex",justifyContent:"center",alignItems:"center",gap:6}} disabled={busy||blocked||(!fs&&!connected)} onClick={refresh}><RefreshCw size={15}/> {busy?activity:"Refresh recovery points"}</button>
    {items&&<div>{!catalogue.latest.length&&!catalogue.history.length&&<p>No recovery points found.</p>}{catalogue.latest.map(row)}{catalogue.history.length>0&&<><button style={{...btn,background:"transparent",border:"1px solid currentColor",color:"inherit"}} onClick={()=>setHistory(v=>!v)}>{history?"Hide":"Show"} previous / other copies ({catalogue.history.length})</button>{history&&catalogue.history.map(row)}</>}</div>}
    {source&&<div style={{marginTop:8,border:"1px solid var(--ft-ui-grid,#64748b)",padding:8,borderRadius:"var(--ft-ui-radius,8px)"}}>
      <p>{backupLabel({...source,...source.manifest})} · v{source.manifest.appVersion||"?"}</p>
      <p>Nodes: {source.manifest.nodes.length} · Links: {source.manifest.links.length} · Profile photos: {source.manifest.counts.profilePhotos} · Gallery: {source.manifest.counts.galleryPhotos}</p>
      <button style={btn} disabled={busy} onClick={()=>setGroups(Object.keys(RESTORE_GROUPS).filter(k=>source.manifest.selection?.appData!==false||k==="photos"))}>Select all available categories</button>
      {Object.entries(RESTORE_GROUPS).map(([key,g])=><label key={key} style={{display:"block",marginTop:6}}><input type="checkbox" disabled={busy||(key!=="photos"&&source.manifest.selection?.appData===false)} checked={groups.includes(key)} onChange={e=>setGroups(prev=>e.target.checked?[...prev,key]:prev.filter(x=>x!==key))}/> {g.label}</label>)}
      {error&&<p>{error}</p>}
      {plan&&<><p>Changed collections: {plan.changes.length}. Missing collections left unchanged: {plan.missing.length}.</p><p>Selected record collections replace existing values, not a live merge. Photo records with the same ID may be replaced. Newer changes in selected collections may be overwritten.</p><button style={btn} disabled={busy||(!plan.changes.length&&!groups.includes("photos"))} onClick={start}>Apply selected data and restart</button></>}
    </div>}
    <button style={btn} disabled={busy} onClick={()=>run(async()=>{if(!window.confirm("Undo the last selective restore if its restored data has not changed?"))return;await beforeStage();await stageRestoreUndo();window.location.reload();})}>Undo last restore</button>
    {busy&&<p role="status">{activity}</p>}{connected&&cloudStatus&&<small role="status">{cloudStatus}</small>}
    {status&&<p role="status">{status}</p>}
  </div>;
}
