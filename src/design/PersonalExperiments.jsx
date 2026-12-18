import React,{useState,useEffect} from "react";
import {localReviewDay} from "./dailyReview.js";
import {readExperiments,saveExperiments,makeExperiment,addExperimentNote,closeExperiment} from "./personalExperiments.js";
export default function PersonalExperiments(){
 const [rows,setRows]=useState(()=>readExperiments(localStorage)),[question,setQuestion]=useState(""),[change,setChange]=useState(""),[observation,setObservation]=useState(""),[notes,setNotes]=useState({}),[error,setError]=useState("");
 useEffect(()=>{const refresh=()=>setRows(readExperiments(localStorage));window.addEventListener("ft-personal-experiments-changed",refresh);window.addEventListener("storage",refresh);return()=>{window.removeEventListener("ft-personal-experiments-changed",refresh);window.removeEventListener("storage",refresh)}},[]);
 const persist=next=>{saveExperiments(localStorage,next);setRows(next);setError("");window.dispatchEvent(new Event("ft-personal-experiments-changed"))};
 const add=e=>{e.preventDefault();try{persist([...readExperiments(localStorage),makeExperiment({question,change,observation,startDay:localReviewDay()})]);setQuestion("");setChange("");setObservation("")}catch(err){setError(err.message)}};
 const note=(id)=>{try{persist(addExperimentNote(readExperiments(localStorage),id,{day:localReviewDay(),text:notes[id]}));setNotes(old=>({...old,[id]:""}))}catch(err){setError(err.message)}};
 return <details><summary>Personal experiments ({rows.filter(r=>r.status==="active").length} active)</summary><div style={{display:"grid",gap:10,padding:8}}>
 <p>Try a small change, record what happened, and decide what you learned. Observations do not prove cause and effect.</p>
 <form onSubmit={add} style={{display:"grid",gap:7}}><label>What do you want to find out?<input maxLength={250} value={question} onChange={e=>setQuestion(e.target.value)}/></label><label>What will you try?<textarea maxLength={500} value={change} onChange={e=>setChange(e.target.value)}/></label><label>What will you look for? (optional)<input maxLength={500} value={observation} onChange={e=>setObservation(e.target.value)}/></label><button type="submit">Start experiment</button></form>
 {rows.slice().reverse().map(r=><details key={r.id}><summary>{r.question} · {r.status==="completed"?"Completed":"Active"}</summary><p><strong>Try:</strong> {r.change}</p>{r.observation&&<p><strong>Look for:</strong> {r.observation}</p>}<small>Started {r.startDay}</small>{(r.notes||[]).map(n=><p key={n.id}><small>{n.day}</small> — {n.text}</p>)}{r.status==="active"&&<><label>What did you notice?<textarea value={notes[r.id]||""} onChange={e=>setNotes(old=>({...old,[r.id]:e.target.value}))}/></label><button type="button" onClick={()=>note(r.id)}>Add observation</button><button type="button" onClick={()=>persist(closeExperiment(readExperiments(localStorage),r.id))}>Finish experiment</button></>}</details>)}
 {error&&<small role="alert">{error}</small>}
 </div></details>;
}
