import React,{useState,useRef,useEffect} from "react";
import {RefreshCw,Check,Settings,ExternalLink} from "lucide-react";
import {Browser} from "@capacitor/browser";
import {Capacitor} from "@capacitor/core";
import {requestFlightLookup,requestFlightProviderStatus} from "./AIImportInbox.jsx";
import {zonedParts,normaliseRecord,planTravelImport,readTravelRecords,saveTravelRecords} from "./travelTimeModel.js";
const airport=value=>{const v=String(value||"").trim().toUpperCase();return /^[A-Z]{3,4}$/.test(v)?v:/\(([A-Z]{3,4})\)$/.exec(v)?.[1]||null};
const local=(ms,zone)=>{const s=zonedParts(ms,zone),n=s.offset;return s.day+"T"+s.time+":" + String(Math.floor(ms/1000)%60).padStart(2,"0")+(n<0?"-":"+")+String(Math.floor(Math.abs(n)/60)).padStart(2,"0")+":"+String(Math.abs(n)%60).padStart(2,"0")};
export default function FlightProviderReview({row,palette:p}){
 const [result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),lock=useRef(false),live=useRef(true);
 useEffect(()=>{live.current=true;return()=>{live.current=false}},[]);
 const [setup,setSetup]=useState(false),[status,setStatus]=useState(null),[checking,setChecking]=useState(false),[setupError,setSetupError]=useState(""),statusLock=useRef(false);
 const checkSetup=async()=>{
  if(statusLock.current)return;statusLock.current=true;setChecking(true);setSetupError("");setStatus(null);
  try{const data=await requestFlightProviderStatus();if(live.current)setStatus(data)}catch(e){if(live.current)setSetupError(e.message||"Setup check failed.")}finally{statusLock.current=false;if(live.current)setChecking(false)}
 };
 const external=async(url)=>{try{if(Capacitor.isNativePlatform())await Browser.open({url});else window.open(url,"_blank","noopener,noreferrer")}catch{setSetupError("Unable to open the browser.")}};
 const origin=airport(row.origin),destination=airport(row.destination),eligible=!!origin&&!!destination&&Date.parse(row.departure)>=Date.now()-9*86400000&&Date.parse(row.departure)<=Date.now()+47*3600000;
 const lookup=async()=>{
  if(lock.current||!eligible)return;
  if(!window.confirm("Check FlightAware? A single provider request may incur a usage charge. Only the flight number, route and scheduled times are sent."))return;
  lock.current=true;setBusy(true);setError("");setResult(null);
  try{const data=await requestFlightLookup({number:row.number,origin,destination,departure:row.departure,arrival:row.arrival});if(live.current)setResult(data)}catch(e){if(live.current)setError(e.message||"Flight lookup failed.")}finally{lock.current=false;if(live.current)setBusy(false)}
 };
 let plan=null;
 if(result?.matched&&!result.cancelled){try{
  const actualDeparture=result.actualDeparture?local(Date.parse(result.actualDeparture),row.departureZone):"",actualArrival=result.actualArrival?local(Date.parse(result.actualArrival),row.arrivalZone):"";
  if(actualDeparture||actualArrival){const proposal=normaliseRecord({...row,actualDeparture,actualArrival,actualSource:"FlightAware AeroAPI · gate times"});plan=planTravelImport([row],[proposal])[0];}
 }catch{}}
 const confirm=()=>{try{
  if(plan?.status!=="update")return;
  const rows=readTravelRecords(),current=rows.find(r=>r.id===row.id);
  if(JSON.stringify(current)!==JSON.stringify(row))throw Error("Flight changed. Reopen details before confirming.");
  const latest=planTravelImport(rows,[plan.row])[0];if(latest.status!=="update")throw Error("Flight correction requires manual review.");
  saveTravelRecords(rows.map(r=>r.id===row.id?latest.updated:r));setResult(null);setError("");
 }catch(e){setError(e.message)}};
 const show=(v,zone)=>v?local(Date.parse(v),zone).replace("T"," "):"Not available";
 return <section style={{border:"1px solid "+p.grid,borderRadius:8,padding:8,display:"grid",gap:5}}>
 <div style={{display:"flex",alignItems:"center",gap:5}}><button type="button" style={{flex:1}} disabled={!eligible||busy} onClick={lookup}><RefreshCw size={14}/> {busy?"Looking up flight…":"Check flight status"}</button><button type="button" aria-label="Flight API settings" title="Flight API settings" aria-expanded={setup} onClick={()=>setSetup(v=>!v)}><Settings size={17}/></button></div>
 {setup&&<div style={{display:"grid",gap:6,borderTop:"1px solid "+p.grid,paddingTop:6}}>
 <strong>FlightAware AeroAPI</strong>
 <button type="button" onClick={()=>external("https://www.flightaware.com/commercial/aeroapi/")}><ExternalLink size={14}/> Create API account / get key</button>
 <button type="button" onClick={()=>external("https://www.flightaware.com/commercial/aeroapi/")}><ExternalLink size={14}/> Pricing and usage information</button>
 <small style={{color:p.muted}}>1. Create an AeroAPI account after reviewing current usage charges. 2. Open your Cloudflare Worker settings → Variables and Secrets, add an encrypted secret named FLIGHTAWARE_API_KEY, and deploy. 3. Connect your private AI inbox, then test setup below. Never paste the API key into FriendshipTree or a chat.</small>
 <button type="button" onClick={()=>external("https://dash.cloudflare.com/")}><ExternalLink size={14}/> Open Cloudflare dashboard</button>
 <button type="button" disabled={checking} onClick={checkSetup}><RefreshCw size={14}/> {checking?"Checking…":"Test connection (no charge)"}</button>
 {status&&<small role="status" style={{color:status.configured?p.accent:p.muted}}>{status.configured?"Private bridge connected; provider key configured.":"Private bridge connected; provider key missing."} No FlightAware request made.</small>}
 {setupError&&<small role="alert">{setupError}</small>}
 <small style={{color:p.muted}}>To verify live provider access, use Check flight status on an eligible flight above. This may incur a charge. Free monthly credit is not a spending limit.</small>
 </div>}
 <small style={{color:p.muted}}>{eligible?"FlightAware · manual lookup · provider key required":"Recent flights only; use a recognised airport code and a departure within the last 9 days / next 2 days."}</small>
 {result&&<><small>{result.source||"FlightAware"}</small>{!result.matched?<small>{result.reason||"No matching flight."}</small>:result.cancelled?<small>Provider reports cancellation. No booking changes made.</small>:<>
 <small>Actual gate departure: {show(result.actualDeparture,row.departureZone)}</small><small>Actual gate arrival: {show(result.actualArrival,row.arrivalZone)}</small>
 {plan?.status==="update"?<button type="button" className="ft-task-primary" onClick={confirm}><Check size={16}/> Confirm actual gate times</button>:<small>{plan?.status==="conflict"?"Conflicts with recorded times. Review manually.":plan?.status==="duplicate"?"Already recorded.":"No verified actual gate times available."}</small>}</>}</>}
 {error&&<small role="alert">{error}</small>}
 </section>;
}
