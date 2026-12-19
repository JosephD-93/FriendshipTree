import React,{useState,useRef} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {Download,Search} from "lucide-react";
import csv from "./railStations.csv?raw";
import {parseRailStations,journeyStationOptions,metricCandidates,detailCandidate,rankRailCandidates,railTime} from "./railJourneyModel.js";
const stations=parseRailStations(csv),native=registerPlugin("RailHistory");
export default function RailJourneyImport({day,record,stays,points,from,to,start,end,onSelect}){
 const [open,setOpen]=useState(false),[origin,setOrigin]=useState(""),[destination,setDestination]=useState(""),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[results,setResults]=useState([]),[selected,setSelected]=useState("");
 const request=useRef(0);
 const options=journeyStationOptions(stations,record,stays,points,from,to,start,end);
 const available=Capacitor.getPlatform()==="android"&&Capacitor.isPluginAvailable("RailHistory");
 const station=code=>stations.find(s=>s.code===code);
 const search=async(a,b)=>{
  const id=++request.current;setResults([]);setSelected("");setNotice("");
  if(!available){setNotice("Rail lookup requires the Android app.");return;}
  if(!station(a)||!station(b)||a===b){setNotice("Choose two different station codes.");return;}
  setBusy(true);
  try{
   const status=await native.status();if(!status.configured)throw Error("Set up your rail consumer key in Adventure settings first.");
   const query=async radius=>native.search({from:a,to:b,date:day,start:railTime(Math.max(0,start-radius)),end:railTime(Math.min(1439,start+radius))});
   let groups=(await query(45)).groups;let candidates=metricCandidates(groups);
   if(!candidates.length){await new Promise(r=>setTimeout(r,1100));groups=(await query(120)).groups;candidates=metricCandidates(groups);}
   candidates=rankRailCandidates(candidates,{start,end}).slice(0,6);
   const detailed=[];let failed=0;
   for(const c of candidates){await new Promise(r=>setTimeout(r,1100));if(id!==request.current)return;try{const r=await native.details({rid:c.rid});const actual=detailCandidate(c,r.details,a,b,day);if(actual)detailed.push(actual);else failed++;}catch{failed++;}}
   if(id!==request.current)return;
   const ranked=rankRailCandidates(detailed,{start,end,points,stations}).map(c=>({...c,from:station(a).name,to:station(b).name,fromCode:a,toCode:b}));
   setResults(ranked);setNotice(ranked.length?(failed?"Some services had no verified actual times.":"Choose the service you took."):day===new Date().toLocaleDateString("sv-SE")?"No verified actual times yet. Today's history may not be available; enter times manually or try again later.":"No verified actual times found. Try different stations or enter times manually.");
  }catch(e){if(id===request.current)setNotice(e.message||"Rail lookup failed.");}finally{if(id===request.current)setBusy(false);}
 };
 const launch=()=>{const a=options.from[0]?.code||"",b=options.to[0]?.code||"";setOpen(true);setOrigin(a);setDestination(b);if(a&&b&&a!==b)void search(a,b);};
 if(!open)return <button type="button" onClick={launch}><Download size={16}/> Import train</button>;
 return <section className="ft-location-edit" aria-label="Import train">
 <strong>Import train</strong><small>Suggested stations use journey GPS, nearby stays and your estimated times. Check the station pair before importing.</small>
 <label>Departure station (CRS)<input list="ft-rail-from" value={origin} maxLength={3} onChange={e=>{setOrigin(e.target.value.toUpperCase());setResults([])}} disabled={busy}/></label>
 <datalist id="ft-rail-from">{stations.map(s=><option key={s.code} value={s.code}>{s.name}</option>)}</datalist>
 <small>{station(origin)?.name||"Choose station code"}{options.from.length>1?" · Other nearby: "+options.from.slice(1,3).map(s=>s.name+" ("+s.code+")").join(", "):""}</small>
 <label>Arrival station (CRS)<input list="ft-rail-to" value={destination} maxLength={3} onChange={e=>{setDestination(e.target.value.toUpperCase());setResults([])}} disabled={busy}/></label>
 <datalist id="ft-rail-to">{stations.map(s=><option key={s.code} value={s.code}>{s.name}</option>)}</datalist>
 <small>{station(destination)?.name||"Choose station code"}{options.to.length>1?" · Other nearby: "+options.to.slice(1,3).map(s=>s.name+" ("+s.code+")").join(", "):""}</small>
 <button type="button" disabled={busy} onClick={()=>search(origin,destination)}><Search size={16}/>{busy?"Finding actual train times…":"Search trains"}</button>
 {notice&&<small role="status">{notice}</small>}
 {results.map((c,i)=><button type="button" key={c.rid} aria-pressed={selected===c.rid} onClick={()=>{setSelected(c.rid);onSelect(c)}}><strong>{railTime(c.start)}–{railTime(c.end)} · {c.toc}</strong><small>{i===0?"Closest match · ":""}Actual times · {c.timeError} min total timing difference{c.routeChecks?" · "+c.routeMatches+"/"+c.routeChecks+" nearby intermediate station matches":""}</small></button>)}
 <a href="https://www.realtimetrains.co.uk/search/detailed/" target="_blank" rel="noopener noreferrer">Open external train lookup</a>
 </section>;
}
