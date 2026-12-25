import React,{useState,useEffect,useRef} from "react";
import ReviewQuestionLightbulb from "./ReviewQuestionLightbulb.jsx";
import {questionSuggestions} from "./reviewQuestionSuggestions.js";
import {socialOpportunities} from "./socialPlanning.js";
import {Gem,Mountain} from "lucide-react";
import {readGoals,saveGoals,sectionId,withAssociatedSections} from "./lifeSections.js";
import {readValues,appendValue} from "./personalValues.js";
import {LifeAreaChips,LifeAreaTags} from "./LifeAreaChips.jsx";
import {RoundedArrowhead} from "./JourneyArrow.jsx";
import {readReflections} from "./reflectionEngine.js";
import {DAILY_REVIEW_FIELDS,DAILY_REVIEW_EVENT,localReviewDay,dailyReviews,saveDailyReview,morningIntention,reviewContextItems} from "./dailyReview.js";
// Use the app-wide appearance tokens, including in the compact calendar view.
const reviewControl={
 background:"var(--ft-ui-surface, color-mix(in srgb, currentColor 8%, transparent))",
 color:"var(--ft-ui-text, inherit)",border:"1px solid var(--ft-ui-grid, currentColor)",
 borderRadius:"var(--ft-ui-radius, 10px)",font:"inherit",fontSize:"var(--ft-ui-body, 14px)",
 minHeight:"var(--ft-ui-touch, 44px)",padding:"8px 10px",boxSizing:"border-box",minWidth:0
};
const reviewSelected={...reviewControl,background:"var(--ft-ui-accent, #397d83)",color:"var(--ft-ui-on-accent, #fff)",borderColor:"var(--ft-ui-accent, #397d83)"};
const reviewField={...reviewControl,width:"100%",resize:"none",textAlign:"start",lineHeight:1.45};

