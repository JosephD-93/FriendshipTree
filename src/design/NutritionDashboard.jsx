import React,{useState} from "react";
import {ChevronDown,ChevronUp,Pin,Settings2} from "lucide-react";
import {NUTRIENT_FIELDS} from "./foodLibrary.js";
import {DEFAULT_NUTRITION_PINS,ROUND_OPTIONS,nutritionRounding,roundNutrient,nutrientDisplay,macroShares} from "./nutritionDisplay.js";
const macroColors=["#77BDA0","#D4B578","#B18DC9"];
export default function NutritionDashboard({totals,preferences={},onPreferences,palette:p}){
 const [expanded,setExpanded]=useState(false),[settings,setSettings]=useState(false),[exact,setExact]=useState(null);
 const rounding=nutritionRounding(preferences.rounding),pins=Array.isArray(preferences.pins)?preferences.pins:DEFAULT_NUTRITION_PINS;
 const save=patch=>onPreferences({...preferences,...patch});
 const pin=id=>save({pins:pins.includes(id)?pins.filter(v=>v!==id):[...pins,id]});
 const partial=id=>(totals.counts[id]||0)<totals.entries;
 const estimated=id=>Boolean(totals.estimated?.[id]);
 const value=(id,unit)=>nutrientDisplay(totals.amounts[id],id,unit,rounding,{partial:partial(id),estimated:estimated(id)});
 const shares=macroShares(totals.amounts),circ=2*Math.PI*43;
 return <section className="ft-food-day-section ft-nutrition-dashboard" aria-label="Daily nutrition">
 <div className="ft-food-day-heading"><strong>Daily nutrition</strong><button type="button" aria-label={expanded?"Collapse nutritional details":"Expand nutritional details"} aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?<ChevronUp size={22}/>:<ChevronDown size={22}/>}</button></div>
 {pins.includes("kcal")&&<div className="ft-nutrition-energy"><small>Energy</small><strong>{value("kcal","kcal")}</strong></div>}
 {pins.includes("macro")&&<div className="ft-nutrition-macro">{shares?<><svg viewBox="0 0 110 110" role="img" aria-label="Known macronutrient energy proportions"><circle cx="55" cy="55" r="43" stroke={p.grid} strokeWidth="17" fill="none"/>{shares.map((s,i)=><circle key={s.id} cx="55" cy="55" r="43" stroke={macroColors[i]} strokeWidth="17" fill="none" strokeDasharray={s.percent*circ/100+" "+circ} strokeDashoffset={-shares.slice(0,i).reduce((a,v)=>a+v.percent,0)*circ/100} transform="rotate(-90 55 55)"/>)}<text x="55" y="53" textAnchor="middle" fill={p.text} fontSize="11">Macro</text><text x="55" y="66" textAnchor="middle" fill={p.muted} fontSize="10">energy %</text></svg><div>{shares.map((s,i)=><div key={s.id} className="ft-nutrition-macro-row"><i style={{background:macroColors[i]}}/><span>{["Protein","Carbs","Fat"][i]}<b>{value(s.id,"g")}</b></span><strong>{roundNutrient(s.percent,"percent",rounding)}%</strong></div>)}</div></>:<small>Protein, carbohydrate and fat data are needed for the pie chart.</small>}</div>}
 {pins.includes("macro")&&shares&&["protein","carbs","fat"].some(partial)&&<small>Proportions of recorded nutrients only; some meals have missing data.</small>}
 <div className="ft-food-nutrient-grid">{NUTRIENT_FIELDS.filter(([id])=>id!=="kcal"&&pins.includes(id)).map(([id,label,unit])=><div key={id}><small>{label}</small><b>{value(id,unit)}</b></div>)}</div>
 {!pins.length&&<small>Expand to pin your preferred nutrients.</small>}
 {expanded&&<><div className="ft-food-day-heading"><small>All nutrients · tap to see exact recorded value</small><button type="button" aria-label="Rounding settings" onClick={()=>setSettings(v=>!v)}><Settings2 size={18}/></button></div>
 {settings&&<div className="ft-food-day-section">{Object.entries(ROUND_OPTIONS).map(([id,options])=><label className="ft-food-edit-row" key={id}><span>{id==="percent"?"Macro percentages":NUTRIENT_FIELDS.find(f=>f[0]===id)?.[1]}</span><select value={rounding[id]} onChange={e=>save({rounding:{...rounding,[id]:Number(e.target.value)}})}>{options.map(v=><option key={v} value={v}>{v} {id==="percent"?"%":id==="kcal"?"kcal":"g"}</option>)}</select></label>)}<small>Rounding affects the display only.</small></div>}
 <div className="ft-nutrition-detail"><span>Macronutrient proportions</span><button type="button" aria-label="Pin macronutrient proportions" aria-pressed={pins.includes("macro")} onClick={()=>pin("macro")}><Pin size={18} fill={pins.includes("macro")?p.accent:"none"}/></button></div>
 {NUTRIENT_FIELDS.map(([id,label,unit])=><div key={id} className="ft-nutrition-detail"><button type="button" className="ft-nutrition-value" onClick={()=>setExact(v=>v===id?null:id)}><span>{label}<small>{totals.counts[id]||0}/{totals.entries} entries{estimated(id)?" · equivalent estimate":""}</small>{exact===id&&Number.isFinite(totals.amounts[id])&&<small>Recorded: {totals.amounts[id].toLocaleString("en-GB",{maximumFractionDigits:8})} {unit}</small>}</span><b>{value(id,unit)}</b></button><button type="button" aria-label={"Pin "+label} aria-pressed={pins.includes(id)} onClick={()=>pin(id)}><Pin size={18} fill={pins.includes(id)?p.accent:"none"}/></button></div>)}</>}
 <small>≈ confirmed equivalent-food estimate · Known: incomplete subtotal · — unknown. Cronometer and original diary totals are separate.</small>
 </section>
}
