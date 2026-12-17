import React,{useState,useRef} from "react";
import {Plus,Search,X,Check,Link2,ScanBarcode,Calculator} from "lucide-react";
import FoodIcon from "./FoodIcon.jsx";
import {MEALS,GROUPS,normalisePortions} from "./foodLibrary.js";
import {RECIPE_FIELDS,calculateRecipe,parseIngredientLine,makeRecipePreset} from "./recipeNutrition.js";
import {searchUSDA,fetchUSDA,findBarcode,importRecipeURL,readUSDAKey,saveUSDAKey} from "./nutritionSources.js";
const blank=()=>({id:crypto.randomUUID(),name:"",original:"",amount:"",unit:"g",profile:null});
const withIds=rows=>rows.map(r=>({...r,id:crypto.randomUUID()}));
const show=n=>Number(Number(n).toFixed(3));
const macronutrients=new Set(["kcal","protein","carbs","fat","fiber","sugar"]);
export default function RecipeBuilder({library,palette:p,onSave,onCache,onLog,day,logTime}){
 const [name,setName]=useState(""),[icon,setIcon]=useState("meal"),[kind,setKind]=useState("meal"),[servings,setServings]=useState("1"),[rows,setRows]=useState(()=>[blank()]),[portions,setPortions]=useState({}),[sourceUrl,setSourceUrl]=useState(""),[url,setUrl]=useState(""),[paste,setPaste]=useState(""),[yieldText,setYieldText]=useState(""),[presetId,setPresetId]=useState(null),[selected,setSelected]=useState(null),[query,setQuery]=useState(""),[barcode,setBarcode]=useState(""),[results,setResults]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[apiKey,setApiKey]=useState(readUSDAKey),[servingScale,setServingScale]=useState("1"),[foodGroupOpen,setFoodGroupOpen]=useState(false);
 const lock=useRef(false);
 const run=async fn=>{if(lock.current)return;lock.current=true;setBusy(true);setError("");try{await fn()}catch(e){setError(e?.message||"Could not complete lookup")}finally{lock.current=false;setBusy(false)}};
 const change=(id,patch)=>setRows(old=>old.map(r=>r.id===id?{...r,...patch}:r));
 const selectRow=r=>{setSelected(r.id);setQuery(r.name);setBarcode("");setResults([]);setError("")};
 const selectedRow=rows.find(r=>r.id===selected);
 const cache=Object.values(library.nutritionProfiles||{}).filter(v=>!query.trim()||(v.name+" "+v.detail).toLowerCase().includes(query.toLowerCase())).slice(0,12);
 const apply=(profile,id=selected)=>{if(!id)return;change(id,{profile});onCache(profile);setResults([]);setNotice("Matched "+profile.name)};
 const matchUSDA=profile=>run(async()=>apply(await fetchUSDA(profile.sourceId,apiKey),selected));
 const pasteRows=()=>{const lines=paste.split(/\r?\n/).map(s=>s.replace(/^\s*[-•]\s*/,"").trim()).filter(Boolean);if(!lines.length){setError("Paste one ingredient per line");return}setRows(withIds(lines.slice(0,100).map(parseIngredientLine)));setSelected(null);setError("");setNotice("Confirm ingredient amounts and matches")};
 const loadLink=()=>run(async()=>{const recipe=await importRecipeURL(url);setRows(withIds(recipe.rows));setName(recipe.name);setSourceUrl(recipe.sourceUrl);setYieldText(recipe.yieldText);setServings("");setSelected(null);setNotice("Recipe imported. Confirm its yield, ingredients and weights.")});
 const reset=()=>{setName("");setIcon("meal");setKind("meal");setServings("1");setRows([blank()]);setPortions({});setSourceUrl("");setYieldText("");setPresetId(null);setSelected(null);setResults([]);setError("");setNotice("")};
 const loadSaved=m=>{setName(m.name);setIcon(m.icon);setKind(m.kind||"meal");setServings(String(m.recipe.servings));setRows(withIds(m.recipe.rows));setPortions(m.portions||{});setSourceUrl(m.recipe.sourceUrl||"");setYieldText("");setPresetId(m.id);setSelected(null);setResults([]);setNotice("Editing saved recipe");setError("")};
 let calculation=null;try{calculation=calculateRecipe(rows,servings)}catch{}
 const save=(log=false)=>{try{
  const preset=makeRecipePreset({id:presetId||crypto.randomUUID(),name,icon,kind,rows,servings,portions:normalisePortions(portions),sourceUrl});
  if(log){if(!(Number(servingScale)>0))throw Error("Choose how many servings you ate");onLog(preset,Number(servingScale));setNotice(preset.name+" logged at "+logTime)}
  else{onSave(preset);setPresetId(preset.id);setNotice("Recipe saved for next time")}
  setError("");
 }catch(e){setError(e.message)}};
 return <section className="ft-fd-editor ft-recipe-builder" aria-label="Recipe builder">
 <div className="ft-food-day-heading"><strong>Recipes</strong><button type="button" aria-label="New recipe" disabled={busy} onClick={reset}><Plus size={22}/></button></div>
 {library.presets.filter(m=>m.recipe).length>0&&<details><summary>Saved recipes</summary><div className="ft-fd-choice-grid">{library.presets.filter(m=>m.recipe).map(m=><button key={m.id} type="button" className="ft-fd-choice" disabled={busy} onClick={()=>loadSaved(m)}><FoodIcon id={m.icon} palette={p} width={42}/><small>{m.name}</small></button>)}</div></details>}
 <details><summary>Find or import a recipe</summary><label>Recipe website<input type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://…"/></label><button type="button" disabled={busy||!url.trim()} onClick={loadLink}><Link2 size={18}/> Import recipe link</button><small>Imports publicly accessible structured ingredient lists. Some sites require copying the ingredients instead.</small><label>Paste ingredients (one per line)<textarea rows={5} value={paste} onChange={e=>setPaste(e.target.value)} placeholder={"200 g wholemeal flour\n150 g tomatoes\n1 tsp oregano"}/></label><button type="button" disabled={busy||!paste.trim()} onClick={pasteRows}>Use ingredient list</button></details>
 <label>Recipe name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Homemade vegetable pizza"/></label>
 <div className="ft-meal-component"><FoodIcon id={icon} palette={p} width={42}/><label style={{flex:1}}>Meal icon<select value={icon} onChange={e=>setIcon(e.target.value)}>{MEALS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label></div>
 <label>Entry type<select value={kind} onChange={e=>setKind(e.target.value)}><option value="meal">Meal</option><option value="snack">Snack</option></select></label>
 <label>Total servings in recipe<input type="number" min=".01" step="any" value={servings} onChange={e=>setServings(e.target.value)} placeholder="Confirm recipe yield"/></label>{yieldText&&<small>Website yield: {yieldText}</small>}
 <strong>Ingredients</strong>
 {rows.map(r=><div key={r.id} className="ft-recipe-ingredient">
 <div className="ft-food-day-heading"><label style={{flex:1,minWidth:0}}>Ingredient<input value={r.name} onChange={e=>change(r.id,{name:e.target.value,profile:null})}/></label><button type="button" aria-label={"Remove "+r.name} disabled={busy} onClick={()=>{setRows(old=>old.filter(x=>x.id!==r.id));if(selected===r.id)setSelected(null)}}><X size={18}/></button></div>
 {r.original&&<small>{r.original}</small>}
 <div className="ft-recipe-amount"><label>Amount<input type="number" min=".001" step="any" inputMode="decimal" value={r.amount} onChange={e=>change(r.id,{amount:e.target.value})} placeholder="Confirm amount"/></label><label>Unit<select value={r.unit} onChange={e=>change(r.id,{unit:e.target.value})}><option value="g">g</option><option value="ml">ml</option></select></label></div>
 {r.profile?<><small>{r.profile.name} · {r.profile.source}</small>{r.profile.basis!==r.unit&&<small role="alert">Confirm matching weight/volume basis; no automatic density conversion.</small>}{r.profile.source==="Open Food Facts"&&<label>Label nutrition basis<select value={r.profile.basis||""} onChange={e=>{const profile={...r.profile,basis:e.target.value||null};change(r.id,{profile});onCache(profile)}}><option value="">Check the packaging</option><option value="g">Per 100 g</option><option value="ml">Per 100 ml</option></select></label>}<button type="button" disabled={busy} onClick={()=>selectRow(r)}><Check size={18}/> Change match</button></>:<button type="button" disabled={busy} onClick={()=>selectRow(r)}><Search size={18}/> Find nutrition data</button>}
 {selected===r.id&&<div className="ft-recipe-lookup">
 <label>Search ingredient<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="e.g. chickpeas, cooked"/></label>
 {cache.length>0&&<><small>Saved matches (available offline)</small>{cache.map(v=><button key={v.id} type="button" disabled={busy} onClick={()=>apply(v,r.id)}>{v.name}<small>{v.source}</small></button>)}</>}
 <button type="button" disabled={busy||!query.trim()} onClick={()=>run(async()=>{const matches=await searchUSDA(query,apiKey);setResults(matches);if(!matches.length)setNotice("No USDA matches; try a different name")})}><Search size={18}/> Search USDA</button>
 {results.map(v=><button key={v.id} type="button" disabled={busy} onClick={()=>matchUSDA(v)}>{v.name}<small>{v.detail}</small></button>)}
 <label>Product barcode<input inputMode="numeric" value={barcode} onChange={e=>setBarcode(e.target.value)} placeholder="Digits beneath barcode"/></label><button type="button" disabled={busy||!barcode.trim()} onClick={()=>run(async()=>apply(await findBarcode(barcode),r.id))}><ScanBarcode size={18}/> Open Food Facts</button>
 <button type="button" disabled={busy} onClick={()=>{setSelected(null);setResults([])}}>Done</button>
 </div>}
 </div>)}
 <button type="button" disabled={busy||rows.length>=100} onClick={()=>setRows(old=>[...old,blank()])}><Plus size={18}/> Add ingredient</button>
 <button type="button" onClick={()=>setFoodGroupOpen(v=>!v)}>Food-group portions per serving {foodGroupOpen?"−":"+"}</button>
 {foodGroupOpen&&<><small>Confirm the portions in your chosen dietary collection. Ingredient weight alone does not determine a food-group portion.</small>{GROUPS.filter(([id])=>library.visible.includes(id)||portions[id]>0).map(([id,label])=><label key={id} className="ft-food-edit-row"><FoodIcon id={id} palette={p} width={26}/><span>{label}</span><input type="number" min="0" step="any" value={portions[id]??""} placeholder="0" onChange={e=>setPortions(v=>({...v,[id]:e.target.value}))}/></label>)}</>}
 <section className="ft-food-day-section"><div className="ft-food-day-heading"><strong><Calculator size={16}/> Nutrition per serving</strong></div>
 {calculation?<><small>{calculation.ingredientCount-calculation.missing.length}/{calculation.ingredientCount} ingredients matched to compatible units</small><div className="ft-food-nutrient-grid">{RECIPE_FIELDS.filter(([id])=>macronutrients.has(id)).map(([id,label,unit])=><div key={id}><small>{label}</small><b>{Object.hasOwn(calculation.perServing,id)?show(calculation.perServing[id])+" "+unit:Object.hasOwn(calculation.partial,id)?"≥ "+show(calculation.partial[id])+" "+unit:"—"}</b><small>{calculation.coverage[id]||0}/{calculation.ingredientCount} ingredients</small></div>)}</div><details><summary>Vitamins, minerals &amp; other nutrients</summary>{RECIPE_FIELDS.filter(([id])=>!macronutrients.has(id)).map(([id,label,unit])=><div key={id} className="ft-food-group-total"><span>{label}</span><b>{Object.hasOwn(calculation.perServing,id)?show(calculation.perServing[id])+" "+unit:Object.hasOwn(calculation.partial,id)?"≥ "+show(calculation.partial[id])+" "+unit:"—"}</b><small>{calculation.coverage[id]||0}/{calculation.ingredientCount}</small></div>)}</details><small>Partial values are shown only here and are not counted as complete nutrient totals. Cooking losses and edible weight are not inferred.</small></>:<small>Confirm the serving count and every ingredient amount to calculate.</small>}
 </section>
 <button type="button" disabled={busy||!calculation||!name.trim()||rows.some(r=>!r.name.trim())} onClick={()=>save(false)}><Check size={18}/> Save recipe</button>
 <label>Servings eaten<input type="number" min=".01" step="any" value={servingScale} onChange={e=>setServingScale(e.target.value)}/></label><button type="button" disabled={busy||!calculation||!name.trim()||rows.some(r=>!r.name.trim())||!(Number(servingScale)>0)} onClick={()=>save(true)}>Log recipe</button>
 <details><summary>Nutrition database settings</summary><small>USDA FoodData Central uses a limited demo key by default. Get a free personal key at <a href="https://fdc.nal.usda.gov/api-key-signup/" target="_blank" rel="noreferrer">USDA</a>. Stored on this device only.</small><label>USDA API key<input type="password" autoComplete="off" value={apiKey} onChange={e=>setApiKey(e.target.value)}/></label><button type="button" disabled={busy} onClick={()=>run(async()=>{saveUSDAKey(apiKey);setNotice("Database key saved on this device")})}>Save key</button><small>Open Food Facts product data: ODbL, contributor supplied. Check packaging. UK CoFID: <a href="https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid" target="_blank" rel="noreferrer">dataset download</a>; not yet integrated into search.</small></details>
 {busy&&<small role="status">Looking up nutrition…</small>}{notice&&<small role="status">{notice}</small>}{error&&<small role="alert">{error}</small>}
 </section>
}
