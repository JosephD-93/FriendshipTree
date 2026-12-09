import React,{useState} from "react";
import {legacyCandidates,cleanLegacy} from "./legacyDemoCleanup.js";
export default function LegacyDemoCleanup({nodes,dimensions,setNodes,setDimensions,onClose}){
 const [selected,setSelected]=useState([]);
 const [error,setError]=useState("");
 const rows=legacyCandidates(nodes,dimensions);
 const keys=rows.map(r=>r.key);
 function apply(){
  const result=cleanLegacy(nodes,dimensions,selected);
  if(!result.count)return;
  try{
   localStorage.setItem("ft_legacy_cleanup_recovery",JSON.stringify({createdAt:new Date().toISOString(),nodes,dimensions}));
  }catch(e){setError("Recovery snapshot could not be saved. Nothing removed.");return;}
  setNodes(result.nodes);setDimensions(result.dimensions);onClose();
 }
 return <div style={{position:"fixed",inset:0,zIndex:100000,background:"#0009",display:"flex",alignItems:"center",justifyContent:"center",padding:12}}>
 <section style={{background:"#18202b",color:"#fff",borderRadius:14,padding:16,width:"min(560px,100%)",maxHeight:"85vh",overflowY:"auto"}}>
 <h3>Remove legacy demo data</h3>
 <p>Review matching original demo records. Real activities with identical details may also match. Nothing is selected by default.</p>
 <p>Removing selected entries also resets affected scores and score histories, including genuine score history. Remaining logs, people, photos and imported health measurements are retained.</p>
 <button onClick={()=>setSelected(keys)}>Select all {rows.length}</button> <button onClick={()=>setSelected([])}>Clear selection</button>
 {rows.map(r=><label key={r.key} style={{display:"flex",gap:8,padding:"8px 0"}}><input type="checkbox" checked={selected.includes(r.key)} onChange={e=>setSelected(s=>e.target.checked?[...s,r.key]:s.filter(k=>k!==r.key))}/>{r.label}</label>)}
 {!rows.length&&<p>No exact legacy matches found.</p>}
 {error&&<p role="alert">{error}</p>}
 <button onClick={onClose}>Cancel</button> <button disabled={!selected.length} onClick={apply}>Remove {selected.length} selected</button>
 </section></div>;
}
