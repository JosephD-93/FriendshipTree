import React,{useMemo,useState,useEffect} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {App} from "@capacitor/app";
import {recognitionSummary,recordedEvidenceForDay} from "./recognitionEvidence.js";
import {walletEvidenceForDay} from "./walletEvidence.js";
import {weekTime} from "./calendarWeek.js";
import {travelNative,travelAvailable} from "./useTravelEvidence.js";
const native=registerPlugin("WalletEvidence");
export default function RecognitionEvidencePanel({day,stays,journeys,edits,onReview,travel,places=[],points=[]}){
 const [filter,setFilter]=useState("review"),[wallet,setWallet]=useState(null),[walletError,setWalletError]=useState(""),[refreshing,setRefreshing]=useState(false);
 const available=Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("WalletEvidence");
 const loadWallet=async()=>{if(!available)return;try{setWallet(await native.status());setWalletError("")}catch{setWalletError("Wallet status unavailable")}};
 useEffect(()=>{if(!available)return;let active=true,handle;const load=()=>native.status().then(s=>{if(active){setWallet(s);setWalletError("")}}).catch(()=>{if(active)setWalletError("Wallet status unavailable")});load();const timer=setInterval(load,60000);App.addListener("appStateChange",s=>{if(s.isActive)load()}).then(h=>{if(active)handle=h;else h.remove()}).catch(()=>{});return()=>{active=false;clearInterval(timer);handle?.remove()}},[available]);
 const refresh=async()=>{setRefreshing(true);try{if(travelAvailable())await travelNative.refreshCar();}catch{}finally{window.dispatchEvent(new Event("ft-travel-settings-changed"));await loadWallet();setRefreshing(false)}};
 const summary=useMemo(()=>recognitionSummary({day,stays,journeys,edits}),[day,stays,journeys,edits]);
 const observations=useMemo(()=>recordedEvidenceForDay(day,travel,wallet?.records,places),[day,travel,wallet,places]);
 const payments=useMemo(()=>walletEvidenceForDay(wallet?.records||[],day,stays,places,points),[wallet,day,stays,places,points]);
 const count=source=>observations.filter(r=>r.source===source).length,visible=summary.entries.filter(r=>filter==="all"||r.review);
 return <details className="ft-location-edit"><summary>Recognition evidence · {summary.review} to review</summary>
 <small>{summary.combined} combined stays or journeys · {summary.learned} learned journeys · {summary.corrections} saved corrections.</small>
 <div className="ft-adventure-existing"><strong>Recorded sources for this day</strong>
 <small>Wi-Fi: {count("wifi")} intervals · {!travel?"Status unavailable":!travel.wifi?.enabled?"Off":!travel.wifi?.permission?"Location permission needed":!travel.wifi?.running?"Recorder not running":Object.keys(travel.wifi?.links||{}).length+" linked networks"}</small>
 <small>Car Bluetooth: {count("bluetooth")} intervals · {!travel?"Status unavailable":travel.bluetoothPermission===false?"Nearby devices permission needed":!travel.car?"No car selected":travel.recorderRunning===false?"Recorder not running":"Car selected"}</small>
 <small>Wallet: {count("wallet")} notifications · {walletError||(!available?"Unavailable":!wallet?"Reading status":!wallet.enabled?"Off":!wallet.permission?"Notification access needed":!wallet.connected?"Listener disconnected":"Listener connected")}{wallet?.skipped>0?" · "+wallet.skipped+" unrecognised notifications retained as count":""}</small>
 <small>Android motion: {count("motion")} intervals</small>
 <button type="button" disabled={refreshing} onClick={refresh}>{refreshing?"Refreshing…":"Refresh evidence"}</button></div>
 <div className="ft-location-row"><button type="button" aria-pressed={filter==="review"} onClick={()=>setFilter("review")}>Needs review</button><button type="button" aria-pressed={filter==="all"} onClick={()=>setFilter("all")}>All evidence</button><button type="button" aria-pressed={filter==="sources"} onClick={()=>setFilter("sources")}>Recorded sources</button></div>
 {filter==="sources"?<>{!observations.length&&<small>No source observations recorded on this day. Enabling a source does not recreate past evidence.</small>}{observations.map((r,i)=><div key={r.source+":"+r.startMs+":"+i} className="ft-adventure-existing"><strong>{weekTime(r.start)}{r.end>r.start?"–"+weekTime(r.end):""} · {r.label}</strong><small>Recorded observation, not necessarily used for recognition.</small></div>)}</>:<>{!visible.length&&<small>No matching completed records for this day.</small>}
 {visible.map(r=>{const stay=stays.find(s=>s.id===r.id),journey=journeys.find(j=>j.id===r.id),support=observations.filter(o=>o.source!=="wallet"&&o.start<r.end&&o.end>r.start&&(stay?o.source==="wifi":o.source==="bluetooth"||o.source==="motion"));const linkedPayments=payments.filter(p=>p.stayId===r.id);return <div key={r.id} className="ft-adventure-existing"><strong>{weekTime(r.start)}–{weekTime(r.end)} · {r.name}</strong><small>{r.review?"Needs review":"Recognised / estimated"}</small><small>{r.reasons.length?r.reasons.join(" · "):"No additional supporting evidence recorded"}</small>{support.map((o,i)=><small key={i}>{o.label}{stay&&o.placeId===stay.placeId?" (matching place)":stay?" (different or unresolved place)":journey?.carCoverage&&o.source==="bluetooth"?" ("+journey.carCoverage+"% combined journey coverage)":" (overlapping observation)"}</small>)}{linkedPayments.map(p=><small key={p.t}>Wallet: {p.merchant} · {p.supported?"GPS and saved place agree":"Nearby in time; not proof of visit"}</small>)}{Number.isFinite(r.estimatedGapMinutes)&&r.estimatedGapMinutes>0&&<small>{r.estimatedGapMinutes} estimated gap minutes</small>}<button type="button" onClick={()=>onReview(r.id)}>Review record</button></div>})}</>}
 </details>;
}
