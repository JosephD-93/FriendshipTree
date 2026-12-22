import GoalTrainingReview from "./TrainingGuidance.jsx";
import StrengthProgression from "./StrengthProgression.jsx";
import React,{useState} from "react";
import {MUSCLE_GROUPS} from "./muscleTrainingModel.js";
import {STRENGTH_GOALS,readStrengthGoal,saveStrengthGoal,strengthGoalProgress} from "./strengthGoalModel.js";
import {shiftExerciseDay} from "./exerciseJournal.js";
import "./MuscleTraining.css";
const round=n=>Number(n.toFixed(2));
export default function StrengthGoals({rows,day}){
 const [goal,setGoal]=useState(readStrengthGoal),[draft,setDraft]=useState(()=>readStrengthGoal()||{lift:"deadlift",kg:"",deadline:"",targets:{}}),[editing,setEditing]=useState(!readStrengthGoal()),[error,setError]=useState("");
 const start=shiftExerciseDay(day,-6),result=goal?strengthGoalProgress(rows,goal,{from:start,to:day}):null;
 function save(){try{const saved=saveStrengthGoal({...draft,kg:Number(draft.kg)});setGoal(saved);setDraft(saved);setEditing(false);setError("")}catch(e){setError(e.message)}}
 return <section className="ft-muscle-panel" aria-label="Strength goals">
 <div className="ft-muscle-topline"><strong>Strength goal</strong>{goal&&!editing&&<button type="button" onClick={()=>{setDraft(goal);setEditing(true)}}>Edit</button>}</div>
 {editing&&<div className="ft-strength-goal-fields">
 <label>Lift<select value={draft.lift} onChange={e=>setDraft(v=>({...v,lift:e.target.value,targets:{}}))}>{Object.entries(STRENGTH_GOALS).map(([id,t])=><option key={id} value={id}>{t.label}</option>)}</select></label>
 <label>Target weight (kg)<input type="number" min="1" max="1000" step="any" placeholder="e.g. 200" value={draft.kg} onChange={e=>setDraft(v=>({...v,kg:e.target.value}))}/></label>
 <label>Target date (optional)<input type="date" value={draft.deadline} onChange={e=>setDraft(v=>({...v,deadline:e.target.value}))}/></label>
 <details><summary>Optional weekly muscle targets</summary><small>Personal weighted-set targets only. Leave blank if you do not have a planned volume for a muscle.</small>{STRENGTH_GOALS[draft.lift].groups.map(([id])=><label key={id}>{MUSCLE_GROUPS.find(g=>g[0]===id)?.[1]}<input type="number" min=".25" max="100" step=".25" placeholder="Not set" value={draft.targets[id]??""} onChange={e=>setDraft(v=>({...v,targets:{...v.targets,[id]:e.target.value===""?null:Number(e.target.value)}}))}/></label>)}</details>
 <button type="button" className="ft-strength-save" onClick={save}>Save goal</button>{goal&&<button type="button" onClick={()=>{setEditing(false);setError("")}}>Cancel</button>}{error&&<small role="alert">{error}</small>}</div>}
 {result&&!editing&&<>
 <div className="ft-strength-goal-summary"><small>{STRENGTH_GOALS[goal.lift].label}</small><strong>{goal.kg} kg</strong><small>{goal.deadline?"By "+goal.deadline:"No deadline set"}</small><small>{result.achieved?"Target load recorded":goal.deadline&&day>goal.deadline?"Target date passed":"Goal in progress"}</small></div>
 <div className="ft-muscle-topline"><b>Heaviest recorded set</b><b>{result.bestLoad?result.bestLoad.kg+" kg × "+result.bestLoad.reps:"No matching sets"}</b></div>
 {result.bestLoad&&<><div className="ft-strength-progress"><i style={{width:Math.min(100,result.bestLoad.kg/goal.kg*100)+"%"}}/></div><small>{result.bestLoad.day} · {round(Math.max(0,goal.kg-result.bestLoad.kg))} kg difference to target. Not an estimated 1RM.</small></>}
 <div className="ft-muscle-topline"><span>Best recorded single</span><b>{result.bestSingle?result.bestSingle.kg+" kg":"Not recorded"}</b></div>
 <details open><summary>Strength progression</summary><small>Graph follows the latest matching recorded technique; unspecified older records stay separate.</small><StrengthProgression key={goal.lift+":"+JSON.stringify(result.latest?.variant||{})} rows={rows} name={result.latest?.name||STRENGTH_GOALS[goal.lift].names[0]} variant={result.latest?.variant} target={goal.kg} to={day}/></details><div className="ft-muscle-topline"><b>Last 7 days</b><small>{result.exactSets} matching lift sets</small></div>
 <small>{start} – {day} · {result.weekly.mapped}/{result.weekly.total} working-view sets mapped</small>
 {result.groups.map(g=><details key={g.id} className="ft-strength-muscle"><summary><span><b>{MUSCLE_GROUPS.find(x=>x[0]===g.id)?.[1]}</b><small>{g.role}</small></span><b>{round(g.sets)}{g.target?"/"+g.target:""}</b></summary>{g.target&&<small>{g.sets>=g.target?"Personal weekly target met":round(g.target-g.sets)+" weighted sets below your personal target"}</small>}<small>Related exercise options: {g.examples.join(", ")}.</small></details>)}
 <GoalTrainingReview rows={rows} goal={goal} day={day}/><small>Warm-up and technique sets are excluded from coverage; unclassified sets are provisionally included. Relevant muscle groups are a qualitative model, not diagnosed weak points. Exercise options are not a prescription to increase load or volume. Compare technique, actual performance and recovery before changing your programme. <a href="https://pubmed.ncbi.nlm.nih.gov/41843416/">ACSM resistance training guidance</a>.</small>
 </>}
 </section>
}
