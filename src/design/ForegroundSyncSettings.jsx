import {SyncSectionTitle} from "./SyncSettingsLayout.jsx";
import React from "react";
const button={margin:"5px 5px 0 0",padding:"8px 10px",border:0,borderRadius:8,background:"#2563eb",color:"white",fontSize:11};
export function ForegroundSyncSettings({sync,account}){
  return <div style={{marginTop:10,borderTop:"1px solid #64748b",paddingTop:8,fontSize:12}}>
    <SyncSectionTitle title="Personal details and automatic sync"><p>Review initial details on your phone first, then your tablet. Only names, notes, birthdays, contact details, addresses and personal colour are synchronised here. Photos, deletions and other data are unchanged.</p><p>Checks every 30 seconds, after a short pause in edits and when returning online. Automatic sync pauses while Settings is open. Connect Drive again after a restart or expired permission.</p></SyncSectionTitle>
    <p>{account?.email||"Connect Google Drive first"}</p>
    
    {!sync.detailLinked&&<button style={button} disabled={!account||!sync.stackLinked||sync.busy} onClick={()=>sync.run("initial")}>Review initial details sync</button>}
    {sync.detailLinked&&<button style={button} disabled={sync.busy} onClick={()=>sync.run("all")}>Sync Stack and details now</button>}
    <label style={{display:"block",marginTop:8}}><input type="checkbox" checked={sync.enabled} disabled={!sync.ready||sync.busy} onChange={sync.toggle}/> Automatic sync while using the app</label>
    
    {sync.lastSync&&<p>Last successful exchange: {new Date(sync.lastSync).toLocaleString("en-GB")}</p>}
    {sync.status.message&&<p role="status" aria-live="polite">{sync.status.message}</p>}
  </div>;
}
export function SyncIndicator({sync,account,onOpen}){
  if(!account&&!sync.enabled)return null;
  const kind=!account||!navigator.onLine?"offline":sync.status.kind;
  const color=kind==="synced"?"#16a34a":kind==="paused"?"#d97706":kind==="syncing"?"#2563eb":"#64748b";
  const label=kind==="synced"?"Last exchange complete":kind==="paused"?"Sync paused":kind==="syncing"?"Synchronising":kind==="offline"?"Offline":"Sync status";
  return <button title={label} aria-label={label} onClick={onOpen} style={{position:"fixed",top:"calc(env(safe-area-inset-top, 0px) + 8px)",right:8,zIndex:80,border:"1px solid "+color,borderRadius:18,padding:"4px 7px",background:"rgba(15,23,42,0.88)",color:"white",fontSize:11,display:"flex",alignItems:"center",gap:4}}><span aria-hidden="true" style={{color,fontSize:12}}>●</span>{kind==="syncing"?"Syncing":kind==="paused"?"Paused":kind==="offline"?"Offline":"Sync"}</button>;
}
