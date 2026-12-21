import React,{useState} from "react";
import {ChevronDown,ChevronUp,Pin,Settings2,Plus,X,Info} from "lucide-react";
import {nutritionPreferences,nutritionText,macroProportions,ROUNDING_OPTIONS} from "./nutritionDisplay.js";
import {NUTRIENT_FIELDS} from "./foodLibrary.js";
import NutrientValue from "./NutrientValue.jsx";
const colours=["#77BDA0","#D4B578","#B18DC9"];
const names={protein:"Protein",carbs:"Carbs",fat:"Fat"};
export default function NutritionDashboard({nutrients,preferences,onSettings,palette:p}){
 const prefs=nutritionPreferences(preferences),[expanded,setExpanded]=useState(false),[info,setInfo]=useState(false);
 const plain=n=>n?.value==null?"—":nutritionText(n.value,n.id,n.unit,prefs.rounding)+(n.estimated?" estimated":"");
 const value=n=><NutrientValue value={n?.value} id={n?.id} unit={n?.unit} rounding={prefs.rounding} estimated={!!n?.estimated} partial={!!n?.partial}/>;
 const detail=n=>n?.value==null?"Unknown":(n.partial?"Partial · ":"")+(n.estimated?"Includes estimates · ":"")+n.complete+"/"+n.entries+" complete entries";
 const macro=macroProportions(nutrients);
 return <section className="ft-food-day-section ft-nutrition-dashboard" aria-label="Daily nutrition">
 <div className="ft-food-day-heading"><strong>Nutrition</strong><div className="ft-nutrition-actions"><button type="button" className="ft-food-icon-action" aria-label="About nutrition values" aria-expanded={info} onClick={()=>setInfo(v=>!v)}><Info size={18}/></button><button type="button" aria-label="Food settings" onClick={onSettings}><Settings2 size={18}/></button><button type="button" aria-label="Expand nutrition" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?<ChevronUp size={20}/>:<ChevronDown size={20}/>}</button></div></div>
 {info&&<small className="ft-food-help">* Estimated. Dotted rings indicate incomplete or unavailable data. Tap a metric for nutritional details. Missing values are not zero.</small>}<div className="ft-nutrition-rings" aria-label="Pinned nutrition metrics">
 {prefs.pins.map(id=>{const n=nutrients[id],isMacro=id==="macro",known=isMacro?!!macro:n?.value!=null,label=isMacro?"Macros":id==="kcal"?"Energy":n?.label||id,partial=isMacro?macro?.some(m=>m.partial||m.estimated):n?.partial||n?.estimated;return <button type="button" key={id} className="ft-nutrition-ring" aria-label={label+", "+(known?(isMacro?"Macronutrient proportions":plain(n)):"No data")} title={known?(isMacro?"Macronutrient proportions":detail(n)):"No data recorded"} onClick={()=>setExpanded(true)}>
 <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke={known?p.accent:p.muted} strokeWidth="3" strokeDasharray={!known||partial?"3 5":undefined} opacity={known?1:.65}/>{isMacro&&macro&&macro.map((m,i)=><circle key={m.id} cx="50" cy="50" r="44" fill="none" stroke={colours[i]} strokeWidth="5" pathLength="100" strokeDasharray={m.percent+" "+(100-m.percent)} strokeDashoffset={-macro.slice(0,i).reduce((s,x)=>s+x.percent,0)} transform="rotate(-90 50 50)"/>)}</svg>
 <span className="ft-nutrition-ring-content"><span className="ft-nutrition-ring-label">{label}</span>{known&&!isMacro&&<b>{value(n)}</b>}{known&&isMacro&&<small>Energy %</small>}{known&&(isMacro?macro?.some(m=>m.partial):n?.partial)&&<small>Partial</small>}</span>
 </button>})}
 <button type="button" className="ft-nutrition-ring ft-nutrition-add-pin" aria-label="Choose pinned metrics" onClick={onSettings}><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke={p.muted} strokeWidth="2.5" strokeDasharray="3 5" opacity=".65"/></svg><span className="ft-nutrition-ring-content"><Plus size={23}/></span></button>
 </div>
 {expanded&&<>{macro&&<div className="ft-nutrition-macro-detail">{macro.map((m,i)=><div key={m.id} className="ft-food-group-total"><i style={{background:colours[i],width:9,height:9,borderRadius:9,flexShrink:0}}/><span>{names[m.id]} · {value(nutrients[m.id])}</span><b><NutrientValue value={m.percent} id="percent" unit="%" rounding={prefs.rounding} estimated={macro.some(x=>x.estimated)} partial={macro.some(x=>x.partial)}/></b></div>)}</div>}<div className="ft-food-day-heading"><strong>Nutritional details</strong></div>
 {NUTRIENT_FIELDS.map(([id,label])=>{const n=nutrients[id];return <div key={id} className="ft-food-group-total"><span>{label}<small style={{display:"block"}}>{detail(n)}</small></span><b>{value(n)}</b></div>})}
 <small><sup>*</sup> Estimated values. Rounded for display only. Pie uses unrounded 4/4/9 energy proportions. Percentages are independently rounded and may not total exactly 100%. Missing values are not zero.</small></>}
 </section>
}

export function NutritionSettings({preferences,onPreferences,onClose,palette:p}){
 const prefs=nutritionPreferences(preferences);
 const patch=next=>onPreferences({...prefs,...next});
 const toggle=id=>patch({pins:prefs.pins.includes(id)?prefs.pins.filter(x=>x!==id):[...prefs.pins,id]});
 return <section className="ft-food-day-section" aria-label="Food settings">
  <div className="ft-food-day-heading"><strong>Food settings</strong><button type="button" aria-label="Close food settings" onClick={onClose}><X size={20}/></button></div>
  <details className="ft-food-disclosure" open><summary>Favourite metrics</summary>
  {[["macro","Macros"],...NUTRIENT_FIELDS].map(([id,label])=><div key={id} className="ft-food-group-total"><span>{label}</span><button type="button" aria-label={"Pin "+label} aria-pressed={prefs.pins.includes(id)} onClick={()=>toggle(id)}><Pin size={17} fill={prefs.pins.includes(id)?p.accent:"none"}/></button></div>)}
  </details><details className="ft-food-disclosure"><summary>Display rounding</summary>
  {Object.entries(ROUNDING_OPTIONS).map(([id,options])=><label key={id} className="ft-food-edit-row"><span>{id==="percent"?"Macro percentages":NUTRIENT_FIELDS.find(f=>f[0]===id)?.[1]}</span><select aria-label={"Rounding "+id} value={prefs.rounding[id]} onChange={e=>patch({rounding:{...prefs.rounding,[id]:Number(e.target.value)}})}>{options.map(n=><option key={n} value={n}>{n} {id==="kcal"?"kcal":id==="percent"?"%":"g"}</option>)}</select></label>)}
  </details><label className="ft-food-edit-row"><input type="checkbox" checked={prefs.estimates} onChange={e=>patch({estimates:e.target.checked})}/><span>Include confirmed equivalent-food estimates</span></label>
  <small>Rounding affects display only; saved values are unchanged.</small>
 </section>
}
