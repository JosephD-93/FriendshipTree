import React,{useMemo,useState} from "react";
import {MUSCLE_EXERCISES,muscleNameKey,muscleProfile} from "./muscleTrainingModel.js";
import {readStrengthGoal} from "./strengthGoalModel.js";
import {useTrainingRecovery} from "./TrainingRecovery.jsx";
import {workoutOptions,PLANNER_FOCUS} from "./workoutPlannerModel.js";
import {readFitnessPlan,buildFitnessWeek} from "./fitnessPlanModel.js";
import {readVenueEquipment} from "./venueEquipmentModel.js";
import {VenueEquipment} from "./VenueEquipment.jsx";
import "./MuscleTraining.css";
const types=[...new Set(MUSCLE_EXERCISES.map(e=>e.equipment))].sort();
const key=n=>muscleNameKey(muscleProfile(n)?.name||n);
const format=p=>p.loadType==="bodyweight"?p.reps+" reps":p.kg+" kg × "+p.reps+(p.loadType==="assisted"?" assistance":"");
export default function WorkoutPlanner({rows,day,existing=[],onAdd,onClose,location}){
 const [goal]=useState(readStrengthGoal),[focus,setFocus]=useState(goal?"goal":"balanced"),[equipment,setEquipment]=useState(()=>readVenueEquipment(location)?.types||[]),[venue,setVenue]=useState(()=>readVenueEquipment(location)),[regime]=useState(readFitnessPlan),[limit,setLimit]=useState(5),[selected,setSelected]=useState([]),[info,setInfo]=useState(false);
 const {result:recovery}=useTrainingRecovery(rows,day);
 const plan=useMemo(()=>workoutOptions(rows,{day,goal,recovery,focus,equipment,existing:[...existing,...(venue?.excluded||[])],limit}),[rows,day,goal,recovery,focus,equipment,existing,limit,venue]);
 const picked=plan.options.filter(e=>selected.includes(key(e.name)));
 const reset=fn=>v=>{fn(v);setSelected([])};
 const toggle=e=>setSelected(old=>old.includes(key(e.name))?old.filter(x=>x!==key(e.name)):[...old,key(e.name)]);
 return <section className="ft-muscle-panel ft-workout-planner" aria-label="Workout planner">
 <div className="ft-muscle-topline"><strong>Workout planner</strong><div><button type="button" aria-label="Planner information" aria-expanded={info} onClick={()=>setInfo(v=>!v)}>ⓘ</button>{onClose&&<button type="button" onClick={onClose}>Close</button>}</div></div>
 {info&&<small>Ranks options using your goal, personal target gaps, previously logged exercises and recent muscle exposure. Tries different movement patterns first. No inferred recovery percentage, mandatory volume or automatic weight increase. Missing records do not establish readiness. Gym exposure only; consider climbing, swimming and other activities separately.</small>}
 {location&&<VenueEquipment key={location.id||location.name} location={location} onChange={v=>{setVenue(v);setEquipment(v.types);setSelected([])}}/>}{regime&&<details><summary>Saved fitness regime</summary>{buildFitnessWeek(regime)?.sessions.map(s=><div key={s.day} className="ft-fitness-goal"><b>{s.label} · {s.goal}</b><small>{s.exercises.map(e=>e.name).join(" · ")||s.activity}</small>{onAdd&&s.exercises.length>0&&<button type="button" disabled={!!recovery.wholeBody?.length||s.exercises.some(e=>{const p=muscleProfile(e.name);return recovery.groups.some(g=>p?.roles[g.id]>0&&["pain","caution","review"].includes(g.status))})} onClick={()=>onAdd(s.exercises.map(e=>({name:e.name,loadType:muscleProfile(e.name)?.loadType})))}>Add planned exercises</button>}</div>)}<small>Review local equipment and recovery. Adds draft exercises only, not assumed sets or loads.</small></details>}<label className="ft-muscle-target">Focus<select value={focus} onChange={e=>reset(setFocus)(e.target.value)}>{PLANNER_FOCUS.filter(([id])=>id!=="goal"||goal).map(([id,label])=><option key={id} value={id}>{id==="goal"?plan.goalLabel||label:label}</option>)}</select></label>
 <label className="ft-muscle-target">Maximum options<select value={limit} onChange={e=>reset(setLimit)(Number(e.target.value))}>{[3,4,5,6,8,10,12].map(n=><option key={n}>{n}</option>)}</select></label>
 <details><summary>Equipment · {equipment.length?equipment.length+" selected":"Any"}</summary><div className="ft-planner-equipment">{types.map(type=><button type="button" key={type} aria-pressed={equipment.includes(type)} onClick={()=>{setEquipment(old=>old.includes(type)?old.filter(x=>x!==type):[...old,type]);setSelected([])}}>{type}</button>)}</div><small>Leave all unselected to include any equipment.</small></details>
 <small>{plan.mapped}/{plan.total} sets mapped in the last 7 days{!plan.hasTargets&&focus==="goal"?" · no personal muscle targets set":""}</small>
 {(!plan.hasSleep||!plan.hasReadiness)&&<small>{[!plan.hasSleep?"Measured sleep unavailable":null,!plan.hasReadiness?"Readiness estimate unavailable":null].filter(Boolean).join(" · ")}. Review how you feel before training.</small>}
 {plan.wholeBody.length>0&&<div className="ft-recovery-context"><b>Review recovery first</b>{plan.wholeBody.map(s=><small key={s}>{s}.</small>)}<small>Exercise choices are listed for review only; automatic selection is paused.</small></div>}
 {plan.options.length>0&&<><div className="ft-muscle-topline"><b>Exercise options</b>{onAdd&&<button type="button" onClick={()=>setSelected(picked.length===plan.options.length?[]:plan.options.map(e=>key(e.name)))}>{picked.length===plan.options.length?"Clear":"Select all"}</button>}</div>
 {plan.options.map(e=><div className="ft-planner-option" key={e.name}>{onAdd&&<input type="checkbox" checked={selected.includes(key(e.name))} aria-label={"Select "+e.name} onChange={()=>toggle(e)}/>}<div><b>{e.name}</b><small>{e.equipment} · {e.groups.join(", ")}</small><small>{e.reasons.join(" · ")}</small>{e.previous&&<small>Last logged: {format(e.previous)} · {e.previous.day}</small>}</div></div>)}</>}
 {!plan.options.length&&!plan.wholeBody.length&&<small>No lower-caution options match these filters. Review your recovery, equipment or focus; no need to fill every slot.</small>}
 {plan.review.length>0&&<details><summary>Review before training · {plan.review.length} options</summary>{plan.review.map(e=><div className="ft-planner-option" key={e.name}><div><b>{e.name}</b><small>{e.reasons.join(" · ")}</small></div></div>)}<small>These are not available for automatic addition. Review the underlying signals first.</small></details>}
 {plan.deferredCount>0&&<details><summary>Deferred due to reported soreness or pain · {plan.deferredCount}</summary>{plan.deferred.map(e=><div className="ft-planner-option" key={e.name}><div><b>{e.name}</b><small>{e.groups.join(", ")}</small></div></div>)}{plan.deferredCount>plan.deferred.length&&<small>Showing first {plan.deferred.length} affected options.</small>}</details>}
 {onAdd?<><button type="button" className="ft-strength-save" disabled={!picked.length} onClick={()=>onAdd(picked.map(e=>({name:e.name,loadType:e.loadType})))}>Add {picked.length} selected {picked.length===1?"exercise":"exercises"}</button><small>Adds uncompleted draft exercises only. Previous session values may be offered by the gym logger; review all loads, reps and sets yourself.</small></>:<small>To use these options in a workout, open the gym logger and choose Plan workout. No session is created here.</small>}
 <small>Not a prescribed training session or clearance to exercise. Stop if pain develops; seek appropriate advice for concerning symptoms.</small>
 </section>
}
