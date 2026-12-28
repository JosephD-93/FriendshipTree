import React,{useState,useRef,useEffect} from "react";
import {RefreshCw,Check} from "lucide-react";
import {requestFlightLookup} from "./AIImportInbox.jsx";
import {zonedParts,normaliseRecord,planTravelImport,readTravelRecords,saveTravelRecords} from "./travelTimeModel.js";
const airport=value=>{const v=String(value||"").trim().toUpperCase();return /^[A-Z]{3,4}$/.test(v)?v:/\(([A-Z]{3,4})\)$/.exec(v)?.[1]||null};
const local=(ms,zone)=>{const s=zonedParts(ms,zone),n=s.offset;return s.day+"T"+s.time+":" + String(Math.floor(ms/1000)%60).padStart(2,"0")+(n<0?"-":"+")+String(Math.floor(Math.abs(n)/60)).padStart(2,"0")+":"+String(Math.abs(n)%60).padStart(2,"0")};
export default function FlightProviderReview({row,palette:p}){
 const [result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),lock=useRef(false),live=useRef(true);
 useEffect(()=>{live.current=true;return()=>{live.current=false}},[]);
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
 <button type="button" disabled={!eligible||busy} onClick={lookup}><RefreshCw size={14}/> {busy?"Looking up flight…":"Check flight status"}</button>
 <small style={{color:p.muted}}>{eligible?"FlightAware · manual lookup · provider key required":"Recent flights only; use a recognised airport code and a departure within the last 9 days / next 2 days."}</small>
 {result&&<><small>{result.source||"FlightAware"}</small>{!result.matched?<small>{result.reason||"No matching flight."}</small>:result.cancelled?<small>Provider reports cancellation. No booking changes made.</small>:<>
 <small>Actual gate departure: {show(result.actualDeparture,row.departureZone)}</small><small>Actual gate arrival: {show(result.actualArrival,row.arrivalZone)}</small>
 {plan?.status==="update"?<button type="button" className="ft-task-primary" onClick={confirm}><Check size={16}/> Confirm actual gate times</button>:<small>{plan?.status==="conflict"?"Conflicts with recorded times. Review manually.":plan?.status==="duplicate"?"Already recorded.":"No verified actual gate times available."}</small>}</>}</>}
 {error&&<small role="alert">{error}</small>}
 </section>;
}
