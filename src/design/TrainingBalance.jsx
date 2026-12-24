import React,{useMemo,useState} from "react";
import {personalTrainingBalance} from "./personalTrainingBalance.js";
import "./MuscleTraining.css";
import "./TrainingBalance.css";
const round=n=>Number(n.toFixed(2));
const labels={above:"Above recorded range",below:"Below recorded range",within:"Within recorded range",unrecorded:"No recorded exposure",unknown:"Insufficient comparison"};
const colors={above:"#ef9a53",below:"#73a8d1",within:"#63b99a",unrecorded:"#788491",unknown:"#788491"};
export default function TrainingBalance({rows,day}){
 const data=useMemo(()=>personalTrainingBalance(rows,{day}),[rows,day]),[expanded,setExpanded]=useState(null),[sort,setSort]=useState("change");
 if(!data)return null;
 const order={above:0,below:1,within:2,unrecorded:3,unknown:4};
 const groups=[...data.groups].sort((a,b)=>sort==="change"?order[a.status]-order[b.status]||b.sets-a.sets:b.sets-a.sets);
 return <section className="ft-training-balance" aria-label="Personal training balance">
 <div className="ft-muscle-topline"><strong>Training balance</strong><small>Last 7 days</small></div>
 <small>{data.from} – {day} · {data.mapped}/{data.sets} mapped sets · {data.loggedDays} logged days</small>
 <small>{data.historyWeeks>=3?"Compared with "+data.historyWeeks+" preceding logged weeks":"Need at least 3 preceding logged weeks with sufficient mapped sets for a personal comparison."}</small>
 <div className="ft-muscle-period"><button type="button" aria-pressed={sort==="change"} onClick={()=>setSort("change")}>Changes</button><button type="button" aria-pressed={sort==="volume"} onClick={()=>setSort("volume")}>Volume</button></div>
 <div className="ft-balance-legend"><span><i/> Prior recorded range</span><span><i/> Median</span><span><i/> This week</span></div>
 {groups.map(g=>{const max=Math.max(1,g.sets,g.high||0)*1.12,position=x=>100*x/max;return <div key={g.id} className="ft-balance-item"><button type="button" className="ft-balance-row" aria-expanded={expanded===g.id} onClick={()=>setExpanded(v=>v===g.id?null:g.id)}><span><b>{g.label}</b><small>{labels[g.status]}</small></span><span className="ft-balance-track" aria-hidden="true">{g.typical!==null&&<><i className="ft-balance-range" style={{left:position(g.low)+"%",width:Math.max(1,position(g.high)-position(g.low))+"%"}}/><i className="ft-balance-median" style={{left:position(g.typical)+"%"}}/></>}<i className="ft-balance-today" style={{left:position(g.sets)+"%",background:colors[g.status]}}/></span><b>{round(g.sets)}</b></button>
 {expanded===g.id&&<div className="ft-balance-details"><small>Weighted sets: {round(g.sets)} · {g.days} logged training days.</small><small>{g.typical!==null?"Prior logged weeks: "+g.history.map(round).join(" / ")+" · median "+round(g.typical):"Prior comparison unavailable."}</small><small>{round(g.hard)} demanding / {round(g.rated)} rated weighted sets. Unrated sets are not assumed easy.</small></div>}</div>})}
 <small>Each muscle uses its own observed range, not a universal target. More or less training is not automatically better or worse. Missing sessions, other sports and incomplete logging can change these comparisons. Weighted sets are approximate muscle involvement, not measured fatigue or growth.</small>
 </section>
}
