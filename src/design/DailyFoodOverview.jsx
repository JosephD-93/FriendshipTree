import React,{useEffect,useState,useRef} from "react";
import {Plus,X,Star,Check,ChevronDown,GripVertical,ChevronUp,Settings2} from "lucide-react";
import {createPortal} from "react-dom";
import {designVariables,onColour} from "./appearance.js";
import FoodIcon from "./FoodIcon.jsx";
import RecipeBuilder from "./RecipeBuilder.jsx";
import {changeFoodLogTime,removeFoodLog} from "./drinkPresets.js";
import NutritionDashboard,{NutritionSettings} from "./NutritionDashboard.jsx";
import {dashboardNutrition,nutritionPreferences,nutritionText} from "./nutritionDisplay.js";
import {RECIPE_FIELDS} from "./recipeNutrition.js";
import {readBody} from "./bodyComposition.js";
import {readBodyProfile} from "./bodyReferenceModel.js";
import {TARGET_PROFILE_KEY,normalizeNutritionProfile,resolveNutritionProfile,averageNutrientDays,previousDays} from "./nutritionReferenceModel.js";
import QuickFoodDrink from "./QuickFoodDrink.jsx";
import {FoodPhotoAttachment} from "./FoodPhoto.jsx";
import {attachFoodPhoto} from "./foodPhotoModel.js";
import {FoodBatchComposer,BatchConsumptionEditor} from "./FoodBatchPanel.jsx";
import {canCombineFood} from "./foodBatchModel.js";
import FoodLibraryPanel,{useFoodLibrary,changeFoodLibrary} from "./FoodLibraryPanel.jsx";
import {GROUPS,NUTRIENT_FIELDS,logPortions,groupTotals,dayNutrition,logNutrition,reviseMealLog,presetFromLog,collectionStart,mealSnapshot} from "./foodLibrary.js";
import {readQuickLogs,saveQuickLogs,QUICK_LOG_EVENT} from "./quickLog.js";
import {readCronometer,dailyNutrition,CRONO_KEY,CRONO_EVENT} from "./cronometerHistory.js";
import {dailyFoodEntries,compareConsumption,mealCategory,foodDiaryBlocks,moveFoodDiaryBlock,mealAddContext} from "./dailyFoodEntries.js";
import NutrientValue from "./NutrientValue.jsx";
import "./QuickFoodDrink.css";
const readReferenceOverrides=()=>{try{return normalizeNutritionProfile(JSON.parse(localStorage.getItem(TARGET_PROFILE_KEY)||"{}"))}catch{return normalizeNutritionProfile()}};
const fmt=n=>Number(Number(n).toFixed(2));
function FoodDiaryGlyph({size=21}){return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 3h15a1 1 0 0 1 1 1v17H5a2 2 0 0 1-2-2V5a2 2 0 0 1 1-2ZM6 3v18"/><path d="M13 10c-5-4-7 2-4 5 2 2 3 0 4 0s3 2 4 0c3-3 1-9-4-5Zm0 0c-1-3 1-4 3-4"/></svg>}
// Local vector glyphs keep the food navigation independent of icon-library aliases.
function FoodNutritionGlyph({size=21}){return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v10h10A10 10 0 0 0 12 2Z"/><path d="M8 3a10 10 0 1 0 13 13H8Z"/></svg>}
function FoodTrackerGlyph({size=21}){return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>}
function FoodLibraryGlyph({size=21}){return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><rect x="3" y="4" width="5" height="16" rx="1"/><rect x="9" y="4" width="5" height="16" rx="1"/><path d="m16 5 4-1 3 15-4 1Z"/></svg>}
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
 const [portions,setPortions]=useState(()=>logPortions(row)),[nutrition,setNutrition]=useState(()=>logNutrition(row)),[name,setName]=useState(row.components?.[0]?.name||row.note||"Meal"),[all,setAll]=useState(false),[error,setError]=useState(""),[recipeOpen,setRecipeOpen]=useState(false),[entryTime,setEntryTime]=useState(row.time),[remember,setRemember]=useState(false);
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
  <div className="ft-food-day-heading"><strong>{row.note||row.type||"Edit meal"}</strong><button type="button" aria-label="Close contribution editor" onClick={onClose}><X size={18}/></button></div>
  <label className="ft-food-edit-row"><span>Consumed at</span><input aria-label="Meal consumption time" type="time" value={entryTime} onChange={e=>setEntryTime(e.target.value)}/></label><button type="button" className="ft-food-primary" onClick={()=>setRecipeOpen(true)}>Edit ingredients &amp; nutrition</button>
  <details className="ft-food-disclosure"><summary>Food-group portions</summary><small>Overrides ingredient-derived portions for this meal.</small>
  {GROUPS.filter(([id])=>all||library.visible.includes(id)||portions[id]>0).map(([id,label])=><label key={id} className="ft-food-edit-row"><FoodIcon id={id} palette={p} width={26}/><span>{label}</span><input aria-label={label+" portions"} type="number" min="0" step="any" inputMode="decimal" value={portions[id]??""} placeholder="0" onChange={e=>setPortions(v=>({...v,[id]:e.target.value}))}/></label>)}
  <button type="button" onClick={()=>setAll(v=>!v)}>{all?"Show selected groups":"Show all food groups"}</button></details>
  <details><summary>Known nutrient amounts (optional)</summary><small>Leave unknown values blank. Do not count food-group portions as nutrient amounts.</small>{NUTRIENT_FIELDS.map(([id,label,unit])=><label key={id} className="ft-food-edit-row"><span>{label} ({unit})</span><input type="number" min="0" step="any" inputMode="decimal" value={nutrition[id]??""} placeholder="Unknown" onChange={e=>setNutrition(v=>({...v,[id]:e.target.value}))}/></label>)}</details>
  <label className="ft-food-remember"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/><span>Remember as preset</span></label>{remember&&<label>Preset name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Avocado toast"/></label>}
   <button type="button" className="ft-food-primary" disabled={remember&&!name.trim()} onClick={()=>persist(remember)}><Check size={18}/> {remember?"Save meal and new preset":"Save changes"}</button>
  {error&&<small role="alert">{error}</small>}
 </section>
}
// Daily timeline uses the same full contribution/recipe or batch editor as the diary.
export function DailyFoodEntryEditor({day,id,palette:p,onClose}){
 const library=useFoodLibrary(),row=readQuickLogs().find(r=>String(r.id)===String(id)&&r.day===day),[notice,setNotice]=useState("");
 const [draft,setDraft]=useState(()=>row?{time:row.time||"",ml:row.ml??"",kcal:row.kcal??"",mg:row.mg??"",sugar:row.sugar??"",note:row.note||""}:{});
 const [error,setError]=useState("");
 if(!row)return null;
 const meal=["meal","snack"].includes(row.kind),batch=library.batches.find(b=>b.id===row.batchId);
 const saveDrink=()=>{try{const patch={note:draft.note};for(const k of ["ml","kcal","mg","sugar"]){const value=draft[k];if(value===""&&k!=="ml"){patch[k]=null;continue;}const n=Number(value);if(!Number.isFinite(n)||n<(k==="ml"?1:0))throw Error("Enter valid drink quantities.");patch[k]=n;}saveQuickLogs(changeFoodLogTime(readQuickLogs(),row.id,day,draft.time).map(r=>r.id===row.id&&r.day===day?{...r,...patch}:r));onClose()}catch(e){setError(e.message)}};
 return createPortal(<div className="ft-task-overlay" style={{...designVariables(p),"--task-bg":p.frame,"--task-surface":p.surface,"--task-grid":p.grid,"--task-text":p.text,"--task-muted":p.muted,"--fd-bg":p.surface,"--fd-ink":p.text,"--fd-grid":p.grid,"--fd-muted":p.muted,"--fd-accent":p.accent,zIndex:1200}} onClick={e=>{if(e.target===e.currentTarget)onClose()}}><section role="dialog" aria-modal="true" aria-label="Edit food and drink" className="ft-task-dialog ft-design-dialog ft-food-selection-dialog"><div className="ft-food-day-heading"><strong>{meal?"Edit meal":"Edit drink"}</strong><button type="button" aria-label="Close food editor" onClick={onClose}><X size={20}/></button></div>{meal?(row.batchId?(batch?<BatchConsumptionEditor row={row} batch={batch} onClose={onClose} onSaved={setNotice}/>:<small>Batch details unavailable on this device.</small>):<MealContributionEditor row={row} library={library} palette={p} onClose={onClose} onSaved={setNotice}/>):<div className="ft-fd-editor"><strong>{row.type||"Drink"}</strong>{[["time","Consumed at","time"],["ml","Volume (ml)","number"],["kcal","Energy (kcal)","number"],["mg","Caffeine (mg)","number"],["sugar","Sugar (g)","number"],["note","Notes","text"]].map(([k,label,type])=><label key={k}>{label}<input type={type} step={type==="number"?"any":undefined} value={draft[k]} onChange={e=>setDraft(d=>({...d,[k]:e.target.value}))}/></label>)}<button type="button" onClick={saveDrink}>Save drink</button></div>}{error&&<small role="alert">{error}</small>}{notice&&<small role="status">{notice}</small>}<button type="button" onClick={()=>{if(window.confirm("Delete this food or drink entry?")){saveQuickLogs(removeFoodLog(readQuickLogs(),row.id,day));onClose()}}}>Delete entry</button></section></div>,document.body);
}
export default function DailyFoodOverview({day,palette:p,foodDiaryEntries=[],initialPage="diary",onClose,otherLogs}){
 const library=useFoodLibrary(),[logs,setLogs]=useState(readQuickLogs),[crono,setCrono]=useState(readCronometer),[adding,setAdding]=useState(null),[combining,setCombining]=useState(false),[addMenu,setAddMenu]=useState(false),[foodSettings,setFoodSettings]=useState(false),[page,setPage]=useState(initialPage),[trackerManage,setTrackerManage]=useState(false),[expanded,setExpanded]=useState({}),[dragTarget,setDragTarget]=useState(null),drag=useRef(null),[editing,setEditing]=useState(null),[collectionId,setCollectionId]=useState(""),[notice,setNotice]=useState(""),[referenceOverrides,setReferenceOverrides]=useState(readReferenceOverrides),scrollBody=useRef(null);
 useEffect(()=>{if(scrollBody.current)scrollBody.current.scrollTop=0},[page,foodSettings]);
 useEffect(()=>{const refresh=()=>setLogs(readQuickLogs()),refreshCrono=()=>setCrono(readCronometer()),storage=e=>{if(!e.key||e.key===CRONO_KEY)refreshCrono();refresh()};window.addEventListener(QUICK_LOG_EVENT,refresh);window.addEventListener(CRONO_EVENT,refreshCrono);window.addEventListener("storage",storage);window.addEventListener("focus",refresh);return()=>{window.removeEventListener(QUICK_LOG_EVENT,refresh);window.removeEventListener(CRONO_EVENT,refreshCrono);window.removeEventListener("storage",storage);window.removeEventListener("focus",refresh)}},[]);
 const foodLogs=logs.filter(r=>FOOD_KINDS.includes(r.kind)),rows=foodLogs.filter(r=>r.day===day).sort(compareConsumption);
 const legacy=dailyFoodEntries(day,foodDiaryEntries,[]).filter(r=>!rows.some(q=>String(q.id)===String(r.id)));
 const ordered=[...rows.map(row=>({row,legacy:false})),...legacy.map(row=>({row,legacy:true}))].sort((a,b)=>compareConsumption(a.row,b.row));
 const blocks=foodDiaryBlocks(ordered);
 const active=library.collections.find(c=>c.id===collectionId),daily=groupTotals(foodLogs,day,day),progress=active?groupTotals(foodLogs,collectionStart(day,active.period),day):daily;
 const prefs=nutritionPreferences(library.nutritionPreferences),nutrients=dashboardNutrition(foodLogs,day,prefs.estimates),imported=dailyNutrition(crono)[day];
 const referenceProfile=resolveNutritionProfile(referenceOverrides,readBodyProfile(localStorage),readBody(localStorage),day);
 const updateReference=raw=>{const next=normalizeNutritionProfile(raw);setReferenceOverrides(raw);try{localStorage.setItem(TARGET_PROFILE_KEY,JSON.stringify(next))}catch{setNotice("Reference settings could not be saved")}};
 const dailyValues=previousDays(day).map(date=>dashboardNutrition(foodLogs,date,prefs.estimates)),weeklyNutrients=averageNutrientDays(dailyValues,RECIPE_FIELDS);
 const theme={...designVariables(p),"--cal-grid":p.grid,"--cal-surface":p.frame,"--cal-muted":p.muted,"--cal-accent":p.accent,"--cal-bg":p.surface,"--cal-page-bg":p.surface,"--fd-bg":p.surface,"--fd-ink":p.text,"--fd-grid":p.grid,"--fd-muted":p.muted,"--fd-accent":p.accent,"--fd-on-accent":onColour(p.accent)};
 const categorize=(row,category)=>{saveQuickLogs(readQuickLogs().map(r=>r.id===row.id&&r.day===day?{...r,mealCategory:category,kind:category==="snack"?"snack":"meal",diaryPosition:undefined}:r));setExpanded(v=>({...v,[category]:true}));setNotice("Meal category updated")};
 const openAdd=category=>{setAddMenu(false);setExpanded(v=>({...v,[category]:true}));setAdding(category)};
 const move=(block,beforeId)=>{const latest=readQuickLogs();saveQuickLogs(moveFoodDiaryBlock(latest,day,block.items[0].row.id,blocks,beforeId));setNotice("Diary order updated; time unchanged")};
 const moveBy=(block,delta)=>{const index=blocks.findIndex(b=>b.id===block.id),before=delta<0?blocks[index-1]?.id:blocks[index+2]?.id??null;if(index+delta>=0&&index+delta<blocks.length)move(block,before)};
 const startDrag=(e,block)=>{if(e.button!==0)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);drag.current={block,pointer:e.pointerId,x:e.clientX,y:e.clientY,target:null}};
 const moveDrag=e=>{const d=drag.current;if(!d||d.pointer!==e.pointerId||Math.hypot(e.clientX-d.x,e.clientY-d.y)<7)return;const target=document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-food-diary-block]");const id=target?.dataset.foodDiaryBlock;if(id&&id!==d.block.id){d.target=id;setDragTarget(id)}else{d.target=null;setDragTarget(null)}};
 const cancelDrag=()=>{drag.current=null;setDragTarget(null)};
 const endDrag=e=>{const d=drag.current;if(!d||d.pointer!==e.pointerId)return;cancelDrag();if(d.target)move(d.block,d.target==="end"?null:d.target)};
 const renderMealEditor=row=>{const batch=library.batches.find(b=>b.id===row.batchId);return row.batchId?(batch?<BatchConsumptionEditor key={row.id} row={row} batch={batch} onClose={()=>setEditing(null)} onSaved={setNotice}/>:<small>Batch details unavailable on this device; sync before changing portions.</small>):<MealContributionEditor key={row.id} row={row} library={library} palette={p} onClose={()=>setEditing(null)} onSaved={setNotice}/>};
 const renderRow=({row,legacy:isLegacy})=>isLegacy?<div className="ft-food-day-row" key={"diary:"+row.id}><FoodIcon id={row.iconId||"meal"} palette={p} width={34}/><span className="ft-food-day-name"><b>{row.description}</b><small>Original food diary</small><details><summary>Details</summary><small>{row.time?"Consumed at "+row.time:"Consumption time not confirmed"}</small></details></span></div>:<React.Fragment key={row.id}><button type="button" className="ft-food-day-row" aria-expanded={editing===row.id} onClick={()=>setEditing(v=>v===row.id?null:row.id)}><FoodIcon id={row.iconId||(["drink","alcohol","caffeine"].includes(row.kind)?"beverages":"meal")} drinkKey={row.drinkKey} drinkSize={row.drinkSize} palette={p} width={34}/><span className="ft-food-day-name"><b>{row.type||row.note||row.kind}</b>{row.type&&row.note&&<small>{row.note}</small>}{Number.isFinite(row.ml)&&<small>{row.ml} ml</small>}{row.foodPhoto&&<small>Photo attached</small>}{["meal","snack"].includes(row.kind)&&!Object.hasOwn(row,"portions")&&!row.ingredients?.length&&<small>Portions not set</small>}</span><PortionChips values={logPortions(row)} palette={p} visible={library.visible}/><ChevronDown size={16}/></button>{editing===row.id&&<>{["meal","snack"].includes(row.kind)&&<FoodPhotoAttachment photo={row.foodPhoto} onCommit={photo=>{saveQuickLogs(attachFoodPhoto(readQuickLogs(),row.id,row.day,photo));setNotice("Food photo saved");}}/>}{["meal","snack"].includes(row.kind)&&<label className="ft-food-edit-row"><span>Meal category</span><select aria-label="Meal category" value={mealCategory(row)} onChange={e=>categorize(row,e.target.value)}>{[["breakfast","Breakfast"],["lunch","Lunch"],["dinner","Dinner"],["snack","Snack"],["uncategorized","Uncategorized"]].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}{["meal","snack"].includes(row.kind)?renderMealEditor(row):<><ConsumptionTimeEditor key={"time:"+row.id} row={row} onSaved={setNotice}/><small>Drink quantities are shown above. Delete the entry in the timeline details.</small></>}</>}</React.Fragment>;
 const renderMealBlock=block=>{
  const hasItems=block.items.length>0,open=hasItems&&expanded[block.category]!==false;
  const times=block.items.map(x=>x.row.time).filter(t=>typeof t==="string"&&/^\d{2}:\d{2}$/.test(t)).sort();
  const time=times.length&&times.length===block.items.length?(times[0]===times.at(-1)?times[0]:times[0]+"–"+times.at(-1)):"";
  const local=block.items.filter(x=>!x.legacy).map(x=>x.row);
  const totals=groupTotals(local,day,day),nutrition=dashboardNutrition(local,day,prefs.estimates);
  const ids=[...new Set(["kcal",...prefs.pins.filter(id=>id!=="macro"),"protein","fiber"])].filter(id=>nutrition[id]?.value!=null).slice(0,3);
  return <div className={"ft-main-meal"+(open?" is-open":"")}>
   <button type="button" className="ft-main-meal-heading" aria-label={hasItems?(open?"Add to ":"Expand ")+block.label:"Add "+block.label} onClick={()=>{if(!hasItems||open)openAdd(block.category);else setExpanded(v=>({...v,[block.category]:true}))}}>
    <span className="ft-main-meal-arrow">{open?<Plus size={18}/>:<ChevronDown size={20}/>}</span><strong>{block.label}</strong>{hasItems&&time&&<small>{time}</small>}
   </button>
   {open&&<><div className="ft-main-meal-body"><div className="ft-main-meal-items">{block.items.map(item=>{
    const {row,legacy}=item;if(legacy)return renderRow(item);
    const components=row.components?.length?row.components:[{iconId:row.iconId||"meal",name:row.note||row.type||"Meal"}];
    return <React.Fragment key={row.id}><button type="button" className="ft-main-meal-entry" aria-label={"Edit "+(row.note||row.type||"meal")} aria-expanded={editing===row.id} onClick={()=>setEditing(v=>v===row.id?null:row.id)}>{components.map((c,i)=><span key={i}><FoodIcon id={c.iconId||row.iconId||"meal"} palette={p} width={21}/><span>{c.name}</span></span>)}</button></React.Fragment>
   })}</div>{ids.length>0&&<div className="ft-main-meal-nutrients">{ids.map(id=>{const n=nutrition[id];return <span key={id} className={id==="kcal"?"ft-meal-energy":""} title={n.label+(n.partial||n.estimated?" · incomplete or estimated":"")}><small>{id==="kcal"?"Energy":n.label}</small><b><NutrientValue value={n.value} id={id} unit={n.unit} rounding={prefs.rounding} estimated={!!n.estimated} partial={n.partial||local.length!==block.items.length}/></b></span>})}</div>}</div>
   <div className="ft-main-meal-footer"><button type="button" className="ft-main-meal-collapse" aria-label={"Collapse "+block.label} onClick={()=>setExpanded(v=>({...v,[block.category]:false}))}><ChevronUp size={20}/></button><PortionChips values={totals} palette={p} visible={library.visible}/></div>
   {local.filter(row=>editing===row.id).map(row=><div key={"edit:"+row.id}><label className="ft-food-edit-row"><span>Meal category</span><select aria-label="Meal category" value={mealCategory(row)} onChange={e=>categorize(row,e.target.value)}>{[["breakfast","Breakfast"],["lunch","Lunch"],["dinner","Dinner"],["snack","Snack"],["uncategorized","Uncategorized"]].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>{renderMealEditor(row)}</div>)}</>}
  </div>
 };
 const updatePrefs=nutritionPreferences=>changeFoodLibrary(d=>({...d,nutritionPreferences}));
 return <section className={"ft-food-drink ft-food-day"+(onClose?" ft-food-bounded":"")} style={theme} aria-label="Daily food overview">
 <header className="ft-food-fixed-header">
  <div className="ft-food-page-header"><strong>Food</strong><div className="ft-food-header-actions"><button type="button" aria-label="Food settings" aria-pressed={foodSettings} onClick={()=>setFoodSettings(v=>!v)}><Settings2 size={21}/></button>{onClose&&<button type="button" className="ft-food-close-toggle" aria-label="Close food log" title="Close food log" onClick={onClose}><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path opacity=".65" d="M12 7c-7-5-12 2-7 10 3 5 5 3 7 3s4 2 7-3c5-8 0-15-7-10ZM12 7c0-3 3-5 6-5"/><path strokeWidth="2.2" d="m9 10 6 6m0-6-6 6"/></svg></button>}</div></div>
  <nav className="ft-cal-tabs ft-food-local-nav" aria-label="Food pages">{[["diary","Diary",FoodDiaryGlyph],["nutrition","Nutrition",FoodNutritionGlyph],["trackers","Trackers",FoodTrackerGlyph],["library","Library",FoodLibraryGlyph]].map(([id,label,Icon])=><button type="button" key={id} aria-current={!foodSettings&&page===id?"page":undefined} onClick={()=>{setFoodSettings(false);setPage(id);setTrackerManage(false);setEditing(null);setAddMenu(false);setCombining(false)}}><Icon size={21}/><span>{label}</span></button>)}</nav>
 </header>
 <div className="ft-food-page-scroll" ref={scrollBody}>
 {foodSettings?<NutritionSettings referenceProfile={referenceProfile} referenceOverrides={referenceOverrides} onReferenceProfile={updateReference} preferences={prefs} palette={p} onClose={()=>setFoodSettings(false)} onPreferences={updatePrefs}/>:<>
  {(page==="diary"||page==="nutrition")&&<NutritionDashboard mode={page==="diary"?"pins":"full"} onOpenNutrition={()=>setPage("nutrition")} onPreferences={updatePrefs} referenceProfile={referenceProfile} weeklyNutrients={weeklyNutrients} dailyValues={dailyValues} nutrients={nutrients} preferences={prefs} palette={p} onSettings={()=>setFoodSettings(true)}/>}
  {page==="diary"&&<>
  <div className="ft-food-day-heading ft-food-diary-toolbar" aria-label="Food diary"><strong>Diary</strong>{rows.filter(canCombineFood).length>=2&&<button type="button" aria-expanded={combining} onClick={()=>{setCombining(v=>!v);setEditing(null);setAddMenu(false)}}>Combine foods</button>}<button type="button" aria-label="Add food or drink" aria-expanded={addMenu} onClick={()=>setAddMenu(v=>!v)}><Plus size={24}/></button></div>
  {addMenu&&<div className="ft-food-diary-add-menu">{[["breakfast","Breakfast"],["lunch","Lunch"],["dinner","Dinner"],["snack","Snack"],["drink","Drink"],["uncategorized","Other food"]].map(([id,label])=><button key={id} type="button" onClick={()=>openAdd(id)}>{mealAddContext(blocks,id).existing?"Add to "+label.toLowerCase():label}</button>)}</div>}
  {combining&&<FoodBatchComposer key={day} rows={rows} day={day} palette={p} onClose={()=>setCombining(false)} onSaved={setNotice}/>}
  <div className="ft-food-diary-blocks">
   {blocks.map((block,index)=><section key={block.id} data-food-diary-block={block.id} className={"ft-food-diary-block"+(dragTarget===block.id?" ft-food-diary-drop":"")}>
    {block.movable||block.category==="snack"||block.category==="drink"?<div className="ft-food-diary-movable">
      {block.movable&&<button type="button" className="ft-food-diary-grip" aria-label={"Reorder "+(block.items[0].row.type||block.items[0].row.note||block.category)} title="Drag to change diary order" onPointerDown={e=>startDrag(e,block)} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={cancelDrag} onKeyDown={e=>{if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();moveBy(block,e.key==="ArrowUp"?-1:1)}}}><GripVertical size={20}/></button>}
      <div style={{flex:1,minWidth:0}}>{block.items.map(renderRow)}</div>
      {block.movable&&editing===block.items[0].row.id&&<div className="ft-food-diary-order"><button type="button" aria-label="Move earlier in diary" disabled={index===0} onClick={()=>moveBy(block,-1)}><ChevronUp size={16}/></button><button type="button" aria-label="Move later in diary" disabled={index===blocks.length-1} onClick={()=>moveBy(block,1)}><ChevronDown size={16}/></button></div>}
    </div>:renderMealBlock(block)}
   </section>)}
   <div data-food-diary-block="end" className={"ft-food-diary-end"+(dragTarget==="end"?" ft-food-diary-drop":"")} aria-hidden="true"/>
   <div className="ft-food-diary-additions">{[["snack","Snacks"],["drink","Drinks"]].map(([id,label])=><button type="button" key={id} onClick={()=>openAdd(id)}><Plus size={18}/>{label}</button>)}</div>
  </div>
  {adding&&createPortal(<div className="ft-task-overlay" style={{...designVariables(p),...theme,"--task-bg":p.frame,"--task-surface":p.surface,"--task-grid":p.grid,"--task-text":p.text,"--task-muted":p.muted,zIndex:1200}} onClick={e=>{if(e.target===e.currentTarget)setAdding(null)}}><section className="ft-task-dialog ft-design-dialog ft-food-selection-dialog" role="dialog" aria-label="Food selection"><QuickFoodDrink key={day+":"+adding} day={day} palette={p} initialOpen initialMode={adding==="drink"?"drink":"food"} mealCategory={adding} existingMeal={mealAddContext(blocks,adding).existing} initialTime={mealAddContext(blocks,adding).time} onClose={()=>setAdding(null)}/></section></div>,document.body)}


  </>}
  {notice&&<small role="status">{notice}</small>}
  {page==="trackers"&&<><section className="ft-food-day-section ft-food-disclosure" aria-label="Food-group tracking"><div className="ft-food-day-heading"><strong>Food-group tracking</strong><button type="button" onClick={()=>setTrackerManage(v=>!v)}>{trackerManage?"Done":"Manage"}</button></div><div className="ft-food-day-heading"><strong>Portions</strong><select aria-label="Tracking collection" value={collectionId} onChange={e=>setCollectionId(e.target.value)}><option value="">All visible groups</option>{library.collections.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
  {GROUPS.filter(([id])=>active?Object.hasOwn(active.targets,id):library.visible.includes(id)).map(([id,label])=>{const n=progress[id]||0,target=active?.targets[id];return <div key={id} className="ft-food-group-total"><FoodIcon id={id} palette={p} width={28}/><span>{label}</span>{target>0&&<span className="ft-food-progress"><span style={{width:Math.min(100,n/target*100)+"%"}}/></span>}<b>{fmt(n)}{target>0?" / "+target:""}</b></div>})}
  <small>{active?.period==="week"?"Week to selected day. ":""}Known portions from local logs. Unclassified meals are not counted automatically.</small></section>{trackerManage&&<FoodLibraryPanel day={day} palette={p} initialTab="collections" scope="trackers"/>}</>}
  {page==="library"&&<FoodLibraryPanel day={day} palette={p} scope="library"/>}
  {page==="nutrition"&&(imported||legacy.some(r=>r.totals))&&<details className="ft-food-day-section"><summary>Imported nutrition history</summary><small>Original diary and Cronometer totals are kept separate to avoid double counting.</small>
  {legacy.some(r=>r.totals)&&<details><summary>Original diary nutrients</summary>{NUTRIENT_FIELDS.map(([id,label,unit])=>{const key=id==="kcal"?"calories":id,values=legacy.map(r=>r.totals?.[key]).filter(Number.isFinite);return values.length?<div key={id}>{label}: {fmt(values.reduce((a,b)=>a+b,0))} {unit}</div>:null})}</details>}
  {imported&&<details><summary>Cronometer · {imported.source}</summary>{Object.entries(imported.nutrients).map(([k,v])=><div key={k} className="ft-food-group-total"><span>{k}</span><b>{fmt(v)}</b></div>)}</details>}
  </details>}
 {page==="diary"&&otherLogs}
 </>}
 </div>
 </section>
}
