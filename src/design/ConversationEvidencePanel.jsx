import React,{useEffect,useState} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {App} from "@capacitor/app";
import {SocialCapabilities,SocialDiagnostic} from "./SocialCapabilities.jsx";
import {CONVERSATION_APPS,conversationReview} from "./conversationEvidence.js";
const native=registerPlugin("WalletEvidence");
const date=t=>new Date(t).toLocaleString("en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
export default function ConversationEvidencePanel({node,onLog}){
 const available=Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("WalletEvidence");
 const [open,setOpen]=useState(false),[status,setStatus]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const refresh=async()=>{try{setStatus(await native.conversationStatus());setError("")}catch{setError("Could not read conversation evidence.")}};
 useEffect(()=>{if(!available||!open)return;let live=true,handle;const load=async()=>{try{const s=await native.conversationStatus();if(live){setStatus(s);setError("")}}catch{if(live)setError("Could not read conversation evidence.")}};load();App.addListener("appStateChange",s=>{if(s.isActive)load()}).then(h=>{if(live)handle=h;else h.remove()}).catch(()=>{});return()=>{live=false;handle?.remove()}},[available,open,node.id]);
 const run=async f=>{setBusy(true);try{await f();await refresh()}catch(e){setError(e?.message||"Could not change conversation evidence.")}finally{setBusy(false)}};
 if(!available)return null;
 const {unknown,linked}=conversationReview(status,node.id,node.interactionLog||[]);
 const aliases=[...new Map(linked.map(s=>[s.identity,s])).values()];
 return <details className="ft-profile-details" open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>Conversation tracking</summary>
 {open&&<div style={{display:"grid",gap:8,fontSize:12,padding:8}}>
 <small>Optional, device-wide app controls. Records direct incoming message sender and time only, never message text. Internet call estimates use observed ongoing notifications; missed or interrupted calls are not treated as completed. Group chats, ambiguous senders and unsupported notification formats are ignored. Incoming contact alone does not earn points. Confirm a genuine conversation to use the usual friendship scoring rules.</small>
 <small>{status?.permission?status?.connected?"Notification access connected":"Access granted; listener not connected":"Notification access not granted"}</small>
 {Object.entries(CONVERSATION_APPS).map(([app,label])=><label key={app} style={{display:"flex",gap:8,alignItems:"center"}}><input type="checkbox" disabled={!status||busy} checked={!!status?.apps?.[app]} onChange={e=>{const enabled=e.target.checked;run(()=>native.conversationApp({app,enabled}))}}/>{label}</label>)}
 <div style={{display:"flex",gap:6,flexWrap:"wrap"}}><button disabled={busy} onClick={()=>run(()=>native.settings())}>Notification access</button><button disabled={busy} onClick={refresh}>Refresh</button></div>
 <SocialCapabilities/><SocialDiagnostic/>
 <strong>Link sender to {node.label}</strong>
 <small>Only link an identity you recognise. Links and unconfirmed evidence stay on this device; evidence expires after 30 days (up to 500 sessions).</small>
 {unknown.length===0&&<small>No unlinked direct senders detected yet.</small>}
 {unknown.map(s=><div key={s.identity} style={{display:"flex",gap:8,alignItems:"center",justifyContent:"space-between"}}><span>{s.sender} · {CONVERSATION_APPS[s.app]}</span><button disabled={busy} onClick={()=>{if(window.confirm("Link "+s.sender+" on "+CONVERSATION_APPS[s.app]+" to "+node.label+"?"))run(()=>native.conversationLink({identity:s.identity,person:node.id}))}}>Link</button></div>)}
 {aliases.map(s=><div key={s.identity} style={{display:"flex",gap:8,justifyContent:"space-between"}}><small>{s.sender} · {CONVERSATION_APPS[s.app]}</small><button disabled={busy} onClick={()=>run(()=>native.conversationLink({identity:s.identity,person:""}))}>Unlink</button></div>)}
 <strong>Detected incoming contact</strong>
 {!linked.some(s=>s.kind!=="call")&&<small>No linked conversations to review.</small>}
 {linked.filter(s=>s.kind!=="call").map(s=><div key={s.id} style={{borderTop:"1px solid var(--pp-border)",paddingTop:6,display:"grid",gap:4}}><b>{CONVERSATION_APPS[s.app]} · {date(s.start)}</b><small>{s.end>s.start?"Last message "+date(s.end):"Incoming message"} · {s.logged?"Already covered by a logged interaction":"Not yet confirmed"}</small><div style={{display:"flex",gap:6}}><button disabled={busy||s.logged||!onLog} onClick={()=>{if(window.confirm("Confirm that you actually interacted with "+node.label+"?"))onLog(1,"message",new Date(s.start),node.id,s)}}>Confirm conversation</button><button disabled={busy} onClick={()=>run(()=>native.conversationDismiss({id:s.id}))}>Dismiss</button></div></div>)}
 <strong>Detected internet calls</strong>{!linked.some(s=>s.kind==="call")&&<small>No linked internet calls to review.</small>}
 {linked.filter(s=>s.kind==="call").map(s=><div key={s.id} style={{display:"grid",gap:4,borderTop:"1px solid var(--pp-border)",paddingTop:6}}><b>{CONVERSATION_APPS[s.app]} · {s.video?"Video":"Audio / unknown"} call · {date(s.start)}</b><small>{s.closed?(s.estimatedDurationSeconds!=null?"Estimated* "+Math.round(s.estimatedDurationSeconds/60)+" min; confirm actual duration":"Call outcome and duration unknown"):"Call end not observed"}</small><button disabled={busy} onClick={()=>run(()=>native.conversationDismiss({id:s.id}))}>Dismiss / no conversation</button></div>)}
 <button disabled={busy} onClick={()=>{if(window.confirm("Clear all unconfirmed notification evidence and sender links on this device? Existing friendship logs remain."))run(()=>native.conversationClear())}}>Clear local conversation evidence</button>
 {error&&<small role="alert">{error}</small>}
 </div>}</details>;
}
