import {supportsVariant,variantLabel,variantKey} from "./exerciseVariants.js";
import React,{useState} from "react";
import {progressionSeries} from "./strengthProgressionModel.js";
import {EFFORT_LEVELS} from "./setEffortModel.js";
import "./MuscleTraining.css";
const fmt=v=>Number(v.toFixed(1));
export default function StrengthProgression({rows,name,loadType="external",initialReps=5,to="9999-12-31",names,target,variant,exactName=false}){
 const [selectedMode,setMode]=useState("load"),[rep,setRep]=useState(initialReps),[selectedDay,setSelectedDay]=useState("");
 const mode=loadType==="bodyweight"?"reps":loadType==="assisted"?"load":selectedMode;
 const options=[...new Set(rows.filter(r=>r.type==="strength"&&r.loadType===loadType&&(names||[name]).includes(r.name)&&(!supportsVariant(name)||variantKey(r.name,r.variant)===variantKey(name,variant))).map(r=>r.reps).filter(n=>Number.isInteger(n)&&n>0).concat([initialReps]))].sort((a,b)=>a-b);
 const s=progressionSeries(rows,{name,names,loadType,mode,reps:rep,to,variant,exactName}),pts=s.points,unit=mode==="reps"?"reps":"kg";
 const goal=Number.isFinite(target)&&target>0&&["estimate","single"].includes(mode)?target:null;
 const vals=pts.map(p=>p.value).concat(goal?[goal]:[]),min=vals.length?Math.min(...vals):0,max=vals.length?Math.max(...vals):1,pad=Math.max(1,(max-min)*.15),lo=Math.max(0,min-pad),hi=max+pad;
 const start=pts.length?Date.parse(pts[0].day+"T12:00:00Z"):0,end=pts.length?Date.parse(pts.at(-1).day+"T12:00:00Z"):1,x=p=>34+252*(end===start?.5:(Date.parse(p.day+"T12:00:00Z")-start)/(end-start)),y=v=>111-90*(v-lo)/(hi-lo||1);
 const selected=pts.find(p=>p.day===selectedDay)||pts.at(-1);
 return <div className="ft-strength-trend">
 <div className="ft-muscle-topline"><b>{name}</b><small>{s.sets} sets · {s.weeks} training weeks</small></div>
 {supportsVariant(name)&&<small>{variantLabel(name,variant)} · only matching recorded techniques compared</small>}{loadType==="external"&&<div className="ft-muscle-period ft-strength-modes">{[["load","Same reps"],["single","Singles"],["estimate","Est. max"]].map(([id,label])=><button key={id} type="button" aria-pressed={mode===id} onClick={()=>{setMode(id);setSelectedDay("")}}>{label}</button>)}</div>}
 {mode==="load"&&<label className="ft-muscle-target">{loadType==="assisted"?"Compare assistance at":"Compare weight at"}<select value={rep} onChange={e=>{setRep(Number(e.target.value));setSelectedDay("")}}>{options.map(n=><option key={n} value={n}>{n} reps</option>)}</select></label>}
 {pts.length>0?<><svg viewBox="0 0 306 143" role="img" aria-label={"Strength progression "+unit}>
 {[lo,(lo+hi)/2,hi].map((v,i)=><g key={i}><path d={"M34 "+y(v)+"H286"} stroke="currentColor" opacity=".15"/><text x="30" y={y(v)+3} textAnchor="end" fontSize="9" fill="currentColor">{fmt(v)}</text></g>)}
 {goal!==null&&<g><path d={"M34 "+y(goal)+"H286"} stroke="#e8b56e" strokeDasharray="4 4"/><text x="285" y={y(goal)-4} textAnchor="end" fontSize="9" fill="#e8b56e">Goal {goal}</text></g>}
 {pts.length>1&&<polyline points={pts.map(p=>x(p)+","+y(p.value)).join(" ")} fill="none" stroke="var(--swim-accent)" strokeWidth="1.8" strokeDasharray={mode==="estimate"?"4 3":undefined}/>}
 {pts.map(p=><g key={p.day} role="button" tabIndex="0" aria-label={p.day+" "+fmt(p.value)+" "+unit} onClick={()=>setSelectedDay(p.day)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setSelectedDay(p.day)}}}><circle cx={x(p)} cy={y(p.value)} r="12" fill="transparent"/><circle cx={x(p)} cy={y(p.value)} r={selected?.day===p.day?5:3.5} fill={EFFORT_LEVELS.find(e=>e[0]===p.effort)?.[2]||"var(--swim-accent)"} stroke="currentColor" strokeWidth=".7"/><title>{p.day} · {fmt(p.value)} {unit}</title></g>)}
 <text x="34" y="132" fontSize="9" fill="currentColor">{pts[0].day.slice(5)}</text><text x="286" y="132" textAnchor="end" fontSize="9" fill="currentColor">{pts.at(-1).day.slice(5)}</text></svg>
 <div className="ft-muscle-topline"><b>{fmt(selected.value)} {unit}</b><small>{selected.day} · {selected.reps} reps{selected.kg!=null?" × "+selected.kg+" kg":""}</small></div>
 {pts.length>1&&<small>Change since first comparable day: {fmt(pts.at(-1).value-pts[0].value)} {unit}{loadType==="assisted"?" · less assistance is usually progress":""}</small>}
 </>:<small>No comparable observations for this view yet.</small>}
 <small>{mode==="estimate"?"Approximate Epley 1RM from explicitly maximum-effort sets or earlier 0–2 RIR reports, at most 10 total reps. A subjective rating is not proof of failure; never use estimates alone to choose test loads.":mode==="single"?"Actual recorded single repetitions, not necessarily maximal.":mode==="reps"?"Highest recorded bodyweight reps per day; no invented external load.":"Best matching load per day at the selected rep count; compare the same equipment and technique."} Marked warm-up and technique sets excluded.</small>
 <small>{s.rated}/{s.sets} sets have effort ratings. No deadline forecast.</small>
 </div>
}
