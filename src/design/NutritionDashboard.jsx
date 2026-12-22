import React,{useState} from "react";
import {ChevronDown,ChevronUp,Pin,Settings2,Plus,X,Info} from "lucide-react";
import {nutritionPreferences,nutritionText,macroProportions,ROUNDING_OPTIONS} from "./nutritionDisplay.js";
import {NUTRIENT_FIELDS} from "./foodLibrary.js";
import NutrientValue from "./NutrientValue.jsx";
import NutritionBreakdown from "./NutritionBreakdown.jsx";
import {NUTRIENT_GROUPS} from "./nutrientGroups.js";
import {nutrientReferences} from "./nutritionReferenceModel.js";
const colours=["#77BDA0","#D4B578","#B18DC9"];
const names={protein:"Protein",carbs:"Carbs",fat:"Fat"};
export default function NutritionDashboard({nutrients,weeklyNutrients,dailyValues=[],referenceProfile={},preferences,onSettings,palette:p}){
 const prefs=nutritionPreferences(preferences),[expanded,setExpanded]=useState(false),[info,setInfo]=useState(false),[period,setPeriod]=useState("day");
 const references=nutrientReferences(referenceProfile,prefs.targets),average=period==="week"&&!!weeklyNutrients,shown=average?weeklyNutrients:nutrients;
 const plain=n=>n?.value==null?"—":nutritionText(n.value,n.id,n.unit,prefs.rounding)+(n.estimated?" estimated":"");
 const value=n=><NutrientValue value={n?.value} id={n?.id} unit={n?.unit} rounding={prefs.rounding} estimated={!!n?.estimated} partial={!!n?.partial}/>;
 const detail=n=>n?.value==null?"Unknown":(n.partial?"Partial · ":"")+(n.estimated?"Includes estimates · ":"")+n.complete+"/"+n.entries+" complete entries";
 const macro=macroProportions(nutrients);
 return <section className="ft-food-day-section ft-nutrition-dashboard" aria-label="Daily nutrition">
 <div className="ft-food-day-heading"><strong>Nutrition</strong><div className="ft-nutrition-actions"><button type="button" className="ft-food-icon-action" aria-label="About nutrition values" aria-expanded={info} onClick={()=>setInfo(v=>!v)}><Info size={18}/></button><button type="button" aria-label="Food settings" onClick={onSettings}><Settings2 size={18}/></button><button type="button" aria-label="Expand nutrition" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?<ChevronUp size={20}/>:<ChevronDown size={20}/>}</button></div></div>
 {info&&<small className="ft-food-help">* Estimated. Dotted rings indicate incomplete or unavailable data. Tap a metric for nutritional details. Missing values are not zero.</small>}<div className="ft-nutrition-rings" aria-label="Pinned nutrition metrics">
 {prefs.pins.map(id=>{const n=nutrients[id],isMacro=id==="macro",known=isMacro?!!macro:n?.value!=null,label=isMacro?"Macros":id==="kcal"?"Energy":n?.label||id,partial=isMacro?macro?.some(m=>m.partial):n?.partial;return <button type="button" key={id} className="ft-nutrition-ring" aria-label={label+", "+(known?(isMacro?"Macronutrient proportions":plain(n)):"No data")} title={known?(isMacro?"Macronutrient proportions":detail(n)):"No data recorded"} onClick={()=>setExpanded(true)}>
 <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke={known?p.accent:p.muted} strokeWidth="3" strokeDasharray={!known||partial?"3 5":undefined} opacity={known?1:.65}/>{isMacro&&macro&&macro.map((m,i)=><circle key={m.id} cx="50" cy="50" r="44" fill="none" stroke={colours[i]} strokeWidth="5" pathLength="100" strokeDasharray={m.percent+" "+(100-m.percent)} strokeDashoffset={-macro.slice(0,i).reduce((s,x)=>s+x.percent,0)} transform="rotate(-90 50 50)"/>)}</svg>
 <span className="ft-nutrition-ring-content"><span className="ft-nutrition-ring-label">{label}</span>{known&&!isMacro&&<b>{value(n)}</b>}{known&&isMacro&&<small>Energy %</small>}{known&&(isMacro?macro?.some(m=>m.partial):n?.partial)&&<small>Partial</small>}</span>
 </button>})}
 <button type="button" className="ft-nutrition-ring ft-nutrition-add-pin" aria-label="Choose pinned metrics" onClick={onSettings}><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke={p.muted} strokeWidth="2.5" strokeDasharray="3 5" opacity=".65"/></svg><span className="ft-nutrition-ring-content"><Plus size={23}/></span></button>
 </div>
 {expanded&&<><div className="ft-nutrition-period"><button type="button" aria-pressed={!average} onClick={()=>setPeriod("day")}>Selected day</button><button type="button" aria-pressed={average} onClick={()=>setPeriod("week")}>7-day average</button></div><small className="ft-food-help">{average?"Average of recorded days in the seven days ending on the selected day; missing days are not zero.":"Daily recorded intake; today may be unfinished."} {referenceProfile.minAge>=19&&!referenceProfile.exclude?"Adult dietary references":"Adult recommendations unavailable or disabled; check Food settings."}</small><NutritionBreakdown nutrients={shown} preferences={prefs} references={references} dailyValues={dailyValues} average={average}/></>}

 </section>
}

