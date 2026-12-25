import React,{useState,useEffect} from "react";
import {LifeAreaChips,LifeAreaTags} from "./LifeAreaChips.jsx";
import {readValues,saveValues,appendValue,updateValue} from "./personalValues.js";
export default function PersonalValues({dimensionId,palette:p,showCounts=true}){
 const [values,setValues]=useState(()=>{try{return readValues(localStorage)}catch{return []}});
 const [title,setTitle]=useState(""),[intention,setIntention]=useState(""),[areas,setAreas]=useState([dimensionId]),[error,setError]=useState("");
 const [editing,setEditing]=useState(null);
 useEffect(()=>{const refresh=()=>{try{setValues(readValues(localStorage))}catch{}};window.addEventListener("ft-review-context-saved",refresh);window.addEventListener("storage",refresh);return()=>{window.removeEventListener("ft-review-context-saved",refresh);window.removeEventListener("storage",refresh)}},[]);
 const visible=values.filter(value=>value.areas.includes(dimensionId));
 const save=next=>{try{saveValues(localStorage,next);setValues(next);setError("");window.dispatchEvent(new Event("ft-review-context-saved"))}catch(e){setError(e.message||"Could not save values")}};
 const button={background:"transparent",border:"1px solid "+p.grid,color:p.text,borderRadius:9,padding:"6px 9px"};
 return <details className="ft-section-group" data-empty={visible.length===0}><summary>Values &amp; intentions{showCounts?" ("+visible.length+")":""}</summary>
 <div style={{display:"grid",gap:8,paddingTop:8}}>
 <small style={{color:p.muted}}>What matters to you, and how you want to act on it. These aren't scores or targets.</small>
 {visible.map(value=><div key={value.id} style={{border:"1px solid "+p.grid,borderRadius:10,padding:8,display:"grid",gap:5}}>
 <div style={{display:"flex",justifyContent:"space-between",gap:8}}><strong>{value.title}</strong><button type="button" style={button} onClick={()=>setEditing(editing===value.id?null:value.id)}>{editing===value.id?"Close":"Edit"}</button></div>
 <LifeAreaTags areas={value.areas} palette={p}/>
 {editing===value.id?<><LifeAreaChips areas={value.areas} palette={p} onChange={areas=>{if(areas.length)save(values.map(row=>row.id===value.id?updateValue(row,{areas}):row));else setError("Choose at least one life area")}}/><textarea aria-label={"Intention for "+value.title} value={value.intention} onChange={e=>save(values.map(row=>row.id===value.id?updateValue(row,{intention:e.target.value.slice(0,500)}):row))}/><button type="button" style={button} onClick={()=>{save(values.filter(row=>row.id!==value.id));setEditing(null)}}>Remove value</button></>:<small>{value.intention||"No intention added yet"}</small>}
 </div>)}
 <form style={{display:"grid",gap:7}} onSubmit={e=>{e.preventDefault();try{if(!areas.length)throw Error("Choose at least one life area");const result=appendValue(localStorage,{title,intention,areas});setValues(result.rows);setError("");setTitle("");setIntention("");setAreas([dimensionId]);window.dispatchEvent(new Event("ft-review-context-saved"))}catch(e){setError(e.message||"Could not add value")}}}>
 <input aria-label="Value" placeholder="A value that matters to you" value={title} onChange={e=>setTitle(e.target.value)} style={button}/>
 <textarea aria-label="Intention" placeholder="How would you like to live this value? (optional)" rows={2} value={intention} onChange={e=>setIntention(e.target.value)} style={button}/>
 <div>Relevant life areas<LifeAreaChips areas={areas} onChange={setAreas} palette={p}/></div>
 <button type="submit" disabled={!title.trim()||!areas.length} style={button}>Add value</button>
 </form>
 {error&&<small role="alert">{error}</small>}
 </div></details>;
}
