import React,{useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {Moon,Smile,Scale,HeartPulse,X} from "lucide-react";
import {SleepBars,SleepInsights} from "./SleepInsights.jsx";
import {usePhoneSleep} from "./PhoneSleep.jsx";
import {useMeasuredSleep} from "./useMeasuredSleep.js";
import {useSleepVitals} from "./useSleepVitals.js";
import {sleepBlocks} from "./dailyActivityModel.js";
import {readinessFromSources} from "./sleepInsights.js";
import {readGoogleHistory,HEALTH_EVENT} from "./googleHealthSync.js";
import {calendarDateKey} from "./calendarWeek.js";
import StateOfMind,{MoodFace,useMoodEntries} from "./StateOfMind.jsx";
import BodyComposition from "./BodyComposition.jsx";
import {readBody,BODY_EVENT} from "./bodyComposition.js";
import GoogleHealthHistory from "./GoogleHealthHistory.jsx";
import ExerciseOverview from "./ExerciseOverview.jsx";
import DailyFoodOverview from "./DailyFoodOverview.jsx";
import {readQuickLogs,QUICK_LOG_EVENT} from "./quickLog.js";
import {dashboardNutrition,nutritionPreferences,nutritionText} from "./nutritionDisplay.js";
import {useFoodLibrary} from "./FoodLibraryPanel.jsx";
import {designVariables} from "./appearance.js";
import "./DailyActivityGrid.css";

export const STACK_HEALTH_HEIGHT=180;
function HealthDetail({title,palette:p,onClose,children}){
 const ref=useRef(null);
 useEffect(()=>{ref.current?.focus({preventScroll:true})},[]);
 return createPortal(<div className="ft-daily-sleep-overlay" onPointerDown={e=>e.stopPropagation()} onPointerMove={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();if(e.target===e.currentTarget)onClose()}} style={{...designVariables(p),boxSizing:"border-box"}}>
 <section role="dialog" aria-modal="true" aria-label={title} style={{padding:12,minWidth:0,width:"min(100%,620px)",maxHeight:"88dvh",overflow:"auto",boxSizing:"border-box",background:p.background,color:p.text,border:"1px solid "+p.grid,borderRadius:p.scale?.radiusPanel||18}}><header style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,position:"sticky",top:0,background:p.background,zIndex:2,paddingBottom:8}}><strong>{title}</strong><button ref={ref} type="button" aria-label="Close health details" onClick={onClose} style={{background:p.surface,border:"1px solid "+p.grid,borderRadius:8,color:p.text,padding:8}}><X size={20}/></button></header>{children}</section>
 </div>,document.body);
}

