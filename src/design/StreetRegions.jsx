import React,{useState,useEffect,useMemo,useRef} from "react";
import {mapBounds,validRegion,overpassQuery,mapFeatures,visibleFeatures,missingMapPlan,insideRegion,regionCoverage,splitMapBounds,mapViewForBounds,MAP_DETAIL_VERSION} from "./adventureModel.js";
import {STARTER_TOWNS} from "./townSearch.js";
import {distanceMetres} from "./locationHistory.js";
import {ADVENTURE_EVENT,getRegions,saveRegion,deleteRegion} from "./adventureStorage.js";
export function useStreetRegions(){const [regions,setRegions]=useState([]),[error,setError]=useState("");useEffect(()=>{let live=true;const refresh=()=>getRegions().then(r=>{if(live)setRegions(r)}).catch(e=>{if(live)setError(e.message||"Map storage unavailable")});refresh();window.addEventListener(ADVENTURE_EVENT,refresh);return()=>{live=false;window.removeEventListener(ADVENTURE_EVENT,refresh)}},[]);return {regions,error};}
export function StreetLayer({regions,view,xy,minimal=false}){
 const shapes=useMemo(()=>visibleFeatures(regions,mapBounds(view)),[regions,view]);
 const major=f=>/motorway|trunk|primary|secondary|tertiary/.test(f.road);
 if(minimal)return <g pointerEvents="none" opacity=".28">{shapes.filter(f=>f.kind==="waterway"||f.kind==="road"&&/motorway|trunk|primary|secondary/.test(f.road)).map(f=><polyline key={f.id+f.points[0].lat} points={f.points.map(p=>xy(p).join(",")).join(" ")} fill="none" stroke="currentColor" strokeWidth={f.kind==="waterway"?1.2:.85} strokeLinecap="round" strokeLinejoin="round"/>)}</g>;
 const priority=f=>f.kind==="settlement"?0:f.kind==="road"&&major(f)?1:f.kind==="waterway"?2:f.kind==="poi"?3:4;
 const occupied=[],labels=[];
 const candidates=shapes.filter(f=>f.name&&(f.kind==="settlement"||view.span<.065&&(f.kind==="waterway"||f.kind==="road"&&major(f))||view.span<.025&&["poi","building","site","parking","park","road","railway"].includes(f.kind))).sort((a,b)=>priority(a)-priority(b));
 const seen=new Set();
 for(const f of candidates){
  if(labels.length>=(view.span>.025?20:view.span>.008?35:55))break;
  const key=f.kind+":"+f.name;if(seen.has(key))continue;
  const [x,y]=xy(f.points[Math.floor(f.points.length/2)]),size=f.kind==="settlement"?10:7;
  const label=f.name.slice(0,36),w=Math.min(140,label.length*size*.55+6);
  const box={x:x-w/2,y:y-size,w,h:size+4};
  if(box.x<1||box.x+w>319||box.y<1||box.y+box.h>239||occupied.some(o=>box.x<o.x+o.w&&box.x+w>o.x&&box.y<o.y+o.h&&box.y+box.h>o.y))continue;
  seen.add(key);occupied.push(box);labels.push({f,x,y,size,label});
 }
 return <g pointerEvents="none">
 {shapes.filter(f=>["park","site","parking","building","water"].includes(f.kind)).sort((a,b)=>Number(a.kind==="building")-Number(b.kind==="building")).map(f=>{
  const ring=points=>points.map((p,i)=>(i?"L":"M")+xy(p).join(",")).join(" ")+" Z";
  return <path key={f.id+f.points[0].lat} d={[f.points,...(f.holes||[])].map(ring).join(" ")} fillRule="evenodd" fill={f.kind==="water"?"#255e80":f.kind==="park"?"#294a39":f.kind==="site"?"#29453c":f.kind==="parking"?"#34433f":"#46514f"} stroke={f.kind==="site"?"#7e9c8d":"#63706b"} strokeWidth={f.kind==="site"?".7":".4"} strokeDasharray={f.kind==="site"?"3 2":undefined}/>;
 })}
 {shapes.filter(f=>["road","line","railway","waterway"].includes(f.kind)).sort((a,b)=>Number(major(a))-Number(major(b))).map(f=><polyline key={f.id+f.points[0].lat} points={f.points.map(p=>xy(p).join(",")).join(" ")} fill="none" stroke={f.kind==="waterway"?"#62a8d3":f.kind==="railway"?"#c6c0b6":major(f)?"#d6b97b":"#95a7a2"} strokeOpacity={major(f)?1:f.kind==="waterway"?.85:f.kind==="railway"?.7:.65} strokeWidth={f.kind==="waterway"?1.5:f.kind==="railway"?1.1:major(f)?2.4:/footway|path|track/.test(f.road)?.45:1} strokeDasharray={f.kind==="railway"?"3 2":undefined} strokeLinecap="round" strokeLinejoin="round"/>)}
 {view.span<.025&&shapes.filter(f=>f.kind==="poi").slice(0,300).map(f=>{const [x,y]=xy(f.points[0]);return <circle key={"poi:"+f.id+f.points[0].lat} cx={x} cy={y} r="1.5" fill="#a5d6b1"/>})}
 {labels.map(({f,x,y,size,label})=><text key={"label:"+f.id+f.points[0].lat} x={x} y={y} fontSize={size} fontWeight={f.kind==="settlement"?700:500} fill={f.kind==="waterway"?"#9ed9ff":"#f0f3e9"} stroke="#132b2b" strokeWidth="1.1" paintOrder="stroke" textAnchor="middle">{label}</text>)}</g>;
}
export default function StreetRegions({regions,error,view,setView,visits=[],knownPlaces=[],paths=[],chosenTown=null}){const [name,setName]=useState(""),[busy,setBusy]=useState(false),[status,setStatus]=useState("");const details=useRef(null);useEffect(()=>{if(chosenTown){setName(chosenTown.name);if(details.current)details.current.open=true;}},[chosenTown]);const bounds=mapBounds(view),plan=useMemo(()=>missingMapPlan({visits,places:knownPlaces,regions,paths,towns:[...STARTER_TOWNS,...(chosenTown?[chosenTown]:[])],limit:12}),[visits,knownPlaces,regions,paths,chosenTown]),[selected,setSelected]=useState(null),[progress,setProgress]=useState(null);const running=useRef(false),cancel=useRef(false);
 const store=async(raw,target,nameHint,source,exactBounds=null)=>{const features=source==="download"&&Array.isArray(raw?.elements)&&!raw.elements.length?[]:mapFeatures(raw);const centre={lat:target.lat,lng:target.lng,span:target.span},requested=exactBounds||mapBounds(target),settlement=features.filter(f=>f.kind==="settlement"&&f.name&&insideRegion(f.points[0],requested)).sort((a,b)=>distanceMetres(a.points[0],centre)-distanceMetres(b.points[0],centre))[0];const finalName=source==="download"&&nameHint.startsWith("Area near ")&&settlement?settlement.name:nameHint||settlement?.name||"Map area "+new Date().toLocaleDateString("en-GB");await saveRegion({id:source==="download"?"region:bounds:"+[requested.s,requested.n,requested.w,requested.e].map(n=>n.toFixed(7)).join(","):"region:"+Date.now()+":"+Math.random().toString(36).slice(2),name:finalName,createdAt:Date.now(),centre,source,...(source==="download"?{bounds:requested,detailVersion:MAP_DETAIL_VERSION}:{}),features});return features.length;};
 const request=async(target,nameHint,{refresh=false}={})=>{
  const initial=mapBounds(target);if(!validRegion(initial))throw Error("Zoom into a town-sized area first.");
  const queue=[{b:initial,depth:0}],saved={count:0,parts:0,skipped:0};let attempts=0,first=true;
  while(queue.length&&!cancel.current){
   const {b,depth}=queue.shift(),existing=await getRegions();
   const coverage=existing.filter(r=>r.detailVersion===MAP_DETAIL_VERSION).map(regionCoverage).filter(Boolean);
   if(!refresh&&coverage.some(c=>c.s<=b.s&&c.n>=b.n&&c.w<=b.w&&c.e>=b.e)){saved.skipped++;continue}
   if(!refresh&&depth<2&&coverage.some(c=>c.s<b.n&&c.n>b.s&&c.w<b.e&&c.e>b.w)){queue.unshift(...splitMapBounds(b).map(b=>({b,depth:depth+1})));continue}
   if(!first)await new Promise(resolve=>setTimeout(resolve,2500));first=false;if(cancel.current)break;
   setStatus("Loading "+(nameHint||"visible area")+" · "+saved.parts+" sections saved"+(queue.length?" · "+(queue.length+1)+" remaining":""));
   if(++attempts>21)throw Error("Map is unusually dense. Saved "+saved.parts+" sections; retry to continue.");
   try{
    const response=await fetch("https://overpass-api.de/api/interpreter",{method:"POST",body:new URLSearchParams({data:overpassQuery(b)}),signal:AbortSignal.timeout(45000)});
    if(response.status===504||response.status===413)throw Error("MAP_SPLIT");
    if(!response.ok)throw Error("Map service unavailable ("+response.status+"). Retry later.");
    const raw=await response.json();
    if(raw.remark){if(/timeout|timed out|memory|size|runtime error/i.test(raw.remark))throw Error("MAP_SPLIT");throw Error("Map service could not complete the request. Retry later.")}
    const n=await store(raw,mapViewForBounds(b),nameHint?nameHint+(depth?" · section":""):"", "download",b);saved.count+=n;saved.parts++;
   }catch(e){
    const canSplit=e.message==="MAP_SPLIT"||/Map area too large/.test(e.message)||e.name==="TimeoutError";
    if(canSplit&&depth<2){queue.unshift(...splitMapBounds(b).map(b=>({b,depth:depth+1})));setStatus("Area is dense — splitting into smaller sections automatically.");continue}
    throw Error((saved.parts?saved.parts+" sections saved. ":"")+(canSplit?"This section is still too dense or the service timed out. Retry later or zoom further in.":e.message||"Download failed"));
   }
  }
  return saved;
 };
 const download=async(target=view,hint=name.trim(),refresh=false)=>{if(!validRegion(mapBounds(target))||running.current)return;if(!window.confirm("Download this area from OpenStreetMap? Dense areas may be split into smaller sections. Only area boundaries are sent; use Wi-Fi for larger downloads."))return;running.current=true;cancel.current=false;setBusy(true);setStatus("Loading street map…");try{const result=await request(target,hint,{refresh});setName("");setStatus((cancel.current?"Stopped. ":"")+result.parts+" sections saved · "+result.count+" map features"+(result.skipped?" · "+result.skipped+" already saved":"")+".")}catch(e){setStatus(e.message||"Download failed")}finally{running.current=false;setBusy(false)}};
 const picks=plan.areas.filter((a,i)=>selected===null?i<3:selected.includes(a.key)).slice(0,3);
 const downloadRecommended=async()=>{if(running.current||!picks.length)return;const chosen=[...picks];if(!window.confirm("Download "+chosen.length+" recommended map areas? Only their regional boundaries are sent. Use Wi-Fi for larger downloads."))return;running.current=true;cancel.current=false;setBusy(true);setStatus("");let done=0;try{for(const area of chosen){if(cancel.current)break;const existing=await getRegions();if(existing.some(r=>{const b=regionCoverage(r);return b&&b.s<=area.bounds.s&&b.n>=area.bounds.n&&b.w<=area.bounds.w&&b.e>=area.bounds.e})){done++;continue;}setProgress({done,total:chosen.length,name:area.name});await request(area.view,area.name);if(cancel.current)break;done++;if(done<chosen.length&&!cancel.current)await new Promise(resolve=>setTimeout(resolve,2500));}setStatus((cancel.current?"Stopped. ":"")+done+" of "+chosen.length+" areas saved or already covered.");}catch(e){setStatus(done+" of "+chosen.length+" areas saved. "+(e.message||"Download failed")+" Remaining areas can be retried.")}finally{running.current=false;setBusy(false);setProgress(null);setSelected(null)}};
 const focus=a=>{setView(a.view);setName(a.name);};
 const percent=plan.visitsTotal?Math.round(100*plan.visitsCovered/plan.visitsTotal):null;
 const visible=useMemo(()=>visibleFeatures(regions,bounds,1).length>0,[regions,bounds.s,bounds.n,bounds.w,bounds.e]);
 const quickTarget=validRegion(bounds)?view:plan.areas[0]?.view;
 const quickName=validRegion(bounds)?name.trim():plan.areas[0]?.name||"";
 const detailed=regions.some(r=>{const b=regionCoverage(r);return r.detailVersion===MAP_DETAIL_VERSION&&b&&b.s<=bounds.s&&b.n>=bounds.n&&b.w<=bounds.w&&b.e>=bounds.e});
 return <><section className="ft-location-edit" style={{borderColor:visible?undefined:"#88b7a2"}}>
 <strong>{visible?"Street map available":"Load the street map"}</strong>
 <small>{visible?(detailed?"Detailed streets and buildings are available.":"Older or partial map coverage. Refresh the visible area for building and campus outlines."):"No saved street details in this view. Load the local roads and landmarks first; your visit records stay on the device."}</small>
 <button type="button" disabled={busy||!quickTarget} onClick={()=>{if(!validRegion(bounds))setView(quickTarget);download(quickTarget,quickName,visible&&!detailed)}}>{busy?"Loading street maps…":validRegion(bounds)?(visible?(detailed?"Load any missing sections":"Refresh visible map details"):"Load visible street map"):quickTarget?"Load "+quickName:"Zoom in to a town"}</button>
 {plan.areas.length>0&&!visible&&<button type="button" disabled={busy} onClick={()=>{focus(plan.areas[0]);download(plan.areas[0].view,plan.areas[0].name)}}>Load most visited area: {plan.areas[0].name}</button>}
 {(progress||status||error)&&<p role="status" style={{margin:0}}>{status||(progress?"Downloading "+progress.name+" ("+(progress.done+1)+" of "+progress.total+")":error)}</p>}
 {busy&&<button type="button" onClick={()=>{cancel.current=true;setStatus("Stopping after current section…")}}>Stop after current section</button>}<small>OpenStreetMap · saved for offline use · download requires internet.</small>
 </section><details ref={details} className="ft-location-edit"><summary>Offline street maps ({regions.length}){plan.areas.length?" · "+plan.areas.length+" suggested":""}</summary>
 <section className="ft-location-edit"><strong>Recommended map downloads</strong><small>Automatically calculated on your device from visible visit history, saved places and the open Adventure route. Already-covered locations are skipped.</small>{percent!==null&&<div><strong>{percent}% of visit records covered</strong><progress max={plan.visitsTotal} value={plan.visitsCovered} style={{width:"100%"}}/><small>{plan.visitsCovered} / {plan.visitsTotal} visit-day records</small></div>}{plan.routeTotal>0&&<small>{Math.round(100*plan.routeCovered/plan.routeTotal)}% of recorded route points covered</small>}
 {plan.areas.length>0?<><small>Most useful areas first. Select up to three at a time. Names are approximate until map data is downloaded.</small>{plan.areas.map((a,i)=>{const checked=selected===null?i<3:selected.includes(a.key);return <div key={a.key} className="ft-location-row"><input type="checkbox" aria-label={"Select "+a.name} checked={checked} disabled={busy||!checked&&picks.length>=3} onChange={e=>setSelected(p=>{const keys=p===null?plan.areas.slice(0,3).map(x=>x.key):p;return e.target.checked?[...keys,a.key]:keys.filter(k=>k!==a.key)})}/><div style={{flex:1,minWidth:0}}><strong>{a.name}</strong><small style={{display:"block"}}>{a.visits} visit records · {a.days} days{a.recognised?" · "+a.recognised+" recognised places":""}{a.routePoints?" · "+a.routePoints+" route samples":""}</small></div><button type="button" disabled={busy} onClick={()=>focus(a)}>View</button></div>})}<button type="button" disabled={busy||!picks.length} onClick={downloadRecommended}>Download recommended ({picks.length})</button>{plan.remaining>0&&<small>Additional areas may appear after these maps are saved.</small>}</>:<small>{plan.visitsTotal||plan.routeTotal?"No more downloadable areas identified in this history.":"Import Timeline history to identify useful map areas."}</small>}
 {progress&&<div role="status"><progress max={progress.total} value={progress.done} style={{width:"100%"}}/><small>{progress.done} / {progress.total} saved · downloading {progress.name}</small><button type="button" onClick={()=>{cancel.current=true;setStatus("Stopping after the current area…")}}>Stop after current</button></div>}</section>
 <small>Or zoom to any town-sized area and download it manually. Roads, buildings, sites and landmarks are stored locally. Public map service may be busy; no background downloads.</small><label>Area name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. New Mills"/></label><button type="button" disabled={busy||!validRegion(bounds)} onClick={()=>download(view,name.trim(),true)}>{busy?"Downloading…":validRegion(bounds)?"Refresh visible street map":"Zoom in to download"}</button><label>Import map file (GeoJSON or Overpass JSON)<input type="file" accept=".json,.geojson,application/json" disabled={busy} onChange={async e=>{const file=e.target.files?.[0];e.target.value="";if(!file||running.current)return;running.current=true;setBusy(true);try{if(file.size>30*1024*1024)throw Error("Map file too large; choose a smaller area.");const n=await store(JSON.parse(await file.text()),view,name.trim(),"import");setName("");setStatus("Saved "+n+" map features.")}catch(e){setStatus(e.message)}finally{running.current=false;setBusy(false)}}}/></label>{regions.map(r=><div key={r.id} className="ft-location-row"><span style={{flex:1}}>{r.name} · {r.features.length} features</span>{r.centre&&<button type="button" onClick={()=>setView(r.centre)}>View</button>}<button type="button" disabled={busy} onClick={async()=>{if(window.confirm("Remove this downloaded map? Visit records are unchanged."))try{await deleteRegion(r.id)}catch(e){setStatus(e.message)}}}>Remove</button></div>)}{(status||error)&&<p role="status">{status||error}</p>}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors · ODbL</a></details></>;
}
