import {SyncSectionTitle} from "./SyncSettingsLayout.jsx";
import {photoIssueLabel} from "../services/nativePhotoAccess.js";
import React,{useState,useRef,useEffect} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {exchangePhotos,pendingPhotoExchange,clearPendingPhotoExchange,queuePhotoUploads} from "../services/photoLibraryDrive.js";
import {getStackSyncStatus} from "../services/stackDriveSync.js";
const button={margin:"5px 5px 0 0",padding:"8px 10px",border:0,borderRadius:8,background:"#2563eb",color:"white",fontSize:11};
const mb=b=>(b/1024/1024).toFixed(1)+" MiB";
const PhotoUpload=registerPlugin("PhotoUpload");
const eta=s=>!Number.isFinite(s)||s<0?"Calculating…":s===0?"Complete":s<60?"< 1 minute":s<3600?"~"+Math.ceil(s/60)+" min":"~"+Math.floor(s/3600)+" h "+Math.ceil((s%3600)/60)+" min";
const estimate=(done,total,bytes,totalBytes,started)=>{
  const work=bytes+done*65536,remaining=Math.max(0,totalBytes-bytes)+(total-done)*65536;
  return remaining===0?0:work>0?Math.ceil((Date.now()-started)/1000*remaining/work):-1;
};
export default function PhotoLibrarySync({account,makeArgs,openDatabase,getOwners,getPeople=()=>[],onDownloadProgress=()=>{}}){
  const [stores,setStores]=useState(["photos","gallery"]),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[preview,setPreview]=useState(null),[reload,setReload]=useState(false);
  const [transfer,setTransfer]=useState(null),[showIssues,setShowIssues]=useState(false);
  const lock=useRef(false),timing=useRef(null);
  const native=Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("PhotoUpload");
  const [nativeStatus,setNativeStatus]=useState(null),[nativeError,setNativeError]=useState(""),[wifi,setWifi]=useState(true);
  const queued=nativeStatus?.phase==="queued",staging=nativeStatus?.phase==="staging",nativeBlocked=native&&(!nativeStatus||queued||staging);
  useEffect(()=>{
    if(!native)return;
    let disposed=false;
    const poll=async()=>{try{const result=await PhotoUpload.status();if(!disposed){setNativeStatus(result);setNativeError("");}}catch(e){if(!disposed)setNativeError(e?.message||String(e));}};
    poll();const timer=setInterval(poll,2000);
    document.addEventListener("visibilitychange",poll);
    return()=>{disposed=true;clearInterval(timer);document.removeEventListener("visibilitychange",poll);};
  },[native,account?.permissionId]);
  const reportTransfer=p=>{
    if(p.downloadTotal>0)onDownloadProgress({kind:"download",status:"loading",done:p.downloadDone,total:p.downloadTotal});
    if(!timing.current)timing.current={upload:Date.now(),download:p.uploadTotal===0?Date.now():null};
    if(p.uploadDone===p.uploadTotal&&timing.current.download===null)timing.current.download=Date.now();
    setTransfer({...p,uploadEta:estimate(p.uploadDone,p.uploadTotal,p.uploadBytes,p.totalUploadBytes,timing.current.upload),downloadEta:timing.current.download===null?-1:estimate(p.downloadDone,p.downloadTotal,p.downloadBytes,p.totalDownloadBytes,timing.current.download)});
  };
  let linked=false;try{linked=getStackSyncStatus(localStorage,account?.permissionId)?.joined===true}catch{}
  const pending=account?pendingPhotoExchange(localStorage,account.permissionId):null;
  const run=async (mode,selectedStores=stores)=>{
    if(!account||!linked||lock.current||!selectedStores.length||nativeBlocked)return;
    if(navigator.onLine===false){setStatus("No internet connection. Connect to Wi-Fi and retry.");return;}
    lock.current=true;onDownloadProgress(null);setBusy(true);setStatus("Checking Google account…");setPreview(null);setTransfer(null);timing.current=null;setShowIssues(false);setStores([...selectedStores]);
    let didDownload=false;
    try{
      const args=makeArgs();
      const common={...args,account:account.permissionId,storage:localStorage,db:await openDatabase(),getOwners,stores:selectedStores,progress:setStatus};
      if(native){
        const current=await PhotoUpload.status();setNativeStatus(current);
        if(["queued","staging"].includes(current.phase))throw Error("A background upload is already pending");
      }
      if(native&&mode==="upload"){
        const result=await queuePhotoUploads({...common,email:account.email,native:PhotoUpload,wifi,
          confirm:p=>{setPreview(p);return window.confirm("Prepare "+p.upload.length+" missing photo associations ("+mb(p.uploadBytes)+" new image bytes) for background upload? "+(wifi?"Waits for unmetered network (usually Wi-Fi). ":"Mobile data allowed. ")+"Keep Settings open until preparation finishes. Then you may lock the phone. A private temporary copy of queued photo data is stored until verified. Existing photos are not deleted or replaced.");}});
        setPreview(result.preview);
        if(result.queued){setNativeStatus(result.queued);setStatus("Queued. You can close Settings or lock your phone. Android will retry when possible.");if(pending?.mode==="upload"&&pending.stores.length===selectedStores.length&&selectedStores.every(s=>pending.stores.includes(s)))clearPendingPhotoExchange(localStorage,account.permissionId);}
        else setStatus(result.cancelled?"Cancelled; no photos queued.":"No missing photos to upload.");
        return;
      }
      const result=await exchangePhotos({...common,mode,onTransfer:reportTransfer,
        confirm:(p,m)=>{setPreview(p);return window.confirm("Photo library exchange\n"+(m!=="download"?"Upload "+p.upload.length+" missing photo associations ("+mb(p.uploadBytes)+" new image bytes).\n":"")+(m!=="upload"?"Download "+p.download.length+" missing photo associations (up to "+mb(p.downloadBytes)+" unique image bytes).\n":"")+p.missingOwners+" associations skipped because their person/group is absent.\n"+p.issues+" unreadable local records skipped.\nExisting photos are never replaced or deleted. Downloading may restore a photo you removed locally. Continue?");},
        onDownloaded:()=>{didDownload=true;setReload(true);}});
      setPreview(result.preview);
      if(result.cancelled)setStatus("Cancelled; no photos transferred.");
      else if(mode==="inspect")setStatus("Library checked. Choose an exchange direction.");
      else{if(result.downloaded>0)onDownloadProgress({kind:"download",status:"complete",done:result.downloaded,total:result.downloaded});setStatus("Exchange complete: "+result.uploaded+" associations uploaded, "+result.blobsUploaded+" new unique images uploaded, "+result.downloaded+" associations downloaded.");if(result.downloaded)setReload(true);}
    }catch(e){onDownloadProgress(null);setStatus((e?.message||String(e))+" Successfully saved photos remain intact. Reconnect and retry or resume any unfinished exchange.");if(didDownload)setReload(true);}
    finally{lock.current=false;setBusy(false);}
  };
  const choose=(store,checked)=>{setStores(prev=>checked?[...prev,store]:prev.filter(x=>x!==store));setPreview(null);};
  const last=account?localStorage.getItem("friendshiptree_photo_last_v1:"+account.permissionId):null;
  return <div style={{marginTop:10,borderTop:"1px solid #64748b",paddingTop:8,fontSize:12}}>
    <SyncSectionTitle title="Google Drive photo library"><p>Photos stay on this device. Exchange missing images and associations only when requested. Same bytes are shared across people and galleries; existing dated backups are not modified. {native?"Upload missing photos uses Android background work after preparation. Downloads and two-way exchange still require Settings to stay open.":"Keep the app open during large transfers; Wi-Fi is recommended."}</p></SyncSectionTitle>
    
    {native&&<>
      <label style={{display:"block"}}><input type="checkbox" checked={wifi} disabled={busy||queued||staging} onChange={e=>setWifi(e.target.checked)}/> Background upload on unmetered network only (usually Wi-Fi)</label>
      {nativeError&&<p role="alert">Photo queue status unavailable: {nativeError}</p>}
      {nativeStatus&&["queued","staging","complete","cancelled"].includes(nativeStatus.phase)&&<div style={{padding:8,marginTop:8,border:"1px solid #64748b",borderRadius:8}}>
        <strong>Background photo upload</strong>
        <p role="status">{nativeStatus.status}</p>
        {nativeStatus.total>0&&<><p>Verified queue items: {nativeStatus.done}/{nativeStatus.total} · {mb(nativeStatus.doneBytes)} / {mb(nativeStatus.totalBytes)} staged data</p><progress style={{width:"100%"}} max={nativeStatus.total} value={nativeStatus.done}/></>}
        {queued&&<><p>Network: {nativeStatus.wifi?"Unmetered only":"Wi-Fi or mobile data"}</p><p>Estimated remaining: {eta(nativeStatus.etaSeconds)}</p><p>Android may defer work while the device is idle; estimates exclude waiting for a connection.</p><button style={button} disabled={busy||!account||account.permissionId!==nativeStatus.permission} onClick={async()=>{try{setNativeStatus(await PhotoUpload.resume({permission:account.permissionId}));}catch(e){setStatus(e.message||String(e));}}}>Retry queued upload</button></>}
        {(queued||staging)&&<button style={button} disabled={busy} onClick={async()=>{if(window.confirm("Cancel the queued upload? Already uploaded photos and all original local photos are retained.")){try{setNativeStatus(await PhotoUpload.cancel({}));}catch(e){setStatus(e.message||String(e));}}}}>Cancel background upload</button>}
      </div>}
    </>}
    {pending&&!busy&&!queued&&!staging&&<div style={{padding:8,marginTop:8,border:"1px solid #64748b",borderRadius:8}}>
      <strong>Unfinished photo exchange</strong>
      <p>Previous direction: {pending.mode==="both"?"Both ways":pending.mode==="upload"?"Upload":"Download"}. Previously saved photos are retained. Resume checks what is still missing before asking you to confirm.</p>
      <button style={button} disabled={!linked||busy||nativeBlocked} onClick={()=>run(pending.mode,pending.stores)}>Resume unfinished exchange</button>
      <button style={button} disabled={busy} onClick={()=>{if(window.confirm("Clear the unfinished exchange reminder? No photos will be deleted.")){clearPendingPhotoExchange(localStorage,account.permissionId);setStatus("Exchange reminder cleared; saved photos unchanged.");setTransfer(null);}}}>Clear reminder</button>
    </div>}
    {!linked&&<p>Connect Google Drive and link Stack sync first.</p>}
    <label style={{display:"block"}}><input type="checkbox" checked={stores.includes("photos")} disabled={busy} onChange={e=>choose("photos",e.target.checked)}/> Profile photos</label>
    <label style={{display:"block"}}><input type="checkbox" checked={stores.includes("gallery")} disabled={busy} onChange={e=>choose("gallery",e.target.checked)}/> Gallery photos</label>
    <button style={button} disabled={!linked||busy||nativeBlocked||!stores.length} onClick={()=>run("inspect")}>Check photo library</button>
    <button style={button} disabled={!linked||busy||nativeBlocked||!stores.length} onClick={()=>run("upload")}>Upload missing photos</button>
    <button style={button} disabled={!linked||busy||nativeBlocked||!stores.length} onClick={()=>run("download")}>Download missing photos</button>
    <button style={button} disabled={!linked||busy||nativeBlocked||!stores.length} onClick={()=>run("both")}>Sync photos both ways</button>
    {preview&&<div style={{padding:8,marginTop:8,border:"1px solid #64748b",borderRadius:8}}>
      <p>Device: {preview.localUnique} unique images / {preview.localRefs} associations</p>
      <p>Drive: {preview.cloudUnique} unique images / {preview.cloudRefs} associations</p>
      <p>To upload: {preview.upload.length} associations · {mb(preview.uploadBytes)} new image bytes</p>
      <p>To download: {preview.download.length} associations · {mb(preview.downloadBytes)} unique image bytes</p>
      <p>Missing owners: {preview.missingOwners} · Unreadable local records: {preview.issues}</p>
    </div>}
    {transfer&&<div style={{padding:8,marginTop:8,border:"1px solid #64748b",borderRadius:8}}>
      <strong>{busy?"Verified transfer progress":"Last attempt progress"}</strong>
      {transfer.uploadTotal>0&&<><p>Upload: {transfer.uploadDone}/{transfer.uploadTotal} associations · {mb(transfer.uploadBytes)} / {mb(transfer.totalUploadBytes)} new image bytes verified</p><progress style={{width:"100%"}} max={transfer.uploadTotal} value={transfer.uploadDone}/>{busy&&<p>Estimated upload remaining: {eta(transfer.uploadEta)}</p>}</>}
      {transfer.downloadTotal>0&&<><p>Download: {transfer.downloadDone}/{transfer.downloadTotal} associations · {mb(transfer.downloadBytes)} / {mb(transfer.totalDownloadBytes)} unique image bytes saved</p><progress style={{width:"100%"}} max={transfer.downloadTotal} value={transfer.downloadDone}/>{busy&&<p>Estimated download remaining: {eta(transfer.downloadEta)}</p>}</>}
      <p>Counts refer to this attempt; actual network traffic may be higher.</p>
    </div>}
    {preview?.issueDetails?.length>0&&<><button style={button} disabled={busy} onClick={()=>setShowIssues(v=>!v)}>{showIssues?"Hide":"Show"} unreadable photo details</button>{showIssues&&<ul style={{overflowWrap:"anywhere"}}>{preview.issueDetails.map((issue,i)=><li key={i}>{photoIssueLabel(issue,getPeople())} · {issue.key}: {issue.message}</li>)}</ul>}</>}
    {status&&<p role="status" aria-live="polite">{status}</p>}
    {last&&<p>Last completed exchange: {new Date(last).toLocaleString("en-GB")}</p>}
    {reload&&<><p>Downloaded photos are stored on this device. Reopen the app to load all pictures into the interface. The app may select the last profile picture as its display picture.</p><button style={button} disabled={busy} onClick={()=>{if(window.confirm("Reload FriendshipTree to display downloaded photos?"))window.location.reload();}}>Reload to display photos</button></>}
  </div>;
}
