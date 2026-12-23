import React,{useState} from "react";
import {ABILITIES,GOALS,exerciseBenefits,goalExposure,goalSuggestions} from "./functionalTraining.js";
const KEY="ft_functional_training_goals_v1";
const read=()=>{try{const raw=localStorage.getItem(KEY);if(raw===null)return [];const ids=JSON.parse(raw);return Array.isArray(ids)?GOALS.map(g=>g[0]).filter(id=>ids.includes(id)):[]}catch{return []}};
export function ExerciseBenefits({name,variant}){
 const p=exerciseBenefits(name,variant);if(!p)return null;
 return <details className="ft-functional-benefits"><summary>Potential exercise benefits</summary><div className="ft-functional-chips">{p.abilities.map(a=><span key={a}>{ABILITIES[a]}</span>)}</div><small>{p.reason}</small><small>Supports: {GOALS.filter(g=>g[2].some(a=>p.abilities.includes(a))).map(g=>g[1]).join(", ")||"General training"}. Actual benefits depend on dose, technique and progression.</small></details>
}
export default function FunctionalTraining({rows,day}){
 const [selected,setSelected]=useState(read),[error,setError]=useState("");
 const d=new Date(day+"T12:00:00");d.setDate(d.getDate()-6);const from=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
 const exposure=goalExposure(rows,{from,to:day}),suggestions=goalSuggestions(selected,exposure);
 function toggle(id){const next=selected.includes(id)?selected.filter(x=>x!==id):[...selected,id];try{localStorage.setItem(KEY,JSON.stringify(next));setSelected(next);setError("")}catch{setError("Could not save goals on this device.")}}
 return <section className="ft-functional-benefits" aria-label="Training goals"><b>Training goals</b><small>Choose what you want to develop.</small><div className="ft-functional-chips">{GOALS.map(([id,label])=><button type="button" key={id} aria-pressed={selected.includes(id)} onClick={()=>toggle(id)}>{label}</button>)}</div>{error&&<small role="alert">{error}</small>}
 {selected.map(id=>{const [,label,abilities]=GOALS.find(g=>g[0]===id);return <details key={id}><summary>{label} · {abilities.filter(a=>exposure[a]).length}/{abilities.length} abilities logged</summary>{abilities.map(a=><div className="ft-muscle-topline" key={a}><span>{ABILITIES[a]}</span><small>{exposure[a]?exposure[a]+" day(s)":"Not logged"}</small></div>)}</details>})}
 {selected.length>0&&<><b>Ideas to complement your training</b>{suggestions.map(e=><details key={e.name}><summary>{e.name}</summary><small>{e.reason}</small><small>Not recently logged: {e.missing.map(a=>ABILITIES[a]).join(", ")}</small></details>)}{!suggestions.length&&<small>All selected abilities have some recorded exposure.</small>}<small>Past seven calendar days of mapped gym sets only. Running, climbing and other activity logs are not yet counted here. Suggestions are options, not a readiness assessment or training prescription. Goals are stored on this device for this pilot.</small></>}</section>
}