// Paired outline symbols for direction and reflection, using the active theme.
function DirectionIcon({review=false,size=23,style}){
 return <svg width={size} height={size} viewBox={review?"0 0 64 64":"2 12 50 50"} aria-hidden="true" focusable="false" style={{flexShrink:0,...style}} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" fill="none">
 {review?<><circle cx="23" cy="41" r="19" strokeWidth="2.3"/><path d="M33 31 L26.5 44.5 L13 51 L19.5 37.5Z" strokeWidth="1.8"/><path d="M33 31 L29.75 37.75 L26.25 34.25Z" fill="currentColor" stroke="none"/><circle cx="23" cy="41" r="2.4" fill="currentColor" stroke="none"/><path d="M37 27 L41 23" strokeWidth="1.5" strokeDasharray="2 2"/><path d="M59 11 C59 17 49 26 49 26 C49 26 39 17 39 11 A10 10 0 1 1 59 11Z" strokeWidth="2.2"/><circle cx="49" cy="11" r="3" fill="currentColor" stroke="none"/></>:<><circle cx="27" cy="37" r="22" strokeWidth="2.3"/><path d="M39 25 L31 41 L15 49 L23 33Z" strokeWidth="1.8"/><path d="M39 25 L35 33 L31 29Z" fill="currentColor" stroke="none"/><circle cx="27" cy="37" r="2.5" fill="currentColor" stroke="none"/></>}
 </svg>
}
const contextHeading={display:"inline-flex",alignItems:"center",gap:7,verticalAlign:"middle"};
const contextCard={border:"1px solid var(--ft-ui-grid, currentColor)",borderRadius:"var(--ft-ui-radius, 10px)",padding:8,minWidth:0};
const starters={value:[["Curiosity","Ask questions and keep learning.","knowledge"],["Compassion","Listen and respond with kindness.","social"],["Integrity","Act consistently with what I believe.","purpose"],["Creativity","Make time to explore new ideas.","creativity"],["Growth","Practise a skill and learn from mistakes.","growth"],["Connection","Give people my full attention.","social"]],goal:[["Develop a skill","","growth"],["Make time for meaningful relationships","","social"],["Build a sustainable exercise routine","","health"],["Find a healthier work–life balance","","rest"],["Work towards a meaningful career milestone","","purpose"]]};
function ReviewContext({kind,items,onSaved,onUse}){
 const value=kind==="value",Icon=value?Gem:Mountain;
 const [adding,setAdding]=useState(false),[title,setTitle]=useState(""),[intention,setIntention]=useState(""),[areas,setAreas]=useState([]),[error,setError]=useState("");
 function save(e){e.preventDefault();try{
  if(!title.trim()||!areas.some(sectionId))throw Error("Choose a name and at least one life area");
  if(value){appendValue(localStorage,{title,intention,areas})}
  else{const rows=readGoals(localStorage);const id=globalThis.crypto?.randomUUID?.()||"goal-"+Date.now()+"-"+Math.random();saveGoals(localStorage,[...rows,withAssociatedSections({id,title:title.trim().slice(0,200),dimensionId:areas[0],done:false,createdAt:new Date().toISOString()},areas)])}
  setTitle("");setIntention("");setAreas([]);setAdding(false);setError("");
 }catch(e){setError(e.message||"Could not save");return}
  onSaved();window.dispatchEvent(new Event("ft-review-context-saved"));}
 return <details style={contextCard}><summary style={{cursor:"pointer",fontWeight:600}}><span style={contextHeading}><Icon size={20} aria-hidden="true"/>{value?"My values":"Long-term goals"} <small style={{fontWeight:400,color:"var(--ft-ui-muted, inherit)"}}>({items.length})</small></span></summary>
 <div style={{display:"grid",gap:8,paddingTop:8}}>
 {items.length?items.map(item=><div key={item.id} style={{display:"flex",alignItems:"center",gap:6}}><div style={{flex:1,minWidth:0,overflowWrap:"anywhere"}}><strong>{item.title}</strong>{value&&item.intention&&<small style={{display:"block"}}>{item.intention}</small>}<LifeAreaTags areas={value?item.areas:[...new Set([item.dimensionId,...(item.dimensionIds||[])].filter(Boolean))]}/></div><button type="button" style={reviewControl} aria-label={"Use "+item.title+" in reflection"} onClick={()=>onUse(item)}>+</button></div>):<small>{value?"What matters to you, even when nobody is watching?":"What would you like to be different in a year or two?"}</small>}
 {!adding?<button type="button" style={reviewControl} onClick={()=>setAdding(true)}>{value?"Discover or add a value":"Explore or add a goal"}</button>:<form onSubmit={save} style={{display:"grid",gap:7}}>
 <small>Ideas to consider. Tap to edit; nothing is saved until you confirm.</small><div style={{display:"flex",flexWrap:"wrap",gap:5}}>{starters[kind].map(([name,action,section])=><button type="button" key={name} style={{...reviewControl,minHeight:36}} onClick={()=>{setTitle(name);setIntention(action);setAreas([section])}}>{name}</button>)}</div>
 <label>{value?"Value":"Goal"}<input style={reviewField} value={title} maxLength={value?100:200} onChange={e=>setTitle(e.target.value)} required/></label>
 {value&&<label>How I want to live this value (optional)<textarea style={reviewField} rows={2} maxLength={500} value={intention} onChange={e=>setIntention(e.target.value)}/></label>}
 <div>Life areas<LifeAreaChips areas={areas} onChange={setAreas}/></div>
 <button style={reviewSelected} type="submit" disabled={!title.trim()||!areas.length}>Save {value?"value":"goal"}</button><button style={reviewControl} type="button" onClick={()=>{setAdding(false);setError("")}}>Cancel</button>{error&&<small role="alert">{error}</small>}
 </form>}
 </div></details>
}

