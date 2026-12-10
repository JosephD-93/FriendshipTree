import React,{useEffect,useState,useMemo} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {App} from "@capacitor/app";
import {walletEvidenceForDay} from "./walletEvidence.js";
import {weekTime} from "./calendarWeek.js";
const native=registerPlugin("WalletEvidence");
export default function WalletEvidencePanel({day,stops,places,points,onReview,embedded=false}){
 const available=Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("WalletEvidence");
 const [status,setStatus]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[checked,setChecked]=useState("");
 const refresh=async()=>{try{setStatus(await native.status());setError("");setChecked(new Date().toLocaleTimeString("en-GB"));window.dispatchEvent(new Event("ft-evidence-settings-changed"))}catch{setError("Could not read Wallet evidence.")}};
 useEffect(()=>{if(!available)return;let live=true;let handle;const load=async()=>{try{const next=await native.status();if(live){setStatus(next);setError("")}}catch{if(live)setError("Could not read Wallet evidence.")}};load();App.addListener("appStateChange",s=>{if(s.isActive)load()}).then(h=>{if(live)handle=h;else h.remove()}).catch(()=>{});return()=>{live=false;handle?.remove()}},[available]);
 const rows=useMemo(()=>walletEvidenceForDay(status?.records||[],day,stops,places,points),[status,day,stops,places,points]);
 const perform=async action=>{setBusy(true);try{await action();await refresh()}catch{setError("Wallet evidence action failed.")}finally{setBusy(false)}};
 if(!available)return null;
 const Panel=embedded?"div":"details";return <Panel className="ft-location-edit">{!embedded&&<summary>Wallet location evidence{rows.length?" ("+rows.length+")":""}</summary>}
 <details><summary>Data privacy and limitations</summary><small>Optional Google Wallet notifications only. Android grants broader notification access, but Wallet evidence ignores other apps; optional conversation tracking has separate per-app consent. Only the merchant and notification time are retained on this device (up to 30 days, capped at 500 records). No amounts, card numbers, raw messages, extra GPS requests or cloud sync. Payment time may differ from visit time.</small></details>
 <label className="ft-evidence-toggle"><span>Use Wallet notifications</span><input type="checkbox" checked={!!status?.enabled} disabled={!status||busy} onChange={e=>{const enabled=e.target.checked;perform(()=>native.setEnabled({enabled}))}}/></label>
 <small>{status?.permission?status?.connected?"Notification access connected":"Notification access granted; listener not connected":"Notification access not granted"}</small>
 <div className="ft-location-row"><button type="button" disabled={busy} onClick={()=>perform(()=>native.settings())}>Android notification access</button><button type="button" disabled={busy} onClick={()=>perform(async()=>{})}>{busy?"Checking…":"Refresh evidence"}</button><button type="button" disabled={busy} onClick={()=>{if(window.confirm("Delete all locally retained Wallet evidence?"))perform(()=>native.clear())}}>Clear evidence</button></div>
 {status?.lastSeen>0&&<small>Last Wallet notification: {new Date(status.lastSeen).toLocaleString("en-GB")} · Unrecognised Wallet notifications: {status.skipped||0}</small>}
 {checked&&<small role="status">Checked {checked} · {rows.length} recognised payments for this day.</small>}
 {rows.length===0&&<small>{status?.skipped?"Wallet notifications arrived, but some were not recognised. Refresh only rereads stored evidence; it cannot recover unrecognised notifications.":"No recognised Wallet payments for this day. Only supported notifications arriving after opt-in can be recorded."}</small>}
 {rows.map((r,i)=><div className="ft-adventure-existing" key={r.t+":"+i}><strong>{weekTime(r.minute)} · {r.merchant}</strong><small>{r.supported?"GPS and saved place agree":r.nearby.length===1?"Possible nearby saved place: "+r.nearby[0].name:r.nearby.length>1?"Multiple nearby matching places; check the branch":"No matching nearby saved place"}</small><small>Notification evidence only; not proof of a physical visit.</small>{r.stayId&&<button type="button" onClick={()=>onReview(r.stayId)}>Review corresponding stay</button>}</div>)}
 {error&&<small role="alert">{error}</small>}
 </Panel>;
}
