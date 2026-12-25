import React,{useEffect,useState} from "react";
import {Footprints,Activity,Moon,HeartPulse,Flame,Target} from "lucide-react";
import {exerciseHistory,shiftExerciseDay,EXERCISE_NAMES} from "./exerciseJournal.js";
import {nativeArchive} from "./healthRecordSyncModel.js";
import {useTrainingRecovery} from "./TrainingRecovery.jsx";
import {readStrengthGoal,STRENGTH_GOALS,strengthGoalProgress} from "./strengthGoalModel.js";
import {readGoogleHistory} from "./googleHealthSync.js";
import {dayKey} from "./swimmingJournal.js";
import {dailyCoach,plannedActivities} from "./dailyCoachModel.js";
import PageGuide from "./PageGuide.jsx";
import "./DailyCoach.css";
const finite=Number.isFinite,fmt=(v,u="")=>finite(v)?Math.round(v).toLocaleString("en-GB")+u:"Not recorded";
export default function DailyTrainingCoach({day,data,healthData,palette:p,onNavigate}){
 const [now,setNow]=useState(Date.now),[choice,setChoice]=useState(null);
 useEffect(()=>{setChoice(null);const timer=setInterval(()=>setNow(Date.now()),60000);return()=>clearInterval(timer)},[day]);
 const today=dayKey(new Date(now)),{result:recovery,sleep}=useTrainingRecovery(data.logs,day);
 let archive={};try{archive=nativeArchive(localStorage,healthData)}catch{}
 const snapshot=day<=today?archive[day]:null;
 const steps=snapshot?.steps,stepHistory=Object.entries(archive).filter(([d])=>d<day&&d>=shiftExerciseDay(day,-28)).map(([,v])=>v?.steps);
 const completed=day<=today?exerciseHistory({...data,from:day,to:day,now}):{sessions:[],types:[],sets:0,climbs:{attempts:0},minutes:0};
 const recent=day<=today?exerciseHistory({...data,from:shiftExerciseDay(day,-6),to:day,now}).sessions:[];
 const plans=plannedActivities(data.events,day,now),goal=readStrengthGoal(),progress=goal&&day<=today?strengthGoalProgress(data.logs,goal,{from:shiftExerciseDay(day,-6),to:day,now}):null;
 const review=dailyCoach({day,today,steps,stepHistory,recent,recovery:day<=today?recovery:{},plans,goal});
 const google=readGoogleHistory()[day],sleepMinutes=sleep.minutes??google?.sleep?.minutes;
 const metrics=[[Footprints,"Steps",fmt(steps)],[Activity,"Recorded exercise",completed.sessions.length?fmt(completed.minutes," min"):"Not recorded"],[Flame,"Active energy",fmt(snapshot?.activeCalories," kcal")],[Moon,"Sleep",fmt(sleepMinutes," min")],[HeartPulse,"Heart rate",fmt(snapshot?.heartRate," bpm")],[Activity,"Estimated readiness",finite(sleep.readiness)?Math.round(sleep.readiness)+"/100":"Not recorded"]];
 const heading={adapt:"Consider adapting",recover:"Prioritise recovery",review:"Review training"};
 return <div className="ft-coach" style={{"--coach-accent":p.health||p.accent,"--coach-grid":p.grid}}><section><div className="ft-coach-head"><strong>Daily health & activity</strong><small>{day}</small></div><div className="ft-coach-metrics">{metrics.map(([Icon,name,value])=><div key={name}><Icon size={17}/><small>{name}</small><b>{value}</b></div>)}</div><small>Recorded exercise time is not total active minutes. Missing data is not zero.</small></section>
 <section><strong>Activities recorded</strong>{completed.types.map(t=><div className="ft-coach-head" key={t.type}><span>{EXERCISE_NAMES[t.type]}</span><b>{fmt(t.minutes," min")}</b></div>)}{completed.sets>0&&<div>{completed.sets} logged gym sets</div>}{completed.climbs.attempts>0&&<div>{completed.climbs.attempts} climbing attempts</div>}{!completed.types.length&&!completed.sets&&!completed.climbs.attempts&&<small>No recorded exercise for this day.</small>}<button type="button" onClick={()=>onNavigate("overview")}>Full exercise overview</button></section>
 {day===today&&<section><div className="ft-coach-head"><strong>{heading[review.mode]}</strong><PageGuide page="coach" palette={p}/></div><p>{choice==="original"?"Keep your existing plan; check recovery and avoid aggravating pain.":review.advice}</p><details><summary>Why this suggestion?</summary>{review.reasons.length?review.reasons.map(r=><p key={r}>{r}</p>):<p>No specific caution identified from available records; this is not confirmation of readiness.</p>}<small>Recorded steps, sessions and sleep are evidence; muscle load and readiness are estimates. Calendar entries are intentions, not completed exercise.</small></details><div className="ft-coach-buttons"><button type="button" aria-pressed={choice==="suggested"} onClick={()=>setChoice("suggested")}>Prefer suggestion</button><button type="button" aria-pressed={choice==="original"} onClick={()=>setChoice("original")}>Keep original plan</button></div><small>Preview only; no workouts or calendar entries are changed.</small></section>}
 <section><div className="ft-coach-head"><strong><Target size={16}/> Goal progress</strong><button type="button" onClick={()=>onNavigate("goals")}>Goals</button></div>{goal?<><b>{STRENGTH_GOALS[goal.lift].label} · {goal.kg} kg</b>{goal.deadline&&<small>Target date: {goal.deadline}</small>}{progress?.bestLoad?<small>Best recorded: {progress.bestLoad.kg} kg × {progress.bestLoad.reps}. {progress.achieved?"Target load recorded.":"Gap to target load: "+Math.max(0,goal.kg-progress.bestLoad.kg)+" kg."}</small>:<small>No comparable recorded lift for this date.</small>}<small>Review milestones using comparable sessions; no deadline forecast or automatic weight increase.</small></>:<small>Set a strength goal to connect training recommendations with your target.</small>}</section>
 {day>=today&&<section><strong>Next 7 days · provisional</strong>{review.outlook.map(d=><div className="ft-coach-day" key={d.day}><b>{new Date(d.day+"T12:00:00").toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"})}</b>{d.items.map((e,i)=><small key={i}>{e.start} · {e.title} ({e.minutes} min)</small>)}<small>{d.note}</small></div>)}<button type="button" onClick={()=>onNavigate("planner")}>Open workout planner</button><small>Suggestions update from available records and calendar changes. They do not schedule workouts automatically.</small></section>}
 </div>
}
