import React,{useEffect,useState} from "react";
import {CHECKIN_AREAS,CHECKIN_OPTIONS,readCheckins,saveCheckins,makeCheckin,checkinsForPerson} from "./relationshipCheckins.js";
import {relationshipChanges,relationshipTimeline} from "./relationshipTrends.js";
import {readHistoricalSocial,HISTORICAL_SOCIAL_EVENT} from "./historicalSocial.js";
import {relationshipContactTimeline,visibleContactChannels} from "./relationshipContactTimeline.js";
import {contactMarkerWidth,contactMarkerLabel} from "./relationshipTimelineVisual.js";
export default function RelationshipCheckins({personId,interactionLog=[]}){
 const [records,setRecords]=useState(()=>{try{return readCheckins(localStorage)}catch{return []}});
 const [answers,setAnswers]=useState({}),[note,setNote]=useState(""),[error,setError]=useState("");
 const [imported,setImported]=useState(()=>readHistoricalSocial(localStorage));
 const [channels,setChannels]=useState({messages:true,logged:true,activities:true});
 useEffect(()=>{const refresh=()=>setImported(readHistoricalSocial(localStorage));window.addEventListener(HISTORICAL_SOCIAL_EVENT,refresh);return()=>window.removeEventListener(HISTORICAL_SOCIAL_EVENT,refresh)},[]);
 useEffect(()=>{setAnswers({});setNote("");try{setRecords(readCheckins(localStorage));setError("")}catch(e){setError(e.message)}},[personId]);
 const history=checkinsForPerson(records,personId);
 const changes=relationshipChanges(records,personId),timeline=relationshipTimeline(records,personId);

 const events=(()=>{try{const rows=JSON.parse(localStorage.getItem("ft_cal_events")||"[]");return Array.isArray(rows)?rows:[]}catch{return []}})();
 const contactRows=relationshipContactTimeline({personId,checkins:history,imported,interactionLog,events});
 const channelLabels={messages:"Imported messages",logged:"Logged interactions",activities:"Completed activities"};
 const descriptions={"unrecorded":"Not recorded","first":"First observation","more-positive":"More positive than last time","less-positive":"Less positive than last time","unchanged":"Similar to last time"};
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
   {history.length>0&&<details style={{marginTop:10}}><summary>How things have felt over time</summary><p className="ft-profile-muted">Only compares your own check-ins, not the other person. Missing answers are skipped. Changes are not necessarily improvements or problems.</p><div style={{display:"grid",gap:7}}>{changes.map(change=><div key={change.area} style={{display:"flex",justifyContent:"space-between",gap:8,flexWrap:"wrap"}}><strong>{change.label}</strong><span>{descriptions[change.state]}{change.latest?" · "+CHECKIN_OPTIONS.find(([value])=>value===change.latest.answer)?.[1]:""}</span></div>)}</div><div style={{display:"flex",gap:5,overflowX:"auto",paddingTop:10}}>{timeline.map(item=><div key={item.id} style={{flex:"0 0 auto",minWidth:82,border:"1px solid var(--pp-border)",borderRadius:9,padding:6}}><small>{new Date(item.date).toLocaleDateString()}</small>{CHECKIN_AREAS.map(([area,label])=><small key={area} style={{display:"block"}} title={label+": "+(CHECKIN_OPTIONS.find(([value])=>value===item.answers?.[area])?.[1]||"Not recorded")}>{label}: {item.answers?.[area]?({low:"○",mixed:"◐",high:"●"}[item.answers[area]]||"–"):"–"}</small>)}</div>)}</div><small className="ft-profile-muted">○ Not much · ◐ Mixed · ● Positive · – Not recorded</small></details>}
   {history.length>0&&<details style={{marginTop:10}}><summary>Contact timeline</summary>
   <p className="ft-profile-muted">Observed contact in the 30 days before each check-in. Counts distinct days in each category; categories can overlap. Imported history may be incomplete. This does not explain why your feelings changed.</p>
   <div style={{display:"flex",flexWrap:"wrap",gap:8}}>{Object.entries(channelLabels).map(([key,label])=><label key={key}><input type="checkbox" checked={channels[key]} onChange={e=>setChannels(old=>({...old,[key]:e.target.checked}))}/>{label}</label>)}</div>
   {visibleContactChannels(channels).length?<div style={{display:"grid",gap:8,paddingTop:8}}>{contactRows.slice(-12).map(item=><div key={item.id} style={{border:"1px solid var(--pp-border)",borderRadius:9,padding:8,display:"grid",gap:5}}><strong><span aria-hidden="true" style={{display:"inline-block",width:8,height:8,borderRadius:"50%",background:"var(--pp-accent)",marginRight:7}}/>Check-in · {new Date(item.date).toLocaleDateString()}</strong><div style={{display:"flex",flexWrap:"wrap",gap:8}}>{visibleContactChannels(channels).map(key=><div key={key} style={{minWidth:125,flex:"1 1 125px",display:"grid",gap:3}}><small>{channelLabels[key]}</small><div role="img" aria-label={channelLabels[key]+": "+contactMarkerLabel(item[key],item.windowDays)} style={{height:7,borderRadius:8,background:"var(--pp-border)",overflow:"hidden"}}>{contactMarkerWidth(item[key],item.windowDays)!==null&&<div style={{height:"100%",width:contactMarkerWidth(item[key],item.windowDays)+"%",borderRadius:8,background:"var(--pp-accent)",opacity:key==="messages"?0.5:key==="logged"?0.72:1}}/>}</div><small>{item[key]===null?"No imported history":item[key]+" observed days"}</small></div>)}</div></div>)}</div>:<small>Select a contact category to see the timeline.</small>}
   <small className="ft-profile-muted">No qualifying record does not mean no contact. Calls are included only where an existing dated interaction was logged; the app does not infer call outcomes.</small>
   </details>}
   {history.length>0&&<details style={{marginTop:10}}><summary>Previous check-ins ({history.length})</summary>{history.slice(0,20).map(item=><div key={item.id} style={{padding:"8px 0",borderBottom:"1px solid var(--pp-border)"}}><small>{new Date(item.createdAt).toLocaleDateString()}</small><div>{CHECKIN_AREAS.filter(([key])=>item.answers[key]).map(([key,label])=><small key={key} style={{display:"block"}}>{label}: {CHECKIN_OPTIONS.find(([value])=>value===item.answers[key])?.[1]}</small>)}</div>{item.note&&<p>{item.note}</p>}</div>)}</details>}
  </details>
 </section>;
}
