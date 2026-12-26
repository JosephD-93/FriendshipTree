import {useTrainingRecovery,RecoveryContext} from "./TrainingRecovery.jsx";
import {muscleProfile} from "./muscleTrainingModel.js";
import React,{useMemo,useState} from "react";
import {goalTrainingReview,nextSetReview} from "./trainingGuidanceModel.js";
import {MUSCLE_GROUPS} from "./muscleTrainingModel.js";
import {STRENGTH_GOALS} from "./strengthGoalModel.js";
import {EFFORT_LEVELS,perceivedEffort} from "./setEffortModel.js";
import "./MuscleTraining.css";
const fmt=n=>Number(n.toFixed(2));
const label=id=>MUSCLE_GROUPS.find(x=>x[0]===id)?.[1]||id;
export function SetProgressionReview({rows,name,loadType,day,before,variant}){
 const r=useMemo(()=>nextSetReview(rows,{name,loadType,day,before,variant}),[rows,name,loadType,day,before,variant]);
 const recovery=useTrainingRecovery(rows,day).result,profile=muscleProfile(name,variant),concerns=recovery.groups.filter(g=>profile?.roles[g.id]>=3&&["pain","caution"].includes(g.status)),hold=recovery.wholeBody.length>0||concerns.length>0;
 const effort=r.last&&EFFORT_LEVELS.find(([id])=>id===perceivedEffort(r.last));
 return <div className="ft-training-review"><div className="ft-muscle-topline"><b>Progression review</b>{r.last&&<small>{r.last.day}</small>}</div>
 {r.last&&<div className="ft-muscle-topline"><span>{r.last.loadType==="bodyweight"?"Bodyweight":r.last.kg+" kg"+(r.last.loadType==="assisted"?" assistance":"")} × {r.last.reps}</span>{effort&&<small><i className="ft-training-dot" style={{background:effort[2]}}/> {effort[1]}</small>}</div>}
 <small>{hold&&["consider","reps"].includes(r.kind)?"Review recovery before increasing weight or repetitions.":r.text}</small>{hold&&<small>{[...recovery.wholeBody,...concerns.map(g=>g.label+": "+g.soreness)].join(" · ")}</small>}{!hold&&r.kind==="consider"&&<small>Evidence: {r.days.join(" and ")} · {r.min}–{r.max} reps.</small>}</div>
}
export default function GoalTrainingReview({rows,goal,day}){
 const r=useMemo(()=>goalTrainingReview(rows,goal,{day}),[rows,goal,day]),[expanded,setExpanded]=useState(null);
 if(!r)return null;
 const relevant=r.priorities.length?r.priorities:r.missing;
 return <section className="ft-training-review" aria-label="Training suggestions">
 <div className="ft-muscle-topline"><strong>Training focus</strong><small>Last 7 days</small></div>
 {r.lastLift?<SetProgressionReview rows={rows} name={r.lastLift.name} loadType="external" day={day} variant={r.lastLift.variant}/>:<small>No recorded matching {STRENGTH_GOALS[goal.lift].label.toLowerCase()} working sets yet. Establish a baseline with manageable technique-focused training.</small>}
 {!r.progress.weekly.mapped?<small>Not enough mapped training to identify coverage gaps. Record workouts first.</small>:<>
 <small>{r.priorities.length?"Largest gaps against your personal weekly targets":r.missing.length?"Relevant groups with no mapped exposure in this period":"All relevant groups have some recorded exposure; no additional training need established."}</small>
 {relevant.map(g=><div className="ft-training-focus" key={g.id}>
 <button type="button" aria-expanded={expanded===g.id} onClick={()=>setExpanded(v=>v===g.id?null:g.id)}><span><b>{label(g.id)}</b><small>{g.role}</small></span><span><b>{g.gap===null?fmt(g.sets):fmt(g.gap)}</b><small>{g.gap===null?"weighted sets":"below target"}</small></span><span>{expanded===g.id?"−":"+"}</span></button>
 {expanded===g.id&&<div className="ft-training-options"><small>Recent exposure: {fmt(g.recentSets)} weighted sets in the last two calendar days, including {fmt(g.recentDemand)} demanding weighted sets. {g.recentSets>0?"Check recovery before adding work.": "No recent mapped sets; recovery is unknown."}</small>
 {g.options.map(e=><div key={e.name}><b>{e.name}</b><small>{e.lastDay?"Last logged "+e.lastDay:"Not logged previously"}{e.lastReps!=null&&<> · {e.loadType==="bodyweight"?"Bodyweight":e.lastLoad!=null?e.lastLoad+" kg"+(e.loadType==="assisted"?" assistance":""):"Load unknown"} × {e.lastReps}</>}</small></div>)}
 <small>Options to consider when planning, not extra required sets. Familiar exercises appear first.</small></div>}</div>)}
 </>}
 <RecoveryContext rows={rows} day={day} groups={r.groups.map(g=>g.id)}/><small>Missing coverage is not a diagnosed weakness. White can be the initial completion rating; only green ratings qualify for progression review. No automatic increases, workout prescriptions or deadline predictions.</small>
 <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/">Training progression evidence</a>
 </section>
}
