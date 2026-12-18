import React,{useEffect,useState} from "react";
import {Plus,X,Star,Check,ChevronDown} from "lucide-react";
import FoodIcon from "./FoodIcon.jsx";
import RecipeBuilder from "./RecipeBuilder.jsx";
import {changeFoodLogTime} from "./drinkPresets.js";
import NutritionDashboard from "./NutritionDashboard.jsx";
import {dashboardNutrition,nutritionPreferences} from "./nutritionDisplay.js";
import QuickFoodDrink from "./QuickFoodDrink.jsx";
import CronometerHistory from "./CronometerHistory.jsx";
import {useFoodLibrary,changeFoodLibrary} from "./FoodLibraryPanel.jsx";
import {GROUPS,NUTRIENT_FIELDS,logPortions,groupTotals,dayNutrition,logNutrition,reviseMealLog,presetFromLog,collectionStart,mealSnapshot} from "./foodLibrary.js";
import {readQuickLogs,saveQuickLogs,QUICK_LOG_EVENT} from "./quickLog.js";
import {readCronometer,dailyNutrition,CRONO_KEY,CRONO_EVENT} from "./cronometerHistory.js";
import {dailyFoodEntries,compareConsumption,consumptionLabel} from "./dailyFoodEntries.js";
import "./QuickFoodDrink.css";
const fmt=n=>Number(Number(n).toFixed(2));
const FOOD_KINDS=["meal","snack","drink","alcohol","caffeine"];
function PortionChips({values,palette:p,visible}){
 return <span className="ft-food-portion-chips">{GROUPS.filter(([id])=>values[id]>0&&visible.includes(id)).map(([id,label])=><span key={id} className="ft-food-portion-chip" title={label+": "+fmt(values[id])+" portions"} aria-label={label+" "+fmt(values[id])+" portions"}><FoodIcon id={id} palette={p} width={22}/><b>{fmt(values[id])}</b></span>)}</span>;
}
function ConsumptionTimeEditor({row,onSaved}){
 const [time,setTime]=useState(row.time),[error,setError]=useState("");
 useEffect(()=>setTime(row.time),[row.time]);
 const save=()=>{try{saveQuickLogs(changeFoodLogTime(readQuickLogs(),row.id,row.day,time));setError("");onSaved("Consumption time updated to "+time)}catch(e){setError(e.message)}};
 return <div className="ft-food-edit-row" style={{flexWrap:"wrap"}}><label style={{display:"flex",alignItems:"center",gap:8,flex:1}}>Consumed at<input type="time" aria-label="Change consumption time" value={time} onChange={e=>setTime(e.target.value)}/></label><button type="button" disabled={!time||time===row.time} onClick={save}>Save time</button>{error&&<small role="alert" style={{flexBasis:"100%"}}>{error}</small>}</div>
}
function MealContributionEditor({row,library,palette:p,onClose,onSaved}){
 const [portions,setPortions]=useState(()=>logPortions(row)),[nutrition,setNutrition]=useState(()=>logNutrition(row)),[name,setName]=useState(row.components?.[0]?.name||row.note||"Meal"),[all,setAll]=useState(false),[error,setError]=useState(""),[recipeOpen,setRecipeOpen]=useState(false),[entryTime,setEntryTime]=useState(row.time);
 const persist=asPreset=>{try{
  const updated=reviseMealLog(changeFoodLogTime(readQuickLogs(),row.id,row.day,entryTime),row.id,row.day,portions,nutrition);
  const saved=updated.find(r=>r.id===row.id&&r.day===row.day);
  const preset=asPreset?presetFromLog(saved,crypto.randomUUID(),name):null;
  if(preset)changeFoodLibrary(d=>({...d,presets:[...d.presets,preset]}));
  saveQuickLogs(updated);onSaved(asPreset?"Meal updated and preset saved":"Meal contributions updated");onClose();
 }catch(e){setError(e.message)}};
 const initialRecipe=row.recipeSnapshot?{name:row.note||row.type||"Meal",icon:row.iconId||"meal",kind:row.kind,recipe:row.recipeSnapshot,portions:Object.fromEntries(Object.entries(logPortions(row)).map(([k,v])=>[k,v/(row.recipeReference?.servingsEaten||1)]))}:null;
 if(recipeOpen)return <RecipeBuilder library={library} palette={p} day={row.day} logTime={entryTime} initialPreset={initialRecipe} initialScale={row.recipeReference?.servingsEaten||1} initialName={row.note||row.type||"Meal"} initialIcon={row.iconId||"meal"} onCache={profile=>changeFoodLibrary(d=>({...d,nutritionProfiles:{...d.nutritionProfiles,[profile.id]:profile}}))} onUpdateEntry={(preset,scale,remember)=>{const entries=changeFoodLogTime(readQuickLogs(),row.id,row.day,entryTime);const snap=mealSnapshot(preset,library.ingredients,scale);if(remember){const saved={...preset,id:crypto.randomUUID()};changeFoodLibrary(d=>({...d,presets:[...d.presets,saved]}));snap.presetId=saved.id}else delete snap.presetId;saveQuickLogs(entries.map(r=>r.id===row.id?{...r,presetId:null,...snap,note:preset.name,kind:preset.kind}:r));onSaved("Meal updated");onClose()}} onCancel={()=>setRecipeOpen(false)}/>;
 return <section className="ft-food-contribution-editor" aria-label="Edit meal contributions">
  <div className="ft-food-day-heading"><strong>Meal contributions</strong><button type="button" aria-label="Close contribution editor" onClick={onClose}><X size={18}/></button></div>
  <label className="ft-food-edit-row"><span>Started around</span><input aria-label="Meal start time" type="time" value={entryTime} onChange={e=>setEntryTime(e.target.value)}/></label><button type="button" onClick={()=>setRecipeOpen(true)}>Edit recipe or choose previous meal</button>
  <small>Set the total portions for this meal, including sides. These replace the automatically calculated portions for this entry.</small>
  {GROUPS.filter(([id])=>all||library.visible.includes(id)||portions[id]>0).map(([id,label])=><label key={id} className="ft-food-edit-row"><FoodIcon id={id} palette={p} width={26}/><span>{label}</span><input aria-label={label+" portions"} type="number" min="0" step="any" inputMode="decimal" value={portions[id]??""} placeholder="0" onChange={e=>setPortions(v=>({...v,[id]:e.target.value}))}/></label>)}
  <button type="button" onClick={()=>setAll(v=>!v)}>{all?"Show selected groups":"Show all food groups"}</button>
  <details><summary>Known nutrient amounts (optional)</summary><small>Leave unknown values blank. Do not count food-group portions as nutrient amounts.</small>{NUTRIENT_FIELDS.map(([id,label,unit])=><label key={id} className="ft-food-edit-row"><span>{label} ({unit})</span><input type="number" min="0" step="any" inputMode="decimal" value={nutrition[id]??""} placeholder="Unknown" onChange={e=>setNutrition(v=>({...v,[id]:e.target.value}))}/></label>)}</details>
  <button type="button" onClick={()=>persist(false)}><Check size={18}/> Save this meal</button>
  <label>Reusable preset name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Avocado toast"/></label>
  <button type="button" disabled={!name.trim()} onClick={()=>persist(true)}><Star size={18}/> Save meal and new preset</button>
  {error&&<small role="alert">{error}</small>}
 </section>
}
export default function DailyFoodOverview({day,palette:p,foodDiaryEntries=[]}){
 const library=useFoodLibrary(),[logs,setLogs]=useState(readQuickLogs),[crono,setCrono]=useState(readCronometer),[adding,setAdding]=useState(false),[editing,setEditing]=useState(null),[collectionId,setCollectionId]=useState(""),[notice,setNotice]=useState("");
 useEffect(()=>{const refresh=()=>setLogs(readQuickLogs()),refreshCrono=()=>setCrono(readCronometer()),storage=e=>{if(!e.key||e.key===CRONO_KEY)refreshCrono();refresh()};window.addEventListener(QUICK_LOG_EVENT,refresh);window.addEventListener(CRONO_EVENT,refreshCrono);window.addEventListener("storage",storage);window.addEventListener("focus",refresh);return()=>{window.removeEventListener(QUICK_LOG_EVENT,refresh);window.removeEventListener(CRONO_EVENT,refreshCrono);window.removeEventListener("storage",storage);window.removeEventListener("focus",refresh)}},[]);
 const foodLogs=logs.filter(r=>FOOD_KINDS.includes(r.kind)),rows=foodLogs.filter(r=>r.day===day).sort(compareConsumption);
 const legacy=dailyFoodEntries(day,foodDiaryEntries,[]).filter(r=>!rows.some(q=>String(q.id)===String(r.id)));
 const ordered=[...rows.map(row=>({row,legacy:false})),...legacy.map(row=>({row,legacy:true}))].sort((a,b)=>compareConsumption(a.row,b.row));
 const active=library.collections.find(c=>c.id===collectionId),daily=groupTotals(foodLogs,day,day),progress=active?groupTotals(foodLogs,collectionStart(day,active.period),day):daily;
 const prefs=nutritionPreferences(library.nutritionPreferences),nutrients=dashboardNutrition(foodLogs,day,prefs.estimates),imported=dailyNutrition(crono)[day];
 const theme={"--fd-bg":p.surface,"--fd-ink":p.text,"--fd-grid":p.grid,"--fd-muted":p.muted,"--fd-accent":p.accent};
 return <section className="ft-food-drink ft-food-day" style={theme} aria-label="Daily food overview">
  <NutritionDashboard nutrients={nutrients} preferences={prefs} palette={p} onPreferences={nutritionPreferences=>changeFoodLibrary(d=>({...d,nutritionPreferences}))}/>
  <div className="ft-food-day-heading"><div><strong>Meals, snacks &amp; drinks</strong><small style={{display:"block"}}>{rows.length+legacy.length} entries</small></div><button type="button" aria-label={adding?"Close add food":"Add food or drink"} aria-expanded={adding} onClick={()=>setAdding(v=>!v)}>{adding?<X size={22}/>:<Plus size={24}/>}</button></div>
  {adding&&<div className="ft-food-day-section"><QuickFoodDrink key={day} day={day} palette={p} initialOpen initialMode="food" onClose={()=>setAdding(false)}/></div>}
  {!rows.length&&!legacy.length&&<small>No food or drink recorded for this day.</small>}
  {ordered.map(({row,legacy:isLegacy})=>isLegacy?<div className="ft-food-day-row" key={"diary:"+row.id}><small>{consumptionLabel(row)}</small><FoodIcon id={row.iconId||"meal"} palette={p} width={34}/><span className="ft-food-day-name"><b>{row.description}</b><small>Original food diary</small></span></div>:<React.Fragment key={row.id}><button type="button" className="ft-food-day-row" aria-expanded={editing===row.id} onClick={()=>setEditing(v=>v===row.id?null:row.id)}><small>{consumptionLabel(row)}</small><FoodIcon id={row.iconId||(["drink","alcohol","caffeine"].includes(row.kind)?"beverages":"meal")} drinkKey={row.drinkKey} drinkSize={row.drinkSize} palette={p} width={34}/><span className="ft-food-day-name"><b>{row.type||row.note||row.kind}</b>{row.type&&row.note&&<small>{row.note}</small>}{Number.isFinite(row.ml)&&<small>{row.ml} ml</small>}{["meal","snack"].includes(row.kind)&&!Object.hasOwn(row,"portions")&&!row.ingredients?.length&&<small>Portions not set</small>}</span><PortionChips values={logPortions(row)} palette={p} visible={library.visible}/><ChevronDown size={16}/></button>{editing===row.id&&<>{["meal","snack"].includes(row.kind)?<MealContributionEditor key={row.id} row={row} library={library} palette={p} onClose={()=>setEditing(null)} onSaved={setNotice}/>:<><ConsumptionTimeEditor key={"time:"+row.id} row={row} onSaved={setNotice}/><small>Drink quantities are shown above. Delete the entry in the timeline details.</small></>}</>}</React.Fragment>)}

  {notice&&<small role="status">{notice}</small>}
  <section className="ft-food-day-section"><div className="ft-food-day-heading"><strong>Food-group portions</strong><select aria-label="Tracking collection" value={collectionId} onChange={e=>setCollectionId(e.target.value)}><option value="">All visible groups</option>{library.collections.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
  {GROUPS.filter(([id])=>active?Object.hasOwn(active.targets,id):library.visible.includes(id)).map(([id,label])=>{const n=progress[id]||0,target=active?.targets[id];return <div key={id} className="ft-food-group-total"><FoodIcon id={id} palette={p} width={28}/><span>{label}</span>{target>0&&<span className="ft-food-progress"><span style={{width:Math.min(100,n/target*100)+"%"}}/></span>}<b>{fmt(n)}{target>0?" / "+target:""}</b></div>})}
  <small>{active?.period==="week"?"Week to selected day. ":""}Known portions from local logs. Unclassified meals are not counted automatically.</small></section>
  <section className="ft-food-day-section"><strong>Imported nutrition</strong><small>Original diary and Cronometer totals are kept separate to avoid double counting.</small>
  {legacy.some(r=>r.totals)&&<details><summary>Original diary nutrients</summary>{NUTRIENT_FIELDS.map(([id,label,unit])=>{const key=id==="kcal"?"calories":id,values=legacy.map(r=>r.totals?.[key]).filter(Number.isFinite);return values.length?<div key={id}>{label}: {fmt(values.reduce((a,b)=>a+b,0))} {unit}</div>:null})}</details>}
  {imported&&<details><summary>Cronometer · {imported.source}</summary>{Object.entries(imported.nutrients).map(([k,v])=><div key={k} className="ft-food-group-total"><span>{k}</span><b>{fmt(v)}</b></div>)}</details>}
  </section>
  <details><summary>Cronometer import and history</summary><CronometerHistory day={day} palette={p}/></details>
 </section>
}
