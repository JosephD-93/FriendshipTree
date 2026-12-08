import React,{useEffect,useMemo,useState} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {recordedEvidenceForDay,observationsForRecord} from "./recognitionEvidence.js";
import {walletEvidenceForDay} from "./walletEvidence.js";
import {weekTime} from "./calendarWeek.js";
const walletNative=registerPlugin("WalletEvidence");
export default function RecordEvidenceDetails({day,record,travel,places=[],points=[],stays=[]}){
 const [wallet,setWallet]=useState([]);
 useEffect(()=>{if(Capacitor.getPlatform()!=="android"||!Capacitor.isPluginAvailable("WalletEvidence"))return;let active=true;const load=()=>walletNative.status().then(s=>{if(active)setWallet(s.records||[])}).catch(()=>{});load();const timer=setInterval(load,60000);return()=>{active=false;clearInterval(timer)}},[day]);
 const rows=useMemo(()=>observationsForRecord(day,record,recordedEvidenceForDay(day,travel,wallet,places),walletEvidenceForDay(wallet,day,stays,places,points)),[day,record,travel,wallet,places,points,stays]);
 const reasons=[record.corrected||record.manualReview?"Explicit correction":null,record.learned?"Previously confirmed journey":null,record.evidence,record.recognitionReason,record.wifiEvidence?"Linked Wi-Fi used for recognition":null,record.siteContinuity?"Inferred same-place continuity":null,record.journey&&record.points?.length?"Recorded GPS movement":null,!record.journey&&record.fragments?.length?"Recorded location fragments":null].filter(Boolean);
 return <details className="ft-location-edit"><summary>Evidence for this {record.journey?"journey":"location"} ({rows.length})</summary>
 {reasons.length>0&&<small>{[...new Set(reasons)].join(" · ")}</small>}
 {record.carBookended&&<small>Bluetooth at both ends; travel inferred through the disconnected interval, not a measured continuous connection.</small>}
 {Number.isFinite(record.carCoverage)&&<small>{record.carCoverage}% actual Bluetooth coverage</small>}
 {rows.map((r,i)=><div key={i} className="ft-adventure-existing"><strong>{weekTime(r.start)}{r.end>r.start?"–"+weekTime(r.end):""} · {r.label}</strong><small>{r.relationship}</small></div>)}
 {!rows.length&&<small>No additional linked source observations for this record.</small>}
 </details>;
}
