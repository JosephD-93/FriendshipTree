import {Capacitor} from "@capacitor/core";
import {Preferences} from "@capacitor/preferences";
import {gestureHaptic} from "./haptics.js";
import React,{useEffect,useRef,useState} from "react";
import {Apple,Undo2,Settings2} from "lucide-react";
import {AddLogIcon,LogInfo} from "./LogControls.jsx";
import DrinkIcon from "./DrinkIcon.jsx";
import MealComposer from "./MealComposer.jsx";
import FoodIcon from "./FoodIcon.jsx";
import {mealSnapshot} from "./foodLibrary.js";
import {DRINKS,SIZES,DRINK_PRESETS_KEY,DRINK_PRESETS_EVENT,readDrinkPresets,saveDrinkPreset,localDay,localTime,makeDrinkLog,makeFoodLog} from "./drinkPresets.js";
import {readQuickLogs,saveQuickLogs,mergeLogs,available,configureDrinkWidget} from "./quickLog.js";
import {readCronometer,foodLibrary} from "./cronometerHistory.js";
import "./QuickFoodDrink.css";
import FoodLibraryPanel,{useFoodLibrary,toggleDrinkFavourite,FavouriteStar,HoldPreset,changeFoodLibrary} from "./FoodLibraryPanel.jsx";
function PresetButton({kind,size,label,preset,palette,onLog,onEdit,disabled,favourite,onFavourite,settings}){
 const timer=useRef(null),held=useRef(false),origin=useRef(null);
 const clear=()=>{clearTimeout(timer.current);timer.current=null};
 useEffect(()=>clear,[]);
 return <button className="ft-drink-preset" type="button" disabled={disabled} aria-label={label+" "+SIZES[size]+", "+preset.ml+" ml"} style={{position:"relative"}} title={settings?"Tap or hold to customise":"Tap to log; hold to favourite"} onPointerDown={e=>{if(e.button!==0)return;held.current=false;origin.current=[e.clientX,e.clientY];clear();timer.current=setTimeout(()=>{held.current=true;gestureHaptic("activate");settings?onEdit():onFavourite()},500)}} onPointerMove={e=>{if(origin.current&&Math.hypot(e.clientX-origin.current[0],e.clientY-origin.current[1])>12)clear()}} onPointerUp={clear} onPointerLeave={clear} onPointerCancel={()=>{clear();held.current=false}} onContextMenu={e=>e.preventDefault()} onClick={()=>{if(!held.current)onLog();held.current=false}}><DrinkIcon kind={kind} size={size} palette={palette} width={50}/>{favourite&&<FavouriteStar/>}<small>{preset.ml} ml</small></button>;
}
export default function QuickFoodDrink({day,palette:p,initialOpen=false,initialTime="",initialMode}){
 const target=day||localDay(new Date()),[open,setOpen]=useState(initialOpen),[mode,setMode]=useState(()=>initialMode||(initialTime?"food":"drink")),[presets,setPresets]=useState(readDrinkPresets),[edit,setEdit]=useState(null),[status,setStatus]=useState(""),[error,setError]=useState(""),[last,setLast]=useState(null),[food,setFood]=useState(""),[foodKind,setFoodKind]=useState("meal"),[savedScale,setSavedScale]=useState("1"),[foodTime,setFoodTime]=useState(()=>initialTime||localTime(new Date())),[search,setSearch]=useState(""),[settings,setSettings]=useState(false),[libraryTab,setLibraryTab]=useState("meals");
 const libraryData=useFoodLibrary();
 const [saving,setSaving]=useState(false),saveLock=useRef(false);
 useEffect(()=>{const refresh=()=>setPresets(readDrinkPresets());const onStorage=e=>{if(!e.key||e.key===DRINK_PRESETS_KEY)refresh()};window.addEventListener(DRINK_PRESETS_EVENT,refresh);window.addEventListener("storage",onStorage);return()=>{window.removeEventListener(DRINK_PRESETS_EVENT,refresh);window.removeEventListener("storage",onStorage)}},[]);
 const theme={ "--fd-bg":p.surface,"--fd-ink":p.text,"--fd-grid":p.grid,"--fd-muted":p.muted,"--fd-accent":p.accent };
 const sync=next=>{if(available())configureDrinkWidget(next,p).catch(()=>{})};
 useEffect(()=>{sync(presets)},[presets,p.habitIconMode,p.text,p.accent,p.routine,p.social,p.work,p.health]);
 const store=row=>{saveQuickLogs(mergeLogs(readQuickLogs(),[row]));setLast(row);setStatus((row.type||row.note)+" logged at "+row.time+(row.ml?" · "+row.ml+" ml":""));setError("")};
 const startEdit=(key,size,asPreset=false)=>{setEdit({key,size,asPreset,draft:{...presets[key][size]},time:foodTime});setError("")};
 const log=(key,size,draft=presets[key][size],time=foodTime)=>{try{store(makeDrinkLog({key,size,day:target,time,draft,id:crypto.randomUUID()}));setEdit(null)}catch(e){setError(e.message)}};
 const savePreset=async()=>{if(saveLock.current)return;saveLock.current=true;setSaving(true);try{const native=Capacitor.isNativePlatform(),result=await saveDrinkPreset(localStorage,native?Preferences:null,edit.key,edit.size,edit.draft);setPresets(result.presets);setEdit(null);setStatus("Preset saved on this device");setError(native&&!result.protected?"Saved locally, but the protected copy could not be written. Reopen the app to retry.":"")}catch(e){setError(e.message)}finally{saveLock.current=false;setSaving(false)}};
 const logSavedMeal=preset=>{try{const row=makeFoodLog({kind:preset.kind==="snack"?"snack":"meal",description:preset.name,day:target,time:foodTime,id:crypto.randomUUID()});store({...row,...mealSnapshot(preset,libraryData.ingredients,savedScale)})}catch(e){setError(e.message)}};
 const saveFood=meal=>{try{const row=makeFoodLog({kind:foodKind,description:meal.description,day:target,time:foodTime,id:crypto.randomUUID()});store({...row,iconId:meal.iconId,components:meal.components});setFood("");return true}catch(e){setError(e.message);return false}};
 const undo=()=>{try{saveQuickLogs(readQuickLogs().filter(r=>r.id!==last.id));setLast(null);setStatus("Entry removed");setError("")}catch(e){setError(e.message)}};
 const future=target>localDay(new Date());
 const library=mode==="food"?foodLibrary(readCronometer()).filter(f=>search.trim()&&(f.name+" "+f.nickname).toLowerCase().includes(search.toLowerCase())).slice(0,8):[];
 return <section className="ft-food-drink" style={theme}>
 {!initialOpen&&<button type="button" className="ft-add-log-action" aria-expanded={open} onClick={()=>{if(!open&&!initialTime)setFoodTime(localTime(new Date()));setOpen(v=>!v)}}><AddLogIcon icon={Apple}/><span>Add food or drink</span></button>}
 {open&&<>
 <div className="ft-fd-tabs"><button type="button" aria-pressed={mode==="drink"} onClick={()=>{setMode("drink");setEdit(null)}}>Drink</button><button type="button" aria-pressed={mode==="food"} onClick={()=>{setMode("food");setEdit(null);setSettings(false)}}>Food</button><button type="button" aria-pressed={mode==="library"} onClick={()=>{setLibraryTab("meals");setMode("library");setEdit(null);setSettings(false)}}>Library</button></div>
 {future&&<small role="alert">Choose today or a previous date to log consumption.</small>}
 {!settings&&<div className="ft-fd-consumption-time"><label htmlFor="ft-food-consumed-at">Consumed at</label><input id="ft-food-consumed-at" aria-label="Consumption time" type="time" value={foodTime} onChange={e=>{setFoodTime(e.target.value);setEdit(prev=>prev&&!prev.asPreset?{...prev,time:e.target.value}:prev)}}/><button type="button" onClick={()=>{const t=localTime(new Date());setFoodTime(t);setEdit(prev=>prev&&!prev.asPreset?{...prev,time:t}:prev)}}>Now</button></div>}
 {mode==="drink"?<>
 <div className="ft-fd-grid"><span/><small>Small</small><small>Medium</small><small>Large</small>{DRINKS.map(([key,label])=><React.Fragment key={key}><span>{label==="Soft drink"?"Fizzy":label}</span>{SIZES.map((s,i)=><PresetButton key={i} kind={key} size={i} label={label} preset={presets[key][i]} palette={p} disabled={(future||!foodTime)&&!settings} favourite={libraryData.drinkFavourites.includes(key+":"+i)} onFavourite={()=>toggleDrinkFavourite(key,i)} settings={settings} onLog={()=>settings?startEdit(key,i,true):log(key,i)} onEdit={()=>startEdit(key,i,settings)}/>)}</React.Fragment>)}</div>
 <div className="ft-fd-actions"><button type="button" aria-pressed={settings} onClick={()=>{setSettings(v=>!v);setEdit(null)}}><Settings2 size={15}/> {settings?"Done editing presets":"Edit presets"}</button><button type="button" onClick={()=>{setSettings(false);startEdit("water",1)}}>Custom amount</button></div>
 <LogInfo label="How to use drink presets">{settings?"Tap any icon to edit its default.":"Tap to log · hold to favourite. Use Edit presets to customise."}</LogInfo>
 {edit&&<div className="ft-fd-editor"><label>Drink<select value={edit.key} onChange={e=>setEdit({...edit,key:e.target.value,draft:{...presets[e.target.value][edit.size]}})}>{DRINKS.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label><label>Size<select value={edit.size} onChange={e=>{const size=Number(e.target.value);setEdit({...edit,size,draft:{...presets[edit.key][size]}})}}>{SIZES.map((s,i)=><option key={s} value={i}>{s}</option>)}</select></label>
 {[["ml","Volume (ml)"],["kcal","Calories (kcal)"],["mg","Caffeine (mg)"],["sugar","Sugar (g)"]].map(([k,label])=><label key={k}>{label}<input type="number" inputMode="decimal" min={k==="ml"?1:0} step="any" placeholder={k==="ml"?"Required":"Unknown"} value={edit.draft[k]??""} onChange={e=>setEdit({...edit,draft:{...edit.draft,[k]:e.target.value}})}/></label>)}
 <label>Milk, sugar or notes<input value={edit.draft.note||""} onChange={e=>setEdit({...edit,draft:{...edit.draft,note:e.target.value}})}/></label>{!edit.asPreset&&<label>Time<input type="time" value={edit.time} onChange={e=>{setFoodTime(e.target.value);setEdit({...edit,time:e.target.value})}}/></label>}
 <div className="ft-fd-actions"><button type="button" onClick={()=>setEdit(null)}>Cancel</button><button type="button" disabled={saving||(future&&!edit.asPreset)} onClick={()=>edit.asPreset?savePreset():log(edit.key,edit.size,edit.draft,edit.time)}>{edit.asPreset?"Save preset":"Log drink"}</button></div></div>}
 </>:mode==="library"?<FoodLibraryPanel initialTab={libraryTab} day={target} palette={p} initialTime={foodTime} consumptionTime={foodTime} onConsumptionTime={setFoodTime}/>:<div className="ft-fd-editor">{libraryData.presets.length>0&&<details open><summary>Saved meals and snacks</summary><label>Servings eaten<input type="number" min=".01" step="any" value={savedScale} onChange={e=>setSavedScale(e.target.value)}/></label><div className="ft-fd-choice-grid">{libraryData.presets.map(m=><HoldPreset key={m.id} className="ft-fd-choice" disabled={future||!foodTime||!(Number(savedScale)>0)} onClick={()=>logSavedMeal(m)} onHold={()=>changeFoodLibrary(d=>({...d,presets:d.presets.map(v=>v.id===m.id?{...v,favourite:!v.favourite}:v)}))} title="Tap to log, hold to favourite" aria-label={m.name}><FoodIcon id={m.icon} palette={p} width={42}/>{m.favourite&&<FavouriteStar/>}<small>{m.name}</small></HoldPreset>)}</div></details>}<label>Food or snack<select value={foodKind} onChange={e=>setFoodKind(e.target.value)}><option value="meal">Meal</option><option value="snack">Snack</option></select></label><label>Search previous Cronometer foods<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find a food"/></label>{library.map(f=><button type="button" key={f.key} onClick={()=>{setFood(f.nickname||f.name);setSearch("")}}>{f.nickname||f.name}</button>)}<button type="button" onClick={()=>{setLibraryTab("recipes");setMode("library")}}>Create or find a recipe</button><MealComposer palette={p} kind={foodKind} name={food} onName={setFood} onSave={saveFood} disabled={future||!foodTime}/><LogInfo label="About quick food entries">Named dishes and sides form one log. Use Library → Recipes to calculate nutrients from ingredients and reuse them. Imported Cronometer nutrition remains separate.</LogInfo></div>}
 {status&&<div className="ft-fd-status" role="status"><small>{status}</small>{last&&<button type="button" onClick={undo}><Undo2 size={14}/> Undo</button>}</div>}
 {error&&<small role="alert">{error}</small>}
 </>}
 </section>;
}
