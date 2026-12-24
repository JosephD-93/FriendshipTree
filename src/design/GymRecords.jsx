import React,{useMemo,useState} from "react";
import {Trophy,TrendingUp} from "lucide-react";
import {personalRecords,recordLabel,volumeHistory} from "./gymRecordsModel.js";
import StrengthProgression from "./StrengthProgression.jsx";
import "./MuscleTraining.css";
import "./GymRecords.css";
const fmt=n=>Number(n.toFixed(1)).toLocaleString("en-GB");
export default function GymRecords({rows,day}){
 const [chosen,setChosen]=useState(""),[period,setPeriod]=useState(56),[mode,setMode]=useState("sets"),[selectedWeek,setWeek]=useState("");
 const result=useMemo(()=>personalRecords(rows,{to:day}),[rows,day]),g=result.groups.find(x=>x.key===chosen)||result.groups[0];
 const volume=useMemo(()=>g?volumeHistory(rows,g.key,{to:day,days:period}):[],[rows,g?.key,day,period]);
 const metric=mode==="kgReps"&&g?.loadType!=="external"?"sets":mode,max=Math.max(1,...volume.map(w=>w[metric])),selected=volume.find(w=>w.day===selectedWeek)||volume.at(-1);
 const records=g?[...g.records.values()].sort((a,b)=>{const priority=k=>k==="load"?0:k==="single"?1:k==="estimate"?2:k==="reps"?0:3;return priority(a.metric)-priority(b.metric)||Number(a.metric.split(":")[1]||0)-Number(b.metric.split(":")[1]||0)}):[];
 return <section className="ft-muscle-panel ft-gym-records" aria-label="Gym progression and personal records">
 <div className="ft-muscle-topline"><strong><Trophy size={17}/> Personal records</strong><small>{result.groups.length} exercise variations</small></div>
 {!g?<small>Complete gym sets to start building your personal records. Mark warm-up and technique sets so they are excluded.</small>:<>
 <label className="ft-gym-record-select">Exercise<select aria-label="Exercise for records" value={g.key} onChange={e=>{setChosen(e.target.value);setWeek("")}}>{result.groups.map(x=><option key={x.key} value={x.key}>{x.name} · {x.loadType} · {x.technique}</option>)}</select></label>
 <small>{g.technique} · {g.sets} comparable recorded sets</small>
 <div className="ft-gym-record-grid">{records.slice(0,3).map(r=><div key={r.metric}><small>{recordLabel(r.metric)}</small><b>{fmt(r.value)} <small>{r.unit}{r.metric==="estimate"?"*":""}</small></b><small>{r.row.day} · {r.row.reps} reps{r.row.kg!==null?" × "+fmt(r.row.kg)+" kg":""}</small></div>)}</div>
 {records.length>3&&<details><summary>All repetition records</summary>{records.slice(3).map(r=><div className="ft-muscle-topline" key={r.metric}><span>{recordLabel(r.metric)}</span><b>{fmt(r.value)} {r.unit}</b><small>{r.row.day}</small></div>)}</details>}
 <details open><summary><TrendingUp size={16}/> Strength progression</summary><StrengthProgression key={g.key} rows={rows} name={g.name} variant={g.variant} loadType={g.loadType} to={day} exactName/></details>
 <div className="ft-muscle-topline"><b>Weekly training volume</b><small>Recorded sets only</small></div>
 <div className="ft-muscle-period">{[[28,"4 weeks"],[56,"8 weeks"],[84,"12 weeks"]].map(([n,label])=><button key={n} type="button" aria-pressed={period===n} onClick={()=>{setPeriod(n);setWeek("")}}>{label}</button>)}</div>
 <div className="ft-muscle-period">{[["sets","Sets"],["reps","Reps"],...(g.loadType==="external"?[["kgReps","kg × reps"]]:[])].map(([id,label])=><button key={id} type="button" aria-pressed={metric===id} onClick={()=>setMode(id)}>{label}</button>)}</div>
 <svg viewBox="0 0 320 135" role="img" aria-label="Weekly recorded training volume">
 {[0,.5,1].map(f=><g key={f}><path d={"M34 "+(100-f*80)+"H312"} stroke="currentColor" opacity=".16"/><text x="30" y={103-f*80} fontSize="9" textAnchor="end" fill="currentColor">{fmt(max*f)}</text></g>)}
 {volume.map((w,i)=>{const slot=278/volume.length,x=34+i*slot,h=w[metric]/max*80;return <g key={w.day} role="button" tabIndex="0" aria-label={w.day+" "+fmt(w[metric])+" "+metric} onClick={()=>setWeek(w.day)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setWeek(w.day)}}}><rect x={x} y="12" width={slot} height="96" fill="transparent"/><rect x={x+2} y={100-h} width={Math.max(1,slot-4)} height={h} rx="2" fill="var(--swim-accent)" opacity={selected?.day===w.day?1:w.partial?.48:.75}/><title>{w.day} · {fmt(w[metric])}{w.partial?" · partial week":""}</title>{(i===0||i===volume.length-1||volume.length<=5)&&<text x={x+slot/2} y="120" fontSize="8" textAnchor="middle" fill="currentColor">{w.day.slice(5)}</text>}</g>})}
 </svg>
 {selected&&<><div className="ft-muscle-topline"><b>{selected.day}{selected.partial?" · partial week":""}</b><small>{selected.sets} sets · {selected.reps} reps</small></div>{g.loadType==="external"&&<small>{fmt(selected.kgReps)} kg × reps · recorded load convention</small>}{selected.unclassified>0&&<small>{selected.unclassified} sets have no working/warm-up classification.</small>}</>}
 <small>Blank weeks mean no logged comparable sets. kg × reps is recorded external load, not mechanical work; dumbbell weights are not doubled automatically.</small>
 <details><summary>Recent record improvements · {result.events.length}</summary>{result.events.length?result.events.slice(0,20).map(e=><div className="ft-gym-record-event" key={e.row.id+":"+e.metric}><Trophy size={15}/><span><b>{e.row.name}</b><small>{recordLabel(e.metric)} · {e.row.day}</small></span><b>{fmt(e.previous)} → {fmt(e.value)} {e.unit}</b></div>):<small>First observations establish a baseline. Improvements appear after a better comparable set.</small>}</details>
 <small>*Estimated max uses the existing conservative near-limit Epley calculation. Actual records remain separate. Different techniques, load types and exercise names are not pooled. Warm-up and technique sets excluded.</small>
 </>}
 </section>;
}
