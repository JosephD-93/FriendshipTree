import React,{useEffect,useMemo,useRef,useState} from "react";
import {Capacitor} from "@capacitor/core";
import {Browser} from "@capacitor/browser";
import {MUSCLE_COLOURS,MUSCLE_GROUPS} from "./muscleTrainingModel.js";
import {REGIONAL_GROUPS,focusAngle,regionCrop} from "./anatomyRegionalFocus.js";
import {PACK_ATTRIBUTION,storedPack,removePack} from "./bodyparts3dPack.js";
import {RENDERED_PACK_URL,FULL_BODY_PACK_URL,HIGH_RES_PACK_URL,COMPLETE_PACK_URL,ECORCHE_ATTRIBUTION,isFullBodyPack,viewsForPack,rolesForPack,preferredRenderedView,renderedLayers,missingActiveRenderedRoles,frontSkullOverlay,storedRenderedPack,removeRenderedPack,installRenderedPack,decodeRenderedPack,downloadRenderedPack} from "./bodyparts2dPack.js";
const labels=new Map(MUSCLE_GROUPS.flatMap(([group,,heads])=>heads.map(([id,label])=>[id,{group,label}])));
const mb=n=>(n/1048576).toFixed(1)+" MB";
function loadPng(s){return new Promise((ok,fail)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=()=>fail(Error("An anatomical image could not be decoded"));im.src="data:image/png;base64,"+s;});}
export default function RenderedAnatomyView({headBand,head,selected,onSelect,autoGroup="full",onShowDiagram}){
 const [pack,setPack]=useState(null),[status,setStatus]=useState("loading"),[error,setError]=useState(""),[progress,setProgress]=useState(null),[size,setSize]=useState(0),[oldSize,setOldSize]=useState(0),[angle,setAngle]=useState(()=>selected||autoGroup!=="full"?focusAngle(selected||autoGroup,head,headBand):preferredRenderedView(headBand)),[bones,setBones]=useState(true),[depth,setDepth]=useState("all"),[isolate,setIsolate]=useState(false),[infoOpen,setInfoOpen]=useState(false);
 const focusGroup=selected||autoGroup;
 const [region,setRegion]=useState(focusGroup);
 const [images,setImages]=useState(null),canvas=useRef(null),file=useRef(null),task=useRef(null),alive=useRef(true),swipe=useRef(null);
 const view=pack?.views.find(v=>v.id===angle);
 const angles=viewsForPack(pack),roles=rolesForPack(pack),full=isFullBodyPack(pack),highRes=pack?.schema>=3,complete=pack?.schema===4;
 const crop=regionCrop(view,pack?.width||1,pack?.height||1,region);
 const regionHeads=REGIONAL_GROUPS.find(([id])=>id===region)?.[2]||[];
 const availableHeads=regionHeads.filter(([id])=>roles.includes(id));
 const headInRegion=region==="full"||regionHeads.some(([id])=>id===head);
 const regionLabel=REGIONAL_GROUPS.find(([id])=>id===region)?.[1]||"Full body";
 useEffect(()=>{setRegion(focusGroup);setIsolate(false);if(focusGroup!=="full"){setAngle(focusAngle(focusGroup,head,headBand));setDepth("all");}},[focusGroup,head]);
 const levels=Object.fromEntries(roles.filter(r=>r!=="bone").map(r=>[r,headBand(r)||0]));
 const missingActive=missingActiveRenderedRoles(pack,headBand,region==="full"?null:regionHeads.map(([id])=>id));
 const relevant=Object.keys(levels).filter(id=>levels[id]>0).sort((a,b)=>levels[b]-levels[a]);
 const options=useMemo(()=>roles.filter(r=>r!=="bone").map(id=>({id,label:labels.get(id)?.label||id})),[roles]);
 useEffect(()=>{let cancelled=false;alive.current=true;(async()=>{try{const b=await storedRenderedPack();if(cancelled)return;if(!b){setStatus("missing");return;}const p=await decodeRenderedPack(b);if(!cancelled){setPack(p);setSize(b.size);setStatus("ready");}}catch(e){if(!cancelled){setError(e.message);setStatus("missing");}}})();storedPack().then(b=>{if(!cancelled)setOldSize(b?.size||0)}).catch(()=>{});return()=>{cancelled=true;alive.current=false;task.current?.abort();};},[]);
 useEffect(()=>{let cancelled=false;setImages(null);if(view){Promise.all(view.layers.map(async l=>({...l,bitmap:await loadPng(l.image),outline:await loadPng(l.edge)}))).then(items=>{if(!cancelled)setImages({id:view.id,items})}).catch(e=>{if(!cancelled)setError(e.message)});}return()=>{cancelled=true};},[view]);
 // Canvas2D only. No WebGL context, frame loop, animation or geometry on device.
 useEffect(()=>{
  const el=canvas.current;if(!el||!view||images?.id!==view.id)return;const ctx=el.getContext("2d");if(!ctx)return;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,crop.w,crop.h);ctx.translate(-crop.x,-crop.y);const scratch=document.createElement("canvas");
  const layers=renderedLayers({...view,layers:images.items},{bones,depth,isolate:isolate&&headInRegion&&roles.includes(head)?head:null});
  for(const l of layers){
   const level=levels[l.role]||0,bone=l.role==="bone",active=level>0;
   scratch.width=l.w;scratch.height=l.h;const s=scratch.getContext("2d");if(!s)continue;
   s.drawImage(l.bitmap,0,0);s.globalCompositeOperation="multiply";s.fillStyle=bone?"#c5cdd2":active?MUSCLE_COLOURS[level]||"#e65a61":"#e1e7ed";s.fillRect(0,0,l.w,l.h);s.globalCompositeOperation="destination-in";s.drawImage(l.bitmap,0,0);
   ctx.globalAlpha=bone?.82:active?.96:.20;ctx.drawImage(scratch,l.x,l.y);
   if(!bone){ctx.globalAlpha=active?.38:.90;ctx.drawImage(l.outline,l.x,l.y);}
  }
  const chosen=layers.find(l=>l.role===head);if(chosen){ctx.globalAlpha=1;ctx.drawImage(chosen.outline,chosen.x,chosen.y);}
  // Keep the front skull in front of rear neck muscle projections while leaving the torso skeleton underneath.
  const bone=layers.find(l=>l.role==="bone"),skull=frontSkullOverlay(view,bone,full);
  if(skull){ctx.globalAlpha=1;ctx.save();ctx.beginPath();ctx.rect(skull.x,skull.y,skull.w,skull.h);ctx.clip();ctx.drawImage(bone.bitmap,bone.x,bone.y);ctx.restore();}
  ctx.globalAlpha=1;ctx.setTransform(1,0,0,1,0,0);
 },[view,images,bones,depth,isolate,head,headInRegion,full,crop.x,crop.y,crop.w,crop.h,JSON.stringify(levels)]);
 async function install(blob){const p=await installRenderedPack(blob);if(alive.current){setPack(p);setSize(blob.size);setAngle(a=>viewsForPack(p).some(([id])=>id===a)?a:preferredRenderedView(headBand));setStatus("ready");setProgress(null);}}
 async function download(url=FULL_BODY_PACK_URL){if(task.current)return;const ctrl=new AbortController();task.current=ctrl;setError("");setStatus("downloading");try{const b=await downloadRenderedPack(ctrl.signal,(n,total)=>{if(alive.current)setProgress([n,total])},{url});if(!ctrl.signal.aborted)await install(b);}catch(e){if(alive.current){setStatus(pack?"ready":"missing");setError(ctrl.signal.aborted?"Download cancelled.":e.message+". If direct download fails, use the separate file link and import.")}}finally{task.current=null;if(alive.current)setProgress(null)}}
 async function openDownload(e){if(!Capacitor.isNativePlatform())return;e.preventDefault();try{await Browser.open({url:e.currentTarget.href})}catch(err){setError("Could not open browser: "+err.message)}}
 async function importFile(e){const b=e.target.files?.[0];e.target.value="";if(!b)return;setStatus("downloading");setError("");try{await install(b)}catch(err){if(alive.current){setStatus(pack?"ready":"missing");setError(err.message)}}}
 function changeRegion(id){setRegion(id);setIsolate(false);setDepth("all");if(id!=="full")setAngle(focusAngle(id,null,headBand));}
 function next(delta){setAngle(v=>angles[(angles.findIndex(x=>x[0]===v)+delta+angles.length)%angles.length][0]);}
 function choose(id){const label=labels.get(id);onSelect(label?.group||selected,id||null);if(id&&depth!=="all")setDepth("all");}
 async function erase(old){try{if(old){await removePack();setOldSize(0);}else{await removeRenderedPack();setPack(null);setSize(0);setStatus("missing");}setError("")}catch(e){setError(e.message)}}
 const completeOption=!complete&&status!=="downloading"&&<div className="ft-anatomy-source"><button type="button" onClick={()=>download(COMPLETE_PACK_URL)}>Download complete anatomy</button><small>All 54 muscle structures at high resolution. The installed pack remains available if the upgrade fails. <a href={COMPLETE_PACK_URL} target="_blank" rel="noreferrer" onClick={openDownload}>Complete anatomy file</a> · <button type="button" onClick={()=>file.current?.click()}>Import file</button></small></div>;
 const highResOption=!highRes&&status!=="downloading"&&<div className="ft-anatomy-source"><button type="button" onClick={()=>download(HIGH_RES_PACK_URL)}>Download high-resolution anatomy</button><small>Optional 1920 × 1920 source renders for sharper close-ups. The existing pack remains usable if the download fails. <a href={HIGH_RES_PACK_URL} target="_blank" rel="noreferrer" onClick={openDownload}>High-resolution file</a> · <button type="button" onClick={()=>file.current?.click()}>Import file</button></small></div>;
 const downloadOptions=<><small>{pack?"Expand to full-body anatomy, including the skull.":"One optional download. Fixed-angle images from BodyParts3D; no live 3D processing."}</small><button type="button" onClick={()=>download(FULL_BODY_PACK_URL)}>Download full-body anatomy</button><small><a href={FULL_BODY_PACK_URL} target="_blank" rel="noreferrer" onClick={openDownload}>Full-body file</a> · <button type="button" onClick={()=>file.current?.click()}>Import file</button></small>{!pack&&<small><button type="button" onClick={()=>download(RENDERED_PACK_URL)}>Download smaller chest pilot</button> · <a href={RENDERED_PACK_URL} target="_blank" rel="noreferrer" onClick={openDownload}>Chest file</a></small>}</>;
 return <section className="ft-anatomy-3d ft-anatomy-rendered" aria-label="Rendered 2D anatomy"><div className="ft-muscle-topline"><b>Rendered anatomy · {complete?"complete HD":highRes?"full body HD":full?"full body":"upper torso"}</b>{size>0&&<small>{mb(size)} installed</small>}</div>
 {status==="loading"&&<small>Checking local images…</small>}
 {status==="missing"&&!pack&&<>{completeOption}{downloadOptions}{highResOption}</>}
 {status==="downloading"&&<><small>{progress?.[0]>0?mb(progress[0])+(progress[1]?" / "+mb(progress[1]):" downloaded"):progress?"Downloading anatomy…":"Checking images…"}</small>{progress?.[1]>0&&<progress max={progress[1]} value={progress[0]}/>} {task.current&&<button type="button" onClick={()=>task.current?.abort()}>Cancel installation</button>}</>}
 {pack&&<><div className="ft-rendered-navigation"><select aria-label="Anatomical region" value={region} onChange={e=>changeRegion(e.target.value)}>{REGIONAL_GROUPS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>{region!=="full"&&<button type="button" onClick={()=>changeRegion("full")}>Full body</button>}</div>
 {region!=="full"&&<small>{availableHeads.length}/{regionHeads.length} {regionLabel.toLowerCase()} structures in this pack. {!crop.available?"No rendered layers for this region; use the Outer or Deep diagrams.":""}</small>}
 <div className="ft-rendered-navigation"><button type="button" aria-label="Previous angle" onClick={()=>next(-1)}>‹</button><select aria-label="Anatomical angle" value={angle} onChange={e=>setAngle(e.target.value)}>{angles.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><button type="button" aria-label="Next angle" onClick={()=>next(1)}>›</button></div>
 <div onTouchStart={e=>{swipe.current=[e.touches[0].clientX,e.touches[0].clientY]}} onTouchEnd={e=>{const p=swipe.current;swipe.current=null;if(!p)return;const dx=e.changedTouches[0].clientX-p[0],dy=e.changedTouches[0].clientY-p[1];if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)next(dx<0?1:-1)}}>
 <canvas ref={canvas} width={crop.w} height={crop.h} aria-label={"Pre-rendered anatomy "+regionLabel+" "+angle} style={{visibility:images?.id===angle?"visible":"hidden",aspectRatio:crop.w+"/"+crop.h,maxHeight:"min(60vh,480px)",objectFit:"contain"}}/></div>{images?.id!==angle&&<small>Loading angle…</small>}
 <div className="ft-anatomy-material-controls"><label><input type="checkbox" checked={bones} onChange={e=>setBones(e.target.checked)}/> Skeleton</label><label><input type="checkbox" checked={isolate&&!!head&&headInRegion&&roles.includes(head)} disabled={!head||!headInRegion||!roles.includes(head)} onChange={e=>setIsolate(e.target.checked)}/> Isolate muscle</label></div>
 <div className="ft-rendered-navigation">{[["all","All"],["outer","Outer"],["deep","Deep"]].map(([id,label])=><button type="button" key={id} aria-pressed={depth===id} onClick={()=>{setDepth(id);setIsolate(false)}}>{label}</button>)}</div>
 {missingActive.length>0&&<div className="ft-anatomy-source"><strong>Involved but not rendered in this pack</strong><small>{missingActive.map(id=>labels.get(id)?.label||id).join(", ")}. These muscles still count in your exercise and training totals.</small>{!complete&&status!=="downloading"&&<button type="button" onClick={()=>download(COMPLETE_PACK_URL)}>Download complete anatomy</button>}{onShowDiagram&&<button type="button" onClick={()=>onShowDiagram(missingActive[0])}>View missing muscle in diagram</button>}</div>}{relevant.length?<><small>Involved muscles in this pack</small><div className="ft-rendered-muscles">{relevant.map(id=><button type="button" key={id} aria-pressed={head===id} onClick={()=>choose(id)}><i style={{background:MUSCLE_COLOURS[levels[id]]}}/>{labels.get(id)?.label||id}</button>)}</div></>:<small>No involved muscles are covered by this pack. Use the existing diagrams.</small>}
 <details><summary>Inspect other muscles</summary><select aria-label="Select a muscle" value={options.some(o=>o.id===head)?head:""} onChange={e=>choose(e.target.value)}><option value="">Choose muscle</option>{options.map(o=><option value={o.id} key={o.id}>{o.label}</option>)}</select></details>
 <small>Swipe for another angle. {full?"Full-body source geometry. Close-ups use the original rendered image layers at the installed resolution.":"Selected upper-torso structures only."} Layer overlap is approximate. No separate tendon images yet.</small></>}
 {full&&<small>{roles.filter(r=>r!=="bone").length}/{MUSCLE_GROUPS.reduce((n,g)=>n+g[2].length,0)} catalogue structures rendered.</small>}
 {full&&pack.missingRoles.length>0&&<details><summary>Muscles not yet available ({pack.missingRoles.length})</summary><small>{pack.missingRoles.map(id=>labels.get(id)?.label||id).join(", ")}. Existing diagrams remain available.</small></details>}
 {error&&<small role="alert">{error}</small>}
 <div className="ft-anatomy-info-row"><button type="button" className="ft-anatomy-info-circle" aria-label="Anatomy information and downloads" aria-expanded={infoOpen} onClick={()=>setInfoOpen(v=>!v)}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7h.01"/></svg></button></div>
 <input type="file" accept=".gz,application/gzip" ref={file} hidden onChange={importFile}/>
 {infoOpen&&<div className="ft-anatomy-info-panel">{pack&&!full&&status!=="downloading"&&downloadOptions}{pack&&completeOption}{pack&&highResOption} <div className="ft-anatomy-source"><b>Anatomical source</b><small>{complete?ECORCHE_ATTRIBUTION:PACK_ATTRIBUTION}. <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html" target="_blank" rel="noreferrer">BodyParts3D</a>{complete&&<> · <a href="https://github.com/Charleeh/ecorche/tree/320805e06aee51e2e6f6b22533eb2a59d43f2d4d" target="_blank" rel="noreferrer">Écorché</a> · <a href="https://www.z-anatomy.com/" target="_blank" rel="noreferrer">Z-Anatomy</a> · <a href="https://github.com/Charleeh/ecorche/blob/320805e06aee51e2e6f6b22533eb2a59d43f2d4d/ATTRIBUTION.md" target="_blank" rel="noreferrer">Upstream credits</a></>} · <a href={complete?"https://creativecommons.org/licenses/by-sa/4.0/":"https://creativecommons.org/licenses/by/4.0/"} target="_blank" rel="noreferrer">Licence</a>. Adaptation: supplemental mesh alignment, fixed-angle projected geometry, lighting and colourable PNG layers. Educational model, not for diagnosis.</small></div> {(pack||oldSize>0)&&<details><summary>Manage anatomy downloads</summary>{pack&&<button type="button" onClick={()=>erase(false)}>Remove rendered pack</button>}{oldSize>0&&<button type="button" onClick={()=>erase(true)}>Remove old 3D pack ({mb(oldSize)})</button>}<small>Exercise records are unaffected.</small></details>}
</div>}
 </section>
}
