import React,{useEffect,useState} from "react";
import {CHECKIN_AREAS,CHECKIN_OPTIONS,readCheckins,saveCheckins,makeCheckin,checkinsForPerson} from "./relationshipCheckins.js";
export default function RelationshipCheckins({personId}){
 const [records,setRecords]=useState(()=>{try{return readCheckins(localStorage)}catch{return []}});
 const [answers,setAnswers]=useState({}),[note,setNote]=useState(""),[error,setError]=useState("");
 useEffect(()=>{setAnswers({});setNote("");try{setRecords(readCheckins(localStorage));setError("")}catch(e){setError(e.message)}},[personId]);
 const history=checkinsForPerson(records,personId);
 const save=e=>{e.preventDefault();try{const next=[...readCheckins(localStorage),makeCheckin({personId,answers,note})];saveCheckins(localStorage,next);setRecords(next);setAnswers({});setNote("");setError("")}catch(e){setError(e.message||"Could not save check-in")}};
 return <section className="ft-profile-details" style={{padding:12}}>
  <details><summary><strong>Relationship check-ins</strong> {history.length?"("+history.length+")":""}</summary>
   <p className="ft-profile-muted">A private reflection on how this relationship feels to you. No scores or judgements are assigned to the other person.</p>
   <form onSubmit={save} style={{display:"grid",gap:9}}>
    {CHECKIN_AREAS.map(([key,label])=><fieldset key={key} style={{border:"1px solid var(--pp-border)",borderRadius:9}}><legend>{label}</legend><div style={{display:"flex",flexWrap:"wrap",gap:7}}>{CHECKIN_OPTIONS.map(([value,text])=><label key={value}><input type="radio" name={"checkin-"+key} checked={answers[key]===value} onChange={()=>setAnswers(old=>({...old,[key]:value}))}/>{text}</label>)}<button type="button" onClick={()=>setAnswers(old=>{const next={...old};delete next[key];return next})}>Clear</button></div></fieldset>)}
    <label>Anything you'd like to remember?<textarea rows={3} maxLength={1000} value={note} onChange={e=>setNote(e.target.value)} placeholder="Optional thoughts"/></label>
    <button type="submit" disabled={!Object.keys(answers).length&&!note.trim()}>Save check-in</button>
   </form>
   {error&&<small role="alert">{error}</small>}
   {history.length>0&&<details style={{marginTop:10}}><summary>Previous check-ins ({history.length})</summary>{history.slice(0,20).map(item=><div key={item.id} style={{padding:"8px 0",borderBottom:"1px solid var(--pp-border)"}}><small>{new Date(item.createdAt).toLocaleDateString()}</small><div>{CHECKIN_AREAS.filter(([key])=>item.answers[key]).map(([key,label])=><small key={key} style={{display:"block"}}>{label}: {CHECKIN_OPTIONS.find(([value])=>value===item.answers[key])?.[1]}</small>)}</div>{item.note&&<p>{item.note}</p>}</div>)}</details>}
  </details>
 </section>;
}
