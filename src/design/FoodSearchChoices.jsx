import React,{useEffect,useRef,useState} from "react";
import {Capacitor,registerPlugin} from "@capacitor/core";
import {ChevronRight,Search,Check,X,ScanBarcode} from "lucide-react";
import FoodIcon from "./FoodIcon.jsx";
import {searchSurveyFoods,searchPackagedFoods,fetchSurveyFood,findBarcode,getCachedProfiles} from "./nutritionSources.js";
import {localFoodChoices,profileChoice,modelPreset,profilePreset} from "./foodSearchModel.js";
const FoodBarcode=registerPlugin("FoodBarcode");
export default function FoodSearchChoices({query,profiles,palette:p,onSelect,disabled=false,barcodeOpen=false,onCloseBarcode}){
 const term=query.trim(),[remote,setRemote]=useState({term:"",items:[],source:""}),[selection,setSelection]=useState(null),[amount,setAmount]=useState(""),[basis,setBasis]=useState(""),[loading,setLoading]=useState(false),[error,setError]=useState(""),[barcode,setBarcode]=useState("");
 const generation=useRef(0),mounted=useRef(true),lock=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;generation.current++}},[]);
 useEffect(()=>{generation.current++;lock.current=false;setSelection(null);setError("");setLoading(false);setRemote({term,items:[],source:""})},[term,barcodeOpen]);
 const begin=()=>{if(lock.current)return null;lock.current=true;setError("");setLoading(true);return ++generation.current};
 const valid=seq=>mounted.current&&generation.current===seq;
 const finish=seq=>{if(valid(seq)){lock.current=false;setLoading(false)}};
 const apply=profile=>{setSelection(profile);setBasis(profile.basis||"");setAmount(profile.portionChoices?.[0]?.grams?String(profile.portionChoices[0].grams):"")};
 const online=async source=>{const seq=begin();if(seq===null)return;try{const profiles=await (source==="USDA"?searchSurveyFoods(term):searchPackagedFoods(term));if(valid(seq))setRemote(old=>({term,source,items:[...old.items,...profiles.map(profileChoice)]}))}catch(e){if(valid(seq))setError(e.message||"Online search unavailable")}finally{finish(seq)}};
 const lookup=async code=>{const seq=begin();if(seq===null)return;try{const profile=await findBarcode(code);if(valid(seq))apply(profile)}catch(e){if(valid(seq))setError(e.message||"Product lookup failed")}finally{finish(seq)}};
 const scan=async()=>{const seq=begin();if(seq===null)return;try{
  if(!Capacitor.isNativePlatform()||Capacitor.getPlatform()!=="android")throw Error("Camera scanning requires the Android app. Enter the barcode digits below.");
  const result=await FoodBarcode.scan();if(!valid(seq)||result.cancelled)return;
  setBarcode(result.code);const profile=await findBarcode(result.code);if(valid(seq))apply(profile);
 }catch(e){if(valid(seq))setError(e.message||"Scanner unavailable. Enter digits manually.")}finally{finish(seq)}};
 // Opening the scanner from the main search bar starts the native camera;
 // cancellation leaves the manual entry visible. Guard against stale responses.
 useEffect(()=>{if(barcodeOpen&&!disabled)scan()},[barcodeOpen]);
 const cached=getCachedProfiles(),local=localFoodChoices(term,{...cached,...profiles}),choices=[...local,...(remote.term===term?remote.items:[])].filter((x,i,a)=>a.findIndex(y=>y.id===x.id)===i).slice(0,36);
 const choose=async item=>{if(item.model){try{onSelect(modelPreset(item.model))}catch(e){setError(e.message)}return}
 const seq=begin();if(seq===null)return;let profile=item.profile;
 try{if(profile.source==="USDA FoodData Central"&&!profile.offline&&!profile.portionChoices){try{profile=await fetchSurveyFood(profile.sourceId)}catch(e){if(!Object.keys(profile.nutrients||{}).length)throw e;if(valid(seq))setError("Full profile unavailable; using available search nutrients. Enter the serving weight.")}}if(valid(seq))apply(profile)}catch(e){if(valid(seq))setError(e.message||"Could not load food")}finally{finish(seq)}};
 const confirm=()=>{try{onSelect(profilePreset(selection,amount,basis))}catch(e){setError(e.message)}};
 if(term.length<2&&!barcodeOpen)return null;
 return <section className="ft-food-search-results" aria-label="Food search results"><div className="ft-food-section-heading"><strong>{barcodeOpen?"Food barcode":"Food matches"}</strong>{barcodeOpen&&<button type="button" className="ft-food-icon-action" aria-label="Close barcode" onClick={onCloseBarcode}><X size={18}/></button>}</div>
 {barcodeOpen&&!selection&&<div className="ft-food-selection-preview"><button type="button" className="ft-food-secondary" disabled={loading||disabled} onClick={scan}><ScanBarcode size={18}/> Scan with camera</button><label>Barcode digits<input aria-label="Barcode digits" inputMode="numeric" value={barcode} onChange={e=>setBarcode(e.target.value.replace(/[^0-9]/g,"").slice(0,14))}/></label><button type="button" disabled={loading||disabled||barcode.length<8} onClick={()=>lookup(barcode)}>Find product · Open Food Facts</button></div>}
 {selection?<div className="ft-food-selection-preview"><div className="ft-food-section-heading"><strong>{selection.name}</strong><button type="button" className="ft-food-icon-action" aria-label="Back to results" onClick={()=>setSelection(null)}><X size={18}/></button></div><small>{selection.source} · {selection.detail||"Nutrition profile"}{selection.cached?" · cached":""}</small>{selection.portionChoices?.length>0&&<label>Serving<select value={selection.portionChoices.some(p=>String(p.grams)===amount)?amount:""} onChange={e=>setAmount(e.target.value)}><option value="">Custom amount</option>{selection.portionChoices.map((p,i)=><option key={i} value={p.grams}>{p.label} · {p.grams} g</option>)}</select></label>}{!selection.basis&&<label>Label basis<select value={basis} onChange={e=>setBasis(e.target.value)}><option value="">Check label</option><option value="g">Per 100 g</option><option value="ml">Per 100 ml</option></select></label>}<label className="ft-food-inline-field"><span>One serving ({basis||"unit"})</span><input type="number" min=".001" max="10000" step="any" value={amount} onChange={e=>setAmount(e.target.value)}/></label><button type="button" className="ft-food-primary" disabled={disabled||!basis||!(Number(amount)>0)} onClick={confirm}><Check size={17}/> Review food</button></div>:!barcodeOpen?<div className="ft-food-match-list">{choices.map(item=><button type="button" key={item.id} className="ft-food-saved-row" disabled={disabled||loading} onClick={()=>choose(item)}><FoodIcon id={item.model?.icon||"meal"} palette={p} width={24}/><span><b>{item.name}</b><small>{item.detail} · {item.source}</small></span><ChevronRight size={15}/></button>)}</div>:null}
 {!selection&&!barcodeOpen&&<><div className="ft-food-online-search"><button type="button" disabled={disabled||loading||term.length<3} onClick={()=>online("OFF")}>Search packaged foods</button><button type="button" disabled={disabled||loading||term.length<3} onClick={()=>online("USDA")}>Search USDA</button></div>{!choices.length&&<small>No local matches. Search online or create a recipe.</small>}</>}
 {loading&&<small role="status">Looking up food…</small>}{error&&<small role="alert">{error}</small>}</section>
}
