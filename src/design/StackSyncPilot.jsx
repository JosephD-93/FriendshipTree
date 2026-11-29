import React,{useState,useRef} from "react";
import {exchangeStack,getStackSyncStatus} from "../services/stackDriveSync.js";
export default function StackSyncPilot({account,makeRequest,getCurrent,getNodes,apply}){
  const [status,setStatus]=useState(""),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
  const lock=useRef(false);
  let linked=null;
  try{linked=getStackSyncStatus(localStorage,account?.permissionId)}catch{}
  const run=async mode=>{
    if(!account||lock.current)return;
    lock.current=true;setBusy(true);setStatus("Checking Google account…");
    try{
      const result=await exchangeStack({request:makeRequest(),account:account.permissionId,storage:localStorage,mode,getCurrent,getNodes,apply,
        confirmJoin:info=>window.confirm(info.seed?"Use this device as the initial shared Stack layout? This does not change other app data.": "Link this device to the shared Stack layout? "+info.matched+" matching positions, "+info.received+" changes, "+info.skipped+" unavailable on this device. Existing matching positions will be replaced."),
        progress:setStatus});
      setStatus(result.cancelled?"Cancelled; layout unchanged.": "Stack synchronised: "+result.sent+" sent, "+result.received+" received, "+result.matched+" matching, "+result.skipped+" skipped.");
    }catch(error){setStatus(error?.message||String(error));}
    finally{lock.current=false;setBusy(false);setRevision(v=>v+1);}
  };
  const button={margin:"5px 5px 0 0",padding:"8px 10px",border:0,borderRadius:8,background:"#2563eb",color:"white",fontSize:11};
  return <div style={{marginTop:10,borderTop:"1px solid #64748b",paddingTop:8,fontSize:12}}>
    <strong>Google Drive Stack sync (pilot)</strong>
    <p>{account?.email||"Connect Google Drive first"}</p>
    <p>Manual two-way exchange for normal Stack positions of people/groups already present on both devices. Health list cards and other records are not synchronised yet. Existing backups are unaffected.</p>
    {!linked?.joined&&!linked?.pending&&<>
      <p>On your primary phone, open Stack and initialise once. On your tablet, link to the same shared layout.</p>
      <button disabled={!account||busy} style={button} onClick={()=>run("seed")}>Initialise from this device</button>
      <button disabled={!account||busy} style={button} onClick={()=>run("join")}>Link this device</button>
    </>}
    {(linked?.joined||linked?.pending)&&<button disabled={!account||busy} style={button} onClick={()=>run("sync")}>{linked.pending?"Retry pending sync":"Sync now"}</button>}
    {linked?.lastSync&&<p>Last exchange: {new Date(linked.lastSync).toLocaleString("en-GB")}</p>}
    {status&&<p role="status" aria-live="polite">{status}</p>}
  </div>;
}
