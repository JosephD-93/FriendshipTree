import React,{useState,useEffect} from "react";
import {Check,Search} from "lucide-react";
import {importProductURL,findBarcode,searchPackagedFoods} from "./nutritionSources.js";
import {productProfileFromText} from "./productPageNutrition.js";
import {setPreferredFood,supplementProfile} from "./personalFoodModel.js";
import {LOCAL_NUTRITION_PROFILES} from "./nutritionSeed.js";
import {readOfflinePack} from "./offlineNutritionPack.js";
import {RECIPE_FIELDS} from "./recipeNutrition.js";
export default function UsualFoods({library,onChange}){
 const [query,setQuery]=useState(""),[url,setUrl]=useState(""),[text,setText]=useState(""),[name,setName]=useState(""),[barcode,setBarcode]=useState(""),[alias,setAlias]=useState(""),[profile,setProfile]=useState(null),[portion,setPortion]=useState(""),[portionName,setPortionName]=useState(""),[results,setResults]=useState([]),[offline,setOffline]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let live=true;readOfflinePack().then(x=>{if(live)setOffline(x)}).catch(()=>{});return()=>{live=false}},[]);
 const profiles={...Object.fromEntries(LOCAL_NUTRITION_PROFILES.map(p=>[p.id,p])),...offline,...library.nutritionProfiles};
 const local=query.trim().length>=2?Object.values(profiles).filter(p=>[p.name,p.detail,...(p.aliases||[]),...(p.preferredNames||[])].join(" ").toLowerCase().includes(query.trim().toLowerCase())).slice(0,12):[];
 const choose=p=>{setProfile(p);setAlias("");setPortion("");setPortionName("");setError("")};
 const run=async fn=>{if(busy)return;setBusy(true);setError("");try{await fn()}catch(e){setError(e.message||"Lookup unavailable")}finally{setBusy(false)}};
 const save=()=>{try{
  if(!profile?.basis)throw Error("Confirm per 100 g or per 100 ml from the package");
  if((portion||portionName)&&(!portionName.trim()||!Number.isFinite(Number(portion))||Number(portion)<=0||Number(portion)>10000))throw Error("Enter a valid personal portion name and amount");
  const p={...profile,portionChoices:[...(portion&&portionName?[{label:portionName.trim(),amount:Number(portion),unit:profile.basis}]:[]),...(profile.portionChoices||[]).filter(x=>x.label!==portionName.trim())]};
  onChange(d=>({...d,nutritionProfiles:alias.trim()?setPreferredFood(d.nutritionProfiles,p,alias):{...d.nutritionProfiles,[p.id]:p}}));setProfile(null);setError("");
 }catch(e){setError(e.message)}};
 const fallback=profile&&supplementProfile(profile,profiles);
 return <section className="ft-food-batch-panel" aria-label="My usual foods"><strong>My usual foods</strong><small>Save the product you actually buy and an everyday name for text logging.</small>
 {Object.values(library.nutritionProfiles).filter(p=>p.preferredNames?.length).map(p=><div key={p.id} className="ft-food-group-total"><button type="button" onClick={()=>choose(p)}>{p.name}</button><small>{p.preferredNames.join(", ")}</small><button type="button" onClick={()=>onChange(d=>({...d,nutritionProfiles:{...d.nutritionProfiles,[p.id]:{...d.nutritionProfiles[p.id],preferredNames:[]}}}))}>Remove alias</button></div>)}
 <label>Find product<input value={query} onChange={e=>{setQuery(e.target.value);setResults([])}} placeholder="Search food or brand"/></label><button type="button" disabled={busy||query.trim().length<3} onClick={()=>run(async()=>setResults(await searchPackagedFoods(query)))}><Search size={16}/> Search Open Food Facts</button>
 {[...new Map([...local,...results].map(p=>[p.id,p])).values()].map(p=><button type="button" key={p.id} className="ft-food-saved-row" onClick={()=>choose(p)}><span><b>{p.name}</b><small>{p.detail} · {p.source}</small></span></button>)}
 <details><summary>Import product by barcode or website</summary><label>Barcode<input value={barcode} onChange={e=>setBarcode(e.target.value)} inputMode="numeric"/></label><button type="button" disabled={busy||!/^[0-9]{8,14}$/.test(barcode)} onClick={()=>run(async()=>choose(await findBarcode(barcode)))}>Find barcode</button>
 <label>Exact product name<input value={name} onChange={e=>setName(e.target.value)}/></label><label>Product page (HTTPS)<input type="url" value={url} onChange={e=>setUrl(e.target.value)}/></label><button type="button" disabled={busy||!url.trim()} onClick={()=>run(async()=>choose(await importProductURL(url,name)))}>Import nutrition table</button>
 <label>Or paste nutrition table<textarea rows={5} value={text} onChange={e=>setText(e.target.value)} placeholder={"Per 100 g\nProtein 20 g\nFat 7.8 g\nCalcium 120 mg"}/></label><button type="button" disabled={!text.trim()||!name.trim()} onClick={()=>{try{choose(productProfileFromText({name,url,text,id:crypto.randomUUID()}))}catch(e){setError(e.message)}}}>Read pasted table</button></details>
 {profile&&<div className="ft-food-batch-panel"><strong>{profile.name}</strong><small>{profile.source} · Review published values and basis before saving.</small><label>Nutrition basis<select value={profile.basis||""} onChange={e=>setProfile({...profile,basis:e.target.value||null})}><option value="">Confirm basis</option><option value="g">Per 100 g</option><option value="ml">Per 100 ml</option></select></label>
 {RECIPE_FIELDS.filter(([id])=>Object.hasOwn(profile.nutrients||{},id)).map(([id,label,unit])=><div className="ft-food-group-total" key={id}><span>{label}</span><b>{profile.nutrients[id]} {unit}</b></div>)}
 {fallback&&<small>Suggested missing minerals: {Object.keys(fallback.nutrients).join(", ")} · {fallback.name} (estimated; label values unchanged).</small>}
 <label>Everyday name (optional)<input value={alias} onChange={e=>setAlias(e.target.value)} placeholder="e.g. my oat milk"/></label><label>Usual portion name<input value={portionName} onChange={e=>setPortionName(e.target.value)} placeholder="e.g. slice, tablespoon"/></label><label>Usual portion amount ({profile.basis||"g / ml"})<input type="number" min=".001" step="any" value={portion} onChange={e=>setPortion(e.target.value)}/></label><button type="button" className="ft-food-primary" onClick={save}><Check size={18}/> Save product</button></div>}
 {busy&&<small role="status">Looking up product…</small>}{error&&<small role="alert">{error}</small>}</section>
}
