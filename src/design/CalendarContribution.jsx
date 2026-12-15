import React,{useState} from "react";
import {suggestContributions} from "./contributionLearning.js";
import {CONTRIBUTION_LEVELS,readContributions,saveContributions} from "./contributionModel.js";
import {lifeSections} from "./lifeSections.js";
import {calendarContributionId} from "./calendarContributionId.js";
// The event key is namespaced to avoid collisions with goal IDs.

export function CalendarContribution({event,palette}){
 const id=calendarContributionId(event.id);
 const [record,setRecord]=useState(()=>readContributions(localStorage).find(x=>x.id===id)||null);
 const [error,setError]=useState("");
 const ratings=record?.contributions||{};
 const suggestions=suggestContributions({title:event.title,records:readContributions(localStorage),excludeId:id});
 const setRating=(area,value)=>{
  try{
   const items=readContributions(localStorage),index=items.findIndex(x=>x.id===id);
   const contributions={...(index>=0?items[index].contributions:{}),...ratings};
   if(value===null)delete contributions[area];else contributions[area]=value;
   const next={...(index>=0?items[index]:{id}),contributions,updatedAt:new Date().toISOString(),activityTitle:event.title||""};
   const updated=index<0?[...items,next]:items.map((x,i)=>i===index?next:x);
   saveContributions(localStorage,updated);setRecord(next);setError("");
  }catch(e){setError(e.message||"Could not save contribution")}
 };
 return <details style={{marginTop:8}}>
  <summary>How did this activity contribute?</summary>
  <div style={{display:"grid",gap:8,paddingTop:8}}>
   <small style={{color:palette.muted}}>Optional reflection. Rate quality, not hours spent. Leave areas blank if they don't apply.</small>
   {Object.keys(suggestions).length>0&&<small style={{color:palette.muted}}>Suggestions based on previous ratings. Tap a suggested level to confirm it; nothing is recorded automatically.</small>}
   {lifeSections.map(([area,label])=><div key={area} style={{display:"flex",gap:7,alignItems:"center",flexWrap:"wrap"}}>
    <span style={{minWidth:100}}>{label}</span>
    {suggestions[area]&&!ratings[area]&&<button type="button" onClick={()=>setRating(area,suggestions[area].level)} title={"Based on "+suggestions[area].examples+" previous ratings"} style={{border:"1px dashed "+palette.grid,borderRadius:8,padding:"4px 8px",background:"transparent",color:palette.muted}}>Suggested {suggestions[area].level}</button>}
    {CONTRIBUTION_LEVELS.map(({value,label:meaning})=><button key={value} type="button" title={meaning} aria-label={label+": "+meaning} aria-pressed={ratings[area]===value} onClick={()=>setRating(area,ratings[area]===value?null:value)} style={{border:"1px solid "+(ratings[area]===value?palette.accent:palette.grid),borderRadius:9,padding:"5px 9px",background:ratings[area]===value?palette.surface:"transparent",color:palette.text}}>{value}</button>)}
   </div>)}
   {error&&<small role="alert">{error}</small>}
  </div>
 </details>;
}
