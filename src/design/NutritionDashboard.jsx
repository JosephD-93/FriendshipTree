import React,{useState} from "react";
import {ChevronDown,ChevronUp,Pin,Settings2} from "lucide-react";
import {nutritionPreferences,nutritionText,macroProportions,ROUNDING_OPTIONS} from "./nutritionDisplay.js";
import {NUTRIENT_FIELDS} from "./foodLibrary.js";
const colours=["#77BDA0","#D4B578","#B18DC9"];
const names={protein:"Protein",carbs:"Carbs",fat:"Fat"};
export default function NutritionDashboard({nutrients,preferences,onPreferences,palette:p}){
 const prefs=nutritionPreferences(preferences),[expanded,setExpanded]=useState(false),[settings,setSettings]=useState(false);
 const patch=next=>onPreferences({...prefs,...next});
 const toggle=id=>patch({pins:prefs.pins.includes(id)?prefs.pins.filter(x=>x!==id):[...prefs.pins,id]});
 const value=n=>n?.value==null?"—":(n.estimated?"≈ ":"")+nutritionText(n.value,n.id,n.unit,prefs.rounding);
 const detail=n=>n?.value==null?"Unknown":(n.partial?"Partial · ":"")+(n.estimated?"Includes estimates · ":"")+n.complete+"/"+n.entries+" complete entries";
 const macro=macroProportions(nutrients);
 return <section className="ft-food-day-section ft-nutrition-dashboard" aria-label="Daily nutrition">
 <div className="ft-food-day-heading"><strong>Daily nutrition</strong><button type="button" aria-label="Expand nutrition" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?<ChevronUp size={20}/>:<ChevronDown size={20}/>}</button></div>
 {prefs.pins.includes("kcal")&&<div className="ft-nutrition-energy"><small>Energy</small><strong>{value(nutrients.kcal)}</strong><small>{detail(nutrients.kcal)}</small></div>}
 {prefs.pins.includes("macro")&&<div className="ft-nutrition-macro">{macro?<><svg viewBox="0 0 110 110" width="104" height="104" role="img" aria-label="Macronutrient proportions by energy"><circle cx="55" cy="55" r="43" stroke={p.grid} strokeWidth="15" fill="none"/>{macro.map((m,i)=><circle key={m.id} cx="55" cy="55" r="43" fill="none" stroke={colours[i]} strokeWidth="15" strokeDasharray={m.percent/100*270.176968+" 270.176968"} strokeDashoffset={-macro.slice(0,i).reduce((s,x)=>s+x.percent,0)/100*270.176968} transform="rotate(-90 55 55)"/>)}<text x="55" y="52" textAnchor="middle" fill={p.text} fontSize="12">Macro</text><text x="55" y="66" textAnchor="middle" fill={p.muted} fontSize="10">energy %</text></svg><div style={{flex:1,minWidth:0}}>{macro.map((m,i)=><div key={m.id} className="ft-food-group-total"><i style={{background:colours[i],width:9,height:9,borderRadius:9,flexShrink:0}}/><span>{names[m.id]}<small style={{display:"block"}}>{value(nutrients[m.id])}</small></span><b>{nutritionText(m.percent,"percent","%",prefs.rounding)}</b></div>)}</div></>:<small>Macro proportions need protein, carbohydrate and fat data.</small>}{macro?.some(m=>m.partial||m.estimated)&&<small style={{flexBasis:"100%"}}>Proportions of available nutrients only{macro.some(m=>m.estimated)?"; includes estimates":""}.</small>}</div>}
 <div className="ft-food-nutrient-grid">{prefs.pins.filter(id=>id!=="kcal"&&id!=="macro").map(id=>{const n=nutrients[id];return n&&<div key={id}><small>{n.label}</small><b>{value(n)}</b><small>{detail(n)}</small></div>})}</div>
 {expanded&&<><div className="ft-food-day-heading"><strong>Nutritional details</strong><button type="button" aria-label="Nutrition display settings" aria-expanded={settings} onClick={()=>setSettings(v=>!v)}><Settings2 size={20}/></button></div>
 <div className="ft-food-group-total"><span>Macronutrient pie</span><button type="button" title="Pin macronutrients" aria-label="Pin macronutrient pie" aria-pressed={prefs.pins.includes("macro")} onClick={()=>toggle("macro")}><Pin size={17} fill={prefs.pins.includes("macro")?p.accent:"none"}/></button></div>
 {NUTRIENT_FIELDS.map(([id,label])=>{const n=nutrients[id];return <div key={id} className="ft-food-group-total"><span>{label}<small style={{display:"block"}}>{detail(n)}{n.value!=null?" · "+Number(n.value.toPrecision(8))+" "+n.unit+" unrounded":""}</small></span><b>{value(n)}</b><button type="button" aria-label={"Pin "+label} aria-pressed={prefs.pins.includes(id)} onClick={()=>toggle(id)}><Pin size={17} fill={prefs.pins.includes(id)?p.accent:"none"}/></button></div>})}
 <label className="ft-food-edit-row"><input type="checkbox" checked={prefs.estimates} onChange={e=>patch({estimates:e.target.checked})}/><span>Include confirmed equivalent-food estimates</span></label>
 {settings&&<div className="ft-food-day-section"><strong>Display rounding</strong>{Object.entries(ROUNDING_OPTIONS).map(([id,options])=><label key={id} className="ft-food-edit-row"><span>{id==="percent"?"Macro percentages":NUTRIENT_FIELDS.find(f=>f[0]===id)?.[1]}</span><select aria-label={"Rounding "+id} value={prefs.rounding[id]} onChange={e=>patch({rounding:{...prefs.rounding,[id]:Number(e.target.value)}})}>{options.map(n=><option key={n} value={n}>{n} {id==="kcal"?"kcal":id==="percent"?"%":"g"}</option>)}</select></label>)}</div>}
 <small>Rounded for display only. Pie uses unrounded 4/4/9 energy proportions. Percentages are independently rounded and may not total exactly 100%. Missing values are not zero.</small></>}
 </section>
}
