import React,{useState,useId,useEffect} from "react";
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
    <p style={{margin:"5px 0"}}>Device · {autoLocal?"Daily automatic":"Manual"} · local recovery point<br/>{format(localAt)}</p>
    {localError&&<p role="status" style={{color:"#d97706"}}>Device backup: {localError}</p>}
    <p style={{margin:"5px 0"}}>Drive · {autoCloud?"Automatic app data":"Manual snapshots"}<br/>{format(cloudAt)}{cloudPending?" · Changes pending":""}</p>
    {autoCloud&&cloudAccount&&<p style={{margin:"5px 0",overflowWrap:"anywhere"}}>Backup account: {cloudAccount}</p>}
    {cloudError&&<p role="status" style={{color:"#d97706"}}>Drive backup: {cloudError}</p>}
    {manualCloudAt&&<p style={{margin:"5px 0"}}>Last selected Drive snapshot: {format(manualCloudAt)}</p>}
    <p style={{margin:"5px 0",opacity:.85}}>Automatic Drive backups exclude photo files. Live photo sync is not a dated recovery copy.</p>
  </div>;
}
const backupStages=[
  ["Preparing backup","Preparing backup"],
  ["Checking photo journal","Reading photo change journal"],
  ["Checking app data","Checking app data"],
  ["Saving changed photos","Saving changed photos"],
  ["Finalising app data","Writing recovery manifest"],
  ["Verifying recovery point","Verifying recovery files"],
  ["Retaining recovery points","Retaining recovery points"]
];
const elapsedText=ms=>{
  const sec=Math.max(0,Math.ceil(ms/1000));
  return sec<60?sec+"s":Math.floor(sec/60)+"m "+String(sec%60).padStart(2,"0")+"s";
};
export function DeviceBackupProgress({progress}){
  const [now,setNow]=useState(Date.now);
  const active=progress?.status==="running";
  useEffect(()=>{
    if(!active)return;
    setNow(Date.now());
    const timer=setInterval(()=>setNow(Date.now()),1000);
    return()=>clearInterval(timer);
  },[active]);
  if(!progress)return null;
  const {stage,status,done,total,bytes,startedAt,phaseAt,durations={},saved,reused,unchanged,error,history={},sectionsSaved,sectionsReused}=progress;
  const index=backupStages.findIndex(([key])=>key===stage);
  const known=Number.isFinite(done)&&Number.isFinite(total)&&total>0;
  const phaseMs=Math.max(0,now-phaseAt);
  const eta=active&&known&&done>0&&done<total&&phaseMs>0?phaseMs*(total-done)/done:null;
  const later=backupStages.slice(index+1).map(([key])=>history[key]);
  const historicalCurrent=Number.isFinite(history[stage])&&history[stage]>phaseMs?history[stage]-phaseMs:null;
  const currentRemaining=eta??(known&&done===total?0:historicalCurrent);
  const overall=active&&index>=0&&currentRemaining!==null&&later.every(v=>Number.isFinite(v)&&v>=0)?currentRemaining+later.reduce((sum,v)=>sum+v,0):null;
  const spent=(active?Math.max(0,now-startedAt):Math.max(0,(progress.finishedAt||now)-startedAt));
  return <div role="status" aria-live="polite" style={{margin:"8px 0",padding:10,border:"1px solid #64748b",borderRadius:10,fontSize:12,lineHeight:1.45}}>
    <style>{`@keyframes ft-backup-spin{to{transform:rotate(360deg)}}.ft-backup-spinner{width:14px;height:14px;box-sizing:border-box;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:ft-backup-spin .85s linear infinite;display:inline-block;flex-shrink:0}@media(prefers-reduced-motion:reduce){.ft-backup-spinner{animation:none}}`}</style>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBottom:6}}>
      <strong>{active?"Device backup":status==="failed"?"Backup interrupted":unchanged?"Backup up to date":"Device backup complete"}</strong>
      <span>{elapsedText(spent)}</span>
    </div>
    {backupStages.map(([key,label],i)=>{
      const complete=Object.hasOwn(durations,key);
      const current=active&&i===index;
      const skipped=status==="complete"&&!complete;
      return <div key={key} style={{display:"flex",alignItems:"center",gap:8,margin:"5px 0",opacity:current||complete?1:.65}}>
        {current?<span className="ft-backup-spinner" aria-hidden="true"/>:<span aria-hidden="true" style={{width:14,flexShrink:0,textAlign:"center",color:complete?"#22c55e":"inherit"}}>{complete?"✓":skipped?"–":"○"}</span>}
        <span style={{flex:1,fontWeight:current?700:400}}>{label}{skipped?" · skipped":""}</span>
        {complete&&<small>{elapsedText(durations[key])}</small>}
      </div>;
    })}
    {active&&<div style={{marginTop:8}}>
      {known?<progress value={done} max={total} aria-label={stage} style={{width:"100%",accentColor:"#6095ec"}}/>:<progress aria-label={stage} style={{width:"100%",accentColor:"#6095ec"}}/>}
      <div style={{display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:4}}>
        <span>{Number.isFinite(bytes)?(bytes/1048576).toFixed(1)+" / "+(total/1048576).toFixed(1)+" MB":known?done+" / "+total:stage}</span>
        <span>{eta!==null?"Stage ~"+elapsedText(eta)+" left":"Estimating stage time…"}</span>
      </div>
      <small style={{opacity:.75}}>{Number.isFinite(bytes)&&phaseMs>0?(bytes/1048576/(phaseMs/1000)).toFixed(2)+" MB/s · ":""}{overall!==null?"Overall ~"+elapsedText(overall)+" left (estimate)":"Overall time estimating…"}</small>
    </div>}
    {status==="complete"&&<div>{saved} photos saved · {reused} reused{Number.isFinite(sectionsSaved)&&<div>{sectionsSaved} data sections saved · {sectionsReused} reused</div>}</div>}
    {status==="failed"&&<div>{error}</div>}
  </div>;
}

export function BackupNow({connected,onDevice,onDrive,onSelected,blocked=false,progress=null}){
  const [destination,setDestination]=useState("device"),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[sectioned,setSectioned]=useState(false);
  const run=async()=>{
    if(blocked||busy)return;
    if(destination!=="device"&&!connected){setStatus("Connect Google Drive first.");return;}
    setBusy(true);setStatus("Creating recovery copy…");
    try{
      const local=destination==="drive"?null:await onDevice({sectioned});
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
    {destination!=="drive"&&<label style={{display:"flex",gap:7,alignItems:"flex-start",margin:"8px 0"}}><input type="checkbox" checked={sectioned} disabled={blocked||busy} onChange={e=>setSectioned(e.target.checked)}/><span>Trial incremental app-data backup<br/><small>Reuses unchanged sections. Existing recovery copies stay protected. Restore through Find device backups.</small></span></label>}
    <button type="button" disabled={blocked||busy||(destination!=="device"&&!connected)} style={{...button,opacity:blocked||busy?0.55:1}} onClick={run}>{busy?"Backing up…":"Back up now"}</button>
    {progress&&destination!=="drive"&&<DeviceBackupProgress progress={progress}/>}
    {status&&(!progress||progress.status!=="running"||destination!=="device")&&<p role="status" aria-live="polite">{status}</p>}
    <button type="button" disabled={blocked||busy||!connected} style={{...button,background:"transparent",border:"1px solid #64748b",color:"inherit",fontWeight:500}} onClick={onSelected}>Choose a dated Drive photo backup…</button>
  </div>;
}
