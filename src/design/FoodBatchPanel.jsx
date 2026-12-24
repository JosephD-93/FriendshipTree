import React,{useState,useRef} from "react";
import {Check,X,Plus} from "lucide-react";
import FoodIcon from "./FoodIcon.jsx";
import {readFoodLibrary,saveFoodLibrary} from "./foodLibrary.js";
import {readQuickLogs,saveQuickLogs,validLog,QUICK_LOG_KEY} from "./quickLog.js";
import {mealCategory} from "./dailyFoodEntries.js";
import {canCombineFood,makeCombinedBatch,fractionOfBatch,batchRemaining,availableBatches,combineFoodLogs,consumeBatch,reviseBatchConsumption,discardRemainingBatch} from "./foodBatchModel.js";
const fmt=n=>Number(Number(n).toFixed(2));
const label=r=>r.note||r.type||"Food";
function latestLogs(){
 const raw=localStorage.getItem(QUICK_LOG_KEY),rows=raw===null?[]:JSON.parse(raw);
 if(!Array.isArray(rows)||!rows.every(validLog))throw Error("Existing food log needs review before changing a batch");
 return rows;
}
function PortionFields({batch,value,unit,onValue,onUnit,max=1}){
 let fraction=null;try{fraction=fractionOfBatch(value,unit,batch)}catch{}
 return <div className="ft-batch-portion">
 <label>Amount eaten <div className="ft-batch-inline"><input aria-label="Amount eaten" type="number" min=".001" step="any" value={value} onChange={e=>onValue(e.target.value)}/><select aria-label="Portion unit" value={unit} onChange={e=>onUnit(e.target.value)}><option value="percent">%</option><option value="fraction">Fraction of batch</option><option value="servings">Servings</option>{batch.cookedWeight>0&&<option value="grams">Cooked grams</option>}</select></div></label>
 <div className="ft-batch-shortcuts">{[25,50,75,100].map(n=><button type="button" key={n} disabled={n/100>max+1e-8} onClick={()=>{onUnit("percent");onValue(String(n))}}>{n===25?"¼":n===50?"½":n===75?"¾":"All"}</button>)}</div>
 {fraction!==null&&<><div className="ft-batch-bar"><span style={{width:Math.min(100,fraction*100)+"%"}}/></div><small>{fmt(fraction*100)}% of whole batch{batch.cookedWeight?" · "+fmt(fraction*batch.cookedWeight)+" g cooked":""} · {fmt(fraction*batch.totalServings)} serving(s)</small>{fraction>max+1e-8&&<small role="alert">Only {fmt(max*100)}% is available.</small>}</>}
 </div>
}
export function FoodBatchComposer({rows,day,palette,onClose,onSaved}){
 const [selected,setSelected]=useState([]),[name,setName]=useState(""),[weight,setWeight]=useState(""),[servings,setServings]=useState("1"),[amount,setAmount]=useState("100"),[unit,setUnit]=useState("percent"),[track,setTrack]=useState(true),[remember,setRemember]=useState(false),[error,setError]=useState(""),[category,setCategory]=useState(""),lock=useRef(false);
 const eligible=rows.filter(canCombineFood),chosen=eligible.filter(r=>selected.includes(r.id));
 const batchShape={cookedWeight:Number(weight)||null,totalServings:Number(servings)||1};
 let preview=null;try{preview=fractionOfBatch(amount,unit,batchShape)}catch{}
 const confirm=()=>{
  if(lock.current)return;lock.current=true;
  try{
   const current=latestLogs(),library=readFoodLibrary(),batch=makeCombinedBatch(chosen,{id:crypto.randomUUID(),name,day,cookedWeight:weight,totalServings:servings});
   batch.trackLeftovers=track;
   const fraction=fractionOfBatch(amount,unit,batch),first=chosen[0],rowId=crypto.randomUUID();
   const next=combineFoodLogs(current,chosen,batch,{id:rowId,day,time:first.time,fraction,mealCategory:category||mealCategory(first)});
   // Save the batch definition first. If logging fails, its source IDs
   // still exist, so it cannot be offered as an available leftover.
   saveFoodLibrary({...library,batches:[...library.batches,batch],presets:remember?[...library.presets,batch.recipe]:library.presets});
   saveQuickLogs(next);
   onSaved("Combined meal logged"+(track&&fraction<1?" · leftovers saved":"")+(remember?" · recipe saved":""));onClose();
  }catch(e){setError(e.message||"Could not combine foods")}finally{lock.current=false}
 };
 return <section className="ft-food-batch-panel" aria-label="Combine foods into recipe">
 <div className="ft-food-day-heading"><strong>Combine into recipe</strong><button type="button" aria-label="Cancel combining" onClick={onClose}><X size={18}/></button></div>
 <small>Select the foods that make up the entire prepared batch, not just your portion.</small>
 {eligible.map(r=><label key={r.id} className="ft-batch-choice"><input type="checkbox" checked={selected.includes(r.id)} onChange={e=>setSelected(old=>e.target.checked?[...old,r.id]:old.filter(id=>id!==r.id))}/><FoodIcon id={r.iconId||"meal"} palette={palette} width={25}/><span>{label(r)}</span><small>{r.time}</small></label>)}
 <label>Recipe name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Chickpea curry"/></label>
 <div className="ft-batch-inline"><label>Cooked batch weight (optional g)<input type="number" min=".001" step="any" value={weight} onChange={e=>{setWeight(e.target.value);if(unit==="grams"&&!Number(e.target.value))setUnit("percent")}} placeholder="Unknown"/></label><label>Whole batch servings<input type="number" min=".001" step="any" value={servings} onChange={e=>setServings(e.target.value)}/></label></div>
 <PortionFields batch={batchShape} value={amount} unit={unit} onValue={setAmount} onUnit={setUnit}/>
 {preview!==null&&<small>{fmt((1-preview)*100)}% remains after logging.</small>}
 <label>Log under<select value={category} onChange={e=>setCategory(e.target.value)}><option value="">First selected food's meal</option>{[["breakfast","Breakfast"],["lunch","Lunch"],["dinner","Dinner"],["snack","Snack"],["uncategorized","Other food"]].map(([id,l])=><option key={id} value={id}>{l}</option>)}</select></label>
 <label className="ft-batch-choice"><input type="checkbox" checked={track} onChange={e=>setTrack(e.target.checked)}/> Keep leftovers in temporary list</label>
 <label className="ft-batch-choice"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/> Save as reusable recipe</label>
 <small>Selected entries are replaced by one meal for the portion eaten. Missing nutrients stay unknown; cooked weight does not change the batch's total nutrients.</small>
 {error&&<small role="alert">{error}</small>}
 <button type="button" className="ft-food-primary" disabled={chosen.length<2||chosen.length>30||!name.trim()||preview===null} onClick={confirm}><Check size={18}/> Combine & log</button>
 </section>
}
export function LeftoverPicker({batches,logs,day,time,mealCategory,palette,onLogged}){
 const [picked,setPicked]=useState(null),[value,setValue]=useState(""),[unit,setUnit]=useState("percent"),[error,setError]=useState(""),lock=useRef(false);
 const available=availableBatches(batches,logs),batch=available.find(b=>b.id===picked),state=batch&&batchRemaining(batch,logs);
 let fraction=null;try{if(batch)fraction=fractionOfBatch(value,unit,batch)}catch{}
 const choose=b=>{setPicked(b.id);setUnit("percent");setValue(String(batchRemaining(b,logs).remaining*100));setError("")};
 const consume=()=>{if(lock.current)return;lock.current=true;try{
  const current=latestLogs(),latest=readFoodLibrary().batches.find(b=>b.id===picked);if(!latest)throw Error("Batch is no longer available");
  const portion=fractionOfBatch(value,unit,latest),id=crypto.randomUUID(),next=consumeBatch(current,latest,{id,day,time,fraction:portion,mealCategory});
  saveQuickLogs(next);setPicked(null);onLogged(next.find(r=>r.id===id));
 }catch(e){setError(e.message)}finally{lock.current=false}};
 const dispose=()=>{if(!batch||!window.confirm("Remove the remaining food from leftovers without logging it as eaten?"))return;try{const d=readFoodLibrary(),current=latestLogs(),latest=d.batches.find(b=>b.id===batch.id);if(!latest)throw Error("Batch no longer exists");saveFoodLibrary({...d,batches:d.batches.map(b=>b.id===latest.id?discardRemainingBatch(b,current):b)});setPicked(null);setError("")}catch(e){setError(e.message)}};
 const toggleFrozen=()=>{if(!batch)return;try{const d=readFoodLibrary();saveFoodLibrary({...d,batches:d.batches.map(b=>b.id===batch.id?{...b,frozen:!b.frozen}:b)})}catch(e){setError(e.message)}};
 const conflicts=(batches||[]).filter(b=>batchRemaining(b,logs).overdrawn);
 if(!available.length&&!conflicts.length)return null;
 return <section className="ft-food-batch-panel" aria-label="Leftovers"><strong>Leftovers</strong>
 {conflicts.length>0&&<small role="alert">Some batches have more than 100% logged. Check the portions on both devices.</small>}
 {available.map(b=>{const remaining=batchRemaining(b,logs).remaining;return <button key={b.id} type="button" className="ft-food-saved-row" aria-expanded={picked===b.id} onClick={()=>choose(b)}><FoodIcon id={b.recipe.icon} palette={palette} width={29}/><span><b>{b.recipe.name}</b><small>Prepared {b.day}{b.frozen?" · Frozen":""} · {fmt(remaining*100)}% left{b.cookedWeight?" · "+fmt(b.cookedWeight*remaining)+" g":""}</small></span><Plus size={18}/></button>})}
 {batch&&<><PortionFields batch={batch} value={value} unit={unit} onValue={setValue} onUnit={setUnit} max={state.remaining}/><button type="button" className="ft-food-primary" disabled={!time||fraction===null||fraction>state.remaining+1e-8} onClick={consume}><Check size={18}/> Log portion</button><button type="button" onClick={toggleFrozen}>{batch.frozen?"Mark as thawed":"Mark as frozen"}</button><button type="button" onClick={dispose}>Discard remaining food</button></>}
 {error&&<small role="alert">{error}</small>}</section>
}
export function BatchConsumptionEditor({row,batch,onSaved,onClose}){
 const [value,setValue]=useState(String(row.batchFraction*100)),[unit,setUnit]=useState("percent"),[error,setError]=useState("");
 const max=batchRemaining(batch,readQuickLogs().filter(r=>r.id!==row.id)).remaining;
 return <section className="ft-food-batch-panel"><div className="ft-food-day-heading"><strong>{batch.recipe.name}</strong><button type="button" onClick={onClose} aria-label="Close portion editor"><X size={18}/></button></div>
 <PortionFields batch={batch} value={value} unit={unit} onValue={setValue} onUnit={setUnit} max={max}/>
 <button type="button" className="ft-food-primary" onClick={()=>{try{const latest=readFoodLibrary().batches.find(b=>b.id===batch.id);if(!latest)throw Error("Batch no longer exists");const current=latestLogs(),fraction=fractionOfBatch(value,unit,latest);saveQuickLogs(reviseBatchConsumption(current,latest,row.id,fraction));onSaved("Portion updated");onClose()}catch(e){setError(e.message)}}}><Check size={18}/> Save portion</button>
 {error&&<small role="alert">{error}</small>}</section>
}
