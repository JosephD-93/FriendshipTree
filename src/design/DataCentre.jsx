import React,{useState,useId} from "react";
const format=value=>value&&Number.isFinite(Date.parse(value))?new Date(value).toLocaleString("en-GB"):"Not yet completed";
export function DataCentreSection({title,summary,help,defaultOpen=false,children}){
  const [open,setOpen]=useState(defaultOpen),[helpOpen,setHelpOpen]=useState(false),id=useId();
  return <section style={{marginTop:12,border:"1px solid #64748b",borderRadius:12,padding:10,minWidth:0}}>
    <div style={{display:"flex",alignItems:"flex-start",gap:6}}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)} style={{flex:1,minWidth:0,background:"transparent",border:0,color:"inherit",padding:"4px 0",textAlign:"left",cursor:"pointer"}}>
        <strong style={{display:"block",fontSize:14}}>{open?"▾":"▸"} {title}</strong>
        {summary&&<span style={{display:"block",fontSize:11,opacity:.8,marginTop:4}}>{summary}</span>}
      </button>
      <button type="button" aria-label={"Information about "+title} aria-expanded={helpOpen} onClick={()=>setHelpOpen(v=>!v)} style={{border:"1px solid currentColor",borderRadius:"50%",width:26,height:26,flexShrink:0,background:"transparent",color:"inherit",fontWeight:700,cursor:"pointer"}}>?</button>
    </div>
    <div hidden={!helpOpen} style={{fontSize:12,lineHeight:1.45,padding:8,border:"1px solid #64748b",borderRadius:8,marginTop:6}}>{help}</div>
    <div id={id} hidden={!open} style={{display:open?"block":"none",marginTop:6}}>{children}</div>
  </section>;
}
export function BackupOverview({localAt,localError,autoLocal,autoCloud,cloudAt,cloudPending,manualCloudAt,cloudError,cloudAccount}){
  return <div style={{fontSize:12,lineHeight:1.45,margin:"8px 0",padding:8,border:"1px solid #64748b",borderRadius:8}}>
    <strong>Recovery copies</strong>
    <p style={{margin:"5px 0"}}>Device · {autoLocal?"Daily automatic":"Manual"} · full local package<br/>{format(localAt)}</p>
    {localError&&<p role="status" style={{color:"#d97706"}}>Device backup: {localError}</p>}
    <p style={{margin:"5px 0"}}>Drive · {autoCloud?"Automatic app data":"Manual snapshots"}<br/>{format(cloudAt)}{cloudPending?" · Changes pending":""}</p>
    {autoCloud&&cloudAccount&&<p style={{margin:"5px 0",overflowWrap:"anywhere"}}>Backup account: {cloudAccount}</p>}
    {cloudError&&<p role="status" style={{color:"#d97706"}}>Drive backup: {cloudError}</p>}
    {manualCloudAt&&<p style={{margin:"5px 0"}}>Last selected Drive snapshot: {format(manualCloudAt)}</p>}
    <p style={{margin:"5px 0",opacity:.85}}>Automatic Drive backups exclude photo files. Live photo sync is not a dated recovery copy.</p>
  </div>;
}
export function BackupNow({connected,onDevice,onDrive,onSelected,blocked=false}){
  const [destination,setDestination]=useState("device"),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
  const run=async()=>{
    if(blocked||busy)return;
    if(destination!=="device"&&!connected){setStatus("Connect Google Drive first.");return;}
    setBusy(true);setStatus("Creating recovery copy…");
    try{
      const local=destination==="drive"?null:await onDevice();
      if(destination!=="drive"&&local!==true){setStatus("Device backup could not complete. No Drive backup started.");return;}
      const cloud=destination==="device"?null:await onDrive();
      setStatus(destination!=="device"&&cloud!==true?"Device backup "+(local?"saved; ":"not requested; ")+"Drive app-data backup incomplete.":destination==="both"?"Device package and Drive app-data backup saved.":destination==="device"?"Device backup saved.":"Drive app-data backup saved.");
    }catch(e){setStatus(e?.message||String(e));}
    finally{setBusy(false);}
  };
  const button={padding:"10px",border:0,borderRadius:8,background:"#2563eb",color:"white",fontWeight:700,width:"100%",fontSize:13,marginTop:6};
  return <div style={{fontSize:12}}>
    <label style={{display:"block",margin:"8px 0"}}>Backup destination
      <select aria-label="Backup destination" value={destination} onChange={e=>setDestination(e.target.value)} disabled={blocked||busy} style={{display:"block",width:"100%",marginTop:4,padding:8,border:"1px solid #64748b",borderRadius:8,color:"inherit",background:"transparent"}}>
        <option value="device">Device — app data and local photos</option>
        <option value="drive" disabled={!connected}>Drive — app data only</option>
        <option value="both" disabled={!connected}>Both — device full, Drive app data</option>
      </select>
    </label>
    <button type="button" disabled={blocked||busy||(destination!=="device"&&!connected)} style={{...button,opacity:blocked||busy?0.55:1}} onClick={run}>{busy?"Backing up…":"Back up now"}</button>
    {status&&<p role="status" aria-live="polite">{status}</p>}
    <button type="button" disabled={blocked||busy||!connected} style={{...button,background:"transparent",border:"1px solid #64748b",color:"inherit",fontWeight:500}} onClick={onSelected}>Choose a dated Drive photo backup…</button>
  </div>;
}