export default function StackHealthOverview({palette:p,healthData,healthLoading,onRefreshHealth,onOpenHealth,tasks=[],events=[],landscape=false,width}){
 const day=calendarDateKey(new Date()),[open,setOpen]=useState(null),[foodLogs,setFoodLogs]=useState(readQuickLogs),foodLibrary=useFoodLibrary();
 useEffect(()=>{const refresh=()=>setFoodLogs(readQuickLogs());window.addEventListener(QUICK_LOG_EVENT,refresh);window.addEventListener("focus",refresh);return()=>{window.removeEventListener(QUICK_LOG_EVENT,refresh);window.removeEventListener("focus",refresh)}},[]);
 const foodPrefs=nutritionPreferences(foodLibrary.nutritionPreferences),food=dashboardNutrition(foodLogs.filter(r=>["meal","snack","drink","alcohol","caffeine"].includes(r.kind)),day,foodPrefs.estimates);
 const phone=usePhoneSleep(day),measured=useMeasuredSleep(day,day,healthData?.sleepSegments);
 const segments=measured.segments.length?measured.segments:healthData?.sleepSegments||[];
 const blocks=sleepBlocks({...healthData,sleepSegments:segments},day,phone.value);
 const main=blocks.find(b=>b.kind==="sleep")||null;
 const recovery=useSleepVitals(day,day,main,measured.archive);
 const [google,setGoogle]=useState(readGoogleHistory),[body,setBody]=useState(()=>readBody(localStorage));
 useEffect(()=>{const refresh=()=>setGoogle(readGoogleHistory()),refreshBody=()=>setBody(readBody(localStorage));window.addEventListener(HEALTH_EVENT,refresh);window.addEventListener(BODY_EVENT,refreshBody);return()=>{window.removeEventListener(HEALTH_EVENT,refresh);window.removeEventListener(BODY_EVENT,refreshBody)}},[]);
 const readiness=readinessFromSources(day,main,measured.archive,recovery.vitals,google);
 const g=google[day]?.sleep,googleMain=g&&Number.isFinite(g.minutes)?{mins:g.minutes}:null;
 const rows=useMoodEntries(),mood=rows.filter(r=>r.day===day).sort((a,b)=>String(b.time).localeCompare(String(a.time)))[0];
 const latest=body.filter(r=>Number.isFinite(r.values?.weight)).sort((a,b)=>b.localTime.localeCompare(a.localTime))[0];
 const tile={display:"flex",flexDirection:"column",justifyContent:"center",alignItems:"center",gap:3,minWidth:0,boxSizing:"border-box",border:"1px solid "+p.grid,borderRadius:p.scale?.radiusButton||10,background:p.surface,color:p.text,padding:5,fontSize:12,cursor:"pointer"};
 const heading={display:"flex",alignItems:"center",justifyContent:"center",gap:4,fontWeight:700,fontSize:12,whiteSpace:"normal",textAlign:"center"};
 const layout=landscape?{position:"absolute",width:STACK_HEALTH_HEIGHT,height:width,left:(width-STACK_HEALTH_HEIGHT)/2,top:(STACK_HEALTH_HEIGHT-width)/2,transform:"rotate(90deg)",gridTemplateRows:"66px 1fr 1fr"}:{width:"100%",height:STACK_HEALTH_HEIGHT,gridTemplateRows:"66px 44px 44px"};
 return <><section aria-label="Stack health overview" style={{...designVariables(p),...layout,display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6,padding:6,boxSizing:"border-box",color:p.text}}>
 <button type="button" onClick={()=>setOpen("sleep")} style={{...tile,gridColumn:"1/-1"}}><span style={heading}><Moon size={15}/>Sleep{main?.estimated&&!googleMain?"*":""} &amp; recovery</span><SleepBars main={main&&!main.estimated?main:googleMain||main} readiness={readiness} palette={p}/></button>
 <button type="button" onClick={()=>setOpen("mood")} style={tile}><span style={heading}>{mood?<MoodFace value={mood.mood} size={19}/>:<Smile size={17}/>}Mood</span><small style={{color:p.muted}}>{mood?"Logged today":"No entry today"}</small></button>
 <button type="button" onClick={()=>setOpen("body")} style={tile}><span style={heading}><Scale size={16}/>Body composition</span><small style={{color:p.muted}}>{latest?latest.values.weight.toFixed(1)+" kg":"No measurement"}</small></button>
 <div style={{gridColumn:"1/-1",display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:5,minWidth:0}}><button type="button" onClick={onOpenHealth} style={tile}><HeartPulse size={15}/> Records</button><button type="button" onClick={()=>setOpen("exercise")} style={tile}>Exercise</button><button type="button" onClick={()=>setOpen("food")} style={tile}><span style={heading}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 7c-7-5-12 2-7 10 3 5 5 3 7 3s4 2 7-3c5-8 0-15-7-10ZM12 7c0-3 3-5 6-5"/></svg>Food</span><small style={{color:p.muted}}>{food.kcal.value==null?"No data":(food.kcal.partial?"≥ ":"")+nutritionText(food.kcal.value,"kcal","kcal",foodPrefs.rounding)}</small></button></div>
 </section>{open==="exercise"&&<ExerciseOverview day={day} healthData={healthData} events={events} palette={p} onClose={()=>setOpen(null)}/>}{open&&open!=="exercise"&&<HealthDetail title={open==="sleep"?"Sleep & recovery":open==="mood"?"State of Mind":open==="food"?"Nutrition":"Body composition"} palette={p} onClose={()=>setOpen(null)}>
 {open==="sleep"?(main?<SleepInsights day={day} main={main} blocks={blocks} segments={segments} archive={measured.archive} vitals={recovery.vitals} readiness={readiness} busy={recovery.busy||measured.busy} status={recovery.status||measured.status} onRefresh={()=>recovery.refresh({interactive:true})} onHistory={async()=>{const archive=await measured.refresh({interactive:true,history:true});await recovery.refresh({interactive:true,history:true,archiveOverride:archive})}} palette={p} tasks={tasks} events={events}/>:<><p>No overnight sleep record is available from Health Connect or phone history for today.</p><GoogleHealthHistory day={day}/><button type="button" style={tile} disabled={healthLoading||measured.busy} onClick={async()=>{await onRefreshHealth?.();await measured.refresh({interactive:true});await phone.refresh({interactive:true})}}>Refresh sleep sources</button></>):open==="mood"?<StateOfMind/>:open==="food"?<DailyFoodOverview day={day} palette={p} initialPage="nutrition"/>:<BodyComposition/>}
 </HealthDetail>}</>;
}
