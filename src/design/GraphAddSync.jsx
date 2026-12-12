import {SyncSectionTitle} from "./SyncSettingsLayout.jsx";
import React,{useState,useRef} from "react";
import {exchangeGraph} from "../services/graphAddDrive.js";
import {getStackSyncStatus} from "../services/stackDriveSync.js";
export default function GraphAddSync({account,makeRequest,getCurrent,stage}){
  const [busy,setBusy]=useState(false),[status,setStatus]=useState("");
  const lock=useRef(false);
  const run=async()=>{
    if(!account||lock.current)return;
    lock.current=true;setBusy(true);setStatus("Checking account…");
    try{
      const result=await exchangeGraph({request:makeRequest(),account:account.permissionId,storage:localStorage,getCurrent,stage,progress:setStatus,
        confirm:p=>window.confirm("Exchange new people and connections?\nSend "+p.uploadNodes.length+" people/groups and "+p.uploadLinks.length+" connections.\nReceive "+p.addNodes.length+" people/groups and "+p.addLinks.length+" connections.\n"+p.addNodes.slice(0,12).map(n=>n.label).join(", ")+(p.addNodes.length>12?"…":"")+"\nConnections to add: "+p.addLinks.slice(0,12).map(l=>[l.source,l.target].map(id=>p.nextNodes.find(n=>n.id===id)?.label||id).join(" ↔ ")).join(", ")+(p.addLinks.length>12?"…":"")+"\n"+p.addedPositions+" shared Stack positions, "+p.skippedPositions+" occupied positions skipped. "+p.ambiguous+" ambiguous IDs skipped.\nExisting people and their details are not overwritten. Receiving additions restarts the app.")});
      if(result.restart){setStatus("Applying additions safely and restarting…");window.location.reload();return;}
      setStatus(result.cancelled?"Cancelled; no local changes applied.":"People/groups: "+result.sent+" sent, "+result.received+" received. Connections: "+result.linksSent+" sent, "+result.linksReceived+" received. "+result.ambiguous+" ambiguous IDs skipped.");
    }catch(e){setStatus(e?.message||String(e));}
    finally{lock.current=false;setBusy(false);}
  };
  let linked=false;try{linked=getStackSyncStatus(localStorage,account?.permissionId)?.joined===true}catch{}
  return <div style={{marginTop:10,borderTop:"1px solid var(--ft-ui-grid,#64748b)",paddingTop:8,fontSize:"var(--ft-ui-caption,12px)"}}>
    <SyncSectionTitle title="People and connections sync (pilot)"><p>Exchange missing people, groups, connections and their initial details. Existing records and notes are not overwritten. Photos and deletions are not synchronised. Link Stack first; turn off automatic backup before receiving additions.</p></SyncSectionTitle>
    
    <button disabled={!account||!linked||busy} style={{padding:"8px 10px",border:0,borderRadius:"var(--ft-ui-radius,8px)",background:"var(--ft-ui-accent,#2563eb)",color:"var(--ft-ui-on-accent,white)",fontSize:"var(--ft-ui-caption,12px)"}} onClick={run}>Exchange people and connections</button>
    {status&&<p role="status" aria-live="polite">{status}</p>}
  </div>;
}