export function NutritionSettings({preferences,onPreferences,onClose,palette:p,referenceProfile={},referenceOverrides={},onReferenceProfile}){
 const prefs=nutritionPreferences(preferences);
 const patch=next=>onPreferences({...prefs,...next});
 const toggle=id=>patch({pins:prefs.pins.includes(id)?prefs.pins.filter(x=>x!==id):[...prefs.pins,id]});
 return <section className="ft-food-day-section" aria-label="Food settings">
  <div className="ft-food-day-heading"><strong>Food settings</strong><button type="button" aria-label="Close food settings" onClick={onClose}><X size={20}/></button></div>
  <details className="ft-food-disclosure" open><summary>Personalised reference settings</summary>
  <small>Uses your existing body-reference sex, age group, height and latest recorded weight on or before the selected date. Override only if needed. These optional settings stay on this device, outside the encrypted health vault.</small>
  <label className="ft-food-edit-row"><span>Age (years)</span><input type="number" min="19" max="120" step="1" value={referenceOverrides.age??""} placeholder={referenceProfile.ageSource||"Unknown"} onChange={e=>onReferenceProfile?.({...referenceOverrides,age:e.target.value})}/></label>
  <label className="ft-food-edit-row"><span>Reference sex</span><select value={referenceOverrides.sex||""} onChange={e=>onReferenceProfile?.({...referenceOverrides,sex:e.target.value})}><option value="">Use body profile ({referenceProfile.sex||"unknown"})</option><option value="men">Male reference</option><option value="women">Female reference</option></select></label>
  <label className="ft-food-edit-row"><span>Mass (kg)</span><input type="number" min="25" max="300" step="any" value={referenceOverrides.mass??""} placeholder={referenceProfile.mass??"Unknown"} onChange={e=>onReferenceProfile?.({...referenceOverrides,mass:e.target.value})}/></label><small>{referenceProfile.massSource||"No weight recorded"}</small>
  <label className="ft-food-edit-row"><span>Height (cm)</span><input type="number" min="100" max="230" step="any" value={referenceOverrides.height??""} placeholder={referenceProfile.height??"Unknown"} onChange={e=>onReferenceProfile?.({...referenceOverrides,height:e.target.value})}/></label>
  <label className="ft-food-edit-row"><span>Protein reference</span><select value={referenceOverrides.training||"general"} onChange={e=>onReferenceProfile?.({...referenceOverrides,training:e.target.value})}><option value="general">General health</option><option value="training">Strength/endurance training</option></select></label>
  <label className="ft-food-edit-row"><span>Diet guidance</span><select value={referenceOverrides.diet||"unspecified"} onChange={e=>onReferenceProfile?.({...referenceOverrides,diet:e.target.value})}><option value="unspecified">General</option><option value="vegan">Vegan</option></select></label>
  <label className="ft-food-edit-row"><span>Energy activity factor</span><select value={referenceOverrides.pal??""} onChange={e=>onReferenceProfile?.({...referenceOverrides,pal:e.target.value})}><option value="">Not set</option><option value="1.4">1.4 · low activity</option><option value="1.6">1.6 · moderate</option><option value="1.8">1.8 · active</option><option value="2">2.0 · very active</option></select></label><small>Maintenance estimate requires exact adult age, sex, height, weight and selected activity factor. No automatic weight-loss target.</small>
  <label className="ft-food-edit-row"><input type="checkbox" checked={!!referenceOverrides.exclude} onChange={e=>onReferenceProfile?.({...referenceOverrides,exclude:e.target.checked})}/><span>Disable population recommendations (e.g. pregnancy, breastfeeding or clinician-directed diet)</span></label>
  </details><details className="ft-food-disclosure" open><summary>Favourite metrics</summary>
  {[["macro","Macros"],...NUTRIENT_FIELDS].map(([id,label])=><div key={id} className="ft-food-group-total"><span>{label}</span><button type="button" aria-label={"Pin "+label} aria-pressed={prefs.pins.includes(id)} onClick={()=>toggle(id)}><Pin size={17} fill={prefs.pins.includes(id)?p.accent:"none"}/></button></div>)}
  </details><details className="ft-food-disclosure"><summary>Display rounding</summary>
  {Object.entries(ROUNDING_OPTIONS).map(([id,options])=><label key={id} className="ft-food-edit-row"><span>{id==="percent"?"Macro percentages":NUTRIENT_FIELDS.find(f=>f[0]===id)?.[1]}</span><select aria-label={"Rounding "+id} value={prefs.rounding[id]} onChange={e=>patch({rounding:{...prefs.rounding,[id]:Number(e.target.value)}})}>{options.map(n=><option key={n} value={n}>{n} {id==="kcal"?"kcal":id==="percent"?"%":"g"}</option>)}</select></label>)}
  </details><details className="ft-food-disclosure"><summary>Daily nutrient targets</summary><small>Optional personal targets override the goal marker, not a published upper limit. Leave blank to use available evidence-based references.</small>{NUTRIENT_GROUPS.map(([label,ids])=><details key={label} className="ft-food-disclosure"><summary>{label}</summary>{ids.map(id=>{const field=NUTRIENT_FIELDS.find(f=>f[0]===id);return field&&<label key={id} className="ft-food-edit-row"><span>{field[1]} ({field[2]})</span><input aria-label={"Daily target "+field[1]} type="number" min="0" step="any" value={prefs.targets[id]??""} placeholder="—" onChange={e=>{const targets={...prefs.targets},v=Number(e.target.value);if(v>0&&Number.isFinite(v))targets[id]=v;else delete targets[id];patch({targets})}}/></label>})}</details>)}</details><label className="ft-food-edit-row"><input type="checkbox" checked={prefs.estimates} onChange={e=>patch({estimates:e.target.checked})}/><span>Include confirmed equivalent-food estimates</span></label>
  <small>Rounding affects display only; saved values are unchanged.</small>
 </section>
}
