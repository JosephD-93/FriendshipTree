import React,{useState,useEffect} from "react";
import {Plus,X} from "lucide-react";
import FoodIcon from "./FoodIcon.jsx";
import {MEAL_ICON_GROUPS,MEAL_ICONS} from "./mealIcons.js";
import {namedMealComponents} from "./foodLibrary.js";
const labelFor=id=>MEAL_ICONS[id]?.label||"Other meal";
export default function MealComposer({palette:p,kind,name,onName,onSave,disabled=false}){
 const [icon,setIcon]=useState("meal"),[sides,setSides]=useState([]),[sideDraft,setSideDraft]=useState(null),[group,setGroup]=useState(kind==="snack"?"Snacks and desserts":"Main meals");
 useEffect(()=>{setGroup(kind==="snack"?"Snacks and desserts":"Main meals")},[kind]);
 const sideMode=sideDraft!==null,selected=sideMode?sideDraft.icon:icon;
 const choose=id=>{
  if(sideMode)setSideDraft({...sideDraft,icon:id,name:!sideDraft.name||sideDraft.name===labelFor(sideDraft.icon)?labelFor(id):sideDraft.name});
  else{setIcon(id);if(!name||name===labelFor(icon))onName(labelFor(id))}
 };
 const reset=()=>{setIcon("meal");setSides([]);setSideDraft(null)};
 const save=()=>{if(onSave(namedMealComponents({icon,name},sides)))reset()};
 return <section className="ft-meal-composer" aria-label="Compose food entry">
  <div className="ft-meal-component"><FoodIcon id={icon} palette={p} width={42}/><label style={{flex:1,minWidth:0}}>Main dish or snack<input value={name} onChange={e=>onName(e.target.value)} placeholder="Name what you ate"/></label></div>
  {sides.map((s,i)=><div key={i} className="ft-meal-component"><FoodIcon id={s.icon} palette={p} width={34}/><label style={{flex:1,minWidth:0}}>Side {i+1}<input value={s.name} onChange={e=>setSides(old=>old.map((v,j)=>j===i?{...v,name:e.target.value}:v))}/></label><button type="button" aria-label={"Remove "+s.name} onClick={()=>setSides(old=>old.filter((_,j)=>j!==i))}><X size={18}/></button></div>)}
  {sideMode&&<div className="ft-meal-component"><FoodIcon id={sideDraft.icon} palette={p} width={42}/><label style={{flex:1,minWidth:0}}>Name side dish<input value={sideDraft.name} onChange={e=>setSideDraft({...sideDraft,name:e.target.value})} placeholder="e.g. Naan"/></label><button type="button" aria-label="Cancel side" onClick={()=>setSideDraft(null)}><X size={18}/></button></div>}
  <label>{sideMode?"Choose side icon":"Choose main icon"}<select value={group} onChange={e=>setGroup(e.target.value)}>{MEAL_ICON_GROUPS.map(([g])=><option key={g}>{g}</option>)}</select></label>
  <div className="ft-fd-choice-grid">{[...(MEAL_ICON_GROUPS.find(([g])=>g===group)?.[1]||[]),["meal","Other meal"]].map(([id,label])=><button type="button" key={id} className="ft-fd-choice" aria-label={label} aria-pressed={selected===id} onClick={()=>choose(id)}><FoodIcon id={id} palette={p} width={42} add/><small>{label}</small></button>)}</div>
  {sideMode?<button type="button" disabled={!sideDraft.name.trim()} onClick={()=>{setSides(old=>[...old,sideDraft]);setSideDraft(null);setGroup(kind==="snack"?"Snacks and desserts":"Main meals")}}><Plus size={18}/> Add this side</button>:<button type="button" disabled={sides.length>=30} onClick={()=>{setSideDraft({icon:"meal",name:""});setGroup("Sides")}}><Plus size={18}/> Add side dish</button>}
  <button type="button" disabled={disabled||!name.trim()||sideMode||sides.some(s=>!s.name.trim())} onClick={save}>Log {kind==="snack"?"snack":"meal"}</button>
 </section>
}
