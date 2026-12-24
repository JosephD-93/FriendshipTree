import React,{useState,useRef,useEffect} from "react";
import {Download,RefreshCw,Trash2,ScanText,Database,PersonStanding,X} from "lucide-react";
import NutritionDatabaseSettings from "./NutritionDatabaseSettings.jsx";
import {storedRenderedPack,removeRenderedPack,installRenderedPack,downloadRenderedPack,COMPLETE_PACK_URL} from "./bodyparts2dPack.js";
import {storedPack,removePack} from "./bodyparts3dPack.js";
import {listOfflinePacks} from "./offlineNutritionPack.js";
import {nutritionScannerAvailable,prepareNutritionScanner} from "./nutritionLabelScanner.js";
import {designVariables} from "./appearance.js";
import "./QuickFoodDrink.css";
import "./DownloadManager.css";
const mb=n=>Number.isFinite(n)?(n/1000000).toFixed(2)+" MB":"Unknown";
export default function DownloadManager({palette:p}){
 const [inventory,setInventory]=useState(null),[scanner,setScanner]=useState("unchecked"),[busy,setBusy]=useState(""),[message,setMessage]=useState(""),[progress,setProgress]=useState(null),[remove,setRemove]=useState(null);
 const task=useRef(null),lock=useRef(false),alive=useRef(true),file=useRef(null);
 const refresh=async()=>{
  try{const [rendered,legacy,nutrition]=await Promise.all([storedRenderedPack(),storedPack(),listOfflinePacks()]);if(alive.current)setInventory({rendered:rendered?.size||0,legacy:legacy?.size||0,nutrition:nutrition.reduce((n,p)=>n+(Number(p.bytes)||0),0)})}
  catch(e){if(alive.current)setMessage(e.message||"Could not read stored downloads")}
 };
 useEffect(()=>{alive.current=true;void refresh();const update=()=>void refresh();window.addEventListener("ft-nutrition-packs-changed",update);return()=>{alive.current=false;task.current?.abort();window.removeEventListener("ft-nutrition-packs-changed",update)}},[]);
 const run=async(id,action)=>{if(lock.current)return;lock.current=true;setBusy(id);setMessage("");try{await action();if(alive.current)await refresh()}catch(e){if(alive.current)setMessage(e.message||"Could not change download")}finally{lock.current=false;task.current=null;if(alive.current){setBusy("");setProgress(null);setRemove(null)}}};
 const checkScanner=download=>run("scanner",async()=>{const result=await prepareNutritionScanner({download});if(!alive.current)return;setScanner(result.ready?"ready":result.downloadRequested?"requested":"missing");setMessage(result.ready?"Shared text scanner is ready.":result.downloadRequested?"Model download requested. Check again once connected.":"Scanner not installed.")});
 const downloadAnatomy=()=>run("anatomy",async()=>{const controller=new AbortController();task.current=controller;const blob=await downloadRenderedPack(controller.signal,(bytes,total)=>{if(alive.current)setProgress({bytes,total})},{url:COMPLETE_PACK_URL});if(controller.signal.aborted)throw Error("Download cancelled");await installRenderedPack(blob);if(alive.current)setMessage("Complete anatomy installed.")});
 const importAnatomy=e=>{const blob=e.target.files?.[0];e.target.value="";if(blob)void run("anatomy",async()=>{await installRenderedPack(blob);if(alive.current)setMessage("Anatomy file validated and installed.")})};
 const erase=()=>run("remove",async()=>{if(remove==="rendered")await removeRenderedPack();else if(remove==="legacy")await removePack();else return;if(alive.current)setMessage("Anatomy download removed. Exercise logs are unchanged.")});
 const total=inventory?inventory.rendered+inventory.legacy+inventory.nutrition:null;
 const theme={...designVariables(p),"--fd-bg":p.surface,"--fd-ink":p.text,"--fd-grid":p.grid,"--fd-muted":p.muted,"--fd-accent":p.accent};
 return <div className="ft-download-manager" style={theme} aria-label="Manage downloads">
 <div className="ft-download-summary"><Database size={22}/><div><strong>{total===null?"Checking storage…":mb(total)}</strong><small>Stored optional app resources on this device</small><small>Nutrition storage is a serialized-data estimate; excludes Google's scanner and other app data.</small></div></div>
 <section className="ft-download-section">
 <div className="ft-download-heading"><PersonStanding size={21}/><div><strong>Anatomy models</strong><small>Optional full-body images · 54 muscle structures</small></div></div>
 <small>{inventory?.rendered?mb(inventory.rendered)+" installed":inventory?"Not installed":"Checking…" } · complete pack download approximately 9.16 MB</small>
 <div className="ft-download-actions"><button type="button" disabled={!!busy||!inventory} onClick={downloadAnatomy}>{inventory?.rendered?<RefreshCw size={17}/>:<Download size={17}/>} {inventory?.rendered?"Update to complete pack":"Download complete pack"}</button>{inventory?.rendered>0&&<button type="button" disabled={!!busy} onClick={()=>setRemove("rendered")} aria-label="Remove rendered anatomy"><Trash2 size={17}/></button>}</div>
 <input ref={file} type="file" accept=".gz,application/gzip,application/octet-stream" hidden onChange={importAnatomy}/>
 <button type="button" disabled={!!busy} onClick={()=>file.current?.click()}>Import anatomy file</button>
 {inventory?.legacy>0&&<div className="ft-download-actions"><small>Legacy 3D chest model · {mb(inventory.legacy)}</small><button type="button" disabled={!!busy} aria-label="Remove legacy 3D model" onClick={()=>setRemove("legacy")}><Trash2 size={17}/></button></div>}
 {remove&&<div className="ft-download-confirm"><small>Remove the selected anatomy model from this device? Exercise records are retained.</small><button type="button" disabled={!!busy} onClick={erase}>Remove</button><button type="button" disabled={!!busy} onClick={()=>setRemove(null)}>Cancel</button></div>}
 {busy==="anatomy"&&<><small>{progress?mb(progress.bytes)+(progress.total?" / "+mb(progress.total):"")+" downloaded":"Preparing anatomy…"}</small>{progress?.total>0&&<progress max={progress.total} value={progress.bytes}/>} {task.current&&<button type="button" onClick={()=>task.current?.abort()}><X size={16}/> Cancel download</button>}</>}
 </section>
 <NutritionDatabaseSettings downloadsOnly onPackChange={refresh}/>
 <section className="ft-download-section"><div className="ft-download-heading"><ScanText size={21}/><div><strong>Text recognition</strong><small>Shared by blood reports and food labels</small></div></div>
 {nutritionScannerAvailable()?<><small>{scanner==="ready"?"Installed · ready for offline use":scanner==="requested"?"Download requested · check again":scanner==="missing"?"Not installed":"Installation not checked"}</small><div className="ft-download-actions"><button type="button" disabled={!!busy} onClick={()=>checkScanner(false)}><RefreshCw size={17}/> Check status</button>{scanner!=="ready"&&<button type="button" disabled={!!busy} onClick={()=>checkScanner(true)}><Download size={17}/> Download scanner</button>}</div></>:<small>Available on supported Android devices only.</small>}
 <small>Google Play Services manages the model's storage and removal. Its exact downloaded size is not exposed to the app. Only one model is required.</small></section>
 {busy==="scanner"&&<small role="status">Checking scanner availability…</small>}{message&&<small role="status">{message}</small>}
 </div>
}
