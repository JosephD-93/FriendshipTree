import React,{useEffect,useState} from "react";
import {createPortal} from "react-dom";
import {Dumbbell,Clock} from "lucide-react";
import WorkoutDetails from "./WorkoutDetails.jsx";
import {ACTIVE_GYM_EVENT,readActiveGym,readGymPlan,saveGymSession,activeGymTimer} from "./gymWorkoutModel.js";
import {calendarExercise,readExerciseRows,sessionExerciseRows,EXERCISE_EVENT} from "./exerciseJournal.js";
import {exerciseControlsAvailable,workoutControlsStatus,drainExerciseControls} from "./exerciseControls.js";
import "./GymWorkout.css";
const fmt=s=>Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
export default function ActiveGymDock({events=[],palette:p}){
 const [session,setSession]=useState(()=>readActiveGym()),[rows,setRows]=useState(readExerciseRows),[now,setNow]=useState(Date.now()),[open,setOpen]=useState(false),[dialog,setDialog]=useState(false);
 useEffect(()=>{const refresh=()=>{const saved=readActiveGym();setSession(old=>old?.workout.id===saved?.workout.id?old:saved);if(!saved)setOpen(false);setRows(readExerciseRows());setDialog(!!document.querySelector(".ft-gym-dialog"));setNow(Date.now())};refresh();const timer=setInterval(refresh,1000);window.addEventListener(ACTIVE_GYM_EVENT,refresh);window.addEventListener(EXERCISE_EVENT,refresh);window.addEventListener("focus",refresh);return()=>{clearInterval(timer);window.removeEventListener(ACTIVE_GYM_EVENT,refresh);window.removeEventListener(EXERCISE_EVENT,refresh);window.removeEventListener("focus",refresh)}},[]);
 // Recover workouts created before the dock was introduced, including after an APK update.
 useEffect(()=>{let live=true;async function recover(){if(readActiveGym())return;let native=null;try{if(exerciseControlsAvailable()){await drainExerciseControls();native=await workoutControlsStatus()}}catch{}if(!live||readActiveGym())return;
 const candidates=events.flatMap(e=>{const w=calendarExercise(e,e.date);if(!w||w.workoutType!=="strength"||w.startMs>Date.now()||w.startMs<Date.now()-12*3600000)return [];const plan=readGymPlan(w),matches=native?.active&&native.type==="strength"&&native.sessionKeys?.includes(w.id);return plan.startedAt&&!plan.finishedAt||matches?[{w,e,plan:{...plan,startedAt:plan.startedAt||native.startedAt||Date.now(),finishedAt:0}}]:[]}).sort((a,b)=>b.plan.startedAt-a.plan.startedAt);
 if(candidates.length===1){const {w,e,plan}=candidates[0];try{saveGymSession(w,e,plan)}catch{}}
 }void recover();return()=>{live=false}},[events]);
 if(!session)return null;
 const w=session.workout,event=events.find(e=>e.id===session.event?.id)||session.event,plan=readGymPlan(w);
 if(!plan.startedAt||plan.finishedAt)return null;
 const timer=activeGymTimer(plan,sessionExerciseRows(rows,w,event),now),colour=p.health||p.accent;
 if(open)return <WorkoutDetails workout={w} event={event} day={event?.date||new Date(w.startMs).toLocaleDateString("sv-SE")} palette={p} onClose={()=>setOpen(false)} onEditCalendar={()=>setOpen(false)}/>;
 if(dialog)return null;
 return createPortal(<button type="button" className="ft-gym-dock" style={{background:p.surface,color:p.text,"--gym-dock-accent":colour}} aria-label={"Resume gym workout · "+timer.label+" "+fmt(timer.remaining||timer.elapsed)} onClick={()=>setOpen(true)}><Dumbbell size={18}/><Clock size={14}/><small>{timer.label}</small><b style={{color:timer.remaining?"#9ad6bc":p.text}}>{fmt(timer.remaining||timer.elapsed)}</b></button>,document.body);
}
