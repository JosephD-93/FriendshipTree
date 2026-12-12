import {SyncSectionTitle} from "./SyncSettingsLayout.jsx";
import React,{useLayoutEffect,useState} from "react";
const button={margin:"5px 5px 0 0",padding:"8px 10px",border:0,borderRadius:8,background:"var(--ft-ui-accent,#2563eb)",color:"var(--ft-ui-on-accent,white)",fontSize:"var(--ft-ui-body,14px)"};
export function ForegroundSyncSettings({sync,account}){
  return <div style={{marginTop:10,borderTop:"1px solid var(--ft-ui-grid,#64748b)",paddingTop:8,fontSize:"var(--ft-ui-caption,12px)"}}>
    <SyncSectionTitle title="Personal details linking"><p>Review initial details on your phone first, then your tablet. Only names, notes, birthdays, contact details, addresses and personal colour are synchronised here. Photos, deletions and other data are unchanged.</p><p>Automatic sync checks after a short pause in edits and when returning online, with at least 30 seconds between starts and up to 15 minutes between unchanged checks. Temporary failures back off. Automatic sync pauses while Settings is open. Connect Drive again after a restart or expired permission.</p></SyncSectionTitle>
    <p>{account?.email||"Connect Google Drive first"}</p>
    
    {!sync.detailLinked&&<button style={button} disabled={!account||!sync.stackLinked||sync.busy} onClick={()=>sync.run("initial")}>Review initial details sync</button>}
    {sync.detailLinked&&<p>Linked. Use Sync now above for everyday exchange.</p>}
    
    {sync.lastSync&&<p>Last successful exchange: {new Date(sync.lastSync).toLocaleString("en-GB")}</p>}
    {sync.status.message&&<p role="status" aria-live="polite">{sync.status.message}</p>}
  </div>;
}
export function SyncIndicator({sync,account,onOpen,hidden=false}){
 const [position,setPosition]=useState(null);
 useLayoutEffect(()=>{
  const tab=document.querySelector('[data-ft-add-tab="true"]'),nav=document.querySelector(".ft-bottom-tabs");
  if(!tab||!nav)return;
  const measure=()=>{const r=tab.getBoundingClientRect(),n=nav.getBoundingClientRect(),landscape=window.matchMedia("(orientation: landscape)").matches;
    const size=44,gap=8;
    const x=landscape?n.right+gap:r.left+(r.width-size)/2;
    const y=landscape?r.top+(r.height-size)/2:n.top-size-gap;
    setPosition({left:Math.max(0,Math.min(window.innerWidth-size,x)),top:Math.max(0,y)});
  };
  measure();const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;observer?.observe(nav);observer?.observe(tab);window.addEventListener("resize",measure);window.visualViewport?.addEventListener("resize",measure);
  return ()=>{observer?.disconnect();window.removeEventListener("resize",measure);window.visualViewport?.removeEventListener("resize",measure)};
 },[hidden,!!account,!!sync.enabled]);
 if(hidden||(!account&&!sync.enabled)||!position)return null;
 const kind=!account||!navigator.onLine?"offline":sync.status.kind;
 const color=kind==="synced"?"#16a34a":kind==="paused"?"#d97706":kind==="syncing"?"#2563eb":kind==="error"?"#ef4444":"#64748b";
 const label=kind==="synced"?"Google Drive: last exchange complete":kind==="paused"?"Google Drive: sync paused":kind==="syncing"?"Google Drive: synchronising":kind==="offline"?"Google Drive: offline":kind==="error"?"Google Drive: sync error":"Google Drive: sync settings";
 return <button type="button" className="ft-drive-sync-shortcut" data-status={kind} title={label} aria-label={label} onClick={onOpen} style={{...position,borderColor:color}}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M8 2H15L5 22 1 15Z"/><path fill="currentColor" opacity=".72" d="M8 2H15L23 15H16Z"/><path fill="currentColor" opacity=".48" d="M8 15H23L19 22H5Z"/></svg><span aria-hidden="true" className="ft-drive-sync-status" style={{background:color}}/></button>;
}
