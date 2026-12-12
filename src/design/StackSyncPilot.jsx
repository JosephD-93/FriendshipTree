import {SyncSectionTitle} from "./SyncSettingsLayout.jsx";
import React,{useState,useRef} from "react";
import {exchangeStack,getStackSyncStatus} from "../services/stackDriveSync.js";
import {prepareStackRepair} from "../services/stackPositionRepair.js";
import {sameLayout} from "../services/stackSyncCore.js";
const REPAIR_UNDO="friendshiptree_stack_overlap_repair_undo_v1";
export default function StackSyncPilot({account,makeRequest,getCurrent,getNodes,getRendered,apply}){
  const [status,setStatus]=useState(""),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
  const lock=useRef(false);
  const [repair,setRepair]=useState(null);
  let linked=null;
  try{linked=getStackSyncStatus(localStorage,account?.permissionId)}catch{}
  const reviewRepair=()=>{try{const before=getCurrent();const plan=prepareStackRepair(before,getRendered(),getNodes());setRepair({...plan,before});setStatus(plan.changes.length?"Review the proposed saved-position correction below.":"No saved-position correction needed.");}catch(e){setRepair(null);setStatus(e.message);}};
  const applyRepair=()=>{try{if(!repair||!sameLayout(repair.before,getCurrent()))throw Error("Layout changed; review again");if(!window.confirm("Save the reviewed position corrections? Visible positions follow your current Stack view. Other app data remains unchanged."))return;localStorage.setItem(REPAIR_UNDO,JSON.stringify({previous:repair.before,applied:repair.next}));apply(repair.next);setRepair(null);setStatus("Saved positions corrected. Try Initialise from this device or Link this device again.");}catch(e){setStatus(e.message);}};
  const undoRepair=()=>{try{const saved=JSON.parse(localStorage.getItem(REPAIR_UNDO)||"null");if(!saved||!sameLayout(saved.applied,getCurrent()))throw Error("No unchanged position repair to undo");if(!window.confirm("Undo the saved-position correction?"))return;apply(saved.previous);localStorage.removeItem(REPAIR_UNDO);setRepair(null);setStatus("Previous saved positions restored.");}catch(e){setStatus(e.message);}};
  const run=async mode=>{
    if(!account||lock.current)return;
    lock.current=true;setRepair(null);setBusy(true);setStatus("Checking Google account…");
    try{
      const result=await exchangeStack({request:makeRequest(),account:account.permissionId,storage:localStorage,mode,getCurrent,getNodes,apply,
        confirmJoin:info=>window.confirm(info.seed?"Use this device as the initial shared Stack layout? This does not change other app data.": "Link this device to the shared Stack layout? "+info.matched+" matching positions, "+info.received+" changes, "+info.skipped+" unavailable on this device. Existing matching positions will be replaced."),
        progress:setStatus});
      setStatus(result.cancelled?"Cancelled; layout unchanged.": "Stack synchronised: "+result.sent+" sent, "+result.received+" received, "+result.matched+" matching, "+result.skipped+" skipped.");
    }catch(error){setStatus(error?.message||String(error));}
    finally{lock.current=false;setBusy(false);setRevision(v=>v+1);}
  };
  const button={margin:"5px 5px 0 0",padding:"8px 10px",border:0,borderRadius:"var(--ft-ui-radius,8px)",background:"var(--ft-ui-accent,#2563eb)",color:"var(--ft-ui-on-accent,white)",fontSize:"var(--ft-ui-caption,12px)"};
  return <div style={{marginTop:10,borderTop:"1px solid var(--ft-ui-grid,#64748b)",paddingTop:8,fontSize:"var(--ft-ui-caption,12px)"}}>
    <SyncSectionTitle title="Stack linking & layout repair"><p>Manual two-way exchange for normal Stack positions of people/groups already present on both devices. Health list cards and other records are not synchronised yet. Existing backups are unaffected.</p></SyncSectionTitle>
    <p>{account?.email||"Connect Google Drive first"}</p>
    
    {!linked?.joined&&!linked?.pending&&<>
      <p>On your primary phone, open Stack and initialise once. On your tablet, link to the same shared layout.</p>
      <button disabled={busy} style={button} onClick={reviewRepair}>Review overlapping positions</button>
      {repair?.changes.length>0&&<div style={{border:"1px solid var(--ft-ui-grid,#64748b)",padding:8,marginTop:8}}><p>{repair.changes.length} saved positions to correct. Visible positions will match the layout you see. Hidden overlapping positions may move to the nearest free cell.</p>{repair.changes.slice(0,40).map(c=><p key={c.key}>{c.name} ({c.key.split(":")[0]}) · {c.visible?"visible":"hidden"} · {c.before?`row ${c.before.row+1}, column ${c.before.col+1}`:"not saved"} → row {c.after.row+1}, column {c.after.col+1}</p>)}{repair.changes.length>40&&<p>Additional changes not shown. Review is limited to 40; repair disabled.</p>}<button style={button} disabled={busy||repair.changes.length>40} onClick={applyRepair}>Save corrected positions</button><button style={button} onClick={()=>setRepair(null)}>Cancel</button></div>}
      {localStorage.getItem(REPAIR_UNDO)&&<button style={button} disabled={busy} onClick={undoRepair}>Undo position repair</button>}
      <button disabled={!account||busy} style={button} onClick={()=>run("seed")}>Initialise from this device</button>
      <button disabled={!account||busy} style={button} onClick={()=>run("join")}>Link this device</button>
    </>}
    {(linked?.joined||linked?.pending)&&<button disabled={!account||busy} style={button} onClick={()=>run("sync")}>{linked.pending?"Retry pending layout sync":"Layout-only sync"}</button>}
    {linked?.lastSync&&<p>Last exchange: {new Date(linked.lastSync).toLocaleString("en-GB")}</p>}
    {status&&<p role="status" aria-live="polite">{status}</p>}
  </div>;
}