export default function DailyReviewPanel({selectedDay=null,compact=false,tasks=[],events=[],people=[],calendarNow}){
 const [ownDay,setDay]=useState(()=>localReviewDay()),[period,setPeriod]=useState("morning"),[answers,setAnswers]=useState({}),[records,setRecords]=useState(()=>readReflections(localStorage)),[error,setError]=useState(""),[editingMorning,setEditingMorning]=useState(false),[contextLinks,setContextLinks]=useState([]);
 useEffect(()=>{const refresh=()=>setRecords(readReflections(localStorage));window.addEventListener(DAILY_REVIEW_EVENT,refresh);window.addEventListener("storage",refresh);return()=>{window.removeEventListener(DAILY_REVIEW_EVENT,refresh);window.removeEventListener("storage",refresh)}},[]);
 const [compactOpen,setCompactOpen]=useState(null),drafts=useRef({});
 const [,refreshContext]=useState(0);
 useEffect(()=>{const refresh=()=>refreshContext(n=>n+1);window.addEventListener("ft-review-context-saved",refresh);window.addEventListener("storage",refresh);window.addEventListener("focus",refresh);return()=>{window.removeEventListener("ft-review-context-saved",refresh);window.removeEventListener("storage",refresh);window.removeEventListener("focus",refresh)}},[]);
 const day=selectedDay||ownDay;
 let goals=[],values=[];try{goals=readGoals(localStorage)}catch{}try{values=readValues(localStorage)}catch{}
 const today=calendarNow?.date||localReviewDay(),social=period==="morning"&&day>=today?socialOpportunities({people,events:{[day]:events},tasks,from:day,today,nowMinute:calendarNow?.minute??(new Date().getHours()*60+new Date().getMinutes()),days:1,minMinutes:30,limit:2}):[];
 const latest=dailyReviews(records,day).find(row=>row.period===period);
 const intention=morningIntention(records,day),showMorningSummary=compact&&period==="morning"&&!!intention,showForm=!showMorningSummary||editingMorning;
 const context=reviewContextItems({goals,values});
 const useContext=(item,kind)=>{setContextLinks(old=>[...(showMorningSummary&&!editingMorning?latest?.contextLinks||[]:old).filter(r=>r.kind!==kind||r.id!==item.id),{kind,id:item.id}]);const field=period==="morning"?"matters":"align",line=period==="morning"?(kind==="value"?(item.intention||"Live my value of "+item.title):"Take a step towards "+item.title):(kind==="value"?"How did I live "+item.title+" today?":"How did I move towards "+item.title+" today?");setAnswers(old=>{const base=showMorningSummary&&!editingMorning?Object.fromEntries(intention.fields.map(f=>[f.key,f.value])):old;return {...base,[field]:[...new Set([...(base[field]||"").split("\n").filter(Boolean),line])].join("\n").slice(0,1000)}});if(period==="morning")setEditingMorning(true)};
 const changeDay=value=>{drafts.current={};setContextLinks([]);setDay(value);setAnswers({});setEditingMorning(false);setError("")};
 const changePeriod=value=>{if(value===period)return;drafts.current[period]={answers,editingMorning,contextLinks};const draft=drafts.current[value];setPeriod(value);setAnswers(draft?.answers||{});setContextLinks(draft?.contextLinks||[]);setEditingMorning(!!draft?.editingMorning);setError("")};
 const toggleCompact=value=>{if(compactOpen===value){setCompactOpen(null);return}changePeriod(value);setCompactOpen(value)};
 const save=e=>{e.preventDefault();try{const next=saveDailyReview(localStorage,{day,period,answers,contextLinks});setRecords(next);setAnswers({});setContextLinks([]);setEditingMorning(false);setError("")}catch(err){setError(err.message||"Could not save reflection")}};
 const body=<div style={{display:"grid",gap:9,padding:8}}>
 <p style={{margin:0,color:"var(--ft-ui-muted, inherit)",fontSize:"var(--ft-ui-caption, 12px)",lineHeight:1.5}}>Optional reflections, not scores. Write as much or as little as you like. Previous entries remain in your history.</p>
 {!selectedDay&&<label>Date <input style={reviewField} type="date" value={day} onChange={e=>changeDay(e.target.value)}/></label>}
 {!compact&&<div role="group" aria-label="Reflection time" style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>{[["morning","Morning intention"],["evening","Evening review"]].map(([key,label])=><button key={key} type="button" style={{...(period===key?reviewSelected:reviewControl),whiteSpace:"normal",lineHeight:1.25,display:"flex",alignItems:"center",justifyContent:"center",gap:6}} aria-pressed={period===key} onClick={()=>changePeriod(key)}><DirectionIcon review={key==="evening"} size={24}/><span>{label}</span></button>)}</div>}
 {period==="evening"&&<details open style={contextCard}><summary style={{fontWeight:600,cursor:"pointer"}}><span style={contextHeading}><DirectionIcon size={20}/>Today’s intentions</span></summary><div style={{display:"grid",gap:6,paddingTop:8}}>{intention?intention.fields.map(f=><div key={f.key}><small style={{color:"var(--ft-ui-muted, inherit)"}}>{f.label}</small><p style={{margin:0,whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{f.value}</p></div>):<small>No morning intention recorded for this day.</small>}</div></details>}
 <ReviewContext kind="value" items={context.values} onSaved={()=>refreshContext(n=>n+1)} onUse={item=>useContext(item,"value")}/>
 <ReviewContext kind="goal" items={context.goals} onSaved={()=>refreshContext(n=>n+1)} onUse={item=>useContext(item,"goal")}/>
 {showMorningSummary&&<section aria-label="Saved morning intention" style={{display:"grid",gap:8}}>{intention.fields.map(({key,label,value})=><div key={key} style={{minWidth:0}}><small style={{color:"var(--ft-ui-muted, inherit)"}}>{label}</small><p style={{margin:"3px 0 0",whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{value}</p></div>)}{!editingMorning&&<button type="button" style={reviewControl} onClick={()=>{setAnswers(Object.fromEntries(intention.fields.map(f=>[f.key,f.value])));setContextLinks(latest?.contextLinks||[]);setEditingMorning(true);setError("")}}>Edit intention</button>}</section>}

 {showForm&&<form onSubmit={save} style={{display:"grid",gap:8}}>{DAILY_REVIEW_FIELDS[period].map(([key,label])=><div key={key} style={{display:"grid",gap:4}}><ReviewQuestionLightbulb key={period+":"+key} label={label} control={reviewControl} suggestions={questionSuggestions({day,period,field:key,tasks,events,goals,values,rows:records,social,today})} onUse={s=>{setAnswers(old=>{const lines=(old[key]||"").split("\n");return {...old,[key]:lines.includes(s.text)?old[key]:[old[key],s.text].filter(Boolean).join("\n").slice(0,1000)}});if(s.link)setContextLinks(old=>[...old.filter(r=>r.kind!==s.link.kind||r.id!==s.link.id),s.link]);if(period==="morning")setEditingMorning(true)}}/><textarea aria-label={label} style={reviewField} rows={3} maxLength={1000} value={answers[key]||""} onChange={e=>setAnswers(old=>({...old,[key]:e.target.value}))}/></div>)}{contextLinks.length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:4}} aria-label="Linked values and goals">{contextLinks.map(link=>{const item=(link.kind==="value"?context.values:context.goals).find(r=>r.id===link.id);return item?<button type="button" key={link.kind+":"+link.id} style={{...reviewControl,minHeight:30,padding:"4px 8px",fontSize:12}} aria-label={"Remove link to "+item.title} onClick={()=>setContextLinks(old=>old.filter(r=>r.kind!==link.kind||r.id!==link.id))}>{item.title} ×</button>:null})}</div>}<button type="submit" style={{...reviewSelected,opacity:Object.values(answers).some(value=>value.trim())?1:.45}} disabled={!Object.values(answers).some(value=>value.trim())}>Save {period==="morning"?"intention":"review"}</button>{showMorningSummary&&editingMorning&&<button type="button" style={reviewControl} onClick={()=>{setEditingMorning(false);setAnswers({});setContextLinks([]);setError("")}}>Cancel edit</button>}</form>}
 {latest&&!showMorningSummary&&<details><summary>Latest {period} entry</summary>{DAILY_REVIEW_FIELDS[period].filter(([key])=>latest.answers?.[key]).map(([key,label])=><p key={key}><strong>{label}:</strong> {latest.answers[key]}</p>)}</details>}
 {error&&<small role="alert">{error}</small>}
 </div>;
 if(compact){
  const controls=[["morning","Intentions"],["evening","Review"]];
  return <div style={{display:"grid",gap:6,color:"var(--ft-ui-text, inherit)",fontSize:"var(--ft-ui-body, 14px)"}}>
   <div role="group" aria-label="Daily intentions and review" style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:6}}>
   {controls.map(([key,label])=><button type="button" key={key} aria-expanded={compactOpen===key} onClick={()=>toggleCompact(key)} style={{...(compactOpen===key?reviewSelected:reviewControl),display:"flex",alignItems:"center",gap:7,textAlign:"start",overflow:"hidden",minHeight:"var(--ft-ui-touch, 44px)"}}><DirectionIcon review={key==="evening"} size={26}/><strong style={{minWidth:0,flex:1}}>{label}</strong><RoundedArrowhead expanded={compactOpen===key}/></button>)}
   </div>
   {compactOpen&&<section aria-label={compactOpen==="morning"?"Morning intention":"Evening review"} style={{...contextCard,padding:0}}>{body}</section>}
  </div>
 }
 return <details style={{color:"var(--ft-ui-text, inherit)",fontSize:"var(--ft-ui-body, 14px)"}}><summary style={{fontWeight:600,padding:"8px 0",cursor:"pointer"}}>Daily intentions &amp; reflections</summary>{body}</details>;
}
