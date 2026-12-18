import React,{useState,useEffect} from "react";
import {Compass} from "lucide-react";
import {readGoals} from "./lifeSections.js";
import {readValues} from "./personalValues.js";
import {readReflections} from "./reflectionEngine.js";
import {DAILY_REVIEW_FIELDS,DAILY_REVIEW_EVENT,localReviewDay,dailyReviews,saveDailyReview,morningIntention,morningSuggestions} from "./dailyReview.js";
// Use the app-wide appearance tokens, including in the compact calendar view.
const reviewControl={
 background:"var(--ft-ui-surface, color-mix(in srgb, currentColor 8%, transparent))",
 color:"var(--ft-ui-text, inherit)",border:"1px solid var(--ft-ui-grid, currentColor)",
 borderRadius:"var(--ft-ui-radius, 10px)",font:"inherit",fontSize:"var(--ft-ui-body, 14px)",
 minHeight:"var(--ft-ui-touch, 44px)",padding:"8px 10px",boxSizing:"border-box",minWidth:0
};
const reviewSelected={...reviewControl,background:"var(--ft-ui-accent, #397d83)",color:"var(--ft-ui-on-accent, #fff)",borderColor:"var(--ft-ui-accent, #397d83)"};
const reviewField={...reviewControl,width:"100%",resize:"none",textAlign:"start",lineHeight:1.45};
export default function DailyReviewPanel({selectedDay=null,compact=false,tasks=[],events=[]}){
 const [ownDay,setDay]=useState(()=>localReviewDay()),[period,setPeriod]=useState("morning"),[answers,setAnswers]=useState({}),[records,setRecords]=useState(()=>readReflections(localStorage)),[error,setError]=useState(""),[editingMorning,setEditingMorning]=useState(false);
 useEffect(()=>{const refresh=()=>setRecords(readReflections(localStorage));window.addEventListener(DAILY_REVIEW_EVENT,refresh);window.addEventListener("storage",refresh);return()=>{window.removeEventListener(DAILY_REVIEW_EVENT,refresh);window.removeEventListener("storage",refresh)}},[]);
 const day=selectedDay||ownDay;
 let goals=[],values=[];try{goals=readGoals(localStorage)}catch{}try{values=readValues(localStorage)}catch{}
 const suggestions=morningSuggestions({day,tasks,events,goals,values,rows:records,limit:6});
 const latest=dailyReviews(records,day).find(row=>row.period===period);
 const intention=morningIntention(records,day),showMorningSummary=compact&&period==="morning"&&!!intention,showForm=!showMorningSummary||editingMorning;
 const changeDay=value=>{setDay(value);setAnswers({});setEditingMorning(false);setError("")};
 const changePeriod=value=>{if(value===period)return;setPeriod(value);setAnswers({});setEditingMorning(false);setError("")};
 const save=e=>{e.preventDefault();try{const next=saveDailyReview(localStorage,{day,period,answers});setRecords(next);setAnswers({});setEditingMorning(false);setError("")}catch(err){setError(err.message||"Could not save reflection")}};
 return <details style={{color:"var(--ft-ui-text, inherit)",fontSize:"var(--ft-ui-body, 14px)",...(compact?{background:"var(--ft-ui-surface, transparent)",border:"1px solid var(--ft-ui-grid, currentColor)",borderRadius:"var(--ft-ui-radius, 10px)",padding:"0 10px"}:{})}}><summary style={{fontWeight:600,padding:"8px 0",cursor:"pointer",overflowWrap:"anywhere"}}>{compact?<><span style={{display:"inline-flex",alignItems:"center",gap:7,verticalAlign:"middle"}}><Compass size={23} aria-hidden="true" style={{flexShrink:0}}/> <span>Morning intention</span></span><span style={{display:"-webkit-box",WebkitBoxOrient:"vertical",WebkitLineClamp:1,overflow:"hidden",fontWeight:400,color:"var(--ft-ui-muted, inherit)",fontSize:"var(--ft-ui-caption, 12px)",marginTop:3,whiteSpace:"normal"}}>{intention?.preview||"Set an intention or review this day"}</span></>:"Daily intentions & reflections"}</summary><div style={{display:"grid",gap:9,padding:8}}>
 <p style={{margin:0,color:"var(--ft-ui-muted, inherit)",fontSize:"var(--ft-ui-caption, 12px)",lineHeight:1.5}}>Optional reflections, not scores. Write as much or as little as you like. Previous entries remain in your history.</p>
 {!selectedDay&&<label>Date <input style={reviewField} type="date" value={day} onChange={e=>changeDay(e.target.value)}/></label>}
 <div role="group" aria-label="Reflection time" style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>{[["morning","Morning intention"],["evening","Evening review"]].map(([key,label])=><button key={key} type="button" style={{...(period===key?reviewSelected:reviewControl),whiteSpace:"normal",lineHeight:1.25}} aria-pressed={period===key} onClick={()=>changePeriod(key)}>{label}</button>)}</div>
 {showMorningSummary&&<section aria-label="Saved morning intention" style={{display:"grid",gap:8}}>{intention.fields.map(({key,label,value})=><div key={key} style={{minWidth:0}}><small style={{color:"var(--ft-ui-muted, inherit)"}}>{label}</small><p style={{margin:"3px 0 0",whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{value}</p></div>)}{!editingMorning&&<button type="button" style={reviewControl} onClick={()=>{setAnswers(Object.fromEntries(intention.fields.map(f=>[f.key,f.value])));setEditingMorning(true);setError("")}}>Edit intention</button>}</section>}
 {period==="morning"&&suggestions.length>0&&<section aria-label="Suggestions for the day" style={{display:"grid",gap:6}}><strong>Suggestions for today</strong>{suggestions.map(s=><div key={s.id} style={{display:"flex",gap:6,alignItems:"center"}}><span style={{flex:1,minWidth:0}}>{s.text}<small style={{display:"block",color:"var(--ft-ui-muted, inherit)"}}>{s.reason}</small></span><button type="button" style={reviewControl} aria-label={"Use suggestion: "+s.text} onClick={()=>{setAnswers(old=>{const base=showMorningSummary&&!editingMorning?Object.fromEntries(intention.fields.map(f=>[f.key,f.value])):old;const field=s.field||"matters",lines=(base[field]||"").split("\n");return {...base,[field]:lines.includes(s.text)?base[field]:[base[field],s.text].filter(Boolean).join("\n").slice(0,1000)}});setEditingMorning(true)}}>+</button></div>)}</section>}
 {showForm&&<form onSubmit={save} style={{display:"grid",gap:8}}>{DAILY_REVIEW_FIELDS[period].map(([key,label])=><label key={key} style={{display:"grid",gap:4}}>{label}<textarea style={reviewField} rows={3} maxLength={1000} value={answers[key]||""} onChange={e=>setAnswers(old=>({...old,[key]:e.target.value}))}/></label>)}<button type="submit" style={{...reviewSelected,opacity:Object.values(answers).some(value=>value.trim())?1:.45}} disabled={!Object.values(answers).some(value=>value.trim())}>Save {period==="morning"?"intention":"review"}</button>{showMorningSummary&&editingMorning&&<button type="button" style={reviewControl} onClick={()=>{setEditingMorning(false);setAnswers({});setError("")}}>Cancel edit</button>}</form>}
 {latest&&!showMorningSummary&&<details><summary>Latest {period} entry</summary>{DAILY_REVIEW_FIELDS[period].filter(([key])=>latest.answers?.[key]).map(([key,label])=><p key={key}><strong>{label}:</strong> {latest.answers[key]}</p>)}</details>}
 {error&&<small role="alert">{error}</small>}
 </div></details>;
}
