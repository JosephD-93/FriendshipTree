import React,{useMemo,useState,useEffect} from "react";
import {learnedRoutines,approveLearnedRoutine} from "./routineLearning.js";
import {confirmedPlaceRanges,discoverTaskRoutines,makeDiscoveredRoutine,schoolDaySuggestions} from "./confirmedLearning.js";
import {readTemplates,saveTemplates,durationLabel} from "./eventTemplates.js";
import {TEMPLATE_EVENT,readRoutines,saveRoutines} from "./taskRoutines.js";
import {readArray,STAY_REVIEW_KEY,LOCATION_EVENT} from "./locationHistory.js";
import {readAdventureEdits,ADVENTURE_EDITS_EVENT} from "./adventureEdits.js";
import {readSchoolTemplates,applySchoolDays} from "./schoolDayModel.js";
import {calendarDateKey} from "./calendarWeek.js";
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2);
const KEY="ft_learning_dismissed_v1";
const weekdays=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
export default function RoutineLearningPanel({tasks=[],events=[],places=[],templates=[],day,stays=[],setEvents}){
 const [notice,setNotice]=useState(""),[revision,setRevision]=useState(0),[modes,setModes]=useState({});
 const [dismissed,setDismissed]=useState(()=>readArray(localStorage,KEY));
 useEffect(()=>{const refresh=()=>setRevision(v=>v+1);const names=[TEMPLATE_EVENT,LOCATION_EVENT,ADVENTURE_EDITS_EVENT];names.forEach(n=>window.addEventListener(n,refresh));return()=>names.forEach(n=>window.removeEventListener(n,refresh))},[]);
 const ranges=useMemo(()=>confirmedPlaceRanges({places,reviews:readArray(localStorage,STAY_REVIEW_KEY),edits:readAdventureEdits(localStorage)}),[places,revision]);
 const profiles=useMemo(()=>learnedRoutines({tasks,events,places,templates:readTemplates(localStorage),confirmedRanges:ranges}),[tasks,events,places,templates,ranges,revision]);
 const routines=useMemo(()=>discoverTaskRoutines({tasks,templates:readTemplates(localStorage),routines:readRoutines(localStorage)}),[tasks,templates,revision]);
 const school=useMemo(()=>schoolDaySuggestions({day,events,places,ranges,stays,templates:readSchoolTemplates(localStorage)}),[day,events,places,ranges,stays,revision]);
 const visible=(rows,prefix)=>rows.filter(p=>!dismissed.includes(prefix+p.key));
 const hide=key=>{try{const next=[...new Set([...readArray(localStorage,KEY),key])];localStorage.setItem(KEY,JSON.stringify(next));setDismissed(next)}catch(e){setNotice(e.message)}};
 const restore=()=>{try{localStorage.removeItem(KEY);setDismissed([]);setNotice("Dismissed suggestions restored.")}catch(e){setNotice(e.message)}};
 const approve=p=>{try{const mode=modes[p.key]||"suggest";if(!window.confirm("Save a learned rule for "+p.title+" at "+p.placeName+"? Existing activities are unchanged."))return;
 const next=approveLearnedRoutine(readTemplates(localStorage),p,mode,"learned:"+uid());saveTemplates(localStorage,next);window.dispatchEvent(new Event(TEMPLATE_EVENT));setRevision(v=>v+1);setNotice("Saved "+p.title+" activity rule.")}catch(e){setNotice(e.message)}};
 const create=p=>{try{if(!window.confirm("Create "+p.title+" as a paused routine? Review or resume it from Tasks → Routines. No past tasks will be changed."))return;const next=makeDiscoveredRoutine(readRoutines(localStorage),p,calendarDateKey(new Date()),"learned-routine:"+uid());saveRoutines(localStorage,next);window.dispatchEvent(new Event(TEMPLATE_EVENT));setRevision(v=>v+1);setNotice("Saved paused routine. Resume it from Tasks → Routines.")}catch(e){setNotice(e.message)}};
 const apply=p=>{try{if(!setEvents||!window.confirm("Apply "+p.template.title+" to "+day+"? All lessons remain unconfirmed."))return;const id="school:"+day+":"+uid();setEvents(prev=>applySchoolDays(prev,p.template,[day],()=>id).events);setNotice("Work template added as planned, not completed.")}catch(e){setNotice(e.message)}};
 const shown=visible(profiles,"location:"),discovered=visible(routines,"routine:");
 return <details className="ft-location-edit"><summary>Learning & routine discovery ({shown.length+discovered.length+school.length})</summary><small>Uses completed tasks and explicitly corrected locations, not raw location guesses or unconfirmed activities. No routine is created without approval.</small><small>{ranges.length} usable location corrections · Conflicting corrections and undone edits are excluded.</small>
 {school.map(p=><div key={p.template.id} className="ft-adventure-existing"><strong>Possible school day · {p.placeName}</strong><small>{p.examples} previously confirmed school days on this weekday, with the same template and corrected place. Today's selected date has a matching recognised stay.</small><button type="button" disabled={!setEvents} onClick={()=>apply(p)}>Apply {p.template.title}</button></div>)}
 <strong>Location-based activities ({shown.length})</strong><small>At least three separate confirmed days in the last 90 days. Review the observed duration and optional weekday restriction.</small>
 {!shown.length&&<small>No new location-based patterns yet.</small>}
 {shown.map(p=><div key={p.key} className="ft-adventure-existing"><strong>{p.title} · {p.placeName}</strong><small>{p.count} confirmed days · Usually {durationLabel(p.typical)} · Range {p.min}–{p.max} min</small><small>{p.conditions.startTime?"Typical time window "+p.conditions.startTime+"–"+p.conditions.endTime:"Variable times"} · Observed {p.weekdays.map(d=>weekdays[d]).join(", ")}{p.conditions.weekdays.length?" · Restrict suggested rule to "+p.conditions.weekdays.map(d=>weekdays[d]).join(", "):""}</small><label>Future handling<select value={modes[p.key]||"suggest"} onChange={e=>setModes(m=>({...m,[p.key]:e.target.value}))}><option value="suggest">Suggest for review</option><option value="automatic">Add automatically, awaiting confirmation</option><option value="off">Disabled / manual only</option></select></label><button type="button" onClick={()=>approve(p)}>{p.templateId?"Update existing rule":"Create learned activity rule"}</button><button type="button" onClick={()=>hide("location:"+p.key)}>Dismiss suggestion</button></div>)}
 <strong>Recurring task patterns ({discovered.length})</strong><small>Uses at least three full elapsed weeks after the first example. Stable weekdays suggest a fixed routine; variable days suggest a weekly target. Saved routines start paused.</small>
 {!discovered.length&&<small>No new recurring task patterns yet.</small>}
 {discovered.map(p=><div key={p.key} className="ft-adventure-existing"><strong>{p.title}</strong><small>{p.examples} confirmed days · Active in {p.activeWeeks}/{p.weeks} full weeks · Usually {durationLabel(p.durationMinutes)}</small><small>{p.mode==="fixed"?p.weekdays.map(d=>weekdays[d]).join(", ")+(p.time?" · "+p.time:""):p.count+" times per week · Flexible days"}</small><button type="button" onClick={()=>create(p)}>Save suggested routine (paused)</button><button type="button" onClick={()=>hide("routine:"+p.key)}>Dismiss suggestion</button></div>)}
 {dismissed.length>0&&<button type="button" onClick={restore}>Restore dismissed suggestions ({dismissed.length})</button>}{notice&&<small role="status">{notice}</small>}</details>;
}
