import React,{useState,useRef} from "react";
import {exchangePhotos} from "../services/photoLibraryDrive.js";
import {getStackSyncStatus} from "../services/stackDriveSync.js";
const button={margin:"5px 5px 0 0",padding:"8px 10px",border:0,borderRadius:8,background:"#2563eb",color:"white",fontSize:11};
const mb=b=>(b/1024/1024).toFixed(1)+" MiB";
export default function PhotoLibrarySync({account,makeArgs,openDatabase,getOwners}){
  const [stores,setStores]=useState(["photos","gallery"]),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[preview,setPreview]=useState(null),[reload,setReload]=useState(false);
  const lock=useRef(false);
  let linked=false;try{linked=getStackSyncStatus(localStorage,account?.permissionId)?.joined===true}catch{}
  const run=async mode=>{
    if(!account||!linked||lock.current||!stores.length)return;
    lock.current=true;setBusy(true);setStatus("Checking Google account…");setPreview(null);
    let didDownload=false;
    try{
      const args=makeArgs();
      const result=await exchangePhotos({...args,account:account.permissionId,storage:localStorage,db:await openDatabase(),getOwners,stores,mode,progress:setStatus,
        confirm:(p,m)=>{setPreview(p);return window.confirm("Photo library exchange\n"+(m!=="download"?"Upload "+p.upload.length+" missing photo associations ("+mb(p.uploadBytes)+" new image bytes).\n":"")+(m!=="upload"?"Download "+p.download.length+" missing photo associations (up to "+mb(p.downloadBytes)+" unique image bytes).\n":"")+p.missingOwners+" associations skipped because their person/group is absent.\n"+p.issues+" unreadable local records skipped.\nExisting photos are never replaced or deleted. Downloading may restore a photo you removed locally. Continue?");},
        onDownloaded:()=>{didDownload=true;setReload(true);}});
      setPreview(result.preview);
      if(result.cancelled)setStatus("Cancelled; no photos transferred.");
      else if(mode==="inspect")setStatus("Library checked. Choose an exchange direction.");
      else{setStatus("Exchange complete: "+result.uploaded+" associations uploaded, "+result.blobsUploaded+" new unique images uploaded, "+result.downloaded+" associations downloaded.");if(result.downloaded)setReload(true);}
    }catch(e){setStatus((e?.message||String(e))+" Successfully saved photos remain intact; retry to continue.");if(didDownload)setReload(true);}
    finally{lock.current=false;setBusy(false);}
  };
  const choose=(store,checked)=>{setStores(prev=>checked?[...prev,store]:prev.filter(x=>x!==store));setPreview(null);};
  const last=account?localStorage.getItem("friendshiptree_photo_last_v1:"+account.permissionId):null;
  return <div style={{marginTop:10,borderTop:"1px solid #64748b",paddingTop:8,fontSize:12}}>
    <strong>Google Drive photo library</strong>
    <p>Photos stay on this device. Exchange missing images and associations only when requested. Same bytes are shared across people and galleries; existing dated backups are not modified.</p>
    {!linked&&<p>Connect Google Drive and link Stack sync first.</p>}
    <label style={{display:"block"}}><input type="checkbox" checked={stores.includes("photos")} disabled={busy} onChange={e=>choose("photos",e.target.checked)}/> Profile photos</label>
    <label style={{display:"block"}}><input type="checkbox" checked={stores.includes("gallery")} disabled={busy} onChange={e=>choose("gallery",e.target.checked)}/> Gallery photos</label>
    <button style={button} disabled={!linked||busy||!stores.length} onClick={()=>run("inspect")}>Check photo library</button>
    <button style={button} disabled={!linked||busy||!stores.length} onClick={()=>run("upload")}>Upload missing photos</button>
    <button style={button} disabled={!linked||busy||!stores.length} onClick={()=>run("download")}>Download missing photos</button>
    <button style={button} disabled={!linked||busy||!stores.length} onClick={()=>run("both")}>Sync photos both ways</button>
    {preview&&<div style={{padding:8,marginTop:8,border:"1px solid #64748b",borderRadius:8}}>
      <p>Device: {preview.localUnique} unique images / {preview.localRefs} associations</p>
      <p>Drive: {preview.cloudUnique} unique images / {preview.cloudRefs} associations</p>
      <p>To upload: {preview.upload.length} associations · {mb(preview.uploadBytes)} new image bytes</p>
      <p>To download: {preview.download.length} associations · {mb(preview.downloadBytes)} unique image bytes</p>
      <p>Missing owners: {preview.missingOwners} · Unreadable local records: {preview.issues}</p>
    </div>}
    {status&&<p role="status" aria-live="polite">{status}</p>}
    {last&&<p>Last completed exchange: {new Date(last).toLocaleString("en-GB")}</p>}
    {reload&&<><p>Downloaded photos are stored on this device. Reopen the app to load all pictures into the interface. The app may select the last profile picture as its display picture.</p><button style={button} disabled={busy} onClick={()=>{if(window.confirm("Reload FriendshipTree to display downloaded photos?"))window.location.reload();}}>Reload to display photos</button></>}
  </div>;
}
