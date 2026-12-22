import React,{useState,useEffect} from "react";
import {Plus,X} from "lucide-react";
import FoodIcon from "./FoodIcon.jsx";
import {MEAL_ICON_GROUPS,MEAL_ICONS} from "./mealIcons.js";
import {namedMealComponents} from "./foodLibrary.js";
const labelFor=id=>MEAL_ICONS[id]?.label||"Other meal";
export default function MealComposer({palette:p,kind,name,onName,onSave,disabled=false,category="mains",onCategory,formId,onValidityChange}){
 const [icon,setIcon]=useState("meal"),[sides,setSides]=useState([]),[sideDraft,setSideDraft]=useState(null),[iconPicker,setIconPicker]=useState(false);
 const sideMode=sideDraft!==null,selected=sideMode?sideDraft.icon:icon;
 const choices=MEAL_ICON_GROUPS.filter(([g])=>category==="mains"?g==="Breakfast"||g==="Main meals":category==="sides"?g==="Sides":g==="Snacks and desserts").flatMap(([,items])=>items);
 const canSave=!disabled&&!!name.trim()&&!sideMode&&!sides.some(s=>!s.name.trim());
 useEffect(()=>{onValidityChange?.(canSave);return()=>onValidityChange?.(false)},[canSave,onValidityChange]);
 const choose=id=>{
  if(sideMode)setSideDraft({...sideDraft,icon:id,name:!sideDraft.name||sideDraft.name===labelFor(sideDraft.icon)?labelFor(id):sideDraft.name});
  else if(category==="sides"&&name.trim())setSideDraft({icon:id,name:labelFor(id)});
  else{setIcon(id);if(!name||name===labelFor(icon))onName(labelFor(id))}
 };
 const reset=()=>{setIconPicker(false);setIcon("meal");setSides([]);setSideDraft(null)};
 const save=e=>{e.preventDefault();if(!canSave)return;if(onSave(namedMealComponents({icon,name},sides)))reset()};
 return <form id={formId} onSubmit={save} className="ft-meal-composer" aria-label="Compose food entry">
  <div className="ft-meal-component"><button type="button" aria-label="Change meal icon" aria-expanded={iconPicker} onClick={()=>setIconPicker(v=>!v)}><FoodIcon id={icon} palette={p} width={34}/></button><label style={{flex:1,minWidth:0}}>Dish name<input value={name} onChange={e=>onName(e.target.value)} placeholder="Name what you ate"/></label></div>
  {iconPicker&&<div className="ft-fd-choice-grid">{MEAL_ICON_GROUPS.flatMap(([,items])=>items).concat([["meal","Other meal"]]).map(([id,label])=><button type="button" key={id} className="ft-fd-choice" aria-label={label} onClick={()=>{setIcon(id);setIconPicker(false)}}><FoodIcon id={id} palette={p} width={32}/><small>{label}</small></button>)}</div>}
  {sides.map((s,i)=><div key={i} className="ft-meal-component"><FoodIcon id={s.icon} palette={p} width={28}/><label style={{flex:1,minWidth:0}}>Side {i+1}<input value={s.name} onChange={e=>setSides(old=>old.map((v,j)=>j===i?{...v,name:e.target.value}:v))}/></label><button type="button" aria-label={"Remove "+s.name} onClick={()=>setSides(old=>old.filter((_,j)=>j!==i))}><X size={18}/></button></div>)}
  {sideMode&&<div className="ft-meal-component"><FoodIcon id={sideDraft.icon} palette={p} width={34}/><label style={{flex:1,minWidth:0}}>Side dish<input value={sideDraft.name} onChange={e=>setSideDraft({...sideDraft,name:e.target.value})} placeholder="e.g. Naan"/></label><button type="button" aria-label="Cancel side" onClick={()=>setSideDraft(null)}><X size={18}/></button></div>}
  <div className="ft-fd-choice-grid">{[...choices,["meal","Other meal"]].map(([id,label])=><button type="button" key={id} className="ft-fd-choice" aria-label={label} aria-pressed={selected===id} onClick={()=>choose(id)}><FoodIcon id={id} palette={p} width={36}/><small>{label}</small></button>)}</div>
  {sideMode?<button className="ft-fd-side-action" type="button" disabled={!sideDraft.name.trim()||sides.length>=30} onClick={()=>{setSides(old=>[...old,sideDraft]);setSideDraft(null);onCategory?.("mains")}}><Plus size={16}/> Add this side</button>:<button className="ft-fd-side-action" type="button" disabled={sides.length>=30||!name.trim()} onClick={()=>{setSideDraft({icon:"meal",name:""});onCategory?.("sides")}}><Plus size={16}/> Add side dish</button>}
  {!formId&&<button type="submit" disabled={!canSave} aria-label="Confirm meal">Confirm</button>}
 </form>
}
