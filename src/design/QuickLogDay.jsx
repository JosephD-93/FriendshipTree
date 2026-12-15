import React,{useEffect,useState} from "react";
import {Droplets,Plus,Trash2} from "lucide-react";
import {categories,available,openQuickLog,readQuickLogs,saveQuickLogs,QUICK_LOG_EVENT,alcoholUnits} from "./quickLog.js";
import DrinkIcon from "./DrinkIcon.jsx";
import {LogInfo} from "./LogControls.jsx";
import {drinkIdentity,fluidSummary} from "./drinkPresets.js";
const urineColours=["#fbf9dc","#f4efb2","#eee190","#e6ce55","#d6b038","#bd9029","#9e7024","#80501b"];
const names=Object.fromEntries(categories);
const label=r=>[r.type,Number.isFinite(r.ml)?r.ml+" ml":null,Number.isFinite(r.abv)?r.abv+"% ABV":null,Number.isFinite(r.mg)?r.mg+" mg caffeine":null,Number.isFinite(r.kcal)?r.kcal+" kcal":null,Number.isFinite(r.sugar)?r.sugar+" g sugar":null,Number.isFinite(r.kg)?r.kg+" kg":null,Number.isFinite(r.rating)?"Level "+r.rating+(r.kind==="urine"?"/8":r.kind==="bowel"?"/7":"/5"):null,alcoholUnits(r)!=null?alcoholUnits(r).toFixed(1)+" UK units":null,r.note].filter(Boolean).join(" · ");
export default function QuickLogDay({day,palette:p,foodOnly=false,defaultOpen=false}){
 const [rows,setRows]=useState(readQuickLogs),[kind,setKind]=useState(foodOnly?"meal":"drink"),[error,setError]=useState("");
 useEffect(()=>{const refresh=()=>setRows(readQuickLogs());window.addEventListener(QUICK_LOG_EVENT,refresh);window.addEventListener("storage",refresh);window.addEventListener("focus",refresh);return()=>{window.removeEventListener(QUICK_LOG_EVENT,refresh);window.removeEventListener("storage",refresh);window.removeEventListener("focus",refresh)}},[]);
 const daily=rows.filter(r=>r.day===day&&(!foodOnly||["meal","snack"].includes(r.kind))),fluids=fluidSummary(daily,day),volume=fluids.ml,units=daily.filter(r=>r.kind==="alcohol").reduce((n,r)=>n+(alcoholUnits(r)||0),0);
 const remove=id=>{if(window.confirm("Remove this log entry?"))saveQuickLogs(readQuickLogs().filter(r=>r.id!==id))};
 const control={background:p.surface,color:p.text,border:"1px solid "+p.grid,borderRadius:7,padding:"6px 8px",fontSize:12};
 return <details open={defaultOpen||undefined} style={{margin:"3px 4px 8px",background:p.surface,color:p.text,border:"1px solid "+p.grid,borderRadius:8,padding:7,minWidth:0}}><summary style={{cursor:"pointer",fontSize:12}}><Droplets size={14} style={{verticalAlign:"middle",marginRight:5,color:p.accent}}/>{foodOnly?"Meals and snacks":"Quick Log"} · {daily.length} {daily.length===1?"entry":"entries"}{volume>0?" · "+volume+" ml":""}{units>0?" · "+units.toFixed(1)+" units":""}</summary><div style={{display:"grid",gap:6,marginTop:8}}>
 {available()&&!foodOnly&&<div style={{display:"flex",gap:5}}><select aria-label="Log category" style={{...control,flex:1,minWidth:0}} value={kind} onChange={e=>setKind(e.target.value)}>{categories.map(([k,n])=><option key={k} value={k}>{n}</option>)}</select><button type="button" style={control} onClick={()=>{setError("");openQuickLog(kind,day).catch(e=>setError(e.message||"Unable to open logger"))}}><Plus size={14}/> Log</button></div>}
 {error&&<small role="alert">{error}</small>}
 {daily.length===0&&<small style={{color:p.muted}}>No entries for this day.</small>}
 {!foodOnly&&fluids.knownCalories>0&&<small>{Math.round(fluids.kcal*10)/10} kcal from {fluids.knownCalories} of {fluids.count} quick-logged drinks · separate from Cronometer totals</small>}{daily.map(r=><div key={r.id} style={{display:"flex",alignItems:"center",gap:7,borderTop:"1px solid "+p.grid,paddingTop:5}}><small style={{color:p.muted}}>{r.time}</small>{r.kind==="drink"&&drinkIdentity(r)&&<DrinkIcon kind={drinkIdentity(r)[0]} size={drinkIdentity(r)[1]} palette={p} width={32}/>}{r.kind==="urine"&&urineColours[r.rating-1]&&<span aria-label={"Urine colour "+r.rating} style={{background:urineColours[r.rating-1],width:17,height:17,borderRadius:4,flexShrink:0}}/>}<span style={{flex:1,minWidth:0,overflowWrap:"anywhere"}}><b style={{fontSize:12}}>{names[r.kind]||r.kind}</b><small style={{display:"block",color:p.muted}}>{label(r)}</small></span><button type="button" aria-label={"Delete "+names[r.kind]+" log"} style={control} onClick={()=>remove(r.id)}><Trash2 size={14}/></button></div>)}
 <LogInfo label="About quick log entries">{foodOnly?"Meal descriptions are quick records, not analysed nutrition.":"Fluid total excludes alcohol; avoid recording the same drink twice. Meal descriptions are quick records, not analysed nutrition. Mood uses the existing mood log. Observations are not diagnostic measurements."}</LogInfo>
 </div></details>;
}
